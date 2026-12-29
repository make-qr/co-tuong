/* Đọc tệp ván cờ .xqf (Tượng kỳ diễn bá thất): trả về thế đầu, cây nước đi và thông tin ván. */
const R = require('../js/rules.js');
const gb = new TextDecoder('gb18030');
const COPYRIGHT = Buffer.from('[(C) Copyright Mr. Dong Shiwei.]');

function read(buf) {
  if (buf[0] !== 0x58 || buf[1] !== 0x51) throw new Error('không phải XQF');
  const ver = buf[2], sq = (x) => (x * x * 54 + 221) & 255;
  let off = 0, src = 0, dst = 0, note = 0;
  const key = new Uint8Array(32);
  if (ver >= 11) {
    const [mask, , , , , a, b, c, d, sum, kx, kf, kt] = buf.subarray(3, 16);
    off = (sq(kx) * kx) & 255; src = (sq(kf) * off) & 255; dst = (sq(kt) * src) & 255;
    note = ((sum * 256 + kx) % 32000) + 767;
    const f = [(sum & mask) | a, (kx & mask) | b, (kf & mask) | c, (kt & mask) | d];
    for (let i = 0; i < 32; i++) key[i] = COPYRIGHT[i] & f[i % 4];
  }
  const str = (at) => gb.decode(buf.subarray(at + 1, at + 1 + Math.min(buf[at], 63))).replace(/\0.*$/s, '').trim();
  const board = Array(90).fill(''), names = 'RNBAKABNRCCPPPPPrnbakabnrccppppp';
  for (let i = 0; i < 32; i++) {
    const v = (buf[16 + i] - off) & 255, k = ver >= 12 ? (off + 1 + i) & 31 : i;
    if (v < 90) board[(9 - (v % 10)) * 9 + Math.floor(v / 10)] = names[k];
  }
  let at = 0x400;
  const byte = () => { if (at >= buf.length) throw new Error('tệp cụt'); const v = (buf[at] - key[at % 32]) & 255; at++; return v; };
  const int = () => byte() | (byte() << 8) | (byte() << 16) | (byte() << 24);
  const place = (v) => (v < 90 ? (9 - (v % 10)) * 9 + Math.floor(v / 10) : -1);
  function record() {
    const f = byte(), t = byte(); let tag = byte(), len = 0; byte();
    if (ver < 11) { tag = (tag & 0xf0 ? 0x80 : 0) | (tag & 0x0f ? 0x40 : 0); len = int(); }
    else if (tag & 0x20) len = int() - note;
    let text = '';
    if (len > 0) { if (len > 1e5) throw new Error('ghi chú hỏng'); const b = Buffer.alloc(len); for (let i = 0; i < len; i++) b[i] = byte(); text = gb.decode(b).trim(); }
    return { from: place((f - 24 - src) & 255), to: place((t - 32 - dst) & 255), child: !!(tag & 0x80), sibling: !!(tag & 0x40), text, next: [] };
  }
  // Con đi trước, anh em đi sau.
  const root = record(), stack = [];
  let node = root, parent = null;
  for (;;) {
    if (node.sibling) stack.push(parent);
    if (node.child) { const n = record(); node.next.push(n); parent = node; node = n; continue; }
    const p = stack.pop();
    if (!p) break;
    const n = record(); p.next.push(n); parent = p; node = n;
  }
  return { board, root, title: str(80), event: str(208), date: str(272), place: str(288), red: str(304), black: str(320), result: ['', '1-0', '0-1', '1/2', '1/2'][buf[51]] || '' };
}

/* Kiểm từng nước bằng luật cờ và viết cây thành chữ: "h2e2 h9g7 (b9c7 ...) h0g2".
 * Nhánh có nước sai luật bị cắt từ nước đó. */
function convert(buf, { variations = true } = {}) {
  const g = read(buf), first = g.root.next[0];
  if (!first) throw new Error('không có nước đi');
  const mover = g.board[first.from] ? R.sideOf(g.board[first.from]) : 'w';
  const tmp = { board: g.board, turn: mover, half: 0, full: 1 }, fen = R.toFen(tmp);
  R.parseFen(fen);
  let cut = 0, branches = 0;
  function line(pos, nodes) {
    let out = [];
    while (nodes.length) {
      const ok = nodes.filter((n) => R.sideOf(pos.board[n.from] || '') === pos.turn && R.legalMoves(pos, n.from).some((m) => m.to === n.to));
      cut += nodes.length - ok.length;
      if (!ok.length || !nodes.includes(ok[0]) || ok[0] !== nodes[0]) { if (!ok.length || ok[0] !== nodes[0]) break; }
      const main = ok[0];
      out.push(R.toUci(main));
      if (variations) for (const v of ok.slice(1)) { if (R.toUci(v) === R.toUci(main)) continue; branches++; out.push('(' + [R.toUci(v), ...line(R.apply(pos, v), v.next)].join(' ') + ')'); }
      pos = R.apply(pos, main);
      nodes = main.next;
    }
    return out;
  }
  const tree = line(R.parseFen(fen), g.root.next).join(' ');
  if (!tree) throw new Error('nước đầu sai luật');
  return { fen, tree, cut, branches, title: g.title, event: g.event, date: g.date, place: g.place, red: g.red, black: g.black, result: g.result, text: g.root.text };
}
module.exports = { read, convert };
