/* Nhận diện đòn chiếu bí và chấm độ khó. Bài luôn đặt Đỏ là bên giải (Đen ở trên). */
(function (root) {
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Rules;
  const T = {
    h: ['Mã hậu pháo', 'Mã đứng thẳng hàng với tướng, pháo nấp phía sau dùng mã làm ngòi. Mã khoá hai ô bên cạnh nên tướng không chạy ngang được.', 'Khi mã của bạn đứng cùng cột hoặc cùng hàng với tướng và cách một ô, hãy tìm cách đưa pháo ra sau mã.'],
    t: ['Trùng pháo', 'Hai pháo xếp trên cùng một đường. Pháo trước làm ngòi cho pháo sau, đối phương không kịp che.', 'Khi một pháo đã nhắm vào tướng, thử đưa pháo thứ hai vào cùng đường đó.'],
    m: ['Muộn cung', 'Pháo chiếu qua chính con sĩ của đối phương. Tướng bị quân nhà bít hết đường nên ngạt trong cung.', 'Để ý khi tướng đối phương bị sĩ của mình vây kín: chỉ một nước pháo có thể kết thúc ván.'],
    n: ['Ngoạ tào mã', 'Mã nhảy tới ô sát chân tượng, cách đáy một hàng, chiếu tướng đang ở giữa. Đây là vị trí mã mạnh nhất khi tấn công.', 'Tìm đường đưa mã tới cột 3 hoặc cột 7, hàng sát đáy, rồi phối hợp với xe hay pháo.'],
    q: ['Quải giác mã', 'Mã chiếu từ góc cung. Tướng ở giữa bị đẩy sang một bên và rất khó chống đỡ.', 'Góc cung phía trước tướng là điểm nhảy lý tưởng nếu quân khác đã khoá lối thoát.'],
    d: ['Điếu ngư mã', 'Mã đứng ngoài cung, câu sẵn hai ô thoát của tướng, để xe vào chiếu dứt điểm.', 'Đặt mã ở cột 3 hoặc cột 7, hàng thứ ba từ đáy, rồi đưa xe vào.'],
    i: ['Thiết môn thuyên', 'Pháo chiếm cột giữa khoá chặt trung lộ như cài then cửa sắt, xe hoặc tốt đánh vào cột bên cạnh.', 'Khi pháo giữa đã ghìm sĩ tượng, hãy tìm cách đưa xe vào cột 4 hoặc cột 6.'],
    x: ['Song xa thác', 'Hai xe thay nhau chiếu trên các đường kề nhau, tướng không còn chỗ tránh.', 'Dùng một xe khoá một đường, xe kia chiếu ở đường bên cạnh.'],
    b: ['Bạch diện tướng', 'Tướng nhà chiếm cột trống, khoá đường chạy của tướng đối phương vì hai tướng không được nhìn thẳng nhau.', 'Trước khi tấn công, thử xem tướng của bạn có chiếm được cột trống không. Nó đáng giá như một xe.'],
    s: ['Phế quân', 'Còn gọi là thí quân: cố ý bỏ một quân để kéo quân thủ đi chỗ khác hoặc mở đường cho đòn cuối.', 'Khi bí ý tưởng, thử xem nếu mất đi một quân thì có đòn chiếu bí không.'],
    l: ['Nước lặng', 'Trong lời giải có nước không chiếu nhưng tạo ra đe doạ không đỡ nổi. Khó thấy hơn các đòn chiếu liên tục.', 'Đừng chỉ tìm nước chiếu. Hỏi thêm: nước nào khiến đối phương hết cách đỡ?'],
  };
  const WORTH = { K: 0, A: 2, B: 2, N: 4, R: 9, C: 4.5, P: 1 };

  // Hệ khai cuộc, nhận theo các nước đầu của hai bên. Lật gương thì vẫn ra cùng một hệ.
  function opening(ucis) {
    const red = ucis.filter((_, i) => i % 2 === 0).slice(0, 9), blk = ucis.filter((_, i) => i % 2).slice(0, 7), f = red[0];
    if (!f) return 'Khai cuộc ít gặp';
    const flip = 'abcd'.includes(f[0]), mir = (u) => (flip ? 'ihgfedcba'['abcdefghi'.indexOf(u[0])] + u[1] + 'ihgfedcba'['abcdefghi'.indexOf(u[2])] + u[3] : u);
    const r = red.map(mir), b = blk.map(mir), first = r[0], bh = (...x) => b.some((u) => x.includes(u));
    const has = (list, ...x) => list.some((u) => x.includes(u.slice(2)));
    if (first === 'h2e2') {
      const c = b.slice(0, 5).find((u) => u === 'h7e7' || u === 'b7e7');
      if (c) return c === 'h7e7' ? 'Thuận pháo' : 'Liệt pháo';
      const left = bh('h9g7'), right = bh('b9c7');
      if (left && right) {
        if (bh('b7d7', 'h7f7')) return 'Trung pháo đối phản cung mã';
        if (r.some((u) => /^[hi]\d[hi]6$/.test(u) || /^[ab]\d[ab]6$/.test(u))) return 'Trung pháo xe qua sông đối bình phong mã';
        if (has(r.filter((u) => /^b2/.test(u)), 'c2')) return 'Ngũ thất pháo đối bình phong mã';
        if (has(r.filter((u) => /^b2/.test(u)), 'd2')) return 'Ngũ lục pháo đối bình phong mã';
        return 'Trung pháo đối bình phong mã, các lối khác';
      }
      if (left || right) return bh('b9a7', 'h9i7') ? 'Trung pháo đối đơn đề mã' : 'Trung pháo đối các lối đỡ khác';
      return 'Trung pháo đối các lối đỡ khác';
    }
    if (first === 'g0e2') return 'Phi tượng cục';
    if (first === 'g3g4') return b[0] === 'g6g5' || b[0] === 'c6c5' ? 'Đối binh cục' : b[0] === 'b7c7' || b[0] === 'h7g7' ? 'Tiên nhân chỉ lộ đối tốt để pháo' : 'Tiên nhân chỉ lộ, các lối khác';
    if (/^h0/.test(first)) return 'Khởi mã cục';
    if (first === 'h2d2') return 'Quá cung pháo';
    if (first === 'h2f2') return 'Sĩ giác pháo';
    return 'Khai cuộc ít gặp';
  }
  // Mã của một ván trong sách: tính từ thế đầu và các nước đi, không phụ thuộc phần chấm điểm.
  const bookId = (key, fen, tree) => `${key}-${idOf(fen + tree.split(/[\s()]+/).map((t) => t.slice(0, 4)).join(''))}`;
  const mated = (board) => { const p = { board, turn: 'b', half: 0, full: 1 }; return R.inCheck(p, 'b') && !R.legalMoves(p).length; };
  const without = (board, s) => { const b = board.slice(); b[s] = ''; return b; };

  // Trả về { tags, rating }
  function classify(fen, pv) {
    let pos = R.parseFen(fen), tags = '';
    const n = (pv.length + 1) / 2, wide = R.legalMoves(pos).length;
    let sac = 0, quiet = 0;
    pv.forEach((u, i) => {
      const m = R.fromUci(u), taken = pos.board[m.to], next = R.apply(pos, m);
      if (i % 2 === 0) {
        if (i + 1 < pv.length && R.fromUci(pv[i + 1]).to === m.to && WORTH[pos.board[m.from].toUpperCase()] > (taken ? WORTH[taken.toUpperCase()] : 0) + 1) sac += WORTH[pos.board[m.from].toUpperCase()] >= 9 ? 2 : 1;
        if (!R.inCheck(next, 'b')) quiet++;
      }
      pos = next;
    });
    const b = pos.board, k = R.kingSq(b, 'b'), kr = Math.floor(k / 9), kc = k % 9, at = (r, c) => b[r * 9 + c];
    const checkers = [];
    b.forEach((p, s) => { if (p && p < 'a' && R.targets(b, s).includes(k)) checkers.push(s); });
    const has = (t) => { if (!tags.includes(t)) tags += t; };
    for (const s of checkers) {
      const p = b[s], r = Math.floor(s / 9), c = s % 9;
      if (p === 'C') {
        const step = r === kr ? Math.sign(kc - c) : 9 * Math.sign(kr - r);
        let q = s + step;
        while (b[q] === '') q += step;
        if (b[q] === 'N') has('h');
        if (b[q] === 'C') has('t');
        if (b[q] === 'a' && checkers.length === 1) has('m');
      }
      if (p === 'N' && kr === 0 && kc === 4) {
        if (r === 1 && (c === 2 || c === 6)) has('n');
        if (r === 2 && (c === 3 || c === 5)) has('q');
      }
      if (p === 'R') {
        b.forEach((x, y) => { if (x === 'R' && y !== s && !mated(without(b, y))) has('x'); });
        for (const y of [2 * 9 + 2, 2 * 9 + 6]) if (b[y] === 'N' && !mated(without(b, y))) has('d');
      }
      if ((p === 'R' || p === 'P') && kr === 0 && kc === 4 && r === 0 && (c === 3 || c === 5))
        for (let y = 1; y < 10; y++) if (at(y, 4) === 'C' && !mated(without(b, y * 9 + 4))) has('i');
    }
    // Có nước thoát nào chỉ bị cấm vì hai tướng nhìn nhau không?
    const K = R.kingSq(b, 'w');
    for (const m of b.flatMap((p, s) => (p && p > 'Z' ? R.targets(b, s).map((to) => ({ from: s, to })) : []))) {
      const after = R.apply(pos, m), g = R.kingSq(after.board, 'b');
      if (g % 9 !== K % 9) continue;
      const guarded = after.board.some((p, s) => p && p < 'a' && s !== K && R.targets(after.board, s).includes(g));
      if (!guarded && R.inCheck(after, 'b')) { has('b'); break; }
    }
    if (sac) has('s');
    if (quiet) has('l');
    const rating = Math.round(550 + 210 * n + 90 * Math.min(sac, 3) + 130 * Math.min(quiet, 2) + 3 * wide);
    return { tags, rating, sac, quiet };
  }

  /* Bài: "bàn cờ|lời giải nhanh nhất|đòn|độ khó|cách khác|nước hỏng". Mã bài là băm của thế cờ nên không đổi khi kho thay đổi thứ tự.
   * Cách khác: những lời giải bắt đầu bằng nước khác, cách nhau dấu phẩy (chỉ ghi nước đầu nếu lời giải quá dài). Nước hỏng: nước đầu nào làm mất thế thắng (xem pack). Cả hai do tools/make-answers.js tính. */
  function idOf(board) { let h = 2166136261; for (const c of board) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); }
  function parse(line, level) {
    const [board, moves, tags, rating, ways, lost] = line.split('|');
    return { id: level + '-' + idOf(board), level, fen: board + ' w - - 0 1', pv: moves.match(/.{4}/g), n: (moves.length / 4 + 1) / 2, tags, rating: Number(rating), ways: ways ? ways.split(',') : [], lost };
  }
  // Một tập nước đi của một thế cờ: xếp mọi nước đúng luật theo chữ cái, mỗi nước một bit, sáu bit một ký tự.
  const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', movesOf = (pos) => R.legalMoves(pos).map(R.toUci).sort();
  const pack = (pos, set) => { const l = movesOf(pos); let s = ''; for (let i = 0; i < l.length; i += 6) s += DIGITS[l.slice(i, i + 6).reduce((t, u, k) => t + (set.has(u) ? 1 << k : 0), 0)]; return s.replace(/A+$/, ''); };
  const unpack = (pos, s) => new Set(movesOf(pos).filter((_, i) => DIGITS.indexOf(s[Math.floor(i / 6)] || 'A') >> (i % 6) & 1));
  /* Tên bài chiếu bí: quân hai bên trên bàn ("Xe mã tốt đối xe pháo"), không lộ đòn. Bài nào còn trùng thì thêm chỗ đứng của tướng Đen,
   * rồi sĩ tượng của Đen, cuối cùng mới đánh số. Tên cùng số nước là duy nhất trong cả kho. */
  const MANY = ['', '', 'hai ', 'ba ', 'bốn ', 'năm '];
  const men = (board, kinds) => kinds.map(([k, name]) => { const c = board.split(k).length - 1; return c ? MANY[c] + name : ''; }).filter(Boolean).join(' ');
  function nameOf(fen) {
    const b = fen.split(' ')[0], s = `${men(b, [['R', 'xe'], ['N', 'mã'], ['C', 'pháo'], ['P', 'tốt']])} đối ${men(b, [['r', 'xe'], ['n', 'mã'], ['c', 'pháo'], ['p', 'tốt']]) || men(b, [['a', 'sĩ'], ['b', 'tượng']]) || 'tướng trơ'}`;
    return s[0].toUpperCase() + s.slice(1);
  }
  function nameAll(list) {
    const king = (p) => { const s = R.kingSq(R.parseFen(p.fen).board, 'b'), r = Math.floor(s / 9), c = s % 9; return `, tướng ${['', 'lên hàng hai ', 'lên hàng ba '][r]}${c === 4 ? 'ở giữa' : c < 4 ? 'lệch trái' : 'lệch phải'}`; };
    const guard = (p) => { const b = p.fen.split(' ')[0], g = men(b, [['a', 'sĩ'], ['b', 'tượng']]); return g === 'hai sĩ hai tượng' ? ', đủ sĩ tượng' : g ? `, còn ${g}` : ', hết sĩ tượng'; };
    const alike = () => { const m = new Map(); list.forEach((p) => { const k = p.name + p.n; (m.get(k) || m.set(k, []).get(k)).push(p); }); return [...m.values()].filter((x) => x.length > 1); };
    list.forEach((p) => { p.name = nameOf(p.fen); p.sub = `Chiếu bí trong ${p.n} nước`; });
    for (const more of [king, guard]) for (const same of alike()) if (new Set(same.map(more)).size > 1) same.forEach((p) => (p.name += more(p)));
    for (const same of alike()) same.forEach((p, i) => (p.name += `, bài ${i + 1}`));
    return list;
  }
  const LEVELS = ['', 'Nhập môn', 'Cơ bản', 'Trung cấp', 'Nâng cao', 'Cao thủ'];
  const levelOf = (n) => (n <= 2 ? n : n <= 4 ? 3 : n <= 6 ? 4 : 5);

  const api = { THEMES: T, classify, parse, pack, unpack, idOf, LEVELS, levelOf, bookId, opening, nameAll };
  if (typeof module !== 'undefined') module.exports = api; else root.Themes = api;
})(typeof self !== 'undefined' ? self : this);
