import type { Express, Request, Response, NextFunction } from "express";
import type { Pool, PoolClient } from "pg";
import { randomBytes } from "node:crypto";
import { z } from "zod";

type Guard = (req: Request, res: Response, next: NextFunction) => void;
const userId = (req: Request) => (req as any).user.sub;
const createSchema = z.object({
  rewardLc: z.number().int().min(100).max(500),
  expiresInHours: z.number().int().min(1).max(72).default(24)
});
const redeemSchema = z.object({
  code: z.string().trim().min(8).max(24).transform(value => value.toUpperCase()).refine(value => /^[A-Z0-9-]+$/.test(value))
});

async function transaction<T>(pool: Pool, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function registerRewardCodeRoutes(app: Express, pool: Pool | null, auth: Guard, developer: Guard) {
  const unavailable = (res: Response) => res.status(503).json({ error: "DATABASE_NOT_CONFIGURED" });

  // Developer-only issuance: the server generates the secret and fixes its reward and expiry.
  app.post("/api/v1/developer/codes", developer, async (req, res) => {
    if (!pool) return unavailable(res);
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_REWARD_CODE", message: "보상은 100~500 LC, 유효시간은 1~72시간으로 설정해 주세요." });
    try {
      const code = "LANTERN-" + randomBytes(5).toString("hex").toUpperCase();
      const created = await pool.query(
        "INSERT INTO developer_reward_codes(code,reward_lc,created_by,expires_at) VALUES($1,$2,$3,NOW()+($4::int * INTERVAL '1 hour')) RETURNING id,code,reward_lc,created_at,expires_at",
        [code, parsed.data.rewardLc, userId(req), parsed.data.expiresInHours]
      );
      return res.status(201).json({ code: created.rows[0] });
    } catch {
      return res.status(500).json({ error: "REWARD_CODE_CREATE_FAILED" });
    }
  });

  // A developer can only inspect codes issued by their own account.
  app.get("/api/v1/developer/codes", developer, async (req, res) => {
    if (!pool) return unavailable(res);
    const result = await pool.query(
      `SELECT c.id,c.code,c.reward_lc,c.created_at,c.expires_at,c.redeemed_at,
        u.username AS redeemed_by_username,
        CASE WHEN c.redeemed_at IS NOT NULL THEN 'redeemed'
             WHEN c.expires_at <= NOW() THEN 'expired'
             ELSE 'available' END AS status
       FROM developer_reward_codes c
       LEFT JOIN users u ON u.id=c.redeemed_by
       WHERE c.created_by=$1
       ORDER BY c.created_at DESC LIMIT 100`,
      [userId(req)]
    );
    return res.json({ items: result.rows.map((row: any) => ({ ...row, reward_lc: Number(row.reward_lc) })) });
  });

  // Row locking and the wallet ledger write happen in one transaction. Concurrent claims
  // serialize on the code row, so exactly one user can receive the reward.
  app.post("/api/v1/reward-codes/redeem", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const parsed = redeemSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_CODE", message: "코드를 다시 확인해 주세요." });
    try {
      const claim = await transaction(pool, async client => {
        const found = await client.query(
          "SELECT id,code,reward_lc,created_by,expires_at,redeemed_by FROM developer_reward_codes WHERE code=$1 FOR UPDATE",
          [parsed.data.code]
        );
        if (!found.rowCount) throw new Error("CODE_NOT_FOUND");
        const row = found.rows[0];
        if (row.created_by === userId(req)) throw new Error("CANNOT_REDEEM_OWN_CODE");
        if (row.redeemed_by) throw new Error("CODE_ALREADY_USED");
        if (new Date(row.expires_at).getTime() <= Date.now()) throw new Error("CODE_EXPIRED");

        await client.query("INSERT INTO wallet_accounts(user_id,balance) VALUES($1,0) ON CONFLICT(user_id) DO NOTHING", [userId(req)]);
        const account = await client.query("SELECT balance FROM wallet_accounts WHERE user_id=$1 FOR UPDATE", [userId(req)]);
        const reward = Number(row.reward_lc);
        const balance = Number(account.rows[0].balance) + reward;
        await client.query("UPDATE wallet_accounts SET balance=$2,updated_at=NOW() WHERE user_id=$1", [userId(req), balance]);
        await client.query(
          `INSERT INTO wallet_ledger(user_id,kind,amount,balance_after,reference_type,reference_id,description,idempotency_key)
           VALUES($1,'adjustment',$2,$3,'developer_reward_code',$4,$5,$6)`,
          [userId(req), reward, balance, row.id, "개발자 보상 코드 사용", "reward-code:" + row.id]
        );
        await client.query(
          "UPDATE developer_reward_codes SET redeemed_by=$2,redeemed_at=NOW() WHERE id=$1 AND redeemed_by IS NULL",
          [row.id, userId(req)]
        );
        return { code: row.code, rewardLc: reward, balance };
      });
      return res.json({ redeemed: true, ...claim });
    } catch (error: any) {
      const messages: Record<string, string> = {
        CODE_NOT_FOUND: "존재하지 않는 코드예요.",
        CODE_ALREADY_USED: "이미 다른 사용자가 먼저 사용한 코드예요.",
        CODE_EXPIRED: "사용 기간이 끝난 코드예요.",
        CANNOT_REDEEM_OWN_CODE: "직접 만든 보상 코드는 사용할 수 없어요."
      };
      const known = messages[error?.message];
      if (known) return res.status(error.message === "CODE_ALREADY_USED" ? 409 : 400).json({ error: error.message, message: known });
      if (error?.code === "23505") return res.status(409).json({ error: "CODE_ALREADY_USED", message: "이미 사용한 코드예요." });
      return res.status(500).json({ error: "REWARD_CODE_REDEEM_FAILED", message: "코드 보상을 지급하지 못했어요. 다시 시도해 주세요." });
    }
  });

  app.get("/api/v1/reward-codes/history", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const result = await pool.query(
      `SELECT code,reward_lc,redeemed_at FROM developer_reward_codes
       WHERE redeemed_by=$1 ORDER BY redeemed_at DESC LIMIT 50`,
      [userId(req)]
    );
    return res.json({ items: result.rows.map((row: any) => ({ ...row, reward_lc: Number(row.reward_lc) })) });
  });
}
