import type { Express, Request, Response, NextFunction } from "express";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";

type Guard = (req: Request, res: Response, next: NextFunction) => void;
const uid = (req: Request) => (req as any).user.sub;
const postInput = z.object({ body: z.string().trim().min(1).max(3000), attachmentUrl: z.string().url().max(2048).optional() });
const commentInput = z.object({ body: z.string().trim().min(1).max(1200) });
const reportInput = z.object({
  targetType: z.enum(["user","world","post","comment"]),
  targetId: z.string().trim().min(1).max(100),
  reason: z.enum(["spam","harassment","sexual_content","violence","copyright","other"]),
  details: z.string().trim().max(1000).default("")
});
const avatarInput = z.object({
  version: z.literal(1),
  preset: z.string().trim().min(1).max(60),
  colors: z.record(z.string().regex(/^#[0-9A-Fa-f]{6}$/)).default({})
});
const itemInput = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(""),
  itemType: z.enum(["avatar_item","game_pass","world_asset"]),
  priceLc: z.number().int().min(0).max(100000000),
  assetUrl: z.string().url().max(2048).optional()
});
const revisionInput = z.object({
  label: z.string().trim().max(100).default(""),
  scene: z.object({ version: z.number().int().min(1).max(100), objects: z.array(z.record(z.unknown())).max(2000) })
});

async function tx<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try { await client.query("BEGIN"); const value = await fn(client); await client.query("COMMIT"); return value; }
  catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export function registerPlatformFeatureRoutes(app: Express, pool: Pool | null, auth: Guard, admin: Guard) {
  const db = (res: Response) => res.status(503).json({ error: "DATABASE_NOT_CONFIGURED" });

  // Community feed. Blocked authors are filtered in both directions.
  app.get("/api/v1/community/posts", async (req, res) => {
    if (!pool) return db(res);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const cursor = typeof req.query.before === "string" ? req.query.before : null;
    const viewer = typeof req.headers.authorization === "string" ? null : null;
    const result = await pool.query(
      `SELECT p.id,p.body,p.attachment_url,p.created_at,u.id AS author_id,u.username,u.display_name,
        (SELECT COUNT(*)::int FROM community_comments c WHERE c.post_id=p.id AND c.status='published') AS comment_count
       FROM community_posts p JOIN users u ON u.id=p.author_id
       WHERE p.status='published' AND ($1::timestamptz IS NULL OR p.created_at<$1)
       ORDER BY p.created_at DESC LIMIT $2`, [cursor, limit]
    );
    return res.json({ items: result.rows });
  });


  app.get("/api/v1/community/feed", auth, async (req, res) => {
    if (!pool) return db(res);
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 20;
    const before = typeof req.query.before === "string" && !Number.isNaN(Date.parse(req.query.before)) ? req.query.before : null;
    const r = await pool.query(
      `SELECT p.id,p.body,p.attachment_url,p.created_at,u.id AS author_id,u.username,u.display_name,
        (SELECT COUNT(*)::int FROM community_comments c WHERE c.post_id=p.id AND c.status='published') AS comment_count
       FROM community_posts p JOIN users u ON u.id=p.author_id
       WHERE p.status='published' AND ($2::timestamptz IS NULL OR p.created_at<$2)
         AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=$1 AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=$1))
       ORDER BY p.created_at DESC LIMIT $3`,
      [uid(req), before, limit]
    );
    return res.json({ items: r.rows });
  });

  app.post("/api/v1/community/posts", auth, async (req, res) => {
    if (!pool) return db(res);
    const parsed = postInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_POST" });
    const r = await pool.query(
      "INSERT INTO community_posts(author_id,body,attachment_url) VALUES($1,$2,$3) RETURNING id,body,attachment_url,status,created_at",
      [uid(req), parsed.data.body, parsed.data.attachmentUrl ?? null]
    );
    return res.status(201).json({ post: r.rows[0] });
  });

  app.delete("/api/v1/community/posts/:id", auth, async (req, res) => {
    if (!pool) return db(res);
    const r = await pool.query("UPDATE community_posts SET status='removed',updated_at=NOW() WHERE id=$1 AND author_id=$2 AND status='published' RETURNING id,status", [req.params.id, uid(req)]);
    return r.rowCount ? res.json({ post: r.rows[0] }) : res.status(404).json({ error: "POST_NOT_FOUND" });
  });

  app.get("/api/v1/community/posts/:id/comments", async (req, res) => {
    if (!pool) return db(res);
    const r = await pool.query(
      "SELECT c.id,c.body,c.created_at,u.id AS author_id,u.username,u.display_name FROM community_comments c JOIN users u ON u.id=c.author_id JOIN community_posts p ON p.id=c.post_id WHERE c.post_id=$1 AND c.status='published' AND p.status='published' ORDER BY c.created_at ASC LIMIT 100",
      [req.params.id]
    );
    return res.json({ items: r.rows });
  });

  app.post("/api/v1/community/posts/:id/comments", auth, async (req, res) => {
    if (!pool) return db(res);
    const parsed = commentInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_COMMENT" });
    const r = await pool.query(
      "INSERT INTO community_comments(post_id,author_id,body) SELECT id,$2,$3 FROM community_posts WHERE id=$1 AND status='published' RETURNING id,post_id,body,created_at",
      [req.params.id, uid(req), parsed.data.body]
    );
    return r.rowCount ? res.status(201).json({ comment: r.rows[0] }) : res.status(404).json({ error: "POST_NOT_FOUND" });
  });

  // Users can report content and block other accounts.
  app.post("/api/v1/reports", auth, async (req, res) => {
    if (!pool) return db(res);
    const parsed = reportInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_REPORT" });
    const r = await pool.query(
      "INSERT INTO content_reports(reporter_id,target_type,target_id,reason,details) VALUES($1,$2,$3,$4,$5) RETURNING id,status,created_at",
      [uid(req), parsed.data.targetType, parsed.data.targetId, parsed.data.reason, parsed.data.details]
    );
    return res.status(201).json({ report: r.rows[0] });
  });

  app.post("/api/v1/users/:id/block", auth, async (req, res) => {
    if (!pool) return db(res);
    if (req.params.id === uid(req)) return res.status(400).json({ error: "CANNOT_BLOCK_SELF" });
    const exists = await pool.query("SELECT id FROM users WHERE id=$1", [req.params.id]);
    if (!exists.rowCount) return res.status(404).json({ error: "USER_NOT_FOUND" });
    await pool.query("INSERT INTO user_blocks(blocker_id,blocked_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [uid(req), req.params.id]);
    return res.status(201).json({ blocked: true });
  });

  app.delete("/api/v1/users/:id/block", auth, async (req, res) => {
    if (!pool) return db(res);
    await pool.query("DELETE FROM user_blocks WHERE blocker_id=$1 AND blocked_id=$2", [uid(req), req.params.id]);
    return res.json({ blocked: false });
  });

  // Avatar presets are versioned JSON data, never executable client code.
  app.get("/api/v1/me/avatar", auth, async (req, res) => {
    if (!pool) return db(res);
    const r = await pool.query("SELECT avatar_data,updated_at FROM user_avatars WHERE user_id=$1", [uid(req)]);
    return res.json(r.rows[0] || { avatar_data: { version: 1, preset: "lantern-default", colors: {} }, updated_at: null });
  });

  app.put("/api/v1/me/avatar", auth, async (req, res) => {
    if (!pool) return db(res);
    const parsed = avatarInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_AVATAR" });
    const r = await pool.query(
      "INSERT INTO user_avatars(user_id,avatar_data,updated_at) VALUES($1,$2::jsonb,NOW()) ON CONFLICT(user_id) DO UPDATE SET avatar_data=EXCLUDED.avatar_data,updated_at=NOW() RETURNING avatar_data,updated_at",
      [uid(req), JSON.stringify(parsed.data)]
    );
    return res.json(r.rows[0]);
  });

  // Creator catalog. Publishing is restricted to the creator; purchases debit LC atomically.
  app.get("/api/v1/market/items", async (req, res) => {
    if (!pool) return db(res);
    const type = typeof req.query.type === "string" ? req.query.type : null;
    const r = await pool.query(
      "SELECT i.id,i.title,i.description,i.item_type,i.price_lc,i.asset_url,i.created_at,u.username AS creator FROM creator_catalog_items i JOIN users u ON u.id=i.creator_id WHERE i.status='published' AND ($1::text IS NULL OR i.item_type=$1) ORDER BY i.created_at DESC LIMIT 100",
      [type]
    );
    return res.json({ items: r.rows.map((x: any) => ({ ...x, price_lc: Number(x.price_lc) })) });
  });

  app.post("/api/v1/market/items", auth, async (req, res) => {
    if (!pool) return db(res);
    const parsed = itemInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_ITEM" });
    const r = await pool.query(
      "INSERT INTO creator_catalog_items(creator_id,title,description,item_type,price_lc,asset_url) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
      [uid(req), parsed.data.title, parsed.data.description, parsed.data.itemType, parsed.data.priceLc, parsed.data.assetUrl ?? null]
    );
    return res.status(201).json({ item: r.rows[0] });
  });

  app.post("/api/v1/market/items/:id/publish", auth, async (req, res) => {
    if (!pool) return db(res);
    const r = await pool.query("UPDATE creator_catalog_items SET status='published',updated_at=NOW() WHERE id=$1 AND creator_id=$2 AND status='draft' RETURNING id,status", [req.params.id, uid(req)]);
    return r.rowCount ? res.json({ item: r.rows[0] }) : res.status(404).json({ error: "ITEM_NOT_FOUND" });
  });

  app.get("/api/v1/me/inventory", auth, async (req, res) => {
    if (!pool) return db(res);
    const r = await pool.query(
      "SELECT i.id,i.title,i.description,i.item_type,i.asset_url,inv.acquired_at,inv.purchase_price_lc FROM user_inventory inv JOIN creator_catalog_items i ON i.id=inv.item_id WHERE inv.user_id=$1 ORDER BY inv.acquired_at DESC",
      [uid(req)]
    );
    return res.json({ items: r.rows.map((x: any) => ({ ...x, purchase_price_lc: Number(x.purchase_price_lc) })) });
  });

  app.post("/api/v1/market/items/:id/purchase", auth, async (req, res) => {
    if (!pool) return db(res);
    try {
      const result = await tx(pool, async client => {
        const itemResult = await client.query("SELECT id,creator_id,title,price_lc FROM creator_catalog_items WHERE id=$1 AND status='published' FOR SHARE", [req.params.id]);
        if (!itemResult.rowCount) throw new Error("ITEM_NOT_FOUND");
        const item = itemResult.rows[0];
        if (item.creator_id === uid(req)) throw new Error("CANNOT_BUY_OWN_ITEM");
        const prior = await client.query("SELECT item_id FROM user_inventory WHERE user_id=$1 AND item_id=$2", [uid(req), item.id]);
        if (prior.rowCount) throw new Error("ALREADY_OWNED");
        const price = Number(item.price_lc);
        await client.query(
          "INSERT INTO wallet_accounts(user_id,balance) VALUES($1,0),($2,0) ON CONFLICT(user_id) DO NOTHING",
          [uid(req), item.creator_id]
        );
        const wallets = await client.query(
          "SELECT user_id,balance FROM wallet_accounts WHERE user_id=ANY($1::uuid[]) ORDER BY user_id FOR UPDATE",
          [[uid(req), item.creator_id]]
        );
        const buyerBalance = Number(wallets.rows.find((w: any) => w.user_id === uid(req))?.balance ?? 0);
        const creatorBalance = Number(wallets.rows.find((w: any) => w.user_id === item.creator_id)?.balance ?? 0);
        if (buyerBalance < price) throw new Error("INSUFFICIENT_LC");
        const nextBuyer = buyerBalance - price;
        const nextCreator = creatorBalance + price;
        await client.query("UPDATE wallet_accounts SET balance=$2,updated_at=NOW() WHERE user_id=$1", [uid(req), nextBuyer]);
        await client.query("INSERT INTO user_inventory(user_id,item_id,purchase_price_lc) VALUES($1,$2,$3)", [uid(req), item.id, price]);
        if (price > 0) {
          await client.query("UPDATE wallet_accounts SET balance=$2,updated_at=NOW() WHERE user_id=$1", [item.creator_id, nextCreator]);
          await client.query(
            "INSERT INTO wallet_ledger(user_id,kind,amount,balance_after,reference_type,reference_id,description,idempotency_key) VALUES($1,'purchase',$2,$3,'catalog_item',$4,$5,$6)",
            [uid(req), -price, nextBuyer, item.id, item.title, "market:"+uid(req)+":"+item.id]
          );
          await client.query(
            "INSERT INTO wallet_ledger(user_id,kind,amount,balance_after,reference_type,reference_id,description,idempotency_key) VALUES($1,'adjustment',$2,$3,'creator_sale',$4,$5,$6)",
            [item.creator_id, price, nextCreator, item.id, "크리에이터 판매 수익: "+item.title, "sale:"+uid(req)+":"+item.id]
          );
        }
        return { itemId: item.id, balance: nextBuyer, creatorEarningsLc: price };
      });
      return res.status(201).json({ purchased: true, ...result });
    } catch (error: any) {
      const known = ["ITEM_NOT_FOUND","CANNOT_BUY_OWN_ITEM","ALREADY_OWNED","INSUFFICIENT_LC"];
      if (known.includes(error.message)) return res.status(error.message === "INSUFFICIENT_LC" ? 409 : 400).json({ error: error.message });
      return res.status(500).json({ error: "PURCHASE_FAILED" });
    }
  });

  // Immutable world snapshots let creators recover earlier saved versions.
  app.get("/api/v1/worlds/:id/revisions", auth, async (req, res) => {
    if (!pool) return db(res);
    const owner = await pool.query("SELECT id FROM worlds WHERE id=$1 AND owner_id=$2", [req.params.id, uid(req)]);
    if (!owner.rowCount) return res.status(404).json({ error: "WORLD_NOT_FOUND" });
    const r = await pool.query("SELECT id,version,label,created_at FROM world_revisions WHERE world_id=$1 ORDER BY version DESC LIMIT 50", [req.params.id]);
    return res.json({ items: r.rows });
  });

  app.post("/api/v1/worlds/:id/revisions", auth, async (req, res) => {
    if (!pool) return db(res);
    const parsed = revisionInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_REVISION" });
    try {
      const r = await tx(pool, async client => {
        const owner = await client.query("SELECT id FROM worlds WHERE id=$1 AND owner_id=$2 FOR UPDATE", [req.params.id, uid(req)]);
        if (!owner.rowCount) throw new Error("WORLD_NOT_FOUND");
        const latest = await client.query("SELECT COALESCE(MAX(version),0)+1 AS next FROM world_revisions WHERE world_id=$1", [req.params.id]);
        const version = Number(latest.rows[0].next);
        await client.query("UPDATE worlds SET scene_data=$3::jsonb,updated_at=NOW() WHERE id=$1 AND owner_id=$2", [req.params.id, uid(req), JSON.stringify(parsed.data.scene)]);
        const saved = await client.query(
          "INSERT INTO world_revisions(world_id,author_id,version,label,scene_data) VALUES($1,$2,$3,$4,$5::jsonb) RETURNING id,version,label,created_at",
          [req.params.id, uid(req), version, parsed.data.label, JSON.stringify(parsed.data.scene)]
        );
        return saved.rows[0];
      });
      return res.status(201).json({ revision: r });
    } catch (error: any) {
      return error.message === "WORLD_NOT_FOUND" ? res.status(404).json({ error: "WORLD_NOT_FOUND" }) : res.status(409).json({ error: "REVISION_CONFLICT_RETRY" });
    }
  });

  app.post("/api/v1/worlds/:id/revisions/:revisionId/restore", auth, async (req, res) => {
    if (!pool) return db(res);
    const r = await tx(pool, async client => {
      const owner = await client.query("SELECT id FROM worlds WHERE id=$1 AND owner_id=$2 FOR UPDATE", [req.params.id, uid(req)]);
      if (!owner.rowCount) return null;
      const revision = await client.query("SELECT scene_data FROM world_revisions WHERE id=$1 AND world_id=$2", [req.params.revisionId, req.params.id]);
      if (!revision.rowCount) return null;
      await client.query("UPDATE worlds SET scene_data=$3::jsonb,updated_at=NOW() WHERE id=$1 AND owner_id=$2", [req.params.id, uid(req), JSON.stringify(revision.rows[0].scene_data)]);
      const latest = await client.query("SELECT COALESCE(MAX(version),0)+1 AS next FROM world_revisions WHERE world_id=$1", [req.params.id]);
      await client.query("INSERT INTO world_revisions(world_id,author_id,version,label,scene_data) VALUES($1,$2,$3,$4,$5::jsonb)", [req.params.id, uid(req), Number(latest.rows[0].next), "복원된 버전", JSON.stringify(revision.rows[0].scene_data)]);
      return { restored: true };
    });
    return r ? res.json(r) : res.status(404).json({ error: "WORLD_OR_REVISION_NOT_FOUND" });
  });


  app.patch("/api/v1/admin/content/:type/:id", admin, async (req, res) => {
    if (!pool) return db(res);
    const type = z.enum(["post","comment","world"]).safeParse(req.params.type);
    const parsed = z.object({ action: z.enum(["hide","remove","restore"]), reason: z.string().trim().max(1000).default("") }).safeParse(req.body);
    if (!type.success || !parsed.success) return res.status(400).json({ error: "INVALID_MODERATION_ACTION" });
    const table = type.data === "post" ? "community_posts" : type.data === "comment" ? "community_comments" : "worlds";
    const nextStatus = parsed.data.action === "hide" ? (type.data === "world" ? "archived" : "hidden") :
      parsed.data.action === "remove" ? (type.data === "world" ? "archived" : "removed") :
      (type.data === "world" ? "draft" : "published");
    const r = await pool.query(`UPDATE ${table} SET status=$2 WHERE id=$1 RETURNING id,status`, [req.params.id, nextStatus]);
    if (!r.rowCount) return res.status(404).json({ error: "CONTENT_NOT_FOUND" });
    await pool.query(
      "INSERT INTO moderation_actions(moderator_id,target_type,target_id,action,reason) VALUES($1,$2,$3,$4,$5)",
      [(req as any).user?.sub || null, type.data, req.params.id, parsed.data.action, parsed.data.reason]
    );
    return res.json({ content: r.rows[0] });
  });

  // Moderation queue and report state changes are operator-only.
  app.get("/api/v1/admin/reports", admin, async (req, res) => {
    if (!pool) return db(res);
    const status = typeof req.query.status === "string" ? req.query.status : "open";
    const r = await pool.query(
      "SELECT r.*,u.username AS reporter_username FROM content_reports r JOIN users u ON u.id=r.reporter_id WHERE r.status=$1 ORDER BY r.created_at ASC LIMIT 100",
      [status]
    );
    return res.json({ items: r.rows });
  });

  app.patch("/api/v1/admin/reports/:id", admin, async (req, res) => {
    if (!pool) return db(res);
    const parsed = z.object({ status: z.enum(["reviewing","resolved","dismissed"]) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_REPORT_STATUS" });
    const r = await pool.query(
      "UPDATE content_reports SET status=$2,reviewed_at=CASE WHEN $2 IN ('resolved','dismissed') THEN NOW() ELSE reviewed_at END WHERE id=$1 AND status IN ('open','reviewing') RETURNING id,status,reviewed_at",
      [req.params.id, parsed.data.status]
    );
    return r.rowCount ? res.json({ report: r.rows[0] }) : res.status(404).json({ error: "REPORT_NOT_FOUND" });
  });
}
