/* Trang học cờ. Hai chế độ: xem bài giảng (view) và giải bài (solve). */
(function () {
  const $ = (id) => document.getElementById(id);
  const R = Rules, V = Video, T = Themes;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('kydai.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
  };
  const me = Object.assign({ done: {}, wrong: {}, rating: 900, days: 0, last: '', solved: 0 }, store.get('learn', {}));
  const save = () => store.set('learn', me);
  const today = () => new Date().toLocaleDateString('sv');

  /* Engine nặng 50 MB nên chỉ tải khi thật sự cần. */
  let engine = null;
  function getEngine() {
    return engine ||= new Engine((state, info) => { $('engine').className = state; $('engine').textContent = state === 'loading' ? `Đang tải engine: ${Math.round(info * 100)}%` : state === 'ready' ? 'Engine sẵn sàng' : 'Lỗi: ' + info; });
  }

  const board = new Board($('board'), pick);
  let pos, last = null, selected, arrows = [], mode = 'solve', locked = false, work = 0;
  let task = null;      // bài đang giải
  let list = null;      // { title, items, at } để bấm "Bài tiếp"
  let lesson = null;    // { title, frames, at, then }
  let tab = 'course', open = null, timer = 0;

  /* ---- Kho bài ---- */
  const files = {};
  const text = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error('Không tải được kho bài'); return r.text(); };
  const level = (n) => files[n] ||= text(`data/bai-${n}.txt`).then((t) => t.split('\n').filter(Boolean).map((l) => T.parse(l, n))).catch((e) => { delete files[n]; throw e; });
  const byIds = async (ids) => { const lv = [...new Set(ids.map((i) => Number(i[0])))], maps = {}; await Promise.all(lv.map(async (n) => { maps[n] = new Map((await level(n)).map((p) => [p.id, p])); })); return ids.map((i) => maps[i[0]].get(i)).filter(Boolean); };
  let privateBooks = [];
  const bookKey = (b) => 's' + b.order;
  const privateBook = (b) => files[bookKey(b)] ||= text(`data/rieng/${b.file}.txt`).then((t) => t.split('\n').map((l, i) => { const [f, goal] = l.split('|'); return { id: bookKey(b) + '-' + T.idOf(f), fen: f + ' - - 0 1', goal, name: `${b.name}, bài ${i + 1}` }; }));
  const classics = (book) => LIBRARY.classics.filter((c) => c.book === book).map((c, i) => {
    const pv = c.pv.split(' '), full = pv.length >= 2 * c.mate - 1;
    return { id: 'c-' + T.idOf(c.fen), fen: c.fen, goal: 'w', n: c.mate, pv: full ? pv.slice(0, 2 * c.mate - 1) : null, name: c.name ? `${c.name} (${c.han})` : `Thế ${i + 1} (${c.han})` };
  });
  const basics = () => LIBRARY.basics.map((b) => ({ id: 'b-' + T.idOf(b.fen), fen: b.fen, goal: b.result === 'win' ? 'w' : 'any', name: b.name, about: b.about }));

  /* ---- Giải bài ---- */
  function start(p, from) {
    work++;
    if (engine) engine.cancel();
    clearInterval(timer);
    if (from) list = from;
    mode = 'solve'; lesson = null;
    pos = R.parseFen(p.fen); last = null; selected = undefined; arrows = []; locked = false;
    task = { p, line: p.pv ? p.pv.slice() : null, k: 0, left: p.n || 0, hero: p.goal === 'd' ? 'b' : 'w', failed: false, hints: 0, over: false, positions: [pos], notes: [], ucis: [] };
    board.flipped = task.hero === 'b';
    const id = p.id || '';
    $('where').textContent = [list && !(p.name || '').startsWith(list.title) && list.title, p.name || (list && !list.adaptive && list.items.length > 1 ? `Bài ${list.at + 1}/${list.items.length}` : ''), p.rating ? `độ khó ${p.rating}` : ''].filter(Boolean).join(' · ');
    $('status').textContent = goalText();
    $('talk').textContent = p.about || '';
    $('tags').innerHTML = '';
    history.replaceState(null, '', /^[1-5]-/.test(id) ? '#bai=' + id : location.pathname);
    buttons();
    draw();
    if (pos.turn !== task.hero) opponent();
  }
  function goalText() {
    const p = task.p;
    if (p.goal === 'd') return 'Bạn cầm Đen, hãy thủ hoà';
    if (p.goal === 'any') return 'Bạn cầm Đỏ. Lý thuyết là hoà, thử xem vì sao';
    return p.n ? `Đỏ đi trước, chiếu bí trong ${task.left} nước` : 'Bạn cầm Đỏ, hãy tìm cách thắng';
  }

  function pick(s) {
    if (mode !== 'solve' || locked || !task || task.over || pos.turn !== task.hero) return;
    if (selected !== undefined) {
      const m = R.legalMoves(pos, selected).find((x) => x.to === s);
      if (m) { selected = undefined; arrows = []; heroMove(m); return; }
    }
    selected = R.sideOf(pos.board[s]) === pos.turn && s !== selected ? s : undefined;
    draw();
  }
  function move(m) {
    task.notes.push(R.notation(pos, m)); task.ucis.push(R.toUci(m));
    pos = R.apply(pos, m); last = m;
    task.positions.push(pos);
    draw(true);
  }

  async function heroMove(m) {
    const u = R.toUci(m), before = pos, t = task;
    move(m);
    const st = R.status(t.positions);
    if (st.over && st.winner === t.hero) return finish(true, st.reason);
    if (st.over) return st.winner ? wrong(before, `Bạn thua: ${st.reason.toLowerCase()}.`) : t.p.goal === 'w' ? wrong(before, `Ván hoà: ${st.reason.toLowerCase()}.`) : finish(true, 'Hoà');
    if (!t.p.n) return opponent();
    // Bài chiếu bí có lời giải sẵn
    if (t.line && t.line[t.k] === u) {
      t.left--; t.k += 2;
      const reply = t.line[t.k - 1];
      locked = true;
      $('status').textContent = 'Chính xác!';
      return later(420, () => { move(R.fromUci(reply)); locked = false; $('status').textContent = `Đúng rồi, còn ${t.left} nước`; $('talk').textContent = ''; });
    }
    if (t.line && t.k === 0) return wrong(before); // nước đầu là duy nhất
    // Đi khác lời giải ở giữa chừng: nhờ engine xem có còn kịp chiếu bí không.
    const mine = work;
    locked = true;
    $('status').textContent = 'Đang kiểm tra…';
    let l = null;
    try { l = (await getEngine().search({ fen: R.toFen(pos), limit: 'nodes 400000' })).lines[0]; } catch { /* báo bên dưới */ }
    if (mine !== work || task !== t) return;
    if (!l) return wrong(before, 'Chưa kiểm tra được nước này vì engine chưa chạy. Bạn thử nước khác nhé.');
    if (l.mate !== null && l.mate < 0 && -l.mate <= t.left - 1) {
      t.left--; t.line = [u, ...l.pv]; t.k = 2;
      locked = false;
      move(R.fromUci(l.pv[0]));
      $('status').textContent = `Cách khác cũng đúng, còn ${t.left} nước`;
      if (t.line.length < 2 * t.left + 2) t.line = null;
      return;
    }
    wrong(before, l.mate !== null && l.mate < 0 ? 'Nước này vẫn thắng nhưng chậm hơn. Hãy tìm nước nhanh nhất.' : null);
  }
  const later = (ms, fn) => { const mine = work; setTimeout(() => { if (mine === work) fn(); }, ms); };

  // Sai: chỉ cho thấy một cách đối phương thoát, rồi trả lại thế cờ.
  function wrong(before, why) {
    const t = task, check = R.inCheck(pos, pos.turn), escape = R.legalMoves(pos)[0];
    locked = true;
    if (!t.failed) { t.failed = true; score(false); }
    $('status').textContent = 'Chưa đúng, thử lại nhé';
    $('talk').textContent = why || (check ? `Đen còn đỡ được, ví dụ ${R.notation(pos, escape)}.` : 'Nước này chưa tạo được đòn chiếu bí đúng số nước.');
    if (check && !why) { arrows = [{ ...escape, rank: 0 }]; draw(); }
    later(1500, () => { t.positions.pop(); t.notes.pop(); t.ucis.pop(); pos = before; last = null; arrows = []; locked = false; draw(); $('status').textContent = goalText(); });
  }

  // Bài không có lời giải sẵn: đánh thật với engine.
  async function opponent() {
    const t = task, mine = work;
    locked = true;
    $('status').textContent = 'Máy đang nghĩ…';
    let r;
    try { r = await getEngine().search({ fen: t.p.fen, moves: t.ucis, limit: 'movetime 700' }); } catch { r = null; }
    if (mine !== work || task !== t) return;
    if (!r || !r.best) { $('status').textContent = 'Engine chưa chạy được nên chưa chơi được bài này.'; return; }
    const l = r.lines[0];
    locked = false;
    move(R.fromUci(r.best));
    const st = R.status(t.positions);
    if (st.over) return st.winner === t.hero ? finish(true, st.reason) : st.winner ? finish(false, st.reason) : finish(t.p.goal !== 'w', 'Hoà: ' + st.reason);
    if (t.p.goal === 'd' && t.positions.length > 40 && l.cp < 150) return finish(true, 'Bạn đã giữ vững 20 nước, coi như thủ hoà');
    // Nhắc khi vừa đánh mất thế thắng
    const lost = t.p.goal === 'w' && l.cp > -120, losing = t.p.goal === 'd' && l.mate !== null && l.mate > 0;
    $('status').textContent = goalText();
    $('talk').textContent = lost ? 'Có vẻ Đỏ không còn thế thắng rõ ràng. Bạn có thể bấm "Làm lại".' : losing ? 'Đỏ đang có đòn chiếu bí. Bạn cẩn thận nhé.' : t.positions.length === 2 ? '' : t.p.about || '';
  }

  function score(win) {
    const t = task, p = t.p;
    if (p.rating) { const e = 1 / (1 + 10 ** ((p.rating - me.rating) / 400)); me.rating = Math.max(400, Math.round(me.rating + (win ? 24 * (1 - e) : -24 * e))); }
    if (win) {
      if (!me.done[p.id]) me.solved++;
      me.done[p.id] = 1;
      if (me.wrong[p.id]) delete me.wrong[p.id];
      const d = today();
      if (me.last !== d) { const y = new Date(); y.setDate(y.getDate() - 1); me.days = me.last === y.toLocaleDateString('sv') ? me.days + 1 : 1; me.last = d; }
    } else if (/^[1-5]-/.test(p.id)) me.wrong[p.id] = 1;
    save();
  }
  function finish(win, reason) {
    const t = task;
    t.over = true; locked = false;
    if (win && !t.failed && !t.shown) score(true);
    else if (win && !t.shown) { if (!me.done[t.p.id]) me.solved++; me.done[t.p.id] = 1; save(); }
    $('status').textContent = win ? `${reason}! ${t.failed ? 'Bạn đã tìm ra.' : 'Giỏi lắm!'}` : `Chưa được: ${reason.toLowerCase()}`;
    $('talk').textContent = t.notes.join('  ');
    showTags();
    buttons();
    if (tab !== 'course') pane();
  }
  function showTags() {
    $('tags').innerHTML = [...(task.p.tags || '')].map((k) => `<button data-theme="${k}">${T.THEMES[k][0]}</button>`).join('');
  }

  async function hint() {
    const t = task, mine = work;
    if (t.over || locked) return;
    let best = t.line && t.line[t.k];
    if (!best) {
      $('talk').textContent = 'Đang tìm…';
      try { best = (await getEngine().search({ fen: R.toFen(pos), limit: 'movetime 1200' })).best; } catch { /* báo bên dưới */ }
      if (mine !== work) return;
      if (!best) { $('talk').textContent = 'Engine chưa chạy được.'; return; }
    }
    if (!t.failed) { t.failed = true; score(false); }
    const m = R.fromUci(best);
    if (t.hintAt === t.positions.length) { arrows = [{ ...m, rank: 0 }]; $('talk').textContent = `Nước đúng là ${R.notation(pos, m)}.`; }
    else { t.hintAt = t.positions.length; selected = m.from; $('talk').textContent = 'Hãy nghĩ tới quân được tô sáng. Bấm Gợi ý lần nữa để xem nước đi.'; }
    draw();
  }
  async function answer() {
    const t = task, p = t.p, mine = ++work;
    if (!t.failed && !t.over) { t.failed = true; score(false); }
    let line = p.pv ? { mate: p.n, pv: p.pv } : null;
    if (!line) {
      $('status').textContent = 'Đang giải…'; locked = true;
      try { line = (await getEngine().search({ fen: p.fen, limit: 'movetime 5000' })).lines[0]; } catch { /* báo bên dưới */ }
      if (mine !== work) return;
      locked = false;
      if (!line) { $('status').textContent = 'Engine chưa giải được bài này.'; return; }
    }
    show(Writer.solution({ fen: p.fen, title: p.name || 'Lời giải', plies: 16, result: p.goal === 'd' || p.goal === 'any' ? 'draw' : '' }, line), { back: p, flip: t.hero === 'b' });
  }

  /* ---- Bài giảng: đi từng bước theo kịch bản ---- */
  function show(script, o = {}) {
    work++;
    if (engine) engine.cancel();
    const { script: s } = V.compile(script);
    // Bỏ câu chào kiểu video và câu mời tạm dừng.
    const frames = s.scenes.filter((x) => x.steps.length > 1 || !/tạm dừng video|Hẹn gặp/.test(x.say)).map((x) => ({ say: x.say.replace(/^Hôm nay chúng ta học khai cuộc [^.]*\. /, ''), ...x.steps[x.steps.length - 1], circles: x.circles }));
    lesson = { title: script.title, frames, at: 0, back: o.back, script, practise: o.practise };
    mode = 'view'; arrows = []; selected = undefined; locked = false;
    board.flipped = o.flip !== undefined ? o.flip : !!script.flip;
    $('tags').innerHTML = '';
    if (!o.back) { task = null; history.replaceState(null, '', location.pathname); }
    step(0);
    buttons();
  }
  function step(i, animate) {
    lesson.at = Math.max(0, Math.min(lesson.frames.length - 1, i));
    const f = lesson.frames[lesson.at];
    pos = f.pos; last = f.last;
    $('where').textContent = `${lesson.title} · bước ${lesson.at + 1}/${lesson.frames.length}`;
    $('status').textContent = '';
    $('talk').textContent = f.say;
    if (!animate) stopVoice(); else if (voiceOn) speak(f.say);
    draw(animate);
    buttons();
  }
  let voiceOn = false, sound = null, hasVoice = false;
  function stopVoice() { if (sound) { sound.pause(); sound = null; } if (self.speechSynthesis) speechSynthesis.cancel(); }
  async function speak(say) {
    stopVoice();
    const mine = lesson.at, words = V.spoken(say);
    if (hasVoice) {
      try {
        const r = await fetch('/api/tts', { method: 'POST', body: JSON.stringify({ text: words, speed: 1 }) });
        const blob = await r.blob();
        if (!r.ok || !lesson || lesson.at !== mine) return;
        sound = new Audio(URL.createObjectURL(blob));
        sound.onended = () => URL.revokeObjectURL(sound && sound.src);
        sound.play().catch(() => {});
      } catch { /* bỏ qua, chữ vẫn hiện */ }
    } else speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(words), { lang: 'vi-VN' }));
  }
  const canSpeak = () => hasVoice || !!(self.speechSynthesis && speechSynthesis.getVoices().some((v) => /^vi/i.test(v.lang)));

  /* ---- Vẽ ---- */
  function draw(animate) {
    if (!pos) return;
    board.draw({ board: pos.board, last, selected, arrows, animate, targets: selected === undefined ? [] : R.legalMoves(pos, selected).map((m) => m.to), check: R.inCheck(pos, pos.turn) ? R.kingSq(pos.board, pos.turn) : undefined });
  }
  function buttons() {
    const v = mode === 'view';
    $('view').hidden = !v; $('solve').hidden = v;
    if (v) {
      $('back').disabled = lesson.at === 0;
      $('fwd').disabled = lesson.at === lesson.frames.length - 1;
      $('done').textContent = lesson.back ? 'Tự làm lại' : 'Luyện tập';
      $('done').hidden = !lesson.back && !lesson.practise;
      $('read').hidden = !canSpeak();
      $('read').setAttribute('aria-pressed', voiceOn);
    } else {
      $('hint').disabled = task && task.over;
      $('nextone').hidden = !list || list.items.length < 2;
    }
    $('link').hidden = !(task && /^[1-5]-/.test(task.p.id));
  }
  function nextOne() {
    if (!list) return;
    const n = list.items.length;
    for (let i = 1; i <= n; i++) { const k = (list.at + i) % n; if (!me.done[list.items[k].id] || i === n) { list.at = i === n ? (list.at + 1) % n : k; break; } }
    if (list.adaptive) return adaptive();
    start(list.items[list.at]);
  }
  const showBoard = () => $('board').scrollIntoView({ block: 'nearest' });

  /* ---- Chọn bài ---- */
  async function openList(title, load, o = {}) {
    $('status').textContent = 'Đang mở kho bài…';
    let items;
    try { items = await load(); } catch (e) { $('status').textContent = e.message; return; }
    if (!items.length) { $('status').textContent = 'Chưa có bài nào ở mục này.'; return; }
    let at = o.at ?? items.findIndex((p) => !me.done[p.id]);
    if (at < 0) at = 0;
    open = o.grid === false ? null : { title, items, page: Math.floor(at / 100) };
    start(items[at], { title, items, at });
    pane();
    showBoard();
  }
  async function adaptive() {
    const near = me.rating, want = near < 850 ? [1] : near < 1050 ? [1, 2] : near < 1500 ? [2, 3] : near < 1900 ? [3, 4] : [4, 5];
    let pool;
    try { pool = (await Promise.all(want.map(level))).flat().filter((p) => !me.done[p.id]); } catch (e) { $('status').textContent = e.message; return; }
    pool.sort((a, b) => Math.abs(a.rating - near) - Math.abs(b.rating - near));
    const p = pool[Math.floor(Math.random() * Math.min(60, pool.length))];
    if (!p) return;
    list = { title: 'Luyện vừa sức', items: [p, p], at: 0, adaptive: true };
    start(p);
    showBoard();
  }
  const themed = (k) => async () => (await Promise.all([1, 2, 3, 4, 5].filter((n) => CATALOG.themes[k].count[n]).map(level))).flat().filter((p) => p.tags.includes(k));
  async function daily() {
    const all = (await level(2)).concat(await level(3)), d = today();
    return [all[parseInt(T.idOf(d), 36) % all.length]];
  }

  const num = (n) => n.toLocaleString('vi-VN');
  const card = (attr, title, sub, extra = '') => `<button ${attr} class="card"><b>${title}</b><small>${sub}</small>${extra}</button>`;
  function doneIn(prefix) { let n = 0; for (const k in me.done) if (k.startsWith(prefix)) n++; return n; }

  function grid() {
    const { title, items, page } = open, pages = Math.ceil(items.length / 100);
    const cells = items.slice(page * 100, page * 100 + 100).map((p, i) => { const k = page * 100 + i; return `<button data-go="${k}" class="${me.done[p.id] ? 'done' : ''}${task && task.p.id === p.id ? ' on' : ''}" ${p.name ? `title="${p.name}"` : ''}>${k + 1}</button>`; }).join('');
    return `<div class="crumb"><button data-close>◀ Danh mục</button><b>${title}</b></div>
      ${pages > 1 ? `<label class="pager">Trang <select id="page">${Array.from({ length: pages }, (_, i) => `<option value="${i}" ${i === page ? 'selected' : ''}>${i * 100 + 1}–${Math.min(items.length, i * 100 + 100)}</option>`).join('')}</select></label>` : ''}
      <div class="grid100">${cells}</div>`;
  }

  function pane() {
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === tab));
    let h = '';
    if (open) h = grid();
    else if (tab === 'course') {
      h = `<h2>Các đòn chiếu bí</h2><p class="note">Học ý tưởng, xem ví dụ, rồi luyện ngay với các bài cùng đòn.</p>` +
        Object.entries(T.THEMES).filter(([k]) => CATALOG.themes[k].demo).map(([k, t]) => card(`data-demo="${k}"`, t[0], t[1], `<i>${num(CATALOG.themes[k].count.reduce((a, b) => a + b))} bài luyện</i>`)).join('') +
        '<h2>Khai cuộc cơ bản</h2>' + LESSONS.openings.map((o, i) => card(`data-open="${i}"`, o.name, o.about)).join('') +
        '<h2>Tàn cuộc cơ bản</h2><p class="note">Đọc bí quyết rồi đánh thử với máy.</p>' + LIBRARY.basics.map((b, i) => card(`data-basic="${i}"`, b.name, b.about)).join('');
    } else if (tab === 'train') {
      const wrong = Object.keys(me.wrong).length;
      h = card('data-act="adaptive" data-main', 'Luyện vừa sức', `Tự chọn bài hợp với trình độ của bạn (hiện tại ${me.rating})`) +
        card('data-act="daily"', 'Bài hôm nay', 'Mỗi ngày một bài, giữ chuỗi ngày học') +
        card('data-act="best"', 'Tuyển chọn đòn đẹp', `${num(CATALOG.best.length)} bài thí quân đặc sắc nhất trong kho`) +
        (wrong ? card('data-act="wrong"', 'Làm lại bài sai', `${num(wrong)} bài đang chờ`) : '') +
        `<h2>Theo độ khó</h2><p class="note">Tổng cộng ${num(CATALOG.total)} bài.</p>` +
        [1, 2, 3, 4, 5].map((n) => { const d = doneIn(n + '-'), c = CATALOG.counts[n]; return card(`data-level="${n}"`, T.LEVELS[n], `${['', 'Chiếu bí trong 1 nước', 'Chiếu bí trong 2 nước', '3 đến 4 nước', '5 đến 6 nước', '7 đến 8 nước'][n]} · ${num(d)}/${num(c)} bài`, `<progress max="${c}" value="${d}"></progress>`); }).join('');
    } else if (tab === 'books') {
      h = '<h2>Cổ phổ đời Minh</h2>' + Object.entries(LIBRARY.books).map(([k, name]) => card(`data-classic="${k}"`, name, `${LIBRARY.classics.filter((c) => c.book === k).length} thế, Đỏ đi trước và thắng`)).join('');
      if (privateBooks.length) h += `<h2>Kho sách trên máy của bạn</h2><p class="note">${num(privateBooks.reduce((n, b) => n + b.count, 0))} bài, chỉ có ở bản chạy trên máy này. Bạn đánh trực tiếp với engine; bài chưa được kiểm chứng trước.</p>` +
        privateBooks.map((b, i) => card(`data-private="${i}"`, b.name, `${b.author ? b.author + ' · ' : ''}${num(doneIn(bookKey(b) + '-'))}/${num(b.count)} bài`)).join('');
    } else {
      h = `<dl class="stats"><div><dt>Trình độ</dt><dd>${me.rating}</dd></div><div><dt>Đã giải</dt><dd>${num(me.solved)}</dd></div><div><dt>Chuỗi ngày học</dt><dd>${me.last === today() || me.days ? me.days : 0}</dd></div><div><dt>Cần làm lại</dt><dd>${num(Object.keys(me.wrong).length)}</dd></div></dl>
        <p class="note">Tiến bộ được lưu trong trình duyệt này. Trình độ chỉ để chọn bài vừa sức, không phải hệ số thi đấu.</p><button data-act="reset">Xoá tiến bộ, học lại từ đầu</button>`;
    }
    $('pane').innerHTML = h;
    const pg = $('page');
    if (pg) pg.onchange = () => { open.page = Number(pg.value); pane(); };
  }

  function demo(k) {
    const t = T.THEMES[k], d = CATALOG.themes[k].demo, p = T.parse(d.slice(2), Number(d[0]));
    const script = Writer.solution({ fen: p.fen, title: t[0], subtitle: 'Đòn chiếu bí cơ bản', intro: t[1] }, { mate: p.n, pv: p.pv });
    script.scenes = script.scenes.filter((s) => !/tạm dừng video|Bạn có tìm ra/.test(s.say));
    script.scenes[0].say = t[1];
    script.scenes.push({ say: 'Bí quyết: ' + t[2] });
    show(script, { practise: () => openList(t[0], themed(k)) });
    showBoard();
  }

  $('pane').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.demo) demo(d.demo);
    else if (d.open) { show(Writer.opening(LESSONS.openings[d.open]), {}); showBoard(); }
    else if (d.basic) openList('Tàn cuộc cơ bản', async () => basics(), { at: Number(d.basic), grid: false });
    else if (d.level) openList(T.LEVELS[d.level], () => level(Number(d.level)));
    else if (d.classic) openList(LIBRARY.books[d.classic], async () => classics(d.classic));
    else if (d.private) openList(privateBooks[d.private].name, () => privateBook(privateBooks[d.private]));
    else if (d.go) { list = { title: open.title, items: open.items, at: Number(d.go) }; start(open.items[d.go]); pane(); showBoard(); }
    else if ('close' in d) { open = null; pane(); }
    else if (d.act === 'adaptive') adaptive();
    else if (d.act === 'daily') openList('Bài hôm nay', daily, { grid: false });
    else if (d.act === 'best') openList('Tuyển chọn đòn đẹp', () => byIds(CATALOG.best));
    else if (d.act === 'wrong') openList('Làm lại bài sai', () => byIds(Object.keys(me.wrong)));
    else if (d.act === 'reset' && confirm('Xoá toàn bộ tiến bộ học tập?')) { Object.assign(me, { done: {}, wrong: {}, rating: 900, days: 0, last: '', solved: 0 }); save(); pane(); }
  };
  document.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; open = null; pane(); } };
  $('tags').onclick = (e) => { const k = e.target.dataset.theme; if (k) demo(k); };
  $('hint').onclick = hint;
  $('answer').onclick = answer;
  $('retry').onclick = () => { const f = task.failed || task.over; start(task.p); task.failed = f; };
  $('nextone').onclick = nextOne;
  $('back').onclick = () => step(lesson.at - 1);
  $('fwd').onclick = () => step(lesson.at + 1, true);
  $('done').onclick = () => { stopVoice(); if (lesson.back) { start(lesson.back); task.failed = true; } else lesson.practise(); };
  $('read').onclick = () => { voiceOn = !voiceOn; if (voiceOn) speak(lesson.frames[lesson.at].say); else stopVoice(); buttons(); };
  $('versus').onclick = () => { store.set('open', { fen: R.toFen(pos), note: 'Đánh tiếp thế cờ này với máy' }); location.href = 'play.html'; };
  $('link').onclick = async () => {
    const url = 'https://creatorqrcode.com/ky-dai/#bai=' + task.p.id;
    try { await navigator.clipboard.writeText(url); $('talk').textContent = 'Đã chép liên kết tới bài này.'; } catch { $('talk').textContent = url; }
  };
  $('tovideo').onclick = async () => {
    let script = lesson && lesson.script;
    if (!script) {
      const p = task.p;
      if (!p.pv) { await answer(); script = lesson && lesson.script; if (!script) return; }
      else script = Writer.solution({ fen: p.fen, title: p.name || `Chiếu bí trong ${p.n} nước`, subtitle: p.tags ? [...p.tags].slice(0, 2).map((k) => T.THEMES[k][0]).join(', ') : '' }, { mate: p.n, pv: p.pv });
    }
    store.set('studio', { script });
    location.href = 'studio.html';
  };
  document.addEventListener('keydown', (e) => {
    if (mode !== 'view' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') step(lesson.at - 1); else if (e.key === 'ArrowRight') step(lesson.at + 1, true);
  });

  async function boot() {
    pane();
    const id = (location.hash.match(/^#bai=([1-5]-[a-z0-9]+)$/) || [])[1];
    if (id) { try { const items = await level(Number(id[0])), at = items.findIndex((p) => p.id === id); if (at >= 0) { tab = 'train'; await openList(T.LEVELS[id[0]], async () => items, { at }); return; } } catch { /* mở bài hôm nay */ } }
    await openList('Bài hôm nay', daily, { grid: false });
  }
  window.addEventListener('hashchange', boot);
  boot();
  fetch('api/status').then((r) => r.json()).then((s) => { hasVoice = s.voice; buttons(); }).catch(() => {});
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) fetch('data/rieng/muc-luc.json').then((r) => (r.ok ? r.json() : [])).then((b) => { privateBooks = b; if (tab === 'books') pane(); }).catch(() => {});
})();
