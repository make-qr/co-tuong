/* node tests/books.test.js [số-phần phần]   Mọi nước, mọi biến trong sách phải đúng luật; "nước nên đi" cũng vậy. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), T = require('../js/themes.js'), dir = path.join(__dirname, '../data/sach');
const parts = Number(process.argv[2]) || 1, part = Number(process.argv[3]) || 0;
let games = 0, moves = 0, marks = 0, extra = 0;
for (const f of fs.readdirSync(dir)) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => {
  if (i % parts !== part || !l) return;
  const c = l.split('|'), where = `${f}:${i + 1} ${c[0]}`;
  assert.ok(c.length === 5 || (c.length === 6 && /^[wt]$/.test(c[3])), where); assert.ok(c[0] && !/\p{Script=Han}/u.test(c[0]), 'tên chưa dịch ' + where);
  let p = R.parseFen(c[2] || R.START), prev = p; const st = [];
  const legal = (pos, u) => R.legalMoves(pos, R.fromUci(u).from).some((m) => R.toUci(m) === u);
  for (const t of c[4].match(/[()]|[^\s()]+/g)) {
    if (t === '(') { st.push([p, prev]); p = prev; continue; }
    if (t === ')') { [p, prev] = st.pop(); continue; }
    const m = t.match(/^(.{4})[a-i](?:\?\??(.{4}))?(?:#\d+)?$/); assert.ok(m, where + ' ' + t);
    assert.ok(legal(p, m[1]), where + ' ' + t);
    if (m[2]) { assert.ok(legal(p, m[2]), where + ' ' + t); marks++; }
    prev = p; p = R.apply(p, R.fromUci(m[1])); moves++;
  }
  assert.equal(st.length, 0); games++;
  if (c.length === 5) return;
  // Cột thứ sáu. Ván thật: mỗi lượt của người học một mục, không được gọi nước trong ván là nước "khác". Sách cổ: cách thắng nhanh hơn cách trong sách.
  const line = []; let d = 0; for (const t of c[4].match(/[()]|[^\s()]+/g)) { if (t === '(') d++; else if (t === ')') d--; else if (!d) line.push(t.slice(0, 4)); }
  let q = R.parseFen(c[2]); extra++;
  if (c[3] === 't') { const a = c[5].split(','); assert.equal(a.length, Math.ceil(line.length / 2), where); line.forEach((u, k) => { if (k % 2 === 0) a[k / 2].split('.').forEach((s) => assert.ok(!T.unpack(q, s).has(u), where)); q = R.apply(q, R.fromUci(u)); }); return; }
  const fast = c[5].match(/.{4}/g); assert.ok(fast.length < line.length, where);
  for (const u of fast) { assert.ok(legal(q, u), where + ' ' + u); q = R.apply(q, R.fromUci(u)); } assert.ok(!R.legalMoves(q).length && q.turn === 'b', where);
});
console.log(games, 'ván/thế,', moves, 'nước hợp lệ,', marks, 'nước bị chỉ ra là chưa tốt,', extra, 'bài có đáp án tính sẵn');
