-- Daily learning time is independent of resettable lesson progress.
create table if not exists public.learning_time_sessions (
 student_id uuid not null references public.profiles(id) on delete cascade,
 unit_id text not null references public.units(id) on delete cascade,
 session_id uuid not null,
 activity_date date not null,
 seconds integer not null check(seconds between 0 and 86400),
 primary key(student_id,unit_id,session_id,activity_date)
);
create index if not exists learning_time_week_idx on public.learning_time_sessions(student_id,activity_date);
alter table public.learning_time_sessions enable row level security;
revoke all on public.learning_time_sessions from public,anon,authenticated;
create or replace function public.record_learning_time(p_unit_id text,p_session_id uuid,p_days jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare sid uuid:=auth.uid(); today date:=(now() at time zone 'America/New_York')::date; item record; d date; n integer;
begin
 if sid is null or not exists(select 1 from public.profiles where id=sid and role='student') or not exists(select 1 from public.assignments where student_id=sid and unit_id=p_unit_id) then raise exception 'Assigned student lesson required' using errcode='42501'; end if;
 if p_session_id is null or jsonb_typeof(p_days) is distinct from 'object' or (select count(*) from jsonb_each(p_days))>32 then raise exception 'Invalid time data'; end if;
 for item in select key,value from jsonb_each_text(p_days) loop
  if item.key !~ '^\d{4}-\d{2}-\d{2}$' or item.value !~ '^\d{1,5}$' then raise exception 'Invalid time entry'; end if;
  d:=item.key::date;n:=item.value::integer;
  if d>today or d<today-31 or n>86400 then raise exception 'Time entry outside permitted range'; end if;
  if n>0 then
   insert into public.learning_time_sessions(student_id,unit_id,session_id,activity_date,seconds) values(sid,p_unit_id,p_session_id,d,n)
   on conflict(student_id,unit_id,session_id,activity_date) do update set seconds=greatest(public.learning_time_sessions.seconds,excluded.seconds);
  end if;
 end loop;
end $$;
create or replace function public.teacher_weekly_learning_time(p_student_id uuid,p_week_start date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'America/New_York')::date;
begin
 if not public.is_teacher() or auth.uid() is null then raise exception 'Teacher login required' using errcode='42501';end if;
 if not exists(select 1 from public.profiles where id=p_student_id and role='student') then raise exception 'Student not found';end if;
 if p_week_start is null or extract(isodow from p_week_start)<>1 or p_week_start>today then raise exception 'Choose a Monday on or before today';end if;
 return jsonb_build_object('week_start',p_week_start,'today',today,'rows',coalesce((
  select jsonb_agg(jsonb_build_object('date',r.activity_date,'module_id',r.module_id,'module_name',r.module_name,'seconds',r.seconds) order by r.activity_date,r.module_id)
  from (select t.activity_date,u.module_id,m.name module_name,sum(t.seconds)::bigint seconds from public.learning_time_sessions t join public.units u on u.id=t.unit_id join public.modules m on m.id=u.module_id where t.student_id=p_student_id and t.activity_date>=p_week_start and t.activity_date<p_week_start+7 group by t.activity_date,u.module_id,m.name) r
 ),'[]'::jsonb),'tracking_started','2026-11-29');
end $$;
revoke all on function public.record_learning_time(text,uuid,jsonb) from public,anon;
revoke all on function public.teacher_weekly_learning_time(uuid,date) from public,anon;
grant execute on function public.record_learning_time(text,uuid,jsonb) to authenticated;
grant execute on function public.teacher_weekly_learning_time(uuid,date) to authenticated;