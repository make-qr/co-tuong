/* node tests/lessons.test.js : đọc ký hiệu thành lời, thế cờ và nước đi trong bài giảng, và mọi tệp mà trang gọi tới đều có thật. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const S = require('../js/speech.js'), R = require('../js/rules.js'), L = require('../js/library.js'), O = require('../js/lessons.js');
assert.equal(S.spoken('P2-5. Đỏ đi Xt.1, rồi Tg5/1.'), 'pháo hai bình năm. Đỏ đi xe trước tiến một, rồi tướng năm thoái một.');
assert.equal(S.spoken('Thắng trong 3 nước, cột 8, 12 quân'), 'Thắng trong ba nước, cột tám, 12 quân');
for (const x of [...L.classics, ...L.basics]) R.parseFen(x.fen);
for (const o of O.openings) {
  let pos = R.parseFen(R.START);
  assert.equal(o.moves.length, o.say.length, o.name);
  for (const u of o.moves) { const m = R.legalMoves(pos).find((x) => R.toUci(x) === u); assert.ok(m, `${o.name}: ${u}`); pos = R.apply(pos, m); }
}
// Trang và nút: tệp có thật, biểu tượng có thật, mã phần tử mà script dùng có trong trang.
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), icons = new Set([...read('img/icons.svg').matchAll(/symbol id="([a-z]+)"/g)].map((m) => m[1]));
for (const [page, script] of [['index.html', 'js/learn.js'], ['play.html', 'js/app.js']]) {
  const html = read(page), js = read(script), ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const [, f] of html.matchAll(/(?:src|href)="((?:js|css|img)\/[^"#?]+|[a-z]+\.(?:html|webmanifest))/g)) assert.ok(fs.existsSync(path.join(root, f)), `${page} gọi ${f}`);
  for (const [, n] of (html + js).matchAll(/icons\.svg#([a-z]+)"/g)) assert.ok(icons.has(n), `${page}: biểu tượng ${n}`);
  for (const [, n] of js.matchAll(/ico\('([a-z]+)'\)/g)) assert.ok(icons.has(n), `${script}: biểu tượng ${n}`);
  for (const [, id] of js.matchAll(/\$\('([a-z][\w-]*)'\)/gi)) assert.ok(ids.has(id) || new RegExp(`id="${id}"`).test(js), `${script} dùng #${id}`);
}
console.log(`Giọng đọc, ${L.classics.length} thế cổ phổ, ${L.basics.length} tàn cuộc, ${O.openings.length} khai cuộc, trang và nút: đạt`);
