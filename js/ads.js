/* Quảng cáo AdSense cho trang chủ và trang học. Trang chơi cờ không nạp tệp này.
 * Ở trang học, tivi và lúc đang nhờ máy cờ (?may) cũng không có quảng cáo.
 * SLOT: số của ô quảng cáo, lấy trong AdSense, mục Quảng cáo > Theo đơn vị quảng cáo. Chưa điền số thì ô đó không hiện,
 * chỉ có quảng cáo tự động theo cài đặt trong tài khoản. Trên máy mình (localhost) chỉ bày khung mẫu, không gọi Google. */
(function () {
  const CLIENT = 'ca-pub-4151519079019358', SLOT = { hoc: '', nha: '' };
  const root = document.documentElement, study = document.body.classList.contains('learn'), sample = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if ('tv' in root.dataset || /[?&]may\b/.test(location.search)) return;

  const slot = SLOT[study ? 'hoc' : 'nha'];
  if (slot || sample) {
    document.body.classList.add('ads');
    document.querySelectorAll('.ad').forEach((box) => {
      box.hidden = false;
      if (sample) { box.classList.add('sample'); box.textContent = 'Chỗ quảng cáo'; return; }
      const ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      Object.assign(ins.dataset, { adClient: CLIENT, adSlot: slot }, study ? { fullWidthResponsive: 'false' } : { adFormat: 'auto', fullWidthResponsive: 'true' });
      box.appendChild(ins);
      // Ô đang ẩn (lúc tự giải, màn hình thấp) thì đợi tới khi hiện mới xin quảng cáo. Mỗi ô chỉ xin một lần.
      const seen = new IntersectionObserver((list) => {
        if (!list.some((x) => x.isIntersecting) || !ins.offsetWidth) return;
        seen.disconnect();
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }, { rootMargin: '300px' });
      seen.observe(box);
    });
  }
  if (sample) return;

  const js = document.createElement('script');
  js.async = true; js.crossOrigin = 'anonymous';
  js.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
  js.setAttribute('data-overlays', 'bottom'); // quảng cáo dính thì chỉ dính cạnh dưới
  document.head.appendChild(js);

  // Quảng cáo tự động dính cạnh dưới: thu trang học lên một đoạn để nó không đè hàng nút.
  if (!study) return;
  let dock = 0;
  new MutationObserver(() => {
    const a = document.querySelector('ins[data-anchor-status="displayed"]'), h = a ? Math.min(a.offsetHeight, 120) : 0;
    if (h === dock) return;
    dock = h; root.style.setProperty('--dock', h + 'px'); window.dispatchEvent(new Event('skin'));
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-anchor-status'] });
})();
