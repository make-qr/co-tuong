/* Soạn kịch bản: tự động bằng Pikafish, hoặc tạo đề bài để đưa cho một AI viết. */
(function (root) {
  const R = root.Rules, V = root.Video;
  const NAME = { K: 'tướng', A: 'sĩ', B: 'tượng', N: 'mã', R: 'xe', C: 'pháo', P: 'tốt' };
  const WORTH = { K: 0, A: 2, B: 2, N: 4, R: 9, C: 4.5, P: 1 };
  const side = (s) => (s === 'w' ? 'Đỏ' : 'Đen');
  const kind = (p) => NAME[p.toUpperCase()];

  // Chỉ nói những gì kiểm chứng được từ thế cờ.
  function describe(pos, m, reply, i) {
    const p = pos.board[m.from], taken = pos.board[m.to], next = R.apply(pos, m), me = side(pos.turn), foe = side(next.turn);
    const check = R.inCheck(next, next.turn), answers = R.legalMoves(next), name = kind(p);
    if (!answers.length) return check ? `Chiếu bí! ${foe} không còn nước nào để đỡ.` : `${foe} hết nước đi, ${me} thắng.`;
    const evading = R.inCheck(pos, pos.turn), only = R.legalMoves(pos).length === 1;
    const sacrificed = reply && reply.to === m.to && WORTH[p.toUpperCase()] > (taken ? WORTH[taken.toUpperCase()] : 0) + 1;
    const parts = [];
    if (sacrificed) parts.push(taken ? `${me} dùng ${name} ăn ${kind(taken)}, chấp nhận thí ${name}` : `${me} thí ${name}`);
    else if (taken) parts.push([`${me} ăn ${kind(taken)}`, `${kind(p)[0].toUpperCase() + kind(p).slice(1)} ${me} bắt ${kind(taken)}`][i % 2]);
    else if (evading) parts.push(name === 'tướng' ? `${me} phải đưa tướng tránh chiếu` : `${me} dùng ${name} đỡ chiếu`);
    else parts.push([`${me} đi ${name}`, `${me} điều ${name}`][i % 2]);
    if (check) parts.push(sacrificed || taken ? 'và chiếu tướng' : 'chiếu tướng');
    let out = parts.join(check && !sacrificed && !taken ? ', ' : ' ') + '.';
    if (only && !check) out += ` Đây là nước duy nhất.`;
    else if (check && answers.length === 1) out += ` ${foe} chỉ còn một nước để đỡ.`;
    return out;
  }

  // Các cảnh cho một chuỗi nước (UCI).
  function narrate(pos, pv) {
    const scenes = [];
    let p = pos;
    pv.forEach((u, i) => {
      const m = V.findMove(p, u);
      if (!m) return;
      const after = R.apply(p, m), reply = pv[i + 1] && V.findMove(after, pv[i + 1]);
      scenes.push({ say: `${R.notation(p, m)}. ${describe(p, m, reply, i)}`, moves: [u], arrows: [], circles: [] });
      p = after;
    });
    return scenes;
  }

  function count(pos) {
    const say = (s) => {
      const n = {};
      for (const p of pos.board) if (p && R.sideOf(p) === s && p.toUpperCase() !== 'K') n[kind(p)] = (n[kind(p)] || 0) + 1;
      const order = ['xe', 'pháo', 'mã', 'tốt', 'sĩ', 'tượng'].filter((k) => n[k]).map((k) => `${n[k]} ${k}`);
      return order.length ? order.join(', ') : 'chỉ còn tướng';
    };
    return `Đỏ có ${say('w')}. Đen có ${say('b')}.`.replace(/có chỉ còn/g, 'chỉ còn');
  }

  const opening = (o) => ({
    title: o.name, subtitle: 'Khai cuộc cơ bản', fen: R.START,
    scenes: [{ say: `Hôm nay chúng ta học khai cuộc ${o.name.replace(' – ', ', ')}. ${o.about}` },
      ...narrateWith(o), { say: 'Bạn hãy bày bàn cờ và đi lại vài lần cho quen tay. Hẹn gặp ở bài sau!' }],
  });
  function narrateWith(o) {
    let p = R.parseFen(R.START);
    return o.moves.map((u, i) => { const m = V.findMove(p, u), say = `${R.notation(p, m)}. ${o.say[i]}`; p = R.apply(p, m); return { say, moves: [u] }; });
  }

  // line = kết quả engine {pv, mate}
  function solution(info, line) {
    const pos = R.parseFen(info.fen), me = side(pos.turn), win = line.mate !== null && line.mate > 0;
    const pv = line.pv.slice(0, win ? line.mate * 2 - 1 : info.plies || 8);
    const scenes = [{ say: `${info.intro ? info.intro + ' ' : ''}${count(pos)}` }];
    if (win) scenes.push({ say: `${me} đi trước và thắng trong ${line.mate} nước. Bạn hãy tạm dừng video, thử tự tìm lời giải nhé.`, wait: 3, circles: [R.toUci({ from: R.kingSq(pos.board, R.other(pos.turn)), to: 0 }).slice(0, 2)] });
    else if (info.result === 'draw' && pv.length > 3) scenes.push({ say: 'Nếu Đen thủ đúng, ván này hoà. Ta xem cách hai bên đi.' });
    if (info.result !== 'draw' || pv.length > 3) scenes.push(...narrate(pos, pv));
    if (win && pv.length === line.mate * 2 - 1) scenes.push({ say: 'Bạn có tìm ra không? Hãy đi lại một lần nữa để nhớ đòn này. Hẹn gặp ở bài sau!' });
    else if (win) scenes.push({ say: `Từ đây ${me} giữ thế thắng. Bạn hãy tự đi tiếp với máy để luyện.` });
    else scenes.push({ say: info.result === 'draw' ? 'Nếu Đen thủ đúng thì không bên nào thắng được. Kết quả là hoà.' : 'Bạn hãy bày thế này ra và thử tìm nước tiếp theo. Hẹn gặp ở bài sau!' });
    return { title: info.title, subtitle: info.subtitle || '', fen: info.fen, flip: pos.turn === 'b', scenes };
  }

  /* Ván đấu: chỉ dừng lại ở nước sai, các nước khác đi nhanh.
   * review[i] = { loss, best: pv } cho nước i. */
  function game(info, review) {
    let p = R.parseFen(info.start), quick = [], from = 1;
    const scenes = [{ say: 'Chúng ta cùng xem lại ván cờ này và tìm những nước đáng chú ý.' }];
    const flush = (to) => { if (quick.length) scenes.push({ say: quick.length > 1 ? `Hai bên tiếp tục từ nước thứ ${from} đến nước thứ ${to}.` : '', moves: quick }); quick = []; };
    info.moves.forEach((u, i) => {
      const m = V.findMove(p, u), r = review[i], bad = r && r.loss >= 0.1 && r.best[0] && r.best[0] !== u;
      if (bad) {
        flush(i);
        const best = V.findMove(p, r.best[0]);
        scenes.push({ say: `Đến lượt ${side(p.turn)}. Theo bạn nên đi thế nào?`, wait: 2 });
        scenes.push({ say: `${side(p.turn)} đi ${R.notation(p, m)}. ${r.loss >= 0.2 ? 'Đây là một sai lầm' : 'Nước này hơi yếu'}, nước tốt hơn là ${R.notation(p, best)}.`, moves: [u], arrows: [r.best[0]] });
        from = i + 2;
      } else quick.push(u);
      if (quick.length >= 8) { flush(i + 1); from = i + 2; }
      p = R.apply(p, m);
    });
    flush(info.moves.length);
    scenes.push({ say: (info.result ? info.result + '. ' : '') + 'Cảm ơn bạn đã theo dõi. Hẹn gặp ở bài sau!' });
    return { title: info.title, subtitle: 'Phân tích ván cờ', fen: info.start, scenes };
  }

  // Đề bài để dán vào Claude hay AI khác. Kèm nước đi đã được Pikafish kiểm để AI không bịa nước.
  function prompt(script) {
    const { script: ok } = V.compile(script);
    const lines = ok.scenes.flatMap((s) => s.steps.slice(1).map((st, i) => `${R.toUci(st.last)} (${R.notation(s.steps[i].pos, st.last)})`));
    return `Bạn là thầy dạy cờ tướng người Việt, viết lời thuyết minh cho một video ngắn. Hãy viết lại kịch bản dưới đây cho cuốn hút, dễ hiểu với người mới.

Quy tắc:
- Trả lời CHỈ bằng một khối JSON đúng cấu trúc như kịch bản gốc, không thêm lời nào khác.
- Giữ nguyên "fen" và thứ tự các nước đi. Không thêm nước mới, vì các nước này đã được máy kiểm chứng.
- "say": lời đọc, mỗi cảnh 1 đến 3 câu ngắn, giọng gần gũi. Có thể tách một nước thành nhiều cảnh để giải thích ý đồ.
- "moves": nước đi trong cảnh, dạng toạ độ. Cảnh chỉ để giảng thì bỏ trống.
- "arrows": mũi tên chỉ ý đồ, ví dụ ["h0h9"]. "circles": ô cần chú ý, ví dụ ["e9"].
- "wait": số giây dừng thêm cho người xem suy nghĩ, thường là 0 đến 3.
- Toạ độ: cột a đến i từ trái sang phải nhìn từ phía Đỏ, hàng 0 (phía Đỏ) đến 9 (phía Đen).
- Viết nước cờ trong lời đọc theo kiểu P2-5 (bình), M8.7 (tiến), X1/1 (thoái).
- Không khẳng định điều không chắc về thế cờ.

Thế cờ mở đầu (chữ hoa là Đỏ: K tướng, A sĩ, B tượng, N mã, R xe, C pháo, P tốt): ${script.fen}
Các nước đã kiểm chứng: ${lines.join(', ') || 'không có'}

Kịch bản gốc:
${JSON.stringify({ title: script.title, subtitle: script.subtitle, fen: script.fen, flip: script.flip, scenes: script.scenes.map(({ say, moves = [], arrows = [], circles = [], wait = 0, fen }) => ({ say, moves, arrows, circles, wait, ...(fen ? { fen } : {}) })) }, null, 1)}`;
  }
  // Lấy khối JSON trong câu trả lời của AI, kể cả khi có chữ hay ``` bao quanh.
  function parseReply(text) {
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('Không thấy khối JSON trong nội dung đã dán');
    try { return JSON.parse(text.slice(a, b + 1)); } catch (e) { throw new Error('JSON bị lỗi: ' + e.message); }
  }

  root.Writer = { opening, solution, game, prompt, parseReply, describe };
})(self);
