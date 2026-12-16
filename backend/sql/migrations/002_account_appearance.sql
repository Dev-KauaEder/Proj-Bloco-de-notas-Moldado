BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS theme TEXT CHECK (theme IN ('light','dark','system'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS delete_failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (delete_failed_attempts >= 0);
ALTER TABLE users ADD COLUMN IF NOT EXISTS delete_locked_until TIMESTAMPTZ;
COMMIT;
