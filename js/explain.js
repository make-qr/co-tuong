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

  /* Nước i có phải phế quân không: cố ý bỏ một quân để được thứ đáng hơn. Trả về { piece, at, how } hoặc null.
   * how: 'eaten' quân vừa đi bị ăn ngay, 'left' bỏ mặc một quân khác cho ăn, 'dare' mời ăn mà đối phương ăn vào là bị chiếu bí.
   * known(i): điều đã biết nhờ Pikafish chấm sẵn: 'bad' nước hớ, 'worse' đi xong vẫn kém, 'good' đang hơn và không tụt, 'win' thắng bắt buộc; undefined là chưa biết.
   * Đổi quân ngang giá, bị bắt hai quân một lúc, đang phải đỡ chiếu, hay bên sắp thua cầm cự thì không gọi là phế. */
  function gift(positions, moves, i, { doomed, known } = {}) {
    const pos = positions[i], m = moves[i], b = pos.board, p = b[m.from], me = pos.turn, foe = R.other(me), took = val(b[m.to]);
    if (doomed || p.toUpperCase() === 'K' || R.inCheck(pos, me)) return null;
    const next = R.apply(pos, m), reply = moves[i + 1], sure = known && known(i);
    if (sure === 'bad' || sure === 'worse') return null;
    const lost = reply && next.board[reply.to];
    if (lost && R.sideOf(lost) === me) {
      const here = reply.to === m.to, pos2 = R.apply(next, reply), mine = moves[i + 2], back = mine ? val(pos2.board[mine.to]) : 0, got = took + back - val(lost);
      const mates = !!mine && !R.legalMoves(R.apply(pos2, mine)).length, wins = got > 1 && !(known && known(i + 1) === 'bad'); // bắt lại được quân to hơn, không phải nhờ đối phương đi hớ
      if (val(lost) - took <= 1 || (val(lost) < 4 && !mates && !wins)) return null;
      if (back && !mates && (mine.to === reply.to ? got >= -1 && !wins : Math.abs(got) <= 1)) return null; // đổi quân
      if (here) return { piece: lost, at: reply.to, how: 'eaten' };
      return mates || sure === 'win' || (sure && spare(pos, reply.to)) ? { piece: lost, at: reply.to, how: 'left' } : null;
    }
    // Đối phương không dám ăn: chỉ nói khi chắc chắn ăn vào là bị chiếu bí.
    if (val(p) < 4 || val(p) - took <= 1 || !R.legalMoves(next).length) return null;
    const eats = R.legalMoves(next).filter((x) => x.to === m.to);
    return eats.length && eats.every((x) => { const n = R.apply(next, x); return mateIn1(n) || mateIn2(n); }) ? { piece: p, at: m.to, how: 'dare' } : null;
  }
  // Quân ở ô s có cứu được không nếu muốn: trước nước m nó chưa bị bắt, hoặc chỉ mình nó bị bắt và còn chỗ chạy.
  function spare(pos, s) {
    const me = pos.turn, risky = loose(pos.board).filter((x) => R.sideOf(pos.board[x]) === me && val(pos.board[x]) >= 4);
    if (!risky.includes(s)) return true;
    return risky.length === 1 && R.legalMoves(pos, s).some((x) => !attackers(R.apply(pos, x).board, x.to, R.other(me)).length);
  }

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

  const gait = (b, s) => R.targets(b, s).filter((t) => !b[t] || R.sideOf(b[t]) !== R.sideOf(b[s])).length; // số ô quân đi được
  // Nước sắp tới để làm gì: "X5.3, ăn mã".
  function tell(pos, m) {
    const n = R.apply(pos, m), t = pos.board[m.to], check = R.inCheck(n, n.turn);
    return R.notation(pos, m) + (check && !R.legalMoves(n).length ? ', chiếu bí' : t ? `, ăn ${nm(t)}${check ? ' và chiếu tướng' : ''}` : check ? ', chiếu tướng' : '');
  }
  // Ý nghĩa của vị trí ở trung cuộc và tàn cuộc. Chỉ nói điều nhìn thấy được trên bàn cờ.
  function placeIdea(pos, m, next) {
    const b = pos.board, a = next.board, me = pos.turn, foe = next.turn, red = me === 'w', p = b[m.from].toUpperCase(), M = SIDE[me], F = SIDE[foe];
    const row = (s) => (red ? 9 - Math.floor(s / 9) : Math.floor(s / 9)), file = (s) => (red ? 9 - (s % 9) : (s % 9) + 1);
    const r1 = row(m.from), r2 = row(m.to), f1 = file(m.from), f2 = file(m.to), out = [];
    // Cản chân mã đối phương
    for (const d of [-9, 9, -1, 1]) { const s = m.to + d; if (s < 0 || s > 89 || (Math.abs(d) === 1 && Math.floor(s / 9) !== Math.floor(m.to / 9))) continue; if (a[s] && b[s] === a[s] && R.sideOf(a[s]) === foe && a[s].toUpperCase() === 'N' && gait(b, s) - gait(a, s) >= 2) { out.push(`${cap(nm(b[m.from]))} đứng sát mã ${F}, cản chân không cho nó nhảy.`); break; } }
    // Mời đổi quân
    if ('RNC'.includes(p)) { const same = R.targets(a, m.to).find((s) => a[s] && R.sideOf(a[s]) === foe && a[s].toUpperCase() === p); if (same !== undefined && attackers(a, m.to, me).length && !(b[same] && R.targets(b, m.from).includes(same))) out.push(`${M} mời đổi ${nm(b[m.from])}.`); }
    if (p === 'N') {
      if (r2 === 8 && (f2 === 3 || f2 === 7)) out.push(`Mã vào vị trí ngoạ tào, sát chân tượng ${F}, nơi mã uy hiếp tướng mạnh nhất.`);
      else if (r2 === 7 && (f2 === 4 || f2 === 6)) out.push(`Mã chiếm góc cung của ${F} (quải giác), ép thẳng vào tướng.`);
      else if (r2 === 7 && (f2 === 3 || f2 === 7)) out.push(`Mã đứng vị trí điếu ngư, câu sẵn các ô thoát của tướng ${F}.`);
      else if (r1 < 5 && r2 >= 5) out.push(`Mã qua sông, bắt đầu áp sát trận địa ${F}.`);
      else { const x = gait(b, m.from), y = gait(a, m.to); if (y - x >= 3) out.push(`Mã ra chỗ thoáng, từ ${x} lên ${y} ô có thể nhảy tới.`); else if (r2 > r1 && r2 <= 4 && r2 >= 3) out.push('Đưa mã lên tuyến trước, sẵn sàng qua sông.'); }
    }
    if (p === 'R') {
      if (r2 === 9 && r1 !== 9) out.push(`Xe xuống tận đáy trận ${F}, uy hiếp sĩ tượng.`);
      else if (r2 === 8 && r1 !== 8) out.push(`Xe chiếm hàng sát đáy của ${F}, bó chân tướng và sĩ.`);
      else if ((f2 === 4 || f2 === 6) && f1 !== f2) out.push(`Xe chiếm cột ${f2}, sườn cung của ${F}, để phối hợp tấn công tướng.`);
      else if (r2 === 5 && r1 !== 5) out.push(`Xe đứng trên bờ sông ${F} (kỵ hà), khống chế quân muốn qua sông.`);
      else if (r2 === 4 && r1 !== 4) out.push('Xe giữ bờ sông nhà (tuần hà), chặn quân đối phương sang.');
      else { const x = gait(b, m.from), y = gait(a, m.to); if (y - x >= 4) out.push(`Xe ra chỗ thoáng, từ ${x} lên ${y} ô có thể tới.`); else if (r2 < r1 && r1 >= 5) out.push('Xe lùi về, vừa tránh bị vây vừa tiếp ứng cho nhà.'); }
    }
    if (p === 'C') {
      if (r2 === 9 && r1 !== 9) out.push(`Pháo xuống đáy trận ${F} (trầm để pháo), ngắm dọc hàng đáy vào sĩ tượng và tướng.`);
      else if (f2 === 5 && f1 !== 5) out.push(`Pháo chiếm trung lộ, nhắm vào cung ${F}.`);
      else if ((f2 === 4 || f2 === 6) && f1 !== f2 && r2 < 5) out.push(`Pháo sang cột ${f2}, nhắm vào sườn cung ${F}.`);
      else if (r2 < r1 && r2 <= 1) out.push('Pháo lùi về tuyến sau, vừa giữ nhà vừa chờ chuyển cánh.');
      else if (r1 < 5 && r2 >= 5) out.push(`Pháo qua sông, quấy phá trận địa ${F}.`);
      else if (r2 === 4 && r1 !== 4) out.push('Pháo giữ bờ sông nhà (tuần hà), hỗ trợ tốt và mã tiến lên.');
    }
    if (p === 'P' && r1 >= 5) { if (r1 === r2 && Math.abs(f2 - 5) < Math.abs(f1 - 5)) out.push(`Tốt đi ngang, tiến gần cung ${F}.`); else if (r2 > r1) out.push(r2 === 9 ? 'Tốt xuống đáy (tốt lụt), từ giờ chỉ đi ngang được.' : `Tốt tiến sâu, ép dần không gian của ${F}.`); }
    if (p === 'P' && r1 < 5 && r2 <= 4) out.push('Tiến tốt giành thêm không gian, chuẩn bị qua sông.');
    if (p === 'K') {
      let clear = true; for (let r = r2 + 1; r < 7; r++) if (a[(red ? 9 - r : r) * 9 + (m.to % 9)]) clear = false;
      if (f1 !== f2 && clear) out.push(`Tướng ${M} ra cột ${f2} trống, tướng ${F} không bước vào cột này được.`); else if (f2 === 5 && f1 !== 5) out.push('Tướng về giữa, chỗ sĩ tượng che chở tốt nhất.'); else if (r2 < r1) out.push('Tướng lùi về hàng thấp hơn cho an toàn.');
    }
    if (p === 'A' || p === 'B') {
      const mate2 = a.findIndex((x, s) => x === b[m.from] && s !== m.to), linked = mate2 >= 0 && attackers(a, m.to, me).includes(mate2);
      if (linked && !attackers(b, m.from, me).includes(mate2)) out.push(`Hai ${nm(b[m.from])} liên kết, giữ được cho nhau.`);
      else out.push(p === 'A' ? (r2 > r1 ? 'Lên sĩ che trước mặt tướng.' : 'Xuống sĩ, khép cung lại.') : f2 === 5 ? 'Tượng về giữa, che trung lộ.' : `Tượng ra cột ${f2} giữ khoảng trống phía trước.`);
    }
    return out;
  }

  /* positions[i] là thế trước nước moves[i]. hide: đang giải bài nên không lộ nước sắp tới. */
  function at(positions, moves, i, { hide, doomed, known } = {}) {
    const pos = positions[i], m = moves[i], b = pos.board, p = b[m.from], taken = b[m.to], next = R.apply(pos, m);
    const me = pos.turn, foe = next.turn, M = SIDE[me], F = SIDE[foe], name = nm(p);
    const replies = R.legalMoves(next), check = R.inCheck(next, foe), evading = R.inCheck(pos, me);
    if (!replies.length) return check ? mate(next) : `${F} không bị chiếu nhưng hết nước đi, theo luật là thua.`;
    const reply = moves[i + 1], mine = moves[i + 2], say = [];
    const pos2 = reply && R.apply(next, reply), plan = mine && pos2 && R.notation(pos2, mine);
    const given = gift(positions, moves, i, { doomed, known }), retaken = reply && reply.to === m.to, sac = !!given && given.how === 'eaten';
    const threat = !evading && mateIn1(pass(pos)), forced = evading && R.legalMoves(pos).length === 1;

    const by = check ? attackers(next.board, R.kingSq(next.board, foe), me) : [], direct = by.includes(m.to);
    // Câu 1: nước đi làm gì
    let head = sac ? (taken ? `${M} phế ${name} ăn ${nm(taken)}, chấp nhận mất ${name}` : `${M} phế ${name}, cố ý đưa cho ${F} ăn`)
      : taken ? `${M} dùng ${name} ăn ${nm(taken)}`
      : evading ? (name === 'tướng' ? `${M} chạy tướng tránh chiếu` : `${M} dùng ${name} đỡ chiếu`)
      : check ? (direct ? `${cap(name)} ${M} chiếu tướng` : `${M} dời ${name}, mở đường cho ${nm(next.board[by[0]] || 'K')} chiếu tướng`) : '';
    if (head && check && (sac || taken || evading)) head += sac || !taken ? ', đồng thời chiếu tướng' : ' và chiếu tướng';
    if (evading && taken) head += name === 'tướng' ? ' để thoát chiếu' : ', loại quân đang chiếu';
    if (evading && taken && !attackers(b, R.kingSq(b, me), foe).includes(m.to)) head = head.replace(', loại quân đang chiếu', ' để đỡ chiếu');
    if (head) say.push(head + '.');
    if (given && given.how === 'left') say.push(`${M} phế ${nm(given.piece)}, bỏ mặc cho ${F} ăn${mine && !hide ? ` để có nước ${tell(pos2, mine)}` : ''}.`);
    if (given && given.how === 'dare') say.push(reply ? `${M} phế ${name} mà ${F} không dám ăn, vì ăn vào là bị chiếu bí.` : `${M} phế ${name}, ${F} ăn vào là bị chiếu bí.`);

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
      else if (!hide) why.push(`Đổi lại ${M} có nước ${tell(pos2, mine)}.`);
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
      else if (R.targets(b, m.to).some((s) => Math.abs(s - kq) === 1 || Math.abs(s - kq) === 9) && kq >= 0 && !"RNC".includes(taken.toUpperCase())) why.push(`Quân này canh ô cạnh tướng ${F}, mất nó thì cung yếu đi.`);
    }
    if (!why.length && !check) {
      // Các ý đồ thông thường
      const danger = attackers(b, m.from, foe), hit = R.targets(next.board, m.to).filter((s) => R.sideOf(next.board[s]) === foe && next.board[s].toUpperCase() !== 'K' && !(b[s] && R.targets(b, m.from).includes(s)))
        .filter((s) => val(next.board[s]) > val(p) || !attackers(next.board, s, foe).length).sort((x, y) => val(next.board[y]) - val(next.board[x]));
      const saved = b.map((x, s) => s).filter((s) => s !== m.from && R.sideOf(b[s]) === me && b[s].toUpperCase() !== 'K' && val(b[s]) >= 2 && attackers(b, s, foe).length && !attackers(b, s, me).length && next.board[s] === b[s] && (attackers(next.board, s, me).length || !attackers(next.board, s, foe).length));
      if (name !== 'tướng' && danger.length && !attackers(next.board, m.to, foe).length && (val(b[danger[0]]) < val(p) || !attackers(b, m.from, me).length)) why.push(`${cap(name)} đang bị ${nm(b[danger[0]])} ${F} bắt nên phải rời đi.`);
      if (saved.length) why.push(`${cap(name)} ra bảo vệ ${nm(b[saved[0]])} đang bị bắt.`);
      if (hit.length) { const [x, y] = hit.map((s) => nm(next.board[s])); why.push(`${cap(name)} nhắm vào ${!y ? x : x === y ? `hai ${x}` : `${x} và ${y}`} ${F}.`); }
      const kf = R.kingSq(next.board, foe), kc = kf % 9, between = next.board.filter((x, s) => x && s % 9 === kc && s > Math.min(kf, m.to) && s < Math.max(kf, m.to));
      if (!why.length && name === 'tướng' && m.to % 9 === kc && m.from % 9 !== kc && between.length === 1 && R.sideOf(between[0]) === foe) why.push(`Tướng ${M} đứng cùng cột với tướng ${F}, nên ${nm(between[0])} ${F} đang che ở giữa không rời khỏi cột được.`);
      if (!why.length && name === 'xe' && m.to % 9 === 4 && m.from % 9 !== 4) why.push('Xe chiếm cột giữa, con đường quan trọng nhất để tấn công cung.');
      if (!why.length && name === 'tốt' && (me === 'w' ? m.to < 45 && m.from >= 45 : m.to >= 45 && m.from < 45)) why.push('Tốt đã qua sông, từ giờ đi ngang được và mạnh hơn hẳn.');
    }
    if (!why.length && !check && !taken && !forced && !doomed) why.push(...placeIdea(pos, m, next).slice(0, 1));
    if (!forced && !doomed && why.length < 2 && mine && !hide && !sac && mine.from !== m.to && legal(pos2, mine)) {
      const still = R.apply({ ...pos, board: b.slice() }, m).board.slice();
      const shut = pos2.board.slice();
      if (!shut[m.from] && still[m.to] === shut[m.to]) { shut[m.from] = p; shut[m.to] = ''; if (!R.targets(shut, mine.from).includes(mine.to)) why.push(`Nước này mở đường cho ${tell(pos2, mine)}.`); }
    }
    if (!why.length && doomed) why.push(evading ? '' : [`${M} không còn cách cứu hẳn, nước này chỉ kéo dài ván cờ.`, `${M} đi ${name} chờ đợi, thế thua không đổi.`, `${M} cầm cự bằng ${name}.`][(i >> 1) % 3]);
    else if (!why.length && mine && !hide) why.push(mine.from === m.to ? `${cap(name)} đi để lượt sau có nước ${tell(pos2, mine)}.` : `Chuẩn bị cho nước ${tell(pos2, mine)}.`);
    // Có mục tiêu rõ ở lượt sau thì nói luôn.
    else if (!doomed && !check && !taken && !given && why.length === 1 && mine && !hide && !/lượt sau|Đe doạ|mở đường/.test(why[0]) && (pos2.board[mine.to] || R.inCheck(R.apply(pos2, mine), foe))) why.push(`Lượt sau định đi ${tell(pos2, mine)}.`);
    if (!say.length && !why.length) say.push(`${M} đi ${name}.`);
    return [...say, ...why.filter(Boolean).slice(0, 2)].join(' ');
  }

  // Trả về hàm giải thích từng nước, để trang tính dần thay vì chờ cả ván dài.
  function lazy(fen, ucis, o) {
    const positions = [R.parseFen(fen)], moves = ucis.map(R.fromUci);
    moves.forEach((m) => positions.push(R.apply(positions[positions.length - 1], m)));
    const end = positions[positions.length - 1], lost = R.legalMoves(end).length ? '' : end.turn; // bên bị chiếu bí ở cuối
    const f = (i) => at(positions, moves, i, { ...o, doomed: positions[i].turn === lost });
    f.gift = (i) => gift(positions, moves, i, { ...o, doomed: positions[i].turn === lost });
    return f;
  }
  const line = (fen, ucis, o) => { const f = lazy(fen, ucis, o); return ucis.map((_, i) => f(i)); };
  /* Những gì cần vẽ lên bàn cờ để thấy ý đồ của nước i:
   * hits: quân đang bắt quân đối phương, guards: quân vừa được giữ, plan: nước định đi tiếp,
   * threat: đe doạ chiếu bí ngay, net: các ô tướng không chạy được khi bị chiếu bí. */
  function view(positions, moves, i, { hide } = {}) {
    const pos = positions[i], m = moves[i], b = pos.board, next = positions[i + 1], a = next.board, me = pos.turn, foe = next.turn, out = { hits: [], guards: [], plan: null, threat: null, net: [] };
    const kf = R.kingSq(a, foe), check = R.inCheck(next, foe), over = !R.legalMoves(next).length;
    if (check) attackers(a, kf, me).forEach((s) => out.hits.push({ from: s, to: kf }));
    if (check && over) {
      for (const to of [kf - 9, kf + 9, kf - 1, kf + 1]) { const c = to % 9, r = Math.floor(to / 9); if (c < 3 || c > 5 || to < 0 || to > 89 || (foe === 'b' ? r > 2 : r < 7) || R.sideOf(a[to]) === foe) continue; out.net.push(to); }
      return out;
    }
    const worth = (s, by) => val(a[s]) > val(a[by]) || !attackers(a, s, foe).length;
    a.forEach((x, s) => { // quân của mình bắt được gì mà trước đó chưa bắt được
      if (!x || R.sideOf(x) !== me) return;
      for (const t of R.targets(a, s)) if (t !== kf && a[t] && R.sideOf(a[t]) === foe && worth(t, s) && (s === m.to || !R.targets(b, s).includes(t))) out.hits.push({ from: s, to: t });
    });
    out.hits.sort((x, y) => val(a[y.to]) - val(a[x.to])); out.hits.splice(3);
    a.forEach((x, s) => {
      if (!x || s === m.to || R.sideOf(x) !== me || x.toUpperCase() === 'K' || val(x) < 2 || b[s] !== x || attackers(b, s, me).length || !attackers(b, s, foe).length) return;
      if (attackers(a, s, me).includes(m.to)) out.guards.push({ from: m.to, to: s });
    });
    if (hide) return out;
    if (!check) { const free = pass(next); if (!R.inCheck(free, foe)) out.threat = mateIn1(free) || null; }
    const mine = moves[i + 2];
    if (mine && !out.threat) out.plan = mine;
    return out;
  }
  // Quân đang gặp nguy: bị bắt mà không ai giữ, hoặc bị quân rẻ hơn bắt.
  const loose = (board) => board.map((p, s) => s).filter((s) => {
    const p = board[s]; if (!p || p.toUpperCase() === 'K') return false;
    const by = attackers(board, s, R.other(R.sideOf(p)));
    return by.length && (!attackers(board, s, R.sideOf(p)).length || by.some((x) => board[x].toUpperCase() !== 'K' && val(board[x]) < val(p) - 1));
  });
  // Mỗi ô có bao nhiêu quân Đỏ và quân Đen với tới.
  const control = (board) => board.map((p, s) => [attackers(board, s, 'w').length, attackers(board, s, 'b').length]);
  // Đọc ký hiệu thành lời cho người mới: "Pháo ở cột 2 đi ngang sang cột 5".
  function words(pos, m) {
    const p = pos.board[m.from], n = R.notation(pos, m), [, , id, op, last] = n.match(/^(Tg|[STMXPB])([1-9tsg][1-9]?)([./-])([1-9])$/), red = R.sideOf(p) === 'w';
    const col = red ? 9 - (m.from % 9) : (m.from % 9) + 1, straight = 'KRCP'.includes(p.toUpperCase());
    const who = `${cap(nm(p))}${/^t/.test(id) ? ' trước' : /^s/.test(id) ? ' sau' : /^g/.test(id) ? ' giữa' : ''} ở cột ${col}`;
    return `${who} ${op === '-' ? `đi ngang sang cột ${last}` : `${op === '.' ? 'tiến' : 'lùi'} ${straight ? `${last} bước` : `sang cột ${last}`}`}`;
  }
  const api = { at, line, lazy, mate, view, loose, control, words, gift, name: nm };
  if (typeof module !== 'undefined') module.exports = api; else root.Explain = api;
})(typeof self !== 'undefined' ? self : this);
