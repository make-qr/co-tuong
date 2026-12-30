/* Bộ bàn cờ, quân cờ và màu trang, nhớ lựa chọn trên máy người dùng.
 * Mở bằng nút có data-skins; trang nào không có nút đó thì chèn một nút vào đầu trang. */
(function () {
  const GRAIN = 'repeating-linear-gradient(91deg,rgba(90,50,10,.07) 0 2px,transparent 2px 9px),repeating-linear-gradient(89.4deg,rgba(255,240,200,.08) 0 5px,transparent 5px 23px)';
  const MARBLE = 'radial-gradient(ellipse at 20% 15%,rgba(255,255,255,.5),transparent 45%),radial-gradient(ellipse at 75% 60%,rgba(90,110,110,.16),transparent 40%),linear-gradient(118deg,transparent 46%,rgba(90,100,100,.14) 47%,transparent 49%,transparent 71%,rgba(90,100,100,.1) 72%,transparent 73%)';
  const S = {
    oak: ['Gỗ sồi', { wood: '#e3bf84', ink: '#4a2f16', grain: GRAIN }],
    rose: ['Gỗ trắc', { wood: '#7a3b22', ink: '#f0cf9a', grain: GRAIN, face: '#efd3a0', edge: '#3d1a0c', shine: 0.6, mark: '#ffd36b' }],
    walnut: ['Gỗ óc chó', { wood: '#a5774c', ink: '#2c1a0c', grain: GRAIN, face: '#fbeed3', edge: '#573618', shine: 0.55, mark: '#1f4f3e' }],
    bamboo: ['Tre xanh', { wood: '#c9cf8a', ink: '#3c4a1c', grain: 'repeating-linear-gradient(90deg,rgba(70,90,20,.16) 0 2px,transparent 2px 11.11%)', face: '#f7f3d4', edge: '#7c8743', shine: 0.4 }],
    jade: ['Ngọc bích', { wood: '#3f7f6b', ink: '#d9efe2', grain: MARBLE, face: '#e9f7ea', edge: '#1f4a3d', shine: 0.75, pred: '#b3261e', mark: '#ffe08a' }],
    marble: ['Cẩm thạch', { wood: '#e6e6e0', ink: '#4c5554', grain: MARBLE, face: '#ffffff', edge: '#8d9694', shine: 0.5 }],
    ink: ['Thuỷ mặc', { wood: '#f3eddc', ink: '#2b2b2b', grain: 'radial-gradient(ellipse at 85% 90%,rgba(0,0,0,.13),transparent 45%),radial-gradient(ellipse at 10% 5%,rgba(0,0,0,.09),transparent 40%)', face: '#fffdf5', edge: '#4d4d4d', shine: 0 }],
    porcelain: ['Sứ thanh hoa', { wood: '#dfe9f2', ink: '#24508f', grain: 'none', face: '#ffffff', edge: '#6b8dbb', shine: 0.7, pred: '#c0302b', pblack: '#1d4486', mark: '#c98a1b' }],
    lacquer: ['Sơn mài', { wood: '#7d1712', ink: '#f0bf55', grain: 'radial-gradient(ellipse at 30% 10%,rgba(255,200,120,.2),transparent 55%)', face: '#1b1310', edge: '#d49a35', shine: 0.45, pred: '#ff6b54', pblack: '#f3d58c', sel: '#4a3a12', mark: '#ffd36b' }],
    night: ['Đêm', { wood: '#26323d', ink: '#7f95a6', grain: 'none', face: '#364653', edge: '#121a21', shine: 0.2, pred: '#ff8a76', pblack: '#e8f0f5', sel: '#58702c', mark: '#6fd0b0' }],
    club: ['Thi đấu', { wood: '#2f6b46', ink: '#f2f2e6', grain: 'none', face: '#fbf6e6', edge: '#8c7a4c', shine: 0.3, mark: '#ffe08a' }],
    sakura: ['Hoa đào', { wood: '#f4cfd2', ink: '#8a3d4d', grain: 'radial-gradient(circle at 15% 80%,rgba(255,255,255,.5),transparent 30%),radial-gradient(circle at 85% 20%,rgba(255,255,255,.45),transparent 30%)', face: '#fffafa', edge: '#c07a86', shine: 0.45, pred: '#c22745', pblack: '#3c3140' }],
  };
  const G = {
    han: ['Chữ Hán', null],
    simple: ['Hán giản thể', { K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵', k: '将', a: '士', b: '象', n: '马', r: '车', c: '炮', p: '卒' }],
    viet: ['Tiếng Việt', { K: 'Tướng', A: 'Sĩ', B: 'Tượng', N: 'Mã', R: 'Xe', C: 'Pháo', P: 'Tốt', k: 'Tướng', a: 'Sĩ', b: 'Tượng', n: 'Mã', r: 'Xe', c: 'Pháo', p: 'Tốt' }],
  };
  const KEYS = ['wood', 'ink', 'grain', 'face', 'edge', 'shine', 'pred', 'pblack', 'sel', 'mark'];
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('kydai.' + k)) ?? d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } };
  const css = (v) => KEYS.filter((k) => v[k] !== undefined).map((k) => `--${k}:${v[k]}`).join(';');

  // Mặc định theo cài đặt "giảm chuyển động" của máy; người dùng chọn thì theo lựa chọn đó.
  const motion = () => get('motion', '') || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : 'full');

  function apply() {
    const v = (S[get('skin', 'oak')] || S.oak)[1], el = document.getElementById('board');
    for (const k of KEYS) if (v[k] === undefined) el.style.removeProperty('--' + k); else el.style.setProperty('--' + k, v[k]);
    Board.glyphs = (G[get('glyphs', 'han')] || G.han)[1];
    Board.sound = get('sound', true);
    Board.motion = motion();
  }
  apply();
  const THEMES = [['', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']];
  const theme = () => { const t = get('theme', ''); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
  theme();

  const dlg = document.createElement('dialog');
  dlg.id = 'skins'; dlg.className = 'sheet';
  dlg.innerHTML = `<form method="dialog"><h2>Bàn cờ</h2><button aria-label="Đóng">✕</button></form><div class="skins">${Object.entries(S).map(([k, [name, v]]) => `<button data-skin="${k}" style="${css(v)}"><svg viewBox="0 0 200 110" aria-hidden="true"><path d="M0 25H200M0 85H200M50 0V110M150 0V110" fill="none" stroke="var(--ink)" stroke-width="2.5"/><g class="pc red" transform="translate(50 55)"><circle class="edge" cy="4" r="37"/><circle class="face" r="36"/><circle class="ring" r="30"/><text y="15">帥</text></g><g class="pc black" transform="translate(150 55)"><circle class="edge" cy="4" r="37"/><circle class="face" r="36"/><circle class="ring" r="30"/><text y="15">將</text></g></svg><span>${name}</span></button>`).join('')}</div>
    <h2>Màu trang</h2><div class="glyphs">${THEMES.map(([v, n]) => `<button data-theme-is="${v}">${n}</button>`).join('')}</div>
    <h2>Chữ trên quân</h2><div class="glyphs">${Object.entries(G).map(([k, [name]]) => `<button data-glyph="${k}">${name}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" id="sound"> Tiếng đặt quân</label><h2>Hiệu ứng di chuyển quân</h2><div class="glyphs">${[["full", "Đầy đủ"], ["calm", "Nhẹ, chỉ trượt quân"], ["off", "Tắt"]].map(([k, n]) => `<button data-motion="${k}">${n}</button>`).join("")}</div>`;
  document.body.append(dlg);
  const mark = () => {
    dlg.querySelectorAll('[data-skin]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.skin === get('skin', 'oak')));
    dlg.querySelectorAll('[data-glyph]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.glyph === get('glyphs', 'han')));
    dlg.querySelectorAll('[data-motion]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.motion === motion()));
    dlg.querySelectorAll('[data-theme-is]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeIs === get('theme', '')));
    dlg.querySelector('#sound').checked = get('sound', true);
  };
  dlg.onclick = (e) => {
    if (e.target === dlg) { dlg.close(); return; }
    const b = e.target.closest('[data-skin],[data-glyph],[data-motion],[data-theme-is]');
    if (!b) return;
    if ('themeIs' in b.dataset) { put('theme', b.dataset.themeIs); theme(); } else if (b.dataset.skin) put('skin', b.dataset.skin); else if (b.dataset.motion) put('motion', b.dataset.motion); else put('glyphs', b.dataset.glyph);
    apply(); mark();
    window.dispatchEvent(new Event('skin'));
  };
  dlg.querySelector('#sound').onchange = (e) => { put('sound', e.target.checked); apply(); };
  let open = document.querySelector('[data-skins]');
  if (!open) { open = document.createElement('button'); open.id = 'skin'; open.textContent = 'Bàn cờ'; document.querySelector('header').append(open); }
  open.addEventListener('click', () => { mark(); dlg.showModal(); });
})();
