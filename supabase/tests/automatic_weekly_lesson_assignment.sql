
DO $test$
DECLARE sid uuid; tid uuid; m1 bigint; m2 bigint; d date:=(now() at time zone 'America/New_York')::date; r jsonb; r2 jsonb; denied boolean; prefix text:='__planner_test_'||replace(gen_random_uuid()::text,'-','');
BEGIN
 SELECT id INTO sid FROM public.profiles WHERE role='student' LIMIT 1;
 SELECT id INTO tid FROM public.profiles WHERE role='teacher' LIMIT 1;
 IF sid IS NULL OR tid IS NULL THEN RAISE EXCEPTION 'Test needs existing student and teacher roles';END IF;
 BEGIN
  INSERT INTO public.modules(name) VALUES(prefix||'_A') RETURNING id INTO m1;
  INSERT INTO public.modules(name) VALUES(prefix||'_B') RETURNING id INTO m2;
  INSERT INTO public.units(id,module_id,title,path) VALUES
   (prefix||'_a01',m1,'Test A1','lessons/reading/test/unit01.html'),
   (prefix||'_a02',m1,'Test A2','lessons/reading/test/unit02.html'),
   (prefix||'_a03',m1,'Test A3','lessons/reading/test/unit03.html'),
   (prefix||'_b01',m2,'Test B1','lessons/reading/test/unit04.html'),
   (prefix||'_b02',m2,'Test B2','lessons/reading/test/unit05.html');
  DELETE FROM public.learning_plan_days WHERE student_id=sid AND plan_date=d;
  INSERT INTO public.learning_routines(student_id,max_daily,schedule)
  VALUES(sid,3,jsonb_build_object(m1::text,jsonb_build_array(2,2,2,2,2,2,2),m2::text,jsonb_build_array(2,2,2,2,2,2,2)))
  ON CONFLICT(student_id) DO UPDATE SET max_daily=excluded.max_daily,schedule=excluded.schedule;
  DELETE FROM public.learning_overrides WHERE student_id=sid AND plan_date=d;
  PERFORM set_config('request.jwt.claim.sub',sid::text,true);
  r:=public.get_daily_learning_plan();
  IF jsonb_array_length(r->'today')<>3 OR NOT EXISTS(SELECT 1 FROM public.assignments WHERE student_id=sid AND unit_id=prefix||'_a01')
  OR NOT EXISTS(SELECT 1 FROM public.assignments WHERE student_id=sid AND unit_id=prefix||'_b01') THEN RAISE EXCEPTION 'Automatic assignment/cap test failed';END IF;
  r2:=public.get_daily_learning_plan();IF r->'today'<>r2->'today' THEN RAISE EXCEPTION 'Repeat request changed plan';END IF;
  INSERT INTO public.progress(student_id,unit_id,payload) VALUES(sid,prefix||'_a01','{"done":[0,1,2,3,4,5,6],"seconds":0,"attempts":[]}');
  INSERT INTO public.learning_overrides(student_id,plan_date,max_daily,schedule) VALUES(sid,d,2,jsonb_build_object(m1::text,2))
  ON CONFLICT(student_id,plan_date) DO UPDATE SET max_daily=excluded.max_daily,schedule=excluded.schedule;
  r:=public.get_daily_learning_plan();
  IF jsonb_array_length(r->'today')<>2 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'today') x WHERE x->>'unit_id'=prefix||'_a01') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'today') x WHERE x->>'unit_id'=prefix||'_a02') THEN RAISE EXCEPTION 'Override/complete preservation failed';END IF;
  UPDATE public.learning_overrides SET schedule='{}'::jsonb WHERE student_id=sid AND plan_date=d;
  r:=public.get_daily_learning_plan();
  IF jsonb_array_length(r->'today')<>1 THEN RAISE EXCEPTION 'Rest day test failed';END IF;
  PERFORM set_config('request.jwt.claim.sub',tid::text,true);
  denied:=false;BEGIN PERFORM public.get_daily_learning_plan();EXCEPTION WHEN insufficient_privilege THEN denied:=true;END;
  IF NOT denied THEN RAISE EXCEPTION 'Teacher improperly allowed to generate student plan';END IF;
  RAISE EXCEPTION 'rollback fixture' USING errcode='P0002';
 EXCEPTION WHEN sqlstate 'P0002' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.modules WHERE name LIKE prefix||'%') THEN RAISE EXCEPTION 'Test fixture leaked';END IF;
END $test$;