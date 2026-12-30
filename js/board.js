/* Bàn cờ SVG: chỉ vẽ và báo ô được bấm, không biết gì về luật. */
class Board {
  constructor(el, onPick) {
    this.el = el;
    this.onPick = onPick;
    this.flipped = false;
    this.cursor = 85;
    el.innerHTML = `<svg viewBox="0 -45 900 1100" role="img" aria-label="Bàn cờ tướng">
      <defs><marker id="tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z"/></marker><marker id="tip2" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z"/></marker><radialGradient id="shine" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient></defs><g class="grid">${Board.grid()}</g><g class="files"></g><g class="heat"></g><g class="marks"></g><g class="pieces"></g><g class="intent"></g><g class="arrows"></g><g class="sketch"></g><g class="cursor"></g></svg>`;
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
    return `<path d="${d}"/><path class="tick" d="${ticks}"/><rect x="38" y="43" width="824" height="924"/>
      <text x="250" y="522">楚 河</text><text x="650" y="522">漢 界</text>`;
  }

  view(s) { return this.flipped ? 89 - s : s; }
  xy(s) { const v = this.view(s); return [50 + (v % 9) * 100, 55 + Math.floor(v / 9) * 100]; }

  /* state: {board, last:{from,to}, selected, targets[], check, arrows:[{from,to,rank}], animate,
     lines:[{from,to,kind}], rings:[{s,kind}], heat:[[đỏ,đen]…]} ; kind: move, hit, guard, plan, best, loose, net */
  draw(state) {
    const key = state.board.join() + this.flipped;
    if (key !== this.key) { this.key = key; this.sketch = []; }
    const { board, last, selected, targets = [], check, arrows = [] } = state;
    const at = (s) => this.xy(s).join(' ');
    let marks = '';
    if (last) for (const s of [last.from, last.to]) marks += `<circle class="last" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="47"/>`;
    if (check !== undefined && check >= 0) marks += `<circle class="check" cx="${this.xy(check)[0]}" cy="${this.xy(check)[1]}" r="50"/>`;
    this.layer('marks').innerHTML = marks;

    const CH = Board.glyphs || { K: '帥', A: '仕', B: '相', N: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', b: '象', n: '馬', r: '車', c: '砲', p: '卒' };
    let html = '';
    board.forEach((p, s) => {
      if (!p) return;
      html += `<g class="pc ${p < 'a' ? 'red' : 'black'}${s === selected ? ' sel' : ''}" data-s="${s}" transform="translate(${at(s)})"><g>
        <circle class="edge" cy="4" r="43"/><circle class="face" r="42"/><circle class="shine" r="42"/><circle class="ring" r="35"/><text y="17"${CH[p].length > 3 ? ' class="word" textLength="62" lengthAdjust="spacingAndGlyphs"' : CH[p].length > 1 ? ' class="word"' : ''}>${CH[p]}</text></g></g>`;
    });
    for (const s of targets) html += board[s] ? `<circle class="hit" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="46"/>`
      : `<circle class="dot" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="13"/>`;
    this.layer('pieces').innerHTML = html;

    // slide: nước cần trượt, mặc định là nước vừa đi; khi lùi lại thì trượt ngược.
    const slide = state.slide || last, before = this.shown;
    this.shown = board;
    if (state.animate && slide) this.play(slide, state.slide ? '' : before && before[slide.to], CH, check);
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
    this.layer('heat').innerHTML = (state.heat || []).map(([w, b], s) => (w || b ? `<circle class="${w && b ? 'both' : w ? 'wh' : 'bl'}" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="${board[s] ? 50 : 22 + 5 * Math.min(3, Math.max(w, b))}"/>` : '')).join('');
    // Số cột: phía Đỏ đếm 9..1 từ trái sang, phía Đen 1..9
    let files = '';
    for (let c = 0; c < 9; c++) {
      const top = c + 1, bottom = 9 - c;
      files += `<text x="${50 + c * 100}" y="-14">${top}</text><text x="${50 + c * 100}" y="1040">${bottom}</text>`;
    }
    this.layer('files').innerHTML = files;
    this.drawCursor();
    this.drawSketch();
  }

  // Quân nhấc lên, trượt tới rồi đặt xuống; quân bị ăn mờ dần; tướng bị chiếu thì rung.
  play(m, taken, CH, check) {
    if (Board.sound) Board.knock(!!taken);
    if (Board.motion === 'off') return;
    const calm = Board.motion === 'calm'; // chỉ trượt quân, bỏ hiệu ứng phụ
    const layer = this.layer('pieces'), g = layer.querySelector(`[data-s="${m.to}"]`);
    if (!g) return;
    const [x1, y1] = this.xy(m.from), [x2, y2] = this.xy(m.to), ms = Math.min(520, 260 + Math.hypot(x2 - x1, y2 - y1) * 0.35);
    if (taken && !calm) {
      const ghost = g.cloneNode(true);
      ghost.removeAttribute('data-s');
      ghost.setAttribute('class', 'pc ' + (taken < 'a' ? 'red' : 'black'));
      const t = ghost.querySelector('text');
      t.textContent = CH[taken]; t.setAttribute('class', CH[taken].length > 1 ? 'word' : '');
      if (CH[taken].length > 3) t.setAttribute('textLength', 62); else t.removeAttribute('textLength');
      layer.appendChild(ghost);
      ghost.firstElementChild.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'none', offset: 0.55 }, { opacity: 0, transform: 'scale(.4) rotate(35deg)' }], { duration: ms + 160, fill: 'forwards' }).onfinish = () => ghost.remove();
    }
    layer.appendChild(g);
    const d = (k, up) => `translate(${(x1 - x2) * k}px,${(y1 - y2) * k - up}px) scale(${1 + up / 90})`;
    g.firstElementChild.animate([{ transform: d(1, 0) }, { transform: d(0.85, calm ? 0 : 14), offset: 0.2 }, { transform: d(0.1, calm ? 0 : 14), offset: 0.82 }, { transform: 'none' }], { duration: ms, easing: 'ease-in-out' });
    if (calm) return;
    const ring = (s, cls) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), [x, y] = this.xy(s);
      c.setAttribute('class', cls); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 44);
      layer.insertBefore(c, layer.firstChild);
      c.animate([{ opacity: 0, r: '40px' }, { opacity: 0.9, r: '46px', offset: 0.1 }, { opacity: 0, r: '74px' }], { duration: 480, delay: ms, fill: 'both' }).onfinish = () => c.remove();
    };
    ring(m.to, 'wave');
    if (check !== undefined && check >= 0) {
      ring(check, 'wave hot');
      const k = layer.querySelector(`[data-s="${check}"]`);
      if (k) k.firstElementChild.animate([0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, delay: ms });
    }
  }
  // Tiếng gỗ gõ nhẹ, tự tổng hợp nên không cần tệp âm thanh.
  static knock(hard) {
    try {
      const a = Board.audio ||= new AudioContext();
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
