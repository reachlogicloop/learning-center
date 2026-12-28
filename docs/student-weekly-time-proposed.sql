-- Proposed student-only weekly time report. Review before applying.
create or replace function public.student_weekly_learning_time(p_week_start date)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare today date := (now() at time zone 'America/New_York')::date;
declare sid uuid := auth.uid();
begin
 if sid is null or not exists(select 1 from public.profiles where id=sid and role='student') then
  raise exception 'Student login required' using errcode='42501';
 end if;
 if p_week_start is null or extract(isodow from p_week_start)<>1 or p_week_start>today then
  raise exception 'Choose a Monday on or before today';
 end if;
 return jsonb_build_object('week_start',p_week_start,'today',today,'rows',coalesce((
 select jsonb_agg(jsonb_build_object('date',r.activity_date,'module_id',r.module_id,'module_name',r.module_name,'seconds',r.seconds) order by r.activity_date,r.module_id)
 from (select t.activity_date,u.module_id,m.name module_name,sum(t.seconds)::bigint seconds
 from public.learning_time_sessions t join public.units u on u.id=t.unit_id join public.modules m on m.id=u.module_id
 where t.student_id=sid and t.activity_date>=p_week_start and t.activity_date<p_week_start+7
 group by t.activity_date,u.module_id,m.name) r),'[]'::jsonb),'tracking_started','2026-11-29');
end $function$;
revoke all on function public.student_weekly_learning_time(date) from public;
grant execute on function public.student_weekly_learning_time(date) to authenticated;