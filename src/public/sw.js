// 인터넷이 되면 늘 새것을 받고, 끊겼을 때만 넣어 둔 것을 쓴다
const BOX = 'rooftop-hoops';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (Array.isArray(e.data)) e.waitUntil(caches.open(BOX).then(async c => { const keep = new Set(e.data); for (const r of await c.keys()) if (r.url.includes('/assets/') && !keep.has(r.url)) await c.delete(r); await Promise.all(e.data.map(u => c.add(u).catch(() => {}))); })); });
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(BOX).then(c => c.put(e.request, k)).catch(() => {}); } return r; }).catch(async x => { const m = await caches.match(e.request, { ignoreSearch: true, ignoreVary: true }); if (m) return m; throw x; })); });
