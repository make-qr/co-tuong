/* Bàn cờ SVG: chỉ vẽ và báo ô được bấm, không biết gì về luật. */
class Board {
  constructor(el, onPick) {
    this.el = el;
    this.onPick = onPick;
    this.flipped = false;
    this.cursor = 85;
    el.innerHTML = `<svg viewBox="0 -45 900 1100" role="img" aria-label="Bàn cờ tướng">
      <defs><marker id="tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z"/></marker><marker id="tip2" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z"/></marker></defs>
      <g class="grid">${Board.grid()}</g><g class="files"></g><g class="marks"></g><g class="pieces"></g><g class="arrows"></g><g class="sketch"></g><g class="cursor"></g></svg>`;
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

  /* state: {board, last:{from,to}, selected, targets[], check, arrows:[{from,to,rank}], animate} */
  draw(state) {
    const key = state.board.join() + this.flipped;
    if (key !== this.key) { this.key = key; this.sketch = []; }
    const { board, last, selected, targets = [], check, arrows = [] } = state;
    const at = (s) => this.xy(s).join(' ');
    let marks = '';
    if (last) for (const s of [last.from, last.to]) marks += `<circle class="last" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="47"/>`;
    if (check !== undefined && check >= 0) marks += `<circle class="check" cx="${this.xy(check)[0]}" cy="${this.xy(check)[1]}" r="50"/>`;
    this.layer('marks').innerHTML = marks;

    const CH = { K: '帥', A: '仕', B: '相', N: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', b: '象', n: '馬', r: '車', c: '砲', p: '卒' };
    let html = '';
    board.forEach((p, s) => {
      if (!p) return;
      html += `<g class="pc ${p < 'a' ? 'red' : 'black'}${s === selected ? ' sel' : ''}" data-s="${s}" transform="translate(${at(s)})"><g>
        <circle class="edge" cy="4" r="43"/><circle class="face" r="42"/><circle class="ring" r="35"/><text y="17">${CH[p]}</text></g></g>`;
    });
    for (const s of targets) html += board[s] ? `<circle class="hit" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="46"/>`
      : `<circle class="dot" cx="${this.xy(s)[0]}" cy="${this.xy(s)[1]}" r="13"/>`;
    this.layer('pieces').innerHTML = html;

    if (state.animate && last && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const g = this.layer('pieces').querySelector(`[data-s="${last.to}"]`);
      if (g) {
        const [x1, y1] = this.xy(last.from), [x2, y2] = this.xy(last.to);
        g.parentNode.appendChild(g);
        g.firstElementChild.animate([{ transform: `translate(${x1 - x2}px,${y1 - y2}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
      }
    }
    this.layer('arrows').innerHTML = arrows.map((a) => {
      const [x1, y1] = this.xy(a.from), [x2, y2] = this.xy(a.to);
      const k = 1 - 22 / Math.hypot(x2 - x1, y2 - y1);
      return `<line class="r${a.rank || 0}" x1="${x1}" y1="${y1}" x2="${x1 + (x2 - x1) * k}" y2="${y1 + (y2 - y1) * k}" marker-end="url(#tip)"/>`;
    }).join('');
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
