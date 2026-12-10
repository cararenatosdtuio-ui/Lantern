-- Additive Studio scene storage. Existing worlds and data are preserved.
ALTER TABLE worlds
  ADD COLUMN IF NOT EXISTS scene_data JSONB NOT NULL DEFAULT '{"version":1,"objects":[]}'::jsonb;
