-- Additive Toss Payments integration and opaque per-user customer keys.
-- Existing manual bank-transfer orders and balances remain unchanged.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS payment_customer_key UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS users_payment_customer_key_uidx
  ON users(payment_customer_key);

ALTER TABLE coin_topup_orders
  ADD COLUMN IF NOT EXISTS payment_provider TEXT NOT NULL DEFAULT 'bank_transfer',
  ADD COLUMN IF NOT EXISTS payment_key VARCHAR(200),
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(40),
  ADD COLUMN IF NOT EXISTS receipt_url TEXT,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

ALTER TABLE coin_topup_orders
  DROP CONSTRAINT IF EXISTS coin_topup_orders_payment_provider_check;

ALTER TABLE coin_topup_orders
  ADD CONSTRAINT coin_topup_orders_payment_provider_check
  CHECK (payment_provider IN ('bank_transfer','toss','google_play','apple_iap'));

CREATE UNIQUE INDEX IF NOT EXISTS coin_topup_orders_payment_key_uidx
  ON coin_topup_orders(payment_key)
  WHERE payment_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS payment_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES coin_topup_orders(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  provider_event_id VARCHAR(200),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider, provider_event_id)
);

CREATE INDEX IF NOT EXISTS payment_audit_events_order_idx
  ON payment_audit_events(order_id, created_at DESC);
