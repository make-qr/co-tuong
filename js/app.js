/* Trò chơi: ghép luật, bàn cờ và engine. */
(function () {
  const $ = (id) => document.getElementById(id);
  const R = Rules;

  /* Pikafish không có sẵn mức Elo. Cấp thấp = nghĩ ít + chọn ngẫu nhiên giữa các nước,
   * `spread` càng lớn (đơn vị: phần trăm tốt) thì càng hay chọn nước kém. */
  const LEVELS = [
    { name: 'Hai người chơi', human: true },
    { name: 'Cấp 1', about: 'Mới học', limit: 'nodes 400', multipv: 14, spread: 170 },
    { name: 'Cấp 2', about: 'Dễ', limit: 'nodes 1500', multipv: 10, spread: 80 },
    { name: 'Cấp 3', about: 'Vừa', limit: 'nodes 5000', multipv: 6, spread: 35 },
    { name: 'Cấp 4', about: 'Khá', limit: 'nodes 20000', multipv: 4, spread: 14 },
    { name: 'Cấp 5', about: 'Giỏi', limit: 'nodes 200000', multipv: 1, book: true },
    { name: 'Cấp 6', about: 'Mạnh nhất', timed: true, multipv: 1, book: true },
  ];

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('kydai.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
  };
  const opt = Object.assign({ level: 3, side: 'w', time: 3000, machine: 3, turn: 'fixed', showeval: true, live: false, book: true, mic: true }, store.get('opt', {}));

  // g.positions[i] là thế cờ sau i nước. g.view là thế đang xem.
  let g = null, selected, thinking = false, arrows = [], review = null, work = 0, flipped = false;
  let engineState = 'loading';

  const board = new Board($('board'), pick);
  const engine = new Engine((state, info) => {
    engineState = state;
    const el = $('engine');
    el.className = state;
    el.textContent = state === 'loading' ? `Đang tải máy cờ: ${Math.round(info * 100)}%` : state === 'ready' ? '' : 'Lỗi: ' + info;
    if (g) render();
  });

  const latest = () => g.positions.length - 1;
  const now = () => g.positions[g.view];
  const atEnd = () => g.view === latest();
  const level = () => LEVELS[opt.level];
  const machineTurn = () => !level().human && !g.result.over && g.positions[latest()].turn !== opt.side;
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

  function setGame(game) {
    stopWork();
    g = game; selected = undefined; review = null;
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
    store.set('current', { start: g.start, moves: g.moves });
    render(true);
    next();
    turnBoard();
  }

  // Đến lượt ai thì làm việc đó.
  function next() {
    if (g.result.over || !atEnd()) return;
    if (machineTurn()) machineMove();
    else if (opt.live) analyse('infinite', 3);
  }
  // Hai người chuyền tay nhau: xem xong nước vừa đi rồi bàn mới quay về phía người sắp đi.
  let turning = 0;
  const home = () => (level().human ? opt.turn === 'turn' && g && g.positions[latest()].turn === 'b' : opt.side === 'b');
  function turnBoard() {
    clearTimeout(turning);
    if (!level().human || opt.turn !== 'turn' || g.result.over) return;
    const game = g;
    turning = setTimeout(() => { if (g === game && atEnd() && flipped !== home()) { flipped = home(); draw(); } }, g.result.check ? 1900 : 750); // đang chiếu thì đợi hiệu ứng xong
  }

  function searchArgs(extra) { return { fen: g.start, moves: g.moves.slice(0, g.view), ...extra }; }

  async function machineMove() {
    const mine = ++work, lv = level(), pos = now(), legal = R.legalMoves(pos), began = Date.now();
    thinking = true;
    render(null); // chỉ đổi chữ: vẽ lại bàn sẽ cắt ngang hiệu ứng của nước vừa đi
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
    // Máy đáp quá nhanh thì người chơi không kịp thấy nước mình vừa đi.
    const rest = Board.motion === 'off' ? 0 : (g.result.check ? 1700 : 650) - (Date.now() - began);
    if (rest > 0 && g.moves.length) { await new Promise((r) => setTimeout(r, rest)); if (mine !== work) return; }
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
    bar.querySelector('i').style.setProperty('--v', red * 100 + '%');
    bar.title = l ? `Ưu thế của Đỏ: ${scoreText(l, turn)}` : 'Ưu thế của Đỏ';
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
    } catch { /* lỗi đã hiện ở dòng trạng thái */ }
  }

  /* ---- Bấm trên bàn cờ ---- */
  function pick(s) {
    if (thinking || g.result.over || !atEnd() || machineTurn()) return;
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
    if (!atEnd()) return `Đang xem lại nước ${g.view}/${g.moves.length}`;
    const r = g.result;
    if (r.over) return r.winner ? `${sideName(r.winner)} thắng: ${r.reason}` : `Hoà: ${r.reason}`;
    if (machineTurn()) return engineState === 'ready' ? 'Máy đang nghĩ…' : engineState === 'error' ? 'Máy cờ chưa chạy được' : 'Đang chờ máy cờ…';
    const mine = level().human ? `Lượt ${sideName(now().turn)}` : 'Đến lượt bạn';
    return mine + (r.check ? ' – đang bị chiếu!' : '');
  }

  function render(animate) {
    if (animate !== null) draw(animate);
    $('status').textContent = statusText();
    $('where').textContent = level().human ? 'Hai người chơi, chung một máy' : `Chơi với máy ${level().name.toLowerCase()} · Bạn cầm ${sideName(opt.side)}`;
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
    $('resume').hidden = atEnd();
    $('undo').disabled = !g.moves.length;
    $('hint').disabled = $('review').disabled = engineState !== 'ready';
    if (thinking || g.result.over && atEnd()) $('hint').disabled = true;
    if (!g.moves.length) $('review').disabled = true;
    $('save').disabled = !g.moves.length;
    $('fen').value = R.toFen(now());
    $('evalbar').hidden = !opt.showeval;
    $('review').disabled ||= g.moves.length < 2;
  }

  function go(i) {
    const to = Math.max(0, Math.min(latest(), i));
    if (to === g.view) return;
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
    $('report').innerHTML = `<svg viewBox="0 0 380 90" role="img" aria-label="Biểu đồ ưu thế của Đỏ theo từng nước"><path d="M0 45H380" stroke="var(--line)"/><path fill="none" stroke="var(--red)" stroke-width="2" d="M${red.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}"/></svg>
      <small>Đường càng cao Đỏ càng ưu.</small><ul>${items || '<li>Không có sai lầm lớn nào. Rất tốt!</li>'}</ul>`;
    $('report').scrollIntoView({ block: 'nearest' });
    $('report').querySelector('svg').onclick = (e) => { const b = e.currentTarget.getBoundingClientRect(); go(Math.round(((e.clientX - b.left) / b.width) * (total - 1))); };
    $('report').querySelectorAll('li button').forEach((b) => (b.onclick = () => {
      const i = Number(b.dataset.i);
      go(i);
      arrows = [{ ...R.fromUci(review[i].best[0]), rank: 0 }];
      draw();
    }));
    render();
  }

  /* ---- Tàn cuộc và cổ phổ: chơi thật với máy mạnh nhất ---- */
  function practise(fen, note) {
    const game = makeGame(fen);
    opt.level = LEVELS.length - 1; opt.side = game.positions[0].turn;
    saveOpt();
    flipped = opt.side === 'b';
    setGame(game);
    store.set('current', { start: game.start, moves: [] });
    $('where').textContent = note;
  }
  /* ---- Quay màn hình kèm micro ---- */
  let rec = null;
  const recording = (on) => { $('rec').querySelector('span').textContent = on ? 'Dừng quay' : 'Quay màn hình'; $('rec').setAttribute('aria-pressed', on); };
  async function toggleRecord() {
    if (rec) { rec.stop(); return; }
    const info = $('recinfo'), extra = [];
    let screen;
    try {
      screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true });
    } catch { info.textContent = 'Chưa quay vì bạn chưa chọn màn hình.'; return; }
    const ctx = new AudioContext(), dest = ctx.createMediaStreamDestination();
    let mic = null, micMissing = false;
    if (opt.mic) { try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { micMissing = true; } }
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
      recording(false);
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
    recording(true);
  }

  /* ---- Ván đã lưu ---- */
  function drawSaved() {
    const list = store.get('games', []), box = $('saved');
    box.innerHTML = list.length ? '' : '<p class="note">Chưa có ván nào. Trong lúc chơi, bấm Thêm rồi "Lưu ván này" để giữ lại.</p>';
    list.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'saved';
      const open = document.createElement('button'), del = document.createElement('button');
      open.className = 'open';
      open.textContent = `${new Date(s.at).toLocaleString('vi-VN')} – ${s.moves.length} nước${s.result ? ', ' + s.result : ''}`;
      open.onclick = () => { try { opt.level = 0; saveOpt(); setGame(makeGame(s.start, s.moves)); $('saves').close(); } catch (e) { alert(e.message); } };
      del.textContent = 'Xoá';
      del.onclick = () => { if (confirm('Xoá ván này?')) { list.splice(i, 1); store.set('games', list); drawSaved(); } };
      row.append(open, del);
      box.append(row);
    });
  }

  /* ---- Nút bấm ---- */
  const saveOpt = () => store.set('opt', opt);
  function newGame() { store.set('current', null); flipped = !level().human && opt.side === 'b'; setGame(makeGame(R.START)); }
  // Hộp "Ván mới": chọn xong mới áp dụng, nên mở ra xem rồi đóng lại thì ván đang chơi không đổi.
  let want = {};
  function choices() {
    $('level').innerHTML = LEVELS.map((l, i) => l.human ? '' : `<button data-level="${i}" aria-pressed="${i === want.level}"><b>${l.name}</b><small>${l.about}</small></button>`).join('');
    document.querySelectorAll('#setup [data-seg]').forEach((x) => x.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(want[x.dataset.seg]))));
    const human = !!LEVELS[want.level].human;
    $('foe').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.foe === 'human') === human));
    $('machinebox').hidden = human; $('humanbox').hidden = !human; $('timebox').hidden = !LEVELS[want.level].timed;
    $('keep').hidden = !g.moves.length || g.result.over;
  }
  function setup() { want = { level: opt.level, machine: opt.level || opt.machine, side: opt.side, time: opt.time, turn: opt.turn }; choices(); $('setup').showModal(); }
  $('new').onclick = setup;
  $('foe').onclick = (e) => { const b = e.target.closest('[data-foe]'); if (b) { want.level = b.dataset.foe === 'human' ? 0 : want.machine; choices(); } };
  $('level').onclick = (e) => { const b = e.target.closest('[data-level]'); if (b) { want.level = want.machine = Number(b.dataset.level); choices(); } };
  document.querySelectorAll('#setup [data-seg]').forEach((x) => (x.onclick = (e) => { const b = e.target.closest('button'); if (b) { want[x.dataset.seg] = x.dataset.seg === 'time' ? Number(b.dataset.v) : b.dataset.v; choices(); } }));
  $('begin').onclick = () => { Object.assign(opt, want); saveOpt(); $('setup').close(); newGame(); };
  $('keep').onclick = () => { Object.assign(opt, want); saveOpt(); $('setup').close(); flipped = home(); stopWork(); render(); next(); };
  $('games').onclick = () => { drawSaved(); $('saves').showModal(); };
  $('more').onclick = () => {
    const m = $('menu'), b = $('more').getBoundingClientRect(), phone = getComputedStyle(document.querySelector('header .site')).display === 'none';
    m.showModal(); m.scrollTop = 0;
    m.style.cssText = phone ? '' : `margin:0;inset:auto ${innerWidth - b.right}px ${innerHeight - b.top + 8}px auto;max-height:${b.top - 20}px`;
  };
  for (const id of ['menu', 'setup', 'saves']) $(id).addEventListener('click', (e) => { if (e.target === $(id) || (id === 'menu' && e.target.closest('.act'))) $(id).close(); });
  $('closesetup').onclick = () => $('setup').close(); $('closesaves').onclick = () => $('saves').close();
  $('undo').onclick = () => {
    stopWork();
    // Chơi với máy: lùi về lượt gần nhất của người chơi.
    let n = g.moves.length - 1;
    if (!level().human) while (n > 0 && g.positions[n].turn !== opt.side) n--;
    setGame(makeGame(g.start, g.moves.slice(0, n)));
    store.set('current', { start: g.start, moves: g.moves });
    turnBoard();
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
  document.querySelectorAll('#menu .switch').forEach((b) => {
    const k = b.dataset.opt || 'mic', show = () => b.setAttribute('aria-pressed', !!opt[k]);
    show();
    b.onclick = () => { opt[k] = !opt[k]; saveOpt(); show(); if (k === 'live' && !thinking) { stopWork(); next(); } if (k !== 'mic') render(); };
  });
  $('loadfen').onclick = () => { try { setGame(makeGame($('fen').value)); $('menu').close(); } catch (e) { alert(e.message); } };
  $('rec').onclick = toggleRecord;
  document.addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowLeft') go(g.view - 1); else if (e.key === 'ArrowRight') go(g.view + 1);
  });

  flipped = !level().human && opt.side === 'b';
  window.addEventListener('skin', () => g && draw());
  // Trang học gửi sang một thế cờ để đánh tiếp với máy.
  const open = store.get('open', null);
  store.set('open', null);
  if (open) { practise(open.fen, open.note); return; }
  const saved = store.get('current', null);
  try { setGame(saved ? makeGame(saved.start, saved.moves) : makeGame(R.START)); } catch { setGame(makeGame(R.START)); }
  if (g.moves.length && flipped !== home()) { flipped = home(); draw(); }
  if (!saved && !store.get('opt', null)) setup(); // lần đầu vào: chọn chơi với ai trước
})();
