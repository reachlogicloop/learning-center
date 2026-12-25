(async function () {
  const pack=window.SafetyPack, id=new URLSearchParams(location.search).get('unit');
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
    if(!pack.enabled(uid)) throw Error('Sign in online and download Safety on this device first.');
    if(!navigator.serviceWorker?.controller) throw Error('Reopen Safety from your dashboard to finish setup.');
    let db, running, timer, active=false;
    const valid=()=>pack.enabled(uid)&&(!id||pack.allowed(uid,id));
    const guard=()=>{if(!valid())location.replace('offline.html')};
    window.addEventListener('storage',guard);
    window.addEventListener('pageshow',guard);
    function display(){
      if(id || !valid())return;
      main.innerHTML='<a href="index.html">← Learning Center</a><h1>Safety</h1><section class="panel"><strong>Downloaded lessons</strong><p id="sync" role="status"></p><button id="retry">Sync now</button></section><h2>My assigned lessons</h2>';
      document.querySelector('#sync').textContent=(navigator.onLine?'':'Offline · ')+pack.summary(uid);
      document.querySelector('#retry').onclick=sync;
      if(!pack.lessons(uid).length)main.append('No assigned Safety lessons. Reconnect to check for assignments.');
      for(const item of pack.lessons(uid)){
        const r=pack.record(uid,item.id), p=r?.payload;
        const article=document.createElement('article'), title=document.createElement('h3'), info=document.createElement('p'), link=document.createElement('a');
        title.textContent=item.title;
        const score=p?.attempts?.filter(a=>a.stage===5).at(-1);
        info.textContent=(p?.done?.length===7?'✓ Completed':p?.seconds||p?.done?.length?'In progress':'Not started')+
          (score?' · '+score.score+'/'+score.total:'')+(r?.pending?' · Saved on device':'');
        link.href='offline.html?unit='+item.id;
        link.className='lesson-link';
        link.textContent=p?.done?.length===7?'Review lesson':'Open lesson';
        article.append(title,info,link);
        main.append(article);
      }
    }
    function sync(){
      if(running)return running;
      const status=document.querySelector(id?'#saveStatus':'#sync');
      if(!navigator.onLine){display();return}
      running=(async()=>{
        if(!db){
          if(!window.supabase)await script('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
          db=window.supabase.createClient(PORTAL_SETTINGS.url,PORTAL_SETTINGS.key);
        }
        await pack.sync(db,uid);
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
    if(!response.ok)throw Error('Update the Safety download online.');
    const template=new DOMParser().parseFromString(await response.text(),'text/html');
    const style=document.querySelector('#portalStyle');
    style.href='css/lesson.css?safetyPack=1';
    document.title=template.title;
    main.innerHTML=template.querySelector('main').innerHTML;
    const back=main.querySelector('a');
    back.href='offline.html';
    back.textContent='← Downloaded lessons';
    await script(unit+'-data.js?safetyPack=1');
    if(config.unit!==id)throw Error('Please update the download.');
    for(const file of ['audio','reading-layout'])await script('js/'+file+'.js?safetyPack=1');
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
    window.preferLocalSafetyVoice=true;
    window.speechSynthesis?.getVoices();
    active=true;
    await script('js/lesson-engine.js?safetyPack=1');
    document.getElementById('saveStatus').textContent='Downloaded lesson';
    if(navigator.onLine)sync();
  } catch(e) {
    main.replaceChildren();
    const msg=document.createElement('p'), link=document.createElement('a');
    msg.textContent=e.message;
    link.href=id?'offline.html':'index.html';
    link.textContent=id?'Back to Safety':'Back to Learning Center';
    main.append(msg,link);
  }
})();
