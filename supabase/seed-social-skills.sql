-- Register or update ordering of the Social Skills lessons after the files are deployed.
-- Idempotent: existing lesson IDs, titles, paths, assignments and progress are preserved.
insert into public.units(id,module_id,title,path,sort_order)
select v.id,m.id,v.title,v.path,v.sort_order
from (values
  ('social-07', 'Wait to Be Seated at a Restaurant', 'lessons/social/communication/unit07.html', 1),
  ('social-05', 'It Is Okay to Use Bluetooth', 'lessons/social/communication/unit05.html', 2),
  ('social-03', 'Wait in Line at the Cruise Terminal', 'lessons/social/communication/unit03.html', 3),
  ('social-01', 'Use My Words and Calm Voice', 'lessons/social/communication/unit01.html', 4),
  ('social-08', 'Use a Calm Voice in Public Places', 'lessons/social/communication/unit08.html', 5),
  ('social-09', 'Tell What Is Bothering Me', 'lessons/social/communication/unit09.html', 6),
  ('social-10', 'Use My Words When I Feel Worried or Surprised', 'lessons/social/communication/unit10.html', 7),
  ('social-11', 'Ask for Help or a Break in a Calm Voice', 'lessons/social/communication/unit11.html', 8),
  ('social-04', 'Listen, Wait, and Answer the Same Topic', 'lessons/social/communication/unit04.html', 9),
  ('social-02', 'Keep Personal Schedules Private', 'lessons/social/communication/unit02.html', 10),
  ('social-06', 'Take Turns and Avoid Repeating My Schedule', 'lessons/social/communication/unit06.html', 11)
) as v(id,title,path,sort_order)
cross join public.modules m
where m.name='Social Skills'
on conflict (id) do update set sort_order=excluded.sort_order
where public.units.module_id=excluded.module_id;
