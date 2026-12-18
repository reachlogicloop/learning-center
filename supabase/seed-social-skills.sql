-- Register or order Social Skills lessons after the lesson files are published.
-- Idempotent: stable IDs, existing lesson paths, assignments and progress are preserved.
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
  ('social-12', 'Ask the Person Who Is With Me', 'lessons/social/communication/unit12.html', 9),
  ('social-27', 'Say No Politely Without Yelling', 'lessons/social/communication/unit27.html', 10),
  ('social-28', 'Ask for More Time Instead of Yelling', 'lessons/social/communication/unit28.html', 11),
  ('social-29', 'Explain Why I Do Not Want to Do It', 'lessons/social/communication/unit29.html', 12),
  ('social-30', 'Respond Calmly When I Cannot Have My Way', 'lessons/social/communication/unit30.html', 13),
  ('social-13', 'Use My Words When Family Is Busy', 'lessons/social/communication/unit13.html', 14),
  ('social-14', 'Stay Calm When Plans Change at Home', 'lessons/social/communication/unit14.html', 15),
  ('social-15', 'When the TV or Remote Does Not Work', 'lessons/social/communication/unit15.html', 16),
  ('social-16', 'Greet People and Use a Calm Voice at a Party', 'lessons/social/communication/unit16.html', 17),
  ('social-17', 'Ask for a Quiet Break at a Party', 'lessons/social/communication/unit17.html', 18),
  ('social-18', 'Be Flexible When a Party Activity Changes', 'lessons/social/communication/unit18.html', 19),
  ('social-19', 'When My Favorite Item Is Not at the Store', 'lessons/social/communication/unit19.html', 20),
  ('social-20', 'Wait My Turn at the Checkout Line', 'lessons/social/communication/unit20.html', 21),
  ('social-21', 'Ask a Store Employee for Help Politely', 'lessons/social/communication/unit21.html', 22),
  ('social-22', 'Start and End a Phone Call Calmly', 'lessons/social/communication/unit22.html', 23),
  ('social-23', 'Stay Calm When Someone Does Not Answer the Phone', 'lessons/social/communication/unit23.html', 24),
  ('social-24', 'Tell Daddy When My Phone Is Not Working', 'lessons/social/communication/unit24.html', 25),
  ('social-25', 'Stay Calm When a Phone App Does Not Work', 'lessons/social/communication/unit25.html', 26),
  ('social-26', 'Use My Words When My Laptop Is Not Working', 'lessons/social/communication/unit26.html', 27),
  ('social-04', 'Listen, Wait, and Answer the Same Topic', 'lessons/social/communication/unit04.html', 28),
  ('social-02', 'Keep Personal Schedules Private', 'lessons/social/communication/unit02.html', 29),
  ('social-06', 'Take Turns and Avoid Repeating My Schedule', 'lessons/social/communication/unit06.html', 30)
) as v(id,title,path,sort_order)
cross join public.modules m
where m.name='Social Skills'
on conflict (id) do update set sort_order=excluded.sort_order
where public.units.module_id=excluded.module_id;
