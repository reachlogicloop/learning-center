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
vm.runInContext(code('js/safety-pack.js').replace('return {enabled,','return {download,refresh,enabled,'),context);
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
 assert.match(await (await request('offline.html')).text(),/safety-player/);
 await pack.refresh(db,uid,true);
 const link={dataset:{},getAttribute(){return 'lessons/reading/safety/unit01.html'}};
 const box={children:[],replaceChildren(){this.children=[]},append(x){this.children.push(x)}};
 const panel={querySelector:s=>s==='div'?box:{}};
 env.document={createElement:t=>t==='section'?panel:{},getElementById:()=>({after(){}}),querySelectorAll:()=>[link]};
 env.addEventListener=()=>{};
 pack.panel(db,uid);
 assert.equal(link.href,'offline.html?unit=safety-01');
 assert(box.children.some(x=>x.textContent==='Update download'));
 assert(pack.allowed(uid,id));assert(!pack.allowed(uid,'safety-02'));
 login('someone-else');assert(!pack.allowed(uid,id));login(uid);
 assigned=units;
 await pack.sync(db,uid);
 for(const item of units){
  const elements={},el=k=>elements[k]??={addEventListener(){},append(){},querySelector:el,querySelectorAll:()=>[],classList:{add(){}}};
  const document={querySelector:el,getElementById:el,addEventListener(){},createElement:()=>({}),body:{append(node){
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
})().catch(e=>{console.error(e);process.exitCode=1});
