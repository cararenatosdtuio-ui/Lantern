-- Preserve existing top-up history while recording the website bonus separately.
ALTER TABLE coin_topup_orders
  ADD COLUMN IF NOT EXISTS base_coins BIGINT,
  ADD COLUMN IF NOT EXISTS bonus_coins BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS purchase_channel TEXT NOT NULL DEFAULT 'app';

UPDATE coin_topup_orders
SET base_coins = coins
WHERE base_coins IS NULL;

ALTER TABLE coin_topup_orders
  ALTER COLUMN base_coins SET NOT NULL;

ALTER TABLE coin_topup_orders
  DROP CONSTRAINT IF EXISTS coin_topup_orders_coins_check;

ALTER TABLE coin_topup_orders
  ADD CONSTRAINT coin_topup_orders_coins_check
  CHECK (coins IN (100,120,500,600,1000,1200));

ALTER TABLE coin_topup_orders
  ADD CONSTRAINT coin_topup_orders_base_coins_check
  CHECK (base_coins IN (100,500,1000));

ALTER TABLE coin_topup_orders
  ADD CONSTRAINT coin_topup_orders_bonus_coins_check
  CHECK (bonus_coins IN (0,20,100,200));

ALTER TABLE coin_topup_orders
  ADD CONSTRAINT coin_topup_orders_purchase_channel_check
  CHECK (purchase_channel IN ('app','website'));
