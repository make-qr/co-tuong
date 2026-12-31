/* Bàn cờ SVG: chỉ vẽ và báo ô được bấm; hỏi luật (Rules) đúng một việc là nước chiếu đã hết đường đỡ chưa, để chọn hiệu ứng. */
class Board {
  constructor(el, onPick) {
    this.el = el;
    this.onPick = onPick;
    this.flipped = false;
    this.cursor = 85;
    el.innerHTML = `<svg viewBox="${Board.frame}" role="img" aria-label="Bàn cờ tướng">
      <defs>${Board.defs()}<marker id="tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z"/></marker><marker id="tip2" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z"/></marker></defs><g class="grid">${Board.grid()}</g><g class="files"></g><g class="marks"></g><g class="pieces"></g><g class="intent"></g><g class="arrows"></g><g class="sketch"></g><g class="cursor"></g><g class="fx" aria-hidden="true"></g></svg>`;
    this.svg = el.querySelector('svg');
    this.layer = (n) => el.querySelector('.' + n);
    const square = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse());
      const c = Math.round((p.x - 50) / 100), r = Math.round((p.y - 55) / 100);
      return c >= 0 && c < 9 && r >= 0 && r < 10 ? this.view(r * 9 + c) : -1;
    };
    this.svg.addEventListener('click', (e) => {
      this.sketch = [];
      const s = square(e);
      if (s >= 0) { this.cursor = s; this.onPick(s); }
      this.drawSketch();
    });
    // Chuột phải: kéo để vẽ mũi tên, bấm để khoanh ô; vẽ lại lần nữa thì xoá.
    this.sketch = [];
    let from = -1;
    this.svg.addEventListener('contextmenu', (e) => e.preventDefault());
    this.svg.addEventListener('mousedown', (e) => { if (e.button === 2) from = square(e); });
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 2 || from < 0) return;
      const to = square(e), same = (a) => a.from === from && a.to === to;
      if (to >= 0) this.sketch = this.sketch.some(same) ? this.sketch.filter((a) => !same(a)) : [...this.sketch, { from, to }];
      from = -1;
      this.drawSketch();
    });
    el.addEventListener('keydown', (e) => {
      const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (d) {
        const v = this.view(this.cursor), r = Math.floor(v / 9) + d[0], c = (v % 9) + d[1];
        if (r >= 0 && r < 10 && c >= 0 && c < 9) this.cursor = this.view(r * 9 + c);
        this.drawCursor();
      } else if (e.key === 'Enter' || e.key === ' ') this.onPick(this.cursor);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
  }

  static grid() {
    let d = '';
    for (let r = 0; r < 10; r++) d += `M50 ${55 + r * 100}H850`;
    for (let c = 0; c < 9; c++) d += c === 0 || c === 8 ? `M${50 + c * 100} 55V955` : `M${50 + c * 100} 55V455M${50 + c * 100} 555V955`;
    d += 'M350 55 550 255M550 55 350 255M350 755 550 955M550 755 350 955';
    let ticks = '';
    for (const [r, c] of [[2, 1], [2, 7], [7, 1], [7, 7], ...[0, 2, 4, 6, 8].flatMap((x) => [[3, x], [6, x]])])
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        if ((c === 0 && sx < 0) || (c === 8 && sx > 0)) continue;
        const x = 50 + c * 100 + sx * 8, y = 55 + r * 100 + sy * 8;
        ticks += `M${x + sx * 16} ${y}H${x}V${y + sy * 16}`;
      }
    // Khắc chìm: mỗi nét có một nét sáng lệch xuống dưới. Khung viền là gỗ sẫm hơn, bo mép trong.
    const wave = [-24, 0, 24].map((y) => [50, 690].map((x) => `M${x} ${505 + y}` + Array.from({ length: 4 }, (_, i) => `q10 ${i % 2 ? 7 : -7} 20 0t20 0`).join('')).join('')).join('');
    return `<rect class="river" x="50" y="455" width="800" height="100"/><path class="wave0" d="${wave}"/>
      <g class="low" transform="translate(1.2 1.8)"><path d="${d}${ticks}"/><rect x="37" y="42" width="826" height="926" rx="2"/></g>
      <path d="${d}"/><path class="tick" d="${ticks}"/><rect x="37" y="42" width="826" height="926" rx="2"/>${Board.sign('học cờ online ', 'miễn phí')}
      <g class="rim"><rect class="band" x="-12" y="-61.5" width="924" height="1133" rx="8"/><rect class="dark" x="-3.5" y="-53" width="907" height="1116" rx="5"/><rect class="lite" x="-1.5" y="-51" width="903" height="1112" rx="4"/><rect class="lite out" x="-19" y="-68.5" width="938" height="1147" rx="12"/></g>`;
  }

  // Dòng chữ giữa sông, tự vẽ bằng nét tròn đều như logo nên máy nào cũng hiện giống nhau. Mỗi chữ: [bề rộng, nét vẽ].
  static sign(...parts) {
    const o = 'M20-20a20 20 0 1 0 .01 0Z', e = 'M1 0H40A20 20 0 1 0 33.5 14.500', c = [35, 'M34-14A20 20 0 1 0 34 14'];
    const L = { ' ': [8, ''], c, h: [36, 'M0-47V20M0-2a18 18 0 0 1 36 0V20'], n: [36, 'M0 20V-20M0-2a18 18 0 0 1 36 0V20'], m: [58, 'M0 20V-20M0-5a14.500 15 0 0 1 29 0V20M29-5a14.500 15 0 0 1 29 0V20'], l: [2, 'M1-47V20'], i: [2, 'M1-20V20M0-37H2'],
      o: [40, o], p: [40, o + 'M0-20V38'], e: [40, e], 'ọ': [40, o + 'M19 37H21'], 'ờ': [46, o + 'M36-13Q47-14 46-26M12-46L23-35'], 'ễ': [40, e + 'M9-34L20-43L31-34M8-56Q14-63 20-58T32-60'], 'í': [4, 'M1-20V20M-1-35L9-46'] };
    let x = 0; const out = parts.map((t, i) => `<g class="${i ? 'tail' : ''}">${[...t.normalize('NFC')].map((ch) => { const h = L[ch][1] && `<path transform="translate(${x})" d="${L[ch][1]}"/>`; x += L[ch][0] + 15; return h; }).join('')}</g>`).join('');
    return `<g class="name" transform="translate(${450 - (x - 15) * 0.33} 511) scale(.66)">${out}</g>`;
  }

  // Thân quân cờ dùng chung cho mọi quân; màu lấy từ biến CSS của bộ bàn cờ đang chọn.
  static defs() {
    const g = (id, kind, at, stops) => `<${kind}Gradient id="${id}" ${at}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</${kind}Gradient>`;
    return g('pc-shade', 'radial', 'cx=".5" cy=".5" r=".5"', [[0, '#1a0c02', 0.62], [0.72, '#1a0c02', 0.5], [1, '#1a0c02', 0]])
      + g('pc-side', 'linear', 'x1="0" y1="0" x2="1" y2="0"', [[0, '#000', 0.34], [0.22, '#fff', 0.16], [0.5, '#000', 0.02], [1, '#000', 0.42]])
      + g('pc-dome', 'radial', 'cx=".36" cy=".26" r=".82"', [[0, '#fff', 0.85], [0.42, '#fff', 0.12], [0.7, '#3a1c04', 0.05], [1, '#3a1c04', 0.42]])
      + g('pc-rim', 'linear', 'x1=".2" y1="0" x2=".7" y2="1"', [[0, '#fff', 0.95], [0.45, '#fff', 0.1], [1, '#2a1200', 0.45]])
      + `<g id="pc-body"><ellipse class="cast" cx="4" cy="11" rx="51" ry="48" fill="url(#pc-shade)"/><circle class="edge" cy="5" r="43"/><circle cy="5" r="43" fill="url(#pc-side)"/><circle class="face" r="43"/><path class="grain0" d="M-34-19Q-6-29 32-24M-40-6Q-4-17 40-9M-42 7Q-8-3 42 6M-39 19Q-2 10 38 20M-29 31Q0 24 27 33"/><circle class="shine" r="43" fill="url(#pc-dome)"/><circle r="41.6" fill="none" stroke="url(#pc-rim)" stroke-width="2"/></g>`;
  }
  // Phần ruột của một quân: thân, vòng khắc và chữ.
  // Cỡ quân: người xem chỉnh (Board.zoom, js/size.js), không thì theo bộ bàn cờ (Board.size, js/skins.js).
  static scale() { return Board.zoom || Board.size || 1; }
  static piece(ch) { return `<g transform="scale(${Board.scale()})">${Board.art(ch)}</g>`; }
  static art(ch) {
    if (ch[0] === '#') return `<use href="#pc-body"/><circle class="ring" r="36.5"/><g class="icon" transform="scale(.585)">${Board.icons[ch[1]]}</g>`;
    const d = Board.strokes && Board.strokes[ch], ring = '<circle class="ring low" cy="1.5" r="35.5"/><circle class="ring" r="35.5"/>';
    return `<use href="#pc-body"/>${ring}` + (d ? `<path class="ch low" transform="translate(0 1.6) scale(.485)" d="${d}"/><path class="ch" transform="scale(.485)" d="${d}"/>`
      : `<text y="17"${ch.length > 1 ? ` class="word"${ch.length > 3 ? ' textLength="58" lengthAdjust="spacingAndGlyphs"' : ''}` : ''}>${ch}</text>`);
  }

  view(s) { return this.flipped ? 89 - s : s; }
  xy(s) { const v = this.view(s); return [50 + (v % 9) * 100, 55 + Math.floor(v / 9) * 100]; }

  /* state: {board, last:{from,to}, selected, targets[], check, arrows:[{from,to,rank}], animate,
     lines:[{from,to,kind}], rings:[{s,kind}]} ; kind: move, hit, guard, plan, best, net */
  draw(state) {
    const key = state.board.join() + this.flipped;
    if (key !== this.key) { this.key = key; this.sketch = []; this.layer('fx').textContent = ''; }
    const { board, last, selected, targets = [], check, arrows = [] } = state;
    const at = (s) => this.xy(s).join(' ');
    let marks = '';
    if (last) [last.from, last.to].forEach((s, i) => { marks += `<circle class="last${i ? '' : ' was'}" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="${i ? Math.max(48, 43 * Board.scale() + 5) : 30}"/>`; });
    if (check !== undefined && check >= 0) marks += `<circle class="check" cx="${this.xy(check)[0]}" cy="${this.xy(check)[1]}" r="56"/>`;
    this.layer('marks').innerHTML = marks;

    const CH = Board.glyphs || { K: '帥', A: '仕', B: '相', N: '馬', R: '俥', C: '砲', P: '兵', k: '將', a: '士', b: '象', n: '馬', r: '車', c: '砲', p: '卒' };
    let html = '';
    board.forEach((p, s) => {
      if (!p) return;
      html += `<g class="pc ${p < 'a' ? 'red' : 'black'}${s === selected ? ' sel' : ''}" data-s="${s}" transform="translate(${at(s)})"><g>${Board.piece(CH[p])}</g></g>`;
    });
    for (const s of targets) html += board[s] ? `<circle class="hit" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="${Math.max(46, 43 * Board.scale() + 1)}"/>`
      : `<circle class="dot" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="13"/>`;
    this.layer('pieces').innerHTML = html;

    // slide: nước cần trượt, mặc định là nước vừa đi; khi lùi lại thì trượt ngược.
    const slide = state.slide || last, before = this.shown;
    this.shown = board;
    if (state.animate && slide) this.play(slide, state.slide ? '' : before && before[slide.to], CH, state.slide ? undefined : check);
    this.layer('arrows').innerHTML = arrows.map((a) => {
      const [x1, y1] = this.xy(a.from), [x2, y2] = this.xy(a.to);
      const k = 1 - 22 / Math.hypot(x2 - x1, y2 - y1);
      return `<line class="r${a.rank || 0}" x1="${x1}" y1="${y1}" x2="${x1 + (x2 - x1) * k}" y2="${y1 + (y2 - y1) * k}" marker-end="url(#tip)"/>`;
    }).join('');
    // Ý đồ của nước đi: đường nối từ mép quân này tới mép quân kia.
    const away = (a, b, r) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * r / d, a[1] + (b[1] - a[1]) * r / d]; };
    this.layer('intent').innerHTML = (state.rings || []).map(({ s, kind }) => `<circle class="${kind}" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="${kind === 'net' ? 26 : 49}"/>`).join('') + (state.lines || []).map(({ from, to, kind }) => {
      const A = this.xy(from), B = this.xy(to), a = away(A, B, kind === 'move' ? 10 : 40), b = away(B, A, kind === 'move' ? 52 : 50), h = away(b, A, 22), d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / d * 15, ny = (B[0] - A[0]) / d * 15;
      return `<g class="${kind}"><path d="M${a}L${h}"/><path class="tipx" d="M${b}L${h[0] + nx} ${h[1] + ny}L${h[0] - nx} ${h[1] - ny}Z"/></g>`;
    }).join('');
    // Số cột: phía Đỏ đếm 9..1 từ trái sang, phía Đen 1..9
    let files = '';
    for (let c = 0; c < 9; c++) {
      const top = c + 1, bottom = 9 - c;
      files += `<text x="${50 + c * 100}" y="-15">${top}</text><text x="${50 + c * 100}" y="1041">${bottom}</text>`;
    }
    this.layer('files').innerHTML = files;
    this.drawCursor();
    this.drawSketch();
  }

  // Quân nhấc lên, trượt tới rồi đặt xuống; quân bị ăn mờ dần; chiếu tướng, chiếu hết có hiệu ứng riêng (alarm).
  play(m, taken, CH, check) {
    const threat = check !== undefined && check >= 0 ? this.threat(check) : null;
    if (Board.sound) { Board.knock(!!taken); if (threat) Board.chime(threat.mate); }
    if (Board.motion === 'off') return;
    const calm = Board.motion === 'calm'; // chỉ trượt quân, bỏ hiệu ứng phụ
    const layer = this.layer('pieces'), g = layer.querySelector(`[data-s="${m.to}"]`);
    if (!g) return;
    const [x1, y1] = this.xy(m.from), [x2, y2] = this.xy(m.to), ms = Math.min(520, 260 + Math.hypot(x2 - x1, y2 - y1) * 0.35);
    if (taken && !calm) {
      const ghost = g.cloneNode(true);
      ghost.removeAttribute('data-s');
      ghost.setAttribute('class', 'pc ' + (taken < 'a' ? 'red' : 'black'));
      ghost.firstElementChild.innerHTML = Board.piece(CH[taken]);
      layer.appendChild(ghost);
      ghost.firstElementChild.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'none', offset: 0.55 }, { opacity: 0, transform: 'scale(.4) rotate(35deg)' }], { duration: ms + 160, fill: 'forwards' }).onfinish = () => ghost.remove();
    }
    layer.appendChild(g);
    const d = (k, up) => `translate(${(x1 - x2) * k}px,${(y1 - y2) * k - up}px) scale(${1 + up / 90})`;
    g.firstElementChild.animate([{ transform: d(1, 0) }, { transform: d(0.85, calm ? 0 : 14), offset: 0.2 }, { transform: d(0.1, calm ? 0 : 14), offset: 0.82 }, { transform: 'none' }], { duration: ms, easing: 'ease-in-out' });
    if (threat) this.alarm(check, threat, ms, calm);
    if (calm) return;
    const ring = (s, cls) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), [x, y] = this.xy(s);
      c.setAttribute('class', cls); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 44);
      layer.insertBefore(c, layer.firstChild);
      c.animate([{ opacity: 0, r: '40px' }, { opacity: 0.9, r: '46px', offset: 0.1 }, { opacity: 0, r: '74px' }], { duration: 480, delay: ms, fill: 'both' }).onfinish = () => c.remove();
    };
    ring(m.to, 'wave');
  }

  // Ai đang chiếu, và bên bị chiếu còn nước đỡ nào không.
  threat(king) {
    const board = this.shown, side = board[king] < 'a' ? 'w' : 'b', by = side === 'w' ? 'b' : 'w';
    if (typeof Rules === 'undefined') return { by, mate: false, from: [] };
    return { by, mate: !Rules.legalMoves({ board, turn: side }).length, from: Rules.legalMoves({ board, turn: by }).filter((m) => m.to === king).map((m) => m.from) };
  }
  /* Chiếu tướng: tia đỏ từ quân chiếu tới tướng, tướng rung, dải chữ ngắn giữa sông.
     Chiếu hết: bàn tối lại quanh tướng, tướng đổ, mảnh vụn bắn ra, dải chữ lớn báo bên thắng.
     Mức "nhẹ" chỉ hiện và mờ dần, không rung không bay; mức "tắt" thì không có gì. Đổi thế cờ là hiệu ứng tan ngay. */
  alarm(king, { by, mate, from }, delay, calm) {
    const fx = this.layer('fx'), [x, y] = this.xy(king), total = mate ? 2700 : 1000;
    const put = (html, frames, opt = {}) => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.innerHTML = html;
      const e = t.firstElementChild; fx.append(e);
      e.animate(frames, { duration: total, delay, fill: 'both', ...opt }).onfinish = () => e.remove();
      return e;
    };
    const show = [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }];
    if (mate) put(`<path class="shade" fill-rule="evenodd" d="M-20-69.5H920V1079.5H-20ZM${x - 74} ${y}a74 74 0 1 0 148 0a74 74 0 1 0-148 0Z"/>`, show);
    for (const s of from) {
      const [a, b] = this.xy(s), d = Math.hypot(x - a, y - b), u = (x - a) / d, v = (y - b) / d, len = Math.max(1, d - 92);
      put(`<path class="beam" d="M${a + u * 46} ${b + v * 46}L${x - u * 46} ${y - v * 46}" stroke-dasharray="${len} ${len}"/>`,
        calm ? show : [{ opacity: 1, strokeDashoffset: len }, { opacity: 1, strokeDashoffset: 0, offset: 0.2 }, { opacity: 1, strokeDashoffset: 0, offset: 0.6 }, { opacity: 0, strokeDashoffset: 0 }], calm ? {} : { duration: 900, easing: 'ease-out' });
    }
    if (calm) put(`<circle class="glow" cx="${x}" cy="${y}" r="60"/>`, show);
    else {
      for (let i = 0; i < (mate ? 3 : 2); i++) put(`<circle class="glow" cx="${x}" cy="${y}" r="46"/>`, [{ opacity: 0, r: '44px' }, { opacity: 1, r: '50px', offset: 0.12 }, { opacity: 0, r: mate ? '150px' : '96px' }], { duration: mate ? 900 : 620, delay: delay + 140 + i * 210, easing: 'ease-out' });
      const k = this.layer('pieces').querySelector(`[data-s="${king}"]`), shake = [0, -9, 9, -7, 7, 0];
      if (k && mate) {
        const lean = (x > 450 ? -1 : 1) * 74, down = `rotate(${lean}deg) scale(.94)`;
        k.firstElementChild.animate([...shake.map((d, i) => ({ transform: `translateX(${d}px) rotate(0deg)`, offset: i * 0.03 })), { transform: down, offset: 0.27, easing: 'ease-in' }, { transform: `rotate(${lean * 0.93}deg) scale(.94)`, offset: 0.31 }, { transform: down, offset: 0.35 }, { transform: down, offset: 0.88 }, { transform: 'translateX(0) rotate(0deg)' }], { duration: total, delay });
        const bits = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283 + 0.2, r = 120 + (i * 37 % 70); return [Math.cos(a) * r, Math.sin(a) * r, i * 47 % 360]; });
        for (const [i, [dx, dy, turn]] of bits.entries()) put(`<g><path class="bit b${i % 3}" d="M-9-5L8-7L10 5L-6 8Z"/></g>`, [{ opacity: 0, transform: `translate(${x}px,${y}px) scale(.4)` }, { opacity: 1, transform: `translate(${x + dx * 0.35}px,${y + dy * 0.35}px) rotate(${turn / 2}deg)`, offset: 0.2 }, { opacity: 0, transform: `translate(${x + dx}px,${y + dy + 46}px) rotate(${turn}deg) scale(.7)` }], { duration: 1050, delay: delay + 360, easing: 'cubic-bezier(.15,.7,.4,1)' });
      } else if (k) k.firstElementChild.animate(shake.map((d) => ({ transform: `translateX(${d}px)` })), { duration: 420, delay: delay + 120 });
    }
    // Dải chữ nằm giữa sông, không che cung tướng nào.
    const band = mate ? `<g><g class="band big"><rect x="-470" y="-92" width="940" height="184"/><path d="M-470-80H470M-470 80H470"/><text y="16">CHIẾU HẾT</text><text class="who" y="62">${by === 'w' ? 'Đỏ' : 'Đen'} thắng</text></g></g>`
      : '<g><g class="band"><rect x="-246" y="-46" width="492" height="92" rx="46"/><text y="17">Chiếu tướng!</text></g></g>';
    const at = 'translate(450px,505px)', big = mate ? 'scale(1,.05)' : 'scale(.6)';
    put(band, calm ? show.map((f) => ({ ...f, transform: at })) : [{ opacity: 0, transform: `${at} ${big}` }, { opacity: 1, transform: `${at} scale(${mate ? 1 : 1.08})`, offset: 0.12 }, { opacity: 1, transform: `${at} scale(1)`, offset: 0.2 }, { opacity: 1, transform: `${at} scale(1)`, offset: 0.82 }, { opacity: 0, transform: `${at} scale(1)` }], { delay: delay + (mate ? 420 : 80) });
  }
  /* Phế quân: khoanh quân được đem bỏ, và hiện dải chữ ở giữa sông (quân đứng gần sông thì dải chữ nhích sang bên).
     Đứng đủ lâu cho người xem kịp nhận ra. Mức "nhẹ" chỉ hiện rồi mờ, mức "tắt" thì không hiện trên bàn. */
  offer(s, text, sub, delay) {
    if (Board.motion === 'off') return;
    const calm = Board.motion === 'calm', fx = this.layer('fx'), [x, y] = this.xy(s), mid = Math.abs(y - 505) > 160 ? 505 : y < 505 ? 690 : 320;
    const put = (html, frames, opt = {}) => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.innerHTML = html;
      const e = t.firstElementChild; fx.append(e);
      e.animate(frames, { duration: Board.offerMs, delay, fill: 'both', ...opt }).onfinish = () => e.remove();
    };
    const show = [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }];
    put(`<circle class="given" cx="${x}" cy="${y}" r="56"/>`, show);
    if (!calm) for (let i = 0; i < 3; i++) put(`<circle class="given" cx="${x}" cy="${y}" r="56"/>`, [{ opacity: 0.9, r: '54px' }, { opacity: 0, r: '112px' }], { duration: 760, delay: delay + 120 + i * 620, easing: 'ease-out' });
    const at = `translate(450px,${mid}px)`;
    put(`<g><g class="band gift"><rect x="-290" y="-72" width="580" height="144" rx="30"/><text y="2">${text}</text><text class="who" y="46">${sub}</text></g></g>`,
      calm ? show.map((f) => ({ ...f, transform: at })) : [{ opacity: 0, transform: `${at} scale(.7)` }, { opacity: 1, transform: `${at} scale(1.05)`, offset: 0.07 }, { opacity: 1, transform: `${at} scale(1)`, offset: 0.12 }, { opacity: 1, transform: `${at} scale(1)`, offset: 0.9 }, { opacity: 0, transform: `${at} scale(1)` }]);
  }
  // Chiếu tướng: hai tiếng mõ cao dần. Chiếu hết: một tiếng cồng trầm ngân dài.
  static chime(mate) {
    try {
      const a = Board.audio = Board.audio || new AudioContext(), t = a.currentTime + 0.5;
      for (const [f, v, at, long, kind] of mate ? [[98, 0.34, 0.3, 2.2, 'sine'], [147.5, 0.16, 0.3, 1.8, 'sine'], [233, 0.1, 0.3, 1.3, 'sine'], [392, 0.05, 0.3, 0.7, 'triangle']] : [[587, 0.2, 0, 0.2, 'triangle'], [880, 0.2, 0.13, 0.3, 'triangle']]) {
        const o = a.createOscillator(), g = a.createGain(); o.type = kind; o.frequency.setValueAtTime(f, t + at);
        if (mate) o.frequency.exponentialRampToValueAtTime(f * 0.97, t + at + long);
        g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(v, t + at + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + at + long);
        o.connect(g).connect(a.destination); o.start(t + at); o.stop(t + at + long + 0.05);
      }
    } catch { /* trình duyệt chặn âm thanh */ }
  }
  // Tiếng gỗ gõ nhẹ, tự tổng hợp nên không cần tệp âm thanh.
  static knock(hard) {
    try {
      const a = Board.audio = Board.audio || new AudioContext();
      if (a.state === 'suspended') a.resume();
      const t = a.currentTime + 0.28;
      for (const [f, v] of [[hard ? 210 : 320, 0.35], [hard ? 540 : 860, 0.12]]) {
        const o = a.createOscillator(), g = a.createGain();
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.09);
        g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + (hard ? 0.16 : 0.1));
        o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.2);
      }
    } catch { /* trình duyệt chặn âm thanh */ }
  }

  drawSketch() {
    this.layer('sketch').innerHTML = this.sketch.map(({ from, to }) => {
      const [x1, y1] = this.xy(from), [x2, y2] = this.xy(to);
      if (from === to) return `<circle cx="${x1}" cy="${y1}" r="50"/>`;
      const k = 1 - 22 / Math.hypot(x2 - x1, y2 - y1);
      return `<line x1="${x1}" y1="${y1}" x2="${x1 + (x2 - x1) * k}" y2="${y1 + (y2 - y1) * k}" marker-end="url(#tip2)"/>`;
    }).join('');
  }

  drawCursor() {
    const [x, y] = this.xy(this.cursor);
    this.layer('cursor').innerHTML = `<rect x="${x - 48}" y="${y - 48}" width="96" height="96" rx="10"/>`;
  }
}
Board.frame = '-20 -69.5 940 1149'; // phần được nhìn thấy; js/size.js bớt viền trên điện thoại
Board.offerMs = 2800; // dải chữ báo phế quân đứng bao lâu
/* Hình trên quân, tự vẽ cho trang này, khung 100 x 100 quanh gốc toạ độ. Phần đặc mang màu chữ, lớp "cut" mang màu mặt quân. */
Board.icons = (() => {
  const wheel = (x, y, r, w) => `<circle class="line" cx="${x}" cy="${y}" r="${r}" stroke-width="${w}"/><circle cx="${x}" cy="${y}" r="${r * 0.27}"/><path class="line" stroke-width="${w * 0.62}" d="${[0, 1, 2, 3].map((i) => { const a = Math.PI * i / 4 + 0.39, c = Math.cos(a) * r, s = Math.sin(a) * r; return `M${(x - c).toFixed(1)} ${(y - s).toFixed(1)}L${(x + c).toFixed(1)} ${(y + s).toFixed(1)}`; }).join('')}"/>`;
  return {
    // Tướng: mũ trụ có ngù, giáp che má, râu
    K: '<path d="M0-53C5-49 6-44 3.5-40H-3.5C-6-44-5-49 0-53ZM-27-10C-27-31-14-40 0-40S27-31 27-10Z"/><rect x="-33" y="-8" width="66" height="10" rx="4"/><path d="M-31 5H-17C-18 18-13 27-13 41C-28 37-36 24-31 5ZM31 5H17C18 18 13 27 13 41C28 37 36 24 31 5Z"/><path d="M-11 8.5L-3.5 11V14.5L-11 12ZM11 8.5L3.5 11V14.5L11 12ZM-9 24Q0 19.500 9 24L6 39L0 47L-6 39Z"/><path class="cut" d="M0-31L6-22L0-13L-6-22Z"/>',
    // Sĩ: quan văn đội mũ cánh chuồn
    A: '<path d="M-14-25C-16-52 16-52 14-25ZM-22-5C-24-22-14-26 0-26S24-22 22-5Z"/><path d="M-21-9C-27-20-44-25-50-19C-54-14-40-5-21-5ZM21-9C27-20 44-25 50-19C54-14 40-5 21-5Z"/><path d="M-16-1H16V7C16 19 8 25 0 25S-16 19-16 7Z"/><path d="M-37 48C-37 32-26 26-14 25L0 42L14 25C26 26 37 32 37 48Z"/><path class="cutline" stroke-width="3.4" d="M-18-23Q0-29 18-23"/><path class="cut" d="M-3.500 41H3.500V49H-3.500Z"/>',
    // Tượng: đầu voi nhìn thẳng
    B: '<path d="M-19-27C-33-41-50-29-49-9C-48 9-35 20-22 13ZM19-27C33-41 50-29 49-9C48 9 35 20 22 13Z"/><path d="M0-40C15-40 23-30 22-14C21-2 16 5 11 10C10 18 9 24 11 30C13 35 18 34 19 29L28 30C28 42 20 48 12 47C1 46-6 36-7 24C-7 18-9 13-11 10C-16 5-21-2-22-14C-23-30-15-40 0-40Z"/><path d="M-14 14C-16 24-21 29-28 30C-24 36-14 34-10 25Z"/><path class="cutline" stroke-width="3.6" d="M-21-24C-26-13-25 2-17 9M21-24C26-13 25 2 17 9M-5 17H8M-5 25H8"/><circle class="cut" cx="-10" cy="-12" r="3.4"/><circle class="cut" cx="10" cy="-12" r="3.4"/>',
    // Mã: đầu ngựa nhìn nghiêng
    N: '<path d="M-24 46C-24 30-3 24-3 7C-10 14-19 14-25 20C-31 26-43 22-43 12C-43 3-32-6-28-18C-25-28-17-33-9-35L-9-49L3-38C27-34 40-12 39 14C38 28 35 38 33 46Z"/><path class="cutline" stroke-width="4" d="M7-27C22-20 28-2 25 20M-38 16C-34 17-31 15-29 13"/><circle class="cut" cx="-15" cy="-15" r="3.6"/>',
    // Xe: chiến xa có lọng
    R: `<path d="M-43-24C-34-52 22-52 31-24Z"/><path class="line" stroke-width="5" d="M-6-26V2"/><path d="M-41-9H-33V-3H20C24-3 25-7 25-13H32C33-2 30 7 22 7H-41Z"/><path class="line" stroke-width="5" d="M24 3C34 4 40 0 48-6"/><circle class="cut" cx="-9" cy="23" r="28"/>${wheel(-9, 23, 21.5, 6)}<path class="cutline" stroke-width="3" d="M-25-26C-22-36-15-41-6-44C3-41 10-36 13-26"/>`,
    // Pháo: thần công trên bánh xe
    C: `<g transform="rotate(-20)"><path d="M-38-13C-30-16-22-15-14-14L28-10V10L-14 14C-22 15-30 16-38 13C-43 8-43-8-38-13Z"/><rect x="30" y="-14" width="10" height="28" rx="3.500"/><circle cx="-47" cy="0" r="5.500"/><path class="cutline" stroke-width="3.6" d="M-24-16V16M6-13V13"/></g><path class="line" stroke-width="8" d="M-6 21L-42 40"/><circle class="cut" cx="0" cy="21" r="26.500"/>${wheel(0, 21, 20, 6)}`,
    // Tốt: lính đội nón
    P: '<path d="M0-46C3-46 4-44 6-42L41-10C44-7 42-3 38-2C16 4-16 4-38-2C-42-3-44-7-41-10L-6-42C-4-44-3-46 0-46Z"/><path d="M-17 7Q0 9.500 17 7C17 20 10 27 0 27S-17 20-17 7Z"/><path d="M-35 48C-35 33-24 28-13 27C-6 34 6 34 13 27C24 28 35 33 35 48Z"/><path class="cutline" stroke-width="3.2" d="M-22-16Q0-9 22-16"/>',
  };
})();
/* Nét chữ: sinh bởi tools/make-board-art.py từ Noto Serif CJK Bold (SIL OFL 1.1), khung 100 x 100 quanh gốc toạ độ. */
Board.strokes = {"帥":"M11.2-46.8L11.2-25.6L4.5-25.6L-7.6-30.3L-7.6 30.9L-5.8 30.9C-0.3 30.9 3 28.3 3 27.6L3-22.8L11.2-22.8L11.2 48L13.5 48C17.7 48 22.6 45.2 22.6 43.9L22.6-22.8L31.1-22.8L31.1 17.1C31.1 18.3 30.8 18.9 29.5 18.9C28.2 18.9 23 18.6 23 18.6L23 20C26.1 20.6 27.5 21.7 28.4 23.3C29.3 24.9 29.5 27.7 29.6 31.2C40.7 30.2 42.1 25.9 42.1 18.4L42.1-21.1C43.9-21.5 45.4-22.4 45.9-23.1L35-31.3L30.1-25.6L22.6-25.6L22.6-42.4C25.4-42.8 26.1-43.8 26.3-45.2L11.2-46.8ZM-35.3-28.1L-24.5-28.1L-24.5-9.1L-35.3-9.1L-35.3-28.1ZM-34.4-48C-34.5-43.1-34.9-36.2-35.3-31.5L-45.9-35.6L-45.9 45.5L-43.9 45.5C-38.6 45.5-35.3 43-35.3 42.2L-35.3 35.5L-24.1 35.5L-24.1 42.1L-22.3 42.1C-18.9 42.1-13.6 40.1-13.5 39.3L-13.5 12.6C-11.5 12.2-10.2 11.4-9.6 10.6L-20.1 2.7L-25.1 8L-35.3 8L-35.3-6.2L-24.5-6.2L-24.5-1.1L-22.7-1.1C-19.2-1.1-14-3.1-13.9-3.8L-13.9-26.5C-11.9-26.9-10.6-27.7-10-28.4L-20.5-36.4L-25.5-31L-30.7-31C-28.3-34.5-24.9-39.4-22.7-42.8C-20.5-42.9-19.1-43.8-18.8-45.4L-34.4-48ZM-35.3 11L-24.1 11L-24.1 32.6L-35.3 32.6L-35.3 11Z","仕":"M4.9-45.7L4.9-11.9L-20.3-11.9L-19.5-9.1L4.9-9.1L4.9 39.2L-17.5 39.2L-16.7 42.2L43.4 42.2C44.8 42.2 45.9 41.7 46.2 40.5C41.6 36.3 33.8 30.4 33.8 30.4L26.9 39.2L17.6 39.2L17.6-9.1L45.2-9.1C46.6-9.1 47.7-9.6 48-10.7C43.4-14.8 35.8-20.7 35.8-20.7L29.1-11.9L17.6-11.9L17.6-41.3C20.2-41.7 21-42.7 21.2-44.2L4.9-45.7ZM-26.8-47.2C-31.1-27.6-39.6-7.5-48 5.1L-46.8 5.9C-42.7 2.7-38.8-1-35.2-5L-35.2 47.2L-33 47.2C-28.3 47.2-23.4 44.7-23.2 43.8L-23.2-15.5C-21.3-15.9-20.5-16.6-20.1-17.5L-24.8-19.2C-20.9-25.4-17.5-32.5-14.6-40.1C-12.2-40-11-40.9-10.5-42.2L-26.8-47.2Z","相":"M9.3-12.4L31.8-12.4L31.8 8.8L9.3 8.8L9.3-12.4ZM9.3-15.2L9.3-36.2L31.8-36.2L31.8-15.2L9.3-15.2ZM9.3 11.7L31.8 11.7L31.8 33.7L9.3 33.7L9.3 11.7ZM-2.4-39L-2.4 47L-0.5 47C4.8 47 9.3 44.1 9.3 42.5L9.3 36.6L31.8 36.6L31.8 46.5L33.7 46.5C38.1 46.5 43.7 43.7 43.8 42.8L43.8-34.1C46-34.6 47.3-35.4 48-36.3L36.6-45.5L30.8-39L9.8-39L-2.4-44.2L-2.4-39ZM-31.1-47.7L-31.1-22.7L-45.7-22.7L-44.8-19.8L-32.5-19.8C-35.3-4.8-40.5 11.3-48 22.8L-46.7 23.9C-40.6 18.5-35.4 12.3-31.1 5.4L-31.1 47.7L-28.7 47.7C-24.4 47.7-19.5 45.3-19.5 44.3L-19.5-8.5C-16.7-4.1-14.1 1.8-13.5 6.8C-4.8 14.2 5-3-19.5-10.9L-19.5-19.8L-6.3-19.8C-4.9-19.8-3.9-20.3-3.6-21.5C-6.8-25.1-12.6-30.7-12.6-30.7L-17.8-22.7L-19.5-22.7L-19.5-43.3C-16.7-43.7-16-44.7-15.8-46.2L-31.1-47.7Z","俥":"M-15.8-18.9L-15.8 19.4L-14.1 19.4C-9.3 19.4-4.3 16.9-4.3 15.8L-4.3 12.9L6.2 12.9L6.2 26L-19.8 26L-19 28.8L6.2 28.8L6.2 46.6L8.4 46.6C12.9 46.6 18 43.7 18 42.4L18 28.8L45.2 28.8C46.7 28.8 47.8 28.3 48 27.3C43.6 23.2 36.2 17.6 36.2 17.6L29.8 26L18 26L18 12.9L29.1 12.9L29.1 17.8L30.9 17.8C35 17.8 40.6 15.4 40.7 14.6L40.7-14.2C42.7-14.6 44.1-15.5 44.7-16.3L33.4-24.9L28-18.9L18-18.9L18-28.7L43.8-28.7C45.3-28.7 46.3-29.2 46.6-30.2C42.2-34.1 35.2-39.7 35.2-39.7L28.9-31.4L18-31.4L18-41.8C20.6-42.1 21.3-43.1 21.6-44.6L6.2-46.1L6.2-31.4L-17.7-31.4L-16.9-28.7L6.2-28.7L6.2-18.9L-3.7-18.9L-15.8-23.7L-15.8-18.9ZM6.2-1.7L6.2 10.1L-4.3 10.1L-4.3-1.7L6.2-1.7ZM6.2-4.6L-4.3-4.6L-4.3-16.1L6.2-16.1L6.2-4.6ZM18-1.7L29.1-1.7L29.1 10.1L18 10.1L18-1.7ZM18-4.6L18-16.1L29.1-16.1L29.1-4.6L18-4.6ZM-27.9-46.6C-31.8-27.5-40-7.9-48 4.5L-46.8 5.3C-42.6 2-38.7-1.8-35-6.1L-35 46.5L-32.8 46.5C-28.3 46.5-23.5 44-23.3 43.1L-23.3-15.2C-21.4-15.6-20.6-16.3-20.3-17.2L-25.7-19C-21.9-25.3-18.6-32.1-15.8-39.7C-13.6-39.6-12.3-40.5-11.8-41.8L-27.9-46.6Z","炮":"M-46.4-30.3L-47.7-29.9C-45.4-22.3-43.2-12.3-43.7-4C-35.5 4.9-25.9-13.6-46.4-30.3ZM-18.2-45.6L-32.5-46.9C-32.5-0.8-29.7 27.1-48 46.3L-46.9 47.8C-33.7 39.7-27.5 29-24.6 15C-21.5 20.5-18.6 27.2-17.7 33C-8.5 41.1 0.6 22.5-23.8 11.1C-23 5.9-22.5 0.2-22.3-6C-16.1-11.4-9.8-18.8-6.7-23.1L-6.5-23.1C-9-15.3-11.9-7.4-15.3-1L-14.2-0.2C-10.8-3.5-7.7-7.2-4.8-11.1L-4.8 33.8C-4.8 42.3-1.6 44.2 9.5 44.2L22.8 44.2C43.2 44.2 48 42.1 48 37.4C48 35.3 47.1 34.1 43.8 32.9L43.5 17.4L42.4 17.4C40.3 24.7 38.7 30.3 37.5 32.3C36.8 33.4 36.1 33.8 34.5 33.9C32.6 34.1 28.6 34.2 23.6 34.2L11 34.2C6.5 34.2 5.4 33.4 5.4 31.2L5.4 8.7L14.9 8.7L14.9 12.8L16.5 12.8C19.8 12.8 24.5 10.9 24.6 10.2L24.6-11.8C26.5-12.2 27.8-13 28.4-13.7L18.6-21L14-16.1L6.8-16.1L0.1-18.7C1.9-21.6 3.5-24.6 5-27.5L31.8-27.5C31.2-1.1 30.1 12.2 27.2 14.8C26.3 15.7 25.6 15.9 24 15.8C22 15.8 16.7 15.5 13.4 15.3L13.4 16.7C17 17.4 19.9 18.4 21.3 20C22.6 21.4 22.9 23.2 22.9 26.1C28.1 26.1 32.3 25.5 35.2 22.5C40 17.9 41.4 5.8 42.2-25.9C44.3-26.1 45.6-26.8 46.3-27.7L36.4-36.1L30.8-30.4L6.5-30.4C8.4-34.3 10-38.1 11.3-41.5C13.9-41.6 14.7-42.4 15-43.6L-0.5-47.8C-1.5-41.8-3.2-33.9-5.6-26L-15.6-31C-16.7-26.6-19.5-18.4-22.1-11.4C-21.9-20.7-22-31.1-21.9-42.7C-19.6-43.1-18.4-44-18.2-45.6ZM5.4-13.3L14.9-13.3L14.9 5.8L5.4 5.8L5.4-13.3Z","兵":"M5.9 18.3L5.1 19.3C14.3 24.7 26.1 34.7 31.4 43C44.3 48 47.7 23 5.9 18.3ZM-18.3 15.4C-23.7 24.4-35.1 35.8-47 42.7L-46.2 43.9C-31.2 39.9-17.3 32.1-9.1 24.3C-6.9 24.8-6 24.3-5.4 23.4L-18.3 15.4ZM7.8 11.2L-16.9 11.2L-16.9-15.9L7.8-15.9L7.8 11.2ZM17.7-48C10-44.1-3.9-39.1-16.8-35.5L-28.2-39.7L-28.2 11.2L-47.7 11.2L-46.9 14L41.3 14C42.7 14 43.8 13.5 44.1 12.4C39.6 8.6 32.1 2.9 32.1 2.9L25.5 11.2L19.4 11.2L19.4-15.9L37.2-15.9C38.6-15.9 39.7-16.4 40-17.5C35.6-21.3 28.3-26.8 28.3-26.8L21.9-18.7L-16.9-18.7L-16.9-32.3C-2.5-33.3 12.5-35.5 22.6-37.7C25.6-36.6 27.8-36.7 28.8-37.6L17.7-48Z","將":"M-6.6 10.1L-7.5 10.7C-3.7 15 0.1 21.8 0.7 27.6C10.3 35.1 19.8 15.6-6.6 10.1ZM-12.9-16.1L-7.6-5.9C-6.6-6.2-5.8-7.2-5.4-8.5C1.2-13.1 6-17 9-19.4L8.8-20.7C0.2-18.6-8.9-16.7-12.9-16.1ZM-10.5-45.3L-25.3-46.8L-25.3-13.9L-32.8-13.9L-32.8-36C-30.1-36.4-29.2-37.2-29-38.3L-43.2-39.7L-43.2-14.8C-44.2-14-45.1-13.1-45.7-12.3L-35.1-7.3L-32.2-11L-25.3-11L-25.3 1.8L-48 1.8L-47.1 4.6L-40.8 4.6C-40.8 19.6-40.8 33.5-47.9 45L-46.6 46.4C-32.9 36.3-30.8 21.5-30.3 4.6L-25.3 4.6L-25.3 47.2L-23.2 47.2C-19 47.2-14.3 44.5-14.3 43.3L-14.3-42.5C-11.5-42.9-10.7-43.9-10.5-45.3ZM21.3-43.2L5.7-47.2C2.3-38.1-5.2-26.9-12.3-20.9L-11.4-19.8C-6.4-22-1.3-25.1 3.4-28.6C7-25.8 10.7-21.6 12.1-17.9C13.4-17.3 14.7-17.1 15.7-17.2C7.9-10.1-1.7-4.1-13 0.6L-12.2 1.9C14.3-3.9 30.9-15.7 41.9-31.6C44.4-31.8 45.9-32.2 46.6-33.1L35.6-42.2L29.9-36.5L12.4-36.5C14.3-38.3 15.9-40.1 17.4-41.9C20.1-41.7 20.9-42.2 21.3-43.2ZM9.5-33.6L29.2-33.6C26.4-29.2 23.3-25 19.7-21.2C20.2-24.8 16.7-29.7 5.9-30.5L9.5-33.6ZM38.8-4.6L33.6 3.9L31.6 3.9L31.6-6.2C33.9-6.5 34.9-7.4 35.1-8.9L20.3-10.2L20.3 3.9L-12.5 3.9L-11.7 6.8L20.3 6.8L20.3 33C20.3 34.4 19.7 35 18 35C15.6 35 3.2 34.1 3.2 34.1L3.2 35.5C8.9 36.4 11.4 37.7 13.2 39.4C15 41.1 15.7 43.6 16.1 47.1C29.8 45.9 31.6 41.5 31.6 33.6L31.6 6.8L45.4 6.8C46.7 6.8 47.8 6.3 48 5.2C44.9 1.3 38.8-4.6 38.8-4.6Z","士":"M-42.3 42.1L-41.5 45.1L40.1 45.1C41.7 45.1 42.8 44.6 43.1 43.4C38.1 39 29.6 32.6 29.6 32.6L22.1 42.1L6.5 42.1L6.5-5.6L45-5.6C46.6-5.6 47.7-6.2 48-7.3C43-11.7 34.5-18 34.5-18L27.2-8.5L6.5-8.5L6.5-40.5C9.3-41 10-42 10.3-43.4L-6.9-45.1L-6.9-8.5L-48-8.5L-47.1-5.6L-6.9-5.6L-6.9 42.1L-42.3 42.1Z","象":"M-4.5-9.1L-22.5-9.1L-22.5-21.7L-4.5-21.7L-4.5-9.1ZM6.7-9.1L6.7-21.7L24.7-21.7L24.7-9.1L6.7-9.1ZM-0.4-24.6L-21.1-24.6L-24.2-25.7C-20.5-28.4-17.2-31.3-14.1-34L7.3-34C5.1-31 2.2-27.3-0.4-24.6ZM35.7 3.8L27.2-2.7C31-2.9 36.5-5 36.5-5.7L36.5-19.9C38.4-20.3 39.7-21.1 40.3-22L29-30.3L23.7-24.6L3.4-24.6C9.3-26.8 15.3-30 19.9-32.7C22-32.7 23.2-33 24-33.8L13.8-42.8L7.9-36.9L-11.1-36.9C-9.2-38.8-7.4-40.7-5.8-42.6C-2.7-42.8-1.3-43.4-1-44.6L-17.7-48C-22.8-37.7-34.3-23.3-47-14.5L-46.1-13.5C-42-15.1-38-17.1-34.1-19.3L-34.1-0.9L-32-0.9C-26-0.9-22.5-3.6-22.5-4.4L-22.5-6.2L-10.8-6.2C-18.9 0.8-30.8 7.6-44.1 11.7L-43.5 13.1C-28.5 10.6-14.5 6.4-3.8 0.4L-3.7 0.6C-12.5 10.4-29.2 20.5-44.6 25.7L-44.1 27.3C-28.4 24.4-11.5 18.2 0 11.2L0.2 12.3C-9.7 24.2-28.5 35.2-46.8 40.5L-46.2 42.1C-29.1 39.5-11.6 33.4 1 25.8C0.6 30.3-0.6 33.9-2.2 35.6C-3 36.4-4 36.6-5.2 36.6C-7.8 36.6-15 36.2-19.2 35.7L-19.1 37.1C-15.1 38-12.2 39.3-10.8 40.6C-9.5 42.2-8.7 44.6-8.6 48C-1.4 48 3.6 47.1 6.5 44.1C12.7 38.2 14.4 24.4 8.6 11.5L12.9 10.5C17.2 26.6 25.4 36.1 37.7 43C39.2 37.4 42.4 33.8 46.9 32.7L47 31.7C34 28.1 21.2 21.8 15 9.9C21.2 8.2 27.4 6.2 31.9 4.5C34.1 5.1 35 4.7 35.7 3.8ZM5.8-6.2L24.7-6.2L24.7-4.5L24.1-5C20.4-1.2 13.5 4.4 7.1 8.8C5.2 5.2 2.6 1.7-0.7-1.4C1.6-2.9 3.9-4.5 5.8-6.2Z","馬":"M-34.4 15.6C-34 22.1-38.3 27.7-42.2 29.9C-45.5 31.5-48 34.5-46.8 38.4C-45.3 42.5-40.3 43.6-36.7 41.5C-31.3 38.3-27.5 28.9-33.1 15.5L-34.4 15.6ZM-21.4 15.7L-22.7 16C-21.4 21.9-21.1 29.6-22.7 36.3C-15.2 46.2-2 29.5-21.4 15.7ZM-7.8 15.1L-8.8 15.7C-5.8 20.5-3.1 27.8-3.2 33.9C5.7 42 16.2 23.9-7.8 15.1ZM6.7 13.5L5.8 14.2C9.9 17.6 14.5 23.4 15.7 28.5C25.4 34.3 32.3 15.3 6.7 13.5ZM-20.5-36.5L-3.5-36.5L-3.5-24.2L-20.5-24.2L-20.5-36.5ZM-32.5-39.4L-32.5 14.9L-30.3 14.9C-24.2 14.9-20.5 12.2-20.5 11.3L-20.5 9L32 9C30.6 23.3 28.3 32.8 25.6 34.9C24.6 35.6 23.7 35.8 22.1 35.8C19.7 35.8 12.3 35.3 7.7 34.9L7.7 36.4C12.2 37.2 16 38.5 17.9 40.3C19.5 42 19.9 44.3 19.9 47.5C26.2 47.5 30.4 46.7 33.8 44.2C39.2 40.3 42.2 29.7 43.8 10.9C46 10.7 47.2 10 48 9.2L37.3 0.2L31 6.1L8.4 6.1L8.4-6.1L35-6.1C36.5-6.1 37.6-6.6 37.9-7.8C33.5-11.5 26.3-16.7 26.3-16.7L20.1-9L8.4-9L8.4-21.3L34.9-21.3C36.5-21.3 37.5-21.9 37.8-23C33.5-26.7 26.3-31.9 26.3-31.9L20.1-24.2L8.4-24.2L8.4-36.5L37.6-36.5C39-36.5 40.2-37 40.5-38.1C35.9-42 28.5-47.5 28.5-47.5L22-39.4L-19.1-39.4L-32.5-44.4L-32.5-39.4ZM-20.5-21.3L-3.5-21.3L-3.5-9L-20.5-9L-20.5-21.3ZM-20.5-6.1L-3.5-6.1L-3.5 6.1L-20.5 6.1L-20.5-6.1Z","車":"M-35.6-21.1L-35.6 21.1L-33.7 21.1C-28.7 21.1-23.5 18.4-23.5 17.2L-23.5 14.1L-6.7 14.1L-6.7 26.4L-47.8 26.4L-47 29.3L-6.7 29.3L-6.7 48L-4.2 48C0.5 48 5.7 45.5 5.7 44.4L5.7 29.3L44.9 29.3C46.4 29.3 47.5 28.8 47.8 27.6C42.8 23.4 34.8 17.6 34.8 17.6L27.7 26.4L5.7 26.4L5.7 14.1L23 14.1L23 18.2L25 18.2C29.2 18.2 35.1 15.6 35.2 14.7L35.2-16.2C37.3-16.6 38.6-17.5 39.4-18.3L27.6-27.3L22-21.1L5.7-21.1L5.7-31.5L41.9-31.5C43.4-31.5 44.6-32 44.9-33.2C40-37.3 31.9-43.1 31.9-43.1L24.8-34.4L5.7-34.4L5.7-43.4C8.4-43.8 9.3-44.9 9.5-46.4L-6.7-48L-6.7-34.4L-44.6-34.4L-43.8-31.5L-6.7-31.5L-6.7-21.1L-22.7-21.1L-35.6-26.2L-35.6-21.1ZM-6.7-18.2L-6.7-5.3L-23.5-5.3L-23.5-18.2L-6.7-18.2ZM5.7-18.2L23-18.2L23-5.3L5.7-5.3L5.7-18.2ZM-6.7 11.2L-23.5 11.2L-23.5-2.4L-6.7-2.4L-6.7 11.2ZM5.7 11.2L5.7-2.4L23-2.4L23 11.2L5.7 11.2Z","砲":"M-15.1-41.8L-20.8-34.4L-47.2-34.4L-46.4-31.5L-34.4-31.5C-36.8-14.6-41.2 5-48 18.9L-46.6 19.9C-43.7 16.5-40.9 12.7-38.4 8.9L-38.4 43.4L-36.7 43.4C-31.6 43.4-28.6 41.1-28.6 40.4L-28.6 32.6L-20 32.6L-20 38.8L-18.4 38.8C-15 38.8-10.1 36.7-10 36L-10-1.8C-8.1-2.2-6.8-3-6.2-3.7L-9.1-6C-7.3-7.9-5.5-9.9-3.9-12L-3.9 35.7C-3.9 44.1-0.8 46 10.2 46L23.3 46C43.2 46 48 43.9 48 39.2C48 37.1 47.2 35.9 43.9 34.7L43.6 17.9L42.4 17.9C40.4 25.6 38.7 31.9 37.5 34C36.8 35.2 36.2 35.6 34.6 35.8C32.8 35.9 28.9 36 24.1 36L11.8 36C7.3 36 6.5 35.3 6.5 33.1L6.5 9.6L15.1 9.6L15.1 14.2L16.7 14.2C19.8 14.2 24.7 12.4 24.8 11.8L24.8-8.6C26.6-8.9 27.9-9.7 28.5-10.4L18.7-17.9L14.1-12.8L7.8-12.8L-0.8-16.3C1.2-19.1 3-22 4.7-24.8L31.9-24.8C31.3 0.5 30.2 13.1 27.6 15.6C26.8 16.5 25.9 16.8 24.3 16.8C22.4 16.8 17.1 16.4 13.9 16.1L13.8 17.5C17.4 18.3 20.1 19.3 21.7 20.9C23 22.2 23.3 24.1 23.3 26.9C28.4 26.9 32.6 26.2 35.6 23.4C40.2 19 41.6 7.4 42.3-23.2C44.5-23.5 45.8-24.1 46.5-25L36.6-33.4L30.9-27.8L6.3-27.8C8.5-31.9 10.4-35.9 12-39.5C14.5-39.6 15.3-40.4 15.7-41.5L0.2-46C-1.5-35.6-5.7-19.6-11.3-7.6L-16.2-11.4L-21-6.2L-27.3-6.2L-29.9-7.2C-26.7-14.7-24.3-22.9-22.8-31.5L-7.2-31.5C-5.8-31.5-4.7-32-4.5-33.1C-8.4-36.6-15.1-41.8-15.1-41.8ZM6.5-10L15.1-10L15.1 6.7L6.5 6.7L6.5-10ZM-28.6 29.7L-28.6-3.3L-20-3.3L-20 29.7L-28.6 29.7Z","卒":"M-9.9-47.8L-10.6-47.2C-7.5-43.8-4.5-38.1-4.2-32.9C6.3-24.8 17.4-45.1-9.9-47.8ZM31.5-39.3L24.5-30.7L-44.3-30.7L-43.5-27.7L41.4-27.7C42.9-27.7 44-28.2 44.2-29.3C39.5-33.5 31.5-39.3 31.5-39.3ZM29-21.2L14.3-27C12.3-17.5 7-4.3-0.2 4.1L0.7 5.2C7.3 1.8 13-3.2 17.5-8.5C21.6-4 25.3 1.6 26.9 6.6C37.2 12.8 44.3-5.4 20.4-12.2C22.3-14.7 23.9-17.1 25.2-19.6C27.7-19.5 28.6-20.1 29-21.2ZM-10.4-21.7L-24.9-27.2C-27.3-14.9-33.6 0.7-43.8 10.6L-42.9 11.7C-32.8 6.7-25.3-1.3-19.9-9.5C-17.2-5.7-14.7-1-14.2 3.6C-4.5 11.2 5.6-7-18.2-12.4C-16.7-15-15.4-17.5-14.2-20.1C-11.8-19.9-10.9-20.7-10.4-21.7ZM34.9 6.6L27.8 15.5L5.6 15.5L5.6 9.3C8.3 8.9 9.2 7.9 9.4 6.6L-6.8 5L-6.8 15.5L-48 15.5L-47.2 18.5L-6.8 18.5L-6.8 47.8L-4.6 47.8C0.2 47.8 5.6 45.8 5.6 45L5.6 18.5L45.1 18.5C46.6 18.5 47.7 17.9 48 16.8C43 12.6 34.9 6.6 34.9 6.6Z","帅":"M-9.9-45.8L-25-47.2C-25 3.5-21.7 29.4-46.4 46.5L-45.4 48C-10.7 33.5-14 7.9-13.7-42.9C-11.3-43.3-10.1-44.2-9.9-45.8ZM-28.5-33.3L-43-34.6L-43 24L-41.1 24C-36.9 24-32.2 22-32.2 21L-32.2-30.4C-29.5-30.8-28.7-31.8-28.5-33.3ZM2.9 27.3L2.9-24.4L12.3-24.4L12.3 47.7L14.5 47.7C18.5 47.7 23.2 45 23.2 43.7L23.2-24.4L32.5-24.4L32.5 17.6C32.5 18.7 32.2 19.4 30.8 19.4C29.4 19.4 24.1 18.9 24.1 18.9L24.1 20.4C27.2 21.1 28.6 22.2 29.5 23.8C30.4 25.4 30.7 28.2 30.8 31.6C41.7 30.6 43 26.5 43 18.7L43-23.1C44.7-23.5 46-24.1 46.4-24.8L36.1-32.6L31.5-27.3L23.2-27.3L23.2-43.9C25.7-44.3 26.3-45.3 26.5-46.6L12.3-48L12.3-27.3L3.6-27.3L-7.7-31.9L-7.7 30.9L-5.9 30.9C-1.4 30.9 2.9 28.4 2.9 27.3Z","马":"M12.8 9.8L6.1 18.2L-46.9 18.2L-46.1 21.2L22.2 21.2C23.6 21.2 24.7 20.7 25 19.5C20.4 15.5 12.8 9.8 12.8 9.8ZM-9.1-30.9L-24.8-34.1C-25.3-27.1-27.7-10.6-29.8-1.4C-31.1-0.7-32.3 0.1-33.2 0.9L-21.7 7.6L-17.3 2.2L30.3 2.2C29.3 21 27.7 32.5 25 34.7C24.1 35.4 23.3 35.6 21.5 35.6C19.2 35.6 11.4 35.2 6.4 34.8L6.3 36.2C11.1 37.1 15.3 38.5 17.2 40.4C19.1 42 19.6 44.6 19.6 47.9C26.5 48 30.6 47 34 44.3C39.3 40 41.5 27.9 42.7 4.2C44.9 3.9 46.1 3.2 46.9 2.4L35.8-7L29.4-0.7L24.1-0.7C25.6-11.8 27.2-27.8 27.8-36.8C30-37.1 31.4-37.9 32.1-38.7L19.5-48L14.5-41.7L-38.3-41.7L-37.4-38.8L15.4-38.8C14.7-28.4 13.3-13.1 11.5-0.7L-17.5-0.7C-15.9-8.9-14-21.5-13.1-28.6C-10.5-28.6-9.5-29.7-9.1-30.9Z","车":"M3.2-43.1L-12.8-47.9C-14.3-43.7-16.9-37-20.2-29.8L-45.4-29.8L-44.5-26.8L-21.5-26.8C-25.3-18.5-29.5-10-32.8-4C-34.4-3.3-36.1-2.3-37.2-1.5L-25.5 6.5L-20.5 1.3L-3.5 1.3L-3.5 18.3L-48 18.3L-47.2 21.2L-3.5 21.2L-3.5 47.9L-1.2 47.9C5.2 47.9 9 45.4 9.1 44.7L9.1 21.2L45 21.2C46.5 21.2 47.7 20.7 48 19.6C43 15.5 34.8 9.5 34.8 9.5L27.5 18.3L9.1 18.3L9.1 1.3L36.2 1.3C37.6 1.3 38.7 0.8 39-0.3C34.5-4.4 26.9-10.3 26.9-10.3L20.3-1.6L9.2-1.6L9.2-16.4C11.8-16.8 12.6-17.8 12.8-19.3L-3.4-20.9L-3.4-1.6L-19.8-1.6C-16.4-8.4-11.8-18-7.8-26.8L41.7-26.8C43.1-26.8 44.2-27.3 44.4-28.4C39.6-32.5 31.6-38.3 31.6-38.3L24.6-29.8L-6.4-29.8L-1.3-41.2C1.4-40.8 2.6-41.9 3.2-43.1Z","将":"M-45.3-31.8L-46.3-31.3C-42.9-25.4-39.9-17-40-9.6C-30.6-0.5-19.7-20.6-45.3-31.8ZM-4.7 10.6L-5.7 11.2C-1.6 15.5 2.6 22.2 3.5 28.1C13.5 35.3 22.2 15.2-4.7 10.6ZM-48 14L-40.1 27.8C-38.9 27.1-38.2 25.6-38.2 24.3C-34.4 19.1-31.1 14.2-28.5 9.9L-28.5 47.4L-26.3 47.4C-21.8 47.4-16.8 44.6-16.8 43.1L-16.8-42.7C-14-43.1-13.3-44.3-13.1-45.7L-28.5-47.2L-28.5 3C-35.9 8-43.5 12-48 14ZM19.5-44.3L3.2-47.5C-0.1-36.9-7.3-23.5-14.3-16L-13.4-15.2C-9.5-17.4-5.6-20.1-1.8-23.2C0.1-20.8 1.6-17.6 1.7-14.7C10.2-8.4 18.6-23.1 1.4-26.2C3.6-28.2 5.7-30.3 7.6-32.4L28.7-32.4C19.4-16.9 4.7-5.1-14.9 3.3L-14 4.7C13.3-1.4 30.4-13.8 41.5-30.4C44.2-30.6 45.7-31 46.4-31.9L35.2-41.1L29.4-35.3L10.1-35.3C12.2-37.8 14.1-40.3 15.8-42.7C18.5-42.6 19.2-43.1 19.5-44.3ZM38.9-2.8L33.5 5.9L32.9 5.9L32.9-5C35.3-5.3 36.3-6.1 36.5-7.6L21.6-9L21.6 5.9L-14.1 5.9L-13.3 8.8L21.6 8.8L21.6 33.3C21.6 34.7 21.1 35.3 19.3 35.3C17 35.3 4.4 34.4 4.4 34.4L4.4 35.8C10.2 36.7 12.7 37.9 14.6 39.6C16.3 41.4 17 44 17.4 47.5C31.1 46.3 32.9 41.8 32.9 33.9L32.9 8.8L45.4 8.8C46.8 8.8 47.8 8.3 48 7.2C44.9 3.2 38.9-2.8 38.9-2.8Z"};
