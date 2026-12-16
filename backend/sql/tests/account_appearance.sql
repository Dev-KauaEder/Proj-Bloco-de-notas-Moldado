BEGIN;
DO $$
DECLARE
  a INTEGER; b INTEGER; cat INTEGER;
  suffix TEXT := txid_current()::text;
BEGIN
  INSERT INTO users(name,email,password_hash,theme) VALUES('Exclusao A '||suffix,'a-'||suffix||'@example.invalid','fixture','dark') RETURNING id INTO a;
  INSERT INTO users(name,email,password_hash,theme) VALUES('Exclusao B '||suffix,'b-'||suffix||'@example.invalid','fixture','light') RETURNING id INTO b;
  INSERT INTO categories(user_id,name) VALUES(a,'Teste') RETURNING id INTO cat;
  INSERT INTO notes(user_id,category_id,title,content) VALUES(a,cat,'Nota','Teste');
  INSERT INTO diary_entries(user_id,title,entry_date,content) VALUES(a,'Diario',CURRENT_DATE,'Teste');
  INSERT INTO planner_items(user_id,week_start_date,title,day_of_week) VALUES(a,date_trunc('week',CURRENT_DATE)::date,'Plano','Segunda');
  INSERT INTO sessions(user_id,refresh_token_hash,expires_at) VALUES(a,'a-'||suffix,NOW()+INTERVAL '1 day'),(b,'b-'||suffix,NOW()+INTERVAL '1 day');
  INSERT INTO password_reset_codes(user_id,code_hash,expires_at) VALUES(a,'fixture',NOW()+INTERVAL '10 minutes');
  INSERT INTO notes(user_id,title,content) VALUES(b,'Nota B','Teste');
  UPDATE users SET theme='system' WHERE id=a;
  IF NOT EXISTS (SELECT 1 FROM users WHERE id=a AND theme='system') THEN RAISE EXCEPTION 'Tema não salvo'; END IF;
  BEGIN
    UPDATE users SET theme='invalid' WHERE id=a;
    RAISE EXCEPTION 'Tema inválido aceito';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  DELETE FROM users WHERE id=a;
  IF EXISTS(SELECT 1 FROM users WHERE id=a) OR EXISTS(SELECT 1 FROM categories WHERE user_id=a)
    OR EXISTS(SELECT 1 FROM notes WHERE user_id=a) OR EXISTS(SELECT 1 FROM diary_entries WHERE user_id=a)
    OR EXISTS(SELECT 1 FROM planner_items WHERE user_id=a) OR EXISTS(SELECT 1 FROM sessions WHERE user_id=a)
    OR EXISTS(SELECT 1 FROM password_reset_codes WHERE user_id=a) OR EXISTS(SELECT 1 FROM user_guidance WHERE user_id=a)
  THEN RAISE EXCEPTION 'Dados dependentes não removidos'; END IF;
  IF NOT EXISTS(SELECT 1 FROM users WHERE id=b AND theme='light') OR NOT EXISTS(SELECT 1 FROM notes WHERE user_id=b)
    OR NOT EXISTS(SELECT 1 FROM sessions WHERE user_id=b) OR NOT EXISTS(SELECT 1 FROM user_guidance WHERE user_id=b)
  THEN RAISE EXCEPTION 'Dados da outra conta afetados'; END IF;
  RAISE NOTICE 'Exclusao em cascata, isolamento e temas validados';
END $$;
ROLLBACK;
