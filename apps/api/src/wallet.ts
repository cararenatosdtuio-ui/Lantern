import type { Express, Request, Response, NextFunction } from "express";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";

type Auth = (req: Request, res: Response, next: NextFunction) => void;
type Admin = (req: Request, res: Response, next: NextFunction) => void;

const topupSchema = z.object({ packageCode: z.enum(["LC_100","LC_500","LC_1000"]) });
const spendSchema = z.object({
  itemId: z.string().trim().min(1).max(100),
  idempotencyKey: z.string().uuid()
});
const packages = {
  LC_100: { amountKrw: 1000, coins: 100 },
  LC_500: { amountKrw: 5000, coins: 500 },
  LC_1000: { amountKrw: 10000, coins: 1000 }
} as const;
const userId = (req: Request) => (req as any).user.sub;

async function withTransaction<T>(pool: Pool, work: (client: PoolClient) => Promise<T>): Promise<T> {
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

export function registerWalletRoutes(app: Express, pool: Pool | null, auth: Auth, admin: Admin) {
  const unavailable = (res: Response) => res.status(503).json({ error: "DATABASE_NOT_CONFIGURED" });

  app.get("/api/v1/wallet", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    await pool.query("INSERT INTO wallet_accounts(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING", [userId(req)]);
    const result = await pool.query("SELECT balance,updated_at FROM wallet_accounts WHERE user_id=$1", [userId(req)]);
    return res.json({ currency: "LC", balance: Number(result.rows[0].balance), cashConversion: false, transfersEnabled: false, packages });
  });

  app.get("/api/v1/wallet/transactions", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const result = await pool.query(
      "SELECT id,kind,amount,balance_after,description,created_at FROM wallet_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100",
      [userId(req)]
    );
    return res.json({ items: result.rows.map((row: any) => ({ ...row, amount: Number(row.amount), balance_after: Number(row.balance_after) })) });
  });

  app.post("/api/v1/wallet/topups", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const parsed = topupSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_PACKAGE" });
    const selected = packages[parsed.data.packageCode];
    const result = await pool.query(
      "INSERT INTO coin_topup_orders(user_id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,status) VALUES($1,$2,$3,$4,$4,0,'app','pending') RETURNING id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,status,created_at",
      [userId(req), parsed.data.packageCode, selected.amountKrw, selected.coins]
    );
    return res.status(201).json({
      order: { ...result.rows[0], amount_krw: Number(result.rows[0].amount_krw), coins: Number(result.rows[0].coins) },
      payment: {
        method: "bank_transfer",
        bankName: process.env.TRANSFER_BANK_NAME || null,
        accountNumber: process.env.TRANSFER_ACCOUNT_NUMBER || null,
        accountHolder: process.env.TRANSFER_ACCOUNT_HOLDER || null,
        notice: "입금 확인 전에는 LC가 지급되지 않습니다. 운영자가 실제 입금 내역을 확인하면 LC가 자동 적립됩니다."
      }
    });
  });

  // Website-only checkout: 20% extra LC compared with in-game top-ups.
  // The server fixes the bonus; the client cannot submit or alter the multiplier.
  app.post("/api/v1/wallet/site-topups", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const allowedOrigin = new URL(process.env.SITE_ORIGIN || "https://lantern-platform.onrender.com").origin;
    if (req.get("origin") !== allowedOrigin) return res.status(403).json({ error: "SITE_CHECKOUT_ONLY" });
    const parsed = topupSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_PACKAGE" });
    const selected = packages[parsed.data.packageCode];
    const bonusCoins = Math.floor(selected.coins / 5);
    const totalCoins = selected.coins + bonusCoins;
    const result = await pool.query(
      "INSERT INTO coin_topup_orders(user_id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,status) VALUES($1,$2,$3,$4,$5,$6,'website','pending') RETURNING id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,status,created_at",
      [userId(req), parsed.data.packageCode, selected.amountKrw, totalCoins, selected.coins, bonusCoins]
    );
    return res.status(201).json({
      order: { ...result.rows[0], amount_krw: Number(result.rows[0].amount_krw), coins: Number(result.rows[0].coins), base_coins: Number(result.rows[0].base_coins), bonus_coins: Number(result.rows[0].bonus_coins) },
      payment: {
        method: "bank_transfer",
        bankName: process.env.TRANSFER_BANK_NAME || null,
        accountNumber: process.env.TRANSFER_ACCOUNT_NUMBER || null,
        accountHolder: process.env.TRANSFER_ACCOUNT_HOLDER || null,
        notice: "사이트 충전 20% 보너스가 포함된 주문입니다. 실제 입금 확인 후 총 LC가 적립됩니다."
      }
    });
  });

  app.get("/api/v1/wallet/topups", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const result = await pool.query(
      "SELECT id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,status,created_at,paid_at FROM coin_topup_orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",
      [userId(req)]
    );
    return res.json({ items: result.rows.map((row: any) => ({ ...row, amount_krw: Number(row.amount_krw), coins: Number(row.coins) })) });
  });

  app.post("/api/v1/wallet/spend", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const parsed = spendSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_SPEND_REQUEST" });
    try {
      const result = await withTransaction(pool, async client => {
        const prior = await client.query(
          "SELECT id,amount,balance_after FROM wallet_ledger WHERE user_id=$1 AND idempotency_key=$2",
          [userId(req), parsed.data.idempotencyKey]
        );
        if (prior.rowCount) return { duplicate: true, transaction: prior.rows[0] };
        const itemResult = await client.query("SELECT id,title,price_lc FROM coin_store_items WHERE id=$1 AND active=true FOR SHARE", [parsed.data.itemId]);
        if (!itemResult.rowCount) throw new Error("ITEM_NOT_AVAILABLE");
        const item = itemResult.rows[0];
        const price = Number(item.price_lc);
        const account = await client.query("SELECT balance FROM wallet_accounts WHERE user_id=$1 FOR UPDATE", [userId(req)]);
        if (!account.rowCount) throw new Error("WALLET_NOT_FOUND");
        const balance = Number(account.rows[0].balance);
        if (balance < price) throw new Error("INSUFFICIENT_LC");
        const nextBalance = balance - price;
        await client.query("UPDATE wallet_accounts SET balance=$2,updated_at=NOW() WHERE user_id=$1", [userId(req), nextBalance]);
        const ledger = await client.query(
          "INSERT INTO wallet_ledger(user_id,kind,amount,balance_after,reference_type,reference_id,description,idempotency_key) VALUES($1,'purchase',$2,$3,'item',$4,$5,$6) RETURNING id,amount,balance_after",
          [userId(req), -price, nextBalance, item.id, item.title, parsed.data.idempotencyKey]
        );
        return { duplicate: false, transaction: ledger.rows[0] };
      });
      return res.json({ ...result, balance: Number(result.transaction.balance_after) });
    } catch (error: any) {
      if (error.message === "INSUFFICIENT_LC") return res.status(409).json({ error: "INSUFFICIENT_LC" });
      if (error.message === "WALLET_NOT_FOUND") return res.status(404).json({ error: "WALLET_NOT_FOUND" });
      if (error.message === "ITEM_NOT_AVAILABLE") return res.status(404).json({ error: "ITEM_NOT_AVAILABLE" });
      if (error.code === "23505") return res.status(409).json({ error: "DUPLICATE_TRANSACTION" });
      return res.status(500).json({ error: "PURCHASE_FAILED" });
    }
  });

  // Called only after an operator has matched a real bank deposit. LC credit is atomic and idempotent.
  app.post("/api/v1/admin/wallet/topups/:id/confirm", admin, async (req, res) => {
    if (!pool) return unavailable(res);
    try {
      const order = await withTransaction(pool, async client => {
        const found = await client.query("SELECT * FROM coin_topup_orders WHERE id=$1 FOR UPDATE", [req.params.id]);
        if (!found.rowCount || found.rows[0].status !== "pending") throw new Error("PENDING_ORDER_NOT_FOUND");
        const row = found.rows[0];
        await client.query("INSERT INTO wallet_accounts(user_id,balance) VALUES($1,0) ON CONFLICT(user_id) DO NOTHING", [row.user_id]);
        const account = await client.query("SELECT balance FROM wallet_accounts WHERE user_id=$1 FOR UPDATE", [row.user_id]);
        const nextBalance = Number(account.rows[0].balance) + Number(row.coins);
        await client.query("UPDATE wallet_accounts SET balance=$2,updated_at=NOW() WHERE user_id=$1", [row.user_id,nextBalance]);
        await client.query(
          "INSERT INTO wallet_ledger(user_id,kind,amount,balance_after,reference_type,reference_id,description,idempotency_key) VALUES($1,'topup',$2,$3,'topup_order',$4,$5,$6)",
          [row.user_id,row.coins,nextBalance,row.id, row.purchase_channel === "website" ? "LANTERN 사이트 충전 (+20% 보너스)" : "LANTERN 인게임 충전", "topup:"+row.id]
        );
        const updated = await client.query("UPDATE coin_topup_orders SET status='paid',paid_at=NOW() WHERE id=$1 RETURNING id,status,coins,paid_at", [row.id]);
        return { ...updated.rows[0], balance: nextBalance };
      });
      return res.json({ order });
    } catch (error: any) {
      return error.message === "PENDING_ORDER_NOT_FOUND"
        ? res.status(404).json({ error: "PENDING_ORDER_NOT_FOUND" })
        : res.status(500).json({ error: "TOPUP_CONFIRM_FAILED" });
    }
  });

  // Explicitly no cash-out, user-to-user transfer, or conversion routes exist.
}
