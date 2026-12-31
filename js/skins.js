/* Bộ bàn cờ, quân cờ và màu trang, nhớ lựa chọn trên máy người dùng.
 * Lựa chọn nằm ở kydai.ban và kydai.quan (đợt vẽ lại 12/2026 đổi khoá, để ai cũng thấy bộ mới trước).
 * Mở bằng nút có data-skins; trang nào không có nút đó thì chèn một nút vào đầu trang. */
(function () {
  // Vân gỗ, đá, giấy là ảnh trong suốt đặt lên màu nền; trang nào không có ảnh thì vẫn còn màu nền và ánh sáng.
  const img = (n) => `url("${new URL(`img/${n}.webp`, document.baseURI).href}")`, WOOD = img('wood'), STONE = img('stone'), PAPER = img('paper');
  const GLOSS = 'linear-gradient(128deg,rgba(255,255,255,.26),rgba(255,255,255,.05) 34%,transparent 46%),radial-gradient(ellipse 120% 100% at 45% 40%,transparent 55%,rgba(0,0,0,.28))', SOFT = 'radial-gradient(ellipse 80% 60% at 30% 15%,rgba(255,255,255,.35),transparent 70%)';
  const S = {
    modern: ['Ngà trơn', { wood: '#f6f3ea', ink: '#2a2622', tex: 'none', light: 'none', carve: 0, tick: 0, wave: 0, round: '26px', size: .95, river: 'transparent', frame: 'transparent', rim: 0, border: '#d8694a', sign: '#d05a3a', rface: '#d8694a', redge: '#9c4129', bface: '#292725', bedge: '#0c0b0b', shine: .07, fibre: 0, cast: .3, glint: 'transparent', pred: '#fffaf2', pblack: '#fffaf2', sel: '#c98a1b', mark: '#e5852f' }],
    oak: ['Gỗ sồi', { wood: '#e4b26b', ink: '#472408', tex: WOOD }],
    rose: ['Gỗ trắc', { wood: '#8a3f22', ink: '#f3cf94', tex: WOOD, carve: 0, river: 'rgba(255,220,170,.07)', frame: 'rgba(38,10,2,.72)', face: '#f0d2a0', edge: '#6b3a1a', mark: '#ffd36b' }],
    walnut: ['Gỗ óc chó', { wood: '#a0693f', ink: '#251206', tex: WOOD, carve: .16, frame: 'rgba(40,18,6,.74)', face: '#f7e3bd', edge: '#7a4c26', mark: '#ffe19a' }],
    bamboo: ['Tre xanh', { wood: '#cdd08c', ink: '#36461a', tex: `repeating-linear-gradient(90deg,transparent 0 10.9%,rgba(60,80,20,.3) 11% 11.11%),${WOOD}`, frame: 'rgba(58,78,24,.7)', face: '#f6f1cd', edge: '#8b9150' }],
    jade: ['Ngọc bích', { wood: '#2f7a64', ink: '#dcefe0', tex: STONE, light: GLOSS, carve: 0, river: 'rgba(255,255,255,.07)', frame: 'rgba(8,46,36,.72)', face: '#e4f3e2', edge: '#6fa58c', shine: 0.85, fibre: 0, pred: '#b3261e', mark: '#ffe08a' }],
    marble: ['Cẩm thạch', { wood: '#eceae4', ink: '#454c4b', tex: STONE, light: SOFT, carve: .6, frame: 'rgba(70,78,78,.62)', face: '#fdfcf8', edge: '#a4a9a6', shine: 0.55, fibre: 0 }],
    ink: ['Thuỷ mặc', { wood: '#f4ecd8', ink: '#25231f', tex: PAPER, light: 'none', carve: 0, river: 'transparent', frame: 'rgba(48,42,34,.86)', face: '#fffaf0', edge: '#8d8473', shine: 0.25, fibre: 0, cast: .5 }],
    porcelain: ['Sứ thanh hoa', { wood: '#e6eef5', ink: '#1f4b8c', tex: 'none', light: GLOSS, carve: .7, river: 'rgba(120,165,215,.16)', frame: 'rgba(31,75,140,.86)', face: '#ffffff', edge: '#9db6d3', shine: 0.7, fibre: 0, pred: '#c0302b', pblack: '#1b4283', mark: '#c98a1b' }],
    lacquer: ['Sơn mài', { wood: '#86150f', ink: '#f2c35c', tex: PAPER, light: GLOSS, carve: 0, river: 'rgba(255,190,90,.08)', frame: 'rgba(22,8,5,.86)', face: '#211511', edge: '#c98f32', shine: 0.35, fibre: 0, glint: 'rgba(0,0,0,.6)', pred: '#ff705a', pblack: '#f5d88e', sel: '#5a4412', mark: '#ffd36b' }],
    night: ['Đêm', { wood: '#2a3742', ink: '#8ea5b6', tex: WOOD, light: 'none', carve: 0, river: 'rgba(255,255,255,.035)', frame: 'rgba(10,15,20,.72)', face: '#3d4f5e', edge: '#1c2831', shine: 0.28, fibre: 0, glint: 'rgba(0,0,0,.45)', pred: '#ff8f7c', pblack: '#eef4f8', sel: '#5f7a30', mark: '#6fd0b0' }],
    club: ['Thi đấu', { wood: '#2c6a45', ink: '#f3f1e2', tex: PAPER, carve: 0, river: 'rgba(255,255,255,.05)', frame: 'rgba(66,34,12,.9)', face: '#f8ecd0', edge: '#a58450', mark: '#ffe08a' }],
    sakura: ['Hoa đào', { wood: '#f3cdd0', ink: '#86384a', tex: PAPER, light: SOFT, carve: .5, frame: 'rgba(150,72,92,.62)', face: '#fffafa', edge: '#d197a1', shine: 0.5, fibre: 0, pred: '#c22745', pblack: '#3c3140' }],
  };
  const G = {
    han: ['Chữ Hán', null],
    icon: ['Hình', { K: '#K', A: '#A', B: '#B', N: '#N', R: '#R', C: '#C', P: '#P', k: '#K', a: '#A', b: '#B', n: '#N', r: '#R', c: '#C', p: '#P' }],
    simple: ['Hán giản thể', { K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵', k: '将', a: '士', b: '象', n: '马', r: '车', c: '炮', p: '卒' }],
    viet: ['Tiếng Việt', { K: 'Tướng', A: 'Sĩ', B: 'Tượng', N: 'Mã', R: 'Xe', C: 'Pháo', P: 'Tốt', k: 'Tướng', a: 'Sĩ', b: 'Tượng', n: 'Mã', r: 'Xe', c: 'Pháo', p: 'Tốt' }],
  };
  const KEYS = ['wood', 'ink', 'tex', 'light', 'carve', 'river', 'frame', 'rim', 'border', 'sign', 'tick', 'wave', 'round', 'rface', 'redge', 'bface', 'bedge', 'face', 'edge', 'shine', 'fibre', 'cast', 'glint', 'pred', 'pblack', 'sel', 'mark'];
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem('kydai.' + k)); return v === null ? d : v; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } };

  // Mặc định theo cài đặt "giảm chuyển động" của máy; người dùng chọn thì theo lựa chọn đó.
  const motion = () => get('motion', '') || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : 'full');

  function apply() {
    const v = (S[get('ban', 'modern')] || S.modern)[1], el = document.getElementById('board');
    for (const k of KEYS) if (v[k] === undefined) el.style.removeProperty('--' + k); else el.style.setProperty('--' + k, v[k]);
    Board.size = v.size || 1;
    Board.glyphs = (G[get('quan', 'han')] || G.han)[1];
    Board.sound = get('sound', true);
    Board.motion = motion();
  }
  apply();
  const THEMES = [['', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']];
  const theme = () => { const t = get('theme', ''); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
  theme();

  const dlg = document.createElement('dialog');
  dlg.id = 'skins'; dlg.className = 'sheet';
  dlg.innerHTML = `<form method="dialog"><h2>Bàn cờ</h2><button aria-label="Đóng">✕</button></form><div class="skins">${Object.entries(S).map(([k, [name, v]]) => `<button data-skin="${k}"><svg viewBox="0 0 200 112" aria-hidden="true" data-vars="${k}"><path d="M0 24H200M0 88H200M50 0V112M150 0V112" fill="none" stroke="var(--ink)" stroke-width="2.4"/><g class="pc red" transform="translate(50 54)"></g><g class="pc black" transform="translate(150 54)"></g></svg><span>${name}</span></button>`).join('')}</div>
    <h2>Màu trang</h2><div class="glyphs">${THEMES.map(([v, n]) => `<button data-theme-is="${v}">${n}</button>`).join('')}</div>
    <h2>Mặt quân</h2><div class="glyphs">${Object.entries(G).map(([k, [name]]) => `<button data-glyph="${k}">${name}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" id="sound"> Tiếng đặt quân</label><h2>Hiệu ứng di chuyển quân</h2><div class="glyphs">${[["full", "Đầy đủ"], ["calm", "Nhẹ, chỉ trượt quân"], ["off", "Tắt"]].map(([k, n]) => `<button data-motion="${k}">${n}</button>`).join("")}</div>`;
  document.body.append(dlg);
  dlg.querySelectorAll('[data-vars]').forEach((x) => { const v = S[x.dataset.vars][1]; for (const k of KEYS) if (v[k] !== undefined) x.style.setProperty('--' + k, v[k]); });
  const mark = () => {
    // Hình mẫu mang đúng mặt quân đang chọn.
    const g = (G[get('quan', 'han')] || G.han)[1] || { K: '帥', n: '馬' };
    dlg.querySelectorAll('.skins .red').forEach((x) => { x.innerHTML = Board.piece(g.K); }); dlg.querySelectorAll('.skins .black').forEach((x) => { x.innerHTML = Board.piece(g.n); });
    dlg.querySelectorAll('[data-skin]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.skin === get('ban', 'modern')));
    dlg.querySelectorAll('[data-glyph]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.glyph === get('quan', 'han')));
    dlg.querySelectorAll('[data-motion]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.motion === motion()));
    dlg.querySelectorAll('[data-theme-is]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeIs === get('theme', '')));
    dlg.querySelector('#sound').checked = get('sound', true);
  };
  dlg.onclick = (e) => {
    if (e.target === dlg) { dlg.close(); return; }
    const b = e.target.closest('[data-skin],[data-glyph],[data-motion],[data-theme-is]');
    if (!b) return;
    if ('themeIs' in b.dataset) { put('theme', b.dataset.themeIs); theme(); } else if (b.dataset.skin) put('ban', b.dataset.skin); else if (b.dataset.motion) put('motion', b.dataset.motion); else put('quan', b.dataset.glyph);
    apply(); mark();
    window.dispatchEvent(new Event('skin'));
  };
  dlg.querySelector('#sound').onchange = (e) => { put('sound', e.target.checked); apply(); };
  let open = document.querySelector('[data-skins]');
  if (!open) { open = document.createElement('button'); open.id = 'skin'; open.textContent = 'Bàn cờ'; document.querySelector('header').append(open); }
  open.addEventListener('click', () => { mark(); dlg.showModal(); });
})();
