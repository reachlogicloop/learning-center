insert into public.units(id,module_id,title,path,sort_order) values
('conversation-01',20,'Someone Shares Their Weekend Experience','lessons/conversation/intermediate/unit01.html',1),
('conversation-02',20,'Someone Talks About Their Vacation','lessons/conversation/intermediate/unit02.html',2),
('conversation-03',20,'Someone Shares Disappointing News','lessons/conversation/intermediate/unit03.html',3)
on conflict(id) do nothing;
