insert into public.units (id,module_id,title,path,sort_order) values
('safety-16',1,'Safety 16 — Finding a Safe Entrance','lessons/reading/safety/unit16.html',null),
('safety-17',1,'Safety 17 — Walking Around a Closed Trail','lessons/reading/safety/unit17.html',null),
('safety-18',1,'Safety 18 — Reading a Station Detour','lessons/reading/safety/unit18.html',null),
('safety-19',1,'Safety 19 — Finding My School Bus','lessons/reading/safety/unit19.html',null),
('safety-20',1,'Safety 20 — Checking an Airport Gate Change','lessons/reading/safety/unit20.html',null),
('safety-21',1,'Safety 21 — Boarding the Right Cruise Shuttle','lessons/reading/safety/unit21.html',null),
('safety-22',1,'Safety 22 — Checking a Food Recall','lessons/reading/safety/unit22.html',null),
('safety-23',1,'Safety 23 — Spotting a Recalled Charger','lessons/reading/safety/unit23.html',null),
('safety-24',1,'Safety 24 — Matching a Bicycle Helmet Notice','lessons/reading/safety/unit24.html',null),
('safety-25',1,'Safety 25 — Getting Ready for a Workshop','lessons/reading/safety/unit25.html',null),
('safety-26',1,'Safety 26 — Following a Kitchen Safety Card','lessons/reading/safety/unit26.html',null),
('safety-27',1,'Safety 27 — Choosing Gear for a Cleanup','lessons/reading/safety/unit27.html',null),
('safety-28',1,'Safety 28 — Following a Museum Group Plan','lessons/reading/safety/unit28.html',null),
('safety-29',1,'Safety 29 — Reading a Practice Drill Card','lessons/reading/safety/unit29.html',null),
('safety-30',1,'Safety 30 — Keeping Track of My Group on a Trip','lessons/reading/safety/unit30.html',null)
on conflict (id) do nothing returning id;
