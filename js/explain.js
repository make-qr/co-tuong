/* Giải thích vì sao đi một nước. Mọi câu đều được kiểm chứng bằng luật cờ, không suy đoán. */
(function (root) {
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Rules;
  const NAME = { K: 'tướng', A: 'sĩ', B: 'tượng', N: 'mã', R: 'xe', C: 'pháo', P: 'tốt' };
  const WORTH = { K: 0, A: 2, B: 2, N: 4, R: 9, C: 4.5, P: 1 };
  const SIDE = { w: 'Đỏ', b: 'Đen' };
  const nm = (p) => NAME[p.toUpperCase()], val = (p) => (p ? WORTH[p.toUpperCase()] : 0);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  const attackers = (board, s, side) => { // quân của `side` bắt được (hoặc giữ được) ô s
    const b = board.slice(); b[s] = side === 'w' ? 'p' : 'P';
    const out = [];
    b.forEach((p, i) => { if (p && i !== s && R.sideOf(p) === side && R.targets(b, i).includes(s)) out.push(i); });
    return out;
  };
  const mateIn1 = (pos) => R.legalMoves(pos).find((m) => { const n = R.apply(pos, m); return R.inCheck(n, n.turn) && !R.legalMoves(n).length; });
  // Chiếu liên tục và bí trong 2 nước: trả về nước đầu tiên.
  const mateIn2 = (pos) => R.legalMoves(pos).find((m) => {
    const n = R.apply(pos, m);
    if (!R.inCheck(n, n.turn)) return false;
    return R.legalMoves(n).every((r) => mateIn1(R.apply(n, r)));
  });
  const pass = (pos) => ({ ...pos, turn: R.other(pos.turn) });
  const legal = (pos, m) => R.legalMoves(pos, m.from).some((x) => x.to === m.to);

  // Vì sao tướng bí: quân nào chiếu, quân nào giữ từng ô chạy.
  function mate(pos) {
    const foe = pos.turn, me = R.other(foe), k = R.kingSq(pos.board, foe), checkers = attackers(pos.board, k, me);
    const guard = {}, own = {};
    for (const to of [k - 9, k + 9, k - 1, k + 1]) {
      const c = to % 9, r = Math.floor(to / 9);
      if (c < 3 || c > 5 || to < 0 || to > 89 || (foe === 'b' ? r > 2 : r < 7)) continue;
      if (R.sideOf(pos.board[to]) === foe) { own[nm(pos.board[to])] = 1; continue; }
      const n = R.apply(pos, { from: k, to }), by = attackers(n.board, to, me)[0];
      const who = by === undefined ? 'tướng' : nm(n.board[by]);
      guard[who] = (guard[who] || 0) + 1;
    }
    const who = checkers.map((s) => nm(pos.board[s]));
    let out = `Chiếu bí! ${who.length > 1 ? `${cap(who.join(' và '))} cùng chiếu một lúc` : who.length ? `${cap(who[0])} chiếu tướng` : 'Hai tướng nhìn thẳng nhau, tức là chiếu tướng'}`;
    const g = Object.entries(guard).map(([w, n]) => `${w}${w === 'tướng' ? ` ${SIDE[me]}` : ''} khoá ${n} ô`);
    if (g.length) out += `, ${g.join(', ')} chạy`;
    if (Object.keys(own).length) out += `, còn ${Object.keys(own).join(' và ')} nhà bít đường của chính tướng ${SIDE[foe]}`;
    return out + '. Không quân nào ăn hay che đỡ được.';
  }

  // Nguyên tắc khai cuộc, chỉ dùng khi hai bên còn gần đủ quân.
  function openingIdea(pos, m, after) {
    const b = pos.board, me = pos.turn, red = me === 'w', p = b[m.from].toUpperCase();
    if (b.filter(Boolean).length < 27) return '';
    const row = (s) => (red ? 9 - Math.floor(s / 9) : Math.floor(s / 9)), file = (s) => (red ? 9 - (s % 9) : (s % 9) + 1); // hàng 0 là hàng đáy nhà mình
    const r1 = row(m.from), r2 = row(m.to), f1 = file(m.from), f2 = file(m.to), F = SIDE[R.other(me)];
    const at = (r, f) => after[(red ? 9 - r : r) * 9 + (red ? 9 - f : f - 1)], mine = (x, k) => x && R.sideOf(x) === me && x.toUpperCase() === k;
    const open = (s) => { for (let r = r2 + 1; r < 10; r++) if (mine(at(r, file(s)), 'P')) return false; return true; };
    if (p === 'C' && r1 === 2 && r2 === 2) {
      if (f2 === 5) { const k = after[(red ? 3 : 6) * 9 + 4]; return k && k.toUpperCase() === 'P' && R.sideOf(k) !== me ? `Pháo vào giữa, nhắm thẳng tốt đầu của ${F}.` : 'Pháo vào giữa để kiểm soát trung lộ.'; }
      if ((f2 === 4 || f2 === 6) && (f1 < 5) === (f2 < 5)) return 'Pháo đứng góc sĩ (sĩ giác pháo), hỗ trợ mã và giữ cung chắc hơn.';
      if ((f1 < 5) !== (f2 < 5)) return 'Pháo sang cánh bên kia (quá cung pháo), dồn quân về một cánh để tấn công.';
    }
    if (p === 'N' && r1 === 0) {
      if (r2 === 2 && (f2 === 3 || f2 === 7)) return mine(at(3, 5), 'P') ? 'Ra mã vào vị trí chính, vừa giữ tốt đầu vừa mở đường cho xe.' : 'Ra mã vào vị trí chính, mở đường cho xe.';
      if (r2 === 2 && (f2 === 1 || f2 === 9)) return 'Mã ra biên, nhường cột 3 và 7 thông thoáng cho pháo hoặc xe.';
    }
    if (p === 'R') {
      if (r1 === 0 && r2 === 1 && f1 === f2) return 'Nhấc xe lên một hàng (xe ngang), sẵn sàng sang cánh nào cũng được.';
      if (r2 === 4 && f1 === f2) return 'Xe tuần hà: đứng trên bờ sông nhà, vừa thủ vừa sẵn sàng tiến công.';
      if (r1 < 5 && r2 >= 5) return r2 === 6 ? `Xe qua sông lên hàng tốt của ${F}, ép quân đối phương phải lo giữ.` : `Xe qua sông gây sức ép lên trận địa ${F}.`;
      if (r1 <= 1 && r2 === r1) { if (f2 === 4 || f2 === 6) return 'Xe chiếm cột sát cung (sườn), nhắm vào tướng.'; if (open(m.to)) return `Xe ra cột ${f2}, chiếm đường thông thoáng.`; return `Xe ra cột ${f2}, đưa quân mạnh nhất vào trận.`; }
    }
    if (p === 'P' && r2 === 4 && r1 === 3) {
      if (f1 === 3 || f1 === 7) return 'Tiến tốt mở đường cho mã phía sau, đồng thời chặn mã đối phương nhảy lên.';
      if (f1 === 5) return 'Tiến tốt đầu, chuẩn bị phá trung lộ.';
      return 'Tiến tốt biên, giành thêm không gian và ngăn mã biên của đối phương.';
    }
    if (p === 'B' && r1 === 0 && f2 === 5) return 'Lên tượng giữa, liên kết hai tượng và che trung lộ.';
    if (p === 'A' && r1 === 0) return 'Lên sĩ, củng cố cung trước khi tấn công.';
    return '';
  }

  /* positions[i] là thế trước nước moves[i]. hide: đang giải bài nên không lộ nước sắp tới. */
  function at(positions, moves, i, { hide, doomed } = {}) {
    const pos = positions[i], m = moves[i], b = pos.board, p = b[m.from], taken = b[m.to], next = R.apply(pos, m);
    const me = pos.turn, foe = next.turn, M = SIDE[me], F = SIDE[foe], name = nm(p);
    const replies = R.legalMoves(next), check = R.inCheck(next, foe), evading = R.inCheck(pos, me);
    if (!replies.length) return check ? mate(next) : `${F} không bị chiếu nhưng hết nước đi, theo luật là thua.`;
    const reply = moves[i + 1], mine = moves[i + 2], say = [];
    const pos2 = reply && R.apply(next, reply), plan = mine && pos2 && R.notation(pos2, mine);
    const retaken = reply && reply.to === m.to, sac = retaken && !evading && val(p) > val(taken) + 1;
    const threat = !evading && mateIn1(pass(pos)), forced = evading && R.legalMoves(pos).length === 1;

    const by = check ? attackers(next.board, R.kingSq(next.board, foe), me) : [], direct = by.includes(m.to);
    // Câu 1: nước đi làm gì
    let head = sac ? (taken ? `${M} dùng ${name} ăn ${nm(taken)}, chấp nhận mất ${name}` : `${M} thí ${name}`)
      : taken ? `${M} dùng ${name} ăn ${nm(taken)}`
      : evading ? (name === 'tướng' ? `${M} chạy tướng tránh chiếu` : `${M} dùng ${name} đỡ chiếu`)
      : check ? (direct ? `${cap(name)} ${M} chiếu tướng` : `${M} dời ${name}, mở đường cho ${nm(next.board[by[0]] || 'K')} chiếu tướng`) : '';
    if (head && check && (sac || taken || evading)) head += sac || !taken ? ', đồng thời chiếu tướng' : ' và chiếu tướng';
    if (evading && taken) head += name === 'tướng' ? ' để thoát chiếu' : ', loại quân đang chiếu';
    if (evading && taken && !attackers(b, R.kingSq(b, me), foe).includes(m.to)) head = head.replace(', loại quân đang chiếu', ' để đỡ chiếu');
    if (head) say.push(head + '.');

    // Câu 2: vì sao
    const why = [];
    if (i < 30 && !taken && !check && !evading) { const o = openingIdea(pos, m, next.board); if (o) why.push(o); }
    if (forced) why.push('Đây là nước hợp lệ duy nhất.');
    else if (evading || threat) {
      // Phương án khác thua ngay thì nêu ra để thấy vì sao phải đi nước này.
      if (!mateIn1(next)) for (const alt of R.legalMoves(pos)) {
        if (alt.from === m.from && alt.to === m.to) continue;
        const a = R.apply(pos, alt), k = mateIn1(a);
        if (k && (evading || alt.from === m.from)) { why.push(`Nếu đi ${R.notation(pos, alt)} thì ${F} ${R.notation(a, k)} chiếu bí ngay.`); break; }
      }
    }
    if (sac && mine) {
      // Trả quân vừa ăn về chỗ cũ rồi thử lại nước sau: nếu không còn tác dụng thì đúng là đòn kéo quân.
      const back = pos2.board.slice(); back[reply.from] = back[reply.to]; back[reply.to] = '';
      const t = { ...pos2, board: back }, puller = pos2.board[reply.to];
      const good = (q) => { const n = R.apply(q, mine); return R.inCheck(n, n.turn) ? (R.legalMoves(n).length ? 1 : 2) : 0; };
      if (puller.toUpperCase() === 'K') why.push('Mục đích là dụ tướng sang chỗ dễ bị đánh hơn.');
      else if (!legal(t, mine) || good(t) < good(pos2)) why.push(`Mục đích là kéo ${nm(puller)} ${F} rời chỗ, để ${hide ? 'mở đòn tiếp theo' : 'có nước ' + plan}.`);
    }
    if (check && !sac) {
      if (replies.length === 1) why.push(`${F} chỉ còn một nước đỡ${hide ? '' : ` là ${R.notation(next, replies[0])}`}.`);
      else if (replies.length === 2) why.push(`${F} chỉ còn hai cách đỡ.`);
    }
    if (!check) {
      const free = pass(next); // giả sử đối phương bỏ lượt
      if (!R.inCheck(free, foe)) {
        const one = mateIn1(free), two = !one && mateIn2(free);
        const before = !evading && (mateIn1(pos) || false);
        if (one && !before) why.push(hide ? 'Nước này tạo đe doạ chiếu bí ngay lượt sau.' : `Đe doạ ${R.notation(free, one)} chiếu bí ngay lượt sau.`);
        else if (two) why.push(hide ? 'Nước này tạo đe doạ chiếu bí trong hai nước.' : `Đe doạ ${R.notation(free, two)}, chiếu liên tục tới bí.`);
      }
      if (threat && !mateIn1(next)) why.push(`Nước này phá đòn ${R.notation(pass(pos), threat)} chiếu bí của ${F}.`);
    }
    if (why.length < 2 && taken && !sac) {
      const kq = R.kingSq(b, foe), rival = val(taken);
      if (retaken) why.push(Math.abs(val(p) - rival) <= 1 ? 'Hai bên đổi quân ngang giá.' : val(p) < rival ? `${M} lời quân sau khi đổi.` : '');
      else if (!attackers(next.board, m.to, foe).length) why.push(`${cap(nm(taken))} này không có quân nào giữ.`);
      if (mine && !hide && !legal({ ...pos2, board: pos2.board.map((x, s) => (s === m.to && s !== mine.from && s !== mine.to ? taken : x)) }, mine) && mine.from !== m.to) why.push(`Ăn xong thì có đường cho ${plan}.`);
      else if (R.targets(b, m.to).some((s) => Math.abs(s - kq) === 1 || Math.abs(s - kq) === 9) && kq >= 0) why.push(`Quân này canh ô cạnh tướng ${F}, mất nó thì cung yếu đi.`);
    }
    if (!why.length && !check) {
      // Các ý đồ thông thường
      const danger = attackers(b, m.from, foe), hit = R.targets(next.board, m.to).filter((s) => R.sideOf(next.board[s]) === foe && next.board[s].toUpperCase() !== 'K' && !(b[s] && R.targets(b, m.from).includes(s)))
        .filter((s) => val(next.board[s]) > val(p) || !attackers(next.board, s, foe).length).sort((x, y) => val(next.board[y]) - val(next.board[x]));
      const saved = b.map((x, s) => s).filter((s) => s !== m.from && R.sideOf(b[s]) === me && b[s].toUpperCase() !== 'K' && val(b[s]) >= 2 && attackers(b, s, foe).length && !attackers(b, s, me).length && next.board[s] === b[s] && (attackers(next.board, s, me).length || !attackers(next.board, s, foe).length));
      if (name !== 'tướng' && danger.length && !attackers(next.board, m.to, foe).length && (val(b[danger[0]]) < val(p) || !attackers(b, m.from, me).length)) why.push(`${cap(name)} đang bị ${nm(b[danger[0]])} ${F} bắt nên phải rời đi.`);
      if (saved.length) why.push(`${cap(name)} ra bảo vệ ${nm(b[saved[0]])} đang bị bắt.`);
      if (hit.length) why.push(`${cap(name)} nhắm vào ${hit.slice(0, 2).map((s) => nm(next.board[s])).join(' và ')} ${F}.`);
      const kf = R.kingSq(next.board, foe), kc = kf % 9, between = next.board.filter((x, s) => x && s % 9 === kc && s > Math.min(kf, m.to) && s < Math.max(kf, m.to));
      if (!why.length && name === 'tướng' && m.to % 9 === kc && m.from % 9 !== kc && between.length === 1 && R.sideOf(between[0]) === foe) why.push(`Tướng ${M} đứng cùng cột với tướng ${F}, nên ${nm(between[0])} ${F} đang che ở giữa không rời khỏi cột được.`);
      if (!why.length && name === 'xe' && m.to % 9 === 4 && m.from % 9 !== 4) why.push('Xe chiếm cột giữa, con đường quan trọng nhất để tấn công cung.');
      if (!why.length && name === 'tốt' && (me === 'w' ? m.to < 45 && m.from >= 45 : m.to >= 45 && m.from < 45)) why.push('Tốt đã qua sông, từ giờ đi ngang được và mạnh hơn hẳn.');
    }
    if (!forced && !doomed && why.length < 2 && mine && !hide && !sac && mine.from !== m.to && legal(pos2, mine)) {
      const still = R.apply({ ...pos, board: b.slice() }, m).board.slice();
      const shut = pos2.board.slice();
      if (!shut[m.from] && still[m.to] === shut[m.to]) { shut[m.from] = p; shut[m.to] = ''; if (!R.targets(shut, mine.from).includes(mine.to)) why.push(`Nước này mở đường cho ${plan}.`); }
    }
    if (!why.length && doomed) why.push(evading ? '' : [`${M} không còn cách cứu hẳn, nước này chỉ kéo dài ván cờ.`, `${M} đi ${name} chờ đợi, thế thua không đổi.`, `${M} cầm cự bằng ${name}.`][(i >> 1) % 3]);
    else if (!why.length && mine && !hide) why.push(mine.from === m.to ? `${cap(name)} đi để lượt sau tới được ${plan}.` : `Chuẩn bị cho nước ${plan}.`);
    if (!say.length && !why.length) say.push(`${M} đi ${name}.`);
    return [...say, ...why.filter(Boolean).slice(0, 2)].join(' ');
  }

  // Trả về hàm giải thích từng nước, để trang tính dần thay vì chờ cả ván dài.
  function lazy(fen, ucis, o) {
    const positions = [R.parseFen(fen)], moves = ucis.map(R.fromUci);
    moves.forEach((m) => positions.push(R.apply(positions[positions.length - 1], m)));
    const end = positions[positions.length - 1], lost = R.legalMoves(end).length ? '' : end.turn; // bên bị chiếu bí ở cuối
    return (i) => at(positions, moves, i, { ...o, doomed: positions[i].turn === lost });
  }
  const line = (fen, ucis, o) => { const f = lazy(fen, ucis, o); return ucis.map((_, i) => f(i)); };
  const api = { at, line, lazy, mate };
  if (typeof module !== 'undefined') module.exports = api; else root.Explain = api;
})(typeof self !== 'undefined' ? self : this);
