-- Prioritize new daily lessons; overdue work remains in the separate pending queue.
-- Bump the daily signature to rebuild today's incomplete slots once, without resetting progress.
do $migration$
declare d text; old text;
begin
 select pg_get_functiondef('learning_private.generate_daily_plan(uuid)'::regprocedure) into d;
 old:=d;
 if position('jsonb_build_object(''version'',2,''quotas'',quotas,''max'',cap)' in d)=0
 or position('ORDER BY pend.first_date NULLS LAST,u.id' in d)=0
 or position('LEFT JOIN pending pend ON pend.unit_id=u.id' in d)=0
 or position('ORDER BY (first_date IS NULL),first_date NULLS LAST,rn,module_id,unit_id' in d)=0
 then raise exception 'Unexpected daily planner definition; review before applying'; end if;
 d:=replace(d,'jsonb_build_object(''version'',2,''quotas'',quotas,''max'',cap)','jsonb_build_object(''version'',3,''quotas'',quotas,''max'',cap)');
 d:=replace(d,'LEFT JOIN pending pend ON pend.unit_id=u.id','LEFT JOIN pending pend ON pend.unit_id=u.id LEFT JOIN public.assignments a ON a.student_id=sid AND a.unit_id=u.id');
 d:=replace(d,'ORDER BY pend.first_date NULLS LAST,u.id','ORDER BY (pend.first_date IS NOT NULL),(a.unit_id IS NOT NULL),pend.first_date NULLS LAST,u.id');
 d:=replace(d,'ORDER BY (first_date IS NULL),first_date NULLS LAST,rn,module_id,unit_id','ORDER BY rn,(first_date IS NOT NULL),first_date NULLS LAST,module_id,unit_id');
 d:=replace(d,'Within each module, prioritize older unfinished scheduled work.','Within each module, prioritize new lessons, then fall back to older unfinished scheduled work.');
 if d=old then raise exception 'Planner unchanged'; end if;
 execute d;
end $migration$;
