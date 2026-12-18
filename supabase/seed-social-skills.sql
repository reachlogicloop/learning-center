-- Register the initial Social Skills lessons after the lesson files are deployed.
-- This is idempotent and does not create assignments or update student progress.
insert into public.units(id,module_id,title,path)
select v.id,m.id,v.title,v.path
from (values
  ('social-01', 'Use My Words and Calm Voice', 'lessons/social/communication/unit01.html'),
  ('social-02', 'Keep Personal Schedules Private', 'lessons/social/communication/unit02.html'),
  ('social-03', 'Wait in Line at the Cruise Terminal', 'lessons/social/communication/unit03.html'),
  ('social-04', 'Listen, Wait, and Answer the Same Topic', 'lessons/social/communication/unit04.html'),
  ('social-05', 'It Is Okay to Use Bluetooth', 'lessons/social/communication/unit05.html'),
  ('social-06', 'Take Turns and Avoid Repeating My Schedule', 'lessons/social/communication/unit06.html'),
  ('social-07', 'Wait to Be Seated at a Restaurant', 'lessons/social/communication/unit07.html')
) as v(id,title,path)
cross join public.modules m
where m.name='Social Skills'
on conflict (id) do nothing;
