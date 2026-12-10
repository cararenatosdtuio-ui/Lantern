-- Default every LANTERN account to the classic blocky Newbie avatar.
ALTER TABLE user_avatars
  ALTER COLUMN avatar_data SET DEFAULT
  '{"version":1,"preset":"newbie","colors":{"body":"#3478C9","accent":"#F4D24D","hair":"#8A5A35","legs":"#31965B"}}'::jsonb;

-- Accounts created before this migration receive the same starter avatar.
UPDATE user_avatars
SET avatar_data='{"version":1,"preset":"newbie","colors":{"body":"#3478C9","accent":"#F4D24D","hair":"#8A5A35","legs":"#31965B"}}'::jsonb,
    updated_at=NOW()
WHERE avatar_data->>'preset' IS NULL
   OR avatar_data->>'preset'='lantern-default';

INSERT INTO user_avatars(user_id)
SELECT id FROM users
ON CONFLICT(user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION lantern_create_default_avatar()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO user_avatars(user_id) VALUES(NEW.id)
  ON CONFLICT(user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_default_avatar_trigger ON users;
CREATE TRIGGER users_default_avatar_trigger
AFTER INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION lantern_create_default_avatar();

CREATE INDEX IF NOT EXISTS users_verified_idx ON users(verified_at DESC) WHERE verified_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS groups_verified_idx ON lantern_groups(verified_at DESC) WHERE verified_at IS NOT NULL;
