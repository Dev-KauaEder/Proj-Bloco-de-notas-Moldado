BEGIN;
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
