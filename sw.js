/* Thêm header COOP/COEP cho nơi lưu trữ không cho tự đặt header, để engine đa luồng chạy được.
 * Chỉ thêm cho trang chạy máy cờ (trang chơi, và trang học lúc mở với ?may): trang có hai header này thì quảng cáo không hiện được. */
const runsEngine = (u) => /\/play(\.html)?$/.test(u.pathname) || /[?&]may\b/.test(u.search);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || (e.request.mode === 'navigate' && !runsEngine(u))) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (!r.status) return r;
    const h = new Headers(r.headers);
    h.set('Cross-Origin-Opener-Policy', 'same-origin');
    h.set('Cross-Origin-Embedder-Policy', 'require-corp');
    h.set('Cross-Origin-Resource-Policy', 'same-origin');
    return new Response([204, 304].includes(r.status) ? null : r.body, { status: r.status, statusText: r.statusText, headers: h });
  }));
});
