-- Add student account identity and activity without changing existing IDs or progress.
alter table public.profiles add column login_name text;
alter table public.profiles add column active boolean not null default true;
alter table public.profiles add constraint profiles_login_name_format check (login_name is null or (role='student' and login_name ~ '^[a-z0-9][a-z0-9_-]{2,39}$'));
create unique index profiles_student_login_name_key on public.profiles(login_name) where login_name is not null;
grant insert, update on public.profiles to service_role;
-- RLS remains the authorization boundary even for previously issued student tokens.
create function learning_private.portal_account_active() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and active)
$$;
revoke all on function learning_private.portal_account_active() from public, anon, authenticated;
grant usage on schema learning_private to authenticated;
grant execute on function learning_private.portal_account_active() to authenticated;
do $$
declare t text;
begin
 foreach t in array array['profiles','modules','units','assignments','progress','learning_routines','learning_overrides','learning_plan_days','learning_plan_items','learning_time_sessions'] loop
  execute format('create policy portal_active_account on public.%I as restrictive for all to authenticated using ((select learning_private.portal_account_active())) with check ((select learning_private.portal_account_active()))',t);
 end loop;
end $$;
-- Keep the existing implementation of each privileged routine; add the active check.
do $$
declare d text; f regprocedure; needle text; replacement text;
begin
 for f,needle,replacement in values
  ('public.get_daily_learning_plan()'::regprocedure, 'role=''student''', 'role=''student'' AND active'),
  ('public.record_learning_time(text,uuid,jsonb)'::regprocedure, 'role=''student''', 'role=''student'' AND active'),
  ('learning_private.generate_all_daily_plans()'::regprocedure, 'p.role=''student''', 'p.role=''student'' AND p.active')
 loop
  select pg_get_functiondef(f::oid) into d;
  if d is null or position(needle in d)=0 then raise exception 'Unexpected function definition: %',f; end if;
  execute replace(d,needle,replacement);
 end loop;
end $$;

-- Keep the original teacher/legacy throttle. Named students get separate quotas.
create table learning_private.student_login_limits(
 student_id uuid primary key references public.profiles(id) on delete cascade,
 window_start timestamptz not null,
 attempts integer not null check(attempts>0)
);
alter table learning_private.student_login_limits enable row level security;
grant usage on schema learning_private to service_role;
grant select, insert, update on learning_private.student_login_limits to service_role;
create function public.consume_student_login_attempt(p_student_id uuid) returns boolean
language plpgsql set search_path='' as $$
declare n integer; t timestamptz:=clock_timestamp();
begin
 if not exists(select 1 from public.profiles where id=p_student_id and role='student' and active and login_name is not null) then return false; end if;
 insert into learning_private.student_login_limits as l(student_id,window_start,attempts)
 values(p_student_id,t,1) on conflict(student_id) do update set
 window_start=case when l.window_start<=t-interval '5 minutes' then t else l.window_start end,
 attempts=case when l.window_start<=t-interval '5 minutes' then 1 else least(l.attempts+1,9) end
 returning attempts into n;
 return n<=8;
end $$;
revoke all on function public.consume_student_login_attempt(uuid) from public,anon,authenticated;
grant execute on function public.consume_student_login_attempt(uuid) to service_role;
