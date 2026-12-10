ALTER TABLE users
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ban_reason TEXT,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE worlds
  ADD COLUMN IF NOT EXISTS group_id UUID,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS lantern_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(40) NOT NULL,
  description VARCHAR(300) NOT NULL DEFAULT '',
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS lantern_groups_name_lower_idx ON lantern_groups(LOWER(name));
CREATE TABLE IF NOT EXISTS lantern_group_members (
  group_id UUID NOT NULL REFERENCES lantern_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner','admin','member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(group_id,user_id)
);
DO $$ BEGIN
  ALTER TABLE worlds ADD CONSTRAINT worlds_group_id_fkey FOREIGN KEY(group_id) REFERENCES lantern_groups(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE TABLE IF NOT EXISTS world_presence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
  session_key VARCHAR(80) NOT NULL,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(world_id,session_key)
);
CREATE INDEX IF NOT EXISTS world_presence_active_idx ON world_presence(world_id,last_seen DESC);
CREATE INDEX IF NOT EXISTS worlds_group_idx ON worlds(group_id,created_at DESC);

-- Keep the former generic developer login intact, but remove its elevated privileges.
UPDATE users SET role='user' WHERE LOWER(username)='lantern' AND role IN ('developer','admin');
