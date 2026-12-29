/* node tests/video.test.js */
const assert = require('assert');
const V = require('../js/video.js'), R = require('../js/rules.js'), L = require('../js/library.js'), O = require('../js/lessons.js');
assert.equal(V.spoken('P2-5. Đỏ đi Xt.1, rồi Tg5/1.'), 'pháo hai bình năm. Đỏ đi xe trước tiến một, rồi tướng năm thoái một.');
assert.equal(V.spoken('Thắng trong 3 nước, cột 8, 12 quân'), 'Thắng trong ba nước, cột tám, 12 quân');
let c = V.compile({ title: 'x', scenes: [{ say: 'a', moves: ['P2-5'] }, { say: 'b', moves: 'h9g7', arrows: ['e2e6'], circles: ['e6'] }] });
assert.deepEqual(c.errors, []);
assert.equal(c.script.scenes[1].history.length, 2);
c = V.compile({ scenes: [{ say: 'a', moves: ['a0a9'] }, { say: 'b', circles: ['z9'] }] });
assert.equal(c.errors.length, 2);
assert.ok(V.compile(null).errors.length && V.compile({ scenes: [] }).errors.length);
const s = V.compile({ scenes: [{ say: 'a', moves: ['h2e2', 'h9g7'] }, { say: 'b' }] }).script, tl = V.timeline(s, [5, 1]);
assert.ok(tl.scenes[0].len > 5 && tl.scenes[1].start === tl.scenes[0].len);
assert.equal(V.frameAt(tl, 0).step, 0); assert.equal(V.frameAt(tl, 4).step, 2); assert.equal(V.frameAt(tl, 99).i, 1);
assert.match(V.srt(s, tl, [5, 1]), /^1\n00:00:00,350 --> 00:00:05,350\na\n/);
for (const x of [...L.classics, ...L.basics]) R.parseFen(x.fen);
for (const o of O.openings) assert.deepEqual(V.compile({ scenes: o.moves.map((m, i) => ({ say: o.say[i], moves: [m] })) }).errors, []);
console.log(`Kịch bản, ${L.classics.length} thế cổ phổ, ${L.basics.length} tàn cuộc, ${O.openings.length} khai cuộc: đạt`);
