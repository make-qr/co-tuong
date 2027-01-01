/* node tests/learn.test.js   Kiểm tra mọi bài trong kho công khai: lời giải hợp lệ và kết thúc bằng chiếu bí. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), T = require('../js/themes.js');
const step = Number(process.argv[2]) || 1, off = Number(process.argv[3]) || 0; // chia phần để chạy song song
const ids = new Set();
let n = 0;
for (let lv = 1; lv <= 5; lv++) fs.readFileSync(path.join(__dirname, `../data/bai-${lv}.txt`), 'utf8').split('\n').forEach((l, i) => {
  const p = T.parse(l, lv);
  assert.ok(!ids.has(p.id), 'trùng mã ' + p.id); ids.add(p.id);
  if (i % step !== off) return;
  assert.equal(T.levelOf(p.n), lv); assert.ok(p.rating > 0);
  let pos = R.parseFen(p.fen);
  for (const u of p.pv) { const m = R.legalMoves(pos, R.fromUci(u).from).find((x) => R.toUci(x) === u); assert.ok(m, p.id); pos = R.apply(pos, m); }
  assert.equal(R.legalMoves(pos).length, 0, p.id); assert.equal(pos.turn, 'b');
  // Đáp án tính sẵn: cách khác nào cũng đi tới chiếu bí, không nhanh hơn lời giải, không trùng nước đầu; nước thắng thì không nằm trong nước hỏng.
  const start = R.parseFen(p.fen), lost = T.unpack(start, p.lost), firsts = [p.pv[0], ...p.ways.map((w) => w.slice(0, 4))];
  assert.equal(new Set(firsts).size, firsts.length, 'cách khác lặp ' + p.id); firsts.forEach((u) => { assert.ok(!lost.has(u), 'nước thắng bị ghi là hỏng ' + p.id); assert.ok(R.legalMoves(start).some((m) => R.toUci(m) === u), p.id + ' ' + u); });
  for (const w of p.ways) { if (w.length === 4) continue; let q = start; for (const u of w.match(/.{4}/g)) { const m = R.legalMoves(q, R.fromUci(u).from).find((x) => R.toUci(x) === u); assert.ok(m, p.id + ' ' + w); q = R.apply(q, m); } assert.ok(!R.legalMoves(q).length && q.turn === 'b' && w.length >= 4 * p.pv.length, p.id + ' ' + w); }
  n++;
});
console.log(n, 'bài hợp lệ');
// Lời giải thích: mọi nước của một phần kho đều có câu hoàn chỉnh; nước cuối luôn là chiếu bí hoặc hết nước.
const E = require('../js/explain.js'), O = require('../js/lessons.js');
let k = 0;
for (let lv = 1; lv <= 5; lv++) fs.readFileSync(path.join(__dirname, `../data/bai-${lv}.txt`), 'utf8').split('\n').filter((_, i) => i % 40 === off).forEach((l) => {
  const p = T.parse(l, lv), e = E.line(p.fen, p.pv);
  e.forEach((s) => { assert.ok(s.length > 8 && /[.!]$/.test(s) && !/undefined|null|NaN| {2}/.test(s), p.id + ': ' + s); k++; });
  assert.match(e[e.length - 1], /Chiếu bí|hết nước đi/);
});
O.openings.forEach((o) => E.line(R.START, o.moves).forEach((s) => assert.ok(s && !/undefined/.test(s))));
console.log(k, 'lời giải thích đạt');
// Phế quân: nhận đúng nước cố ý bỏ quân, không nhầm với đổi quân, đi hớ hay đỡ chiếu.
const gifts = (fen, ucis, o) => { const f = E.lazy(fen, ucis, o); return ucis.map((_, i) => f.gift(i)).map((x) => (x ? x.how + ' ' + x.piece : '')); };
const uci = (fen, list) => { let p = R.parseFen(fen); return list.map((n) => { const m = R.legalMoves(p).find((x) => R.notation(p, x) === n); assert.ok(m, n); p = R.apply(p, m); return R.toUci(m); }); };
const cut = '1rb1kab2/4a4/9/1CR5p/7n1/2P1P1r2/Pcc5P/2N6/4N4/1R1AKAB2 w - - 0 1', give = uci(cut, ['X7-2', 'X2.3', 'X2-8']); // để pháo cho xe Đen ăn rồi bắt lại xe
assert.equal(gifts(cut, give, { known: () => 'good' })[0], 'left C');
assert.equal(gifts(cut, give, { known: (i) => (i ? 'bad' : 'good') })[0], ''); // Đen ăn là đi hớ thì không phải Đỏ phế quân
assert.equal(gifts(cut, give, { known: () => 'bad' })[0], '');
const swap = '5k3/9/9/9/3r5/9/9/9/3R5/3RK4 w - - 0 1'; // hai bên đổi xe
assert.deepEqual(gifts(swap, uci(swap, ['Xt.2', 'X4.2', 'X6.3'])), ['', '', '']);
let named = 0, seen = 0;
for (const lv of [3, 4, 5]) fs.readFileSync(path.join(__dirname, `../data/bai-${lv}.txt`), 'utf8').split('\n').filter((_, i) => i % 40 === off).forEach((l) => {
  const p = T.parse(l, lv), f = E.lazy(p.fen, p.pv);
  p.pv.forEach((_, i) => { const x = f.gift(i); if (!x) return; seen++; assert.equal(i % 2, 0, p.id + ': bên thua không gọi là phế quân'); assert.match(f(i), new RegExp(`phế ${E.name(x.piece)}`), p.id); if (p.tags.includes('s')) named++; });
});
assert.ok(seen > 5 && named / seen > 0.8, `${named}/${seen}`);
console.log(seen, 'nước phế quân nhận ra');
// Cổ phổ: đáp án tính sẵn phải khớp với thế cờ trong js/library.js, và cách khác nào cũng đi tới chiếu bí.
const LIB = new Function(fs.readFileSync(path.join(__dirname, '../js/library.js'), 'utf8') + ';return LIBRARY')(), old = new Map(LIB.classics.map((c) => ['c-' + T.idOf(c.fen), c])); let kept = 0;
for (const l of fs.readFileSync(path.join(__dirname, '../data/co-pho.txt'), 'utf8').split('\n')) {
  const [id, ways, lost] = l.split('|'), c = old.get(id), pos = R.parseFen(c.fen), bad = T.unpack(pos, lost), pv = c.pv.split(' '); kept++;
  assert.equal(pv.length, 2 * c.mate - 1, id); assert.ok(!bad.has(pv[0]), id);
  for (const w of [pv.join(''), ...(ways ? ways.split(',') : [])]) { assert.ok(!bad.has(w.slice(0, 4)), id); let q = pos; for (const u of w.match(/.{4}/g)) { assert.ok(R.legalMoves(q).some((m) => R.toUci(m) === u), id + ' ' + w); q = R.apply(q, R.fromUci(u)); } if (w.length > 4) assert.ok(!R.legalMoves(q).length && q.turn === 'b', id + ' ' + w); }
}
console.log(kept, 'thế cổ phổ có đáp án tính sẵn');
