// Only public, explicitly downloaded course assets. Never intercept auth or API calls.
const root = new URL(self.registration.scope);
const prefix = 'learning-safety:' + root.pathname;
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function packed(path) {
  const pointer = await (await caches.open(prefix)).match(root.href);
  if (!pointer) return;
  return (await caches.open(await pointer.text())).match(new URL(path, root));
}
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
  const path = url.pathname.slice(root.pathname.length);
  if (path === 'offline.html' || url.search === '?safetyPack=1') {
    event.respondWith(packed(path).then(hit => hit || fetch(req)));
  } else if (req.mode === 'navigate' && (path === '' || path === 'index.html' || /^lessons\/reading\/safety\/unit\d\d\.html$/.test(path))) {
    event.respondWith(fetch(req).catch(async () => {
      if (!await packed('offline.html')) return Response.error();
      const target = new URL('offline.html',root);
      if (path && path !== 'index.html' && !url.searchParams.has('preview'))
        target.searchParams.set('unit','safety-' + path.slice(-7,-5));
      return Response.redirect(target.href);
    }));
  }
});
