/* Trò chơi: ghép luật, bàn cờ và engine. */
(function () {
  const $ = (id) => document.getElementById(id);
  const R = Rules;

  /* Pikafish không có sẵn mức Elo. Cấp thấp = nghĩ ít + chọn ngẫu nhiên giữa các nước,
   * `spread` càng lớn (đơn vị: phần trăm tốt) thì càng hay chọn nước kém. */
  const LEVELS = [
    { name: 'Hai người cùng chơi', human: true },
    { name: 'Cấp 1 – Mới học', limit: 'nodes 400', multipv: 14, spread: 170 },
    { name: 'Cấp 2 – Dễ', limit: 'nodes 1500', multipv: 10, spread: 80 },
    { name: 'Cấp 3 – Vừa', limit: 'nodes 5000', multipv: 6, spread: 35 },
    { name: 'Cấp 4 – Khá', limit: 'nodes 20000', multipv: 4, spread: 14 },
    { name: 'Cấp 5 – Giỏi', limit: 'nodes 200000', multipv: 1, book: true },
    { name: 'Cấp 6 – Mạnh nhất', timed: true, multipv: 1, book: true },
  ];

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('kydai.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
  };
  const opt = Object.assign({ level: 3, side: 'w', time: 3000, showeval: true, live: false, book: true }, store.get('opt', {}));

  // g.positions[i] là thế cờ sau i nước. g.view là thế đang xem.
  let g = null, selected, thinking = false, arrows = [], review = null, puzzle = null, lesson = null, work = 0, flipped = false;
  let engineState = 'loading';

  const board = new Board($('board'), pick);
  const engine = new Engine((state, info) => {
    engineState = state;
    const el = $('engine');
    el.className = state;
    el.textContent = state === 'loading' ? `Đang tải engine: ${Math.round(info * 100)}%`
      : state === 'ready' ? `Pikafish sẵn sàng, ${engine.threads} luồng` : 'Lỗi: ' + info;
    if (g) render();
  });

  const latest = () => g.positions.length - 1;
  const now = () => g.positions[g.view];
  const atEnd = () => g.view === latest();
  const level = () => LEVELS[opt.level];
  const machineTurn = () => !puzzle && !lesson && !level().human && !g.result.over && g.positions[latest()].turn !== opt.side;
  const sideName = (s) => (s === 'w' ? 'Đỏ' : 'Đen');

  function makeGame(startFen, moves = []) {
    const game = { start: startFen, moves: [], notes: [], positions: [R.parseFen(startFen)], view: 0 };
    for (const u of moves) {
      const pos = game.positions[game.positions.length - 1];
      const m = R.legalMoves(pos).find((x) => R.toUci(x) === u);
      if (!m) throw new Error('Nước đi không hợp lệ: ' + u);
      push(game, m);
    }
    game.view = game.positions.length - 1;
    game.result = R.status(game.positions);
    return game;
  }
  function push(game, m) {
    const pos = game.positions[game.positions.length - 1];
    game.notes.push(R.notation(pos, m));
    game.moves.push(R.toUci(m));
    game.positions.push(R.apply(pos, m));
  }

  // Mọi việc bất đồng bộ kiểm tra `work`; đổi ván hay đổi thế là việc cũ hết hiệu lực.
  function stopWork() { work++; thinking = false; engine.cancel(); arrows = []; $('lines').innerHTML = ''; return work; }

  function setGame(game, { keep } = {}) {
    stopWork();
    g = game; selected = undefined; review = null;
    if (!keep) { puzzle = null; lesson = null; }
    $('report').innerHTML = '';
    setEval(null);
    render();
    next();
  }

  function play(m) {
    stopWork();
    if (!atEnd()) return;
    push(g, m);
    g.view = latest();
    g.result = R.status(g.positions);
    selected = undefined;
    review = null;
    $('report').innerHTML = '';
    if (!puzzle && !lesson) store.set('current', { start: g.start, moves: g.moves });
    render(true);
    if (puzzle) puzzleStep(); else next();
  }

  // Đến lượt ai thì làm việc đó.
  function next() {
    if (g.result.over || !atEnd()) return;
    if (machineTurn()) machineMove();
    else if (opt.live && !puzzle && !lesson) analyse('infinite', 3);
  }

  function searchArgs(extra) { return { fen: g.start, moves: g.moves.slice(0, g.view), ...extra }; }

  async function machineMove() {
    const mine = ++work, lv = level(), pos = now(), legal = R.legalMoves(pos);
    thinking = true;
    render();
    let uci = null;
    if (lv.book && opt.book && g.moves.length < 24) uci = await bookMove(pos, legal);
    if (mine !== work) return;
    if (!uci) {
      let res;
      try {
        res = await engine.search(searchArgs({ limit: lv.timed ? 'movetime ' + opt.time : lv.limit, multipv: Math.min(lv.multipv, legal.length), onInfo: (l) => setEval(l[0], pos.turn) }));
      } catch { if (mine === work) { thinking = false; render(); } return; }
      if (mine !== work || res.cancelled) return;
      uci = lv.spread ? weaken(res.lines, lv.spread) : res.best;
      if (res.lines[0]) setEval(res.lines[0], pos.turn);
    }
    thinking = false;
    play(legal.find((m) => R.toUci(m) === uci) || legal[0]);
  }

  function weaken(lines, spread) {
    if (!lines.length) return null;
    const top = Math.max(...lines.map((l) => l.cp));
    const w = lines.map((l) => Math.exp((l.cp - top) / spread));
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < lines.length; i++) if ((x -= w[i]) <= 0) return lines[i].pv[0];
    return lines[0].pv[0];
  }

  async function bookMove(pos, legal) {
    try {
      const url = 'https://www.chessdb.cn/chessdb.php?action=queryall&learn=0&board=' + encodeURIComponent(R.boardKey(pos));
      const res = await fetch(url, { signal: AbortSignal.timeout(2500), credentials: 'omit', referrerPolicy: 'no-referrer' });
      const list = (await res.text()).split('|').map((t) => ({ uci: (t.match(/move:([a-i]\d[a-i]\d)/) || [])[1], score: Number((t.match(/score:(-?\d+)/) || [])[1]) }))
        .filter((m) => Number.isFinite(m.score) && legal.some((l) => R.toUci(l) === m.uci));
      if (!list.length) return null;
      const top = Math.max(...list.map((m) => m.score)), good = list.filter((m) => m.score >= top - 2);
      return good[Math.floor(Math.random() * good.length)].uci;
    } catch { return null; }
  }

  // Đổi chuỗi nước UCI thành ký hiệu Việt Nam.
  function readable(pos, pv, max = 6) {
    const out = [];
    for (const u of pv.slice(0, max)) {
      const m = R.legalMoves(pos).find((x) => R.toUci(x) === u);
      if (!m) break;
      out.push(R.notation(pos, m));
      pos = R.apply(pos, m);
    }
    return out.join(' ');
  }
  const scoreText = (l, turn) => {
    const s = turn === 'w' ? 1 : -1;
    if (l.mate !== null) return `${(l.mate > 0) === (s > 0) ? "Đỏ" : "Đen"} thắng sau ${Math.abs(l.mate)}`;
    const v = (l.cp * s) / 100;
    return (v > 0 ? '+' : '') + v.toFixed(1);
  };

  function setEval(l, turn) {
    const bar = $('evalbar');
    const red = l ? (turn === 'w' ? l.win : 1 - l.win) : 0.5;
    bar.querySelector('i').style.height = red * 100 + '%';
    bar.querySelector('span').textContent = l ? (l.mate !== null ? '#' + Math.abs(l.mate) : scoreText(l, turn)) : '';
  }

  async function analyse(limit, multipv) {
    const mine = ++work, pos = now();
    const show = (lines) => {
      if (mine !== work) return;
      setEval(lines[0], pos.turn);
      arrows = lines.map((l, i) => ({ ...R.fromUci(l.pv[0]), rank: i }));
      $('lines').innerHTML = lines.map((l) => `<p><b>${scoreText(l, pos.turn)}</b> ${readable(pos, l.pv)}</p>`).join('') +
        `<small>Độ sâu ${lines[0].depth}. Điểm dương là Đỏ hơn; 1,0 ≈ hơn một tốt.</small>`;
      draw();
    };
    try {
      const res = await engine.search(searchArgs({ limit, multipv: Math.min(multipv, R.legalMoves(pos).length), onInfo: show }));
      if (mine === work && !res.cancelled && res.lines.length) show(res.lines);
    } catch { /* lỗi engine đã hiện ở đầu trang */ }
  }

  /* ---- Bấm trên bàn cờ ---- */
  function pick(s) {
    if (thinking || lesson || g.result.over || !atEnd() || machineTurn() || (puzzle && puzzle.locked)) return;
    const pos = now();
    if (selected !== undefined) {
      const m = R.legalMoves(pos, selected).find((x) => x.to === s);
      if (m) { play(m); return; }
    }
    selected = R.sideOf(pos.board[s]) === pos.turn && s !== selected ? s : undefined;
    draw();
  }

  /* ---- Vẽ ---- */
  function draw(animate) {
    const pos = now(), u = g.moves[g.view - 1];
    board.flipped = flipped;
    board.draw({ board: pos.board, last: u && R.fromUci(u), selected, arrows, animate,
      targets: selected === undefined ? [] : R.legalMoves(pos, selected).map((m) => m.to),
      check: R.inCheck(pos, pos.turn) ? R.kingSq(pos.board, pos.turn) : undefined });
    $('evalbar').classList.toggle('flip', flipped);
  }

  function statusText() {
    if (puzzle) return puzzle.text;
    if (lesson) return `${lesson.name}: nước ${g.view}/${g.moves.length}. Bấm ▶ để xem tiếp.`;
    if (!atEnd()) return `Đang xem lại nước ${g.view}/${g.moves.length}`;
    const r = g.result;
    if (r.over) return r.winner ? `${sideName(r.winner)} thắng: ${r.reason}` : `Hoà: ${r.reason}`;
    if (machineTurn()) return engineState === 'ready' ? 'Máy đang nghĩ…' : engineState === 'error' ? 'Engine chưa chạy được' : 'Chờ tải engine…';
    const mine = level().human ? `Lượt ${sideName(now().turn)}` : 'Đến lượt anh';
    return mine + (r.check ? ' – đang bị chiếu!' : '');
  }

  function render(animate) {
    draw(animate);
    $('status').textContent = statusText();
    const off = g.positions[0].turn === 'b' ? 1 : 0;
    let html = '';
    g.notes.forEach((n, i) => {
      const k = i + off;
      if (k % 2 === 0) html += `<span>${k / 2 + 1}.</span>`;
      else if (i === 0) html += '<span>1.</span><span>…</span>';
      const mark = review && review[i] ? review[i].kind : '';
      html += `<button data-i="${i + 1}" class="${i + 1 === g.view ? 'on ' : ''}${mark}">${n}${mark === 'bad' ? ' ??' : mark === 'weak' ? ' ?' : ''}</button>`;
    });
    $('movelist').innerHTML = html;
    const on = $('movelist').querySelector('.on');
    if (on) $('movelist').scrollTop = on.offsetTop - $('movelist').offsetTop - 80;
    $('first').disabled = $('prev').disabled = g.view === 0;
    $('next').disabled = $('last').disabled = atEnd();
    $('resume').hidden = atEnd() && !lesson;
    $('undo').disabled = !g.moves.length || !!lesson || !!puzzle;
    $('hint').disabled = $('review').disabled = engineState !== 'ready' || !!puzzle;
    if (thinking || g.result.over && atEnd()) $('hint').disabled = true;
    if (!g.moves.length) $('review').disabled = true;
    $('save').disabled = !g.moves.length || !!puzzle;
    $('fen').value = R.toFen(now());
    $('evalbar').hidden = !opt.showeval;
    $('timebox').hidden = !level().timed;
    document.querySelectorAll('#puzzles button').forEach((b) => b.classList.toggle('on', !!puzzle && Number(b.dataset.p) === puzzle.index));
  }

  function go(i) {
    const to = Math.max(0, Math.min(latest(), i));
    if (to === g.view || (puzzle && puzzle.locked)) return;
    const forward = to === g.view + 1;
    stopWork();
    g.view = to;
    selected = undefined;
    if (review) {
      const item = review[to - 1];
      if (item && item.kind) arrows = [];
      if (item && item.after) setEval(item.after, item.afterTurn);
    }
    render(forward);
    next();
  }

  /* ---- Phân tích cả ván ---- */
  async function runReview() {
    stopWork();
    const mine = ++work, evals = [], total = g.positions.length;
    $('review').disabled = true;
    for (let i = 0; i < total; i++) {
      $('report').innerHTML = `<p>Đang phân tích ${i + 1}/${total}…</p>`;
      const pos = g.positions[i], st = R.status(g.positions.slice(0, i + 1));
      if (st.over) {
        const win = st.winner === null ? 0.5 : st.winner === pos.turn ? 1 : 0;
        evals.push({ win, cp: (win - 0.5) * 60000, mate: null, pv: [] });
        continue;
      }
      let res;
      try { res = await engine.search({ fen: g.start, moves: g.moves.slice(0, i), limit: 'nodes 300000' }); } catch { return; }
      if (mine !== work) return;
      evals.push(res.lines[0] || { win: 0.5, cp: 0, mate: null, pv: [] });
    }
    review = g.moves.map((u, i) => {
      const loss = evals[i].win - (1 - evals[i + 1].win), best = evals[i].pv[0];
      const kind = best && best !== u ? (loss >= 0.2 ? 'bad' : loss >= 0.1 ? 'weak' : '') : '';
      return { kind, loss, best: evals[i].pv, after: evals[i + 1], afterTurn: g.positions[i + 1].turn };
    });
    const red = evals.map((e, i) => (g.positions[i].turn === 'w' ? e.win : 1 - e.win));
    const x = (i) => (i / Math.max(1, total - 1)) * 380, y = (v) => 4 + (1 - v) * 82;
    const items = review.map((r, i) => (r.kind ? `<li><button data-i="${i}"><b>${Math.floor((i + (g.positions[0].turn === 'b' ? 1 : 0)) / 2) + 1}. ${sideName(g.positions[i].turn)} ${g.notes[i]}</b> ${r.kind === 'bad' ? 'sai lầm' : 'nước yếu'}, mất ${Math.round(r.loss * 100)}% cơ hội. Nên đi ${readable(g.positions[i], r.best, 3)}</button></li>` : '')).join('');
    $('report').innerHTML = `<svg viewBox="0 0 380 90" role="img" aria-label="Biểu đồ ưu thế của Đỏ theo từng nước"><path d="M0 45H380" stroke="#3a4e46"/><path fill="none" stroke="#e8b64c" stroke-width="2" d="M${red.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}"/></svg>
      <small>Đường càng cao Đỏ càng ưu.</small><ul>${items || '<li>Không có sai lầm lớn nào. Rất tốt!</li>'}</ul>`;
    $('report').querySelector('svg').onclick = (e) => { const b = e.currentTarget.getBoundingClientRect(); go(Math.round(((e.clientX - b.left) / b.width) * (total - 1))); };
    $('report').querySelectorAll('li button').forEach((b) => (b.onclick = () => {
      const i = Number(b.dataset.i);
      go(i);
      arrows = [{ ...R.fromUci(review[i].best[0]), rank: 0 }];
      draw();
    }));
    render();
  }

  /* ---- Bài tập chiếu bí ---- */
  function startPuzzle(index) {
    const p = LESSONS.puzzles[index];
    const game = makeGame(p.fen);
    puzzle = { index, left: p.mate, side: game.positions[0].turn, locked: false,
      text: `Bài ${index + 1}: ${sideName(game.positions[0].turn)} đi, chiếu bí trong ${p.mate} nước` };
    lesson = null;
    flipped = puzzle.side === 'b';
    setGame(game, { keep: true });
  }

  async function puzzleStep() {
    const mine = work, p = puzzle;
    const wrong = () => {
      p.locked = true;
      p.text = 'Chưa đúng, đối phương thoát được. Anh thử lại nhé.';
      render();
      setTimeout(() => { if (puzzle === p && mine === work) startPuzzle(p.index); }, 1600);
    };
    if (g.result.over) {
      if (g.result.winner !== p.side) return wrong();
      p.locked = true;
      p.text = `Chính xác, ${g.result.reason.toLowerCase()}! Anh chọn bài tiếp theo.`;
      const done = store.get('solved', []);
      if (!done.includes(LESSONS.puzzles[p.index].fen)) store.set('solved', [...done, LESSONS.puzzles[p.index].fen]);
      drawPuzzles();
      return render();
    }
    p.left--;
    if (p.left <= 0) return wrong();
    p.locked = true;
    p.text = 'Đang kiểm tra…';
    render();
    let res;
    try { res = await engine.search(searchArgs({ limit: 'nodes 300000' })); } catch { p.text = 'Cần engine để chấm bài'; return render(); }
    if (mine !== work || puzzle !== p) return;
    const l = res.lines[0];
    if (!l || l.mate === null || l.mate >= 0 || -l.mate > p.left) return wrong();
    push(g, R.legalMoves(now()).find((m) => R.toUci(m) === res.best));
    g.view = latest();
    g.result = R.status(g.positions);
    p.locked = false;
    p.text = `Đúng rồi! Còn ${p.left} nước nữa`;
    render(true);
  }

  function drawPuzzles() {
    const done = store.get('solved', []);
    let html = '', group = 0;
    LESSONS.puzzles.forEach((p, i) => {
      if (p.mate !== group) { group = p.mate; html += `<h3>Chiếu bí trong ${group} nước</h3>`; }
      const ok = done.includes(p.fen);
      html += `<button data-p="${i}" class="${ok ? 'done' : ''}" aria-label="Bài ${i + 1}${ok ? ', đã giải' : ''}">${i + 1}${ok ? ' ✓' : ''}</button>`;
    });
    $('puzzles').innerHTML = html;
  }

  /* ---- Tàn cuộc và cổ phổ: chơi thật với máy mạnh nhất ---- */
  function practise(fen, note) {
    const game = makeGame(fen);
    opt.level = LEVELS.length - 1; opt.side = game.positions[0].turn;
    $('level').value = opt.level; $('side').value = opt.side;
    saveOpt();
    flipped = opt.side === 'b';
    setGame(game);
    store.set('current', { start: game.start, moves: [] });
    tab('game');
    $('status').textContent = note;
    showBoard();
  }
  function drawClassics() {
    const [a, b] = $('clen').value.split('-').map(Number), book = $('cbook').value;
    $('classics').innerHTML = LIBRARY.classics.map((c, i) => (c.mate < a || c.mate > b || (book && c.book !== book) ? '' : `<button data-c="${i}">${c.name || 'Thế ' + (i + 1)}<small>${c.han} · ${c.mate} nước</small></button>`)).join('');
  }

  /* ---- Quay màn hình kèm micro ---- */
  let rec = null;
  async function toggleRecord() {
    if (rec) { rec.stop(); return; }
    const info = $('recinfo'), extra = [];
    let screen;
    try {
      screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true });
    } catch { info.textContent = 'Chưa quay: anh chưa chọn màn hình.'; return; }
    const ctx = new AudioContext(), dest = ctx.createMediaStreamDestination();
    let mic = null, micMissing = false;
    if ($('mic').checked) { try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { micMissing = true; } }
    for (const s of [mic, screen]) if (s && s.getAudioTracks().length) { ctx.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(dest); extra.push(s); }
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    const chunks = [], t0 = Date.now();
    rec = new MediaRecorder(new MediaStream([...screen.getVideoTracks(), ...(extra.length ? dest.stream.getAudioTracks() : [])]), { mimeType: type, videoBitsPerSecond: 8e6 });
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const clock = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); info.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${micMissing ? ' (không có micro)' : ''}`; }, 500);
    screen.getVideoTracks()[0].addEventListener('ended', () => { if (rec && rec.state !== 'inactive') rec.stop(); });
    rec.onstop = async () => {
      clearInterval(clock);
      for (const s of [mic, screen]) if (s) s.getTracks().forEach((t) => t.stop());
      ctx.close();
      rec = null;
      $('rec').textContent = '● Quay màn hình';
      const blob = new Blob(chunks, { type });
      info.textContent = 'Đang lưu…';
      try {
        const res = await fetch('/api/convert', { method: 'POST', body: blob });
        if (!res.ok) throw 0;
        const { name } = await res.json();
        info.innerHTML = `Đã lưu <a href="videos/${name}.mp4" download>videos/${name}.mp4</a>`;
      } catch {
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'co-tuong.' + (type.includes('mp4') ? 'mp4' : 'webm') });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        info.textContent = 'Đã tải bản quay về máy.';
      }
    };
    rec.start(1000);
    $('rec').textContent = '■ Dừng quay';
  }

  // Mở xưởng video với đúng nội dung đang xem.
  function toVideo() {
    if (lesson) store.set('studio', { source: 'opening', item: LESSONS.openings.indexOf(lesson) });
    else if (puzzle) store.set('studio', { source: 'puzzle', item: puzzle.index });
    else {
      const c = LIBRARY.classics.findIndex((x) => x.fen === g.start), b = LIBRARY.basics.findIndex((x) => x.fen === g.start);
      if (c >= 0) store.set('studio', { source: 'classic', item: c });
      else if (b >= 0) store.set('studio', { source: 'basic', item: b });
      else if (g.moves.length) { store.set('current', { start: g.start, moves: g.moves }); store.set('studio', { source: 'board' }); }
      else store.set('studio', { source: 'fen', fen: R.toFen(now()) });
    }
    location.href = 'studio.html';
  }

  /* ---- Ván đã lưu ---- */
  function drawSaved() {
    const list = store.get('games', []), box = $('saved');
    box.innerHTML = list.length ? '' : '<p class="note">Chưa có ván nào. Bấm "Lưu ván" trong lúc chơi để giữ lại.</p>';
    list.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'row';
      const open = document.createElement('button'), del = document.createElement('button');
      open.className = 'open';
      open.textContent = `${new Date(s.at).toLocaleString('vi-VN')} – ${s.moves.length} nước${s.result ? ', ' + s.result : ''}`;
      open.onclick = () => { try { opt.level = 0; $('level').value = 0; store.set('opt', opt); setGame(makeGame(s.start, s.moves)); tab('game'); } catch (e) { alert(e.message); } };
      del.textContent = 'Xoá';
      del.onclick = () => { if (confirm('Xoá ván này?')) { list.splice(i, 1); store.set('games', list); drawSaved(); } };
      row.append(open, del);
      box.append(row);
    });
  }

  // Trên điện thoại bàn cờ nằm phía trên danh sách bài.
  const showBoard = () => $('board').scrollIntoView({ block: 'nearest' });

  function tab(name) {
    for (const n of ['game', 'learn', 'saved']) {
      $('tab-' + n).setAttribute('aria-selected', n === name);
      $('pane-' + n).hidden = n !== name;
    }
    if (name === 'saved') drawSaved();
  }

  /* ---- Nút bấm ---- */
  for (const n of ['game', 'learn', 'saved']) $('tab-' + n).onclick = () => tab(n);
  $('level').innerHTML = LEVELS.map((l, i) => `<option value="${i}">${l.name}</option>`).join('');
  $('level').value = opt.level; $('side').value = opt.side; $('time').value = opt.time;
  const saveOpt = () => store.set('opt', opt);
  function newGame() { flipped = !level().human && opt.side === 'b'; store.set('current', null); setGame(makeGame(R.START)); }
  $('new').onclick = () => { if (!g.moves.length || g.result.over || puzzle || lesson || confirm('Bỏ ván đang chơi và bắt đầu ván mới?')) newGame(); };
  $('level').onchange = (e) => { opt.level = Number(e.target.value); saveOpt(); stopWork(); render(); next(); };
  $('side').onchange = (e) => { opt.side = e.target.value; saveOpt(); flipped = opt.side === 'b'; stopWork(); render(); next(); };
  $('time').onchange = (e) => { opt.time = Number(e.target.value); saveOpt(); };
  $('undo').onclick = () => {
    stopWork();
    // Chơi với máy: lùi về lượt gần nhất của người chơi.
    let n = g.moves.length - 1;
    if (!level().human) while (n > 0 && g.positions[n].turn !== opt.side) n--;
    setGame(makeGame(g.start, g.moves.slice(0, n)));
    store.set('current', { start: g.start, moves: g.moves });
  };
  $('hint').onclick = () => { stopWork(); analyse('movetime 1500', 1); };
  $('flip').onclick = () => { flipped = !flipped; draw(); };
  $('save').onclick = () => {
    const list = store.get('games', []);
    list.unshift({ at: Date.now(), start: g.start, moves: g.moves, result: g.result.over ? (g.result.winner ? sideName(g.result.winner) + ' thắng' : 'hoà') : '' });
    store.set('games', list.slice(0, 100));
    $('status').textContent = 'Đã lưu ván cờ';
  };
  $('movelist').onclick = (e) => { const b = e.target.closest('button'); if (b) go(Number(b.dataset.i)); };
  $('first').onclick = () => go(0);
  $('prev').onclick = () => go(g.view - 1);
  $('next').onclick = () => go(g.view + 1);
  $('last').onclick = () => go(latest());
  $('resume').onclick = () => { const moves = g.moves.slice(0, g.view); setGame(makeGame(g.start, moves)); store.set('current', { start: g.start, moves }); };
  $('review').onclick = runReview;
  for (const k of ['showeval', 'live', 'book']) {
    $(k).checked = opt[k];
    $(k).onchange = (e) => { opt[k] = e.target.checked; saveOpt(); if (k === 'live' && !thinking) { stopWork(); next(); } render(); };
  }
  $('loadfen').onclick = () => { try { setGame(makeGame($('fen').value)); } catch (e) { alert(e.message); } };
  $('openings').innerHTML = LESSONS.openings.map((o, i) => `<button data-o="${i}">${o.name}<small>${o.about}</small></button>`).join('');
  $('openings').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const o = LESSONS.openings[b.dataset.o], game = makeGame(R.START, o.moves);
    game.view = 0;
    lesson = o; puzzle = null; flipped = false;
    setGame(game, { keep: true });
    tab('game');
    showBoard();
  };
  $('puzzles').onclick = (e) => { const b = e.target.closest('button'); if (b) { startPuzzle(Number(b.dataset.p)); showBoard(); } };
  $('basics').innerHTML = LIBRARY.basics.map((b, i) => `<button data-b="${i}">${b.name}<small>${b.about}</small></button>`).join('');
  $('basics').onclick = (e) => { const b = e.target.closest('button'), x = b && LIBRARY.basics[b.dataset.b]; if (x) practise(x.fen, x.result === 'win' ? `${x.name}: anh cầm Đỏ, tìm cách thắng` : `${x.name}: lý thuyết là hoà, anh thử xem`); };
  $('classics').onclick = (e) => { const b = e.target.closest('button'), x = b && LIBRARY.classics[b.dataset.c]; if (x) practise(x.fen, `${x.name || 'Cổ phổ'}: Đỏ đi, thắng trong ${x.mate} nước`); };
  $('cbook').onchange = $('clen').onchange = drawClassics;
  $('rec').onclick = toggleRecord;
  $('tovideo').onclick = toVideo;
  document.addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') go(g.view - 1); else if (e.key === 'ArrowRight') go(g.view + 1);
  });

  drawPuzzles();
  drawClassics();
  flipped = !level().human && opt.side === 'b';
  const saved = store.get('current', null);
  try { setGame(saved ? makeGame(saved.start, saved.moves) : makeGame(R.START)); } catch { setGame(makeGame(R.START)); }
})();
