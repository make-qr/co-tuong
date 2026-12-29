/* node tools/pack-puzzles.js <file.jsonl>...   Gom, bỏ trùng, phân loại, ghi data/bai-1..5.txt và js/catalog.js */
const fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), T = require('../js/themes.js');
const seen = new Map(), out = [[], [], [], [], [], []];
let bad = 0;
for (const f of process.argv.slice(2)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
  if (!l) continue;
  const { fen, n, pv } = JSON.parse(l), board = fen.split(' ')[0];
  const mirror = board.split('/').map((r) => [...r].reverse().join('')).join('/');
  if (seen.has(board) || seen.has(mirror)) continue;
  seen.set(board, 1);
  let p = R.parseFen(fen), ok = pv.length === 2 * n - 1;
  for (const u of pv) { if (!ok) break; if (!R.legalMoves(p, R.fromUci(u).from).some((m) => R.toUci(m) === u)) ok = false; else p = R.apply(p, R.fromUci(u)); }
  if (!ok || R.legalMoves(p).length) { bad++; continue; }
  const c = T.classify(fen, pv);
  out[T.levelOf(n)].push({ board, pv, n, men: p.board.filter(Boolean).length, ...c });
}
/* Bài máy tạo hay giống nhau. Hai bài cùng "dấu vân tay" (các nước cuối của Đỏ nhìn từ vị trí tướng Đen, lật gương)
 * là cùng một đòn: chỉ giữ bài hay nhất. */
const scoreOf = (x) => 3 * x.sac + 2.5 * Math.min(2, x.quiet) + x.tags.length - x.men * 0.08;
function mark(x) {
  let p = R.parseFen(x.board + ' w');
  const red = [];
  x.pv.forEach((u, i) => { const m = R.fromUci(u); if (i % 2 === 0) red.push([p.board[m.from], m.to, !!p.board[m.to]]); p = R.apply(p, m); });
  const k = R.kingSq(p.board, 'b'), kc = k % 9, kr = Math.floor(k / 9);
  const flip = kc > 4 || (kc === 4 && red[red.length - 1][1] % 9 > 4);
  const rel = (s) => { const c = flip ? 8 - (s % 9) : s % 9; return `${Math.floor(s / 9)}${c}`; };
  return [kr, flip ? 8 - kc : kc, ...red.slice(-3).map(([a, s], i, all) => a + (i === all.length - 1 ? rel(s) : '')), x.sac ? 's' : '', x.quiet ? 'l' : ''].join();
}
let dropped = 0;
out.forEach((list, lv) => {
  if (!lv) return;
  const best = new Map();
  list.sort((a, b) => scoreOf(b) - scoreOf(a)).forEach((x) => { const k = mark(x); if (best.has(k)) dropped++; else best.set(k, x); });
  out[lv] = [...best.values()].sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, 400);
});
console.log('bỏ vì trùng kiểu', dropped);
const ids = new Set(), dir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dir, { recursive: true });
const all = [];
out.forEach((list, lv) => {
  if (!lv) return;
  const keep = list.filter((x) => { const id = T.idOf(x.board); if (ids.has(id)) return false; ids.add(id); return true; }).sort((a, b) => a.rating - b.rating || (a.board < b.board ? -1 : 1));
  fs.writeFileSync(path.join(dir, `bai-${lv}.txt`), keep.map((x) => [x.board, x.pv.join(''), x.tags, x.rating].join('|')).join('\n'));
  keep.forEach((x) => all.push({ ...x, lv, id: lv + '-' + T.idOf(x.board) }));
});
const line = (x) => [x.board, x.pv.join(''), x.tags, x.rating].join('|');
const themes = {};
for (const t of Object.keys(T.THEMES)) {
  const has = all.filter((x) => x.tags.includes(t));
  // Ví dụ minh hoạ: ngắn, ít quân, không lẫn đòn khác.
  const demo = has.filter((x) => x.n >= (t === 's' || t === 'l' ? 2 : 1) && x.n <= 2).sort((a, b) => a.tags.length - b.tags.length || b.n - a.n || a.men - b.men)[0] || has[0];
  themes[t] = { count: [0, 1, 2, 3, 4, 5].map((lv) => has.filter((x) => x.lv === lv).length), demo: demo ? demo.lv + '|' + line(demo) : null };
}
// Tuyển chọn: nhiều nước thí quân, nước lặng, nhiều đòn phối hợp, ít nước thừa.
const score = (x) => 3 * x.sac + 2.5 * Math.min(2, x.quiet) + x.tags.length - Math.abs(x.n - 4) * 0.5;
const best = all.filter((x) => x.n >= 2 && x.sac >= 2).sort((a, b) => score(b) - score(a)).slice(0, 300).sort((a, b) => a.rating - b.rating).map((x) => x.id);
const counts = [0, 1, 2, 3, 4, 5].map((lv) => all.filter((x) => x.lv === lv).length);
fs.writeFileSync(path.join(__dirname, '..', 'js', 'catalog.js'), '/* Sinh bởi tools/pack-puzzles.js */\nconst CATALOG = ' + JSON.stringify({ total: all.length, counts, themes, best }) + ';\n');
console.log('bài', all.length, counts, 'loại', bad, 'tuyển chọn', best.length);
for (const [t, v] of Object.entries(themes)) console.log(T.THEMES[t][0], v.count.join(' '), v.demo);
