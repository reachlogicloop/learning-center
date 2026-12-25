// Run with node tests/safety-offline.cjs from the repository root. No live user or network.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root='https://example.test/learning-center/',stores=new Map(),localStorage={
 getItem(k){return this[k]??null},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}
};
const caches={
 async open(k){
  if(!stores.has(k)){
   const files=new Map();
   stores.set(k,{put:async(u,v)=>files.set(String(u),v),match:async u=>files.get(String(u))?.clone(),keys:async()=>[...files.keys()]});
  }
  return stores.get(k);
 },keys:async()=>[...stores.keys()],delete:async k=>stores.delete(k)
};
const code=file=>fs.readFileSync(file,'utf8');
const uid='student',auth='sb-example-auth-token',id='safety-01';
const login=user=>localStorage.setItem(auth,JSON.stringify({user:{id:user}}));
login(uid);
let fail=false,network=true;
const fetch=async u=>{
 if(!network)throw Error('offline');
 const path=new URL(u.url||u,root).pathname.slice('/learning-center/'.length);
 if(fail&&path.endsWith('unit22.html'))return new Response('',{status:503});
 return new Response(code(path));
};
const env={URL,URLSearchParams,Response,crypto,console,localStorage,caches,fetch,isSecureContext:true,
 location:{href:root},PORTAL_SETTINGS:{url:'https://example.supabase.co'},
 navigator:{serviceWorker:{register:async()=>{},ready:true,controller:{scriptURL:root+'safety-sw.js'}}},setTimeout,clearTimeout};
env.window=env;
const context=vm.createContext(env);
vm.runInContext(code('js/safety-pack.js').replace('return {enabled,','return {ids,download,refresh,enabled,'),context);
const pack=env.SafetyPack;
let worker;
vm.runInNewContext(code('safety-sw.js'),{URL,caches,fetch,Response,self:{registration:{scope:root},addEventListener(name,fn){if(name==='fetch')worker=fn}}});
function request(path,mode='cors'){
 let result;
 worker({request:{url:root+path,method:'GET',mode},respondWith(p){result=p}});
 return result;
}
const units=Array.from({length:30},(_,i)=>({id:'safety-'+String(i+1).padStart(2,'0'),title:'Lesson '+(i+1)}));
let assigned=units.slice(0,1),rows=[],timeFail=true,inserts=0,updates=0,seconds=0;
const db={auth:{getSession:async()=>({data:{session:{user:{id:uid}}}})},
 from(table){
  const entries={units,assignments:assigned.map(u=>({unit_id:u.id})),progress:rows};
  return new Proxy({then(ok){ok({data:entries[table]})},
   insert(r){inserts++;rows.push(r);return this},
   update(r){updates++;Object.assign(rows[0],r);return this}
  },{get(o,k,r){return o[k]||(()=>r)}})
 },
 async rpc(name,p){assert.equal(name,'record_learning_time');if(timeFail)return {error:Error('retry')};seconds=Math.max(seconds,...Object.values(p.p_days));return {}}
};
(async()=>{
 await pack.download(()=>{});
 fail=true;
 await assert.rejects(pack.download(()=>{}));
 network=false;
 assert.equal((await request('','navigate')).headers.get('location'),root+'offline.html');
 assert.equal((await request('lessons/reading/safety/unit30.html','navigate')).headers.get('location'),root+'offline.html?unit=safety-30');
 assert.equal(request('js/portal.js'),undefined);
 assert.equal(request('lessons/reading/other/unit01.html','navigate'),undefined);
 assert.equal(request('index.html?preview=1','cors'),undefined);
 assert.match(await (await request('offline.html','navigate')).text(),/safety-player/);
 await pack.refresh(db,uid,true);
 const link={dataset:{},getAttribute(){return 'lessons/reading/safety/unit01.html'}};
 const box={before(){},children:[],replaceChildren(){this.children=[]},append(x){this.children.push(x)}};
 const panel={querySelector:s=>s==='div'?box:{}};
 env.document={createElement:t=>t==='section'?panel:{},getElementById:k=>k==='offlineManager'?null:{after(){}},querySelectorAll:()=>[link]};
 env.addEventListener=()=>{};
 pack.panel(db,uid);
 assert.equal(link.href,'offline.html?module=safety&unit=safety-01');
 assert(box.children.some(x=>x.textContent==='Update download'));
 assert(pack.allowed(uid,id));assert(!pack.allowed(uid,'safety-02'));
 login('someone-else');assert(!pack.allowed(uid,id));login(uid);
 assigned=units;
 await pack.sync(db,uid);
 for(const item of units){
  const elements={},el=k=>elements[k]??={addEventListener(){},append(){},querySelector:el,querySelectorAll:()=>[],classList:{add(){}}};
  const document={querySelector:k=>k==='.feedback .next'?null:el(k),getElementById:el,addEventListener(){},createElement:()=>({}),body:{append(node){
    request(node.src).then(r=>r.text()).then(src=>{vm.runInContext(src,view);node.onload()}).catch(e=>{console.error(e);node.onerror()})
  }}};
  const win={...env,location:{href:root+'offline.html',search:'?unit='+item.id},SafetyPack:pack,
   fetch:request,addEventListener(){},scrollTo(){},document,setInterval(){},DOMParser:class{parseFromString(s){assert.match(s,/id="content"/);return document}}};
  win.window=win;
  const view=vm.createContext(win);
  await vm.runInContext(code('js/safety-player.js').replace('main.replaceChildren();','throw e;'),view);
  assert.match(el('content').innerHTML||'',/Learn the words/,item.id);
  assert.equal(vm.runInContext('config.unit',view),item.id);
  if(item.id===id){
   vm.runInContext('recordLearningSecond();data.done=[0,1,2,3,4,5,6];data.attempts=[{stage:5,total:7,score:6}];save()',view);
   assert.equal(pack.record(uid,id).payload.done.length,7);
  }
 }
 await pack.sync(db,uid);
 assert.equal(inserts,1);assert.equal(pack.dirty(uid).length,1);
 timeFail=false;await pack.sync(db,uid);await pack.sync(db,uid);
 assert.equal(inserts,1);assert.equal(updates,0);assert.equal(seconds,1);assert.equal(pack.dirty(uid).length,0);
 assert.equal(rows[0].payload.attempts[0].score,6);
 pack.stage(uid,id,{lastAccess:'next',done:[0]},'session',{});
 await pack.sync(db,uid);
 assert.equal(updates,1);assert.equal(pack.dirty(uid).length,0);
 pack.stage(uid,id,{lastAccess:'second'},'session',{});
 rows[0].payload={lastAccess:'other'};
 await pack.sync(db,uid);assert.equal(updates,1);assert.equal(pack.dirty(uid).length,1);
 rows[0].payload={resetVersion:1,done:[],seconds:0,attempts:[]};
 await pack.sync(db,uid);assert.equal(pack.dirty(uid).length,0);assert.equal(pack.record(uid,id).reset,1);
 assigned=[];await pack.sync(db,uid);assert(!pack.allowed(uid,id));
 env.confirm=()=>true;
 await box.children.find(x=>x.textContent==='Remove download').onclick();
 assert(!pack.enabled(uid));assert.equal(stores.size,0);
 console.log('PASS: failed update rollback, routes, 30 offline lesson starts, assignment and account checks, queued scores, time retry, conflict and reset');
 // Exercise the same dashboard buttons used by teachers and the actual lesson engines.
 network=true;fail=false;login('teacher');
 const teacherId='teacher',conversation=env.ConversationPack;
 const dialogs=Array.from({length:120},(_,i)=>({id:'conversation-'+String(i+1).padStart(2,'0'),title:'Conversation '+(i+1)}));
 const additional=env.learningPacks.filter(p=>![pack,conversation].includes(p));
 const others=additional.flatMap(p=>p.ids.map(id=>({id,title:id})));
 assert.equal(others.length,357);
 assert(!env.learningPacks.some(p=>p.ids.some(id=>id.startsWith('critical-thinking'))));
 for(const level of ['beginner','intermediate'])assert.equal(request('lessons/critical-thinking/'+level+'/unit01.html','navigate'),undefined);
 const school={students:[{id:'a',name:'A'},{id:'b',name:'B'}],visible:[{id:'a',name:'A'}],units:[...units,...dialogs,...others],at:Date.now(),describe:(sid,unit)=>sid+' '+unit+' completed'};
 const node=()=>({style:{setProperty(){}},dataset:{},children:[],append(...children){this.children.push(...children)},replaceChildren(){this.children=[]},prepend(){},before(){},addEventListener(k,f){this[k]=f},setAttribute(){},classList:{add(){},remove(){}},scrollIntoView(){}});
 env.document.createElement=t=>t==='section'?panel:node();
 for(const course of env.learningPacks){
  course.panel(null,teacherId,school);
  const click=async label=>box.children.find(b=>b.textContent===label).onclick();
  await click('Download module');
  assert(course.teacher(teacherId));
  assert.equal(course.summaries(teacherId).length,0);
  await click('Save filtered progress');
  assert.equal(course.summaries(teacherId).length,1);
  assert.equal(course.summaries(teacherId)[0].id,'a');
  assert.throws(()=>course.stage(teacherId,course.lessons(teacherId)[0].id,{},'x',{}));
  await course.sync(null,teacherId);
 }
 network=false;
 assert.equal((await request('lessons/conversation/intermediate/unit120.html?preview=1','navigate')).headers.get('location'),root+'offline.html?unit=conversation-120');
 const saved=JSON.stringify(localStorage);
 async function openLesson(item,preview){
  const elements={},el=k=>elements[k]??={...node(),querySelector:el,querySelectorAll:()=>[]};
  const document={querySelector:k=>k==='.feedback .next'?null:el(k),getElementById:el,addEventListener(){},createElement:node,createElementNS:node,head:node(),body:{append(node){
    request(node.src).then(r=>r.text()).then(src=>{vm.runInContext(src,view);node.onload()}).catch(e=>{console.error(e);node.onerror()})
  }}};
  const win={...env,location:{href:root+'offline.html',search:'?unit='+item.id},fetch:request,MutationObserver:class{observe(){}},requestAnimationFrame:f=>f(),scrollTo(){},document,setInterval(){},DOMParser:class{parseFromString(s){assert.match(s,/<main hidden>/);return document}}};
  win.window=win;
  const view=vm.createContext(win);
  await vm.runInContext(code('js/safety-player.js').replace('main.replaceChildren();','throw e;'),view);
  assert.equal(vm.runInContext('config.unit',view),item.id);
  if(preview)assert.equal(win.lessonContext.preview,true);
  if(item.id.startsWith('conversation')){
    assert.equal(vm.runInContext('turns.length',view),8);
    assert.equal(el('turn').textContent,'Turn 1 of 8');
    if(preview){
      const turns=vm.runInContext('turns',view);
      for(let i=0;i<8;i++){
        const [,hint,options,feedback]=el('panel').children;
        const replies=options.children.map(row=>row.children[0]);
        assert(replies.every(b=>b.disabled));
        const complete='lesson-audio-complete';
        el('log').children.at(-1).children[1].children[0][complete]();
        for(const row of options.children)row.children[1][complete]();
        assert(replies.every(b=>!b.disabled));
        if(!i)replies.find(b=>b.textContent===turns[i][6]).onclick();
        replies.find(b=>b.textContent===turns[i][2]).onclick();
        feedback.children.at(-1).onclick();
      }
      assert.equal(win.data.attempts[0].score,7);
      assert.equal(win.data.seconds,0);
      assert.equal(win.data.done.length,7);
    }else vm.runInContext('state.answers.push(0);recordLearningSecond();save()',view);
  }else if(/^(chess|piano)-/.test(item.id)){
    assert(el('content').children.length>0);
    vm.runInContext('recordLearningSecond();save()',view);
  }else{
    assert.match(el('content').innerHTML,/Learn the words/);
    vm.runInContext('recordLearningSecond();data.done.push(0);save()',view);
  }
 }
 for(const item of school.units)await openLesson(item,true);
 assert.equal(JSON.stringify(localStorage),saved);
 login(uid);assert.equal(conversation.summaries(teacherId).length,0);
 login(teacherId);for(const course of env.learningPacks)course.forgetTeacher(teacherId);
 assert(!conversation.enabled(teacherId));assert(!pack.enabled(teacherId));
 login(uid);assigned=[dialogs[0]];rows=[];
 const dialogDB={...db,from(t){if(t!=='units')return db.from(t);return {select:()=>({in:()=>({order:()=>({data:dialogs})})})}}};
 await conversation.refresh(dialogDB,uid,true);
 assert(!conversation.allowed(uid,'conversation-02'));
 await openLesson(dialogs[0],false);
 assert.equal(conversation.record(uid,dialogs[0].id).payload.dialogue.answers.length,1);
 await conversation.sync(dialogDB,uid);
 assert.equal(rows[0].payload.dialogue.answers.length,1);
 for(const course of additional){
   const lessons=course.ids.map(id=>({id,title:id}));
   assigned=[lessons[0]];rows=[];
   const client={...db,from(t){if(t!=='units')return db.from(t);return {select:()=>({in:()=>({order:()=>({data:lessons})})})}}};
   await course.refresh(client,uid,true);
   assert(!course.allowed(uid,lessons[1].id));
   const file=course.path(lessons[0].id)+'.html';
   assert.equal(new URL((await request(file,'navigate')).headers.get('location')).searchParams.get('lesson'),file);
   await openLesson(lessons[0],false);
   assert(course.record(uid,lessons[0].id).pending);
   await course.fromDashboard(uid,lessons,()=>false,()=>null);
   assert(course.record(uid,lessons[0].id).pending);
   await course.sync(client,uid);
   assert.equal(rows[0].unit_id,lessons[0].id);
   assert.equal(course.dirty(uid).length,0);
   await course.fromDashboard(uid,lessons,(_,id)=>id===lessons[1].id,()=>null);
   assert(!course.allowed(uid,lessons[0].id));
   assert(course.allowed(uid,lessons[1].id));
 }
 const manager=node(),menu=node(),handlers=[];
 menu.value='safety';menu.addEventListener=(_,fn)=>handlers.push(fn);
 env.Option=function(text,value){return {text,value}};
 env.document.getElementById=k=>k==='offlineManager'?manager:menu;
 env.document.createElement=()=>({...node(),querySelector:()=>node()});
 for(const course of env.learningPacks)course.panel(db,uid);
 assert.equal(menu.children.length,11);
 for(const option of menu.children){
   menu.value=option.value;handlers.forEach(fn=>fn());
   const shown=manager.children.filter(x=>!x.hidden);
   assert.equal(shown.length,1);assert.equal(shown[0].dataset.pack,menu.value);
 }
 console.log('PASS: teacher downloads, filtered summaries, all 507 teacher previews without writes, logout, assigned conversation resume and sync');
})().catch(e=>{console.error(e);process.exitCode=1});
