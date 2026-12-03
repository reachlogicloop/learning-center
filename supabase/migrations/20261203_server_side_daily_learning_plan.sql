-- Server-side scheduled generation of each student's daily learning plan.
CREATE SCHEMA IF NOT EXISTS learning_private;
REVOKE ALL ON SCHEMA learning_private FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION learning_private.generate_daily_plan(sid uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 today date:=(now() at time zone 'America/New_York')::date;
 routine public.learning_routines%rowtype; ov public.learning_overrides%rowtype;
 has_routine boolean; has_override boolean; plan_exists boolean;
 raw_schedule jsonb; quotas jsonb; sig jsonb; old_sig jsonb;
 cap integer; dow integer; used integer; pos integer; chosen record;
BEGIN
 IF sid IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=sid AND role='student') THEN
  RAISE EXCEPTION 'Student login required' USING errcode='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(sid::text,0));
 SELECT * INTO routine FROM public.learning_routines WHERE student_id=sid; has_routine:=found;
 SELECT * INTO ov FROM public.learning_overrides WHERE student_id=sid AND plan_date=today; has_override:=found;
 IF NOT has_routine AND NOT has_override THEN
  RETURN jsonb_build_object('date',today,'configured',false,'today','[]'::jsonb,'pending','[]'::jsonb);
 END IF;
 dow:=extract(isodow from today)::integer-1;
 cap:=CASE WHEN has_override THEN ov.max_daily ELSE routine.max_daily END;
 raw_schedule:=CASE WHEN has_override THEN ov.schedule ELSE routine.schedule END;
 SELECT coalesce(jsonb_object_agg(q.module_id::text,q.n) FILTER(WHERE q.n>0),'{}'::jsonb),least(cap,coalesce(sum(q.n),0)::integer)
 INTO quotas,cap FROM (
  SELECT m.id module_id,CASE WHEN val.txt ~ '^[0-5]$' THEN val.txt::integer ELSE 0 END n
  FROM public.modules m CROSS JOIN LATERAL (
   SELECT (CASE WHEN has_override THEN raw_schedule->m.id::text ELSE raw_schedule->m.id::text->dow END)#>>'{}' AS txt
  ) val
 ) q;
 sig:=jsonb_build_object('version',2,'quotas',quotas,'max',cap);
 SELECT override_signature INTO old_sig FROM public.learning_plan_days WHERE student_id=sid AND plan_date=today; plan_exists:=found;
 IF NOT plan_exists OR old_sig IS DISTINCT FROM sig THEN
  INSERT INTO public.learning_plan_days(student_id,plan_date,override_signature) VALUES(sid,today,sig)
  ON CONFLICT(student_id,plan_date) DO UPDATE SET override_signature=excluded.override_signature;
  IF plan_exists THEN
   DELETE FROM public.learning_plan_items i WHERE i.student_id=sid AND i.plan_date=today
   AND NOT EXISTS(SELECT 1 FROM public.progress p WHERE p.student_id=sid AND p.unit_id=i.unit_id AND public.learning_is_complete(p.payload));
  END IF;
 END IF;
 SELECT count(*)::integer,coalesce(max(position),0) INTO used,pos
 FROM public.learning_plan_items WHERE student_id=sid AND plan_date=today;
 -- Choose from the full curriculum in teacher-configured modules. Within each module, prioritize older unfinished scheduled work.
 -- Existing plan items count against both module quotas and the daily cap.
 FOR chosen IN
  WITH existing AS (
   SELECT u.module_id,count(*)::integer n FROM public.learning_plan_items i
   JOIN public.units u ON u.id=i.unit_id WHERE i.student_id=sid AND i.plan_date=today GROUP BY u.module_id
  ), pending AS (
   SELECT i.unit_id,min(i.plan_date) first_date FROM public.learning_plan_items i
   WHERE i.student_id=sid AND i.plan_date<today GROUP BY i.unit_id
  ), ranked AS (
   SELECT u.id unit_id,u.module_id,pend.first_date,
   row_number() OVER(PARTITION BY u.module_id ORDER BY pend.first_date NULLS LAST,u.id) rn,
   coalesce((quotas->>u.module_id::text)::integer,0)-coalesce(ex.n,0) remaining
   FROM public.units u LEFT JOIN existing ex ON ex.module_id=u.module_id
   LEFT JOIN pending pend ON pend.unit_id=u.id
   LEFT JOIN public.progress p ON p.student_id=sid AND p.unit_id=u.id
   WHERE quotas ? u.module_id::text AND NOT public.learning_is_complete(p.payload)
   AND NOT EXISTS(SELECT 1 FROM public.learning_plan_items i WHERE i.student_id=sid AND i.plan_date=today AND i.unit_id=u.id)
  )
  SELECT unit_id FROM ranked WHERE rn<=remaining
  ORDER BY (first_date IS NULL),first_date NULLS LAST,rn,module_id,unit_id LIMIT greatest(0,cap-used)
 LOOP
  INSERT INTO public.assignments(student_id,unit_id) VALUES(sid,chosen.unit_id) ON CONFLICT(student_id,unit_id) DO NOTHING;
  pos:=pos+1;
  INSERT INTO public.learning_plan_items(student_id,plan_date,unit_id,position) VALUES(sid,today,chosen.unit_id,pos)
  ON CONFLICT(student_id,plan_date,unit_id) DO NOTHING;
 END LOOP;
 RETURN jsonb_build_object('date',today,'configured',true,
 'today',coalesce((SELECT jsonb_agg(jsonb_build_object('unit_id',i.unit_id,'position',i.position) ORDER BY i.position,i.unit_id)
  FROM public.learning_plan_items i WHERE i.student_id=sid AND i.plan_date=today),'[]'::jsonb),
 'pending',coalesce((SELECT jsonb_agg(jsonb_build_object('unit_id',x.unit_id,'date',x.first_date) ORDER BY x.first_date,x.unit_id) FROM (
  SELECT i.unit_id,min(i.plan_date) first_date FROM public.learning_plan_items i
  LEFT JOIN public.progress p ON p.student_id=sid AND p.unit_id=i.unit_id
  WHERE i.student_id=sid AND i.plan_date<today AND NOT public.learning_is_complete(p.payload)
  AND NOT EXISTS(SELECT 1 FROM public.learning_plan_items t WHERE t.student_id=sid AND t.plan_date=today AND t.unit_id=i.unit_id)
  GROUP BY i.unit_id) x),'[]'::jsonb));
END $function$;
REVOKE ALL ON FUNCTION learning_private.generate_daily_plan(uuid) FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.get_daily_learning_plan()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='student') THEN
  RAISE EXCEPTION 'Student login required' USING errcode='42501';
 END IF;
 RETURN learning_private.generate_daily_plan(auth.uid());
END $function$;
REVOKE ALL ON FUNCTION public.get_daily_learning_plan() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.get_daily_learning_plan() TO authenticated;
CREATE OR REPLACE FUNCTION learning_private.generate_all_daily_plans()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE student record; n integer:=0;
BEGIN
 FOR student IN SELECT p.id FROM public.profiles p WHERE p.role='student' AND (
  EXISTS(SELECT 1 FROM public.learning_routines r WHERE r.student_id=p.id)
  OR EXISTS(SELECT 1 FROM public.learning_overrides o WHERE o.student_id=p.id AND o.plan_date=(now() at time zone 'America/New_York')::date)
 ) LOOP
  PERFORM learning_private.generate_daily_plan(student.id);
  n:=n+1;
 END LOOP;
 RETURN n;
END $function$;
REVOKE ALL ON FUNCTION learning_private.generate_all_daily_plans() FROM public,anon,authenticated;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;
SELECT cron.schedule('learning-center-daily-plan','*/15 * * * *','SELECT learning_private.generate_all_daily_plans();');
SELECT learning_private.generate_all_daily_plans();
