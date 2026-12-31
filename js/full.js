/* Toàn màn hình, dùng chung cho trang học và trang chơi: nút #grow trên thanh tên (điện thoại), nút #full trong hộp Thêm (máy tính).
 * Trình duyệt cho phép thì ẩn cả thanh địa chỉ; iPhone không cho nên chỉ ẩn thanh đầu trang và chỉ cách mở từ màn hình chính. */
(function () {
  const $ = (id) => document.getElementById(id), root = document.documentElement, body = document.body;
  const real = () => document.fullscreenElement || document.webkitFullscreenElement;
  const ask = root.requestFullscreen || root.webkitRequestFullscreen, quit = document.exitFullscreen || document.webkitExitFullscreen;
  function show(on) {
    body.classList.toggle('big', on);
    const g = $('grow'), f = $('full'), t = on ? 'Thu nhỏ' : 'Toàn màn hình';
    if (g) { g.setAttribute('aria-label', t); g.title = t; g.setAttribute('aria-pressed', on); g.querySelector('use').setAttribute('href', `img/icons.svg#${on ? 'shrink' : 'full'}`); }
    if (f) f.querySelector('span').textContent = on ? 'Thu nhỏ' : 'Phóng to';
  }
  async function toggle() {
    const on = !body.classList.contains('big');
    try { if (on) { if (ask) await ask.call(root); } else if (real()) await quit.call(document); } catch { /* trình duyệt không cho thì vẫn phóng to trong trang */ }
    show(on);
    if (on && !ask && /iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone) tell();
  }
  // Chỉ nói một lần.
  function tell() {
    try { if (localStorage.getItem('kydai.homehint')) return; localStorage.setItem('kydai.homehint', '1'); } catch { /* chế độ riêng tư */ }
    const p = document.createElement('p');
    p.id = 'toast'; p.setAttribute('role', 'status');
    p.textContent = 'iPhone không cho trang web ẩn thanh địa chỉ. Muốn kín cả màn hình: bấm Chia sẻ, chọn "Thêm vào MH chính", rồi mở Cờ Tướng từ đó.';
    p.onclick = () => p.remove();
    body.append(p); setTimeout(() => p.remove(), 9000);
  }
  for (const id of ['grow', 'full']) if ($(id)) $(id).onclick = toggle;
  // Thoát bằng phím Esc hay vuốt Quay lại thì trang trở về cỡ thường.
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { if (!real()) show(false); });
})();
