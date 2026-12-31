/* Chế độ tivi (hoc.html?tv): phóng chữ theo cỡ màn hình và điều khiển bằng điều khiển từ xa.
 * Ngoài bàn cờ: trái, phải xem từng nước; OK chạy hoặc dừng; lên thì vào hàng chuyển bài, xuống thì vào hàng nút. Trong hộp chọn bài: bốn mũi tên đi giữa các nút.
 * Viết cho cả tivi đời 2020 (Chrome 68), nên không dùng cú pháp mới. */
(function () {
  const root = document.documentElement, $ = (id) => document.getElementById(id);
  if (!('tv' in root.dataset)) return;
  const fit = () => {
    const z = Math.min(innerHeight / 540, innerWidth / 960);
    root.style.setProperty('--z', z); root.style.setProperty('--vw', innerWidth / z + 'px'); root.style.setProperty('--vh', innerHeight / z + 'px');
  };
  fit(); addEventListener('resize', fit);

  // Tên phím của trình duyệt, rồi tới mã phím riêng của Samsung (10xxx, 4xx) và LG (461, 33, 34).
  const NAMES = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', Escape: 'back', GoBack: 'back', BrowserBack: 'back', MediaPlayPause: 'toggle', MediaPlay: 'toggle', MediaPause: 'toggle', MediaTrackNext: 'next', MediaTrackPrevious: 'prev', MediaFastForward: 'right', MediaRewind: 'left', ChannelUp: 'next', ChannelDown: 'prev', PageDown: 'next', PageUp: 'prev' };
  const CODES = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 10009: 'back', 461: 'back', 415: 'toggle', 19: 'toggle', 413: 'toggle', 10252: 'toggle', 417: 'right', 412: 'left', 427: 'next', 428: 'prev', 10232: 'prev', 10233: 'next' };
  const dialog = () => document.querySelector('dialog[open]');
  const shown = (el) => el.offsetWidth && !el.disabled;
  const all = (box, what) => [...box.querySelectorAll(what)].filter(shown);
  const focus = (el) => { if (!el) return; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); };
  // Nút gần nhất theo hướng bấm; nút thẳng hàng được ưu tiên hơn nút chéo.
  function near(from, dir, els) {
    const a = from.getBoundingClientRect(), side = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1;
    let best = null, low = Infinity;
    els.forEach((el) => {
      if (el === from) return;
      const b = el.getBoundingClientRect();
      const gap = side ? (sign > 0 ? b.left - a.right : a.left - b.right) : (sign > 0 ? b.top - a.bottom : a.top - b.bottom);
      const off = side ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
      const mid = side ? Math.abs((a.top + a.bottom - b.top - b.bottom) / 2) : Math.abs((a.left + a.right - b.left - b.right) / 2);
      if (gap < -4 || (side && off > 0)) return;
      const cost = Math.max(0, gap) + off * 3 + mid * 0.3;
      if (cost < low) { low = cost; best = el; }
    });
    return best;
  }
  const STOPS = 'button, a[href], select, summary, input';
  const first = (d) => d.querySelector('.on') || d.querySelector('[data-main]') || d.querySelector('#pane button, .acts button') || d.querySelector('button');
  const home = (d) => { const el = first(d); focus(el && shown(el) ? el : all(d, STOPS)[0]); };

  addEventListener('keydown', (e) => {
    const k = NAMES[e.key] || CODES[e.keyCode], d = dialog(), at = document.activeElement;
    if (!k) return;
    document.body.classList.add('remote');
    const typing = /INPUT|TEXTAREA/.test(at.tagName);
    if (typing && (k === 'left' || k === 'right' || k === 'ok')) return;
    const took = () => { e.preventDefault(); e.stopPropagation(); };
    if (d) {
      if (k === 'ok') { if (e.repeat) took(); else if (!d.contains(at)) { took(); home(d); } return; } // nút đang chọn tự nhận phím OK
      if (k === 'back') { took(); const up = d.querySelector('[data-close]'); if (up) { up.click(); home(d); } else d.close(); return; }
      if (!/left|right|up|down/.test(k)) return;
      took();
      if (!d.contains(at) || at === d) home(d); else focus(near(at, k, all(d, STOPS)));
      return;
    }
    const inBar = at.closest && at.closest('.turn, .bar, #say'), ended = !!document.querySelector('#say .fin');
    if (k === 'next' || k === 'prev') { took(); if (shown($('fwd'))) $(k).onclick(); return; }
    if (k === 'toggle') { took(); $('auto').click(); return; }
    if (k === 'back') { if (inBar) { took(); at.blur(); } return; }
    if (inBar) {
      if (k === 'ok') { if (e.repeat) took(); return; }
      took();
      const to = near(at, k, all(document, '.turn button, .bar button, #say button'));
      if (to) focus(to); else if (k === 'up' || k === 'down') at.blur();
      return;
    }
    took();
    if (k === 'left') $('back').click();
    else if (k === 'right') $('fwd').click();
    else if (k === 'ok') { if (!e.repeat) $(ended ? 'fwd' : 'auto').click(); }
    else focus(k === 'up' ? $('choose') : all(document, '.bar button')[0]);
  }, true);
  // Mở hộp thì chọn sẵn một nút; danh sách vừa đổi thì nút đang chọn mất, nên chọn lại.
  const settle = () => { const d = dialog(); if (d && document.body.classList.contains('remote') && !(d.contains(document.activeElement) && document.activeElement !== d)) home(d); };
  new MutationObserver(settle).observe($('pane'), { childList: true });
  document.querySelectorAll('dialog').forEach((d) => { new MutationObserver(() => setTimeout(() => { if (d.open && document.body.classList.contains('remote')) home(d); }, 30)).observe(d, { attributes: true, attributeFilter: ['open'] }); d.addEventListener('close', () => { if (document.activeElement) document.activeElement.blur(); }); });
  // Tivi chỉ có con trỏ thì ẩn dòng chỉ phím.
  addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) document.body.classList.remove('remote'); });
  document.body.classList.add('remote');

  // Giữ màn hình sáng khi bài đang chạy, nếu trình duyệt cho phép.
  const awake = () => { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); };
  awake(); document.addEventListener('visibilitychange', awake);
})();
