const config={"module":"functional-reading","chapter":"safety","unit":"safety-31"};
const words=[
["Curb","The raised edge between the sidewalk and the street.","Stop at the curb before crossing."],
["Stop sign","A red sign that tells drivers to stop completely.","A driver must stop at the stop sign."],
["Crosswalk","A marked place where people can cross the street.","I use the crosswalk when one is available."],
["Turning car","A car that is changing direction at an intersection.","I watch for a turning car."],
["Clear","Safe to move because no vehicle is in the way.","I cross only when the road is clear."]
];
const label="At a neighborhood intersection, stop at the curb. Look left, right, and left again. Watch every direction. A stop sign tells drivers to stop, but it does not make the road safe by itself. Make sure each vehicle has stopped and is staying stopped. Watch for cars turning and cars coming from another street. Do not guess that a car is far enough away. If a car is moving, slowing down, turning, or you are not sure, wait. Cross only when the crossing is clear and a trusted adult says it is safe. Walk across and keep watching.";
const practiceLayout={"mode":"article","blocks":[{"type":"title","text":"Crossing near a neighborhood stop sign"},{"type":"text","text":"🛑 STOP at the curb. Stay on the sidewalk."},{"type":"text","text":"👀 LOOK left, right, and left again. Check every direction."},{"type":"text","text":"🚗 WAIT. Make sure cars have fully stopped. Watch for turning cars."},{"type":"text","text":"⚠️ A car that is far away may still be moving toward you. Do not guess. If unsure, wait."},{"type":"text","text":"✅ CROSS only when the road is clear and it is safe. Walk and keep looking."}]};
const quizzes={
"1":[
{"s":"Where should you stop before crossing?","a":["At the curb, on the sidewalk.","In the middle of the street.","Behind a moving car."],"h":"Stay on the sidewalk."},
{"s":"What does a stop sign tell a driver to do?","a":["Stop completely.","Drive faster.","Turn without looking."],"h":"A stop sign means STOP."},
{"s":"Which directions should you look?","a":["Left, right, and left again.","Only straight ahead.","Only at the sidewalk."],"h":"Check both directions."},
{"s":"What should you do if a car is slowing down but has not stopped?","a":["Wait.","Start crossing quickly.","Assume the driver sees me."],"h":"Slowing down is not the same as stopping."},
{"s":"What is a turning car?","a":["A car changing direction.","A parked bicycle.","A person on the sidewalk."],"h":"Watch cars that turn at intersections."}
],
"3":[
{"s":"You reach the curb. What should you do first?","a":["Stop and stay on the sidewalk.","Step into the street.","Run across."],"h":"Stop before the road.","visual":[{"type":"title","text":"Picture 1: Stop at the curb"},{"type":"text","text":"🧍‍♀️  SIDEWALK  |  CURB  |  STREET 🚗"},{"type":"text","text":"Keep both feet on the sidewalk while you check."}]},
{"s":"A car approaches the stop sign but is still moving. What should you do?","a":["Wait until it has fully stopped and it is safe.","Cross in front of it.","Look away and walk."],"h":"Wait for a complete stop.","visual":[{"type":"title","text":"Picture 2: A moving car"},{"type":"text","text":"🚗 ➡️ 🛑  The car is still moving."},{"type":"text","text":"WAIT. Do not step into the street."}]},
{"s":"A car has stopped on your street. What else must you check?","a":["Other directions and turning cars.","Only the stopped car.","Nothing else."],"h":"Other cars may still be moving.","visual":[{"type":"title","text":"Picture 3: Check every direction"},{"type":"text","text":"⬅️ 🚗     🧍‍♀️     🚙 ➡️"},{"type":"text","text":"Check every lane and watch for vehicles turning."}]},
{"s":"A car looks far away. You cannot tell how fast it is moving. What is safest?","a":["Wait. Do not guess.","Run before it gets closer.","Assume it will stop."],"h":"If you are unsure, wait.","visual":[{"type":"title","text":"Picture 4: Do not guess"},{"type":"text","text":"🚗  · · · · · · · ·  🧍‍♀️"},{"type":"text","text":"A car may look far away but still be moving toward you. Wait if unsure."}]}
],
"4":[
{"s":"One car has stopped, but another car is coming from the side street. What should you do?","a":["Wait until the whole crossing is clear.","Cross because one car stopped.","Walk behind the moving car."],"h":"Every direction must be checked."},
{"s":"A stopped car begins to turn toward the crosswalk. What should you do?","a":["Wait and let the car finish turning.","Walk in front of it.","Assume it will stop again."],"h":"Watch for turning vehicles."},
{"s":"The road is clear, but you are not sure it is safe. What should you do?","a":["Wait and ask a trusted adult.","Take a chance.","Close your eyes and cross."],"h":"It is always okay to wait for help."},
{"s":"When you cross, how should you move?","a":["Walk and keep watching for cars.","Run while looking at a phone.","Stop in the middle of the road."],"h":"Stay alert until you reach the other side."}
],
"5":[
{"s":"You are at a four-way stop. One car stops, but a second car has not stopped yet. What is the safest choice?","a":["Stay at the curb and wait.","Start crossing because the first car stopped.","Wave and walk without checking."],"h":"Wait until all vehicles that could enter your crossing have stopped and it is safe."},
{"s":"A driver waves you across, but another lane has a moving car. What should you do?","a":["Wait. The other lane must be clear too.","Cross because the driver waved.","Walk quickly in front of the moving car."],"h":"A wave does not make every lane safe."},
{"s":"You see no cars, but a parked vehicle blocks part of your view. What should you do?","a":["Wait and ask a trusted adult to help you choose a safe crossing place.","Step around it into the road.","Guess that no car is coming."],"h":"Do not cross when you cannot see clearly."},
{"s":"What is the safest complete routine?","a":["Stop, look both ways, check for stopped and turning cars, then cross only when clear.","Look once and run.","Follow another person without checking."],"h":"Remember: Stop. Look. Wait. Check. Cross safely."}
]};
const lessonIntro="Today I will learn how to cross a neighborhood street near a stop sign. I will stop, look, wait, and check before I cross.";
const conceptTitle="3. Understand the reading";
const conceptExamples=["A stop sign tells drivers to stop. It does not mean you can cross right away.","A car slowing down is still moving. Wait until it has fully stopped.","A car that looks far away may still reach the crossing. Do not guess how much time you have.","Check for cars from every direction, including cars that may turn. If unsure, wait and ask a trusted adult."];