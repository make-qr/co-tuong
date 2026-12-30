/* Đọc ván cờ dạng DhtmlXQ (dpxq.com, vietcotuong.com). Mọi nước được kiểm tra theo luật; gặp nước sai thì cắt nhánh tại đó.
 * convert(text) -> { fen, tree, branches, plies, title, event, date, red, black, result } hoặc null. */
const R = require('./../js/rules.js');
const PIECES = 'RNBAKABNRCCPPPPPrnbakabnrccppppp';
const sq = (s) => { const x = s.charCodeAt(0) - 48, y = s.charCodeAt(1) - 48; return x >= 0 && x <= 8 && y >= 0 && y <= 9 ? y * 9 + x : -1; };
// Quân có đứng ở chỗ luật cho phép không (tốt lùi sau vạch xuất phát, tượng qua sông… là lỗi nhập liệu và làm Pikafish thoát).
const HOME = { A: [66, 68, 76, 84, 86], B: [47, 51, 63, 67, 71, 83, 87] };
const legalSpot = (p, s) => {
  if (!p) return true; const y = p < 'a' ? s : 89 - s, k = p.toUpperCase(), r = Math.floor(y / 9), c = y % 9;
  return k === 'P' ? r < 5 || (r < 7 && c % 2 === 0) : k === 'K' ? r > 6 && c > 2 && c < 6 : HOME[k] ? HOME[k].includes(y) : true;
};
const legalBoard = (b) => b.every(legalSpot) && b.filter((x) => x === 'K').length === 1 && b.filter((x) => x === 'k').length === 1;
function convert(text) {
  const tag = (k) => { const m = text.match(new RegExp(`\\[DhtmlXQ_${k}\\]([^]*?)\\[/DhtmlXQ_${k}\\]`)); return m ? m[1].trim() : ''; };
  const board = Array(90).fill(''), init = tag('binit') || '0919293949596979891777062646668600102030405060708012720323436383', main = tag('movelist');
  for (let i = 0; i < 32; i++) { const s = sq(init.slice(2 * i, 2 * i + 2)); if (s >= 0) { if (board[s]) return null; board[s] = PIECES[i]; } }
  const steps = (s) => { const o = []; for (let i = 0; i + 4 <= s.length; i += 4) { const from = sq(s.slice(i, i + 2)), to = sq(s.slice(i + 2, i + 4)); if (from < 0 || to < 0) break; o.push({ from, to }); } return o; };
  const lines = { 0: { at: 1, moves: steps(main) } }, first = lines[0].moves[0];
  if (!first || !board[first.from]) return null;
  for (const m of text.matchAll(/\[DhtmlXQ_move_(\d+)_(\d+)_(\d+)\](\d+)\[/g)) lines[m[3]] = { parent: m[1], at: Number(m[2]), moves: steps(m[4]) };
  if (!legalBoard(board)) return null;
  const turn = R.sideOf(board[first.from]);
  let pos;
  try { pos = R.parseFen(R.toFen({ board, turn, half: 0, full: 1 })); if (R.kingSq(board, 'w') < 0 || R.kingSq(board, 'b') < 0 || R.inCheck(pos, R.other(turn))) return null; } catch { return null; }
  const root = { kids: [], pos }, path = {}; // path[id][n] = nút sau nước thứ n của nhánh id
  let branches = 0;
  const lay = (id, from, at, moves) => {
    const p = path[id] = path[id] || []; let cur = from;
    p[at - 1] = cur;
    for (let i = 0; i < moves.length; i++) {
      if (!R.legalMoves(cur.pos, moves[i].from).some((x) => x.to === moves[i].to)) break;
      const u = R.toUci(moves[i]); let k = cur.kids.find((x) => x.u === u);
      if (!k) { if (cur.kids.length) branches++; k = { u, kids: [], pos: R.apply(cur.pos, moves[i]) }; cur.kids.push(k); }
      cur = p[at + i] = k;
    }
  };
  lay('0', root, 1, lines[0].moves);
  if (!root.kids.length) return null;
  const todo = Object.keys(lines).filter((k) => k !== '0').map(Number).sort((a, b) => a - b);
  for (let round = 0; todo.length && round < 6; round++) for (let i = 0; i < todo.length; i++) {
    const l = lines[todo[i]], pp = path[l.parent]; if (!pp) continue;
    // Nhánh con thừa hưởng phần đầu của nhánh cha.
    const from = pp[l.at - 1]; if (from) { path[todo[i]] = pp.slice(0, l.at); lay(String(todo[i]), from, l.at, l.moves); } else path[todo[i]] = [];
    todo.splice(i--, 1);
  }
  const write = (n) => { let o = ''; while (n.kids.length) { const [a, ...rest] = n.kids; o += ' ' + a.u + rest.map((r) => ` (${r.u}${write(r)})`).join(''); n = a; } return o; };
  let plies = 0; for (let n = root; n.kids.length; n = n.kids[0]) plies++;
  const res = tag('result');
  return { fen: R.toFen(pos), tree: write(root).trim(), branches, plies, title: tag('title'), event: tag('event'), date: tag('date'), red: tag('red'), black: tag('black'), open: tag('open'), result: /红胜|紅勝/.test(res) ? 'w' : /黑胜|黑勝/.test(res) ? 'b' : /和/.test(res) ? 'd' : '' };
}
module.exports = { convert, legalBoard };
if (require.main === module) { // node tools/dpxq.js <thư mục data> <ra.jsonl> [phần] [số phần]
  const fs = require('fs'), path = require('path'), [, , src, out, part = 0, parts = 1] = process.argv; let n = 0, bad = 0; const w = [];
  for (const sec of ['end-games', 'mid-games', 'opening']) for (const d of fs.readdirSync(path.join(src, sec))) fs.readdirSync(path.join(src, sec, d)).filter((f) => !/\.(json|md)$/.test(f)).forEach((f) => {
    if (n++ % parts !== Number(part)) return;
    let g = null; try { g = convert(fs.readFileSync(path.join(src, sec, d, f), 'utf8')); } catch { /* tệp hỏng */ }
    if (g) w.push(JSON.stringify({ sec, d, f, ...g })); else bad++;
  });
  fs.writeFileSync(out, w.join('\n') + '\n'); console.log(part, w.length, 'được', bad, 'bỏ');
}
