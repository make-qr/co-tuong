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
  n++;
});
console.log(n, 'bài hợp lệ');
