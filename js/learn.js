/* Trang học cờ: một bàn cờ, danh sách nước đi có giải thích, và hộp chọn bài.
 * Hai chế độ: 'view' xem bài đã có sẵn nước đi, 'solve' tự đi. */
(function () {
  const $ = (id) => document.getElementById(id);
  const R = Rules, T = Themes;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('kydai.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
  };
  // done: bài đã học, fav: {id: tên}, notes: {id: chữ}
  const me = Object.assign({ done: {}, wrong: {}, fav: {}, notes: {}, rating: 900, days: 0, last: '', at: '' }, store.get('learn', {}));
  const save = () => store.set('learn', me);
  const today = () => new Date().toLocaleDateString('sv');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Engine nặng 50 MB nên chỉ tải khi thật sự cần. */
  let engine = null;
  const getEngine = () => engine ||= new Engine((state, info) => { $('engine').className = state; $('engine').textContent = state === 'loading' ? `Đang tải engine: ${Math.round(info * 100)}%` : state === 'ready' ? '' : 'Lỗi: ' + info; });

  const board = new Board($('board'), pick);
  let g = null;               // bài đang mở
  let list = null;            // { title, items, at }
  let selected, arrows = [], locked = false, work = 0, timer = 0;
  let tab = 'course', open = null, voiceOn = false, sound = null, hasVoice = false;

  /* ---- Kho bài ---- */
  const files = {};
  const text = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error('Không tải được kho bài'); return r.text(); };
  const cached = (k, load) => files[k] ||= load().catch((e) => { delete files[k]; throw e; });
  const level = (n) => cached(n, async () => (await text(`data/bai-${n}.txt`)).split('\n').filter(Boolean).map((l) => ({ ...T.parse(l, n), goal: 'w' })));
  // Bài đã đăng trước đây nhưng nay bị lọc vì trùng kiểu: chỉ để mở lại mục yêu thích và liên kết cũ.
  const older = () => cached('cu', async () => (await text('data/bai-cu.txt')).split('\n').filter(Boolean).map((l) => ({ ...T.parse(l.slice(2), Number(l[0])), goal: 'w' })));
  let privateBooks = [];
  const privateBook = (b) => cached('s' + b.order, async () => (await text(`data/rieng/${b.file}.txt`)).split('\n').map((l, i) => { const [f, goal] = l.split('|'); return { id: `s${b.order}-${T.idOf(f)}`, fen: f + ' - - 0 1', goal, name: `${b.name}, bài ${i + 1}` }; }));
  const classics = (book) => LIBRARY.classics.filter((c) => c.book === book).map((c, i) => {
    const pv = c.pv.split(' '), full = pv.length >= 2 * c.mate - 1;
    return { id: 'c-' + T.idOf(c.fen), fen: c.fen, goal: 'w', n: c.mate, pv: full ? pv.slice(0, 2 * c.mate - 1) : null, name: c.name ? `${c.name} (${c.han})` : `Thế ${i + 1} (${c.han})` };
  });
  const themes = Object.entries(T.THEMES).filter(([k]) => CATALOG.themes[k].demo).map(([k, t]) => {
    const d = CATALOG.themes[k].demo, p = T.parse(d.slice(2), Number(d[0]));
    return { id: 'd-' + k, theme: k, name: t[0], group: 'Đòn chiếu bí', fen: p.fen, ucis: p.pv, intro: t[1], tip: 'Bí quyết: ' + t[2] };
  });
  const openings = LESSONS.openings.map((o, i) => ({ id: 'o-' + i, name: o.name, group: 'Khai cuộc', fen: R.START, ucis: o.moves, notes: o.say, intro: o.about, tip: 'Bấm "Chơi lại" và xem vài lần cho quen thứ tự ra quân.' }));
  const basics = LIBRARY.basics.map((b) => ({ id: 'b-' + T.idOf(b.fen), fen: b.fen, goal: b.result === 'win' ? 'w' : 'any', name: b.name, group: 'Tàn cuộc', intro: b.about }));
  const course = [...themes, ...openings, ...basics];
  const themed = async (k) => (await Promise.all([1, 2, 3, 4, 5].filter((n) => CATALOG.themes[k].count[n]).map(level))).flat().filter((p) => p.tags.includes(k));

  /* Sách và ván cờ: mỗi dòng "tên|phụ đề|thế|kết quả|cây nước đi". */
  const RESULT = { w: 'Đỏ thắng', b: 'Đen thắng', d: 'Hoà' };
  const isMine = (id) => /^[sk]\d/.test(id); // bài chỉ có trên máy này
  const book = (key, url) => cached('k' + key, async () => (await text(url)).split('\n').filter(Boolean).map((l) => {
    const [name, sub, f, res, tree] = l.split('|'), fen = f ? f + ' - - 0 1' : R.START, red = !f || f.endsWith('w');
    return { id: `${key}-${T.idOf(f + tree.split(/[\s()]+/).map((t) => t.slice(0, 4)).join(''))}`, name, sub, fen, tree, res, trial: !!f && red && (res === 'w' || res === 'd'), goal: res === 'w' ? 'w' : 'any' };
  }));
  const shelfItems = async (b) => { const all = await book(b.key, b.mine ? `data/rieng/${b.key}.txt` : `data/sach/${b.key}.txt`); return b.first ? all.slice(0, b.first) : b.player ? all.filter((p) => p.name.split(' – ').includes(b.player)) : all; };
  let shelf = SHELF.slice();

  function parseTree(t) {
    const root = { kids: [] }, st = [];
    let cur = root, prev = null;
    for (const tok of t.match(/[()]|[^\s()]+/g)) {
      if (tok === '(') { st.push([cur, prev]); cur = prev; continue; }
      if (tok === ')') { [cur, prev] = st.pop(); continue; }
      const m = tok.match(/^(.{4})([a-i])?(?:(\?\??)(.{4}))?$/), n = { u: m[1], lv: m[2] ? 'abcdefghi'.indexOf(m[2]) - 4 : null, bad: m[3], best: m[4], kids: [], up: cur };
      cur.kids.push(n); prev = cur; cur = n;
    }
    return root;
  }
  // Đi theo nước đầu tiên ở mỗi ngã rẽ, bắt đầu từ sau nút `n`.
  const mainFrom = (n) => { const out = []; while (n.kids.length) { n = n.kids[0]; out.push(n); } return out; };
  const LEAD = ['', 'nhỉnh hơn', 'có ưu thế rõ', 'thắng thế', 'có đòn chiếu bí bắt buộc'];
  // Lời bình từ điểm số Pikafish đã chấm sẵn: nước sai, và lúc thế trận đổi chiều.
  function judge(nodes, positions) {
    let told = nodes[0].lv || 0;
    return nodes.map((n, i) => {
      const out = [];
      if (n.bad) out.push(`${n.bad === '??' ? 'Đây là sai lầm lớn' : 'Nước này chưa tốt'}, nên đi ${R.notation(positions[i], R.fromUci(n.best))}.`);
      const l = n.lv, nx = nodes[i + 1];
      if (l !== null && i && (!nx || nx.lv === l || Math.sign(nx.lv) === Math.sign(l) && Math.abs(nx.lv) > Math.abs(l)) && l !== told && i < nodes.length - 1) {
        if (l && (Math.sign(l) !== Math.sign(told) || Math.abs(l) > Math.abs(told))) { out.push(`Từ đây ${l > 0 ? 'Đỏ' : 'Đen'} ${LEAD[Math.abs(l)]}.`); told = l; }
        else if (!l && Math.abs(told) > 1) { out.push('Thế cờ trở lại cân bằng.'); told = 0; }
      }
      return out.join(' ');
    });
  }
  function usePath(nodes, at) {
    g.nodes = nodes;
    fill(nodes.map((n) => n.u));
    g.at = at;
  }
  // Tính lời giải thích từng đợt ngắn; đợt đầu xong ngay nên người dùng không phải chờ.
  function explainAll() {
    const t = g, ucis = g.ucis, f = Explain.lazy(g.p.fen, ucis), extra = g.nodes && g.nodes[0].lv !== null ? judge(g.nodes, g.positions) : [];
    g.notes = []; g.note = (i) => t.notes[i] ??= [f(i), extra[i]].filter(Boolean).join(' ');
    let i = 0;
    const run = () => {
      if (g !== t || t.ucis !== ucis) return;
      const from = i, end = performance.now() + 25;
      while (i < ucis.length && (performance.now() < end || i < 4)) t.note(i++);
      if (from) for (let k = from; k < i; k++) { const s = $('moves').querySelector(`[data-i="${k + 1}"] span`); if (s) s.textContent = t.notes[k]; }
      if (i < ucis.length) setTimeout(run, 0);
    };
    run();
  }

  // Tìm bài theo mã, kể cả bài trong cổ phổ và kho trên máy.
  async function byIds(ids) {
    const pool = new Map(course.map((p) => [p.id, p])), need = new Set(ids.map((i) => i.split('-')[0]));
    for (const c of LIBRARY ? Object.keys(LIBRARY.books) : []) if (need.has('c')) classics(c).forEach((p) => pool.set(p.id, p));
    await Promise.all([...need].map(async (k) => {
      const b = privateBooks.find((x) => 's' + x.order === k), sh = shelf.find((x) => x.key === k);
      const items = /^[1-5]$/.test(k) ? await level(Number(k)) : b ? await privateBook(b) : sh ? await shelfItems({ ...sh, first: 0, player: '' }) : [];
      items.forEach((p) => pool.set(p.id, p));
    }));
    if (ids.some((i) => /^[1-5]-/.test(i) && !pool.has(i))) (await older()).forEach((p) => pool.set(p.id, p));
    return ids.map((i) => pool.get(i)).filter(Boolean);
  }

  /* ---- Mở bài ---- */
  function titleOf(p) { return p.name || `Chiếu bí trong ${p.n} nước`; }
  function start(p, from, mode) {
    work++;
    if (engine) engine.cancel();
    stopAuto(); stopVoice();
    if (from) list = from;
    const pos = R.parseFen(p.fen);
    g = { p, mode: mode || (p.ucis || p.tree ? 'view' : 'solve'), positions: [pos], ucis: [], notes: [], at: 0, left: p.n || 0, line: p.pv ? p.pv.slice() : null, k: 0, hero: p.goal === 'd' ? 'b' : 'w', failed: false, over: false };
    selected = undefined; arrows = []; locked = false;
    if (p.tree) { g.root = parseTree(p.tree); g.line = mainFrom(g.root).map((n) => n.u); }
    if (g.mode === 'view') { if (p.tree) usePath(mainFrom(g.root), 0); else fill(p.ucis, p.notes); }
    board.flipped = g.hero === 'b';
    me.at = p.id; save();
    $('where').textContent = [p.group || (list && list.title !== p.name && !(p.name || '').startsWith(list.title) ? list.title : ''), list && !list.random && list.items.length > 1 && !p.group ? `bài ${list.at + 1}/${list.items.length}` : '', p.sub || '', p.res ? RESULT[p.res] : '', p.rating ? `độ khó ${p.rating}` : ''].filter(Boolean).join(' · ');
    $('name').textContent = titleOf(p);
    $('note').value = me.notes[p.id] || '';
    history.replaceState(null, '', isMine(p.id) ? location.pathname : '#bai=' + p.id);
    $('status').textContent = g.mode === 'solve' ? goalText() : '';
    render();
    draw();
    if (g.mode === 'solve' && pos.turn !== g.hero) opponent();
  }
  // Nạp sẵn cả chuỗi nước cùng lời giải thích.
  function fill(ucis, notes) {
    const first = g.positions[0];
    g.positions = [first]; g.ucis = ucis.slice();
    ucis.forEach((u) => g.positions.push(R.apply(g.positions[g.positions.length - 1], R.fromUci(u))));
    if (notes) g.notes = notes.slice(); else explainAll();
    g.at = 0;
  }
  function goalText() {
    const p = g.p;
    if (p.goal === 'd') return 'Bạn cầm Đen, hãy thủ hoà';
    if (p.goal === 'any') return p.tree ? 'Bạn cầm Đỏ. Theo sách, kết quả đúng là hoà' : 'Bạn cầm Đỏ. Lý thuyết là hoà, thử xem vì sao';
    return p.n ? `Bạn cầm Đỏ, chiếu bí trong ${g.left} nước` : 'Bạn cầm Đỏ, hãy tìm cách thắng';
  }
  const now = () => g.positions[g.at], latest = () => g.at === g.positions.length - 1;

  /* ---- Vẽ ---- */
  function draw(animate, slide) {
    const pos = now(), u = g.ucis[g.at - 1];
    board.draw({ board: pos.board, last: u && R.fromUci(u), selected, arrows, animate, slide, targets: selected === undefined ? [] : R.legalMoves(pos, selected).map((m) => m.to), check: R.inCheck(pos, pos.turn) ? R.kingSq(pos.board, pos.turn) : undefined });
  }
  function render() {
    const p = g.p, view = g.mode === 'view', first = g.positions[0].turn === 'w' ? 0 : 1;
    let h = p.intro ? `<li><p>${esc(p.intro)}</p></li>` : '';
    g.ucis.forEach((u, i) => {
      const pos = g.positions[i], k = i + first;
      h += `<li><button data-i="${i + 1}" class="${pos.turn}${g.at === i + 1 ? ' on' : ''}"><b>${k % 2 ? '&emsp;' : Math.floor(k / 2) + 1 + '.'} ${R.notation(pos, R.fromUci(u))}</b><span>${esc(g.notes[i] || '')}</span></button>${view && g.nodes ? branches(i) : ''}</li>`;
    });
    if (!g.ucis.length && !p.intro) h += `<li><p>Chạm quân rồi chạm ô muốn tới. Đi đúng, lời giải thích từng nước sẽ hiện ở đây.</p></li>`;
    if (view && p.res && p.tree) h += `<li><p class="tip">Kết quả ghi trong sách: ${RESULT[p.res]}.</p></li>`;
    if (p.tip) h += `<li><p class="tip">${esc(p.tip)}</p></li>`;
    if (g.over || (p.pv && view)) { const t = [...(p.tags || '')]; if (t.length) h += `<li><p class="tip">Đòn trong bài: ${t.map((k) => T.THEMES[k][0]).join(', ')}.</p></li>`; }
    $('moves').innerHTML = h;
    const on = $('moves').querySelector('.on');
    if (on) { const box = $('moves'), y = on.offsetTop - box.offsetTop; if (y < box.scrollTop || y + on.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = y - box.clientHeight / 3; } else $('moves').scrollTop = 0;
    $('first').disabled = $('back').disabled = g.at === 0;
    $('last').disabled = $('fwd').disabled = latest();
    $('auto').disabled = !g.ucis.length;
    $('try').hidden = !(p.trial && view);
    $('auto').textContent = timer ? 'Dừng' : 'Tự chạy';
    $('hint').hidden = $('answer').hidden = !!p.ucis || (!!p.tree && view);
    $('hint').disabled = view || g.over || !latest();
    $('answer').disabled = view;
    $('read').hidden = !canSpeak();
    $('read').setAttribute('aria-pressed', voiceOn);
    $('learned').setAttribute('aria-pressed', !!me.done[p.id]);
    $('fav').setAttribute('aria-pressed', !!me.fav[p.id]);
    $('prev').disabled = $('next').disabled = !list || list.items.length < 2;
    $('link').hidden = isMine(p.id);
  }
  // Các ngã rẽ tại nước thứ i: bấm để xem biến khác.
  function branches(i) {
    const up = i ? g.nodes[i - 1] : g.root;
    if (up.kids.length < 2) return '';
    return `<div class="vars">${up.kids.map((k, j) => `<button data-v="${j}" data-at="${i}" aria-pressed="${k === g.nodes[i]}">${j ? 'Biến ' : 'Chính '}${R.notation(g.positions[i], R.fromUci(k.u))}</button>`).join('')}</div>`;
  }
  function go(i, animate = true) {
    const to = Math.max(0, Math.min(g.positions.length - 1, i)), d = to - g.at;
    if (!d) return;
    selected = undefined; arrows = [];
    const undo = d === -1 && R.fromUci(g.ucis[to]);
    g.at = to;
    if (d === -1) draw(animate, { from: undo.to, to: undo.from }); else draw(animate && d === 1);
    render();
    if (g.note && g.at) g.note(g.at - 1);
    if (voiceOn && d === 1) speak(); else stopVoice();
    if (g.mode === 'view' && latest() && !me.done[g.p.id] && (g.p.ucis || g.p.tree)) { learn(); render(); }
  }

  /* ---- Tự chạy và đọc to ---- */
  function stopAuto() { clearTimeout(timer); timer = 0; }
  function auto(fresh) {
    if (timer) { stopAuto(); render(); return; }
    if (fresh || latest()) { go(0, false); }
    const next = () => {
      if (latest()) { stopAuto(); render(); return; }
      go(g.at + 1);
      const wait = () => { timer = setTimeout(() => (sound && !sound.ended && !sound.paused ? wait() : next()), voiceOn ? 700 : 0); };
      timer = setTimeout(wait, Math.min(7000, 1300 + (g.notes[g.at - 1] || '').length * 42));
      render();
    };
    timer = setTimeout(next, 500);
    render();
  }
  function stopVoice() { if (sound) { sound.pause(); sound = null; } if (self.speechSynthesis) speechSynthesis.cancel(); }
  async function speak() {
    stopVoice();
    const at = g.at, game = g, say = at ? `${R.notation(g.positions[at - 1], R.fromUci(g.ucis[at - 1]))}. ${g.notes[at - 1]}` : g.p.intro || titleOf(g.p), words = Video.spoken(say);
    if (hasVoice) {
      try {
        const r = await fetch('/api/tts', { method: 'POST', body: JSON.stringify({ text: words, speed: 1 }) }), blob = await r.blob();
        if (!r.ok || g !== game || g.at !== at || !voiceOn) return;
        const a = sound = new Audio(URL.createObjectURL(blob));
        a.onended = () => URL.revokeObjectURL(a.src);
        a.play().catch(() => {});
      } catch { /* bỏ qua, chữ vẫn hiện */ }
    } else speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(words), { lang: 'vi-VN' }));
  }
  const canSpeak = () => hasVoice || !!(self.speechSynthesis && speechSynthesis.getVoices().some((v) => /^vi/i.test(v.lang)));

  /* ---- Tự đi ---- */
  function pick(s) {
    if (!g || locked || g.mode !== 'solve' || g.over || !latest() || now().turn !== g.hero) return;
    if (selected !== undefined) {
      const m = R.legalMoves(now(), selected).find((x) => x.to === s);
      if (m) { heroMove(m); return; }
    }
    selected = R.sideOf(now().board[s]) === g.hero && s !== selected ? s : undefined;
    arrows = [];
    draw();
  }
  // Ghi một nước và giải thích lại vài nước cuối, vì lý do của nước trước rõ hơn khi biết nước sau.
  function push(m) {
    selected = undefined; arrows = [];
    g.positions.push(R.apply(now(), m));
    g.ucis.push(R.toUci(m)); g.at++;
    explainTail();
    draw(true);
    render();
  }
  function explainTail() {
    const moves = g.ucis.map(R.fromUci);
    for (let i = Math.max(0, moves.length - 3); i < moves.length; i++) g.notes[i] = Explain.at(g.positions, moves, i, { hide: !g.over });
  }
  function pop() { g.positions.pop(); g.ucis.pop(); g.notes.length = g.ucis.length; g.at--; }
  const later = (ms, fn) => { const mine = work; setTimeout(() => { if (mine === work) fn(); }, ms); };

  async function heroMove(m) {
    const u = R.toUci(m), t = g;
    push(m);
    const st = R.status(g.positions);
    if (st.over && st.winner === g.hero) return finish(true, st.reason);
    if (st.over) return st.winner ? wrong(`Bạn thua: ${st.reason.toLowerCase()}.`) : g.p.goal === 'w' ? wrong(`Ván hoà: ${st.reason.toLowerCase()}.`) : finish(true, 'Hoà');
    if (!g.p.n) {
      // Còn theo đúng nước trong sách thì đáp ngay, khỏi cần engine.
      const reply = g.line && g.line[g.k] === u && g.line[g.k + 1];
      if (!reply) { g.line = null; return opponent(); }
      g.k += 2; locked = true;
      $('status').textContent = 'Đúng nước trong sách';
      return later(750, () => { locked = false; push(R.fromUci(reply)); const s2 = R.status(g.positions); if (s2.over) finish(s2.winner === g.hero || (!s2.winner && g.p.goal !== 'w'), s2.reason); });
    }
    if (g.line && g.line[g.k] === u) {
      g.left--; g.k += 2;
      const reply = g.line[g.k - 1];
      locked = true;
      $('status').textContent = 'Chính xác!';
      return later(750, () => { push(R.fromUci(reply)); locked = false; $('status').textContent = `Đúng rồi, còn ${g.left} nước`; });
    }
    if (g.line && g.k === 0) return wrong();
    // Khác lời giải ở giữa chừng: nhờ engine xem còn kịp chiếu bí không.
    const mine = work;
    locked = true;
    $('status').textContent = 'Đang kiểm tra…';
    let l = null;
    try { l = (await getEngine().search({ fen: R.toFen(now()), limit: 'nodes 400000' })).lines[0]; } catch { /* báo bên dưới */ }
    if (mine !== work || g !== t) return;
    if (!l) return wrong('Chưa kiểm tra được nước này vì engine chưa chạy. Bạn thử nước khác nhé.');
    if (l.mate !== null && l.mate < 0 && -l.mate <= g.left - 1) {
      g.left--; g.line = [u, ...l.pv]; g.k = 2; locked = false;
      push(R.fromUci(l.pv[0]));
      $('status').textContent = `Cách này cũng đúng, còn ${g.left} nước`;
      if (g.line.length < 2 * g.left + 2) g.line = null;
      return;
    }
    wrong(l.mate !== null && l.mate < 0 ? 'Nước này vẫn thắng nhưng chậm hơn. Hãy tìm nước nhanh nhất.' : null);
  }
  function wrong(why) {
    const pos = now(), check = R.inCheck(pos, pos.turn), escape = R.legalMoves(pos)[0];
    locked = true;
    fail();
    $('status').textContent = 'Chưa đúng. ' + (why || (check ? `Đen còn đỡ được, ví dụ ${R.notation(pos, escape)}.` : 'Nước này chưa dẫn tới chiếu bí đúng số nước.'));
    if (check && !why) { arrows = [{ ...escape, rank: 0 }]; draw(); }
    later(1900, () => { const m = R.fromUci(g.ucis[g.ucis.length - 1]); pop(); arrows = []; locked = false; draw(true, { from: m.to, to: m.from }); render(); $('status').textContent = goalText(); });
  }
  // Bài không có lời giải sẵn: đánh thật với engine.
  async function opponent() {
    const t = g, mine = work;
    locked = true;
    $('status').textContent = 'Máy đang nghĩ…';
    let r = null;
    try { r = await getEngine().search({ fen: g.p.fen, moves: g.ucis, limit: 'movetime 700' }); } catch { /* báo bên dưới */ }
    if (mine !== work || g !== t) return;
    if (!r || !r.best) { $('status').textContent = 'Engine chưa chạy được nên chưa chơi được bài này.'; return; }
    const l = r.lines[0];
    locked = false;
    if (!latest()) go(g.positions.length - 1, false);
    push(R.fromUci(r.best));
    const st = R.status(g.positions);
    if (st.over) return st.winner === g.hero ? finish(true, st.reason) : st.winner ? finish(false, st.reason) : finish(g.p.goal !== 'w', 'Hoà: ' + st.reason);
    if (g.p.goal === 'd' && g.positions.length > 40 && l.cp < 150) return finish(true, 'Bạn đã giữ vững 20 nước, coi như thủ hoà');
    const lost = g.p.goal === 'w' && l.cp > -120, losing = g.p.goal === 'd' && l.mate !== null && l.mate > 0;
    $('status').textContent = goalText() + (lost ? '. Có vẻ Đỏ không còn thế thắng rõ ràng, bạn có thể chơi lại' : losing ? '. Đỏ đang có đòn chiếu bí, cẩn thận nhé' : '');
  }

  function rate(win) {
    const p = g.p;
    if (!p.rating) return;
    const e = 1 / (1 + 10 ** ((p.rating - me.rating) / 400));
    me.rating = Math.max(400, Math.round(me.rating + (win ? 24 * (1 - e) : -24 * e)));
  }
  function fail() { if (g.failed || g.over) return; g.failed = true; rate(false); if (!me.done[g.p.id]) me.wrong[g.p.id] = 1; save(); }
  function learn() {
    me.done[g.p.id] = 1; delete me.wrong[g.p.id];
    const d = today();
    if (me.last !== d) { const y = new Date(); y.setDate(y.getDate() - 1); me.days = me.last === y.toLocaleDateString('sv') ? me.days + 1 : 1; me.last = d; }
    save();
  }
  function finish(win, reason) {
    g.over = true; locked = false;
    if (win) { if (!g.failed && !me.done[g.p.id]) rate(true); learn(); }
    g.notes = Explain.line(g.p.fen, g.ucis);
    $('status').textContent = win ? `${reason}! ${g.failed ? 'Bạn đã tìm ra.' : 'Giỏi lắm!'}` : `Chưa được: ${reason.toLowerCase()}`;
    render();
  }
  async function hint() {
    const t = g, mine = work;
    if (g.over || locked || !latest()) return;
    let best = g.line && g.line[g.k];
    if (!best) {
      $('status').textContent = 'Đang tìm…';
      try { best = (await getEngine().search({ fen: R.toFen(now()), limit: 'movetime 1200' })).best; } catch { /* báo bên dưới */ }
      if (mine !== work || t !== g) return;
      if (!best) { $('status').textContent = 'Engine chưa chạy được.'; return; }
    }
    fail();
    const m = R.fromUci(best);
    if (g.hintAt === g.at) { arrows = [{ ...m, rank: 0 }]; $('status').textContent = `Nước đúng là ${R.notation(now(), m)}`; }
    else { g.hintAt = g.at; selected = m.from; $('status').textContent = 'Hãy nghĩ tới quân được tô sáng'; }
    draw();
  }
  async function answer(play = true) {
    if (g.p.tree) { fail(); start(g.p, null, 'view'); if (play) auto(true); return true; }
    const p = g.p, mine = ++work;
    if (engine) engine.cancel();
    let pv = p.pv;
    if (!pv) {
      $('status').textContent = 'Đang giải…'; locked = true;
      let l = null;
      try { l = (await getEngine().search({ fen: p.fen, limit: 'movetime 5000' })).lines[0]; } catch { /* báo bên dưới */ }
      if (mine !== work) return false;
      locked = false;
      if (!l) { $('status').textContent = 'Engine chưa giải được bài này.'; return false; }
      pv = l.pv.slice(0, l.mate > 0 ? 2 * l.mate - 1 : 16);
    }
    fail();
    g.mode = 'view'; g.over = false; selected = undefined; arrows = []; locked = false;
    fill(pv);
    $('status').textContent = p.goal === 'any' ? 'Hai bên đi đúng thì hoà' : 'Lời giải';
    draw(); render();
    if (play) auto(true);
    return true;
  }

  /* ---- Chuyển bài ---- */
  function move(d) {
    if (!list) return;
    if (list.random) { adaptive(); return; }
    const n = list.items.length;
    list.at = (list.at + d + n) % n;
    start(list.items[list.at]);
  }
  async function openList(title, load, at) {
    let items;
    try { items = await load(); } catch (e) { $('pane').insertAdjacentHTML('afterbegin', `<p class="note">${esc(e.message)}</p>`); return; }
    if (!items.length) return;
    if (at === undefined) { at = Math.max(0, items.findIndex((p) => !me.done[p.id])); }
    open = { title, items, page: Math.floor(at / 200) };
    pane();
  }
  function play(items, at, title, extra) { start(items[at], { title, items, at, ...extra }); $('picker').close(); }
  async function adaptive() {
    const near = me.rating, want = near < 850 ? [1] : near < 1050 ? [1, 2] : near < 1500 ? [2, 3] : near < 1900 ? [3, 4] : [4, 5];
    const pool = (await Promise.all(want.map(level))).flat().filter((p) => !me.done[p.id]).sort((a, b) => Math.abs(a.rating - near) - Math.abs(b.rating - near));
    const p = pool[Math.floor(Math.random() * Math.min(60, pool.length))];
    if (p) play([p, p], 0, 'Luyện vừa sức', { random: true });
  }

  const num = (n) => n.toLocaleString('vi-VN');
  const flag = (id) => (me.done[id] ? ' done' : '') + (me.fav[id] ? ' fav' : '');
  const card = (attr, title, sub, extra = '', cls = '') => `<button ${attr} class="card${cls}"><b>${esc(title)}</b><small>${esc(sub)}</small>${extra}</button>`;
  const doneIn = (prefix) => { let n = 0; for (const k in me.done) if (k.startsWith(prefix)) n++; return n; };
  const count = (p) => `<progress max="${p[1]}" value="${p[0]}"></progress>`;

  function pane() {
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === tab));
    let h = '';
    if (open) {
      const { title, items, page } = open, size = 200, pages = Math.ceil(items.length / size);
      h = `<div class="crumb"><button data-close>◀ Quay lại</button><b>${esc(title)}</b>${pages > 1 ? `<label class="pager">Bài <select id="page">${Array.from({ length: pages }, (_, i) => `<option value="${i}" ${i === page ? 'selected' : ''}>${i * size + 1}–${Math.min(items.length, (i + 1) * size)}</option>`).join('')}</select></label>` : ''}</div>
        ${items[0].tree || items[0].id.startsWith('c-') ? `<div class="names">${items.slice(page * size, (page + 1) * size).map((p, i) => `<button data-go="${page * size + i}" class="${flag(p.id)}${g && g.p.id === p.id ? ' on' : ''}"><b>${page * size + i + 1}</b><span>${esc(p.name)}<small>${esc([p.sub, p.res ? RESULT[p.res] : ''].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>` : `<div class="grid100">${items.slice(page * size, (page + 1) * size).map((p, i) => `<button data-go="${page * size + i}" class="${flag(p.id)}${g && g.p.id === p.id ? ' on' : ''}" title="${esc(titleOf(p))}${me.done[p.id] ? ', đã học' : ''}">${page * size + i + 1}</button>`).join('')}</div>`}`;
    } else if (tab === 'course') {
      const put = (items, off) => items.map((p, i) => card(`data-lesson="${off + i}"`, p.name, p.intro, p.theme ? `<i>${num(CATALOG.themes[p.theme].count.reduce((a, b) => a + b))} bài cùng đòn</i>` : '', flag(p.id))).join('');
      h = `<div class="cards"><h2>Đòn chiếu bí</h2>${put(themes, 0)}<h2>Khai cuộc</h2>${put(openings, themes.length)}<h2>Tàn cuộc</h2>${put(basics, themes.length + openings.length)}</div>`;
    } else if (tab === 'train') {
      const wrong = Object.keys(me.wrong).length;
      h = `<div class="cards">${card('data-act="adaptive" data-main', 'Luyện vừa sức', `Tự chọn bài hợp trình độ của bạn (${me.rating})`)}${card('data-act="best"', 'Tuyển chọn đòn đẹp', `${num(CATALOG.best.length)} bài thí quân đặc sắc nhất`)}${wrong ? card('data-act="wrong"', 'Làm lại bài sai', `${num(wrong)} bài đang chờ`) : ''}
        <h2>Theo độ khó</h2><p class="note">Tổng cộng ${num(CATALOG.total)} bài.</p>${[1, 2, 3, 4, 5].map((n) => { const d = doneIn(n + '-'), c = CATALOG.counts[n]; return card(`data-level="${n}"`, T.LEVELS[n], `${['', 'Chiếu bí trong 1 nước', 'Chiếu bí trong 2 nước', '3 đến 4 nước', '5 đến 6 nước', '7 đến 8 nước'][n]}, đã học ${num(d)}/${num(c)}`, count([d, c])); }).join('')}
        <h2>Theo đòn</h2>${themes.map((p) => card(`data-theme="${p.theme}"`, p.name, `${num(CATALOG.themes[p.theme].count.reduce((a, b) => a + b))} bài`)).join('')}</div>`;
    } else if (tab === 'books') {
      const put = (mine) => { let last = ''; return shelf.map((b, i) => { if (!!b.mine !== mine) return ''; const head = b.group !== last ? `<h2>${esc(b.group)}</h2>` : ''; last = b.group; return head + card(`data-shelf="${i}"`, b.name, b.about || '', `<i>${num(b.count)} ${/Cờ thế|Tàn cuộc/.test(b.group) ? 'thế' : 'ván'}${b.branches ? `, ${num(b.branches)} biến` : ''}</i>`) + (b.key === 'dg' && !mine ? card('data-classic="mnt"', LIBRARY.books.mnt, 'Bộ cờ thế xưa nhất còn lại, in đời Minh. Đỏ đi trước và thắng.', `<i>${classics('mnt').length} thế</i>`) : ''); }).join(''); };
      h = `<div class="cards">${put(false)}
        ${privateBooks.length || shelf.some((b) => b.mine) ? `<h2>Kho riêng trên máy của bạn</h2><p class="note">Chỉ có ở bản chạy trên máy này, gồm cả sách của tác giả hiện đại. Nước đi đã kiểm tra đúng luật nhưng chưa được Pikafish chấm.</p>${put(true)}<h2>Thế cờ không kèm lời giải</h2>${privateBooks.map((b, i) => { const d = doneIn(`s${b.order}-`); return card(`data-private="${i}"`, b.name, `${b.author ? b.author + ', ' : ''}đã học ${num(d)}/${num(b.count)}`, count([d, b.count])); }).join('')}` : ''}</div>`;
    } else {
      const fav = Object.entries(me.fav), noted = Object.keys(me.notes).filter((k) => !me.fav[k]);
      h = `<div class="cards"><dl class="stats"><div><dt>Đã học</dt><dd>${num(Object.keys(me.done).length)}</dd></div><div><dt>Yêu thích</dt><dd>${num(fav.length)}</dd></div><div><dt>Trình độ</dt><dd>${me.rating}</dd></div><div><dt>Chuỗi ngày học</dt><dd>${me.days}</dd></div></dl>
        <h2>Bài yêu thích</h2>${fav.map(([id, name]) => card(`data-id="${id}"`, name, me.notes[id] || 'Chưa có ghi chú', '', me.done[id] ? ' done' : '')).join('') || '<p class="note">Bấm ♥ Yêu thích ở bài bạn thích, bài sẽ nằm ở đây.</p>'}
        ${noted.length ? `<h2>Bài có ghi chú</h2>${noted.map((id) => card(`data-id="${id}"`, me.notes[id], 'Mở bài')).join('')}` : ''}
        <h2>Dữ liệu</h2><p class="note">Tiến bộ và ghi chú chỉ lưu trong trình duyệt này. Nên sao lưu nếu bạn đổi máy hoặc xoá dữ liệu trình duyệt.</p><button data-act="export">Tải bản sao lưu</button><button data-act="import">Mở bản sao lưu</button></div>`;
    }
    $('pane').innerHTML = h;
    const pg = $('page');
    if (pg) pg.onchange = () => { open.page = Number(pg.value); pane(); };
  }
  function backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ kydai: 1, learn: me })], { type: 'application/json' }));
    a.download = `ky-dai-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function restore() {
    const f = document.createElement('input');
    f.type = 'file'; f.accept = '.json';
    f.onchange = async () => {
      try {
        const d = JSON.parse(await f.files[0].text());
        if (d.kydai !== 1 || typeof d.learn !== 'object') throw 0;
        // Gộp vào, không xoá tiến bộ đang có.
        for (const k of ['done', 'wrong', 'fav', 'notes']) for (const [id, v] of Object.entries(d.learn[k] || {})) if (/^[a-z0-9]+-[a-z0-9]+$/.test(id)) me[k][id] ??= k === 'done' || k === 'wrong' ? 1 : String(v);
        me.rating = Math.max(me.rating, Number(d.learn.rating) || 0);
        save(); pane(); render();
      } catch { alert('Tệp này không phải bản sao lưu của Kỳ Đài.'); }
    };
    f.click();
  }

  $('pane').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.lesson) play(course, Number(d.lesson), 'Bài giảng');
    else if (d.level) openList(T.LEVELS[d.level], () => level(Number(d.level)));
    else if (d.theme) openList(T.THEMES[d.theme][0], () => themed(d.theme));
    else if (d.shelf) { const b = shelf[d.shelf]; openList(b.name, () => shelfItems(b)); }
    else if (d.classic) openList(LIBRARY.books[d.classic], async () => classics(d.classic));
    else if (d.private) openList(privateBooks[d.private].name, () => privateBook(privateBooks[d.private]));
    else if (d.go) play(open.items, Number(d.go), open.title);
    else if (d.id) { const ids = Object.keys(me.fav).includes(d.id) ? Object.keys(me.fav) : [d.id], items = await byIds(ids), at = items.findIndex((p) => p.id === d.id); if (at >= 0) play(items, at, 'Yêu thích'); }
    else if ('close' in d) { open = null; pane(); }
    else if (d.act === 'adaptive') adaptive();
    else if (d.act === 'best') openList('Tuyển chọn đòn đẹp', () => byIds(CATALOG.best));
    else if (d.act === 'wrong') openList('Làm lại bài sai', () => byIds(Object.keys(me.wrong)));
    else if (d.act === 'export') backup();
    else if (d.act === 'import') restore();
  };
  document.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; open = null; pane(); } };
  $('choose').onclick = () => { stopAuto(); render(); pane(); $('picker').showModal(); };
  $('closepick').onclick = () => $('picker').close();
  $('picker').onclick = (e) => { if (e.target === $('picker')) $('picker').close(); };
  $('moves').onclick = (e) => { const v = e.target.closest('[data-v]'); if (v) { stopAuto(); const i = Number(v.dataset.at), kid = (i ? g.nodes[i - 1] : g.root).kids[Number(v.dataset.v)]; usePath([...g.nodes.slice(0, i), kid, ...mainFrom(kid)], i); go(i + 1); render(); return; } const b = e.target.closest('[data-i]'); if (b) { stopAuto(); const i = Number(b.dataset.i); if (i === g.at) return; if (i !== g.at + 1) go(i - 1, false); go(i); render(); } };
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  $('first').onclick = () => { stopAuto(); go(0, false); render(); };
  $('last').onclick = () => { stopAuto(); go(g.positions.length - 1, false); render(); };
  $('back').onclick = () => { stopAuto(); go(g.at - 1); render(); };
  $('fwd').onclick = () => { stopAuto(); go(g.at + 1); render(); };
  $('auto').onclick = () => auto();
  // Bài giảng: chạy lại từ đầu. Bài tập: bày lại thế cờ để tự đi.
  $('replay').onclick = () => { const p = g.p, f = g.failed || g.over || g.mode === 'view'; if (p.ucis || (p.tree && g.mode === 'view')) { stopAuto(); auto(true); } else { start(p, null, 'solve'); g.failed = f; } };
  $('try').onclick = () => start(g.p, null, 'solve');
  $('hint').onclick = hint;
  $('answer').onclick = () => answer();
  $('read').onclick = () => { voiceOn = !voiceOn; if (voiceOn) speak(); else stopVoice(); render(); };
  $('learned').onclick = () => { if (me.done[g.p.id]) { delete me.done[g.p.id]; save(); } else learn(); render(); };
  $('fav').onclick = () => { const id = g.p.id; if (me.fav[id]) delete me.fav[id]; else me.fav[id] = titleOf(g.p); save(); render(); };
  $('note').oninput = () => { const v = $('note').value.trim(); if (v) me.notes[g.p.id] = v; else delete me.notes[g.p.id]; save(); };
  $('versus').onclick = () => { store.set('open', { fen: R.toFen(now()), note: 'Đánh tiếp thế cờ này với máy' }); location.href = 'play.html'; };
  $('link').onclick = async () => {
    const url = 'https://creatorqrcode.com/ky-dai/#bai=' + g.p.id;
    try { await navigator.clipboard.writeText(url); $('status').textContent = 'Đã chép liên kết tới bài này'; } catch { $('status').textContent = url; }
  };
  $('tovideo').onclick = async () => {
    if (!g.ucis.length && !(await answer(false))) return;
    if (g.note) g.ucis.forEach((_, i) => g.note(i));
    const say = (i) => `${R.notation(g.positions[i], R.fromUci(g.ucis[i]))}. ${g.notes[i]}`;
    const scenes = [{ say: `${g.p.intro ? g.p.intro + ' ' : ''}${g.p.fen === R.START ? '' : Writer.count(g.positions[0])}`.trim() }, ...g.ucis.map((u, i) => ({ say: say(i), moves: [u] }))];
    if (g.p.tip) scenes.push({ say: g.p.tip });
    store.set('studio', { script: { title: titleOf(g.p), subtitle: g.p.group || [...(g.p.tags || '')].slice(0, 2).map((k) => T.THEMES[k][0]).join(', '), fen: g.p.fen, flip: board.flipped, scenes } });
    location.href = 'studio.html';
  };
  document.addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]') || !g) return;
    if (e.key === 'ArrowLeft') $('back').click(); else if (e.key === 'ArrowRight') $('fwd').click();
  });
  window.addEventListener('skin', () => g && draw());

  async function boot(first) {
    const id = (location.hash.match(/^#bai=([a-z0-9]+-[a-z0-9]+)$/) || [])[1] || (first ? me.at : '');
    if (!id && !first) return;
    if (g && g.p.id === id) return;
    const at = course.findIndex((p) => p.id === id);
    if (at >= 0) return start(course[at], { title: 'Bài giảng', items: course, at });
    let found = [], title = 'Bài tập';
    try {
      if (/^[1-5]-/.test(id)) { found = await level(Number(id[0])); title = T.LEVELS[id[0]]; if (!found.some((p) => p.id === id)) found = (await older()).filter((p) => p.id === id); }
      else if (/^c-/.test(id)) for (const b of Object.keys(LIBRARY.books)) { const c = classics(b); if (c.some((p) => p.id === id)) { found = c; title = LIBRARY.books[b]; } }
      else if (shelf.some((x) => id.startsWith(x.key + '-'))) { const b = shelf.find((x) => id.startsWith(x.key + '-')); found = await shelfItems({ ...b, first: 0, player: '' }); title = b.key === 'ma' ? 'Danh cục' : b.name; }
      else if (/^s\d/.test(id)) { const b = privateBooks.find((x) => id.startsWith(`s${x.order}-`)); if (b) { found = await privateBook(b); title = b.name; } }
    } catch { /* mở bài đầu tiên */ }
    const k = found.findIndex((p) => p.id === id);
    if (k >= 0) start(found[k], { title, items: found, at: k }); else if (!g) start(course[0], { title: 'Bài giảng', items: course, at: 0 });
  }
  window.addEventListener('hashchange', () => boot(false));
  fetch('api/status').then((r) => r.json()).then((s) => { hasVoice = s.voice; if (g) render(); }).catch(() => {});
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? fetch('data/rieng/muc-luc.json').then((r) => (r.ok ? r.json() : [])).then((b) => { privateBooks = b; }).then(() => fetch('data/rieng/ke-sach.json')).then((r) => (r.ok ? r.json() : [])).then((b) => { shelf = [...SHELF, ...b.map((x) => ({ ...x, mine: true }))]; }).catch(() => {}) : Promise.resolve();
  local.then(() => boot(true));
})();
