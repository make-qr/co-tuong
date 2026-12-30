/* Ghi điểm Pikafish vào cây nước đi: mỗi nước là uci + chữ cái mức ưu thế (a..i, e là cân bằng) + "?nước nên đi" hoặc "??…". */
const fs = require('fs'), R = require('../js/rules.js');
const ev = new Map();
const load = (files) => { for (const f of files) for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const [k, v, m] = l.split('\t'); if (m) ev.set(k, [Number(v), m]); } return ev.size; };
const exp = (cp) => 1 / (1 + 10 ** (-cp / 210)), sign = (s) => (s === 'w' ? 1 : -1);
const bucket = (cp) => { const a = Math.abs(cp), k = a < 60 ? 0 : a < 150 ? 1 : a < 400 ? 2 : a < 29000 ? 3 : 4; return 'abcdefghi'[4 + Math.sign(cp) * k]; };
function annotate(fen, tree) {
  const st = []; let p = R.parseFen(fen), prev = p; const out = [];
  for (const t of tree.match(/[()]|[a-i]\d[a-i]\d(?:#\d+)?/g)) {
    if (t === '(') { st.push([p, prev]); p = prev; out.push('('); continue; }
    if (t === ')') { [p, prev] = st.pop(); out.push(')'); continue; }
    const u = t.slice(0, 4); prev = p; p = R.apply(p, R.fromUci(u));
    const a = ev.get(R.boardKey(prev)), z = ev.get(R.boardKey(p)), alive = z && Math.abs(z[0]) !== 30000; // ±30000: hết cờ, đã chiếu bí
    let s = u;
    if (z) s += bucket(z[0]);
    if (a && z && a[1] !== u && alive) { const g = sign(prev.turn), loss = exp(g * a[0]) - exp(g * z[0]); if (loss >= 0.25) s += '??' + a[1]; else if (loss >= 0.12) s += '?' + a[1]; }
    out.push(s + t.slice(4));
  }
  return out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
}
// Đổi màu và xoay bàn cờ, để người học luôn cầm Đỏ.
const turnSq = (u) => R.toUci({ from: 89 - R.fromUci(u).from, to: 89 - R.fromUci(u).to });
function swapFen(fen) { const p = R.parseFen(fen), b = Array(90).fill(''); p.board.forEach((x, s) => { if (x) b[89 - s] = x < 'a' ? x.toLowerCase() : x.toUpperCase(); }); return R.toFen({ board: b, turn: R.other(p.turn), half: 0, full: 1 }); }
const swapTree = (t) => t.replace(/([a-i]\d[a-i]\d)([a-i])?(\?\??)?([a-i]\d[a-i]\d)?/g, (_, u, l, q, b) => turnSq(u) + (l ? 'ihgfedcba'['abcdefghi'.indexOf(l)] : '') + (q ? q + turnSq(b) : ''));
module.exports = { ev, load, exp, sign, bucket, annotate, swapFen, swapTree };
