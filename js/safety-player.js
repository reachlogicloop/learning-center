(async function () {
  const params=new URLSearchParams(location.search);
  const packs=window.learningPacks||[window.SafetyPack];
  const file=params.get('lesson');
  const id=params.get('unit')||packs.find(p=>p.lookup(file))?.lookup(file);
  const pack=(id?packs.find(p=>p.path(id)):packs.find(p=>p.kind===params.get('module')))||
    packs.find(p=>p.enabled(p.user()))||packs[0];
  const conversation=pack.kind==='conversation', home='offline.html?module='+pack.kind;

  const main=document.querySelector('main');
  const script=src=>new Promise((resolve,reject)=>{
    const node=document.createElement('script');
    node.src=src;
    node.onload=resolve;
    node.onerror=()=>reject(Error('Unable to load this file. Update your download online.'));
    document.body.append(node);
  });
  try {
    const uid=pack.user();
    const preview=pack.teacher(uid);
    if(!pack.enabled(uid))throw Error('Sign in online and download '+pack.title+' on this device first.');
    document.title=pack.title+' · Learning Center';
    if(!navigator.serviceWorker?.controller) throw Error('Reopen this module from your dashboard to finish setup.');
    let db, running, timer, active=false;
    const valid=()=>pack.enabled(uid)&&preview===pack.teacher(uid)&&(!id||pack.allowed(uid,id));
    const guard=()=>{
      if(!valid()){main.replaceChildren();location.replace('offline.html')}
      else if(preview&&!id)display();
    };
    window.addEventListener('storage',guard);
    window.addEventListener('pageshow',guard);
    function display(){
      if(id || !valid())return;
      main.innerHTML='<a href="index.html">← Learning Center</a><h1>'+pack.title+'</h1>';
      const available=packs.filter(p=>p.enabled(uid));
      if(available.length>1){
        const menu=document.createElement('select');
        menu.className='plan-select';
        menu.setAttribute('aria-label','Switch downloaded module');
        for(const other of available)menu.append(new Option(other.title,other.kind));
        menu.value=pack.kind;
        menu.onchange=()=>location.assign('offline.html?module='+menu.value);
        main.append(menu);
      }
      const section=document.createElement('section');
      section.className='panel';
      main.append(section);
      const summaries=pack.summaries(uid);
      let select;
      if(preview){
        section.innerHTML='<strong>Teacher preview · '+pack.lessons(uid).length+' lessons</strong><p>Practice does not change student progress. Assignments and resets require an online dashboard.</p>';
        if(summaries.length){
          const label=document.createElement('label');
          label.textContent='Read-only progress · '+new Date(pack.synced(uid)).toLocaleString();
          select=document.createElement('select');
          select.className='plan-select';
          select.append(new Option('Choose a student',''));
          summaries.forEach((s,i)=>select.append(new Option(s.name,String(i))));
          label.append(select);section.append(label);
          select.onchange=()=>main.querySelectorAll('article p').forEach((line,i)=>{
            line.textContent=select.value===''?'':summaries[Number(select.value)].lines[i];
          });
        }
      }else{
        section.innerHTML='<strong>Downloaded lessons</strong><p id="sync" role="status"></p><button id="retry">Sync now</button>';
        document.querySelector('#sync').textContent=(navigator.onLine?'':'Offline · ')+pack.summary(uid);
        document.querySelector('#retry').onclick=sync;
        if(!pack.lessons(uid).length)main.append('No assigned lessons. Reconnect to check for assignments.');
      }
      if(preview){
        const filter=document.createElement('input');
        filter.type='search';
        filter.placeholder='Find a lesson by number or title';
        filter.setAttribute('aria-label',filter.placeholder);
        filter.oninput=()=>{
          const term=filter.value.trim().toLowerCase();
          main.querySelectorAll('article').forEach((article,i)=>{
            article.hidden=!article.querySelector('h3').textContent.toLowerCase().includes(term)&&String(i+1)!==term;
          });
        };
        section.append(filter);
      }
      for(const item of pack.lessons(uid)){
        const r=preview?null:pack.record(uid,item.id), p=r?.payload;
        const article=document.createElement('article'), title=document.createElement('h3'), info=document.createElement('p'), link=document.createElement('a');
        title.textContent=conversation?'Lesson '+item.id.split('-')[1]+' · '+item.title:item.title;
        const score=p?.attempts?.filter(a=>a.stage===5).at(-1);
        if(!preview)info.textContent=(p?.done?.length===7?'✓ Completed':p?.seconds||p?.done?.length?'In progress':'Not started')+
          (score?' · '+score.score+'/'+score.total:'')+(r?.pending?' · Saved on device':'');
        link.href='offline.html?unit='+item.id;
        link.className='lesson-link';
        link.textContent=preview?'Preview lesson':p?.done?.length===7?'Review lesson':'Open lesson';
        article.append(title,info,link);
        main.append(article);
      }
    }
    function sync(){
      if(preview)return;
      if(running)return running;
      const status=document.querySelector(id?'#saveStatus':'#sync');
      if(!navigator.onLine){display();return}
      running=(async()=>{
        if(!db){
          if(!window.supabase)await script('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
          db=window.supabase.createClient(PORTAL_SETTINGS.url,PORTAL_SETTINGS.key);
        }
        await pack.sync(db,uid);
        for(const other of packs)if(other!==pack && other.enabled(uid) && !other.teacher(uid) && other.dirty(uid).length)
          other.sync(db,uid).catch(()=>{});
        if(!valid()){location.replace('offline.html');return}
        if(id && active){
          const r=pack.record(uid,id);
          if(r.reset!==(window.data.resetVersion??0) || (!r.pending && (r.payload?.lastAccess||null)!==(window.data.lastAccess||null))){active=false;location.reload();return}
          status.textContent=r.pending?'Saved on device. '+pack.summary(uid):'Progress synced';
        }else display();
      })().catch(()=>{if(status)status.textContent='Saved on device. Reconnect or sign in again to sync.'}).finally(()=>running=null);
      return running;
    }
    window.addEventListener('online',sync);
    window.addEventListener('offline',display);
    if(!id){display();sync();return}
    if(!valid())throw Error('This lesson is not in your assigned download.');
    const unit=pack.path(id);
    const response=await fetch(unit+'.html?safetyPack=1');
    if(!response.ok)throw Error('Update this download online.');
    const template=new DOMParser().parseFromString(await response.text(),'text/html');
    const style=document.querySelector('#portalStyle');
    style.href=(conversation?pack.style:'css/lesson.css')+'?safetyPack=1';
    const money=id==='math-money-01';
    const extra=money?'css/money.css':pack.kind==='social'?'lessons/social/communication/social.css':pack.style;
    if(!conversation&&extra!=='css/lesson.css'){
      const css=document.createElement('link');
      css.rel='stylesheet';css.href=extra+'?safetyPack=1';document.head.append(css);
    }
    document.title=template.title;
    main.innerHTML=template.querySelector('main').innerHTML;
    const back=main.querySelector('a');
    back.href=home;
    back.textContent='← Downloaded lessons';
    await script(unit+(conversation?'.js':'-data.js')+'?safetyPack=1');
    if(config.unit!==id)throw Error('Please update the download.');
    await script('js/audio.js?safetyPack=1');
    if(money)await script('js/money-visuals.js?safetyPack=1');
    if(pack.helper)await script(pack.helper+'?safetyPack=1');
    const engine=pack.engine+'?safetyPack=1';
    window.preferLocalSafetyVoice=true;
    window.speechSynthesis?.getVoices();
    if(preview){
      const notice=document.createElement('div');
      notice.className='teacher-preview-notice';
      notice.textContent='Teacher preview · Practice only. Nothing is saved. ';
      const restart=document.createElement('button');
      restart.textContent='Restart preview';
      restart.onclick=()=>{stopReading();location.reload()};
      notice.append(restart);main.prepend(notice);
      window.data={done:[],attempts:[],seconds:0};
      window.lessonContext={preview:true,initial:window.data};
      window.recordLearningSecond=()=>{};
      window.save=()=>{update();return true};
      await script(engine);
      return;
    }
    const session=crypto.randomUUID(), days={};
    const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
    window.data=pack.record(uid,id)?.payload||{done:[],attempts:[],seconds:0};
    let last=JSON.stringify(data);
    let previous=data.lastAccess || (pack.record(uid,id)?.payload?'existing':null);
    window.recordLearningSecond=()=>{
      const day=date.format(new Date());
      days[day]=(days[day]||0)+1;
      data.seconds=(data.seconds||0)+1;
    };
    window.save=()=>{
      if(!active)return false;
      if(JSON.stringify(data)===last)return true;
      const status=document.getElementById('saveStatus');
      try{
        data.lastAccess=new Date().toISOString();
        pack.stage(uid,id,data,session,days,previous);
        previous=data.lastAccess;
        last=JSON.stringify(data);
        status.textContent='Saved on device';
        if(!timer && navigator.onLine)timer=setTimeout(()=>{timer=null;sync()},1500);
        update();
        return true;
      }catch(e){status.textContent='Could not save. Keep this page open. '+e.message;return false}
    };
    back.onclick=e=>{if(!save())e.preventDefault()};
    active=true;
    await script(engine);
    document.getElementById('saveStatus').textContent='Downloaded lesson';
    if(navigator.onLine)sync();
  } catch(e) {
    main.replaceChildren();
    const msg=document.createElement('p'), link=document.createElement('a');
    msg.textContent=e.message;
    link.href=id?home:'index.html';
    link.textContent=id?'Back to '+pack.title:'Back to Learning Center';
    main.append(msg,link);
  }
})();
