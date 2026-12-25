-- Upgrade existing legacy Cadence tables safely to LockIn schema (idempotent)

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

DO $$
BEGIN
    IF to_regclass('public.user_data') IS NOT NULL THEN
        INSERT INTO user_workspace (user_id, payload, updated_at)
        SELECT user_id, payload, updated_at
        FROM user_data
        ON CONFLICT (user_id) DO NOTHING;
    END IF;
END $$;
