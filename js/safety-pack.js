function learningPack(kind,title,moduleId,entries) {
  const root=new URL('./',location.href);
  const prefix='learning-'+kind+':'+root.pathname;
  const paths=new Map(entries), ids=[...paths.keys()], path=id=>paths.get(id);
  const byPath=new Map(entries.map(([id,file])=>[file+'.html',id]));
  const conversation=kind==='conversation', directory='lessons/conversation/intermediate/';
  const player={
    conversation:[directory+'conversation.js',directory+'conversation.css'],
    piano:['js/piano-engine.js','css/piano.css'],
    chess:['js/chess-engine.js','css/chess.css','js/chess-rules.js']
  }[kind]||['js/lesson-engine.js','css/lesson.css','js/reading-layout.js'];
  const [engine,style,helper]=player;
  const extras={social:['lessons/social/communication/social.css'],vocational:['css/money.css','js/money-visuals.js']}[kind]||[];
  const assets=[...new Set(['offline.html','safety.webmanifest','safety.svg','css/portal.css','css/lesson.css',
    'js/settings.js','js/safety-pack.js','js/safety-player.js','js/audio.js',...player,...extras,
    ...ids.flatMap(id=>[path(id)+'.html',path(id)+(conversation?'.js':'-data.js')])])];
  const read = key => JSON.parse(localStorage.getItem(key) || 'null');
  const write = (key,value) => localStorage.setItem(key,JSON.stringify(value));
  function user() {
    const ref = new URL(PORTAL_SETTINGS.url).hostname.split('.')[0];
    return read('sb-'+ref+'-auth-token')?.user?.id;
  }
  const key = uid => prefix + ':' + uid;
  const enabled = uid => !!uid && user() === uid && !!read(key(uid));
  const lessons = uid => read(key(uid))?.lessons || [];
  const teacher = uid => enabled(uid) && read(key(uid)).role==='teacher';
  const summaries = uid => teacher(uid)?read(key(uid)).summaries||[]:[];
  function forgetTeacher(uid) {
    if(read(key(uid))?.role==='teacher')localStorage.removeItem(key(uid));
  }
  function saveTeacher(uid,source,selected) {
    if(user()!==uid)throw Error('Sign in again.');
    const catalog=ids.map(id=>source.units.find(u=>u.id===id));
    if(catalog.some(u=>!u))throw Error('Incomplete catalog. Reload the dashboard.');
    const summaries=source.students.filter(s=>s.active!==false && selected.includes(s.id)).map(s=>({
      id:s.id,name:s.name,lines:ids.map(id=>source.describe(s.id,id))
    }));
    write(key(uid),{role:'teacher',lessons:catalog.map(({id,title})=>({id,title})),summaries,synced:source.at});
  }
  const unitKey = (uid,id) => key(uid)+':'+id;
  const record = (uid,id) => read(unitKey(uid,id));
  const dirty = uid => ids.filter(id => record(uid,id)?.pending);
  const allowed = (uid,id) => enabled(uid) && ids.includes(id) && lessons(uid).some(x=>x.id===id);
  async function download(report) {
    if (!window.isSecureContext || !navigator.serviceWorker || !window.caches) throw Error('Use a supported browser over HTTPS.');
    await navigator.serviceWorker.register('safety-sw.js',{scope:'./'});
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((resolve,reject)=>{
      navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});
      setTimeout(()=>reject(Error('Reload the dashboard and try again.')),8000);
    });
    if(!navigator.serviceWorker.controller.scriptURL.endsWith('/safety-sw.js')) throw Error('Refresh this page before downloading.');
    const index = await caches.open(prefix);
    const name = prefix + '/pack-v3-' + Date.now()+'-'+crypto.randomUUID();
    const pack = await caches.open(name);
    try {
      for (let i=0;i<assets.length;i+=5) {
        await Promise.all(assets.slice(i,i+5).map(async file=>{
          const url = new URL(file,root);
          const response = await fetch(url,{cache:'reload'});
          if (!response.ok || response.redirected || (!file.endsWith('.html') && response.headers.get('content-type')?.includes('text/html')))
            throw Error('A file was unavailable. Please retry.');
          await pack.put(url,response);
        }));
        report(Math.min(assets.length,i+5),assets.length);
      }
      if ((await pack.keys()).length!==assets.length) throw Error('Incomplete download.');
      await index.put(root.href,new Response(name));
    } catch(e) { await caches.delete(name); throw e }
    for (const old of await caches.keys()) if(old.startsWith(prefix+'/pack-') && old!==name) await caches.delete(old);
    navigator.storage?.persist?.().catch(()=>{});
  }
  async function result(q) {
    const {data,error}=await q;
    if(error) throw error;
    return data;
  }
  async function snapshot(db,uid) {
    const assigned = await result(db.from('assignments').select('unit_id').eq('student_id',uid).in('unit_id',ids));
    const rows = await result(db.from('progress').select('unit_id,payload').eq('student_id',uid).in('unit_id',ids));
    const units = await result(db.from('units').select('id,title').in('id',ids).order('id'));
    if(user()!==uid) throw Error('Account changed.');
    return {lessons:units.filter(u=>assigned.some(a=>a.unit_id===u.id)), rows};
  }
  function stage(uid,id,payload,session,days,previous) {
    if(teacher(uid)||!allowed(uid,id)) throw Error('Access changed.');
    const r=record(uid,id);
    if(!r || r.reset !== (payload.resetVersion??0)) throw Error('Lesson reset. Reopen it.');
    if(previous!==undefined && stamp(r.payload)!==previous) throw Error('New progress is available. Reopen this lesson.');
    r.payload=payload;
    r.pending=true;
    if(Object.keys(days).length) r.times[session]=days;
    write(unitKey(uid,id),r);
  }
  const stamp = p => p ? (p.lastAccess || 'existing') : null;
  const clean = payload => ({payload,base:stamp(payload),reset:payload?.resetVersion??0,times:{}});
  async function push(db,uid,id,remote) {
    const k=unitKey(uid,id), r=read(k);
    if(!r?.pending) {write(k,clean(remote));return}
    if(r.reset!==(remote?.resetVersion??0)) {
      write(k,clean(remote));
      return 'Teacher reset '+id+'. Reopen it to start again.';
    }
    // If a previous response was lost, accept the write only when its timestamp matches.
    if(stamp(remote)!==r.base && stamp(remote)!==r.sending)
      return 'Another device changed '+id+'. Local work kept. Review before replacing it.';
    if(stamp(remote)!==stamp(r.payload)) {
      r.sending=stamp(r.payload);
      write(k,r);
      const table=db.from('progress');
      let q;
      if(!remote) q=table.insert({student_id:uid,unit_id:id,payload:r.payload});
      else {
        q=table.update({payload:r.payload}).eq('student_id',uid).eq('unit_id',id);
        q=remote.lastAccess ? q.eq('payload->>lastAccess',remote.lastAccess) : q.is('payload->>lastAccess',null);
      }
      await result(q.select('unit_id').single());
      const now=read(k);
      now.base=r.sending;
      delete now.sending;
      write(k,now);
    }
    for(const [session,days] of Object.entries(r.times)){
      await result(db.rpc('record_learning_time',{p_unit_id:id,p_session_id:session,p_days:days}));
      const now=read(k);
      if(JSON.stringify(now.times[session])===JSON.stringify(days)) delete now.times[session];
      write(k,now);
    }
    const now=read(k);
    now.pending=stamp(now.payload)!==now.base || Object.keys(now.times).length>0;
    write(k,now);
  }
  async function refresh(db,uid,install=false) {
    if(teacher(uid)||(!install && !enabled(uid))) return;
    const {session}=await result(db.auth.getSession());
    if(session?.user.id!==uid) throw Error('Sign in again to sync.');
    const latest=await snapshot(db,uid);
    if(teacher(uid)||(!install && !enabled(uid))) return;
    const k=key(uid), info=read(k)||{};
    info.lessons=latest.lessons;
    info.conflicts=[];
    write(k,info);
    const notes=[];
    for(const id of ids){
      if(!allowed(uid,id)){
        if(record(uid,id)?.pending) notes.push('Work saved locally for a lesson no longer assigned.');
        else localStorage.removeItem(unitKey(uid,id));
        continue;
      }
      try {
        const note=await push(db,uid,id,latest.rows.find(r=>r.unit_id===id)?.payload||null);
        if(note) {
          notes.push(note);
          if(note.startsWith('Another device'))info.conflicts.push(id);
        }
      } catch {notes.push('Could not sync '+id+'. Your work is still on this device.')}
    }
    if(enabled(uid)){
      if(!dirty(uid).length) info.synced=Date.now();
      info.note=notes[0]||'';
      write(k,info);
    }
  }
  const serial = fn => navigator.locks ? navigator.locks.request(prefix,fn) : fn();
  const sync = (db,uid) => serial(()=>refresh(db,uid));
  // Reuse the authenticated dashboard rows after the daily plan runs. Never replace queued edits.
  function fromDashboard(uid,units,assignedTo,recordFor){
    return serial(()=>{
      if(!enabled(uid)||teacher(uid)||dirty(uid).length)return;
      const info=read(key(uid));
      info.lessons=units.filter(u=>paths.has(u.id)&&assignedTo(uid,u.id))
        .map(({id,title})=>({id,title})).sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
      const assigned=new Set(info.lessons.map(u=>u.id));
      for(const id of ids){
        if(!assigned.has(id))localStorage.removeItem(unitKey(uid,id));
        else write(unitKey(uid,id),clean(recordFor(uid,id)?.payload||null));
      }
      info.synced=Date.now();
      write(key(uid),info);
    });
  }
  function summary(uid){
    const info=read(key(uid)), count=dirty(uid).length;
    return (count ? count+' waiting to sync. ' : '')+'Last synced '+(info?.synced?new Date(info.synced).toLocaleString():'—')+'. '+(info?.note||'');
  }
  function panel(db,uid,source) {
    const preview=!!source;
    const selected=source?.visible.filter(s=>s.active!==false).map(s=>s.id)||[];
    if(preview && teacher(uid))saveTeacher(uid,source,summaries(uid).map(s=>s.id));
    const home='offline.html?module='+kind;
    const host=document.createElement('section');
    host.className='panel';
    host.innerHTML='<h3>'+title+' · Offline learning</h3><p role="status"></p><div class="row"></div><small>Use a personal device. Stay signed in and test the Listen button offline before travel. Your device needs an offline voice. Reconnect within 31 days to sync learning time.</small>';
    let include;
    if(preview){
      host.querySelector('small').textContent='Teacher previews never save scores or time. Use a private device. Sign out to clear offline teacher access and saved student summaries.';
      const label=document.createElement('label');
      include=document.createElement('input');
      include.type='checkbox';
      include.disabled=!selected.length;
      label.append(include,' Include progress for the filtered students ('+selected.length+') on this device');
      host.querySelector('div').before(label);
    }
    const manager=document.getElementById('offlineManager');
    if(manager){
      const menu=document.getElementById('offlineSelection');
      host.dataset.pack=kind;
      host.className='offline-choice';
      const option=new Option(title,kind);
      menu.append(option);
      manager.append(host);
      const choose=()=>{host.hidden=menu.value!==kind};
      menu.addEventListener('change',choose);
      choose();
      host.option=option;
    }else document.getElementById('learningPlan').after(host);
    const status=host.querySelector('p'), actions=host.querySelector('div');
    function draw(){
      const ready=enabled(uid);
      if(host.option)host.option.textContent=title+' · '+ids.length+' lessons'+(ready?' · Downloaded':'');
      for(const link of document.querySelectorAll('a.lesson-link')){
        const href=link.dataset.safetyOriginal||link.getAttribute('href');
        const id=byPath.get(href?.split('?')[0]);
        if(!id)continue;
        link.dataset.safetyOriginal=href;
        link.href=ready&&allowed(uid,id)?home+'&unit='+id:href;
      }
      actions.replaceChildren();
      if(preview){
        status.textContent=ready?lessons(uid).length+' previews · '+summaries(uid).length+' student summaries · Updated '+new Date(read(key(uid)).synced).toLocaleString():'Download all '+ids.length+' lessons for offline preview and practice.';
      }else status.textContent=ready?'Downloaded · '+lessons(uid).length+' assigned. '+summary(uid):'Download all '+ids.length+' lessons. Only your assigned lessons will appear.';
      function button(label,fn){
        const b=document.createElement('button');
        b.textContent=label;
        b.onclick=async()=>{
          for(const item of actions.children)item.disabled=true;
          try {await fn();draw()} catch(e){draw();status.textContent+=' '+(e.message||'Try again online.')}
        };
        actions.append(b);
      }
      if(ready) button(preview?'Open offline previews':'Open offline lessons',()=>location.assign(home));
      button(ready?'Update download':'Download module',()=>serial(async()=>{
        status.textContent='Preparing download…';
        await download((n,total)=>status.textContent='Downloading '+title+' · '+Math.round(100*n/total)+'%');
        if(preview)saveTeacher(uid,source,include.checked?selected:[]);
        else await refresh(db,uid,true);
      }));
      if(ready) {
        if(preview){
          if(selected.length)button('Save filtered progress',()=>{
            if(confirm('Replace saved summaries with progress for '+selected.length+' filtered students on this device?'))saveTeacher(uid,source,selected);
          });
          if(summaries(uid).length)button('Clear saved summaries',()=>{include.checked=false;saveTeacher(uid,source,[])});
          button('Refresh from server',()=>location.reload());
        }else button('Sync now',async()=>{await sync(db,uid);location.reload()});
        for(const id of read(key(uid)).conflicts||[])button('Review '+id,()=>serial(async()=>{
          const r=record(uid,id);
          if(!r?.pending || !enabled(uid))return;
          const latest=await snapshot(db,uid);
          const online=latest.rows.find(row=>row.unit_id===id)?.payload;
          if(!online || !confirm('Another device changed '+id+'. Online has '+(online.done?.length||0)+' completed steps. This device has '+(r.payload.done?.length||0)+'. Discard unsynced work and time for this lesson and use the online copy? Cancel keeps both copies.'))return;
          write(unitKey(uid,id),clean(online));
          await refresh(db,uid);
        }));
        button('Remove download',()=>serial(async()=>{
          if(dirty(uid).length) throw Error('Sync your work before removing this download.');
          if(!confirm('Remove '+title+' from this device? Your online progress will stay saved.')) return;
          localStorage.removeItem(key(uid));
          for(const id of ids)localStorage.removeItem(unitKey(uid,id));
          if(!Object.keys(localStorage).some(k=>k.startsWith(prefix+':'))) {
            for(const name of await caches.keys()) if(name===prefix||name.startsWith(prefix+'/pack-'))await caches.delete(name);
          }
        }));
      }
    }
    draw();
    if(!preview)window.addEventListener('online',()=>{if(host.isConnected&&enabled(uid))sync(db,uid).then(draw).catch(()=>{})});
  }
  return {enabled,fromDashboard,moduleId,engine,style,helper,lookup:file=>byPath.get(file),synced:uid=>read(key(uid))?.synced,kind,title,teacher,forgetTeacher,summaries,allowed,user,lessons,record,stage,sync,summary,panel,path,dirty};
}
function series(dir,source,n){
  const num=i=>String(i+1).padStart(2,'0');
  const ids=Array.isArray(source)?source:Array.from({length:n},(_,i)=>source+num(i));
  return ids.map((id,i)=>[id,dir+'/unit'+num(i)]);
}
window.learningPacks=[
  learningPack('safety',"Safety",1,series('lessons/reading/safety','safety-',30)),
  learningPack('vocational',"Functional Math-Vocational Skills",2,[["math-money-01","lessons/math/money/unit01"],["math-voc-01","lessons/math/vocational/unit01"],["math-voc-02","lessons/math/vocational/unit02"],["math-voc-03","lessons/math/vocational/unit03"],["math-voc-04","lessons/math/vocational/unit04"],["math-voc-05","lessons/math/vocational/unit05"],["math-voc-06","lessons/math/vocational/unit06"],["math-voc-07","lessons/math/vocational/unit07"],["math-voc-08","lessons/math/vocational/unit08"],["math-voc-09","lessons/math/vocational/unit09"],["math-voc-10","lessons/math/vocational/unit10"],["math-voc-11","lessons/math/vocational/unit11"],["math-voc-12","lessons/math/vocational/unit12"],["math-voc-13","lessons/math/vocational/unit13"],["math-voc-14","lessons/math/vocational/unit14"],["math-voc-15","lessons/math/vocational/unit15"],["math-voc-16","lessons/math/vocational/unit16"],["math-voc-17","lessons/math/vocational/unit17"],["math-voc-18","lessons/math/vocational/unit18"],["math-voc-19","lessons/math/vocational/unit19"],["math-voc-20","lessons/math/vocational/unit20"],["math-voc-21","lessons/math/vocational/unit21"],["math-voc-22","lessons/math/vocational/unit22"],["math-voc-23","lessons/math/vocational/unit23"],["math-voc-24","lessons/math/vocational/unit24"],["math-voc-25","lessons/math/vocational/unit25"],["math-voc-26","lessons/math/vocational/unit26"],["math-voc-27","lessons/math/vocational/unit27"],["math-voc-28","lessons/math/vocational/unit28"],["math-voc-29","lessons/math/vocational/unit29"],["math-voc-30","lessons/math/vocational/unit30"],["math-voc-31","lessons/math/vocational/unit31"],["math-voc-32","lessons/math/vocational/unit32"],["math-voc-33","lessons/math/vocational/unit33"],["math-voc-34","lessons/math/vocational/unit34"],["math-voc-35","lessons/math/vocational/unit35"],["math-voc-36","lessons/math/vocational/unit36"],["math-voc-37","lessons/math/vocational/unit37"],["math-voc-38","lessons/math/vocational/unit38"],["math-voc-39","lessons/math/vocational/unit39"],["math-voc-40","lessons/math/vocational/unit40"]]),
  learningPack('daily',"Daily Living-Functional Skills",3,series('lessons/reading/daily-living','daily-',70)),
  learningPack('cooking',"Cooking & Eating-Functional Reading",4,series('lessons/reading/cooking','cooking-',10)),
  learningPack('social',"Social Skills",5,series('lessons/social/communication','social-',45)),
  learningPack('piano',"Piano",6,series('lessons/piano/music','piano-',26)),
  learningPack('chess',"Chess",7,series('lessons/chess/checkmate','chess-mate-',30)),
  learningPack('technology',"Technology Functional Reading",9,series('lessons/reading/technology','technology-',75)),
  learningPack('community',"Community-Functional Reading",10,series('lessons/reading/community','community-',20)),
  learningPack('cards','Card Games',21,series('lessons/games/cards','cards-',15)),
  learningPack('time',"Time-Functional Math",16,series('lessons/math/time','math-time-',40)),
  learningPack('conversation',"Conversation Skills",20,series('lessons/conversation/intermediate',["conversation-01","conversation-02","conversation-03","conversation-04","conversation-05","conversation-06","conversation-07","conversation-08","conversation-09","conversation-10","conversation-11","conversation-12","conversation-13","conversation-14","conversation-15","conversation-16","conversation-17","conversation-18","conversation-19","conversation-20","conversation-21","conversation-22","conversation-23","conversation-24","conversation-25","conversation-26","conversation-27","conversation-28","conversation-29","conversation-30","conversation-31","conversation-32","conversation-33","conversation-34","conversation-35","conversation-36","conversation-37","conversation-38","conversation-39","conversation-40","conversation-41","conversation-42","conversation-43","conversation-44","conversation-45","conversation-46","conversation-47","conversation-48","conversation-49","conversation-50","conversation-51","conversation-52","conversation-53","conversation-54","conversation-55","conversation-56","conversation-57","conversation-58","conversation-59","conversation-60","conversation-61","conversation-62","conversation-63","conversation-64","conversation-65","conversation-66","conversation-67","conversation-68","conversation-69","conversation-70","conversation-71","conversation-72","conversation-73","conversation-74","conversation-75","conversation-76","conversation-77","conversation-78","conversation-79","conversation-80","conversation-81","conversation-82","conversation-83","conversation-84","conversation-85","conversation-86","conversation-87","conversation-88","conversation-89","conversation-90","conversation-91","conversation-92","conversation-93","conversation-94","conversation-95","conversation-96","conversation-97","conversation-98","conversation-99","conversation-100","conversation-101","conversation-102","conversation-103","conversation-104","conversation-105","conversation-106","conversation-107","conversation-108","conversation-109","conversation-110","conversation-111","conversation-112","conversation-113","conversation-114","conversation-115","conversation-116","conversation-117","conversation-118","conversation-119","conversation-120"]))
];
window.SafetyPack=window.learningPacks.find(p=>p.kind==='safety');
window.ConversationPack=window.learningPacks.find(p=>p.kind==='conversation');
