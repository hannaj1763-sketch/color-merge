// 📶 JJ 컬러머지 오프라인 도우미 (서비스 워커) — 와이파이·5G가 없어도 열리게
//  · JJ 갤러리 앱이 처음 열릴 때 이 파일을 함께 등록해서, 한 번도 안 열어 본 게임도 미리 저장돼요
//  · 화면·데이터: 인터넷 먼저(3.5초) → 안 되거나 느리면 저장해 둔 것
//  · 그림·글씨체·라이브러리(CDN): 저장해 둔 것 먼저
//  · 저장 상자 이름은 agjj-ext-… (갤러리 저장 상자와 함께 찾아 써요)
const V = 'agjj-ext-color-merge-v1';
const CORE = ["./", "index.html"];
const LIBS = [];
const LIB_HOSTS = /(^|\.)(cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.tailwindcss\.com)$/;
const DATA_HOSTS = /(^|\.)(raw\.githubusercontent\.com|data\.jsdelivr\.com|api\.github\.com)$/;
const timeout = ms => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
const keyOf = u => { const x = new URL(u); x.search = ''; x.hash = ''; return x.href; };

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all(CORE.map(u => { const abs = new URL(u, self.registration.scope).href; return fetch(abs, { cache: 'reload' }).then(r => r.ok && c.put(keyOf(abs), r)).catch(() => {}); }));
    await Promise.all(LIBS.map(u => caches.match(u).then(h => h || fetch(u, { mode: u.includes('fonts.googleapis') ? 'cors' : 'no-cors' }).then(r => (r.ok || r.type === 'opaque') && c.put(u, r))).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k.startsWith('agjj-ext-color-merge-') && k !== V).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
async function netFirst(req, ms) {
  const k = keyOf(req.url);
  try {
    const res = await Promise.race([fetch(req), timeout(ms)]);
    if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(k, cp)); return res; }
    return (await caches.match(k)) || res;
  } catch (err) {
    const hit = await caches.match(k);
    if (hit) return hit;
    if (req.mode === 'navigate') { const idx = await caches.match(keyOf(new URL('index.html', self.registration.scope).href)) || await caches.match(keyOf(self.registration.scope)); if (idx) return idx; }
    return new Response('', { status: 504, statusText: 'offline' });
  }
}
async function cacheFirst(req) {
  const hit = await caches.match(req.url) || await caches.match(keyOf(req.url));
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(V).then(c => c.put(req.url, cp)); } return res; }).catch(() => hit);
  return hit || net;
}
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (LIB_HOSTS.test(u.hostname)) { e.respondWith(cacheFirst(r)); return; }
  const isImg = /\.(webp|jpe?g|png|gif|svg|woff2?|ttf|otf|mp3|wav|ogg)$/i.test(u.pathname);
  if (isImg && (u.origin === location.origin || DATA_HOSTS.test(u.hostname))) { e.respondWith(cacheFirst(r)); return; }
  if (DATA_HOSTS.test(u.hostname) || u.origin === location.origin) { e.respondWith(netFirst(r, DATA_HOSTS.test(u.hostname) ? 4000 : 3500)); return; }
});
