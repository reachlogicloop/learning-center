'use strict';
const app=document.getElementById('app'), cfg=window.PORTAL_SETTINGS;
const db=window.supabase?.createClient(cfg.url,cfg.key);
function studentOfflineVisible(p){return p?.role==='student' && String(p.name).trim().toLowerCase()==='nishita'}
function hasOfflineModules(){
 try{return !!window.learningPacks?.some(pack=>pack.enabled(pack.user()))}catch{return false}
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function query(q){const {data,error}=await q;if(error)throw error;return data}
function message(s){const el=document.getElementById('message');if(el)el.textContent=s}
function shell(html){app.innerHTML=html+'<p id="message" class="error" role="status"></p>'}
function login(role='student'){
 const teacher=role==='teacher';
 shell('<div class="panel login"><h2>'+ (teacher?'Teacher login':'Welcome!') +'</h2><form id="login">'+(teacher?'':'<label for="loginName">Student login ID (leave blank for existing passcode-only account)</label><input id="loginName" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40">')+'<label for="secret">Enter your secret words</label><input id="secret" type="password" required autocomplete="current-password" autocapitalize="none" spellcheck="false"><button id="submit" type="submit">'+(teacher?'Sign in':'Start Learning')+'</button></form><button id="switch" class="switch" type="button">'+(teacher?'Back to student login':'Teacher login')+'</button></div>');
 document.getElementById('switch').onclick=()=>login(teacher?'student':'teacher');
 document.getElementById('login').onsubmit=async e=>{
  e.preventDefault(); const btn=document.getElementById('submit'), input=document.getElementById('secret'); btn.disabled=true; message('');
  try{
   const password=input.value,loginName=teacher?'':document.getElementById('loginName').value.trim();input.value='';
   const response=await fetch(cfg.url+'/functions/v1/portal-login',{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.key},body:JSON.stringify({role,password,loginName})});
   if(!response.ok){const err=new Error('Sign-in failed');err.throttled=response.status===429;throw err}
   const tokens=await response.json();
   const result=await query(db.auth.setSession({access_token:tokens.access_token,refresh_token:tokens.refresh_token}));
   const p=await query(db.from('profiles').select('id,name,role').eq('id',result.user.id).single());
   if(p.role!==role)throw new Error('Incorrect portal role');
   await dashboard(p);
  }catch(err){await db.auth.signOut();login(role);message(err.throttled?'Too many attempts. Please wait five minutes.':'Unable to sign in. Check your secret words or ask your teacher to finish account setup.')}
  finally{btn.disabled=false}
 };
}
const moduleThemes={1:['safety','🛡️'],2:['math','🧮'],3:['daily','🏠'],4:['cooking','🍴'],5:['social','💬'],6:['piano','🎹'],7:['chess','♟️'],8:['wellness','🌿'],9:['technology','💻'],10:['community','🏙️'],16:['math','🕒']};
function hasProgress(p){const d=p?.payload||{};return !!((d.seconds||0)>0||(d.done||[]).length||(d.attempts||[]).length)}
function completed(p){const d=p?.payload;if(d?.piano)return !!d.piano.finished&&Array.isArray(d.piano.solved)&&d.piano.solved.length>=10;if(d?.chess)return !!d.chess.finished&&Array.isArray(d.chess.solved)&&d.chess.solved.length>=10;const done=d?.done;return Array.isArray(done)&&[0,1,2,3,4,5,6].every(i=>done.includes(i))}
function stats(p){if(!hasProgress(p))return 'Not started';const d=p.payload||{},a=(d.attempts||[]).filter(x=>x.stage===5).at(-1),v=(d.attempts||[]).filter(x=>x.stage===1).at(-1);if(d.piano){const solved=Array.isArray(d.piano.solved)?d.piano.solved:[];return (completed(p)?'Completed':'In progress')+' · '+Math.floor((d.seconds||0)/60)+' min · Exercises '+solved.length+'/10 · First try '+solved.filter(x=>x.firstTry).length+'/10'}if(d.chess){const solved=Array.isArray(d.chess.solved)?d.chess.solved:[];return (completed(p)?'Completed':'In progress')+' · '+Math.floor((d.seconds||0)/60)+' min · Puzzles '+solved.length+'/10 · First try '+solved.filter(x=>x.firstTry).length+'/10'}return (completed(p)?'Completed':'In progress')+' · '+Math.floor((d.seconds||0)/60)+' min · Vocabulary '+(v?v.score+'/'+v.total:'—')+' · Assessment '+(a?a.score+'/'+a.total:'—')}
const openModules=new Map();
function getOpenModules(key){if(openModules.has(key))return openModules.get(key);try{const stored=JSON.parse(sessionStorage.getItem(key));if(Array.isArray(stored)){openModules.set(key,stored);return stored}}catch{}return null}
function rememberOpenModules(key,target){const ids=Array.from(target.querySelectorAll('details.module-card')).filter(x=>x.open).map(x=>x.dataset.moduleId);openModules.set(key,ids);try{sessionStorage.setItem(key,JSON.stringify(ids))}catch{}}
function element(tag,cls,txt){const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node}
function bulkPairs(lessons,students,assignedTo){const pairs=[];for(const uid of new Set(lessons))for(const sid of new Set(students))if(!assignedTo(sid,uid))pairs.push({student_id:sid,unit_id:uid});return pairs}
function bulkStatus(assigned,rec){const progress=completed(rec)?'Completed':hasProgress(rec)?'In progress':'Not started';return assigned?progress:progress==='Not started'?'Not assigned':'Not assigned · '+progress}
function bulkAssignment(host,modules,units,students,assignedTo,record,onSave){
 const panel=element('details','panel');panel.open=true;panel.append(element('summary','planner-summary','Assign lessons to multiple students'));
 const body=element('div','planner-body');panel.append(body);host.append(panel);
 if(!students.length||!modules.length){body.append(element('p','','Add students and modules before assigning lessons.'));return}
 const label=element('label','','1. Select module'),select=element('select','plan-select');select.setAttribute('aria-label','Select module');for(const m of modules){const opt=element('option','',m.name);opt.value=String(m.id);select.append(opt)}label.append(select);body.append(label);
 const lessonBox=element('div','bulk-lessons'),studentBox=element('div','bulk-students'),preview=element('div','plan-table-wrap'),note=element('p','plan-note'),submit=element('button','','Assign selected lessons');submit.type='button';note.setAttribute('role','status');
 const chosenLessons=new Set(),chosenStudents=new Set();let current=[],busy=false;
 function checkList(host,title,items,chosen){host.replaceChildren(element('h3','',title));const all=element('button','secondary','Select all');all.type='button';all.onclick=()=>{const clear=items.every(x=>chosen.has(x.id));for(const x of items)clear?chosen.delete(x.id):chosen.add(x.id);draw()};all.disabled=busy||!items.length;host.append(all);for(const x of items){const l=element('label','assignment-label'),c=element('input');c.type='checkbox';c.checked=chosen.has(x.id);c.disabled=busy;c.onchange=()=>{c.checked?chosen.add(x.id):chosen.delete(x.id);refresh()};l.append(c,document.createTextNode(' '+x.title));host.append(l)}}
 function refresh(){const selected=students.filter(x=>chosenStudents.has(x.id));const rows=bulkPairs([...chosenLessons],[...chosenStudents],assignedTo);preview.replaceChildren();if(selected.length&&current.length){const t=element('table','plan-table'),head=element('thead'),tr=element('tr');tr.append(element('th','','Lesson'));for(const st of selected)tr.append(element('th','',st.name));head.append(tr);t.append(head);const tbody=element('tbody');for(const u of current){const r=element('tr');r.append(element('th','',u.title));for(const st of selected){const v=bulkStatus(assignedTo(st.id,u.id),record(st.id,u.id));r.append(element('td',v==='Completed'?'completed':'',v))}tbody.append(r)}t.append(tbody);preview.append(t)}note.textContent=chosenLessons.size+' lessons · '+chosenStudents.size+' students · '+rows.length+' new assignments';submit.disabled=busy||!rows.length}
 function draw(){current=units.filter(u=>String(u.module_id)===select.value);checkList(lessonBox,'2. Select lessons',current,chosenLessons);checkList(studentBox,'3. Select students',students.map(s=>({id:s.id,title:s.name})),chosenStudents);refresh()}
 select.onchange=()=>{chosenLessons.clear();draw()};submit.onclick=async()=>{if(busy)return;const rows=bulkPairs([...chosenLessons],[...chosenStudents],assignedTo);if(!rows.length)return;busy=true;select.disabled=true;draw();note.textContent='Saving assignments…';try{await query(db.from('assignments').upsert(rows,{onConflict:'student_id,unit_id',ignoreDuplicates:true}));await onSave();message('Assignments saved successfully. Existing progress was preserved.');}catch(e){busy=false;select.disabled=false;draw();note.textContent='Unable to save or refresh assignments. Refresh and retry safely.'}};
 body.append(lessonBox,studentBox,element('h3','','Lesson status by selected student'),preview,note,submit);draw();
}

const teacherStudentFilters=new Map();
function filterStudentRows(students,rows,selection){const valid=students.some(s=>s.id===selection)?selection:'';return {selection:valid,students:valid?students.filter(s=>s.id===valid):students,rows:valid?rows.filter(r=>r.student_id===valid):rows};}
async function allRows(makeQuery){const result=[];for(let offset=0;;){const page=await query(makeQuery().range(offset,offset+199));if(!Array.isArray(page))throw Error('Unable to load records');result.push(...page);if(page.length<200)return result;offset+=page.length}}
async function studentManagement(host,students,refresh){
 const panel=element('details','panel');panel.append(element('summary','planner-summary','Manage students'));host.append(panel);
 const body=element('div','planner-body'),note=element('p','plan-note');note.setAttribute('role','status');panel.append(body);
 const form=element('form'),name=element('input'),loginId=element('input'),password=element('input');
 function field(label,input){const l=element('label','',label);l.append(input);return l}
 name.required=true;name.maxLength=100;name.autocomplete='off';loginId.required=true;loginId.maxLength=40;loginId.pattern='[a-zA-Z0-9][a-zA-Z0-9_-]{2,39}';loginId.autocomplete='off';password.type='password';password.required=true;password.minLength=8;password.maxLength=128;password.autocomplete='new-password';
 const add=element('button','','Add student');add.type='submit';form.append(field('Student name',name),field('Student login ID (3–40 letters, numbers, dashes or underscores)',loginId),field('Secret words / password (at least 8 characters)',password),add);body.append(form,note);
 let busy=false;async function perform(payload){if(busy)return;busy=true;for(const b of panel.querySelectorAll('button,input'))b.disabled=true;note.textContent='Saving…';try{const {session}=await query(db.auth.getSession());if(!session)throw Error('Sign in again');const res=await fetch(cfg.url+'/functions/v1/student-management',{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.key,Authorization:'Bearer '+session.access_token},body:JSON.stringify(payload)});const result=await res.json();if(!res.ok||!result.ok)throw Error(result.error||'Unable to save');await refresh();message(result.warning||'Student account updated.');}catch(e){note.textContent=e.message||'Unable to save. Refresh and retry.';busy=false;for(const b of panel.querySelectorAll('button,input'))b.disabled=false}}
 form.onsubmit=e=>{e.preventDefault();const payload={action:'create',name:name.value,loginName:loginId.value,password:password.value};password.value='';perform(payload)};
 for(const st of students){const row=element('div','lesson-row'),heading=element('strong','',st.name),info=element('small','lesson-status',(st.active?'Active':'Inactive')+' · '+(st.login_name?'Login ID: '+st.login_name:'Existing passcode-only account'));row.append(heading,info);
 const rename=element('button','secondary','Rename');rename.type='button';rename.onclick=()=>{const n=prompt('Student name',st.name);if(n?.trim())perform({action:'rename',studentId:st.id,name:n.trim()})};
 const reset=element('button','secondary','Reset password');reset.type='button';const resetForm=element('form'),pw=element('input');pw.type='password';pw.required=true;pw.minLength=8;pw.maxLength=128;pw.autocomplete='new-password';resetForm.hidden=true;const save=element('button','','Save new password');save.type='submit';resetForm.append(field('New secret words / password',pw),save);reset.onclick=()=>{resetForm.hidden=!resetForm.hidden;pw.value='';if(!resetForm.hidden)pw.focus()};resetForm.onsubmit=e=>{e.preventDefault();const p=pw.value;pw.value='';perform({action:'resetPassword',studentId:st.id,password:p})};
 const toggle=element('button','secondary',st.active?'Deactivate':'Activate');toggle.type='button';toggle.onclick=()=>{if(confirm((st.active?'Deactivate ':'Activate ')+st.name+'? Existing progress will be kept.'))perform({action:'setActive',studentId:st.id,active:!st.active})};row.append(rename,reset,toggle,resetForm);body.append(row)}
}
async function dashboard(p){
 const teacher=p.role==='teacher';
 await Promise.all((window.learningPacks||[]).map(async pack=>{try{
   if(!teacher && pack.teacher(p.id))pack.forgetTeacher(p.id);
   if(!teacher && pack.enabled(p.id) && pack.dirty(p.id).length)await pack.sync(db,p.id);
 }catch{}}));
 let plan=null,routines=[],planError=false;
 // Generate assignments before fetching units/assignments: RLS exposes newly assigned units immediately.
 if(!teacher){try{plan=await query(db.rpc('get_daily_learning_plan'))}catch(err){planError=true;console.error('Daily plan:',err)}}
 const [modules,units,assignments,progress,students]=await Promise.all([
  allRows(()=>db.from('modules').select('*').order('id')),allRows(()=>db.from('units').select('*').order('id')),
  allRows(()=>db.from('assignments').select('*').order('student_id').order('unit_id')),allRows(()=>db.from('progress').select('*').order('student_id').order('unit_id')),
  teacher?allRows(()=>db.from('profiles').select('id,name,login_name,active').eq('role','student').order('id')):Promise.resolve([])
 ]);
 // Stable sort: curriculum priorities first; unranked modules keep their ID order.
 units.sort((a,b)=>(a.sort_order??Number.MAX_SAFE_INTEGER)-(b.sort_order??Number.MAX_SAFE_INTEGER));
 if(teacher){try{routines=await allRows(()=>db.from('learning_routines').select('*').order('student_id'))}catch(err){planError=true;console.error('Weekly routine:',err)}}
 const scope=filterStudentRows(students,progress,teacherStudentFilters.get(p.id)||'');const visibleStudents=teacher?scope.students:students;
 const assigned=new Set(assignments.map(a=>a.student_id+':'+a.unit_id));
 const records=new Map(progress.map(r=>[r.student_id+':'+r.unit_id,r]));
 const assignedTo=(sid,uid)=>assigned.has(sid+':'+uid);
 const record=(sid,uid)=>records.get(sid+':'+uid);
 shell('<div class="row"><h2>Welcome, '+esc(p.name)+'</h2><button class="secondary" id="logout">Sign out</button></div>'+(teacher?'<form class="panel" id="add"><label for="module">New module name</label><input id="module" required maxlength="100"><button>Add module</button></form>':'')+(teacher?'<section id="weeklyTime" class="panel weekly-time-panel" aria-labelledby="weeklyTimeTitle"><h2 id="weeklyTimeTitle">⏱ Weekly Learning Time Summary</h2><div id="weeklyTimeBody"><p role="status">Loading weekly learning time…</p></div></section>':'')+'<div id="learningPlan"></div><div class="dashboard-intro"><h3>'+(teacher?'My Learning Center':'All My Modules')+'</h3><p>Choose a module to see its learning units.</p></div><div id="modules"></div>');
 if(teacher){const filter=element('section','panel'),label=element('label','','Student filter'),sel=element('select','plan-select'),all=element('option','','All students');all.value='';sel.append(all);for(const st of students){const opt=element('option','',st.name);opt.value=st.id;sel.append(opt)}sel.value=scope.selection;sel.onchange=async()=>{teacherStudentFilters.set(p.id,sel.value);sel.disabled=true;try{await dashboard(p)}catch(e){sel.disabled=false;message('Unable to update the student filter. Refresh and retry.')}};label.append(sel);filter.append(label,element('p','plan-note','Applies to assignments, lesson progress and weekly routines. Select All students for group assignments.'));document.getElementById('add').before(filter);const management=element('div');filter.after(management);studentManagement(management,students,()=>dashboard(p));const host=element('div');document.getElementById('learningPlan').before(host);bulkAssignment(host,modules,units,visibleStudents.filter(s=>s.active),assignedTo,record,()=>dashboard(p));}
 const act=f=>async e=>{try{await f(e);await dashboard(p)}catch(err){message('Unable to save. Please try again.')}};
 document.getElementById('logout').onclick=async()=>{const {error}=await db.auth.signOut();if(error){message('Unable to sign out. Please try again.');return}if(teacher)for(const pack of window.learningPacks||[])pack.forgetTeacher(p.id);login()};
 if(teacher)document.getElementById('add').onsubmit=act(async e=>{e.preventDefault();const name=document.getElementById('module').value.trim();if(name)await query(db.from('modules').insert({name}))});
 if(teacher){const host=document.getElementById('weeklyTimeBody');try{if(typeof teacherWeeklyTime!=='function')throw Error('Weekly report script not loaded');teacherWeeklyTime(host,visibleStudents,scope.rows)}catch(err){host.replaceChildren(element('p','error','Weekly report could not load. Refresh this page to retry.'));console.error('Weekly learning time:',err)}}
 const planHost=document.getElementById('learningPlan');if(planError)planHost.append(element('p','error','Daily plan unavailable. Your assigned modules are still accessible.'));else if(teacher)teacherPlanner(planHost,visibleStudents,modules,units,assignments,routines);else studentPlan(planHost,p,modules,units,assignments,records,plan);
 const target=document.getElementById('modules'),stateKey='learning-center:open-modules:'+p.id,openIds=getOpenModules(stateKey);
 for(const m of modules){
  const list=units.filter(u=>u.module_id===m.id&&(teacher||assignedTo(p.id,u.id)));
  if(m.id===17)list.sort((a,b)=>String(a.path).localeCompare(String(b.path),undefined,{numeric:true}));
  if(!teacher&&!list.length)continue;
  const [theme,icon]=moduleThemes[m.id]||['default','📘'];
  const box=element('details','module-card');box.dataset.theme=theme;box.dataset.moduleId=String(m.id);
  box.open=openIds===null?(teacher&&target.children.length===0):openIds.includes(String(m.id));
  const summary=element('summary','module-heading');
  const symbol=element('span','module-icon',icon);symbol.setAttribute('aria-hidden','true');
  const heading=element('span','module-heading-text');heading.append(element('span','module-name',m.name));
  let finished=0,assignedCount=0;
  if(teacher){for(const u of list)for(const s of visibleStudents)if(assignedTo(s.id,u.id)){assignedCount++;if(completed(record(s.id,u.id)))finished++}}
  else finished=list.filter(u=>completed(record(p.id,u.id))).length;
  const countText=list.length+' '+(list.length===1?'unit':'units')+(teacher?' · '+assignedCount+' assigned · '+finished+' completed':' · '+finished+' completed');
  heading.append(element('span','module-count',countText));
  const chevron=element('span','module-chevron','›');chevron.setAttribute('aria-hidden','true');summary.append(symbol,heading,chevron);box.append(summary);
  const body=element('div','module-body');box.append(body);
  if(teacher){const b=element('button','secondary module-rename','Rename module');b.type='button';b.onclick=act(async()=>{const name=prompt('Module name',m.name)?.trim();if(name)await query(db.from('modules').update({name}).eq('id',m.id))});body.append(b)}
  for(const u of list){
   const row=element('div','lesson-row');
   const assignedStudents=teacher?visibleStudents.filter(s=>assignedTo(s.id,u.id)):[];
   const finishedUnit=teacher?assignedStudents.length>0&&assignedStudents.every(s=>completed(record(s.id,u.id))):completed(record(p.id,u.id));
   const title=element('strong','lesson-title'+(finishedUnit?' completed':''),u.title);
   if(finishedUnit){const mark=element('span','completed-mark','✓ ');mark.setAttribute('aria-hidden','true');title.prepend(mark)}
   const lessonHeading=element('div','lesson-title-row');lessonHeading.append(title);
   if(teacher&&typeof u.path==='string'&&/^lessons\/(?:[a-z0-9-]+\/[a-z0-9-]+\/unit[0-9]+|critical-thinking\/intermediate\/20[0-9]{2}-unit[0-9]+)\.html$/.test(u.path)){
    const preview=element('a','lesson-link teacher-preview-link','Preview lesson ↗');preview.href=u.path+'?preview=1';preview.target='_blank';preview.rel='noopener noreferrer';preview.setAttribute('aria-label','Preview '+u.title+' in a new tab (progress not saved)');lessonHeading.append(preview)
   }
   row.append(lessonHeading);
   if(teacher){
    for(const s of visibleStudents){
     const rec=record(s.id,u.id),studentDone=completed(rec);
     const line=element('div','student-control'),label=element('label','assignment-label'+(studentDone?' completed':''));
     const check=document.createElement('input');check.type='checkbox';check.checked=assignedTo(s.id,u.id);check.disabled=!s.active;check.setAttribute('aria-label','Assign '+u.title+' to '+s.name);
     label.append(check,document.createTextNode(' '+s.name));line.append(label);
     check.onchange=async()=>{const checked=check.checked;check.disabled=true;try{if(checked)await query(db.from('assignments').insert({student_id:s.id,unit_id:u.id}));else await query(db.from('assignments').delete().eq('student_id',s.id).eq('unit_id',u.id));await dashboard(p)}catch(err){check.checked=!checked;check.disabled=false;message('Unable to update assignment.')}};
     line.append(element('small','lesson-status'+(studentDone?' completed':''),stats(rec)));
     const reset=element('button','secondary reset-progress','↻ Reset progress');reset.type='button';reset.disabled=!hasProgress(rec);
     reset.setAttribute('aria-label','Reset progress for '+s.name+' on '+u.title);
     reset.onclick=async()=>{if(!confirm('Reset '+s.name+'’s progress for "'+u.title+'"? All steps, scores, stars and lesson time will be cleared. Recorded weekly time history and the assignment will remain unchanged.'))return;reset.disabled=true;try{const changed=await query(db.rpc('reset_lesson_progress',{p_student_id:s.id,p_unit_id:u.id}));if(changed!==true)throw Error('No progress to reset');await dashboard(p);message('Lesson progress reset.')}catch(err){reset.disabled=false;message('Unable to reset progress. Please refresh and try again.')}};
     line.append(reset);row.append(line);
    }
    if(!visibleStudents.length)row.append(element('small','lesson-status','No students yet.'));
   }else{
    const rec=record(p.id,u.id),line=element('div','student-lesson-actions');line.append(element('small','lesson-status'+(finishedUnit?' completed':''),stats(rec)));
    if(typeof u.path==='string'&&/^lessons\/(?:[a-z0-9-]+\/[a-z0-9-]+\/unit[0-9]+|critical-thinking\/intermediate\/20[0-9]{2}-unit[0-9]+)\.html$/.test(u.path)){const link=element('a','lesson-link',finishedUnit?'Review lesson':'Open lesson');link.href=u.path;line.append(link)}row.append(line);
   }
   body.append(row);
  }
  if(!list.length)body.append(element('p','empty-module','No lessons yet.'));
  target.append(box);box.addEventListener('toggle',()=>{if(box.isConnected)rememberOpenModules(stateKey,target)});
 }
 if(!target.children.length)target.textContent='No assigned lessons yet.';
 const showStudentOffline=studentOfflineVisible(p);
 if(window.learningPacks?.length&&(teacher||showStudentOffline)){
   const manager=element(teacher?'section':'details','panel');
   manager.id='offlineManager';
   manager.innerHTML=(teacher?'<h2>Offline downloads</h2>':'<summary>Offline downloads</summary>')+'<div class="offline-manager-body"><label for="offlineSelection">Choose a module</label><select id="offlineSelection" class="plan-select"></select></div>';
   if(!teacher)manager.open=false;
   if(teacher&&modules.some(m=>m.id===8)&&!units.some(u=>u.module_id===8))manager.append(element('small','plan-note','Health & Wellness has no lessons yet.'));
   if(teacher)document.getElementById('learningPlan').after(manager);else target.after(manager);
 }
 for(const pack of window.learningPacks||[])try{
   if(!teacher && !showStudentOffline)continue;
   if(!teacher && pack.enabled(p.id))await pack.fromDashboard(p.id,units,assignedTo,record);
   pack.panel(db,p.id,teacher?{units,students,visible:visibleStudents,at:Date.now(),
     describe:(sid,id)=>(assignedTo(sid,id)?'Assigned':'Not assigned')+' · '+stats(record(sid,id))}:null);
 }catch{message('Offline storage unavailable in this browser.')}
}
(async()=>{try{
 if(!db || !navigator.onLine)throw Error('Offline');
 const {session}=await query(db.auth.getSession());if(!session)return login();const p=await query(db.from('profiles').select('id,name,role').eq('id',session.user.id).single());await dashboard(p)}catch(err){
 if(hasOfflineModules())return location.replace('offline.html');
 if(!db||!navigator.onLine){shell('<p>Connect to the internet to sign in.</p><button onclick="location.reload()">Retry</button>');return}
 login();message('Unable to open the dashboard. Check your connection and sign in again.')}})();
