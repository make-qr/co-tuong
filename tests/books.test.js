/* node tests/books.test.js [số-phần phần]   Mọi nước, mọi biến trong sách phải đúng luật; "nước nên đi" cũng vậy. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), dir = path.join(__dirname, '../data/sach');
const parts = Number(process.argv[2]) || 1, part = Number(process.argv[3]) || 0;
let games = 0, moves = 0, marks = 0;
for (const f of fs.readdirSync(dir)) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => {
  if (i % parts !== part || !l) return;
  const c = l.split('|'), where = `${f}:${i + 1} ${c[0]}`;
  assert.equal(c.length, 5, where); assert.ok(c[0] && !/\p{Script=Han}/u.test(c[0]), 'tên chưa dịch ' + where);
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
});
console.log(games, 'ván/thế,', moves, 'nước hợp lệ,', marks, 'nước bị chỉ ra là chưa tốt');
