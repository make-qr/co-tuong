/* Chỉ hoạt động khi máy chủ không gửi COOP/COEP (xem sw.js). Tải lại trang đúng một lần. */
if (!self.crossOriginIsolated && self.isSecureContext && navigator.serviceWorker) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    if (!sessionStorage.getItem('coi')) { sessionStorage.setItem('coi', '1'); location.reload(); }
  }).catch(() => {});
} else sessionStorage.removeItem('coi');
