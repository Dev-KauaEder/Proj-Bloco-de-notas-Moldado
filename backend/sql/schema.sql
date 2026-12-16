BEGIN;

CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL CHECK (
        length(btrim (name)) > 0
        AND position ('@' in name) = 0
    ),
    email VARCHAR(255) NOT NULL CHECK (length(btrim (email)) > 0),
    password_hash TEXT NOT NULL,
    theme TEXT CHECK (theme IN ('light', 'dark', 'system')),
    delete_failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (delete_failed_attempts >= 0),
    delete_locked_until TIMESTAMPTZ,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now ()
);

CREATE UNIQUE INDEX users_name_unique_lower ON users (lower(btrim (name)));

CREATE UNIQUE INDEX users_email_unique_lower ON users (lower(btrim (email)));

CREATE TABLE sessions (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    refresh_token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now ()
);

CREATE INDEX sessions_user_active_idx ON sessions (user_id, expires_at)
WHERE
    revoked_at IS NULL;

CREATE TABLE categories (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL CHECK (length(btrim (name)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    CONSTRAINT categories_id_user_unique UNIQUE (id, user_id)
);

CREATE UNIQUE INDEX categories_user_name_unique ON categories (user_id, lower(btrim (name)));

CREATE TABLE notes (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    category_id INTEGER,
    title VARCHAR(180) NOT NULL CHECK (length(btrim (title)) > 0),
    content TEXT NOT NULL CHECK (length(btrim (content)) > 0),
    is_favorite BOOLEAN NOT NULL DEFAULT false,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    CONSTRAINT notes_category_owner_fk FOREIGN KEY (category_id, user_id) REFERENCES categories (id, user_id) ON DELETE SET NULL (category_id)
);

CREATE INDEX notes_user_created_idx ON notes (user_id, created_at DESC);

CREATE INDEX notes_user_updated_idx ON notes (user_id, updated_at DESC);

CREATE INDEX notes_user_category_idx ON notes (user_id, category_id);

CREATE TABLE diary_entries (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title VARCHAR(180) NOT NULL CHECK (length(btrim (title)) > 0),
    entry_date DATE NOT NULL,
    content TEXT NOT NULL CHECK (length(btrim (content)) > 0),
    mood VARCHAR(30) CHECK (
        mood IS NULL
        OR mood IN (
            'Muito bom',
            'Bom',
            'Normal',
            'Difícil',
            'Muito difícil'
        )
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    CONSTRAINT diary_one_per_day UNIQUE (user_id, entry_date)
);

CREATE INDEX diary_user_date_idx ON diary_entries (user_id, entry_date DESC);

CREATE TABLE planner_items (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    week_start_date DATE NOT NULL CHECK (
        EXTRACT (
            ISODOW
            FROM week_start_date
        ) = 1
    ),
    title VARCHAR(180) NOT NULL CHECK (length(btrim (title)) > 0),
    content TEXT NOT NULL DEFAULT '',
    day_of_week VARCHAR(20) NOT NULL CHECK (
        day_of_week IN (
            'Segunda',
            'Terça',
            'Quarta',
            'Quinta',
            'Sexta',
            'Sábado',
            'Domingo'
        )
    ),
    urgency VARCHAR(10) NOT NULL DEFAULT 'Média' CHECK (
        urgency IN ('Alta', 'Média', 'Baixa')
    ),
    effort VARCHAR(20) NOT NULL DEFAULT 'Médio (1h)' CHECK (
        effort IN (
            'Rápido (15m)',
            'Médio (1h)',
            'Profundo (2h+)'
        )
    ),
    is_done BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now (),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now ()
);

CREATE INDEX planner_user_week_idx ON planner_items (user_id, week_start_date);

CREATE INDEX planner_user_week_status_idx ON planner_items (
    user_id,
    week_start_date,
    is_done
);

CREATE TABLE password_reset_codes (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now ()
);

CREATE INDEX reset_codes_user_created_idx ON password_reset_codes (user_id, created_at DESC);

CREATE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER categories_updated BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER notes_updated BEFORE UPDATE ON notes FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER diary_updated BEFORE UPDATE ON diary_entries FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER planner_updated BEFORE UPDATE ON planner_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
-- Preferências por conta, sem armazenar conteúdo pessoal ou histórico de navegação.
CREATE TABLE IF NOT EXISTS user_guidance (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  completed TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  CHECK (completed <@ ARRAY['notes','diary','planner','favorite','pin','focus','quick_wins','chart','silence']::TEXT[])
);
CREATE OR REPLACE FUNCTION mark_nook_guidance(p_user INTEGER, p_keys TEXT[]) RETURNS void LANGUAGE sql AS $$
  INSERT INTO user_guidance(user_id,completed) VALUES(p_user,p_keys)
  ON CONFLICT(user_id) DO UPDATE SET completed = ARRAY(
    SELECT DISTINCT k FROM unnest(user_guidance.completed || EXCLUDED.completed) AS t(k) ORDER BY k
  );
$$;
-- O primeiro uso de ações de escrita só conta se a transação for concluída.
CREATE OR REPLACE FUNCTION nook_record_guidance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE keys TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF TG_TABLE_NAME = 'notes' THEN
    IF TG_OP = 'INSERT' THEN
      keys := array_append(keys,'notes');
      IF NEW.is_favorite THEN keys := array_append(keys,'favorite'); END IF;
      IF NEW.is_pinned THEN keys := array_append(keys,'pin'); END IF;
    ELSE
      IF NEW.is_favorite AND NOT OLD.is_favorite THEN keys := array_append(keys,'favorite'); END IF;
      IF NEW.is_pinned AND NOT OLD.is_pinned THEN keys := array_append(keys,'pin'); END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'diary_entries' THEN
    IF TG_OP = 'INSERT' THEN keys := array_append(keys,'diary'); END IF;
  ELSIF TG_TABLE_NAME = 'planner_items' THEN
    IF TG_OP = 'INSERT' THEN keys := array_append(keys,'planner'); END IF;
  END IF;
  IF cardinality(keys) > 0 THEN PERFORM mark_nook_guidance(NEW.user_id,keys); END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS nook_notes_guidance ON notes;
CREATE TRIGGER nook_notes_guidance AFTER INSERT OR UPDATE OF is_favorite,is_pinned ON notes FOR EACH ROW EXECUTE FUNCTION nook_record_guidance();
DROP TRIGGER IF EXISTS nook_diary_guidance ON diary_entries;
CREATE TRIGGER nook_diary_guidance AFTER INSERT ON diary_entries FOR EACH ROW EXECUTE FUNCTION nook_record_guidance();
DROP TRIGGER IF EXISTS nook_planner_guidance ON planner_items;
CREATE TRIGGER nook_planner_guidance AFTER INSERT ON planner_items FOR EACH ROW EXECUTE FUNCTION nook_record_guidance();
-- Contas existentes: inferir apenas usos comprováveis por registros atuais.
-- Não sobrescreve preferências já criadas (inclusive após restauração).
INSERT INTO user_guidance(user_id,completed)
SELECT u.id, ARRAY_REMOVE(ARRAY[
  CASE WHEN EXISTS(SELECT 1 FROM notes n WHERE n.user_id=u.id) THEN 'notes' END,
  CASE WHEN EXISTS(SELECT 1 FROM diary_entries d WHERE d.user_id=u.id) THEN 'diary' END,
  CASE WHEN EXISTS(SELECT 1 FROM planner_items p WHERE p.user_id=u.id) THEN 'planner' END,
  CASE WHEN EXISTS(SELECT 1 FROM notes n WHERE n.user_id=u.id AND n.is_favorite) THEN 'favorite' END,
  CASE WHEN EXISTS(SELECT 1 FROM notes n WHERE n.user_id=u.id AND n.is_pinned) THEN 'pin' END
],NULL)::TEXT[]
FROM users u ON CONFLICT(user_id) DO NOTHING;
COMMIT;
