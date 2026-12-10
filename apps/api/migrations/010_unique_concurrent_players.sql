-- Count concurrent players by authenticated account, not by browser/device sessions.
ALTER TABLE world_presence
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;

-- Legacy session-only rows cannot be attributed to a unique account, so remove them.
DELETE FROM world_presence WHERE user_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS world_presence_world_user_idx
  ON world_presence(world_id,user_id)
  WHERE user_id IS NOT NULL;
