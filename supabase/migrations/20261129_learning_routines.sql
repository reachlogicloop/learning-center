-- Recurring per-student learning routines and durable daily plans.
create table if not exists public.learning_routines (
 student_id uuid primary key references public.profiles(id) on delete cascade,
 max_daily integer not null default 5 check(max_daily between 1 and 20),
 schedule jsonb not null default '{}'::jsonb check(jsonb_typeof(schedule)='object')
);
create table if not exists public.learning_overrides (
 student_id uuid not null references public.profiles(id) on delete cascade,
 plan_date date not null,
 max_daily integer not null default 5 check(max_daily between 1 and 20),
 schedule jsonb not null default '{}'::jsonb check(jsonb_typeof(schedule)='object'),
 primary key(student_id,plan_date)
);
create table if not exists public.learning_plan_days (
 student_id uuid not null references public.profiles(id) on delete cascade,
 plan_date date not null,
 override_signature jsonb,
 primary key(student_id,plan_date)
);
create table if not exists public.learning_plan_items (
 student_id uuid not null, plan_date date not null, unit_id text not null, position integer not null,
 primary key(student_id,plan_date,unit_id),
 foreign key(student_id,plan_date) references public.learning_plan_days(student_id,plan_date) on delete cascade,
 foreign key(student_id,unit_id) references public.assignments(student_id,unit_id) on delete cascade
);
alter table public.learning_routines enable row level security;
alter table public.learning_overrides enable row level security;
alter table public.learning_plan_days enable row level security;
alter table public.learning_plan_items enable row level security;
drop policy if exists routine_read on public.learning_routines;
create policy routine_read on public.learning_routines for select to authenticated using(student_id=auth.uid() or public.is_teacher());
drop policy if exists routine_manage on public.learning_routines;
create policy routine_manage on public.learning_routines for all to authenticated using(public.is_teacher()) with check(public.is_teacher() and exists(select 1 from public.profiles p where p.id=student_id and p.role='student'));
drop policy if exists override_read on public.learning_overrides;
create policy override_read on public.learning_overrides for select to authenticated using(student_id=auth.uid() or public.is_teacher());
drop policy if exists override_manage on public.learning_overrides;
create policy override_manage on public.learning_overrides for all to authenticated using(public.is_teacher()) with check(public.is_teacher() and exists(select 1 from public.profiles p where p.id=student_id and p.role='student'));
drop policy if exists plan_days_read on public.learning_plan_days;
create policy plan_days_read on public.learning_plan_days for select to authenticated using(student_id=auth.uid() or public.is_teacher());
drop policy if exists plan_items_read on public.learning_plan_items;
create policy plan_items_read on public.learning_plan_items for select to authenticated using(student_id=auth.uid() or public.is_teacher());
revoke all on public.learning_routines,public.learning_overrides,public.learning_plan_days,public.learning_plan_items from anon,public,authenticated;
grant select,insert,update,delete on public.learning_routines,public.learning_overrides to authenticated;
grant select on public.learning_plan_days,public.learning_plan_items to authenticated;
create or replace function public.learning_is_complete(d jsonb) returns boolean language sql immutable set search_path='' as $$
 select coalesce(case when d?'piano' then d->'piano'->>'finished'='true' and jsonb_array_length(d->'piano'->'solved')>=10
 when d?'chess' then d->'chess'->>'finished'='true' and jsonb_array_length(d->'chess'->'solved')>=10
 else d->'done' @> '[0,1,2,3,4,5,6]'::jsonb end,false)
$$;
create or replace function public.get_daily_learning_plan() returns jsonb language plpgsql security definer set search_path='' as $$
declare
 sid uuid:=auth.uid(); today date:=(now() at time zone 'America/New_York')::date;
 routine public.learning_routines%rowtype; ov public.learning_overrides%rowtype;
 has_routine boolean; has_override boolean; plan_exists boolean;
 schedule jsonb; sig jsonb; old_sig jsonb; cap integer; dow integer; quota integer; used integer;
begin
 if sid is null or not exists(select 1 from public.profiles where id=sid and role='student') then raise exception 'Student login required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(sid::text,0));
 select * into routine from public.learning_routines where student_id=sid; has_routine:=found;
 select * into ov from public.learning_overrides where student_id=sid and plan_date=today; has_override:=found;
 if not has_routine and not has_override then return jsonb_build_object('date',today,'configured',false,'today','[]'::jsonb,'pending','[]'::jsonb); end if;
 dow:=extract(isodow from today)::integer-1;
 cap:=case when has_override then ov.max_daily else routine.max_daily end;
 schedule:=case when has_override then ov.schedule else routine.schedule end;
 sig:=case when has_override then jsonb_build_object('schedule',ov.schedule,'max',ov.max_daily) else null end;
 select override_signature into old_sig from public.learning_plan_days where student_id=sid and plan_date=today; plan_exists:=found;
 if not plan_exists or old_sig is distinct from sig then
  insert into public.learning_plan_days(student_id,plan_date,override_signature) values(sid,today,sig)
    on conflict(student_id,plan_date) do update set override_signature=excluded.override_signature;
  if plan_exists then
   delete from public.learning_plan_items i where i.student_id=sid and i.plan_date=today and not exists(select 1 from public.progress p where p.student_id=sid and p.unit_id=i.unit_id and public.learning_is_complete(p.payload));
  end if;
  select coalesce(sum(n),0) into quota from (
    select case when (case when has_override then v else v->dow end)#>>'{}' ~ '^[0-5]$' then ((case when has_override then v else v->dow end)#>>'{}')::integer else 0 end n
    from jsonb_each(schedule) e(k,v) where k~'^[0-9]+$'
  ) x;
  cap:=least(cap,quota);
  select count(*) into used from public.learning_plan_items where student_id=sid and plan_date=today;
  -- Carry unfinished work into the new plan first, never exceeding today's lesson budget.
  insert into public.learning_plan_items(student_id,plan_date,unit_id,position)
  select sid,today,x.unit_id,used+row_number() over(order by x.first_date,x.unit_id)::integer
  from (
   select i.unit_id,min(i.plan_date) first_date from public.learning_plan_items i
   left join public.progress p on p.student_id=sid and p.unit_id=i.unit_id
   where i.student_id=sid and i.plan_date<today and not public.learning_is_complete(p.payload)
   and not exists(select 1 from public.learning_plan_items t where t.student_id=sid and t.plan_date=today and t.unit_id=i.unit_id)
   group by i.unit_id order by first_date,i.unit_id limit greatest(0,cap-used)
  ) x;
  select count(*) into used from public.learning_plan_items where student_id=sid and plan_date=today;
  -- Fill remaining slots round-robin from assigned, incomplete units in the scheduled modules.
  insert into public.learning_plan_items(student_id,plan_date,unit_id,position)
  select sid,today,x.unit_id,used+row_number() over(order by x.rn,x.module_id,x.unit_id)::integer
  from (
   select ranked.* from (
    select u.id unit_id,u.module_id,row_number() over(partition by u.module_id order by u.id) rn,
      case when (case when has_override then schedule->u.module_id::text else schedule->u.module_id::text->dow end)#>>'{}' ~ '^[0-5]$'
      then ((case when has_override then schedule->u.module_id::text else schedule->u.module_id::text->dow end)#>>'{}')::integer else 0 end n
    from public.assignments a join public.units u on u.id=a.unit_id
    left join public.progress p on p.student_id=sid and p.unit_id=u.id
    where a.student_id=sid and not public.learning_is_complete(p.payload)
    and not exists(select 1 from public.learning_plan_items i where i.student_id=sid and i.plan_date=today and i.unit_id=u.id)
   ) ranked where rn<=n order by rn,module_id,unit_id limit greatest(0,cap-used)
  ) x;
 end if;
 return jsonb_build_object('date',today,'configured',true,
 'today',coalesce((select jsonb_agg(jsonb_build_object('unit_id',i.unit_id,'position',i.position) order by i.position,i.unit_id) from public.learning_plan_items i where i.student_id=sid and i.plan_date=today),'[]'::jsonb),
 'pending',coalesce((select jsonb_agg(jsonb_build_object('unit_id',x.unit_id,'date',x.first_date) order by x.first_date,x.unit_id) from (
  select i.unit_id,min(i.plan_date) first_date from public.learning_plan_items i left join public.progress p on p.student_id=sid and p.unit_id=i.unit_id
  where i.student_id=sid and i.plan_date<today and not public.learning_is_complete(p.payload)
  and not exists(select 1 from public.learning_plan_items t where t.student_id=sid and t.plan_date=today and t.unit_id=i.unit_id)
  group by i.unit_id) x),'[]'::jsonb));
end $$;
revoke all on function public.get_daily_learning_plan() from public,anon;
grant execute on function public.get_daily_learning_plan() to authenticated;
