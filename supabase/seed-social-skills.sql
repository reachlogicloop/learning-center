-- Register the initial Social Skills lessons after the lesson files are deployed.
-- This is idempotent and does not create assignments or update student progress.
insert into public.units(id,module_id,title,path,sort_order)
select v.id,m.id,v.title,v.path,v.sort_order
from (values
  ('social-01', 'Use My Words and Calm Voice', 'lessons/social/communication/unit01.html', 4),
  ('social-02', 'Keep Personal Schedules Private', 'lessons/social/communication/unit02.html', 6),
  ('social-03', 'Wait in Line at the Cruise Terminal', 'lessons/social/communication/unit03.html', 3),
  ('social-04', 'Listen, Wait, and Answer the Same Topic', 'lessons/social/communication/unit04.html', 5),
  ('social-05', 'It Is Okay to Use Bluetooth', 'lessons/social/communication/unit05.html', 2),
  ('social-06', 'Take Turns and Avoid Repeating My Schedule', 'lessons/social/communication/unit06.html', 7),
  ('social-07', 'Wait to Be Seated at a Restaurant', 'lessons/social/communication/unit07.html', 1)
) as v(id,title,path,sort_order)
cross join public.modules m
where m.name='Social Skills'
on conflict (id) do nothing;
