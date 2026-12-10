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
    const [result, profile] = await Promise.all([
      pool.query("SELECT balance,updated_at FROM wallet_accounts WHERE user_id=$1", [userId(req)]),
      pool.query("SELECT role FROM users WHERE id=$1", [userId(req)])
    ]);
    const unlimited = ["developer", "admin"].includes(profile.rows[0]?.role);
    return res.json({ currency: "LC", balance: unlimited ? "INF" : Number(result.rows[0].balance), unlimited, cashConversion: false, transfersEnabled: false, packages });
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
    if (!process.env.TRANSFER_BANK_NAME || !process.env.TRANSFER_ACCOUNT_NUMBER || !process.env.TRANSFER_ACCOUNT_HOLDER) {
      return res.status(503).json({ error: "PAYMENT_METHOD_NOT_CONFIGURED", message: "토스 결제 키 또는 수취 계좌가 설정되지 않았어요." });
    }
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
      "SELECT id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,payment_provider,payment_method,receipt_url,status,created_at,paid_at FROM coin_topup_orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",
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
        if (prior.rowCount) {
          const profile = await client.query("SELECT role FROM users WHERE id=$1", [userId(req)]);
          return { duplicate: true, transaction: prior.rows[0], unlimited: ["developer", "admin"].includes(profile.rows[0]?.role) };
        }
        const itemResult = await client.query("SELECT id,title,price_lc FROM coin_store_items WHERE id=$1 AND active=true FOR SHARE", [parsed.data.itemId]);
        if (!itemResult.rowCount) throw new Error("ITEM_NOT_AVAILABLE");
        const item = itemResult.rows[0];
        const price = Number(item.price_lc);
        const account = await client.query("SELECT balance FROM wallet_accounts WHERE user_id=$1 FOR UPDATE", [userId(req)]);
        if (!account.rowCount) throw new Error("WALLET_NOT_FOUND");
        const profile = await client.query("SELECT role FROM users WHERE id=$1", [userId(req)]);
        const unlimited = ["developer", "admin"].includes(profile.rows[0]?.role);
        const balance = Number(account.rows[0].balance);
        if (!unlimited && balance < price) throw new Error("INSUFFICIENT_LC");
        const nextBalance = unlimited ? balance : balance - price;
        if (!unlimited) {
          await client.query("UPDATE wallet_accounts SET balance=$2,updated_at=NOW() WHERE user_id=$1", [userId(req), nextBalance]);
        }
        const ledger = await client.query(
          "INSERT INTO wallet_ledger(user_id,kind,amount,balance_after,reference_type,reference_id,description,idempotency_key) VALUES($1,'purchase',$2,$3,'item',$4,$5,$6) RETURNING id,amount,balance_after",
          [userId(req), -price, nextBalance, item.id, item.title, parsed.data.idempotencyKey]
        );
        return { duplicate: false, transaction: ledger.rows[0], unlimited };
      });
      return res.json({ ...result, balance: result.unlimited ? "INF" : Number(result.transaction.balance_after), unlimited: Boolean(result.unlimited) });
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
        if (row.payment_provider !== "bank_transfer") throw new Error("MANUAL_BANK_TRANSFER_ONLY");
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

  // Payment availability is server-controlled; public client key is never confused with a secret.
  app.get("/api/v1/wallet/payment-options", auth, async (_req, res) => {
    return res.json({
      website: {
        tossPayments: Boolean(process.env.TOSS_CLIENT_KEY && process.env.TOSS_SECRET_KEY),
        bankTransfer: Boolean(process.env.TRANSFER_BANK_NAME && process.env.TRANSFER_ACCOUNT_NUMBER && process.env.TRANSFER_ACCOUNT_HOLDER)
      },
      native: {
        storeBillingRequired: true,
        googlePlayBillingConfigured: false,
        appleInAppPurchaseConfigured: false
      }
    });
  });

  // Creates a server-priced Toss order. Client-supplied totals are never trusted.
  app.post("/api/v1/wallet/toss-orders", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const allowedOrigin = new URL(process.env.SITE_ORIGIN || "https://lantern-platform.onrender.com").origin;
    if (req.get("origin") !== allowedOrigin) return res.status(403).json({ error: "WEBSITE_CHECKOUT_ONLY" });
    const clientKey = process.env.TOSS_CLIENT_KEY;
    if (!clientKey || !process.env.TOSS_SECRET_KEY) return res.status(503).json({ error: "TOSS_PAYMENTS_NOT_CONFIGURED" });
    const parsed = topupSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_PACKAGE" });
    const selected = packages[parsed.data.packageCode];
    const bonusCoins = Math.floor(selected.coins / 5);
    const totalCoins = selected.coins + bonusCoins;
    const user = await pool.query("SELECT payment_customer_key FROM users WHERE id=$1", [userId(req)]);
    if (!user.rowCount) return res.status(404).json({ error: "USER_NOT_FOUND" });
    const created = await pool.query(
      `INSERT INTO coin_topup_orders
       (user_id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,payment_provider,status)
       VALUES($1,$2,$3,$4,$5,$6,'website','toss','pending')
       RETURNING id,package_code,amount_krw,coins,base_coins,bonus_coins,purchase_channel,payment_provider,status,created_at`,
      [userId(req), parsed.data.packageCode, selected.amountKrw, totalCoins, selected.coins, bonusCoins]
    );
    const row = created.rows[0];
    return res.status(201).json({
      order: {
        ...row,
        amount_krw: Number(row.amount_krw),
        coins: Number(row.coins),
        base_coins: Number(row.base_coins),
        bonus_coins: Number(row.bonus_coins)
      },
      toss: {
        clientKey,
        customerKey: String(user.rows[0].payment_customer_key),
        orderId: String(row.id),
        orderName: `LANTERN LC ${Number(row.coins).toLocaleString("en-US")}`
      }
    });
  });

  // Confirms the provider-side payment, checks the server-stored amount, then credits LC once.
  app.post("/api/v1/wallet/toss-confirm", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const parsed = z.object({
      orderId: z.string().uuid(),
      paymentKey: z.string().min(1).max(200),
      amount: z.number().int().positive()
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_PAYMENT_CONFIRMATION" });
    const secretKey = process.env.TOSS_SECRET_KEY;
    if (!secretKey) return res.status(503).json({ error: "TOSS_PAYMENTS_NOT_CONFIGURED" });

    const found = await pool.query(
      "SELECT id,user_id,amount_krw,coins,status,payment_provider,payment_key FROM coin_topup_orders WHERE id=$1 AND user_id=$2",
      [parsed.data.orderId, userId(req)]
    );
    if (!found.rowCount) return res.status(404).json({ error: "TOPUP_ORDER_NOT_FOUND" });
    const order = found.rows[0];
    if (order.payment_provider !== "toss") return res.status(409).json({ error: "PAYMENT_PROVIDER_MISMATCH" });
    if (Number(order.amount_krw) !== parsed.data.amount) return res.status(409).json({ error: "PAYMENT_AMOUNT_MISMATCH" });
    if (order.status === "paid") {
      if (order.payment_key !== parsed.data.paymentKey) return res.status(409).json({ error: "ORDER_ALREADY_PAID" });
      const account = await pool.query("SELECT balance FROM wallet_accounts WHERE user_id=$1", [userId(req)]);
      return res.json({ paid: true, duplicate: true, orderId: order.id, balance: Number(account.rows[0]?.balance || 0) });
    }
    if (order.status !== "pending") return res.status(409).json({ error: "ORDER_NOT_PAYABLE" });

    const authHeader = "Basic " + Buffer.from(secretKey + ":").toString("base64");
    let payment: any = null;
    let providerError = "TOSS_CONFIRM_FAILED";
    try {
      const response = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
        method: "POST",
        headers: { Authorization: authHeader, "Content-Type": "application/json" },
        body: JSON.stringify({ paymentKey: parsed.data.paymentKey, orderId: order.id, amount: Number(order.amount_krw) })
      });
      payment = await response.json();
      if (!response.ok) {
        providerError = payment?.code || providerError;
        payment = null;
      }
    } catch {
      providerError = "TOSS_PROVIDER_UNAVAILABLE";
    }

    // A network interruption can happen after Toss has accepted the confirmation.
    // Query by paymentKey before reporting failure so users can safely retry.
    if (!payment) {
      try {
        const response = await fetch("https://api.tosspayments.com/v1/payments/" + encodeURIComponent(parsed.data.paymentKey), {
          headers: { Authorization: authHeader }
        });
        const queried = await response.json();
        if (response.ok && queried?.status === "DONE") payment = queried;
      } catch { /* a later client retry may recover */ }
    }
    if (!payment || payment.status !== "DONE" || payment.orderId !== order.id || Number(payment.totalAmount) !== Number(order.amount_krw)) {
      return res.status(402).json({ error: providerError, message: "결제 승인 정보를 확인하지 못했어요. 주문 내역을 새로고침한 뒤 다시 확인해 주세요." });
    }

    try {
      const credited = await withTransaction(pool, async client => {
        const locked = await client.query("SELECT * FROM coin_topup_orders WHERE id=$1 AND user_id=$2 FOR UPDATE", [order.id, userId(req)]);
        if (!locked.rowCount) throw new Error("TOPUP_ORDER_NOT_FOUND");
        const current = locked.rows[0];
        if (current.status === "paid") {
          if (current.payment_key !== parsed.data.paymentKey) throw new Error("ORDER_ALREADY_PAID");
          const currentWallet = await client.query("SELECT balance FROM wallet_accounts WHERE user_id=$1", [userId(req)]);
          return { duplicate: true, balance: Number(currentWallet.rows[0]?.balance || 0) };
        }
        if (current.status !== "pending" || Number(current.amount_krw) !== Number(payment.totalAmount)) throw new Error("ORDER_STATE_CHANGED");
        await client.query("INSERT INTO wallet_accounts(user_id,balance) VALUES($1,0) ON CONFLICT(user_id) DO NOTHING", [userId(req)]);
        const account = await client.query("SELECT balance FROM wallet_accounts WHERE user_id=$1 FOR UPDATE", [userId(req)]);
        const nextBalance = Number(account.rows[0].balance) + Number(current.coins);
        await client.query("UPDATE wallet_accounts SET balance=$2,updated_at=NOW() WHERE user_id=$1", [userId(req), nextBalance]);
        await client.query(
          `INSERT INTO wallet_ledger(user_id,kind,amount,balance_after,reference_type,reference_id,description,idempotency_key)
           VALUES($1,'topup',$2,$3,'topup_order',$4,$5,$6)`,
          [userId(req), current.coins, nextBalance, current.id, "Toss Payments 사이트 충전 (+20% 보너스)", "topup:toss:" + current.id]
        );
        await client.query(
          `UPDATE coin_topup_orders
           SET status='paid',paid_at=NOW(),approved_at=NOW(),payment_key=$2,payment_method=$3,receipt_url=$4
           WHERE id=$1`,
          [current.id, parsed.data.paymentKey, String(payment.method || "Toss Payments").slice(0,40), payment.receipt?.url || null]
        );
        await client.query(
          "INSERT INTO payment_audit_events(order_id,provider,event_type,provider_event_id,payload) VALUES($1,'toss','payment_confirmed',$2,$3::jsonb) ON CONFLICT(provider,provider_event_id) DO NOTHING",
          [current.id, parsed.data.paymentKey, JSON.stringify({ status: payment.status, totalAmount: payment.totalAmount, method: payment.method })]
        );
        return { duplicate: false, balance: nextBalance };
      });
      return res.json({ paid: true, orderId: order.id, coins: Number(order.coins), ...credited });
    } catch (error: any) {
      if (error.message === "ORDER_ALREADY_PAID") return res.status(409).json({ error: error.message });
      if (error.message === "TOPUP_ORDER_NOT_FOUND") return res.status(404).json({ error: error.message });
      return res.status(409).json({ error: "PAYMENT_CREDIT_RETRY", message: "결제 승인은 확인됐지만 잔액 반영이 끝나지 않았어요. 같은 주문으로 다시 확인해 주세요." });
    }
  });

  app.post("/api/v1/wallet/topups/:id/cancel", auth, async (req, res) => {
    if (!pool) return unavailable(res);
    const r = await pool.query(
      "UPDATE coin_topup_orders SET status='cancelled' WHERE id=$1 AND user_id=$2 AND status='pending' AND payment_provider='bank_transfer' RETURNING id,status",
      [req.params.id, userId(req)]
    );
    return r.rowCount ? res.json({ order: r.rows[0] }) : res.status(404).json({ error: "PENDING_TOPUP_NOT_FOUND" });
  });

  app.get("/api/v1/admin/wallet/topups", admin, async (req, res) => {
    if (!pool) return unavailable(res);
    const status = typeof req.query.status === "string" ? req.query.status : "pending";
    if (!["pending","paid","cancelled","refunded"].includes(status)) return res.status(400).json({ error: "INVALID_STATUS" });
    const r = await pool.query(
      `SELECT o.id,o.user_id,u.username,u.email,o.package_code,o.amount_krw,o.coins,o.base_coins,o.bonus_coins,
       o.purchase_channel,o.payment_provider,o.payment_method,o.status,o.created_at,o.paid_at
       FROM coin_topup_orders o JOIN users u ON u.id=o.user_id
       WHERE o.status=$1 ORDER BY o.created_at ASC LIMIT 200`,
      [status]
    );
    return res.json({ items: r.rows.map((row:any)=>({...row,amount_krw:Number(row.amount_krw),coins:Number(row.coins),base_coins:Number(row.base_coins),bonus_coins:Number(row.bonus_coins)})) });
  });

  // Explicitly no cash-out, user-to-user transfer, or conversion routes exist.
}
