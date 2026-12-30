// Downloaded public files only. Student data and auth never enter the worker cache.
const root=new URL(self.registration.scope);
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function packed(path){
  const suffix=':'+root.pathname;
  const names=(await caches.keys()).filter(n=>n.startsWith('learning-')&&n.endsWith(suffix));
  const active=await Promise.all(names.map(async name=>{
    const pointer=await (await caches.open(name)).match(root.href);
    if(!pointer)return;
    const key=await pointer.text();
    if(!key.startsWith(name+'/pack-'))return;
    return {key,stamp:Number(key.match(/pack-v3-(\d+)-/)?.[1]||0)};
  }));
  // Prefer the latest shared player when older Safety downloads are still installed.
  for(const entry of active.filter(Boolean).sort((a,b)=>b.stamp-a.stamp)){
    const hit=await (await caches.open(entry.key)).match(new URL(path,root));
    if(hit)return hit;
  }
}
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
  const path=url.pathname.slice(root.pathname.length);
  const unit=path.match(/^lessons\/(reading\/(?:safety|daily-living|cooking|technology|community)|conversation\/intermediate|social\/communication|math\/(?:time|vocational|money)|games\/cards|chess\/checkmate|piano\/music)\/unit(\d{2,3})\.html$/);
  if((path==='offline.html' && req.mode==='navigate')||url.search==='?safetyPack=1'){
    event.respondWith(packed(path).then(hit=>hit||fetch(req)));
  }else if(req.mode==='navigate'&&(!path||path==='index.html'||unit)){
    event.respondWith(fetch(req).catch(async()=>{
      if(!await packed('offline.html'))return Response.error();
      const target=new URL('offline.html',root);
      if(unit){
        if(unit[1]==='reading/safety'||unit[1]==='conversation/intermediate')target.searchParams.set('unit',(unit[1]==='reading/safety'?'safety-':'conversation-')+unit[2]);
        else target.searchParams.set('lesson',path);
      }
      return Response.redirect(target.href);
    }));
  }
});
