// Downloaded public files only. Student data and auth never enter the worker cache.
const root=new URL(self.registration.scope);
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function packed(path){
  for(const kind of ['conversation','safety']){
    const name='learning-'+kind+':'+root.pathname;
    if(!(await caches.keys()).includes(name))continue;
    const pointer=await (await caches.open(name)).match(root.href);
    if(!pointer)continue;
    const hit=await (await caches.open(await pointer.text())).match(new URL(path,root));
    if(hit)return hit;
  }
}
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
  const path=url.pathname.slice(root.pathname.length);
  const unit=path.match(/^lessons\/(reading\/safety|conversation\/intermediate)\/unit(\d{2,3})\.html$/);
  if((path==='offline.html' && req.mode==='navigate')||url.search==='?safetyPack=1'){
    event.respondWith(packed(path).then(hit=>hit||fetch(req)));
  }else if(req.mode==='navigate'&&(!path||path==='index.html'||unit)){
    event.respondWith(fetch(req).catch(async()=>{
      if(!await packed('offline.html'))return Response.error();
      const target=new URL('offline.html',root);
      if(unit)target.searchParams.set('unit',(unit[1]==='reading/safety'?'safety-':'conversation-')+unit[2]);
      return Response.redirect(target.href);
    }));
  }
});
