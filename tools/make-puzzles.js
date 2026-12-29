/* Tạo bài tập chiếu bí bằng Pikafish tự đấu.
 * node tools/make-puzzles.js <pikafish> <giây> <file-ra.jsonl>   (chạy nhiều tiến trình song song được)
 * Mỗi bài: Đỏ đi trước, chỉ một nước đầu dẫn tới chiếu bí, lời giải đã đi tới tận nước cuối. */
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const R = require('../js/rules.js');
const [, , bin, secs, out] = process.argv;
const e = spawn(bin, { cwd: path.dirname(bin) });
let buf = '', done = null, lines = [];
const send = (s) => e.stdin.write(s + '\n');
e.stdout.on('data', (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const l = buf.slice(0, i);
    buf = buf.slice(i + 1);
    const m = l.match(/multipv (\d+) .*?score (cp|mate) (-?\d+)( \w+bound)?.* pv (.+)$/);
    if (m && !m[4]) lines[m[1] - 1] = { mate: m[2] === 'mate' ? +m[3] : null, cp: m[2] === 'cp' ? +m[3] : m[3] > 0 ? 30000 : -30000, pv: m[5].trim().split(' ') };
    if (l.startsWith('bestmove')) { const r = lines.filter(Boolean); lines = []; done(r); }
  }
});
let mpv = 0;
const search = (fen, nodes, k) => new Promise((r) => {
  done = r;
  if (mpv !== k) send('setoption name MultiPV value ' + (mpv = k));
  send('position fen ' + fen + '\ngo nodes ' + nodes);
});
// Xoay bàn và đổi màu để người giải luôn cầm Đỏ.
const swap = (p) => (p === '' ? '' : p < 'a' ? p.toLowerCase() : p.toUpperCase());
const asRed = (pos) => (pos.turn === 'w' ? pos : { ...pos, turn: 'w', board: pos.board.slice().reverse().map(swap) });

(async () => {
  const end = Date.now() + secs * 1000, start = R.parseFen(R.START);
  send('setoption name Hash value 32');
  while (Date.now() < end) {
    let pos = start, found = 0;
    const weak = Math.random() < 0.5 ? 'w' : 'b';
    for (let i = 0; i < 150 && Date.now() < end; i++) {
      if (i < 6) { const ms = R.legalMoves(pos); pos = R.apply(pos, ms[Math.floor(Math.random() * ms.length)]); continue; }
      const fen = R.toFen({ ...pos, half: 0, full: 1 }), ls = await search(fen, 1200, 5);
      if (!ls.length) break;
      if (ls[0].cp > 900 && i > found + 9) {
        const v = await search(fen, 120000, 2), n = v[0].mate;
        if (n >= 1 && n <= 8 && v[0].pv.length >= 2 * n - 1 && !(v[1] && v[1].mate > 0)) {
          const red = asRed({ ...pos, half: 0, full: 1 }), turn = (u) => (pos.turn === 'w' ? u : R.toUci({ from: 89 - R.fromUci(u).from, to: 89 - R.fromUci(u).to }));
          const pv = v[0].pv.slice(0, 2 * n - 1).map(turn);
          let p = red, ok = true;
          for (const u of pv) { const m = R.legalMoves(p, R.fromUci(u).from).find((x) => R.toUci(x) === u); if (!m) { ok = false; break; } p = R.apply(p, m); }
          if (ok && !R.legalMoves(p).length) { fs.appendFileSync(out, JSON.stringify({ fen: R.boardKey(red), n, pv }) + '\n'); found = i; if (n <= 2) break; }
        }
      }
      const spread = pos.turn === weak ? 160 : 45, top = ls[0].cp, w = ls.map((l) => Math.exp((l.cp - top) / spread));
      let x = Math.random() * w.reduce((a, b) => a + b, 0), k = 0;
      while (k < ls.length - 1 && (x -= w[k]) > 0) k++;
      pos = R.apply(pos, R.fromUci(ls[k].pv[0]));
    }
  }
  e.kill();
})();
