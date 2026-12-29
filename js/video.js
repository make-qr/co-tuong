/* Lõi video: kiểm tra kịch bản, đọc ký hiệu thành lời, vẽ từng khung hình. Không đụng tới DOM.
 * Kịch bản: { title, subtitle, fen, flip, scenes: [{ say, moves[], arrows[], circles[], wait, fen }] }; wait = số giây dừng thêm */
(function (root) {
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Rules;
  const NUM = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const PIECE = { Tg: 'tướng', S: 'sĩ', T: 'tượng', M: 'mã', X: 'xe', P: 'pháo', B: 'tốt' };
  const OP = { '.': 'tiến', '/': 'thoái', '-': 'bình' };
  const POS = { t: 'trước', s: 'sau', g: 'giữa' };

  // "P2-5" -> "pháo hai bình năm" để giọng đọc nói đúng.
  function spoken(text) {
    return text
      .replace(/(?<![\p{L}\d])(Tg|[STMXPB])([1-9tsg])([1-9]?)([./-])([1-9])(?![\p{L}\d])/gu,
        (_, p, a, b, op, n) => [PIECE[p], POS[a] || NUM[a], b && NUM[b], OP[op], NUM[n]].filter(Boolean).join(' '))
      .replace(/(?<![\p{L}\d.,])([1-9])(?![\p{L}\d]|[.,]\d)/gu, (_, n) => NUM[n]);
  }

  // Nhận "h2e2" hoặc "P2-5".
  function findMove(pos, text) {
    const t = String(text).trim();
    return R.legalMoves(pos).find((m) => R.toUci(m) === t || R.notation(pos, m).toLowerCase() === t.toLowerCase());
  }
  const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[\s,;]+/) : []).filter(Boolean);

  /* Trả về { script, errors }. script.scenes[i].steps = các thế cờ trong cảnh, steps[0] là thế lúc vào cảnh. */
  function compile(raw) {
    const errors = [];
    let pos;
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.scenes) || !raw.scenes.length)
      return { script: null, errors: ['Kịch bản phải có ít nhất một cảnh (scenes)'] };
    try { pos = R.parseFen(raw.fen || R.START); } catch (e) { return { script: null, errors: ['Thế cờ mở đầu: ' + e.message] }; }
    let last = null;
    const history = [];
    const scenes = raw.scenes.map((s, i) => {
      const fail = (m) => errors.push(`Cảnh ${i + 1}: ${m}`);
      if (s.fen) { try { pos = R.parseFen(s.fen); last = null; history.length = 0; } catch (e) { fail(e.message); } }
      const scene = { say: String(s.say || '').trim(), steps: [{ pos, last }], arrows: [], circles: [], wait: Math.min(20, Math.max(0, Number(s.wait) || 0)), before: history.length };
      for (const text of list(s.moves)) {
        const m = findMove(pos, text);
        if (!m) { fail(`nước "${text}" không đi được ở thế cờ này`); break; }
        history.push({ note: R.notation(pos, m), turn: pos.turn });
        pos = R.apply(pos, m);
        last = m;
        scene.steps.push({ pos, last: m });
      }
      scene.history = history.slice();
      for (const a of list(s.arrows)) {
        const m = /^[a-i]\d[a-i]\d$/.test(a) ? R.fromUci(a) : findMove(pos, a) || findMove(scene.steps[0].pos, a);
        if (m) scene.arrows.push(m); else fail(`mũi tên "${a}" không hiểu được`);
      }
      for (const c of list(s.circles)) {
        if (/^[a-i]\d$/.test(c)) scene.circles.push(R.fromUci(c + c).from); else fail(`ô khoanh "${c}" phải có dạng e3`);
      }
      if (!scene.say && scene.steps.length < 2) fail('chưa có lời thuyết minh hay nước đi');
      return scene;
    });
    return { script: { title: String(raw.title || 'Bài học cờ tướng'), subtitle: String(raw.subtitle || ''), channel: String(raw.channel || ''), flip: !!raw.flip, scenes }, errors };
  }

  const LEAD = 0.35, SLIDE = 0.45, STEP = 1.15, TAIL = 0.55;
  // voice[i] = độ dài lời đọc của cảnh i (giây).
  function timeline(script, voice) {
    let at = 0;
    const scenes = script.scenes.map((s, i) => {
      const n = s.steps.length - 1;
      const len = Math.max(LEAD + (voice[i] || 0), LEAD + (n ? (n - 1) * STEP + SLIDE + 0.4 : 0), 1) + s.wait + TAIL;
      const out = { start: at, len, voiceAt: at + LEAD, moveAt: s.steps.slice(1).map((_, k) => at + LEAD + k * STEP) };
      at += len;
      return out;
    });
    return { scenes, total: at + 0.8 };
  }

  function frameAt(tl, t) {
    let i = tl.scenes.length - 1;
    while (i > 0 && t < tl.scenes[i].start) i--;
    const moves = tl.scenes[i].moveAt;
    let step = 0;
    while (step < moves.length && t >= moves[step]) step++;
    let slide = 1;
    if (step) slide = Math.min(1, (t - moves[step - 1]) / SLIDE);
    return { i, step, slide, key: `${i}/${step}/${slide.toFixed(3)}` };
  }

  const C = { bg: '#17231f', panel: '#20302a', wood: '#e3bf84', ink: '#4a2f16', red: '#a5281c', black: '#1d2420', gold: '#e8b64c', text: '#eef1ea', dim: '#a9b9b0' };
  const SANS = '"Noto Sans", "Segoe UI", Roboto, system-ui, sans-serif';
  const HAN = '"Noto Serif CJK SC", "Noto Serif CJK TC", "Songti SC", SimSun, serif';
  const GLYPH = { K: '帥', A: '仕', B: '相', N: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', b: '象', n: '馬', r: '車', c: '砲', p: '卒' };

  function drawBoard(g, x, y, w, f, scene, flip) {
    const u = w / 900, step = scene.steps[f.step], prev = scene.steps[f.step - 1];
    const xy = (s) => { const v = flip ? 89 - s : s; return [50 + (v % 9) * 100, 100 + Math.floor(v / 9) * 100]; };
    g.save();
    g.translate(x, y);
    g.scale(u, u);
    g.fillStyle = C.wood;
    g.beginPath(); g.roundRect(0, 0, 900, 1100, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath();
    for (let r = 0; r < 10; r++) { g.moveTo(50, 100 + r * 100); g.lineTo(850, 100 + r * 100); }
    for (let c = 0; c < 9; c++) {
      const cx = 50 + c * 100;
      if (c % 8 === 0) { g.moveTo(cx, 100); g.lineTo(cx, 1000); } else { g.moveTo(cx, 100); g.lineTo(cx, 500); g.moveTo(cx, 600); g.lineTo(cx, 1000); }
    }
    for (const r of [100, 800]) { g.moveTo(350, r); g.lineTo(550, r + 200); g.moveTo(550, r); g.lineTo(350, r + 200); }
    g.stroke();
    g.lineWidth = 5; g.strokeRect(38, 88, 824, 924);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = C.ink; g.globalAlpha = 0.55; g.font = `44px ${HAN}`;
    g.fillText('楚 河', 250, 552); g.fillText('漢 界', 650, 552);
    g.globalAlpha = 1; g.font = `600 24px ${SANS}`;
    for (let c = 0; c < 9; c++) { g.fillText(c + 1, 50 + c * 100, 28); g.fillText(9 - c, 50 + c * 100, 1072); }

    const ring = (s, r, color, width) => { const [a, b] = xy(s); g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(a, b, r, 0, 7); g.stroke(); };
    if (step.last) { ring(step.last.from, 47, '#2f6f57', 6); ring(step.last.to, 48, '#2f6f57', 6); }
    const settled = f.slide >= 1;
    if (settled && R.inCheck(step.pos, step.pos.turn)) { const [a, b] = xy(R.kingSq(step.pos.board, step.pos.turn)); g.fillStyle = 'rgba(208,51,31,.75)'; g.beginPath(); g.arc(a, b, 51, 0, 7); g.fill(); }

    const piece = (p, a, b) => {
      const color = p < 'a' ? C.red : C.black;
      g.fillStyle = '#8a5c28'; g.beginPath(); g.arc(a, b + 4, 43, 0, 7); g.fill();
      g.fillStyle = '#f6e5c0'; g.beginPath(); g.arc(a, b, 42, 0, 7); g.fill();
      g.strokeStyle = color; g.lineWidth = 2.5; g.beginPath(); g.arc(a, b, 35, 0, 7); g.stroke();
      g.fillStyle = color; g.font = `700 48px ${HAN}`; g.textBaseline = 'alphabetic'; g.fillText(GLYPH[p], a, b + 17);
    };
    const moving = !settled && step.last;
    step.pos.board.forEach((p, s) => { if (p && !(moving && s === step.last.to)) piece(p, ...xy(s)); });
    if (moving) {
      const e = 1 - (1 - f.slide) ** 3, [x1, y1] = xy(step.last.from), [x2, y2] = xy(step.last.to);
      const taken = prev.pos.board[step.last.to];
      if (taken) piece(taken, x2, y2);
      piece(step.pos.board[step.last.to], x1 + (x2 - x1) * e, y1 + (y2 - y1) * e);
    }
    if (settled && f.step === scene.steps.length - 1) {
      for (const s of scene.circles) ring(s, 50, '#1a5fa8', 9);
      for (const a of scene.arrows) {
        const [x1, y1] = xy(a.from), [x2, y2] = xy(a.to), ang = Math.atan2(y2 - y1, x2 - x1);
        g.save(); g.globalAlpha = 0.85; g.strokeStyle = g.fillStyle = '#1a5fa8'; g.lineWidth = 14; g.beginPath(); g.moveTo(x1, y1);
        g.lineTo(x2 - Math.cos(ang) * 36, y2 - Math.sin(ang) * 36); g.stroke();
        g.translate(x2, y2); g.rotate(ang); g.beginPath(); g.moveTo(0, 0); g.lineTo(-42, -25); g.lineTo(-42, 25); g.fill(); g.restore();
      }
    }
    g.restore();
  }

  function wrap(g, text, width) {
    const lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && g.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
  // Cỡ chữ lớn nhất (từ max xuống min) để chữ vừa khung.
  function fitText(g, text, x, y, w, h, { max, min = 22, weight = 400, color = C.text, middle = false }) {
    let size = max, lines;
    for (; ; size -= 2) { g.font = `${weight} ${size}px ${SANS}`; lines = wrap(g, text, w); if (size <= min || (lines.length * size * 1.35 <= h && lines.every((l) => g.measureText(l).width <= w))) break; }
    g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'top';
    const top = middle ? y + Math.max(0, (h - lines.length * size * 1.35) / 2) : y;
    lines.forEach((l, i) => g.fillText(l, x, top + i * size * 1.35));
    return top + lines.length * size * 1.35;
  }

  /* Vẽ một khung hình. W>H là video ngang, ngược lại là video dọc. */
  function render(g, W, H, script, f) {
    const scene = script.scenes[f.i];
    g.save();
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    const k = Math.min(W, H) / 1080;
    g.scale(k, k);
    const w = W / k, h = H / k;
    // Không hiện trước nước chưa đi tới trong cảnh này.
    const shown = scene.history.slice(0, scene.before + f.step);
    if (w > h) {
      const bw = 850;
      drawBoard(g, 50, (h - bw * 11 / 9) / 2, bw, f, scene, script.flip);
      const x = 960, pw = w - x - 60;
      let y = fitText(g, script.title, x, 60, pw, 150, { max: 58, weight: 700, color: C.gold });
      if (script.subtitle) y = fitText(g, script.subtitle, x, y + 6, pw, 80, { max: 32, color: C.dim });
      g.fillStyle = '#3a4e46'; g.fillRect(x, y + 24, pw, 3);
      fitText(g, scene.say, x, y + 60, pw, 770 - y - 60, { max: 50, weight: 500 });
      notes(g, shown.slice(-8), x, 800, pw, 4);
      if (script.channel) { g.font = `600 28px ${SANS}`; g.fillStyle = C.dim; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText(script.channel, w - 60, h - 40); }
    } else {
      fitText(g, script.title, 60, 90, w - 120, 150, { max: 60, weight: 700, color: C.gold, middle: true });
      fitText(g, scene.say, 60, 260, w - 120, 270, { max: 46, weight: 500, middle: true });
      drawBoard(g, 60, 550, w - 120, f, scene, script.flip);
      if (script.channel) { g.font = `600 30px ${SANS}`; g.fillStyle = C.dim; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(script.channel, w / 2, h - 110); }
    }
    g.restore();
  }
  function notes(g, items, x, y, w, cols) {
    g.font = `600 32px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    items.forEach((n, i) => {
      const cw = w / cols, cx = x + (i % cols) * cw, cy = y + Math.floor(i / cols) * 70;
      g.fillStyle = i === items.length - 1 ? '#3b5a4d' : C.panel;
      g.beginPath(); g.roundRect(cx, cy, cw - 12, 58, 8); g.fill();
      g.fillStyle = n.turn === 'w' ? '#ff9d8a' : C.text;
      g.fillText(n.note, cx + (cw - 12) / 2, cy + 30);
    });
  }

  function srt(script, tl, voice) {
    const p = (n, l = 2) => String(n).padStart(l, '0');
    const time = (t) => { const ms = Math.round(t * 1000); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
    return script.scenes.map((s, i) => ({ s, a: tl.scenes[i].voiceAt, b: tl.scenes[i].voiceAt + Math.max(1, voice[i] || 0) })).filter((x) => x.s.say)
      .map((x, i) => `${i + 1}\n${time(x.a)} --> ${time(x.b)}\n${x.s.say}\n`).join('\n');
  }

  const api = { spoken, findMove, compile, timeline, frameAt, render, srt, PIECE_NAMES: PIECE };
  if (typeof module !== 'undefined') module.exports = api; else root.Video = api;
})(typeof self !== 'undefined' ? self : this);
