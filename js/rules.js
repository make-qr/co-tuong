/* Luật cờ tướng. Ô = hàng*9+cột, hàng 0 ở trên cùng (phía Đen), hàng 9 ở dưới (phía Đỏ).
 * Quân: chữ hoa = Đỏ, chữ thường = Đen, '' = trống. K tướng A sĩ B tượng N mã R xe C pháo P tốt.
 * Nước đi dạng UCI: "h2e2" (cột a-i, hàng 0-9 tính từ phía Đỏ). */
(function (root) {
  const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';
  const ORTHO = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  // Mã: [hàng, cột, hàng chân cản, cột chân cản]
  const KNIGHT = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0],
    [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]];

  const isRed = (p) => p !== '' && p < 'a';
  const sideOf = (p) => (p === '' ? '' : isRed(p) ? 'w' : 'b');
  const other = (s) => (s === 'w' ? 'b' : 'w');
  const inside = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
  const inPalace = (r, c, red) => c >= 3 && c <= 5 && (red ? r >= 7 && r <= 9 : r >= 0 && r <= 2);
  const sqName = (s) => 'abcdefghi'[s % 9] + (9 - Math.floor(s / 9));
  const parseSq = (t) => (9 - Number(t[1])) * 9 + (t.charCodeAt(0) - 97);
  const toUci = (m) => sqName(m.from) + sqName(m.to);
  const fromUci = (u) => ({ from: parseSq(u.slice(0, 2)), to: parseSq(u.slice(2, 4)) });

  function parseFen(fen) {
    const parts = String(fen).trim().split(/\s+/);
    const rows = parts[0].split('/');
    if (rows.length !== 10) throw new Error('FEN phải có 10 hàng');
    const board = [];
    for (const row of rows) {
      const start = board.length;
      for (const ch of row) {
        if (/[1-9]/.test(ch)) for (let i = 0; i < Number(ch); i++) board.push('');
        else if (/[KABNRCPkabnrcp]/.test(ch)) board.push(ch);
        else throw new Error('FEN có ký tự lạ: ' + ch);
      }
      if (board.length - start !== 9) throw new Error('Mỗi hàng FEN phải đủ 9 cột');
    }
    const turn = parts[1] === 'b' ? 'b' : 'w';
    const pos = { board, turn, half: Number(parts[4]) || 0, full: Number(parts[5]) || 1 };
    for (const k of ['K', 'k']) {
      const at = board.reduce((a, p, i) => (p === k ? a.concat(i) : a), []);
      if (at.length !== 1 || !inPalace(Math.floor(at[0] / 9), at[0] % 9, k === 'K'))
        throw new Error('Mỗi bên phải có đúng một tướng nằm trong cung');
    }
    if (inCheck(pos, other(turn))) throw new Error('Bên vừa đi đang bị chiếu, thế cờ không hợp lệ');
    return pos;
  }

  function boardKey(pos) {
    let out = '';
    for (let r = 0; r < 10; r++) {
      let empty = 0;
      for (let c = 0; c < 9; c++) {
        const p = pos.board[r * 9 + c];
        if (p === '') empty++;
        else { if (empty) out += empty; empty = 0; out += p; }
      }
      if (empty) out += empty;
      if (r < 9) out += '/';
    }
    return out + ' ' + pos.turn;
  }
  const toFen = (pos) => `${boardKey(pos)} - - ${pos.half} ${pos.full}`;

  // Các ô một quân đi tới được, chưa xét tướng có bị chiếu hay không.
  function targets(board, from) {
    const p = board[from], out = [];
    if (p === '') return out;
    const red = isRed(p), side = sideOf(p), r = Math.floor(from / 9), c = from % 9;
    const add = (nr, nc) => {
      if (inside(nr, nc) && sideOf(board[nr * 9 + nc]) !== side) out.push(nr * 9 + nc);
    };
    switch (p.toUpperCase()) {
      case 'K': for (const [dr, dc] of ORTHO) if (inPalace(r + dr, c + dc, red)) add(r + dr, c + dc); break;
      case 'A': for (const [dr, dc] of DIAG) if (inPalace(r + dr, c + dc, red)) add(r + dr, c + dc); break;
      case 'B':
        for (const [dr, dc] of DIAG) {
          const nr = r + 2 * dr, nc = c + 2 * dc;
          if (inside(nr, nc) && (red ? nr >= 5 : nr <= 4) && board[(r + dr) * 9 + c + dc] === '') add(nr, nc);
        }
        break;
      case 'N':
        for (const [dr, dc, lr, lc] of KNIGHT)
          if (inside(r + dr, c + dc) && board[(r + lr) * 9 + c + lc] === '') add(r + dr, c + dc);
        break;
      case 'R': case 'C': {
        const cannon = p.toUpperCase() === 'C';
        for (const [dr, dc] of ORTHO) {
          let nr = r + dr, nc = c + dc, screen = false;
          for (; inside(nr, nc); nr += dr, nc += dc) {
            const q = board[nr * 9 + nc];
            if (q === '') { if (!screen) out.push(nr * 9 + nc); continue; }
            if (cannon && !screen) { screen = true; continue; }
            add(nr, nc);
            break;
          }
        }
        break;
      }
      case 'P': {
        const f = red ? -1 : 1;
        add(r + f, c);
        if (red ? r <= 4 : r >= 5) { add(r, c - 1); add(r, c + 1); }
      }
    }
    return out;
  }

  function kingSq(board, side) { return board.indexOf(side === 'w' ? 'K' : 'k'); }

  // Tướng của `side` có đang bị chiếu không (gồm cả lộ mặt tướng).
  function inCheck(pos, side) {
    const { board } = pos, k = kingSq(board, side);
    if (k < 0) return true;
    for (let s = 0; s < 90; s++)
      if (board[s] !== '' && sideOf(board[s]) !== side && targets(board, s).includes(k)) return true;
    const o = kingSq(board, other(side));
    if (o >= 0 && o % 9 === k % 9) {
      let clear = true;
      for (let s = Math.min(k, o) + 9; s < Math.max(k, o); s += 9) if (board[s] !== '') clear = false;
      if (clear) return true;
    }
    return false;
  }

  function apply(pos, m) {
    const board = pos.board.slice(), captured = board[m.to];
    board[m.to] = board[m.from];
    board[m.from] = '';
    return { board, turn: other(pos.turn), half: captured ? 0 : pos.half + 1, full: pos.full + (pos.turn === 'b' ? 1 : 0) };
  }

  function legalMoves(pos, only) {
    const out = [];
    for (let from = 0; from < 90; from++) {
      if (only !== undefined && from !== only) continue;
      if (sideOf(pos.board[from]) !== pos.turn) continue;
      for (const to of targets(pos.board, from))
        if (!inCheck(apply(pos, { from, to }), pos.turn)) out.push({ from, to });
    }
    return out;
  }

  function perft(pos, depth) {
    const moves = legalMoves(pos);
    if (depth <= 1) return moves.length;
    return moves.reduce((n, m) => n + perft(apply(pos, m), depth - 1), 0);
  }

  // Hai bên còn quân nào có thể qua sông tấn công không.
  const canAttack = (board) => board.some((p) => p !== '' && 'RNCP'.includes(p.toUpperCase()));

  /* Kết quả của ván. `positions` là mọi thế cờ từ đầu ván (thế cuối là hiện tại).
   * Lặp 3 lần: bên chiếu liên tục suốt vòng lặp bị xử thua, còn lại hoà.
   * Luật đuổi quân liên tục (trường tróc) không xét ở đây. */
  function status(positions) {
    const pos = positions[positions.length - 1], check = inCheck(pos, pos.turn);
    if (!legalMoves(pos).length)
      return { over: true, winner: other(pos.turn), reason: check ? 'Chiếu bí' : 'Hết nước đi' };
    if (!canAttack(pos.board)) return { over: true, winner: null, reason: 'Hai bên hết quân tấn công' };
    if (pos.half >= 120) return { over: true, winner: null, reason: '60 nước không ăn quân' };
    const key = boardKey(pos), seen = [];
    positions.forEach((p, i) => { if (boardKey(p) === key) seen.push(i); });
    if (seen.length >= 3) {
      const cycle = positions.slice(seen[seen.length - 3] + 1);
      // Thế có lượt đi là X nghĩa là đối thủ của X vừa đi.
      const always = (mover) => cycle.filter((p) => p.turn !== mover).every((p) => inCheck(p, p.turn));
      const w = always('w'), b = always('b');
      if (w !== b) return { over: true, winner: w ? 'b' : 'w', reason: 'Trường chiếu (chiếu mãi) bị xử thua' };
      return { over: true, winner: null, reason: 'Lặp lại thế cờ 3 lần' };
    }
    return { over: false, check };
  }

  // Ký hiệu Việt Nam: P2-5, M8.7, X1/1; hai quân cùng cột thêm t (trước) / s (sau).
  const VN = { K: 'Tg', A: 'S', B: 'T', N: 'M', R: 'X', C: 'P', P: 'B' };
  function notation(pos, m) {
    const p = pos.board[m.from], red = isRed(p), kind = p.toUpperCase();
    const file = (s) => (red ? 9 - (s % 9) : (s % 9) + 1);
    const r1 = Math.floor(m.from / 9), r2 = Math.floor(m.to / 9);
    const forward = red ? r1 - r2 : r2 - r1;
    const op = forward === 0 ? '-' : forward > 0 ? '.' : '/';
    const straight = 'KRCP'.includes(kind);
    const last = op === '-' || !straight ? file(m.to) : Math.abs(forward);
    // Quân cùng loại cùng cột, xếp từ trước ra sau theo hướng tiến.
    const same = [];
    for (let r = 0; r < 10; r++) { const s = r * 9 + (m.from % 9); if (pos.board[s] === p) same.push(s); }
    if (!red) same.reverse();
    let id = String(file(m.from));
    if (same.length > 1 && !'AB'.includes(kind)) {
      const i = same.indexOf(m.from);
      id = i === 0 ? 't' : i === same.length - 1 ? 's' : 'g';
      if (kind === 'P' && same.length > 2 || kind === 'P' && twoPawnFiles(pos.board, p)) id += file(m.from);
    }
    return VN[kind] + id + op + last;
  }
  function twoPawnFiles(board, p) {
    let n = 0;
    for (let c = 0; c < 9; c++) {
      let k = 0;
      for (let r = 0; r < 10; r++) if (board[r * 9 + c] === p) k++;
      if (k > 1) n++;
    }
    return n > 1;
  }

  const api = { START, parseFen, toFen, boardKey, legalMoves, apply, inCheck, status, perft, notation,
    toUci, fromUci, targets, sideOf, isRed, other, kingSq };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(typeof self !== 'undefined' ? self : this);
