/* node tests/path.test.js   Mọi mã trong lộ trình, kệ sách và chỉ mục tìm kiếm phải mở được bài; số bài ghi trên kệ phải đúng. */
const assert = require('assert'), fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..');
const R = require('../js/rules.js'), T = require('../js/themes.js'), LIB = require('../js/library.js'), STARTER = require('../js/starter.js'), PATH = require('../js/path.js');
const { SHELF, CATALOG, LESSONS } = new Function(['shelf', 'catalog', 'lessons'].map((f) => fs.readFileSync(`${dir}/js/${f}.js`, 'utf8').replace(/if \(typeof module[^]*$/, '')).join('\n') + ';return { SHELF, CATALOG, LESSONS }')();
const ids = new Set([...STARTER.map((s) => s.id), ...Object.keys(T.THEMES).map((k) => 'd-' + k), ...LESSONS.openings.map((_, i) => 'o-' + i), ...LIB.basics.map((b) => 'b-' + T.idOf(b.fen))]);
for (let n = 1; n <= 5; n++) fs.readFileSync(`${dir}/data/bai-${n}.txt`, 'utf8').split('\n').filter(Boolean).forEach((l) => ids.add(T.parse(l, n).id));
const files = {}, main = (t) => { t = t.replace(/\?\??[a-i]\d[a-i]\d|#\d+/g, ''); while (/\(/.test(t)) t = t.replace(/\([^()]*\)/g, ' '); return t.match(/[a-i]\d[a-i]\d/g); };
let twins = 0;
for (const key of new Set(SHELF.map((s) => s.key))) files[key] = fs.readFileSync(`${dir}/data/sach/${key}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => { const [name, sub, f, res, tree] = l.split('|'), id = T.bookId(key, f, tree); if (ids.has(id)) twins++; ids.add(id); assert.match(id, /^[a-z0-9]+-[a-z0-9]+$/); assert.match(res, /^[wbdt]?$/); return { name, sub, tree }; });
assert.ok(twins < 5, 'mã trùng: ' + twins);
const sys = files.ma.map((x) => T.opening(main(x.tree)));
for (const s of SHELF) {
  const n = s.sys ? files[s.key].length + sys.filter((x) => x === s.sys).length : s.player ? files[s.key].filter((x) => x.name.split(' – ').includes(s.player)).length : s.first ? Math.min(s.first, files[s.key].length) : files[s.key].length;
  assert.equal(n, s.count, `${s.name}: ghi ${s.count}, thật ${n}`); assert.ok(n > 0 && s.group && s.name);
}
// Không ván nào có mặt ở hai bộ.
const full = new Map(); for (const k in files) if (/^(ma|h\d+)$/.test(k)) files[k].forEach((x) => { const m = main(x.tree).join(''); assert.ok(!full.has(m), `ván lặp: ${k} ${x.name} và ${full.get(m)}`); full.set(m, k + ' ' + x.name); });
// Không tệp nào bị bỏ quên ngoài kệ.
fs.readdirSync(dir + '/data/sach').forEach((f) => assert.ok(files[f.replace('.txt', '')], 'thừa tệp ' + f));
const all = PATH.flatMap((s) => s.ids); all.forEach((id) => assert.ok(ids.has(id), 'lộ trình thiếu ' + id)); assert.equal(new Set(all).size, all.length, 'lộ trình lặp bài');
// Bài hiện sẵn (js/picks.js): mã nào cũng mở được, nằm đúng bộ, không lặp; ba thứ tự lộ trình chỉ gồm chặng có thật, không lặp chặng.
const { FORCED, ...PICKS } = require('../js/picks.js'), LANES = PATH.LANES;
for (const k in PICKS) { assert.equal(new Set(PICKS[k]).size, PICKS[k].length, 'bài hiện sẵn lặp ở ' + k); PICKS[k].forEach((id) => assert.ok(ids.has(id) && id.startsWith(k + '-'), 'bài hiện sẵn hỏng: ' + id)); assert.ok(/^[12]$/.test(k) || SHELF.some((s) => s.key === k), 'bộ lạ ' + k); }
assert.deepEqual([PICKS[1].length, PICKS[2].length], [30, 60]); FORCED.forEach((id) => assert.ok(ids.has(id) && !PICKS[1].includes(id) && !PICKS[2].includes(id), 'bài bị ép đưa lên trước: ' + id));
SHELF.filter((s) => s.group === 'Cờ thế cổ phổ' || /^Tàn cuộc/.test(s.group)).forEach((s) => assert.ok(PICKS[s.key], 'chưa chọn bài hiện sẵn cho ' + s.name));
for (const w of ['new', 'play', 'pro']) { assert.equal(new Set(LANES[w]).size, LANES[w].length, 'lặp chặng ở ' + w); LANES[w].forEach((i) => assert.ok(PATH[i], 'chặng lạ')); } assert.equal(LANES.new.length, PATH.length);
const index = fs.readFileSync(dir + '/data/tim.txt', 'utf8').split('\n'); index.forEach((l) => { const [k, i, n, s] = l.split('|'), x = files[k] && files[k][i]; assert.ok(x && x.name === n && x.sub === s, 'chỉ mục sai: ' + l); });
assert.equal(index.length, Object.values(files).reduce((n, f) => n + f.length, 0));
// Bài nhập môn: mọi nước đúng luật (một bên đi nhiều nước liền khi solo).
STARTER.forEach((s) => { let p = R.parseFen(s.fen); (s.ucis || s.pv || []).forEach((u) => { const m = R.fromUci(u); assert.ok(R.legalMoves(p, m.from).some((x) => x.to === m.to), s.id + ' ' + u); p = R.apply(p, m); if (s.solo) p = { ...p, turn: 'w' }; }); });
// Bài chiếu bí: bài nào cũng có tên, và tên kèm số nước không lặp trong cả kho.
const named = new Map(); for (let n = 1; n <= 5; n++) T.nameAll(fs.readFileSync(`${dir}/data/bai-${n}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => T.parse(l, n))).forEach((p) => { const k = p.name + '|' + p.sub; assert.match(p.name, /^(Xe|Mã|Pháo|Tốt|Hai|Ba|Bốn|Năm)( .*)? đối \S/); assert.ok(!named.has(k), 'tên lặp: ' + k); named.set(k, p.id); });
// Trong một bộ, không có hai bài trùng cả tên lẫn phụ đề. Mã cũ của bài đã gộp phải dẫn tới bài đang có.
for (const k in files) { const s = new Set(files[k].map((x) => x.name + '|' + x.sub)); assert.equal(s.size, files[k].length, 'tên lặp trong bộ ' + k); files[k].forEach((x) => assert.ok(x.name && !/undefined/.test(x.name + x.sub), k)); }
const ALIAS = require('../js/alias.js'); for (const [a, b] of Object.entries(ALIAS)) { assert.ok(ids.has(b), 'mã gộp hỏng: ' + a); assert.ok(!ids.has(a), 'mã cũ còn dùng: ' + a); }
console.log('tên bài chiếu bí', named.size, '; mã đã gộp', Object.keys(ALIAS).length); console.log('lộ trình', all.length, 'bài; kệ', SHELF.length, 'mục; chỉ mục', index.length, 'tên bài');
