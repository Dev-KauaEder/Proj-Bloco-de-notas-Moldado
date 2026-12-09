BEGIN;
DO $$
DECLARE
  a INTEGER; b INTEGER; n INTEGER;
  week_start DATE := date_trunc('week', CURRENT_DATE)::date;
  suffix TEXT := txid_current()::text;
BEGIN
  INSERT INTO users(name,email,password_hash)
    VALUES ('Guidance teste A '||suffix,'guidance-a-'||suffix||'@example.invalid','fixture-not-a-password') RETURNING id INTO a;
  INSERT INTO users(name,email,password_hash)
    VALUES ('Guidance teste B '||suffix,'guidance-b-'||suffix||'@example.invalid','fixture-not-a-password') RETURNING id INTO b;
  INSERT INTO notes(user_id,title,content) VALUES(a,'Nota de teste','Conteúdo fictício') RETURNING id INTO n;
  UPDATE notes SET is_favorite=true,is_pinned=true WHERE id=n;
  INSERT INTO diary_entries(user_id,title,entry_date,content,mood) VALUES(a,'Diário fictício',CURRENT_DATE,'Teste','Normal');
  INSERT INTO planner_items(user_id,week_start_date,title,day_of_week) VALUES(a,week_start,'Plano fictício','Segunda');
  PERFORM mark_nook_guidance(a,ARRAY['focus','chart']::text[]);
  PERFORM mark_nook_guidance(a,ARRAY['focus','chart']::text[]);
  IF NOT EXISTS (SELECT 1 FROM user_guidance WHERE user_id=a AND enabled AND completed @> ARRAY['notes','favorite','pin','diary','planner','focus','chart']::text[] AND cardinality(completed)=7) THEN
    RAISE EXCEPTION 'Primeiros usos ou idempotência não registrados';
  END IF;
  IF EXISTS (SELECT 1 FROM user_guidance WHERE user_id=b) THEN RAISE EXCEPTION 'Preferência indevidamente compartilhada'; END IF;
  DELETE FROM notes WHERE id=n;
  IF NOT EXISTS (SELECT 1 FROM user_guidance WHERE user_id=a AND 'notes'=ANY(completed)) THEN RAISE EXCEPTION 'Exclusão apagou histórico de uso'; END IF;
  UPDATE user_guidance SET enabled=false WHERE user_id=a;
  PERFORM mark_nook_guidance(a,ARRAY['silence']::text[]);
  IF NOT EXISTS (SELECT 1 FROM user_guidance WHERE user_id=a AND NOT enabled AND 'silence'=ANY(completed)) THEN RAISE EXCEPTION 'Preferência desativada não preservada'; END IF;
  UPDATE user_guidance SET enabled=true,completed=ARRAY[]::text[] WHERE user_id=a;
  IF NOT EXISTS (SELECT 1 FROM user_guidance WHERE user_id=a AND enabled AND cardinality(completed)=0) THEN RAISE EXCEPTION 'Restauração não aplicada'; END IF;
  RAISE NOTICE 'Orientações: testes SQL concluídos.';
END $$;
ROLLBACK;
