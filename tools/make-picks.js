/* node tools/make-picks.js   Sinh js/picks.js: bài hiện sẵn ở mỗi bộ, phần còn lại nằm sau nút "Xem thêm". Chạy sau tools/dedupe.js.
 * Không bỏ bài nào: đây chỉ là danh sách mã bài được đưa lên trước. Bài dễ thì hiện ít, mỗi bài một kiểu chiếu khác nhau.
 * tools/checked.json: những thế ghi "Đỏ thắng" mà Pikafish cũng thấy thắng bằng đúng nước đầu trong sách (mate: tính tới chiếu bí, edge: hơn rõ).
 * Thế nào chưa được xác nhận thì không đưa lên trước. */
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..');
const R = require('../js/rules.js'), T = require('../js/themes.js'), PATH = require('../js/path.js'), CHECKED = require('./checked.json');
const mate = new Set(CHECKED.mate), edge = new Set(CHECKED.edge), inPath = new Set(PATH.flatMap((s) => s.ids));
const VALUE = { r: 9, c: 4.5, n: 4, p: 1, a: 2, b: 2, k: 0 };

/* ---- Chiếu bí 1 và 2 nước ---- */
// Kiểu bài: tướng Đen đứng đâu, quân nào chiếu hết từ hướng nào, quân nào đi trước đó, có phế quân hay nước lặng không.
function mark(x) {
  let p = R.parseFen(x.fen); const red = [];
  x.pv.forEach((u, i) => { const m = R.fromUci(u); if (i % 2 === 0) red.push([p.board[m.from], m.to]); p = R.apply(p, m); });
  const k = R.kingSq(p.board, 'b'), [a, s] = red[red.length - 1], dx = Math.abs((s % 9) - (k % 9)), dy = Math.floor(s / 9) - Math.floor(k / 9);
  return [red.map((r) => r[0]).join(''), Math.sign(dx), Math.sign(dy), Math.min(2, Math.abs(k % 9 - 4)), /s/.test(x.tags) ? 's' : '', /l/.test(x.tags) ? 'l' : ''].join();
}
const men = (x) => x.fen.split(' ')[0].replace(/[\d/]/g, '').length;
function easy(n, count) {
  const all = fs.readFileSync(`${dir}/data/bai-${n}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => T.parse(l, n)).filter((x) => moves(x.fen) > 1);
  // Bài có phế quân, nước lặng hay hơn; bàn thoáng dễ nhìn hơn; bài đã nằm trong lộ trình thì nhường chỗ cho bài khác.
  const score = (x) => (/s/.test(x.tags) ? 3 : 0) + (/l/.test(x.tags) ? 2 : 0) + x.tags.replace(/[sl]/g, '').length - Math.abs(men(x) - 15) / 5 - (inPath.has(x.id) ? 2 : 0);
  const kinds = [...'htmnqdixb'], seen = new Set(), out = [];
  for (const strict of [true, false]) for (let i = 0, dry = 0; out.length < count && dry < kinds.length; i++) {
    const k = kinds[i % kinds.length];
    const x = all.filter((p) => !out.includes(p) && p.tags.includes(k) && !(strict && seen.has(mark(p)))).sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1))[0];
    if (!x) { dry++; continue; }
    dry = 0; seen.add(mark(x)); out.push(x);
  }
  return out.sort((a, b) => a.rating - b.rating).map((x) => x.id);
}

// Bài mà nước đầu chỉ có đúng một nước đi được thì chẳng phải nghĩ: xếp xuống cuối bộ.
const moves = (fen) => { const p = R.parseFen(fen); let n = 0; for (let s = 0; s < 90; s++) if (p.board[s] && R.sideOf(p.board[s]) === 'w') n += R.legalMoves(p, s).length; return n; };
const forced = [1, 2, 3, 4, 5].flatMap((n) => fs.readFileSync(`${dir}/data/bai-${n}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => T.parse(l, n))).filter((x) => moves(x.fen) === 1).map((x) => x.id);

/* ---- Sách ---- */
const main = (t) => { t = t.replace(/\?\??[a-i]\d[a-i]\d|#\d+/g, ''); while (/\(/.test(t)) t = t.replace(/\([^()]*\)/g, ' '); return t.match(/[a-i]\d[a-i]\d/g); };
const book = (k) => fs.readFileSync(`${dir}/data/sach/${k}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => { const [name, sub, f, res, tree] = l.split('|'); return { id: T.bookId(k, f, tree), name, sub, f, res, tree, mv: main(tree) }; });
// Bên Đỏ bỏ bao nhiêu quân trong lời giải: thế cờ hay thường phải phế nhiều.
function given(x) { let p = R.parseFen(x.f + ' - - 0 1'), sum = 0; x.mv.forEach((u, i) => { const m = R.fromUci(u), t = p.board[m.to]; if (i % 2 === 1 && t) sum += VALUE[t.toLowerCase()]; p = R.apply(p, m); }); return sum; }
const base = (s) => s.replace(/ \(\d+\)$/, '');
// Cờ thế: lời giải vừa tầm, phế nhiều quân; mỗi tên thế lấy một bản.
function classic(k, count) {
  const seen = new Set(), red = book(k).filter((x) => x.f.endsWith('w'));
  const score = (x) => Math.min(given(x), 27) / 3 + (x.mv.length >= 9 && x.mv.length <= 31 ? 4 : x.mv.length > 31 ? 1 : 0) + (/\(/.test(x.tree) ? 1 : 0) + (x.res === 'w' ? 2 : 0);
  return red.filter((x) => (x.res === 'w' ? mate.has(x.id) : x.res === 'd')).sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1))
    .filter((x) => !seen.has(base(x.name)) && seen.add(base(x.name))).slice(0, count).sort((a, b) => a.mv.length - b.mv.length).map((x) => x.id);
}
// Tàn cuộc: thế thắng đã được xác nhận, ngắn trước dài sau, mỗi tương quan quân một bài; `draws` thế hoà căn bản.
function ending(k, wins, draws = 0) {
  const seen = new Set(), l = book(k).filter((x) => x.f.endsWith('w')).sort((a, b) => a.mv.length - b.mv.length).filter((x) => (x.res === 'w' ? mate.has(x.id) || edge.has(x.id) : x.res === 'd') && !seen.has(base(x.name)) && seen.add(base(x.name)));
  return [...l.filter((x) => x.res === 'w').slice(0, wins), ...l.filter((x) => x.res === 'd').slice(0, draws)].map((x) => x.id);
}

const PICKS = { 1: easy(1, 30), 2: easy(2, 60) };
for (const [k, w, d] of [['qc', 18, 10], ['zd', 6], ['e1', 10], ['e2', 6], ['e7', 14], ['e8', 10], ['e5', 13], ['e6', 13]]) PICKS[k] = ending(k, w, d);
for (const [k, n] of [['td', 110], ['lk', 60], ['mn', 30], ['tn', 30], ['kp', 30], ['th', 12], ['bb', 8], ['gh', 5], ['dg', 5], ['tv', 4], ['tt', 4], ['at', 2]]) PICKS[k] = classic(k, n);
fs.writeFileSync(dir + '/js/picks.js', '/* Sinh bởi tools/make-picks.js: bài hiện sẵn ở mỗi bộ, phần còn lại nằm sau nút "Xem thêm" */\nconst PICKS = ' + JSON.stringify(PICKS).replace(/"(\w+)":\[/g, '\n"$1":[') + ';\n/* Bài có nước đầu bị ép, xếp cuối bộ */\nconst FORCED = ' + JSON.stringify(forced) + ';\nif (typeof module !== \'undefined\') module.exports = Object.assign(PICKS, { FORCED });\n');
for (const k in PICKS) console.log(k, PICKS[k].length); console.log('nước đầu bị ép', forced.length);
const sum = (...ks) => ks.reduce((n, k) => n + PICKS[k].length, 0);
console.log('tàn cuộc', sum('qc', 'zd', 'e1', 'e2', 'e5', 'e6', 'e7', 'e8'), 'cờ thế', sum('td', 'lk', 'mn', 'tn', 'kp', 'th', 'bb', 'gh', 'dg', 'tv', 'tt', 'at'));
