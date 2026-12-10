CREATE TABLE IF NOT EXISTS developer_reward_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(24) NOT NULL UNIQUE,
  reward_lc INTEGER NOT NULL CHECK (reward_lc BETWEEN 100 AND 500),
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  redeemed_at TIMESTAMPTZ,
  CHECK ((redeemed_by IS NULL) = (redeemed_at IS NULL))
);

CREATE INDEX IF NOT EXISTS developer_reward_codes_creator_idx
  ON developer_reward_codes(created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS developer_reward_codes_redeemed_idx
  ON developer_reward_codes(redeemed_by, redeemed_at DESC)
  WHERE redeemed_by IS NOT NULL;

-- Existing accounts keep their saved appearance and receive the classic R6 rig by default.
UPDATE user_avatars
SET avatar_data = jsonb_set(avatar_data, '{rig}', '"R6"'::jsonb, TRUE),
    updated_at = NOW()
WHERE NOT (avatar_data ? 'rig');
