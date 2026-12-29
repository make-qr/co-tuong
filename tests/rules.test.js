/* node tests/rules.test.js [đường-dẫn-pikafish-bản-native]
 * Có đường dẫn: so danh sách nước đi hợp lệ với Pikafish trên các ván ngẫu nhiên. */
const assert = require('assert');
const { spawnSync } = require('child_process');
const R = require('../js/rules.js');
const start = R.parseFen(R.START);
const play = (pos, ...us) => us.reduce((l, u) => [...l, R.apply(l[l.length - 1], R.fromUci(u))], [pos]);

assert.equal(R.toFen(start), R.START);
[44, 1920, 79666].forEach((n, i) => assert.equal(R.perft(start, i + 1), n));

const n = (fen, u) => R.notation(R.parseFen(fen), R.fromUci(u));
assert.equal(n(R.START, 'h2e2'), 'P2-5');
assert.equal(n(R.START, 'b0c2'), 'M8.7');
assert.equal(n(R.START.replace(' w ', ' b '), 'h9g7'), 'M8.7');
assert.equal(n(R.START.replace(' w ', ' b '), 'b7e7'), 'P2-5');
assert.equal(n('5k3/9/9/9/9/4R4/9/4R4/9/3K5 w', 'e4e5'), 'Xt.1');
assert.equal(n('5k3/9/9/9/9/4R4/9/4R4/9/3K5 w', 'e2e1'), 'Xs/1');

// Chiếu bí, hết nước đi, hoà vì hết quân, lặp thế, trường chiếu
const st = (fen) => R.status([R.parseFen(fen)]);
assert.deepEqual([st('R3k4/1R7/9/9/9/9/9/9/9/3K5 b').winner, st('R3k4/1R7/9/9/9/9/9/9/9/3K5 b').reason], ['w', 'Chiếu bí']);
assert.deepEqual([st('3k5/9/3P5/9/9/9/9/9/9/4K4 b').winner, st('3k5/9/3P5/9/9/9/9/9/9/4K4 b').over], ['w', true]);
assert.equal(st('3k5/9/9/9/9/9/9/9/9/4KA3 w').winner, null);
assert.equal(st('3k5/9/9/9/9/9/9/9/9/4KA3 w').over, true);
const shuffle = ['h0g2', 'h9g7', 'g2h0', 'g7h9'];
assert.equal(R.status(play(start, ...shuffle)).over, false);
assert.equal(R.status(play(start, ...shuffle, ...shuffle)).reason, 'Lặp lại thế cờ 3 lần');
const chase = R.parseFen('4k4/9/9/9/9/9/9/9/R8/3K1p3 w');
const loop = ['a9a8', 'e8e9', 'a8a9', 'e9e8'];
const lost = R.status(play(chase, 'a1a9', 'e9e8', ...loop, ...loop));
assert.deepEqual([lost.winner, lost.over], ['b', true]);
for (const bad of ['', 'xx', '9/9/9/9/9/9/9/9/9/9 w', '4k4/9/9/9/9/9/9/9/9/4K4 w']) assert.throws(() => R.parseFen(bad));
console.log('Kiểm tra cố định: đạt');

if (process.argv[2]) {
  let seed = 12345;
  const rnd = (k) => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
  const fens = [];
  while (fens.length < 5000) {
    let pos = start;
    for (let i = 0; i < 200; i++) {
      const ms = R.legalMoves(pos);
      if (!ms.length) break;
      fens.push(pos);
      pos = R.apply(pos, ms[rnd(ms.length)]);
    }
  }
  const input = fens.map((p) => `position fen ${R.toFen({ ...p, half: 0 })}\ngo perft 1`).join('\n') + '\nquit\n';
  const out = spawnSync(process.argv[2], { input, encoding: 'utf8', maxBuffer: 1 << 28, cwd: require('path').dirname(process.argv[2]) }).stdout;
  const lists = [[]];
  for (const line of out.split('\n')) {
    const m = line.match(/^([a-i]\d[a-i]\d): 1$/);
    if (m) lists[lists.length - 1].push(m[1]);
    else if (line.startsWith('Nodes searched')) lists.push([]);
  }
  lists.pop();
  assert.equal(lists.length, fens.length);
  fens.forEach((p, i) => assert.deepEqual(R.legalMoves(p).map(R.toUci).sort(), lists[i].sort(), R.toFen(p)));
  console.log(`Khớp Pikafish trên ${fens.length} thế cờ`);
}
