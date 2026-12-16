// Service worker لموقع بوصلة.
// 1) يحفظ صفحة الدخول والأيقونات (تعمل بدون إنترنت).
// 2) كل ما تحت c/ هو المحتوى المحمي: يُجلب من مخزن Supabase الخاص برمز دخول المستخدم،
//    فلا يصل أحد إلى الدروس أو الصور بدون تسجيل الدخول.
const CACHE = 'bousla-v22';
const FILES = ['./', './index.html', './auth.js', './agent.js', './vendor/supabase.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/logo.svg'];
const STORE = 'https://vnebomzdqmynxoetlait.supabase.co/storage/v1/object/authenticated/site/';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZuZWJvbXpkcW15bnhvZXRsYWl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NjM5MjksImV4cCI6MjExMjQzOTkyOX0.-bucMIvhhznFEKZAHQ3_oSQXy99muElOkP5pvC3LZJg';
const ROOT = new URL('./', self.location).href;
const PROT = ROOT + 'c/';
const TYPES = { html:'text/html; charset=utf-8', css:'text/css; charset=utf-8', js:'text/javascript; charset=utf-8', json:'application/json', svg:'image/svg+xml', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', gif:'image/gif', webp:'image/webp', pdf:'application/pdf', txt:'text/plain; charset=utf-8', mp4:'video/mp4', woff2:'font/woff2' };

// رمز الدخول: في الذاكرة + نسخة في Cache (لأن المتصفح قد يوقف الـ worker ويعيد تشغيله)
let tok;
const tokStore = () => caches.open('bousla-auth');
const getTok = async () => { if (tok !== undefined) return tok; const r = await (await tokStore()).match('/__tok'); tok = r ? await r.text() : null; return tok; };
const setTok = async t => { tok = t || null; const c = await tokStore(); if (tok) await c.put('/__tok', new Response(tok)); else await c.delete('/__tok'); };
const expired = t => { try { const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.exp * 1000 < Date.now() + 5000; } catch { return true; } };

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'bousla-auth').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'tok') e.waitUntil(setTok(e.data.tok).then(() => e.ports[0] && e.ports[0].postMessage('ok')));
});

const toLogin = (req, rel) => Response.redirect(ROOT + 'index.html?next=' + encodeURIComponent('c/' + rel), 302);
async function protectedFetch(req) {
  const u = new URL(req.url);
  let rel = decodeURIComponent(u.pathname.slice(new URL(PROT).pathname.length));
  if (rel === '' || rel.endsWith('/')) rel += 'app.html';
  if (rel.includes('..')) return new Response('bad', { status: 400 });
  const nav = req.mode === 'navigate';
  const t = await getTok();
  if (!t || expired(t)) return nav ? toLogin(req, rel + u.search) : new Response('login', { status: 401 });
  let r;
  try { r = await fetch(STORE + rel.split('/').map(encodeURIComponent).join('/'), { headers: { Authorization: 'Bearer ' + t, apikey: ANON }, cache: 'no-store' }); }
  catch { return new Response('offline', { status: 503 }); }
  if (!r.ok) {
    if (nav && (r.status === 400 || r.status === 401 || r.status === 403)) return toLogin(req, rel);
    return new Response('not found', { status: r.status === 400 ? 404 : r.status });
  }
  const ext = (rel.match(/\.([a-z0-9]+)$/i) || [])[1];
  return new Response(r.body, { status: 200, headers: { 'Content-Type': TYPES[(ext || '').toLowerCase()] || r.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.url.startsWith(PROT)) { e.respondWith(protectedFetch(req)); return; }
  if (!req.url.startsWith(ROOT)) return; // Supabase والخطوط: مباشرة من الشبكة
  // الملفات العامة: الشبكة أولاً، والنسخة المحفوظة عند انقطاع الإنترنت.
  // no-cache = يسأل الخادم دائمًا هل تغيّر الملف (وليس نسخة المتصفح القديمة لـ10 دقائق)
  const net = req.mode === 'navigate' ? req : new Request(req, { cache: 'no-cache' });
  e.respondWith(fetch(net).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
});
