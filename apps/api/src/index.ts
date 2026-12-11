import express from "express";
import { createHash, randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Pool } from "pg";
import { z } from "zod";
import { registerWalletRoutes } from "./wallet.js";
import { registerPlatformFeatureRoutes } from "./platform-features.js";
import { registerRewardCodeRoutes } from "./reward-codes.js";

const app = express();
// Render terminates TLS and forwards one trusted proxy hop; this is required for accurate client IP rate limiting.
app.set("trust proxy", 1);
const port = Number(process.env.API_PORT || 4000);
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined, max: 10 }) : null;
const JWT_SECRET = process.env.JWT_SECRET;
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") || true }));
app.use(express.json({ limit: "256kb" }));
app.use("/api/v1/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false }));
app.use("/api/v1/payments", rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }));
app.use("/api/v1/wallet", rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false }));

const demoWorlds = [
  { id: "starfall", title: "STARFALL", genre: "ADVENTURE", description: "A journey through forgotten skies.", status: "prototype" },
  { id: "neon-rush", title: "NEON RUSH", genre: "RACING", description: "Race through a city of light.", status: "prototype" },
  { id: "tiny-kingdom", title: "TINY KINGDOM", genre: "SIMULATION", description: "Build a tiny world of your own.", status: "prototype" },
  { id: "void-arena", title: "VOID ARENA", genre: "ACTION", description: "Enter the arena and test your skills.", status: "prototype" }
];
const dbRequired = (res: express.Response) => res.status(503).json({ error: "DATABASE_NOT_CONFIGURED", message: "Configure DATABASE_URL and apply the SQL migrations." });
const registerSchema = z.object({ username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/), email: z.string().trim().email().max(254), password: z.string().min(10).max(128) });
const loginSchema = z.object({ email: z.string().trim().min(1).max(254), password: z.string().min(1).max(128) });
const passwordChangeSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(10).max(128) });
const passwordResetRequestSchema = z.object({ email: z.string().email().max(254) });
const passwordResetConfirmSchema = z.object({ token: z.string().min(32).max(200), newPassword: z.string().min(10).max(128) });
const worldSchema = z.object({ title: z.string().trim().min(3).max(60), description: z.string().trim().max(2000).default(""), genre: z.enum(["ADVENTURE","RACING","SIMULATION","ACTION","ROLEPLAY","PUZZLE","OTHER"]).default("OTHER"), visibility: z.enum(["public","private"]).default("private") });

const sceneSchema = z.object({ objects: z.array(z.object({
  id: z.string().min(1).max(80), type: z.enum(["Baseplate","Block","Sphere","Cylinder","Cone","Wedge","Plane","Spawn","Light"]), name: z.string().min(1).max(80),
  x: z.number().finite().min(-10000).max(10000), y: z.number().finite().min(-10000).max(10000), z: z.number().finite().min(-10000).max(10000),
  sx: z.number().finite().min(0.1).max(1000), sy: z.number().finite().min(0.1).max(1000), sz: z.number().finite().min(0.1).max(1000),
  rx: z.number().finite().default(0), ry: z.number().finite().default(0), rz: z.number().finite().default(0),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/), roughness:z.number().finite().min(0).max(1).optional(), metalness:z.number().finite().min(0).max(1).optional(), opacity:z.number().finite().min(0).max(1).optional()
})).max(2000) });

const orderSchema = z.object({ amount: z.number().int().min(1000).max(1000000), productName: z.string().trim().min(1).max(80) });

type UserClaims = { sub: string };
async function auth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token || !JWT_SECRET) return res.status(401).json({ error: "UNAUTHORIZED" });
  try {
    const claims = jwt.verify(token, JWT_SECRET, { issuer: "lantern-api", audience: "lantern-client" }) as UserClaims;
    if (pool) {
      const state = await pool.query("SELECT banned_at,deleted_at FROM users WHERE id=$1", [claims.sub]);
      if (!state.rowCount || state.rows[0].deleted_at) return res.status(401).json({ error: "ACCOUNT_UNAVAILABLE" });
      if (state.rows[0].banned_at) return res.status(403).json({ error: "ACCOUNT_BANNED" });
    }
    (req as any).user = claims;
    return next();
  } catch { return res.status(401).json({ error: "INVALID_TOKEN" }); }
}
async function admin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token || !JWT_SECRET) return res.status(401).json({ error: "UNAUTHORIZED" });
  if (!pool) return dbRequired(res);
  try {
    const claims = jwt.verify(token, JWT_SECRET, { issuer: "lantern-api", audience: "lantern-client" }) as UserClaims;
    const result = await pool.query("SELECT role FROM users WHERE id=$1", [claims.sub]);
    if (!result.rowCount) return res.status(401).json({ error: "UNAUTHORIZED" });
    if (!["developer","admin"].includes(result.rows[0].role)) return res.status(403).json({ error: "ADMIN_ROLE_REQUIRED" });
    (req as any).user = claims;
    return next();
  } catch {
    return res.status(401).json({ error: "INVALID_ADMIN_SESSION" });
  }
}
function tokenFor(id: string) {
  if (!JWT_SECRET) throw new Error("JWT_SECRET_NOT_CONFIGURED");
  return jwt.sign({ sub: id }, JWT_SECRET, { expiresIn: "7d", issuer: "lantern-api", audience: "lantern-client" });
}

app.get("/health", async (_req, res) => {
  let database = "not_configured";
  if (pool) { try { await pool.query("SELECT 1"); database = "connected"; } catch { database = "error"; } }
  return res.json({ ok: database !== "error", service: "lantern-api", version: "0.2.0", database });
});
app.get("/api/v1/platform", (_req, res) => res.json({
  name: "LANTERN",
  tagline: "CREATE YOUR OWN WORLD.",
  status: "prototype",
  clients: ["web","windows","android","ios"],
  features: ["studio","worlds","community","friends","avatar","market","wallet","versioning","groups","verified-badges","moderation"],
  payments: {
    website: {
      tossPayments: Boolean(process.env.TOSS_CLIENT_KEY && process.env.TOSS_SECRET_KEY),
      bankTransfer: Boolean(process.env.TRANSFER_BANK_NAME && process.env.TRANSFER_ACCOUNT_NUMBER && process.env.TRANSFER_ACCOUNT_HOLDER),
      websiteBonusPercent: 20
    },
    android: { storeBilling: "not_configured" },
    ios: { storeBilling: "not_configured" }
  },
  payout: { creatorBankSettlement: "not_configured", lcCashout: false }
}));
app.get("/api/v1/games", async (req, res) => {
  if (!pool) return res.json({ items: demoWorlds, source: "demo" });
  const q = String(req.query.q || "").trim().slice(0, 80);
  const allowedGenres = ["ADVENTURE","RACING","SIMULATION","ACTION","ROLEPLAY","PUZZLE","OTHER"];
  const genre = typeof req.query.genre === "string" ? req.query.genre.toUpperCase() : "";
  if (genre && !allowedGenres.includes(genre)) return res.status(400).json({ error: "INVALID_GENRE" });
  const result = await pool.query(
    `SELECT w.id,w.title,w.description,w.genre,w.created_at,w.verified_at,
       u.username AS creator,u.verified_at AS creator_verified_at,u.role AS creator_role,
       g.name AS group_name,g.verified_at AS group_verified_at
     FROM worlds w JOIN users u ON u.id=w.owner_id
     LEFT JOIN lantern_groups g ON g.id=w.group_id
     WHERE w.visibility='public' AND w.status='published'
       AND ($1='' OR w.title ILIKE '%'||$1||'%' OR w.description ILIKE '%'||$1||'%')
       AND ($2='' OR w.genre=$2)
     ORDER BY w.created_at DESC LIMIT 60`,
    [q, genre]
  );
  return res.json({ items: result.rows, source: "database" });
});
app.get("/api/v1/games/:id", async (req, res) => {
  if (!pool) { const world = demoWorlds.find(w => w.id === req.params.id); return world ? res.json({ ...world, playable: false, scene_data: null }) : res.status(404).json({ error: "WORLD_NOT_FOUND" }); }
  const result = await pool.query(
    `SELECT w.id,w.title,w.description,w.genre,w.scene_data,w.created_at,w.verified_at,u.username AS creator,
       (SELECT COUNT(*)::int FROM world_presence p WHERE p.world_id=w.id AND p.last_seen>=NOW()-INTERVAL '90 seconds') AS concurrent_players
     FROM worlds w JOIN users u ON u.id=w.owner_id
     WHERE w.id=$1 AND w.visibility='public' AND w.status='published'`,
    [req.params.id]
  );
  if (!result.rowCount) return res.status(404).json({ error: "WORLD_NOT_FOUND" });
  return res.json({ ...result.rows[0], playable: Array.isArray(result.rows[0].scene_data?.objects) && result.rows[0].scene_data.objects.length > 0 });
});

app.post("/api/v1/auth/register", async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_INPUT", details: parsed.error.flatten() });
  if (parsed.data.username.toLowerCase() === "lantern") return res.status(409).json({ error: "USERNAME_RESERVED" });
  if (!JWT_SECRET) return res.status(503).json({ error: "AUTH_NOT_CONFIGURED" });
  try {
    const hash = await bcrypt.hash(parsed.data.password, 12);
    const isSecondDeveloper = parsed.data.username.toLowerCase() === "lantern1217" && parsed.data.email.toLowerCase() === "danceclass1217@gmail.com";
    const result = await pool.query("INSERT INTO users(username,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,username,email,created_at,role", [parsed.data.username, parsed.data.email.toLowerCase(), hash, isSecondDeveloper ? "developer" : "user"]);
    return res.status(201).json({ user: result.rows[0], token: tokenFor(result.rows[0].id) });
  } catch (e: any) {
    if (e.code === "23505") return res.status(409).json({ error: "ACCOUNT_ALREADY_EXISTS" });
    return res.status(500).json({ error: "REGISTRATION_FAILED" });
  }
});

app.post("/api/v1/auth/password-reset/request", async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = passwordResetRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_EMAIL" });
  const generic = { message: "해당 이메일로 계정이 존재하면 비밀번호 재설정 안내를 보냈습니다." };
  const email = parsed.data.email.trim().toLowerCase();
  const user = await pool.query("SELECT id,email FROM users WHERE lower(email)=$1", [email]);
  if (!user.rowCount) return res.json(generic);
  const brevoKey = process.env.BREVO_API_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!process.env.PASSWORD_RESET_FROM || (!brevoKey && !resendKey)) {
    console.error("Password reset email is not configured.");
    return res.status(503).json({ error: "PASSWORD_RESET_EMAIL_NOT_CONFIGURED", message: "비밀번호 찾기 이메일 서비스가 아직 설정되지 않았습니다." });
  }
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  await pool.query("DELETE FROM password_reset_tokens WHERE user_id=$1 OR expires_at < NOW()", [user.rows[0].id]);
  await pool.query("INSERT INTO password_reset_tokens(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 minutes')", [user.rows[0].id, tokenHash]);
  const origin = (process.env.SITE_ORIGIN || "https://lantern-platform.onrender.com").replace(/\/$/, "");
  const resetUrl = origin + "/auth?resetToken=" + rawToken;
  const htmlContent = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#20172b"><h1>LANTERN</h1><h2>비밀번호 재설정</h2><p>아래 버튼을 눌러 새 비밀번호를 설정하세요. 이 링크는 30분 동안 유효하며 한 번만 사용할 수 있습니다.</p><p><a href="${resetUrl}" style="display:inline-block;padding:14px 22px;background:#a77bea;color:#170f23;text-decoration:none;border-radius:8px;font-weight:bold">비밀번호 재설정</a></p><p>요청하지 않았다면 이 이메일을 무시하세요.</p></div>`;
  const emailResponse = brevoKey
    ? await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": brevoKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { email: process.env.PASSWORD_RESET_FROM, name: "LANTERN" },
          to: [{ email: user.rows[0].email }],
          subject: "LANTERN 비밀번호 재설정",
          htmlContent
        })
      })
    : await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.PASSWORD_RESET_FROM,
          to: [user.rows[0].email],
          subject: "LANTERN 비밀번호 재설정",
          html: htmlContent
        })
      });
  if (!emailResponse.ok) {
    await pool.query("DELETE FROM password_reset_tokens WHERE token_hash=$1", [tokenHash]);
    console.error("Password reset email provider rejected request:", emailResponse.status);
    return res.status(502).json({ error: "PASSWORD_RESET_EMAIL_FAILED", message: "이메일 발송에 실패했습니다. 잠시 후 다시 시도해 주세요." });
  }
  return res.json(generic);
});
app.post("/api/v1/auth/password-reset/confirm", async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = passwordResetConfirmSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_RESET_REQUEST" });
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query("SELECT user_id FROM password_reset_tokens WHERE token_hash=$1 AND expires_at>NOW() FOR UPDATE", [tokenHash]);
    if (!found.rowCount) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "RESET_TOKEN_INVALID_OR_EXPIRED", message: "재설정 링크가 만료되었거나 이미 사용됐습니다. 다시 요청해 주세요." });
    }
    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await client.query("UPDATE users SET password_hash=$2 WHERE id=$1", [found.rows[0].user_id, passwordHash]);
    await client.query("DELETE FROM password_reset_tokens WHERE user_id=$1", [found.rows[0].user_id]);
    await client.query("COMMIT");
    return res.json({ changed: true, message: "비밀번호가 변경됐습니다. 새 비밀번호로 로그인해 주세요." });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

app.post("/api/v1/auth/login", async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_INPUT" });
  if (!JWT_SECRET) return res.status(503).json({ error: "AUTH_NOT_CONFIGURED" });
  const loginId = parsed.data.email.trim().toLowerCase();
  const result = await pool.query("SELECT id,username,email,password_hash FROM users WHERE lower(email)=$1 OR lower(username)=$1", [loginId]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) return res.status(401).json({ error: "INVALID_CREDENTIALS" });
  if (user.username.toLowerCase() === "lantern1217" && user.email.toLowerCase() === "danceclass1217@gmail.com") await pool.query("UPDATE users SET role='developer' WHERE id=$1 AND role<>'developer'", [user.id]);
  const state = await pool.query("SELECT banned_at,deleted_at,role FROM users WHERE id=$1", [user.id]);
  if (state.rows[0]?.deleted_at) return res.status(401).json({ error: "ACCOUNT_UNAVAILABLE" });
  if (state.rows[0]?.banned_at) return res.status(403).json({ error: "ACCOUNT_BANNED" });
  return res.json({ user: { id: user.id, username: user.username, email: user.email, role: state.rows[0]?.role }, token: tokenFor(user.id) });
});
app.patch("/api/v1/me/password", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = passwordChangeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_PASSWORD_CHANGE" });
  const userId = (req as any).user.sub;
  const current = await pool.query("SELECT password_hash FROM users WHERE id=$1", [userId]);
  if (!current.rowCount || !(await bcrypt.compare(parsed.data.currentPassword, current.rows[0].password_hash))) return res.status(401).json({ error: "CURRENT_PASSWORD_INCORRECT" });
  const hash = await bcrypt.hash(parsed.data.newPassword, 12);
  await pool.query("UPDATE users SET password_hash=$2 WHERE id=$1", [userId, hash]);
  return res.json({ changed: true });
});
app.get("/api/v1/me", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const r = await pool.query("SELECT id,username,email,display_name,bio,role,created_at,verified_at FROM users WHERE id=$1 AND deleted_at IS NULL", [(req as any).user.sub]);
  return r.rowCount ? res.json({ user: r.rows[0] }) : res.status(404).json({ error: "USER_NOT_FOUND" });
});
app.patch("/api/v1/me", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const schema = z.object({ bio: z.string().max(300).refine(value => !/(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|kr|io)(\/|\b))/i.test(value), "PROFILE_LINKS_NOT_ALLOWED").optional(), displayName: z.string().trim().min(1).max(32).optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_INPUT" });
  const r = await pool.query("UPDATE users SET bio=COALESCE($2,bio),display_name=COALESCE($3,display_name) WHERE id=$1 RETURNING id,username,email,bio,display_name", [(req as any).user.sub, parsed.data.bio ?? null, parsed.data.displayName ?? null]);
  return res.json({ user: r.rows[0] });
});
app.get("/api/v1/users/search", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const q = String(req.query.q || "").trim().slice(0, 24);
  if (q.length < 2) return res.status(400).json({ error: "SEARCH_TOO_SHORT" });
  const r = await pool.query(
    `SELECT u.id,u.username,u.display_name,u.verified_at,u.role
     FROM users u
     WHERE u.id<>$1 AND u.username ILIKE '%'||$2||'%'
       AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=$1 AND b.blocked_id=u.id) OR (b.blocker_id=u.id AND b.blocked_id=$1))
     ORDER BY u.username ASC LIMIT 20`,
    [(req as any).user.sub,q]
  );
  return res.json({ items: r.rows });
});
app.post("/api/v1/friends/:userId", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const me=(req as any).user.sub;
  const target=req.params.userId;
  if (target===me) return res.status(400).json({error:"CANNOT_FRIEND_SELF"});
  const exists=await pool.query("SELECT id FROM users WHERE id=$1",[target]);
  if(!exists.rowCount) return res.status(404).json({error:"USER_NOT_FOUND"});
  const prior=await pool.query("SELECT id,sender_id,receiver_id,status FROM friend_requests WHERE (sender_id=$1 AND receiver_id=$2) OR (sender_id=$2 AND receiver_id=$1) ORDER BY created_at DESC LIMIT 1",[me,target]);
  if(prior.rowCount){
    const existing=prior.rows[0];
    if(existing.status==="accepted") return res.json({request:{id:existing.id,status:"accepted"}});
    if(existing.sender_id===target) return res.status(409).json({error:"REQUEST_RECEIVED",requestId:existing.id});
    return res.json({request:{id:existing.id,status:"already_requested"}});
  }
  const r=await pool.query("INSERT INTO friend_requests(sender_id,receiver_id) VALUES($1,$2) RETURNING id,status,sender_id,receiver_id",[me,target]);
  return res.status(201).json({request:r.rows[0]});
});
app.get("/api/v1/friends", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const r = await pool.query(
    `SELECT fr.id,fr.sender_id,fr.receiver_id,fr.status,fr.created_at,
      u.id AS user_id,u.username,u.display_name,u.verified_at,u.role
     FROM friend_requests fr
     JOIN users u ON u.id=CASE WHEN fr.sender_id=$1 THEN fr.receiver_id ELSE fr.sender_id END
     WHERE (fr.sender_id=$1 OR fr.receiver_id=$1) AND fr.status IN ('pending','accepted')
     ORDER BY fr.created_at DESC`,
    [(req as any).user.sub]
  );
  return res.json({ items: r.rows });
});
app.post("/api/v1/friends/requests/:id/decline", auth, async (req,res) => {
  if (!pool) return dbRequired(res);
  const r=await pool.query("UPDATE friend_requests SET status='declined',updated_at=NOW() WHERE id=$1 AND receiver_id=$2 AND status='pending' RETURNING id,status",[req.params.id,(req as any).user.sub]);
  return r.rowCount ? res.json({request:r.rows[0]}) : res.status(404).json({error:"REQUEST_NOT_FOUND"});
});
app.post("/api/v1/friends/requests/:id/accept", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const r = await pool.query("UPDATE friend_requests SET status='accepted',updated_at=NOW() WHERE id=$1 AND receiver_id=$2 AND status='pending' RETURNING id,status", [req.params.id,(req as any).user.sub]);
  return r.rowCount ? res.json({ request: r.rows[0] }) : res.status(404).json({ error: "REQUEST_NOT_FOUND" });
});
app.get("/api/v1/worlds/mine", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const r = await pool.query("SELECT id,title,description,genre,visibility,status,created_at FROM worlds WHERE owner_id=$1 ORDER BY created_at DESC", [(req as any).user.sub]);
  return res.json({ items: r.rows });
});
app.post("/api/v1/worlds", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = worldSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_WORLD", details: parsed.error.flatten() });
  const starterScene = { version: 1, objects: [
    { id: "lantern-baseplate", type: "Baseplate", name: "Baseplate", x: 0, y: -0.5, z: 0, sx: 512, sy: 1, sz: 512, rx: 0, ry: 0, rz: 0, color: "#607D91", roughness: 0.9, metalness: 0, opacity: 1 },
    { id: "lantern-spawn", type: "Spawn", name: "SpawnLocation", x: 0, y: 0.12, z: 0, sx: 6, sy: 0.24, sz: 6, rx: 0, ry: 0, rz: 0, color: "#45D39A", roughness: 0.65, metalness: 0.05, opacity: 1 },
    { id: "lantern-world-light", type: "Light", name: "WorldLight", x: 8, y: 18, z: 6, sx: 1, sy: 1, sz: 1, rx: 0, ry: 0, rz: 0, color: "#FFE6B5", roughness: 0.3, metalness: 0, opacity: 1 }
  ] };
  const r = await pool.query("INSERT INTO worlds(owner_id,title,description,genre,visibility,status,scene_data) VALUES($1,$2,$3,$4,$5,'draft',$6::jsonb) RETURNING *", [(req as any).user.sub,parsed.data.title,parsed.data.description,parsed.data.genre,parsed.data.visibility,JSON.stringify(starterScene)]);
  return res.status(201).json({ world: r.rows[0] });
});
app.patch("/api/v1/worlds/:id", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = worldSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_WORLD" });
  const d=parsed.data;
  const r = await pool.query("UPDATE worlds SET title=COALESCE($3,title),description=COALESCE($4,description),genre=COALESCE($5,genre),visibility=COALESCE($6,visibility),updated_at=NOW() WHERE id=$1 AND owner_id=$2 RETURNING *", [req.params.id,(req as any).user.sub,d.title??null,d.description??null,d.genre??null,d.visibility??null]);
  return r.rowCount ? res.json({ world:r.rows[0] }) : res.status(404).json({ error:"WORLD_NOT_FOUND" });
});
app.post("/api/v1/worlds/:id/publish", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const r=await pool.query("UPDATE worlds SET status='published',published_at=NOW(),updated_at=NOW() WHERE id=$1 AND owner_id=$2 RETURNING id,status,published_at",[req.params.id,(req as any).user.sub]);
  return r.rowCount ? res.json({world:r.rows[0]}) : res.status(404).json({error:"WORLD_NOT_FOUND"});
});

app.get("/api/v1/worlds/:id/build", auth, async (req,res) => {
  if (!pool) return dbRequired(res);
  const r = await pool.query("SELECT id,scene_data FROM worlds WHERE id=$1 AND owner_id=$2", [req.params.id,(req as any).user.sub]);
  return r.rowCount ? res.json({ worldId:r.rows[0].id, scene:r.rows[0].scene_data }) : res.status(404).json({error:"WORLD_NOT_FOUND"});
});
app.put("/api/v1/worlds/:id/build", auth, async (req,res) => {
  if (!pool) return dbRequired(res);
  const parsed=sceneSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:"INVALID_SCENE",details:parsed.error.flatten()});
  const r=await pool.query("UPDATE worlds SET scene_data=$3::jsonb,updated_at=NOW() WHERE id=$1 AND owner_id=$2 RETURNING id,updated_at", [req.params.id,(req as any).user.sub,JSON.stringify({version:1,objects:parsed.data.objects})]);
  return r.rowCount ? res.json({worldId:r.rows[0].id,updatedAt:r.rows[0].updated_at}) : res.status(404).json({error:"WORLD_NOT_FOUND"});
});

app.get("/api/v1/worlds/:id/messages", auth, async (req,res) => {
  if (!pool) return dbRequired(res);
  const access = await pool.query(
    "SELECT id FROM worlds WHERE id=$1 AND ((visibility='public' AND status='published') OR owner_id=$2)",
    [req.params.id,(req as any).user.sub]
  );
  if (!access.rowCount) return res.status(404).json({error:"WORLD_NOT_FOUND"});
  const r=await pool.query("SELECT m.id,m.body,m.created_at,u.username FROM world_messages m JOIN users u ON u.id=m.user_id WHERE m.world_id=$1 ORDER BY m.created_at DESC LIMIT 100",[req.params.id]);
  return res.json({items:r.rows.reverse()});
});
app.post("/api/v1/worlds/:id/messages", auth, async (req,res) => {
  if (!pool) return dbRequired(res);
  const body=z.string().trim().min(1).max(1000).safeParse(req.body?.body);
  if (!body.success) return res.status(400).json({error:"INVALID_MESSAGE"});
  const r=await pool.query("INSERT INTO world_messages(world_id,user_id,body) SELECT id,$2,$3 FROM worlds WHERE id=$1 AND ((visibility='public' AND status='published') OR owner_id=$2) RETURNING id,body,created_at",[req.params.id,(req as any).user.sub,body.data]);
  return r.rowCount ? res.status(201).json({message:r.rows[0]}) : res.status(404).json({error:"WORLD_NOT_FOUND"});
});

// Presence heartbeat: one active row per authenticated account and world.
app.post("/api/v1/worlds/:id/presence", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const parsed = z.object({
    sessionKey: z.string().trim().min(12).max(80).regex(/^[a-zA-Z0-9_-]+$/),
    x: z.number().finite().min(-70).max(70).default(0),
    z: z.number().finite().min(-70).max(70).default(0)
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_PRESENCE_SESSION" });
  const userId = (req as any).user.sub;
  const result = await pool.query(
    `INSERT INTO world_presence(world_id,user_id,session_key,last_seen,position_x,position_z)
     SELECT id,$2,$3,NOW(),$4,$5 FROM worlds
     WHERE id=$1 AND ((visibility='public' AND status='published') OR owner_id=$2)
     ON CONFLICT (world_id,user_id) WHERE user_id IS NOT NULL
     DO UPDATE SET session_key=EXCLUDED.session_key,last_seen=NOW(),
       position_x=EXCLUDED.position_x,position_z=EXCLUDED.position_z
     RETURNING world_id,last_seen`,
    [req.params.id, userId, parsed.data.sessionKey, parsed.data.x, parsed.data.z]
  );
  if (!result.rowCount) return res.status(404).json({ error: "WORLD_NOT_FOUND" });
  return res.json({ ok: true, last_seen: result.rows[0].last_seen });
});

app.get("/api/v1/worlds/:id/presence", auth, async (req, res) => {
  if (!pool) return dbRequired(res);
  const userId = (req as any).user.sub;
  const access = await pool.query(
    "SELECT id FROM worlds WHERE id=$1 AND ((visibility='public' AND status='published') OR owner_id=$2)",
    [req.params.id, userId]
  );
  if (!access.rowCount) return res.status(404).json({ error: "WORLD_NOT_FOUND" });
  const result = await pool.query(
    `SELECT p.user_id AS id,u.username,u.display_name,p.position_x AS x,p.position_z AS z
     FROM world_presence p JOIN users u ON u.id=p.user_id
     WHERE p.world_id=$1 AND p.user_id<>$2
       AND p.last_seen>=NOW()-INTERVAL '90 seconds'
       AND u.deleted_at IS NULL AND u.banned_at IS NULL
     ORDER BY p.last_seen DESC LIMIT 30`,
    [req.params.id, userId]
  );
  return res.json({ items: result.rows });
});

// KRW bank transfer is the sole enabled checkout method. Orders are pending until verified.
app.post("/api/v1/payments/orders", auth, async (req,res) => {
  if (!pool) return dbRequired(res);
  const parsed=orderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:"INVALID_ORDER"});
  const r=await pool.query("INSERT INTO payment_orders(user_id,product_name,amount,currency,payment_method,status) VALUES($1,$2,$3,'KRW','bank_transfer','pending') RETURNING id,product_name,amount,currency,status,created_at",[(req as any).user.sub,parsed.data.productName,parsed.data.amount]);
  return res.status(201).json({order:r.rows[0],payment:{method:"bank_transfer",bankName:process.env.TRANSFER_BANK_NAME||null,accountNumber:process.env.TRANSFER_ACCOUNT_NUMBER||null,accountHolder:process.env.TRANSFER_ACCOUNT_HOLDER||null,notice:"입금자명과 금액을 주문 정보와 일치시켜 주세요. 입금 확인 후 이용이 활성화됩니다."}});
});
app.get("/api/v1/payments/orders", auth, async (req,res) => {
  if (!pool) return dbRequired(res);
  const r=await pool.query("SELECT id,product_name,amount,currency,status,created_at,paid_at FROM payment_orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",[(req as any).user.sub]);
  return res.json({items:r.rows});
});
app.post("/api/v1/admin/payments/:id/confirm", admin, async (req,res) => {
  if (!pool) return dbRequired(res);
  const r=await pool.query("UPDATE payment_orders SET status='paid',paid_at=NOW() WHERE id=$1 AND status='pending' RETURNING id,status,paid_at",[req.params.id]);
  return r.rowCount ? res.json({order:r.rows[0]}) : res.status(404).json({error:"PENDING_ORDER_NOT_FOUND"});
});
registerWalletRoutes(app, pool, auth, admin);
registerPlatformFeatureRoutes(app, pool, auth, admin);
registerRewardCodeRoutes(app, pool, auth, admin);
app.use((_req,res)=>res.status(404).json({error:"NOT_FOUND"}));
async function bootstrapDeveloperAccount() {
  if (!pool) return;
  const accounts = [
    { username: process.env.LANTERN_SECOND_DEVELOPER_USERNAME, email: process.env.LANTERN_SECOND_DEVELOPER_EMAIL?.toLowerCase(), password: process.env.LANTERN_SECOND_DEVELOPER_PASSWORD }
  ].filter((account:any) => account.username || account.email || account.password);
  for (const account of accounts) {
    const { username, email, password } = account;
    if (!username || !email || !password || password.length < 10 || !/^[^@]+@[^@]+\.[^@]+$/.test(email)) {
      throw new Error("DEVELOPER_BOOTSTRAP_CONFIGURATION_INVALID");
    }
    const existing = await pool.query("SELECT id,username,email FROM users WHERE lower(email)=lower($1) OR lower(username)=lower($2)", [email, username]);
    if (existing.rowCount) {
      const exact = existing.rows.find((u:any) => u.username.toLowerCase() === username.toLowerCase() && u.email.toLowerCase() === email);
      if (!exact) throw new Error("DEVELOPER_BOOTSTRAP_IDENTITY_CONFLICT");
      const passwordHash = await bcrypt.hash(password, 12);
      await pool.query("UPDATE users SET role='developer',password_hash=$2 WHERE id=$1", [exact.id, passwordHash]);
      continue;
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await pool.query("INSERT INTO users(username,email,password_hash,role) VALUES($1,$2,$3,'developer')", [username,email,passwordHash]);
  }
}
async function runMigrations(database: Pool) {
  await database.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  const directory = resolve(process.cwd(), "migrations");
  const files = (await readdir(directory)).filter(name => /^\d+_.+\.sql$/.test(name)).sort();
  for (const filename of files) {
    const alreadyApplied = await database.query("SELECT 1 FROM schema_migrations WHERE filename=$1", [filename]);
    if (alreadyApplied.rowCount) continue;
    const sql = await readFile(join(directory, filename), "utf8");
    const client = await database.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations(filename) VALUES($1)", [filename]);
      await client.query("COMMIT");
      console.log("Applied database migration:", filename);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

async function startServer() {
  if (pool) await runMigrations(pool);
  await bootstrapDeveloperAccount();
  app.listen(port,"0.0.0.0",()=>console.log(`LANTERN API listening on :${port}`));
}
void startServer().catch(error => {
  console.error("LANTERN API startup failed:", error instanceof Error ? error.message : "UNKNOWN_ERROR");
  process.exit(1);
});
