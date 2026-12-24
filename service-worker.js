/* ==================================================================
   PeerUp — Service Worker
   يخزّن الملفات الثابتة فقط (HTML/CSS/JS/خطوط/أيقونات). أي طلب لـ Firebase
   أو أي نطاق خارجي يذهب للشبكة مباشرة ولا يُخزَّن هنا أبدًا.

   كيف يصل التحديث (مهم):
   - كل نسخة من المنصة تُخزَّن كاملة دفعة واحدة باسم CACHE_VERSION، والصفحة
     تُفتح فورًا من النسخة المخزّنة (أسرع على الشبكات الضعيفة)، ولا تختلط
     ملفات قديمة بجديدة أبدًا.
   - عند رفع تحديث: غيّري CACHE_VERSION. تُنزَّل النسخة الجديدة كاملة في
     الخلفية، ثم يظهر للطالبة شريط «يتوفر تحديث» وتختار متى تحدّث، فلا يضيع
     ما تكتبه بإعادة تحميل مفاجئة.
   ================================================================== */
const CACHE_VERSION = 'peerup-cache-v40';

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './auth.js',
  './content.js',
  './mindmap.js',
  './learn.js',
  './vendor/gsap.min.js',
  './learn-content.js',
  './learn-content5.js',
  './learn-final-data.js',
  './images/fx/kepler.webp',
  './images/fx/field.webp',
  './images/fx/calorimeter.webp',
  './images/fx/engine.webp',
  './images/fx/inertia.webp',
  './learn-content1.js',
  './learn-content2.js',
  './learn-content3.js',
  './learn-content4.js',
  './fonts.css',
  './fonts/tajawal-arabic-400-normal.woff2',
  './fonts/tajawal-arabic-500-normal.woff2',
  './fonts/tajawal-arabic-700-normal.woff2',
  './fonts/tajawal-arabic-800-normal.woff2',
  './fonts/el-messiri-arabic-600-normal.woff2',
  './fonts/el-messiri-arabic-700-normal.woff2',
  './learn-art.js',
  './firebase-config.js',
  './manifest.webmanifest',
  './images/logo.png',
  './images/landing-path.webp',
  './images/landing-lesson.webp',
  './images/logo-white.png',
  './images/book.svg',
  './images/lightbulb.svg',
  './images/planet.svg',
  './images/rocket.svg',
  './images/stars.svg',
  './images/icon-192.png',
  './images/icon-512.png',
  './images/icon-maskable-512.png',
  './images/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    // cache:'reload' يتجاوز كاش المتصفح حتى تكون النسخة المخزّنة هي الأحدث فعلًا
    await cache.addAll(PRECACHE_URLS.map((u) => new Request(u, {cache: 'reload'})));
    // أول تثبيت (لا توجد نسخة سابقة): نفعّل مباشرة. التحديثات تنتظر موافقة الطالبة.
    if(!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('message', (event) => {
  if(event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// النسخة المخزّنة أولًا (نسخة متسقة كاملة)، والشبكة فقط لما ليس مخزّنًا.
async function cacheFirst(req){
  const cache = await caches.open(CACHE_VERSION);
  const isNav = req.mode === 'navigate';
  const url = new URL(req.url);
  const isAppShell = isNav && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'));
  const cached = isAppShell
    ? (await cache.match('./index.html')) || (await cache.match('./'))
    : await cache.match(req, {ignoreSearch: true});
  if(cached) return cached;
  try{
    const resp = await fetch(req);
    if(resp && resp.status === 200 && resp.type === 'basic') cache.put(req, resp.clone());
    return resp;
  }catch(err){
    if(isNav) return (await cache.match('./index.html')) || Response.error();
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // أي طلب خارج نطاق موقعنا (Firebase وغيره) يمشي للشبكة مباشرة بلا تدخل.
  if (url.origin !== self.location.origin) return;
  if (req.method !== 'GET') return;
  // صفحة التقرير خارج تخزين المنصة: تُجلب من الشبكة دائمًا حتى يظهر آخر تعديل.
  if (url.pathname.endsWith('/report.html')) return;
  event.respondWith(cacheFirst(req));
});
