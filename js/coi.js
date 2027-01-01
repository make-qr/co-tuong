/* Chỉ hoạt động khi máy chủ không gửi COOP/COEP (xem sw.js). Tải lại trang đúng một lần.
 * Trang học bình thường không cần: chỉ khi mở với ?may (đang nhờ máy cờ) mới cần.
 * Cloudflare giữ bản cũ của tệp .js tới 4 giờ: sửa sw.js thì tăng số ?v= ở đây và trong js/home.js. */
if (location.protocol === 'http:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) location.replace(location.href.replace('http:', 'https:'));
else if (/\/play(\.html)?$/.test(location.pathname) || /[?&]may\b/.test(location.search)) {
  self.coiTried = !!sessionStorage.getItem('coi'); // đã tải lại rồi mà vẫn chưa được thì js/learn.js khỏi đợi nữa
  if (!self.crossOriginIsolated && self.isSecureContext && navigator.serviceWorker) {
    navigator.serviceWorker.register('sw.js?v=2').then(() => navigator.serviceWorker.ready).then(() => {
      if (!sessionStorage.getItem('coi')) { sessionStorage.setItem('coi', '1'); location.reload(); }
    }).catch(() => {});
  } else sessionStorage.removeItem('coi');
} else if (self.crossOriginIsolated && navigator.serviceWorker) navigator.serviceWorker.register('sw.js?v=2').catch(() => {}); // sw.js bản cũ còn giữ trang này: thay đi, lần mở sau quảng cáo hiện được
