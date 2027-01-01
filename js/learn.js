/* Trang học cờ: một bàn cờ, danh sách nước đi có giải thích, và hộp chọn bài.
 * Ba chế độ: 'view' xem bài đã có sẵn nước đi, 'solve' tự giải, 'guess' đoán từng nước trong ván có sẵn. */
(function () {
  const $ = (id) => document.getElementById(id);
  const R = Rules, T = Themes;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('kydai.' + k)); return v === null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
  };
  // done: bài đã học, fav: {id: tên}, notes: {id: chữ}, srs: {id: [số lần nhớ, ngày ôn]}, guess: {id: % đoán đúng}, log: {ngày: số bài}
  const me = Object.assign({ done: {}, wrong: {}, fav: {}, notes: {}, srs: {}, guess: {}, log: {}, rating: 900, days: 0, last: '', at: '', seen: {} }, store.get('learn', {}));
  // Xem trên tivi (hoc.html?tv): bài nào cũng tự chạy, hết bài tự sang bài sau. Bài tập xem lời giải trên tivi ghi vào seen, không tính là đã tự giải.
  const tv = 'tv' in document.documentElement.dataset, did = (id) => me.done[id] || (tv && me.seen[id]);
  const save = () => store.set('learn', me);
  const today = () => new Date().toLocaleDateString('sv');
  const dayAfter = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };
  // Bài trùng đã gộp: chuyển dấu đã học, yêu thích, ghi chú sang mã của bài còn giữ.
  const keep = (o, k, v) => { if (o[k] === undefined || o[k] === null) o[k] = v; return o[k]; }; // không dùng ??= để tivi đời cũ chạy được
  const moved = () => { for (const k of ['done', 'wrong', 'fav', 'notes', 'srs', 'guess', 'seen']) for (const id in me[k]) if (ALIAS[id]) { keep(me[k], ALIAS[id], me[k][id]); delete me[k][id]; } if (ALIAS[me.at]) me.at = ALIAS[me.at]; };
  moved();
  // Bài làm sai trước khi có lịch ôn: ôn ngay hôm nay.
  for (const id in me.wrong) keep(me.srs, id, [0, today()]);
  const due = () => Object.keys(me.srs).filter((id) => me.srs[id][1] <= today());
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const lens = Object.assign({ intent: true }, store.get('lens', {}));
  const ico = (n) => `<svg class="i" aria-hidden="true"><use href="img/icons.svg#${n}"/></svg>`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Engine nặng 50 MB nên chỉ tải khi thật sự cần.
   * Máy cờ cần trang mở theo kiểu riêng (xem sw.js), mà mở kiểu ấy thì quảng cáo không hiện được. Vì vậy trang học mở bình thường,
   * lúc cần máy cờ mới tải lại đúng bài đang dở với ?may; từ đó ở nguyên kiểu này tới khi rời trang. */
  let engine = null;
  const getEngine = () => engine = engine || new Engine((state, info) => { $('engine').className = state; $('engine').textContent = state === 'loading' ? `Đang tải máy cờ: ${Math.round(info * 100)}%` : state === 'ready' ? '' : 'Lỗi: ' + info; });

  const board = new Board($('board'), pick);
  let g = null;               // bài đang mở
  let list = null;            // { title, items, at }
  let turned = store.get('turned', false); // người học đã đảo bàn: Đen ở dưới, giữ nguyên khi sang bài khác
  let selected, arrows = [], locked = false, work = 0, timer = 0, paused = '';
  let tab = 'path', open = null, query = '', found = null, voiceOn = false, sound = null, hasVoice = false;

  /* ---- Người học ở mức nào: hỏi một lần, xếp bài theo đó. Không khoá bài nào, phần còn lại nằm sau nút "Xem thêm". ----
   * see: cấp bài tập hiện sẵn; steps: cấp lộ trình hiện sẵn; sets: bộ bài nên học (xem MIX). Thứ tự các chặng: LANES trong js/path.js. */
  const WHO = {
    new: { name: 'Mới bắt đầu', see: [1, 2], steps: [1, 2], sets: ['rules', 'level1', 'level2', 'basic'], from: 1, upto: 1400, rest: 'cấp khó hơn' },
    play: { name: 'Hay chơi cờ', see: [3], steps: [3], sets: ['mid', 'level3', 'end', 'maps'], from: 3, upto: 2150, rest: 'bài dễ hơn và khó hơn' },
    pro: { name: 'Luyện thành cao thủ', see: [4, 5], steps: [4], sets: ['deep', 'old', 'games', 'hard'], from: 4, upto: 9999, rest: 'các cấp dễ hơn' },
  };
  // Điểm trình độ hợp với mỗi cấp bài tập, để làm đúng khoảng 8 trên 10 bài.
  const EASE = 240, FLOOR = [0, 1090, 1320, 1740, 2310, 2690];
  const lane = () => LANES[me.who] || LANES.new, off = () => PATH.map((_, i) => i).filter((i) => !lane().includes(i));
  const place = (i) => [...lane(), ...off()].indexOf(i) + 1; // chặng thứ mấy theo thứ tự của người học này
  const beside = (i, d) => { const l = lane().includes(i) ? lane() : off(); return PATH[l[l.indexOf(i) + d]]; };
  const unfinished = () => lane().find((i) => PATH[i].ids.some((id) => !did(id)));
  function setWho(w) {
    const k = WHO[w], fresh = me.rating === 900; // 900: chưa làm bài tập nào
    me.who = w; me.run = null; invite = null; more.clear();
    if (k) me.rating = Math.min(k.upto, k.from > 1 || fresh ? Math.max(me.rating, FLOOR[k.from]) : me.rating); else if (fresh) me.rating = 900 + EASE;
    save();
  }
  const more = new Set(); // những phần đã bấm "Xem thêm"
  /* Đúng liền 5 bài thì mời lên cấp, sai liền 3 bài thì mời về bài dễ hơn. Chỉ mời, mỗi lời mời một lần một ngày. */
  let invite = null;      // { to, up, who, at: mã bài đã hiện lời mời }
  const rankOf = (p) => (/^[1-5]-/.test(p.id) ? Number(p.id[0]) : /^m\d-/.test(p.id) ? 3 : 0); // trung cuộc khó ngang bài 3 đến 4 nước
  function tally(win) {
    const r = rankOf(g.p); if (!r) return;
    if (!me.run || me.run[0] !== r || me.run[1] > 0 !== win) me.run = [r, 0];
    me.run[1] += win ? 1 : -1;
    if (invite && invite.up !== win) invite = null;
    const to = me.run[1] >= 5 ? r + 1 : me.run[1] <= -3 ? r - 1 : 0, key = `${r}${win ? '+' : '-'}`, asked = me.asked || {};
    if (to < 1 || to > 5 || asked[key] === today()) return;
    me.asked = Object.assign(asked, { [key]: today() }); me.run = null;
    invite = { to, up: win, who: to > 3 && me.who === 'play' ? 'pro' : to === 3 && WHO[me.who] && me.who !== 'play' ? 'play' : '' };
  }
  const STEPS = ['', '1 nước', '2 nước', '3 đến 4 nước', '5 đến 6 nước', '7 đến 8 nước'];
  function offered() {
    if (!invite || !(g.over || g.closed) || (invite.at && invite.at !== g.p.id)) return '';
    invite.at = g.p.id;
    const n = invite.who ? ` Danh sách bài sẽ xếp theo mức "${WHO[invite.who].name}".` : '';
    return `<div class="offer"><p>${invite.up ? '<b>Bạn làm đúng liền 5 bài.</b> Thử bài khó hơn nhé?' : '<b>Mấy bài vừa rồi hơi khó.</b> Làm bài dễ hơn một chút nhé?'}${n}</p><button data-offer>${invite.up ? 'Lên' : 'Về'} bài ${STEPS[invite.to]}</button></div>`;
  }
  async function accept() {
    const { to, up, who } = invite; invite = open = null;
    if (who) { const r = me.rating; setWho(who); me.rating = r; }
    me.rating = up ? Math.max(me.rating, FLOOR[to]) : Math.min(me.rating, FLOOR[to]); save();
    if (list && list.random) return adaptive();
    const t = g, x = picked(to, await level(to)), at = x.items.findIndex((p) => !did(p.id));
    if (t === g) playIn(x, Math.max(0, at), levelName(to));
  }

  /* ---- Kho bài ---- */
  const files = {};
  const text = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error('Không tải được kho bài'); return r.text(); };
  const cached = (k, load) => files[k] = files[k] || load().catch((e) => { delete files[k]; throw e; });
  const level = (n) => cached(n, async () => T.nameAll((await text(`data/bai-${n}.txt`)).split('\n').filter(Boolean).map((l) => ({ ...T.parse(l, n), goal: 'w' }))));
  // Bài đã đăng trước đây nhưng nay bị lọc vì trùng kiểu: chỉ để mở lại mục yêu thích và liên kết cũ.
  const older = () => cached('cu', async () => T.nameAll((await text('data/bai-cu.txt')).split('\n').filter(Boolean).map((l) => ({ ...T.parse(l.slice(2), Number(l[0])), goal: 'w' }))));
  let privateBooks = [];
  const privateBook = (b) => cached('s' + b.order, async () => (await text(`data/rieng/${b.file}.txt`)).split('\n').map((l, i) => { const [f, goal] = l.split('|'); return { id: `s${b.order}-${T.idOf(f)}`, fen: f + ' - - 0 1', goal, name: `${b.name}, bài ${i + 1}` }; }));
  const classics = (book) => LIBRARY.classics.filter((c) => c.book === book).map((c, i) => {
    const pv = c.pv.split(' '), full = pv.length >= 2 * c.mate - 1;
    return { id: 'c-' + T.idOf(c.fen), fen: c.fen, goal: 'w', n: c.mate, pv: full ? pv.slice(0, 2 * c.mate - 1) : null, name: c.name ? `${c.name} (${c.han})` : `Thế ${i + 1} (${c.han})` };
  });
  // Đáp án tính sẵn của cổ phổ nằm riêng ở data/co-pho.txt (mã bài|cách khác|nước hỏng), mở bài mới tải; chưa tải kịp thì nhờ máy cờ chấm.
  const answers = () => cached('cp', async () => new Map((await text('data/co-pho.txt')).split('\n').map((l) => { const [id, ways, lost] = l.split('|'); return [id, { ways: ways ? ways.split(',') : [], lost }]; })));
  const themes = Object.entries(T.THEMES).filter(([k]) => CATALOG.themes[k].demo).map(([k, t]) => {
    const d = CATALOG.themes[k].demo, p = T.parse(d.slice(2), Number(d[0]));
    return { id: 'd-' + k, theme: k, name: t[0], group: 'Đòn chiếu bí', fen: p.fen, ucis: p.pv, intro: t[1], tip: 'Bí quyết: ' + t[2] };
  });
  const openings = LESSONS.openings.map((o, i) => ({ id: 'o-' + i, name: o.name, group: 'Khai cuộc', fen: R.START, ucis: o.moves, notes: o.say, intro: o.about, tip: 'Bấm "Xem lại" vài lần cho quen thứ tự ra quân.' }));
  const basics = LIBRARY.basics.map((b) => ({ id: 'b-' + T.idOf(b.fen), fen: b.fen, goal: b.result === 'win' ? 'w' : 'any', name: b.name, group: 'Tàn cuộc', intro: b.about, show: b.show.split(' ') }));
  const course = [...STARTER, ...themes, ...openings, ...basics];
  // Bài cùng một đòn: bài hợp mức của người học đứng trước, phần khác nằm sau "Xem thêm".
  async function suited(k) {
    const all = await themed(k), w = WHO[me.who], of = (n) => all.filter((p) => p.id[0] === String(n));
    if (!w) return all;
    const first = me.who === 'new' ? [...of(1).slice(0, 10), ...of(2).slice(0, 10)] : w.see.flatMap(of), s = new Set(first);
    return { items: [...first, ...all.filter((p) => !s.has(p))], keep: first.length || all.length };
  }
  const themed = async (k) => (await Promise.all([1, 2, 3, 4, 5].filter((n) => CATALOG.themes[k].count[n]).map(level))).flat().filter((p) => p.tags.includes(k));

  /* Sách và ván cờ: mỗi dòng "tên|phụ đề|thế|kết quả|cây nước đi|đáp án tính sẵn". Cột cuối do tools/make-answers.js ghi: với ván thật là những nước
   * cũng tốt ở từng lượt của người học ("ngang.kém hơn mà vẫn thắng thế", xem T.pack), với sách cổ là cách thắng nhanh hơn cách trong sách. */
  const RESULT = { w: 'Đỏ thắng', b: 'Đen thắng', d: 'Hoà', t: '' };
  const isMine = (id) => /^[sk]\d/.test(id); // bài chỉ có trên máy này
  // Kho riêng còn những bài trùng cả tên lẫn phụ đề: đánh số khi mở (kho chung đã được tools/dedupe.js lo).
  const tell = (items) => { const m = new Map(); items.forEach((p) => { const k = p.name + '|' + p.sub; (m.get(k) || m.set(k, []).get(k)).push(p); }); for (const x of m.values()) if (x.length > 1) x.forEach((p, i) => (p.sub = [p.sub, `bài ${i + 1}`].filter(Boolean).join(', '))); return items; };
  // Đặt cách thắng nhanh nhất làm nước chính, cách của sách thành biến phụ ngay tại chỗ hai cách rẽ nhau.
  function faster(tree, line) {
    const t = tree.match(/[()]|[^\s()]+/g); let i = 0, n = 0;
    for (let d = 0; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')') d--; else if (!d) { if (t[i].slice(0, 4) !== line[n]) break; n++; } }
    const won = line.map((u) => u + 'i');
    return { at: n, tree: [...t.slice(0, i), won[n], '(', ...t.slice(i), ')', ...won.slice(n + 1)].join(' ') };
  }
  const book = (key, url) => cached('k' + key, async () => tell((await text(url)).split('\n').filter(Boolean).map((l) => {
    const [name, sub, f, res, tree, more] = l.split('|'), fen = f ? f + ' - - 0 1' : R.START, red = !f || f.endsWith('w'), quick = more && res === 'w' && faster(tree, more.match(/.{4}/g));
    return { id: T.bookId(key, f, tree), name: key === 'bd' ? 'Bản đồ: ' + name[0].toLowerCase() + name.slice(1) : name, sub, fen, res, tree: quick ? quick.tree : tree, split: quick ? quick.at : -1, alts: more && res === 't' ? more.split(',') : null, trial: !!f && red && /^[wdt]$/.test(res), goal: /^[wt]$/.test(res) ? 'w' : 'any' };
  })));
  // Tên hiện trong một danh sách: bài nào trùng tên thì thêm phần khác nhau (năm, số nước, bài giảng), hết cách mới đánh số.
  function namesOf(items) {
    const m = new Map(), out = new Map(), tail = (p) => (p.theme ? 'bài giảng' : ((p.sub || '').match(/\b1[89]\d\d\b|\b20\d\d\b/) || [])[0] || (p.n ? `bí trong ${p.n} nước` : ''));
    items.forEach((p) => { const k = titleOf(p); out.set(p, k); (m.get(k) || m.set(k, []).get(k)).push(p); });
    for (const [k, same] of m) if (same.length > 1) {
      const by = new Map(); same.forEach((p) => { const t = tail(p); (by.get(t) || by.set(t, []).get(t)).push(p); });
      for (const [t, l] of by) l.forEach((p, i) => out.set(p, [k, t, l.length > 1 ? `bài ${i + 1}` : ''].filter(Boolean).join(', ')));
    }
    return out;
  }
  const whole = (b) => book(b.key, b.mine ? `data/rieng/${b.key}.txt` : `data/sach/${b.key}.txt`); // cả tệp
  const system = (p) => p.sys = p.sys || T.opening(mainFrom(parseTree(p.tree)).map((n) => n.u));
  async function shelfItems(b) {
    const all = await whole(b);
    if (b.ask) all.forEach((p) => { p.intro = b.ask; });
    if (b.sys) return [...(await whole({ key: 'ma' })).filter((p) => system(p) === b.sys), ...all]; // ván tuyển chọn cùng hệ đứng trước
    return b.first ? all.slice(0, b.first) : b.player ? all.filter((p) => p.name.split(' – ').includes(b.player)) : all;
  }
  let shelf = SHELF.slice();
  // Bài hiện sẵn (js/picks.js) đứng trước, `keep` là số bài ấy; phần sau chỉ hiện khi bấm "Xem thêm".
  function picked(key, items) {
    const ids = PICKS[key], easy = (p) => FORCED.includes(p.id);
    if (/^[1-5]$/.test(key)) items = [...items.filter((p) => !easy(p)), ...items.filter(easy)];
    if (!ids) return { items, keep: items.length };
    const m = new Map(items.map((p) => [p.id, p])), first = ids.map((id) => m.get(id)).filter(Boolean), s = new Set(first);
    return { items: [...first, ...items.filter((p) => !s.has(p))], keep: first.length };
  }
  const SYS = 5; // mỗi hệ khai cuộc hiện sẵn năm ván
  const keepOf = (b) => (b.mine || b.player || b.first ? b.count : b.sys ? Math.min(SYS, b.count) : PICKS[b.key] ? PICKS[b.key].length : b.count);
  const shelfList = async (b) => { const items = await shelfItems(b); return b.sys && !b.mine ? { items, keep: Math.min(SYS, items.length) } : b.player || b.first || b.mine ? { items, keep: items.length } : picked(b.key, items); };
  // Gộp bài hiện sẵn của nhiều sách thành một bộ, dễ trước khó sau.
  async function gather(keys) {
    const all = await Promise.all(keys.map(async (k) => picked(k, await shelfItems({ key: k })))), size = (p) => p.tree.length;
    const first = all.flatMap((x) => x.items.slice(0, x.keep)).sort((a, b) => size(a) - size(b));
    return { items: [...first, ...all.flatMap((x) => x.items.slice(x.keep))], keep: first.length };
  }
  // Trộn đều nhiều sách, mỗi sách đi từ bài ngắn tới bài dài.
  const blend = async (keys) => { const items = (await Promise.all(keys.map(async (k) => (await shelfItems({ key: k })).slice().sort((a, b) => a.tree.length - b.tree.length).map((p, i, l) => [(i + 0.5) / l.length, p])))).flat().sort((a, b) => a[0] - b[0]).map((x) => x[1]); return { items, keep: items.length }; };
  const ENDS = ['qc', 'zd', 'e1', 'e2', 'e7', 'e8', 'e5', 'e6'], OLD = SHELF.filter((b) => b.group === 'Cờ thế cổ phổ').map((b) => b.key), PUZZLE = new Set(OLD);
  const inPicks = (keys) => keys.reduce((n, k) => n + (PICKS[k] || []).length, 0), shelved = (k) => (SHELF.find((b) => b.key === k) || { count: 0 }).count;
  const whole1 = (items) => ({ items, keep: items.length });
  /* Các bộ bài gợi ý cho từng mức: [tên, giới thiệu, số bài hiện sẵn, số bài đã học, cách mở]. */
  const doneBy = (keys) => keys.reduce((n, k) => n + doneIn(k + '-'), 0), doneOf = (ids) => ids.filter((id) => did(id)).length;
  const MIX = {
    rules: ['Luật chơi', 'Cách đi từng quân, chiếu, hết cờ', () => STARTER.length, () => doneIn('a-'), async () => whole1(STARTER)],
    level1: ['Chiếu bí 1 nước', 'Bài chọn lọc, mỗi bài một kiểu', () => PICKS[1].length, () => doneOf(PICKS[1]), async () => picked(1, await level(1)), () => levelName(1)],
    level2: ['Chiếu bí 2 nước', 'Bài chọn lọc, đủ chín đòn', () => PICKS[2].length, () => doneOf(PICKS[2]), async () => picked(2, await level(2)), () => levelName(2)],
    basic: ['Ra quân và tàn cuộc dễ', 'Sáu cách mở ván, mười hai thế phải thuộc', () => openings.length + basics.length, () => doneIn('o-') + doneIn('b-'), async () => whole1([...openings, ...basics])],
    mid: ['Trung cuộc', 'Bắt quân, phế quân, dồn chiếu bí', () => ['m1', 'm2', 'm3', 'm4'].reduce((n, k) => n + shelved(k), 0), () => doneBy(['m1', 'm2', 'm3', 'm4']), () => blend(['m4', 'm3', 'm2', 'm1'])],
    level3: ['Chiếu bí 3 đến 4 nước', 'Tập tính trước', () => CATALOG.counts[3], () => doneIn('3-'), async () => picked(3, await level(3)), () => levelName(3)],
    end: ['Tàn cuộc hay gặp', 'Hơn một chút thì thắng thế nào', () => inPicks(ENDS), () => doneOf(ENDS.flatMap((k) => PICKS[k])), () => gather(ENDS)],
    maps: ['Bản đồ khai cuộc', 'Danh thủ hay đi nước nào', () => shelved('bd'), () => doneIn('bd-'), async () => whole1(await shelfItems({ key: 'bd' }))],
    deep: ['Chiếu bí 5 đến 8 nước', 'Tính tới cùng, nhiều bài phải phế quân', () => CATALOG.counts[4] + CATALOG.counts[5], () => doneBy(['4', '5']), async () => whole1([...picked(4, await level(4)).items, ...picked(5, await level(5)).items])],
    old: ['Cờ thế', 'Mở ra là tự giải ngay', () => inPicks(OLD), () => doneOf(OLD.flatMap((k) => PICKS[k])), () => gather(OLD)],
    games: ['Ván danh thủ', 'Xem trọn ván, hoặc đoán từng nước như danh thủ', () => 150, () => 0, async () => whole1(await shelfItems({ key: 'ma', first: 150 })), () => 'Ván hay tuyển chọn'],
    hard: ['Tàn cuộc khó', 'Ép ưu thế tới cùng', () => inPicks(ENDS.slice(4)), () => doneOf(ENDS.slice(4).flatMap((k) => PICKS[k])), () => gather(ENDS.slice(4))],
  };

  function parseTree(t) {
    const root = { kids: [] }, st = [];
    let cur = root, prev = null;
    for (const tok of t.match(/[()]|[^\s()]+/g)) {
      if (tok === '(') { st.push([cur, prev]); cur = prev; continue; }
      if (tok === ')') { [cur, prev] = st.pop(); continue; }
      const m = tok.match(/^(.{4})([a-i])?(?:(\?\??)(.{4}))?(?:#(\d+))?$/), n = { u: m[1], n: Number(m[5]) || 0, lv: m[2] ? 'abcdefghi'.indexOf(m[2]) - 4 : null, bad: m[3], best: m[4], kids: [], up: cur };
      cur.kids.push(n); prev = cur; cur = n;
    }
    return root;
  }
  // Cách thắng nhanh vừa thêm có khi trùng một biến đã có trong sách: gộp lại để một nước không hiện hai lần.
  function merged(n) {
    const kids = [];
    for (const k of n.kids) { const same = kids.find((x) => x.u === k.u); if (same) k.kids.forEach((x) => { x.up = same; same.kids.push(x); }); else kids.push(k); }
    n.kids = kids; kids.forEach(merged); return n;
  }
  // Đi theo nước đầu tiên ở mỗi ngã rẽ, bắt đầu từ sau nút `n`.
  const mainFrom = (n) => { const out = []; while (n.kids.length) { n = n.kids[0]; out.push(n); } return out; };
  const LEAD = ['', 'nhỉnh hơn', 'có ưu thế rõ', 'thắng thế', 'có đòn chiếu bí bắt buộc'];
  // Lời bình từ điểm số Pikafish đã chấm sẵn: nước sai, và lúc thế trận đổi chiều.
  function judge(nodes, positions) {
    let told = nodes[0].lv || 0;
    return nodes.map((n, i) => {
      const out = [], bad = n.bad ? `${n.bad === '??' ? 'Đây là sai lầm lớn' : 'Nước này chưa tốt'}, nên đi ${R.notation(positions[i], R.fromUci(n.best))}.` : '';
      const l = n.lv, nx = nodes[i + 1];
      if (l !== null && i && (!nx || nx.lv === l || Math.sign(nx.lv) === Math.sign(l) && Math.abs(nx.lv) > Math.abs(l)) && l !== told && i < nodes.length - 1) {
        if (l && (Math.sign(l) !== Math.sign(told) || Math.abs(l) > Math.abs(told))) { out.push(`Từ đây ${l > 0 ? 'Đỏ' : 'Đen'} ${LEAD[Math.abs(l)]}.`); told = l; }
        else if (!l && Math.abs(told) > 1) { out.push('Thế cờ trở lại cân bằng.'); told = 0; }
      }
      return { bad, turn: out.join(' ') };
    });
  }
  function usePath(nodes, at) {
    g.nodes = nodes;
    fill(nodes.map((n) => n.u));
    g.at = at;
  }
  // Pikafish chấm nước thứ i thế nào, để không gọi nhầm nước hớ mất quân là phế quân (xem gift trong explain.js).
  const graded = (nodes) => (!nodes || nodes[0].lv === null ? undefined : (i) => {
    const n = nodes[i]; if (!n) return undefined;
    const s = g.positions[i].turn === 'w' ? 1 : -1, after = (nodes[Math.min(nodes.length - 1, i + 2)].lv || 0) * s, before = (i ? nodes[i - 1].lv || 0 : 0) * s;
    return n.bad ? 'bad' : after < 0 || after < before - 1 ? 'worse' : after > 3 ? 'win' : after > 0 && after >= before ? 'good' : undefined;
  });
  // Nước thứ i có phế quân không. Bài có lời giảng viết riêng thì không tự báo; đang tự giải thì chỉ báo nước vừa đi đúng (g.told).
  function gifts(i) {
    if (g.told && g.told.i === i) return g.told.x;
    if (g.p.solo || g.p.notes || (g.mode === 'solve' && !g.over)) return null;
    const key = g.ucis.join();
    if (g.giftKey !== key) { g.giftKey = key; g.giftOf = Explain.lazy(g.p.fen, g.ucis, { known: graded(g.nodes) }).gift; g.given = {}; }
    if (!(i in g.given)) g.given[i] = g.giftOf(i);
    return g.given[i];
  }
  // Gặp nước phế quân: báo trên bàn cờ và dừng một nhịp, trong lúc đó nút Tiếp chờ.
  const HOW = { eaten: 'cố ý cho ăn', left: 'bỏ mặc cho ăn', dare: 'ăn vào là bị chiếu bí' };
  function announce(x) {
    const t = g, wait = Board.motion === 'off' ? 0 : 480 + (R.inCheck(now(), now().turn) ? 1000 : 0);
    board.offer(x.at, `${SIDE[R.sideOf(x.piece)]} phế ${Explain.name(x.piece)}`, HOW[x.how], wait);
    g.holdAt = Date.now() + wait + 1500;
    setTimeout(() => { if (t === g) calm(); }, wait + 1550);
  }
  const holding = () => Date.now() < (g.holdAt || 0);
  const calm = () => $('fwd').classList.toggle('wait', holding() || (g.ended && Date.now() < (g.calmAt || 0)));
  // Tính lời giải thích từng đợt ngắn; đợt đầu xong ngay nên người dùng không phải chờ.
  function explainAll() {
    const t = g, ucis = g.ucis, f = Explain.lazy(g.p.fen, ucis, { known: graded(g.nodes) }), extra = g.nodes && g.nodes[0].lv !== null ? judge(g.nodes, g.positions) : [];
    g.notes = []; g.plain = []; g.extra = extra;
    g.note = (i) => t.notes[i] = typeof t.notes[i] === 'string' ? t.notes[i] : [t.plain[i] = f(i), extra[i] && extra[i].bad, extra[i] && extra[i].turn].filter(Boolean).join(' ');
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
    ids = [...new Set(ids.map((i) => ALIAS[i] || i))];
    const pool = new Map(course.map((p) => [p.id, p])), need = new Set(ids.map((i) => i.split('-')[0]));
    for (const c of LIBRARY ? Object.keys(LIBRARY.books) : []) if (need.has('c')) classics(c).forEach((p) => pool.set(p.id, p));
    await Promise.all([...need].map(async (k) => {
      const b = privateBooks.find((x) => 's' + x.order === k), sh = shelf.find((x) => x.key === k);
      const items = /^[1-5]$/.test(k) ? await level(Number(k)) : b ? await privateBook(b) : sh ? await shelfItems({ ...sh, first: 0, player: '', sys: '' }) : [];
      items.forEach((p) => pool.set(p.id, p));
    }));
    if (ids.some((i) => /^[1-5]-/.test(i) && !pool.has(i))) (await older()).forEach((p) => pool.set(p.id, p));
    return ids.map((i) => pool.get(i)).filter(Boolean);
  }

  /* ---- Mở bài ---- */
  const levelName = (n) => `Bài tập ${T.LEVELS[n].toLowerCase()}`;
  function titleOf(p) { return p.name || `Chiếu bí trong ${p.n} nước`; }
  function away(job) {
    if (self.crossOriginIsolated || /[?&]may\b/.test(location.search)) return false;
    sessionStorage.setItem('kydai.may', JSON.stringify({ job, id: g.p.id, ucis: g.ucis, left: g.left, line: g.line, k: g.k, failed: g.failed, free: g.free, soft: g.soft, was: g.was }));
    work++; locked = true;
    $('status').textContent = 'Đang mở máy cờ…';
    location.replace(location.pathname + (location.search ? location.search + '&may' : '?may') + location.hash);
    return true;
  }
  // Mở lại xong thì bày đúng thế đang dở rồi làm tiếp việc vừa nhờ máy cờ.
  function resume() {
    let j = null;
    try { j = JSON.parse(sessionStorage.getItem('kydai.may')); } catch { /* không có việc dở */ }
    if (!j || !(self.crossOriginIsolated || self.coiTried || !navigator.serviceWorker)) return; // js/coi.js còn tải lại một lần nữa
    sessionStorage.removeItem('kydai.may');
    if (!g || g.p.id !== j.id || g.mode !== 'solve') return;
    work++;
    g.positions.length = 1; g.ucis = []; g.at = 0;
    for (const u of j.ucis) { g.positions.push(R.apply(now(), R.fromUci(u))); g.ucis.push(u); g.at++; }
    Object.assign(g, { left: j.left, line: j.line, k: j.k, failed: j.failed, free: j.free, soft: j.soft, was: j.was, node: null, notes: Explain.line(g.p.fen, g.ucis) });
    locked = false; draw(); render();
    ({ recheck: () => recheck(j.ucis[j.ucis.length - 1]), opponent, hint, answer })[j.job]();
  }
  // So hai nước là việc thêm, không đáng tải lại trang: chỉ so khi máy cờ đã sẵn.
  const canWeigh = () => engine || (isLocal && self.crossOriginIsolated);
  // Trên tivi không tự đi quân được, nên bài tự giải cũng chạy như bài giảng: bày thế cho người xem nghĩ, rồi mới đi lời giải.
  function posed(p) {
    if (p.think || p.ucis || (p.tree && !p.trial)) return p;
    const ask = p.intro || (p.n ? `Đỏ đi trước, chiếu bí trong ${p.n} nước.` : p.res === 'w' ? 'Đỏ đi trước và thắng.' : p.res === 'd' ? 'Đỏ đi trước, tìm cách giữ hoà.' : 'Đỏ đi trước, hãy tìm nước mạnh nhất.');
    return Object.assign({}, p, { think: true, quiz: !p.tree || p.res === 't', intro: `${ask} Bạn thử nghĩ trước, lát nữa lời giải tự chạy.` }, p.tree ? {} : { ucis: p.pv || p.show || [] });
  }
  function start(p, from, mode) {
    if (tv) { p = posed(p); mode = 'view'; }
    work++;
    if (engine) engine.cancel();
    stopAuto(); stopVoice();
    if (from) list = from;
    const pos = R.parseFen(p.fen);
    g = { p, mode: mode || (p.ucis || (p.tree && p.res !== 't' && !(me.who === 'pro' && p.trial && PUZZLE.has(p.id.split('-')[0]))) ? 'view' : 'solve'), // người luyện cao thủ: cờ thế mở ra là tự giải
      positions: [pos], ucis: [], notes: [], at: 0, left: p.n || 0, line: p.pv ? p.pv.slice() : null, k: 0, hero: p.goal === 'd' ? 'b' : 'w', failed: false, over: false, born: Date.now() };
    selected = undefined; arrows = []; locked = false;
    if (p.tree) { g.root = g.node = p.split >= 0 ? merged(parseTree(p.tree)) : parseTree(p.tree); g.line = mainFrom(g.root).map((n) => n.u); }
    if (g.mode === 'view') { if (p.tree) usePath(mainFrom(g.root), 0); else fill(p.ucis, p.notes); }
    board.flipped = turned || (g.hero === 'b' && g.mode === 'solve');
    const stage = list ? PATH.findIndex((x) => x.name === list.title) : -1;
    me.at = p.id; save(); store.set('last', { id: p.id, name: titleOf(p), stage }); // để lần sau, và trang chủ, mời học tiếp đúng bài đúng chặng
    // Chặng và số thứ tự đứng trước, vì màn hình hẹp chỉ đủ chỗ cho phần đầu.
    $('where').textContent = [stage >= 0 ? `Chặng ${place(stage)}` : '', list && !list.random && list.items.length > 1 && (stage >= 0 || !p.group) ? `bài ${list.at + 1}/${list.items.length}` : '', p.group || (list && list.title !== p.name && !(p.name || '').startsWith(list.title) ? list.title : ''), p.sub || '', p.res ? RESULT[p.res] : '', p.rating ? `độ khó ${p.rating}` : ''].filter(Boolean).join(' · ');
    $('where').title = $('where').textContent;
    $('name').textContent = titleOf(p);
    $('note').value = me.notes[p.id] || '';
    history.replaceState(null, '', isMine(p.id) ? location.pathname + location.search : '#bai=' + p.id);
    $('status').textContent = g.mode === 'solve' ? goalText() : '';
    render();
    draw();
    if (g.mode === 'solve' && /^c-/.test(p.id) && p.lost === undefined) answers().then((m) => Object.assign(p, m.get(p.id)), () => {});
    if (g.mode === 'solve' && pos.turn !== g.hero) opponent();
    if (tv) auto(true);
  }
  // Nạp sẵn cả chuỗi nước cùng lời giải thích.
  function fill(ucis, notes) {
    const first = g.positions[0];
    g.positions = [first]; g.ucis = ucis.slice(); g.told = null;
    ucis.forEach((u) => { const n = R.apply(g.positions[g.positions.length - 1], R.fromUci(u)); g.positions.push(g.p.solo ? { ...n, turn: 'w' } : n); });
    if (notes) g.notes = notes.slice(); else explainAll();
    g.at = 0;
  }
  function goalText() {
    const p = g.p;
    if (p.goal === 'd') return 'Bạn cầm Đen, hãy thủ hoà';
    if (p.res === 't') return 'Bạn cầm Đỏ, tìm nước mạnh nhất';
    if (p.goal === 'any') return p.tree ? 'Bạn cầm Đỏ. Theo sách, kết quả đúng là hoà' : 'Bạn cầm Đỏ. Lý thuyết là hoà, thử xem vì sao';
    return !p.n ? 'Bạn cầm Đỏ, hãy tìm cách thắng' : g.left ? `Bạn cầm Đỏ, chiếu bí trong ${g.left} nước` : 'Bạn vẫn đang thắng, tìm đường chiếu bí nhé';
  }
  // Khi đoán nước, chỉ được xem tới nước đã đoán.
  const end = () => (g.mode === 'guess' ? g.top : g.positions.length - 1);
  const now = () => g.positions[g.at], latest = () => g.at === end();

  /* ---- Vẽ ---- */
  function draw(animate, slide) {
    // peek: bày lại thế trước đó để chỉ nước nên đi.
    const pos = g.peek ? g.positions[g.at - 1] : now(), u = !g.peek && g.ucis[g.at - 1], m = u && R.fromUci(u), v = seen();
    const from = selected !== undefined ? selected : g.p.focus && g.mode === 'view' ? (m ? m.to : R.fromUci(g.p.focus + g.p.focus).from) : undefined;
    const lines = g.peek ? [{ ...R.fromUci(g.nodes[g.at - 1].best), kind: 'best' }] : m ? [{ ...m, kind: 'move' }] : [], rings = [];
    if (lens.intent && v && !g.peek) {
      v.hits.forEach((x) => lines.push({ ...x, kind: 'hit' })); v.guards.forEach((x) => lines.push({ ...x, kind: 'guard' })); v.net.forEach((s) => rings.push({ s, kind: 'net' }));
      if (v.threat) lines.push({ ...v.threat, kind: 'threat' }); else if (v.plan) lines.push({ ...v.plan, kind: 'plan' });
    }
    board.layer('intent').classList.toggle('late', !!animate && Board.motion !== 'off');
    board.draw({ board: pos.board, last: m, selected, arrows, animate, slide, lines, rings,
      targets: from === undefined || !pos.board[from] ? [] : R.legalMoves({ ...pos, turn: R.sideOf(pos.board[from]) }, from).map((x) => x.to), check: R.inCheck(pos, pos.turn) ? R.kingSq(pos.board, pos.turn) : undefined });
  }
  // Ý đồ của nước vừa đi; đang tự giải hoặc đang đoán thì không lộ nước sắp tới.
  function seen() {
    if (!g.at || g.p.solo || g.peek) return null;
    const key = `${g.at}${g.mode}${g.over}${g.ucis[g.at - 1]}${g.ucis[g.at + 1]}`;
    if (g.seenKey !== key) { g.seenKey = key; g.seen = Explain.view(g.positions, g.ucis.map(R.fromUci), g.at - 1, { hide: g.mode !== 'view' && !g.over }); }
    return g.seen;
  }
  const SIDE = { w: 'Đỏ', b: 'Đen' };
  const LEGEND = [['hit', 'đang bắt'], ['guard', 'đang giữ'], ['threat', 'doạ chiếu bí'], ['plan', 'định đi tiếp'], ['net', 'ô tướng không chạy được']];
  // Thẻ lời bình lớn: nước đang xem là gì, đọc thế nào, vì sao đi, và nên đi gì nếu là nước sai.
  function renderSay() {
    const p = g.p, i = g.at - 1;
    let h = '';
    if (g.closed) h = offered() + ending();
    else if (!g.at) {
      const duo = p.tree && (p.name || '').replace(/ \(\d+\)$/, '').split(' – ');
      h = `<p class="why">${esc(p.intro || (g.mode === 'solve' ? 'Chạm quân, rồi chạm ô muốn tới.' : duo && duo.length === 2 ? `${duo[0]} cầm Đỏ đi trước, ${duo[1]} cầm Đen.` : tv ? 'Bài tự chạy từng nước, lời bình hiện ở đây.' : 'Bấm Tiếp để xem từng nước.'))}</p>${me.notes[p.id] ? `<p class="mine"><b>Ghi chú của bạn:</b> ${esc(me.notes[p.id])}</p>` : ''}${ways(true)}`;
    } else {
      if (g.note) g.note(i);
      const pos = g.positions[i], m = R.fromUci(g.ucis[i]), n = g.nodes && g.nodes[i], x = g.extra && g.extra[i], k = i + (g.positions[0].turn === 'w' ? 0 : 1), side = R.sideOf(pos.board[m.from]), gift = gifts(i);
      const why = x ? [g.plain[i], x.turn].filter(Boolean).join(' ') : g.notes[i] || '', v = lens.intent && seen();
      h = `<div class="mv ${side}"><span>Nước ${p.solo ? g.at : Math.floor(k / 2) + 1}, ${SIDE[side]}</span><strong>${R.notation(pos, m)}</strong><em>${Explain.words(pos, m)}</em>${n && n.bad ? `<mark>${n.bad === '??' ? 'Sai lầm lớn' : 'Chưa tốt'}</mark>` : ''}${gift ? `<mark class="gift">Phế ${Explain.name(gift.piece)}</mark>` : ''}</div><p class="why">${esc(why)}</p>`;
      if (n && n.bad && g.mode === 'view') { const b = R.fromUci(n.best); h += `<div class="better"><p><b>Nên đi ${R.notation(pos, b)}.</b> ${esc(keep(n, 'reason', n.reason || Explain.at([pos], [b], 0)).replace(/^(Đỏ|Đen) đi \S+\.$/, ''))}</p><button data-peek>${g.peek ? 'Quay lại nước đã đi' : 'Xem trên bàn cờ'}</button></div>`; }
      if (n && n.n && g.mode === 'view') h += popular(i, pos);
      if (latest() && g.over) h = offered() + h + ways() + upnext();
      if (v && !g.peek) { const has = LEGEND.filter(([c]) => (c === 'hit' ? v.hits.length : c === 'guard' ? v.guards.length : c === 'net' ? v.net.length : c === 'plan' ? v.plan : v.threat)); if (has.length) h += `<p class="legend">${has.map(([c, t]) => `<span class="${c}">${t}</span>`).join('')}</p>`; }
    }
    $('say').innerHTML = h;
    fitSay();
  }
  // Lời bình dài thì thu chữ lại cho vừa khung: tivi không cuộn được nên thu tới khi vừa, điện thoại thu một nấc rồi cuộn (mờ dần ở mép dưới).
  function fitSay() {
    const s = $('say'), over = () => s.scrollHeight > s.clientHeight + 2;
    s.scrollTop = 0; s.classList.remove('more'); s.style.removeProperty('--fitz');
    if (!tv && !phone()) return;
    for (const z of tv ? [0.92, 0.84, 0.76, 0.68] : [0.93]) if (over()) s.style.setProperty('--fitz', z);
    s.classList.toggle('more', !tv && over());
  }
  // Việc hợp lý để làm tiếp, đặt ngay dưới lời bình: đầu bài thì chọn cách học, cuối bài thì xem lại hay tự thử.
  const canGuess = () => g.mode === 'view' && !g.p.solo && g.ucis.length > 5 && !!(g.p.ucis || g.p.tree);
  const replays = () => !!(g.p.ucis || (g.p.tree && g.mode === 'view')); // bài xem được từng nước; còn lại là bài tự giải
  function ways(first) {
    if (tv) return '';
    const b = [!first && ['replay', 'again', replays() ? 'Xem lại' : 'Tự giải lại'], canGuess() && ['guess', 'target', 'Tự đoán nước'], g.p.trial && g.mode === 'view' && ['try', 'bulb', 'Tự giải']].filter(Boolean);
    return b.length ? `<p class="turns">${b.map(([id, i, t]) => `<button data-do="${id}">${ico(i)}${t}</button>`).join('')}</p>` : '';
  }
  // Bản đồ khai cuộc: bao nhiêu ván danh thủ đã đi nước này, và còn những lựa chọn nào.
  function popular(i, pos) {
    const n = g.nodes[i], up = i ? g.nodes[i - 1] : g.root, all = Math.max(up.n || 0, up.kids.reduce((t, k) => t + k.n, 0)), pct = (x) => Math.round((100 * x.n) / all), rest = up.kids.filter((k) => k !== n);
    return `<p class="soft">Danh thủ chọn nước này trong ${num(n.n)}/${num(all)} ván (${pct(n)}%)${rest.length ? `. Lựa chọn khác: ${rest.map((k) => `${R.notation(pos, R.fromUci(k.u))} (${pct(k)}%)`).join(', ')}` : ''}.${n.kids.length ? '' : ' Từ đây mỗi ván đi một ngả.'}</p>`;
  }
  // Xem hết nước cuối rồi mới tới thẻ này: đúc kết bài vừa học, cách ôn lại, và bài kế tiếp là gì.
  const ending = () => `<p class="fin">Hết bài</p>${upnext()}${summary()}${me.notes[g.p.id] ? `<p class="mine"><b>Ghi chú của bạn:</b> ${esc(me.notes[g.p.id])}</p>` : ''}${ways()}`;
  function close() { stopAuto(); g.closed = true; document.body.classList.remove('listing'); render(); }
  // Bài kế tiếp; hết một chặng của lộ trình thì sang chặng sau, hết bộ bài thì mời chọn bộ khác.
  function after() {
    if (!list || list.items.length < 2) return null;
    if (list.random) return { button: 'Bài sau', ask: 'Sang bài sau', lead: 'Bài sau', name: 'Một bài khác vừa sức bạn', go: adaptive };
    if (list.at < list.items.length - 1) return { button: 'Bài sau', ask: 'Sang bài sau', lead: 'Bài sau', name: titleOf(list.items[list.at + 1]), go: () => move(1) };
    const k = PATH.findIndex((x) => x.name === list.title), up = k >= 0 && beside(k, 1);
    if (up) return { button: 'Bài sau', ask: 'Sang chặng sau', lead: `Đã hết chặng ${place(k)}. Chặng sau`, name: up.name, go: async () => { const t = g, items = await byIds(up.ids); if (t === g) play(items, 0, up.name); } };
    return { button: 'Chọn bài', lead: list.rest ? `Hết phần chọn sẵn, còn ${num(list.rest.length - list.items.length)} bài nữa trong "Xem thêm"` : 'Đây là bài cuối của bộ này', name: '', go: () => $('choose').onclick() };
  }
  function before() {
    if (!list || list.random) return after();
    if (list.at) return { ask: 'Về bài trước', lead: 'Bài trước', name: titleOf(list.items[list.at - 1]), go: () => move(-1) };
    const k = PATH.findIndex((x) => x.name === list.title), down = k >= 0 && beside(k, -1);
    return down ? { ask: 'Về chặng trước', lead: `Chặng ${place(PATH.indexOf(down))}`, name: down.name, go: async () => { const t = g, items = await byIds(down.ids); if (t === g) play(items, items.length - 1, down.name); } } : null;
  }
  const phone = () => getComputedStyle(document.querySelector('header .site')).display === 'none';
  /* Rời bài bằng nút thì hỏi lại một lần, trên mọi thiết bị. Bài tự chạy trên tivi, hay chọn trong danh sách, thì đi luôn. */
  let going = null, askedAt = 0;
  function leave(n) {
    if (!n) return;
    if (!n.ask) { n.go(); return; }
    held(true);
    going = n.go; askedAt = Date.now();
    $('asktitle').textContent = `${n.ask}?`; $('askname').innerHTML = `${n.lead}: <b>${esc(n.name)}</b>`; $('leave').textContent = n.ask;
    $('ask').showModal();
  }
  function upnext() { const n = after(); return n ? `<p class="upnext">${n.lead}${n.name ? `: <b>${esc(n.name)}</b>` : ''}</p>` : ''; }
  // Cuối ván: những nước làm ván cờ đổi chiều, bấm để xem lại.
  function summary() {
    const p = g.p; let h = p.res && p.tree ? `<p class="why">Kết quả: ${RESULT[p.res]}.</p>` : '';
    if (g.nodes && g.nodes[0].lv !== null) {
      const turns = g.nodes.map((n, i) => ({ i, d: Math.abs((n.lv || 0) - ((i ? g.nodes[i - 1].lv : 0) || 0)), bad: n.bad })).filter((x) => x.bad).sort((a, b) => (b.bad === '??') - (a.bad === '??') || b.d - a.d).slice(0, 4).sort((a, b) => a.i - b.i), first = g.positions[0].turn === 'w' ? 0 : 1;
      if (turns.length) h += `<p class="soft">Bước ngoặt nên xem lại:</p><p class="turns">${turns.map((x) => `<button data-i="${x.i + 1}">${Math.floor((x.i + first) / 2) + 1}. ${R.notation(g.positions[x.i], R.fromUci(g.ucis[x.i]))}</button>`).join('')}</p>`;
    }
    if (p.tip) h += `<p class="tip">${esc(p.tip)}</p>`;
    return h;
  }
  // Thanh ưu thế cạnh bàn cờ và biểu đồ cả ván, chỉ có khi sách đã được Pikafish chấm.
  function renderTrend() {
    const scored = g.nodes && g.nodes[0].lv !== null && g.mode !== 'solve', lv = scored ? (g.at ? g.nodes[g.at - 1].lv || 0 : 0) : 0;
    $('lead').hidden = !scored; $('lead').classList.toggle('flip', board.flipped);
    if (scored) {
      $('lead').firstChild.style.setProperty('--v', 50 + lv * 11.5 + '%');
      $('lead').lastChild.textContent = ''; $('lead').setAttribute('aria-label', $('lead').title = lv ? `${lv > 0 ? 'Đỏ' : 'Đen'} ${LEAD[Math.abs(lv)]}` : 'Thế cờ cân bằng');
    }
    $('trend').hidden = !scored || g.nodes.length < 8;
    if ($('trend').hidden) return;
    const n = g.nodes.length, upto = g.mode === 'guess' ? g.top : n;
    $('trend').innerHTML = `<svg viewBox="0 0 ${n * 10} 100" preserveAspectRatio="none" role="img" aria-label="Biểu đồ ưu thế cả ván"><path class="mid" d="M0 50H${n * 10}"/>${g.nodes.slice(0, upto).map((x, i) => { const l = x.lv || 0; return `<g data-i="${i + 1}"${g.at === i + 1 ? ' class="on"' : ''}><rect class="pad" x="${i * 10}" width="10" height="100"/><rect class="${l > 0 ? 'w' : 'b'}" x="${i * 10 + 1}" width="8" y="${l > 0 ? 50 - l * 12 : 50}" height="${Math.max(2, Math.abs(l) * 12)}"/>${x.bad ? `<rect class="${x.bad === '??' ? 'bad' : 'weak'}" x="${i * 10 + 1}" width="8" y="${i % 2 === (g.positions[0].turn === 'w' ? 0 : 1) ? 0 : 93}" height="7"/>` : ''}</g>`; }).join('')}</svg><p><span>${lv ? `${lv > 0 ? 'Đỏ' : 'Đen'} ${LEAD[Math.abs(lv)]}` : 'Cân bằng'}</span><span class="weak">chưa tốt</span><span class="bad">sai lầm</span></p>`;
  }
  function render() {
    const p = g.p, view = g.mode === 'view', first = g.positions[0].turn === 'w' ? 0 : 1;
    let h = '';
    renderSay(); renderTrend();
    g.ucis.slice(0, g.mode === 'guess' ? g.top : undefined).forEach((u, i) => {
      const pos = g.positions[i], k = i + first, n = g.nodes && g.nodes[i];
      h += `<li><button data-i="${i + 1}" class="${pos.turn}${g.at === i + 1 ? ' on' : ''}${n && n.bad ? (n.bad === '??' ? ' bad' : ' weak') : ''}"><b>${p.solo ? i + 1 + '.' : k % 2 ? '&emsp;' : Math.floor(k / 2) + 1 + '.'} ${R.notation(pos, R.fromUci(u))}</b><span>${esc(g.notes[i] || '')}</span></button>${view && g.nodes ? branches(i) : ''}</li>`;
    });
    if (g.over || (p.pv && view)) { const t = [...(p.tags || '')]; if (t.length) h += `<li><p class="tip">Đòn trong bài: ${t.map((k) => T.THEMES[k][0]).join(', ')}.</p></li>`; }
    $('moves').innerHTML = h; $('moves').hidden = !h;
    const on = $('moves').querySelector('.on');
    if (on) { const box = $('moves'), y = on.offsetTop - box.offsetTop; if (y < box.scrollTop || y + on.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = y - box.clientHeight / 3; } else $('moves').scrollTop = 0;
    // Thanh nút đổi theo việc đang làm: xem bài thì lùi/tiếp, tự giải thì gợi ý/lời giải, xong bài thì sang bài sau.
    document.body.classList.toggle('solving', !view && !g.over); // đang tự giải thì ẩn quảng cáo
    const guessing = g.mode === 'guess', live = !view && !g.over && latest(), ended = !!g.closed || (latest() && g.over), n = after();
    if (ended && !g.ended) g.endedAt = Date.now();
    g.ended = ended;
    // Hàng trên để chuyển bài, hàng dưới để chuyển nước. Đang tự giải thì hàng dưới là gợi ý và lời giải.
    $('back').hidden = $('fwd').hidden = live; $('hint').hidden = $('answer').hidden = !live; calm();
    $('back').disabled = g.at === 0;
    label('fwd', !ended ? 'Tiếp' : n ? n.button : replays() ? 'Xem lại' : 'Giải lại');
    $('auto').hidden = live; $('auto').classList.toggle('on', !!timer); $('auto').disabled = !view || !g.ucis.length; $('auto').innerHTML = `${ico(timer ? 'pause' : 'play')}<span>${timer ? 'Dừng' : 'Tự chạy'}</span>`;
    $('stop').hidden = !guessing;
    label('answer', guessing ? 'Xem nước' : 'Lời giải');
    $('listing').hidden = !document.body.classList.contains('listing');
    $('guess').hidden = !guessing && !canGuess(); $('guess').setAttribute('aria-pressed', guessing); label('guess', guessing ? 'Thôi đoán' : 'Đoán nước');
    $('try').hidden = !(p.trial && view); label('replay', guessing ? 'Đoán lại' : replays() ? 'Xem lại' : 'Giải lại');
    $('read').hidden = !canSpeak(); $('read').setAttribute('aria-pressed', voiceOn);
    $('learned').setAttribute('aria-pressed', !!me.done[p.id]);
    $('fav').setAttribute('aria-pressed', !!me.fav[p.id]); menu('fav').setAttribute('aria-pressed', !!me.fav[p.id]);
    $('flip').setAttribute('aria-pressed', board.flipped); menu('flip').setAttribute('aria-pressed', board.flipped);
    menu('auto').hidden = live; menu('auto').disabled = $('auto').disabled; menu('listing').disabled = !g.ucis.length || !!g.closed;
    $('prev').disabled = !before(); $('next').disabled = !n;
    if (!tv) return;
    // Tivi: bài mời nghĩ thì danh sách chỉ hiện tới nước đang xem, để không lộ lời giải.
    $('moves').querySelectorAll('li').forEach((li) => { const b = li.querySelector('[data-i]'); li.hidden = !!(p.think && !g.closed && !(b && Number(b.dataset.i) <= g.at)); });
    $('keys').innerHTML = g.closed ? `◀ xem lại <i></i> OK ${n ? n.button.toLowerCase() : 'xem lại từ đầu'} <i></i> ▲ chuyển bài` : '◀ ▶ xem từng nước <i></i> OK dừng, chạy <i></i> ▲ chuyển bài <i></i> ▼ nút';
  }
  const menu = (id) => document.querySelector(`#menu [data-do=${id}]`); // nút trong hộp Thêm trên điện thoại, làm thay nút cùng tên
  const label = (id, t) => { $(id).querySelector('span').textContent = t; };
  // Các ngã rẽ tại nước thứ i: bấm để xem biến khác.
  function branches(i) {
    const up = i ? g.nodes[i - 1] : g.root;
    if (up.kids.length < 2) return '';
    return `<div class="vars">${up.kids.map((k, j) => `<button data-v="${j}" data-at="${i}" aria-pressed="${k === g.nodes[i]}">${k.n ? '' : j ? (i === g.p.split && j === 1 ? 'Theo sách ' : 'Biến ') : 'Chính '}${R.notation(g.positions[i], R.fromUci(k.u))}${k.n ? ` · ${num(k.n)} ván` : ''}</button>`).join('')}</div>`;
  }
  function go(i, animate = true) {
    const to = Math.max(0, Math.min(end(), i)), d = to - g.at;
    g.closed = false;
    if (!d && !g.peek) return;
    g.peek = false; selected = undefined; arrows = []; g.holdAt = 0;
    const undo = d === -1 && R.fromUci(g.ucis[to]);
    g.at = to;
    if (d === -1) draw(animate, { from: undo.to, to: undo.from }); else draw(animate && d === 1);
    const gift = d === 1 && animate && gifts(to - 1);
    if (gift) announce(gift);
    render();
    if (g.note && g.at) g.note(g.at - 1);
    if (voiceOn && d === 1) speak(); else stopVoice();
    if (g.mode === 'view' && latest() && !did(g.p.id) && (g.p.ucis || g.p.tree)) { if (g.p.quiz) { me.seen[g.p.id] = 1; save(); } else learn(); render(); }
  }

  /* ---- Tự chạy và đọc to ---- */
  function stopAuto() { clearTimeout(timer); timer = 0; tick(0); }
  // Vạch chạy cho người xem tivi biết còn bao lâu tới nước sau.
  function tick(ms) { if (tv) $('tick').innerHTML = ms ? `<i style="animation-duration:${Math.round(ms)}ms"></i>` : ''; }
  // Đủ lâu để đọc xong lời bình; ngồi xa tivi thì đọc chậm hơn.
  const reading = (s, base = 1300) => Math.min(tv ? 16000 : 9000, base + (s || '').length * (tv ? 55 : 45)) * store.get('speed', 1);
  // Mở hộp thì bài đang chạy dừng lại; trên tivi, và ở hộp hỏi lại, đóng hộp thì chạy tiếp.
  const held = (always) => { paused = (tv || always) && timer ? (g.closed ? 'rest' : 'auto') : ''; stopAuto(); };
  // Tivi: dừng ở thẻ kết cho người xem kịp ghi nhớ, rồi tự sang bài sau.
  function rest() {
    const n = after(), ms = Math.max(8000, reading($('say').textContent, 3000));
    if (!n || n.button === 'Chọn bài') return;
    timer = setTimeout(() => { timer = 0; n.go(); }, ms); tick(ms); render();
  }
  function auto(fresh) {
    if (timer) { stopAuto(); render(); return; }
    if (fresh || (latest() && (!tv || g.closed))) { go(0, false); }
    const next = () => {
      if (latest()) { close(); if (tv) rest(); return; }
      go(g.at + 1);
      const wait = () => { timer = setTimeout(() => (sound && !sound.ended && !sound.paused ? wait() : next()), voiceOn ? 700 : 0); };
      const ms = reading(g.notes[g.at - 1], tv ? 2000 : 1300) + (holding() ? 2400 : 0); // phế quân thì dừng lâu hơn
      timer = setTimeout(wait, ms); tick(ms);
      render();
    };
    const lead = !tv || g.at ? 500 : g.p.think ? Math.max(12000 * store.get('speed', 1), reading(g.p.intro, 4000)) : reading(g.p.intro, 1500);
    timer = setTimeout(next, lead); tick(lead);
    render();
  }
  function stopVoice() { if (sound) { sound.pause(); sound = null; } if (self.speechSynthesis) speechSynthesis.cancel(); }
  async function speak() {
    stopVoice();
    const at = g.at, game = g, say = at ? `${R.notation(g.positions[at - 1], R.fromUci(g.ucis[at - 1]))}. ${g.notes[at - 1]}` : g.p.intro || titleOf(g.p), words = Speech.spoken(say);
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
    if (!g || locked) return;
    // Đang xem bài: chạm một quân để thấy nó đi được những đâu.
    if (g.mode === 'view' || g.over) { g.peek = false; selected = now().board[s] && s !== selected ? s : undefined; draw(); renderSay(); return; }
    const hero = g.mode === 'guess' ? g.q.hero : g.hero;
    if (!latest() || now().turn !== hero) return;
    if (selected !== undefined) {
      const m = R.legalMoves(now(), selected).find((x) => x.to === s);
      if (m) { if (g.mode === 'guess') guessMove(m); else heroMove(m); return; }
    }
    if (s === selected && s === g.lit) { g.lit = undefined; return; } // quân vừa được gợi ý đã sáng sẵn: chạm vào là chọn, không phải bỏ chọn
    g.lit = undefined;
    selected = R.sideOf(now().board[s]) === hero && s !== selected ? s : undefined;
    arrows = [];
    draw();
  }
  // Ghi một nước và giải thích lại vài nước cuối, vì lý do của nước trước rõ hơn khi biết nước sau.
  function push(m) {
    selected = undefined; arrows = [];
    g.positions.push(R.apply(now(), m));
    g.ucis.push(R.toUci(m)); g.at++; g.told = null; g.holdAt = 0;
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

  // Tự giải mà đi đúng nước phế quân thì cũng báo, rồi bên kia mới đáp. Trả về số mili giây cần chờ thêm.
  function praise() {
    const i = g.ucis.length - 1, x = Explain.lazy(g.p.fen, [...g.ucis, ...g.line.slice(g.k + 1)]).gift(i);
    if (!x) return 0;
    g.told = { i, x }; announce(x); renderSay(); calm();
    return Board.motion === 'off' ? 1500 : 2300;
  }
  const bravo = (extra, said) => (extra ? `${said.replace(/!$/, '')}, bạn vừa phế ${Explain.name(g.told.x.piece)}!` : said);
  /* Chấm theo cách của người học: nước nào còn thắng thì cho đánh tiếp, lâu hơn lời giải cũng được; chỉ nước làm mất thế thắng mới là sai.
   * Nước đầu chấm bằng đáp án tính sẵn trong bài, nên không phải mở máy cờ. */
  const WON = 200; // Pikafish chấm dưới hai tốt thì coi là mất thế thắng. Đáp án tính sẵn lấy mức chặt hơn (300), để nước đã báo "vẫn đang thắng" không bị chê lại
  async function heroMove(m) {
    const u = R.toUci(m), p0 = g.p;
    g.was = { line: g.line, k: g.k, left: g.left };
    push(m);
    const st = R.status(g.positions);
    if (st.over && st.winner === g.hero) return finish(true, st.reason);
    if (st.over) return st.winner ? wrong(`Bạn thua: ${st.reason.toLowerCase()}.`) : g.p.goal === 'w' ? wrong(`Ván hoà: ${st.reason.toLowerCase()}.`) : finish(true, 'Hoà');
    if (!g.p.n) {
      // Còn theo đúng nước trong sách thì đáp ngay, khỏi cần engine.
      const kid = p0.res !== 't' && g.node && g.node.kids.find((n) => n.u === u && !n.bad); // đi theo biến nào trong sách cũng được
      if (kid) { g.line = [u, ...mainFrom(kid).map((n) => n.u)]; g.k = 0; g.node = kid.kids[0]; }
      const reply = g.line && g.line[g.k] === u && g.line[g.k + 1];
      if (p0.res === 't' && g.line) {
        if (g.line[g.k] !== u) return rival(m);
        if (!reply) return finish(true, 'Đúng hết các nước');
      }
      if (!reply) { g.line = g.node = null; return opponent(); }
      const extra = praise();
      g.k += 2; locked = true;
      $('status').textContent = bravo(extra, p0.res === 't' ? 'Chính xác, tiếp tục nhé' : 'Đúng nước trong sách');
      return later(pause() + extra, () => { locked = false; push(R.fromUci(reply)); const s2 = R.status(g.positions); if (s2.over) finish(s2.winner === g.hero || (!s2.winner && g.p.goal !== 'w'), s2.reason); });
    }
    if (g.line && g.line[g.k] === u && g.line[g.k + 1]) {
      const extra = praise();
      g.left--; g.k += 2;
      const reply = g.line[g.k - 1];
      locked = true;
      $('status').textContent = bravo(extra, 'Chính xác!');
      return later(pause() + extra, () => { push(R.fromUci(reply)); locked = false; $('status').textContent = `Đúng rồi, còn ${g.left} nước`; });
    }
    if (g.at === 1 && p0.lost !== undefined) {
      const way = p0.ways.find((w) => w.startsWith(u));
      return way ? (way === u ? recheck(u) : follow(way.match(/.{4}/g))) : T.unpack(g.positions[0], p0.lost).has(u) ? wrong() : stray();
    }
    recheck(u);
  }
  // Khác lời giải mà vẫn có đường chiếu bí: đánh tiếp theo đường ấy. `line` tính từ nước vừa đi, `left` là số nước còn lại.
  function follow(line, left = (line.length - 1) / 2) {
    const total = Math.ceil(g.at / 2) + left, said = total < g.p.n ? 'Cách của bạn nhanh hơn lời giải' : total === g.p.n ? 'Cách này cũng đúng' : 'Cách của bạn vẫn thắng';
    g.line = line; g.k = 0; locked = true;
    const extra = praise();
    g.k = 2; g.left = left;
    $('status').textContent = bravo(extra, said + '!');
    later(pause() + extra, () => { push(R.fromUci(line[1])); locked = false; $('status').textContent = `${said}, còn ${left} nước`; });
  }
  // Vẫn thắng nhưng chưa có đường chiếu bí: không tính sai. Người học chọn đánh tiếp với máy, hay đi lại để tìm đường chiếu bí.
  function stray() {
    locked = g.asked = true;
    $('status').innerHTML = 'Bạn vẫn đang thắng, nhưng nước này chưa dẫn tới chiếu bí. <span><button data-free>Đánh tiếp</button><button data-undo>Đi lại</button></span>';
  }
  function undo(then) { Object.assign(g, g.was); g.asked = false; g.soft = true; takeBack(0, then); }
  // Khác lời giải ở giữa chừng: hỏi máy cờ xem còn thắng không, và bên kia đáp thế nào.
  async function recheck(u) {
    if (away('recheck')) return;
    const t = g, mine = work;
    locked = true; g.asked = false;
    $('status').textContent = 'Máy đang nghĩ…';
    let l = null;
    try { l = (await getEngine().search({ fen: R.toFen(now()), limit: 'nodes 400000' })).lines[0]; } catch { /* báo bên dưới */ }
    if (mine !== work || g !== t) return;
    if (!l) { $('status').textContent = 'Máy cờ chưa chạy nên chưa kiểm tra được nước này. Bạn thử nước khác nhé.'; Object.assign(g, g.was); return takeBack(2800); }
    if (l.mate !== null && l.mate < 0) return follow([u, ...l.pv], -l.mate);
    if (l.mate !== null || -l.cp < WON) return wrong();
    if (!g.free) return stray();
    g.line = null; g.left = 0;
    push(R.fromUci(l.pv[0])); locked = false;
    $('status').textContent = 'Bạn vẫn đang thắng, đánh tiếp nhé';
  }
  // Nước khác với ván thật: bài đã có đáp án tính sẵn thì chấm ngay; kho riêng chưa có thì nhờ Pikafish so.
  async function rival(m) {
    const t = g, mine = work, i = g.at - 1, pos = g.positions[i], right = g.line[g.k], known = g.p.alts && g.p.alts[i / 2];
    if (known !== undefined && known !== null) {
      const [even, weak] = known.split('.').map((s) => T.unpack(pos, s).has(R.toUci(m)));
      return even || weak ? alike(m, !even) : wrong('Trong ván này còn nước mạnh hơn.');
    }
    locked = true;
    if (canWeigh()) {
      $('status').textContent = 'Đang so hai nước…';
      try {
        const value = async (x) => { const l = (await getEngine().search({ fen: R.toFen(R.apply(pos, x)), limit: 'nodes 200000' })).lines[0]; return { v: l.mate !== null ? (l.mate > 0 ? -3000 : 3000) : -l.cp, next: l.pv[0] }; };
        const a = await value(m), b = await value(R.fromUci(right));
        if (mine !== work || g !== t) return;
        if (a.v >= b.v - 50 || a.v >= WON) return alike(m, a.v < b.v - 50);
        if (a.next) return wrong(`${SIDE[R.other(pos.turn)]} đáp ${R.notation(R.apply(pos, m), R.fromUci(a.next))}, bạn không được lợi bằng nước đúng.`);
      } catch { /* không so được thì báo như thường */ }
      if (mine !== work || g !== t) return;
    }
    wrong('Trong ván này còn nước mạnh hơn.');
  }
  // Nước khác mà vẫn tốt: tính là đúng, cho xem danh thủ đã đi nước nào rồi học tiếp theo ván.
  function alike(m, weak) {
    const pos = g.positions[g.at - 1], right = R.fromUci(g.line[g.k]);
    locked = true;
    if (weak) g.soft = true;
    $('status').textContent = weak ? `${R.notation(pos, m)} vẫn thắng thế. Danh thủ có nước mạnh hơn: ${R.notation(pos, right)}.` : `Đúng! ${R.notation(pos, m)} cũng hay ngang nước trong ván. Danh thủ đi ${R.notation(pos, right)}.`;
    later(2800, () => { rewind(); later(700, () => { heroMove(right); }); });
  }
  // Nước vừa đi là nước chiếu thì đợi hiệu ứng xong rồi bên kia mới đáp.
  const pause = () => (Board.motion !== 'off' && R.inCheck(now(), now().turn) ? 1450 : 750);
  function rewind() { const m = R.fromUci(g.ucis[g.ucis.length - 1]); pop(); arrows = []; draw(true, { from: m.to, to: m.from }); render(); }
  function takeBack(ms, then) { later(ms, () => { rewind(); locked = false; $('status').textContent = goalText(); if (then) then(); }); }
  function wrong(why) {
    const pos = now(), check = R.inCheck(pos, pos.turn), escape = R.legalMoves(pos)[0];
    locked = true;
    fail();
    $('status').textContent = 'Chưa đúng. ' + (why || (check ? `Đen đỡ được, ví dụ ${R.notation(pos, escape)}, và bạn mất thế thắng.` : 'Nước này làm mất thế thắng.'));
    if (check && !why) { arrows = [{ ...escape, rank: 0 }]; draw(); }
    takeBack(why && why.length > 50 ? 2800 : 1900);
  }
  // Bài không có lời giải sẵn: đánh thật với engine.
  async function opponent() {
    if (away('opponent')) return;
    const t = g, mine = work;
    locked = true;
    $('status').textContent = 'Máy đang nghĩ…';
    let r = null;
    try { r = await getEngine().search({ fen: g.p.fen, moves: g.ucis, limit: 'movetime 700' }); } catch { /* báo bên dưới */ }
    if (mine !== work || g !== t) return;
    if (!r || !r.best) { $('status').textContent = 'Máy cờ chưa chạy được nên chưa chơi được bài này.'; return; }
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
  function fail() { if (g.failed || g.over) return; g.failed = true; if (!me.done[g.p.id]) tally(false); rate(false); if (!me.done[g.p.id]) me.wrong[g.p.id] = 1; me.srs[g.p.id] = [0, dayAfter(1)]; save(); }
  function learn() {
    me.done[g.p.id] = 1; delete me.wrong[g.p.id];
    const d = today();
    if (!g.counted) { g.counted = true; me.log[d] = (me.log[d] || 0) + 1; }
    if (me.last !== d) { const y = new Date(); y.setDate(y.getDate() - 1); me.days = me.last === y.toLocaleDateString('sv') ? me.days + 1 : 1; me.last = d; }
    save();
  }
  function finish(win, reason) {
    const t = g;
    g.over = true; locked = false;
    if (Board.motion !== 'off' && R.inCheck(now(), now().turn)) { g.calmAt = Date.now() + 3000; setTimeout(() => { if (t === g) render(); }, 3050); }
    const s = me.srs[g.p.id];
    // Nhớ được thì giãn lịch ôn: 3, 7, 16, 35 ngày, rồi coi như thuộc.
    if (win && s && !g.failed) { if (s[0] >= 4) delete me.srs[g.p.id]; else me.srs[g.p.id] = [s[0] + 1, dayAfter([3, 7, 16, 35][s[0]])]; }
    if (win) { if (!g.failed && !g.soft && !me.done[g.p.id]) { rate(true); tally(true); } learn(); }
    const used = Math.ceil(g.at / 2), extra = win && g.p.n ? used - g.p.n : 0;
    g.notes = Explain.line(g.p.fen, g.ucis);
    $('status').textContent = win ? `${reason}! ${g.failed ? 'Bạn đã tìm ra.' : 'Giỏi lắm!'}${extra < 0 ? ` Bạn chỉ cần ${used} nước, nhanh hơn lời giải.` : ''}` : `Chưa được: ${reason.toLowerCase()}`;
    if (extra > 0) $('status').insertAdjacentHTML('beforeend', ` Bạn thắng trong ${used} nước, cách nhanh nhất là ${g.p.n} nước. <span><button data-best>Xem lời giải</button></span>`);
    render();
  }
  async function hint() {
    if (g.asked) { undo(hint); return; }
    const t = g, mine = work;
    if (g.over || locked || !latest()) return;
    let best = g.mode === 'guess' ? g.ucis[g.top] : g.line && g.line[g.k];
    if (!best) {
      if (away('hint')) return;
      $('status').textContent = 'Đang tìm…';
      try { best = (await getEngine().search({ fen: R.toFen(now()), limit: 'movetime 1200' })).best; } catch { /* báo bên dưới */ }
      if (mine !== work || t !== g) return;
      if (!best) { $('status').textContent = 'Máy cờ chưa chạy được.'; return; }
    }
    if (g.mode === 'guess') { if (now().turn !== g.q.hero) return; g.q.miss = g.q.miss || 1; } else fail();
    const m = R.fromUci(best);
    selected = g.lit = m.from;
    if (g.hintAt === g.at) { arrows = [{ ...m, rank: 0 }]; $('status').textContent = `Nước đúng là ${R.notation(now(), m)}`; }
    else { g.hintAt = g.at; $('status').textContent = 'Hãy nghĩ tới quân được tô sáng'; }
    draw();
  }
  async function answer(play = true) {
    if (g.mode === 'guess') { if (locked || !latest()) return true; g.q.seen++; g.q.miss = 0; $('status').textContent = ''; guessStep(); return true; }
    if (g.p.tree) { fail(); start(g.p, null, 'view'); if (play) auto(true); return true; }
    const p = g.p, mine = ++work;
    if (engine) engine.cancel();
    let pv = p.pv || p.show;
    if (!pv) {
      if (away('answer')) return false;
      $('status').textContent = 'Đang giải…'; locked = true;
      let l = null;
      try { l = (await getEngine().search({ fen: p.fen, limit: 'movetime 5000' })).lines[0]; } catch { /* báo bên dưới */ }
      if (mine !== work) return false;
      locked = false;
      if (!l) { $('status').textContent = 'Máy cờ chưa giải được bài này.'; return false; }
      pv = l.pv.slice(0, l.mate > 0 ? 2 * l.mate - 1 : 16);
    }
    fail();
    g.mode = 'view'; g.over = false; selected = undefined; arrows = []; locked = false;
    fill(pv);
    $('status').textContent = p.goal === 'any' ? 'Hai bên đi đúng thì hoà' : '';
    draw(); render();
    if (play) auto(true);
    return true;
  }

  /* ---- Đoán nước: tự tìm nước đi của một bên trong ván có sẵn ---- */
  function startGuess(hero, at) {
    work++; stopAuto(); stopVoice();
    if (at === undefined) at = latest() ? 0 : g.at;
    g.mode = 'guess'; g.peek = g.closed = false; selected = undefined; arrows = []; locked = false; g.over = false;
    g.q = { hero: hero || (g.p.res === 'b' ? 'b' : 'w'), from: at, ok: 0, seen: 0, miss: 0 };
    g.top = g.at = at;
    board.flipped = turned || g.q.hero === 'b';
    draw(); render(); guessTurn();
  }
  function stopGuess() { work++; locked = false; g.mode = 'view'; board.flipped = turned; selected = undefined; arrows = []; $('status').textContent = ''; draw(); render(); }
  const score = () => (g.q.seen ? `Đúng ngay ${g.q.ok}/${g.q.seen} nước.` : '');
  function guessTurn(said = '') {
    if (g.top >= g.ucis.length) {
      const pct = g.q.seen ? Math.round((100 * g.q.ok) / g.q.seen) : 0;
      if (g.q.seen > 4) me.guess[g.p.id] = Math.max(me.guess[g.p.id] || 0, pct);
      g.mode = 'view'; g.closed = true; learn(); draw(); render();
      $('status').textContent = `Hết ván. Bạn đoán đúng ngay ${g.q.ok}/${g.q.seen} nước (${pct}%).`;
      return;
    }
    const mine = now().turn === g.q.hero;
    locked = !mine;
    $('status').innerHTML = mine ? `${esc(said)} Bạn cầm ${SIDE[g.q.hero]}, đi nước nào? <small>${score()}</small>${g.q.seen || g.top !== g.q.from ? '' : ` <br><button id="swap">Đổi sang ${SIDE[R.other(g.q.hero)]}</button>`}` : `${esc(said)} <small>${SIDE[R.other(g.q.hero)]} đang đáp…</small>`;
    if (!mine) later(Math.max(said ? 1300 : 800, holding() ? g.holdAt - Date.now() + 900 : 0), () => { locked = false; guessStep(); });
  }
  function guessStep(said) { if (g.at !== g.top) go(g.top, false); g.top++; g.hintAt = undefined; go(g.top); guessTurn(said); }
  function guessMove(m) {
    const u = R.toUci(m), i = g.top, up = g.nodes && (i ? g.nodes[i - 1] : g.root), node = g.nodes && g.nodes[i], q = g.q;
    if (u === g.ucis[i]) { q.seen++; if (!q.miss) q.ok++; const first = !q.miss; q.miss = 0; return guessStep(first ? 'Chính xác!' : 'Đúng rồi.'); }
    if (node && node.best === u) { q.seen++; q.ok++; q.miss = 0; return guessStep(node.bad ? 'Hay hơn cả nước trong ván!' : 'Pikafish cũng chọn nước này.'); }
    selected = undefined; arrows = [{ ...m, rank: 1 }];
    if (up && up.kids.some((k) => k.u === u)) { draw(); $('status').textContent = `${R.notation(now(), m)} là một biến khác trong sách, cũng đi được. Ván này đi nước khác, bạn thử tìm nhé.`; return; }
    q.miss++;
    const after = R.apply(now(), m), name = Explain.words(now(), m).split(' ')[0].toLowerCase(), risky = Explain.loose(after.board).includes(m.to);
    draw();
    $('status').textContent = `Ván này không đi ${R.notation(now(), m)}${risky ? `, đi vậy ${name} dễ bị bắt` : ''}. ${q.miss > 1 ? 'Bấm Gợi ý nếu cần.' : 'Thử lại nhé.'}`;
    weigh(i, m);
  }
  // So nước của bạn với nước trong ván bằng Pikafish.
  async function weigh(i, m) {
    if (!canWeigh()) return;
    const t = g, mine = work, value = async (x) => { const n = R.apply(t.positions[i], x), l = (await getEngine().search({ fen: R.toFen(n), limit: 'nodes 120000' })).lines[0]; return { v: l.mate !== null ? (l.mate > 0 ? -3000 : 3000) : -l.cp, next: l.pv[0], n }; };
    try {
      const a = await value(m), b = await value(R.fromUci(t.ucis[i]));
      if (g !== t || mine !== work || g.mode !== 'guess' || g.top !== i || !$('status').textContent.startsWith('Ván này')) return;
      $('status').textContent = a.v >= b.v - 40 ? `${R.notation(t.positions[i], m)} cũng tốt ngang nước trong ván. Ván này đi nước khác, bạn thử tìm nhé.` : `${R.notation(t.positions[i], m)} kém hơn nước trong ván, vì ${SIDE[a.n.turn]} đáp ${R.notation(a.n, R.fromUci(a.next))}. ${t.q.miss > 1 ? 'Bấm Gợi ý nếu cần.' : 'Thử lại nhé.'}`;
      if (a.v >= b.v - 40) t.q.miss = Math.max(0, t.q.miss - 1);
    } catch { /* không so được thì thôi */ }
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
    let keep = items.length;
    if (!Array.isArray(items)) ({ items, keep } = items);
    if (!items.length) return;
    if (at === undefined) { at = Math.max(0, items.findIndex((p) => !did(p.id))); }
    open = { title, items, keep, all: keep >= items.length || at >= keep, names: namesOf(items), page: Math.floor(at / 200) };
    pane();
  }
  const visible = (o) => (o.all ? o.items : o.items.slice(0, o.keep));
  // Mở bài thứ `at` trong một bộ có phần "Xem thêm": đang ở phần hiện sẵn thì bấm Bài sau chỉ đi trong phần ấy.
  function playIn(x, at, title) { const part = at < x.keep && x.keep < x.items.length; play(part ? x.items.slice(0, x.keep) : x.items, at, title, part ? { rest: x.items } : {}); }
  function play(items, at, title, extra) { start(items[at], { title, items, at, ...extra }); $('picker').close(); }
  // Chọn bài dễ hơn trình độ một chút, để làm đúng khoảng 8 trên 10 bài: sai nhiều quá thì nản, đúng hết thì không học được gì.
  const SPAN = [[811, 974], [988, 1439], [1443, 2022], [1863, 2481], [2283, 2931]]; // độ khó của năm cấp bài tập
  async function adaptive() {
    const near = me.rating - EASE, want = [1, 2, 3, 4, 5].filter((n) => near > SPAN[n - 1][0] - 100 && near < SPAN[n - 1][1] + 100);
    const left = async (l) => (await Promise.all(l.map(level))).flat().filter((p) => !did(p.id));
    let pool = await left(want.length ? want : near < 900 ? [1] : [5]);
    if (!pool.length) pool = await left([1, 2, 3, 4, 5]);
    pool.sort((a, b) => Math.abs(a.rating - near) - Math.abs(b.rating - near));
    const p = pool[Math.floor(Math.random() * Math.min(60, pool.length))];
    if (p) play([p, p], 0, 'Luyện vừa sức', { random: true });
  }

  const num = (n) => n.toLocaleString('vi-VN'); // 1.764
  const flag = (id) => (did(id) ? ' done' : '') + (me.fav[id] ? ' fav' : '');
  const card = (attr, title, sub, extra = '', cls = '') => `<button ${attr} class="card${cls}"><b>${esc(title)}</b><small>${esc(sub)}</small>${extra}</button>`;
  const doneIn = (prefix) => { let n = 0; for (const k in tv ? Object.assign({}, me.seen, me.done) : me.done) if (k.startsWith(prefix)) n++; return n; };
  const count = (p) => `<progress max="${p[1]}" value="${p[0]}"></progress>`;

  // Bài thích đã lưu từ trước chỉ mang tên chung "Chiếu bí trong 3 nước": đổi sang tên riêng.
  async function renameFav() {
    const ids = Object.keys(me.fav).filter((id) => /^[1-5]-/.test(id) && /^Chiếu bí trong \d+ nước$/.test(me.fav[id])); if (!ids.length) return;
    try { const items = await byIds(ids); items.forEach((p) => (me.fav[p.id] = titleOf(p))); if (items.length) { save(); if (tab === 'mine' && !open) pane(); } } catch { /* lần sau */ }
  }
  function pane() {
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === tab));
    let h = '';
    if (open) {
      const { title, names, page } = open, items = visible(open), size = 200, pages = Math.ceil(items.length / size);
      let drill = ''; // đòn của bài giảng đứng ngay trước, trong chặng "Các đòn chiếu bí"
      const about = (p) => { if (p.theme) drill = p.theme; return [p.theme ? 'Bài giảng' : drill && (p.tags || '').includes(drill) ? `Luyện ${T.THEMES[drill][0].toLowerCase()}` : '', p.sub, p.res ? RESULT[p.res] : '', p.rating ? `độ khó ${p.rating}` : ''].filter(Boolean).join(' · '); };
      h = `<div class="crumb"><button data-close>Quay lại</button><b>${esc(title)}</b>${pages > 1 ? `<label class="pager">Bài <select id="page">${Array.from({ length: pages }, (_, i) => `<option value="${i}" ${i === page ? 'selected' : ''}>${i * size + 1}–${Math.min(items.length, (i + 1) * size)}</option>`).join('')}</select></label>` : ''}</div>
        ${!/^s\d/.test(items[0].id) ? `<div class="names">${items.slice(page * size, (page + 1) * size).map((p, i) => `<button data-go="${page * size + i}" class="${flag(p.id)}${g && g.p.id === p.id ? ' on' : ''}"><b>${page * size + i + 1}</b><span>${esc(names.get(p))}<small>${esc(about(p))}</small></span></button>`).join('')}</div>` : `<div class="grid100">${items.slice(page * size, (page + 1) * size).map((p, i) => `<button data-go="${page * size + i}" class="${flag(p.id)}${g && g.p.id === p.id ? ' on' : ''}" title="${esc(titleOf(p))}${did(p.id) ? ', đã học' : ''}">${page * size + i + 1}</button>`).join('')}</div>`}${open.all || page < pages - 1 ? '' : `<button class="more" data-act="all">Xem thêm ${num(open.items.length - open.keep)} bài</button>`}`;
    } else if (tab === 'path') {
      const w = WHO[me.who], next = unfinished(), s = PATH[next], n = due().length, k = s ? s.ids.filter((id) => did(id)).length : 0, t = me.log[today()] || 0;
      const begun = lane().some((i) => PATH[i].ids.some((id) => did(id))), stages = [...lane(), ...off()], ranks = [...new Set(stages.map((i) => PATH[i].level))];
      const near = w ? ranks.filter((l) => w.steps.includes(l) || (s && s.level === l)) : ranks, far = ranks.filter((l) => !near.includes(l)).sort();
      const block = (l) => { const c = COURSE[l - 1], mine = stages.filter((i) => PATH[i].level === l), all = mine.flatMap((i) => PATH[i].ids), d = all.filter((id) => did(id)).length, here = s ? s.level === l : l === 4; return `<details class="topic level" data-level-at="${l - 1}" ${here || levels.has(l - 1) ? 'open' : ''}><summary><span><b>Cấp ${l}. ${esc(c.name)}</b><small>${esc(c.about)}</small></span><i>${d === all.length ? '✓ xong' : `${num(d)}/${num(all.length)} bài`}</i></summary>${mine.map((i) => { const x = PATH[i], d = x.ids.filter((id) => did(id)).length; return `<button class="stage${i === next ? ' now' : ''}" data-stage="${i}"><b>${place(i)}</b><span><b>${esc(x.name)}</b><small>${esc(x.about)}</small></span><i>${d === x.ids.length ? '✓ xong' : `${d}/${x.ids.length} bài`}</i>${count([d, x.ids.length])}</button>`; }).join('')}</details>`; };
      h = `<div class="mylevel"><span>Trình độ: <b>${w ? w.name : 'chưa chọn'}</b></span><button data-act="who">${w ? 'Đổi' : 'Chọn'}</button></div><p class="note">Hôm nay bạn đã học ${t} bài${me.days > 1 && me.last === today() ? `, chuỗi ${me.days} ngày liên tục` : ''}. ${t ? 'Học ít mà đều mỗi ngày thì nhớ lâu hơn.' : 'Bắt đầu bằng một bài nhé.'}</p><div class="today">
        ${s ? card('data-act="continue" data-main', begun ? 'Học tiếp' : 'Bắt đầu', `Cấp ${s.level}, chặng ${place(next)}: ${s.name}, bài ${k + 1}/${s.ids.length}`) : ''}${list && !list.random && list.items.length > 1 ? card('data-act="siblings"', 'Bộ đang học', `${list.title}, bài ${list.at + 1}/${list.items.length}`) : ''}${card('data-act="review"', 'Ôn lại hôm nay', n ? `${num(n)} bài từng làm sai, đến hạn ôn` : 'Chưa có bài nào đến hạn')}${card('data-act="adaptive"', 'Luyện vừa sức', `Tự chọn bài hợp trình độ của bạn (${me.rating})`)}${card('data-act="guessone"', 'Đoán nước một ván hay', 'Tự tìm từng nước như danh thủ')}</div>
        ${w ? `<h2>Bài hợp với bạn</h2><div class="rows">${w.sets.map((k) => row(`data-mix="${k}"`, MIX[k][0], MIX[k][1], MIX[k][2](), MIX[k][3]())).join('')}</div>` : ''}
        <h2>${w ? 'Lộ trình của bạn, học từ trên xuống' : 'Lộ trình: bốn cấp, học từ trên xuống'}</h2>${near.map(block).join('')}${!far.length ? '' : more.has('path') ? far.map(block).join('') : `<button class="more" data-more="path">Xem thêm: ${w.rest}</button>`}`;
    } else if (tab === 'list') {
      h = catalogue();
    } else if (tab === 'train') {
      const wrong = Object.keys(me.wrong).length;
      h = `<div class="cards">${card('data-act="adaptive" data-main', 'Luyện vừa sức', `Tự chọn bài hợp trình độ của bạn (${me.rating})`)}${card('data-act="best"', 'Tuyển chọn đòn đẹp', `${num(CATALOG.best.length)} bài phế quân đặc sắc nhất`)}${wrong ? card('data-act="wrong"', 'Làm lại bài sai', `${num(wrong)} bài đang chờ`) : ''}
        <h2>Theo độ khó</h2><p class="note">Tổng cộng ${num(CATALOG.total)} bài.</p>${(WHO[me.who] && !more.has('train') ? WHO[me.who].see : [1, 2, 3, 4, 5]).map((n) => { const d = PICKS[n] ? doneOf(PICKS[n]) : doneIn(n + '-'), c = PICKS[n] ? PICKS[n].length : CATALOG.counts[n]; return card(`data-level="${n}"`, T.LEVELS[n], `${['', 'Chiếu bí trong 1 nước', 'Chiếu bí trong 2 nước', '3 đến 4 nước', '5 đến 6 nước', '7 đến 8 nước'][n]}, đã học ${num(d)}/${num(c)}`, count([d, c])); }).join('')}${WHO[me.who] && !more.has('train') ? `<button class="more" data-more="train">Xem thêm: ${WHO[me.who].rest}</button>` : ''}
        <h2>Theo đòn</h2>${themes.map((p) => card(`data-theme="${p.theme}"`, p.name, `${num(CATALOG.themes[p.theme].count.reduce((a, b) => a + b))} bài`)).join('')}</div>`;
    } else {
      renameFav();
      const fav = Object.entries(me.fav), noted = Object.keys(me.notes).filter((k) => !me.fav[k]);
      h = `<div class="cards"><dl class="stats"><div><dt>Đã học</dt><dd>${num(Object.keys(me.done).length)}</dd></div><div><dt>Yêu thích</dt><dd>${num(fav.length)}</dd></div><div><dt>Trình độ</dt><dd>${me.rating}</dd></div><div><dt>Chuỗi ngày học</dt><dd>${me.days}</dd></div></dl>
        <h2>Bài yêu thích</h2>${fav.map(([id, name]) => card(`data-id="${id}"`, name, me.notes[id] || 'Chưa có ghi chú', '', did(id) ? ' done' : '')).join('') || '<p class="note">Bấm hình trái tim ở bài bạn thích, bài sẽ nằm ở đây.</p>'}
        ${noted.length ? `<h2>Bài có ghi chú</h2>${noted.map((id) => card(`data-id="${id}"`, me.notes[id], 'Mở bài')).join('')}` : ''}
        <h2>Dữ liệu</h2><p class="note">Tiến bộ và ghi chú chỉ lưu trong trình duyệt này. Nên sao lưu nếu bạn đổi máy hoặc xoá dữ liệu trình duyệt.</p><button data-act="export">Tải bản sao lưu</button><button data-act="import">Mở bản sao lưu</button></div>`;
    }
    $('pane').innerHTML = h;
    const pg = $('page');
    if (pg) pg.onchange = () => { open.page = Number(pg.value); pane(); };
  }
  /* ---- Danh mục: mọi bộ bài xếp theo chủ đề, và ô tìm bài ---- */
  const PARTS = { starter: ['Nhập môn từng quân', 'Cách đi từng quân, đọc ký hiệu, giá trị quân, chiếu và chiếu bí.', STARTER], mates: ['Bài giảng các đòn chiếu bí', 'Mỗi đòn một thế mẫu, có bí quyết nhận ra.', themes], openings: ['Sáu khai cuộc cơ bản', 'Thứ tự ra quân và ý nghĩa từng nước.', openings], basics: ['Tàn cuộc phải thuộc', 'Thế thắng, thế hoà căn bản, tự đánh với máy.', basics] };
// Xếp theo thứ tự nên học: luật, chiếu bí, tàn cuộc, khai cuộc, trung cuộc, rồi mới tới cờ thế và ván đấu.
  const TOPICS = [['Nhập môn', ['starter'], []], ['Đòn chiếu bí', ['mates'], ['Đòn chiếu bí']], ['Tàn cuộc', ['basics'], ['Tàn cuộc cổ phổ', 'Tàn cuộc trong ván thật', 'Tàn cuộc']], ['Khai cuộc', ['openings'], ['Khai cuộc theo hệ', 'Khai cuộc']], ['Trung cuộc', [], ['Trung cuộc: chớp thời cơ', 'Trung cuộc']], ['Cờ thế', [], ['Cờ thế cổ phổ', 'Cờ thế và cổ phổ']], ['Ván hay', [], ['Danh cục', 'Danh thủ', 'Giải đấu', 'Toàn cục', 'Cận đại', 'Ván chấp', 'Khác']], ['Sách cổ', [], ['Khai cuộc cổ phổ', 'Ván đấu xưa']]];
  const WHY = { 'Nhập môn': 'Luật chơi, cách đi, cách đọc nước cờ.', 'Đòn chiếu bí': 'Cách kết thúc ván. Nên luyện mỗi ngày.', 'Tàn cuộc': 'Ít quân, biết trước thế nào thắng, thế nào hoà.', 'Khai cuộc': 'Mười nước đầu ra quân thế nào.', 'Trung cuộc': 'Đối phương đi sai thì bắt lỗi ra sao.', 'Cờ thế': 'Thế cờ cổ, khó và đẹp.', 'Ván hay': 'Xem trọn ván của danh thủ.', 'Sách cổ': 'Khai cuộc và ván đấu chép từ sách xưa.' };
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const row = (attr, name, about, n, d, extra = '', kept = n) => `<button class="row" ${attr}><span><b>${esc(name)}</b><small>${esc(about)}</small></span><i>${kept < n ? `${num(kept)} trong ` : ''}${num(n)} bài${extra}</i>${d ? `<em>đã học ${num(d)}</em>` : ''}</button>`;
  function catalogue() {
    const done = {}; for (const id in me.done) { const k = id.split('-')[0]; done[k] = (done[k] || 0) + 1; }
    const keys = new Set(); let sets = 0, total = 0;
    const body = TOPICS.map(([topic, parts, groups], t) => {
      let n = 0, sub = 0, rows = '', mine = '', hidden = 0;
      const add = (h, c) => { rows += h; n += c; sub++; };
      parts.forEach((k) => { const [name, about, items] = PARTS[k]; add(row(`data-part="${k}"`, name, about, items.length, items.filter((p) => did(p.id)).length), items.length); });
      if (topic === 'Đòn chiếu bí') [1, 2, 3, 4, 5].forEach((k) => add(row(`data-level="${k}"`, levelName(k), ['', 'Chiếu bí trong 1 nước', 'Chiếu bí trong 2 nước', 'Chiếu bí trong 3 đến 4 nước', 'Chiếu bí trong 5 đến 6 nước', 'Chiếu bí trong 7 đến 8 nước'][k], CATALOG.counts[k], done[k], '', PICKS[k] ? PICKS[k].length : undefined), CATALOG.counts[k]));
      groups.forEach((gr) => {
        const list = shelf.map((b, i) => [b, i]).filter(([b]) => b.group === gr); if (!list.length) return;
        const h = `<h3>${esc(gr)}${list[0][0].mine ? ' <small>trên máy của bạn</small>' : ''}</h3>`; if (list[0][0].mine) mine += h; else rows += h;
        list.forEach(([b, i]) => {
          const r = row(`data-shelf="${i}"`, b.name, b.about || (b.mine && b.scored === false ? 'Chưa được Pikafish chấm.' : ''), b.count, b.player || b.sys || b.first ? 0 : done[b.key], b.branches ? `, ${num(b.branches)} biến` : '', keepOf(b));
          // Bộ lọc theo danh thủ và "tuyển chọn" lấy từ cùng một kho nên không cộng hai lần.
          const c = b.player || b.first ? 0 : b.count; if (b.player && !more.has('players')) { sub++; hidden++; return; } if (b.mine) { mine += r; n += c; sub++; } else add(r, c);
        });
        if (hidden) { rows += `<button class="more" data-more="players">Xem thêm: ván của ${hidden} danh thủ</button>`; hidden = 0; }
      });
      if (topic === 'Cờ thế' && privateBooks.length) mine += '<h3>Thế cờ không kèm lời giải <small>trên máy của bạn</small></h3>' + privateBooks.map((b, i) => { n += b.count; sub++; return row(`data-private="${i}"`, b.name, b.author || '', b.count, done['s' + b.order]); }).join('');
      sets += sub; total += n;
      return `<details class="topic" data-topic="${t}" ${shown.has(t) ? 'open' : ''}><summary><span><b>${t + 1}. ${topic}</b><small>${WHY[topic]}</small></span><i>${num(sub)} bộ, ${num(n)} bài</i></summary><div class="rows">${rows}${mine}</div></details>`;
    }).join('');
    return `<div class="find"><input id="find" type="search" placeholder="Tìm bài: tên thế cờ, danh thủ, khai cuộc…" aria-label="Tìm bài" value="${esc(query)}"></div><div id="hits">${hits()}</div>
      <div id="topics" ${query ? 'hidden' : ''}><p class="note">${num(sets)} bộ, khoảng ${num(total)} bài. Bấm vào chủ đề để mở danh sách. Mỗi bộ hiện trước những bài nên học, muốn nữa thì bấm "Xem thêm".</p>${body}</div>`;
  }
  const shown = new Set(), levels = new Set(); // chủ đề, cấp học đang mở
  let titles = null;       // chỉ mục tìm kiếm: [mã bộ, thứ tự, tên, phụ đề, chữ không dấu]
  async function search(q) {
    query = q; const w = plain(q).split(/\s+/).filter(Boolean);
    if (!w.length) { found = null; return refresh(); }
    try {
      titles = titles || (await Promise.all([text('data/tim.txt'), isLocal ? text('data/rieng/tim.txt').catch(() => '') : ''])).join('\n').split('\n').filter(Boolean).map((l) => { const [k, i, n, s] = l.split('|'); return [k, Number(i), n, s, ' ' + plain(`${n} ${s}`)]; });
    } catch { found = { error: 'Chưa tải được danh sách tên bài. Bạn thử lại nhé.' }; return refresh(); }
    if (query !== q) return;
    // Đúng cả cụm có dấu xếp trước, rồi đúng cụm không dấu, rồi đúng thứ tự chữ từ đầu tên, rồi đủ các chữ.
    const low = q.toLowerCase().normalize('NFC'), flat = plain(q), order = new RegExp('^ ' + w.map((k) => k.replace(/[^a-z0-9]/g, '.')).join('.* ')), near = (x) => (`${x[2]} ${x[3]}`.toLowerCase().includes(low) ? 0 : x[4].includes(flat) ? 1 : order.test(x[4]) ? 2 : 3);
    const all = titles.filter((x) => w.every((k) => x[4].includes(' ' + k))).map((x) => [near(x), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), sets = shelf.map((b, i) => [b, i]).filter(([b]) => { const t = ' ' + plain(`${b.name} ${b.group}`); return w.every((k) => t.includes(' ' + k)); });
    found = { all, sets }; refresh();
  }
  function refresh() { const a = $('hits'), b = $('topics'); if (a) { a.innerHTML = hits(); b.hidden = !!query; } }
  function hits() {
    if (!query || !found) return '';
    if (found.error) return `<p class="note">${esc(found.error)}</p>`;
    const { all, sets } = found, MAX = 120, name = new Map(shelf.map((b) => [b.key, b.key === 'ma' ? 'Danh cục' : b.name]));
    if (!all.length && !sets.length) return '<p class="note">Không thấy bài nào. Thử ít chữ hơn, gõ không dấu cũng được.</p>';
    return `<p class="note">${num(all.length)} bài${sets.length ? `, ${num(sets.length)} bộ` : ''}${all.length > MAX ? `. Hiện ${MAX} bài đầu, gõ thêm chữ để thu hẹp` : ''}.</p><div class="rows">${sets.slice(0, 12).map(([b, i]) => row(`data-shelf="${i}"`, b.name, b.group, b.count, 0, '', keepOf(b))).join('')}</div>
      <div class="names">${all.slice(0, MAX).map((x, i) => `<button data-hit="${i}"><b>${i + 1}</b><span>${esc(x[2])}<small>${esc([x[3], name.get(x[0])].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>`;
  }
  // Mở một kết quả: danh sách kèm theo chính là các kết quả tìm được, để bấm ‹ › đi tiếp.
  async function openHit(i) {
    const list = found.all.slice(0, 120), title = `Tìm: ${query}`, keys = [...new Set(list.map((x) => x[0]))];
    const files = new Map(await Promise.all(keys.map(async (k) => [k, await whole(shelf.find((b) => b.key === k))])));
    shelf.forEach((b) => { if (b.ask && files.has(b.key)) files.get(b.key).forEach((p) => { p.intro = b.ask; }); });
    play(list.map((x) => files.get(x[0])[x[1]]), i, title);
  }

  function backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ kydai: 1, learn: me })], { type: 'application/json' }));
    a.download = `co-tuong-${today()}.json`; a.click();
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
        for (const k of ['done', 'wrong', 'fav', 'notes']) for (const [id, v] of Object.entries(d.learn[k] || {})) if (/^[a-z0-9]+-[a-z0-9]+$/.test(id)) keep(me[k], id, k === 'done' || k === 'wrong' ? 1 : String(v));
        for (const [id, v] of Object.entries(d.learn.srs || {})) if (/^[a-z0-9]+-[a-z0-9]+$/.test(id) && Array.isArray(v) && /^\d{4}-\d\d-\d\d$/.test(v[1])) keep(me.srs, id, [Number(v[0]) || 0, v[1]]);
        for (const [id, v] of Object.entries(d.learn.guess || {})) if (/^[a-z0-9]+-[a-z0-9]+$/.test(id)) me.guess[id] = Math.max(me.guess[id] || 0, Number(v) || 0);
        me.rating = Math.max(me.rating, Number(d.learn.rating) || 0);
        moved(); save(); pane(); render();
      } catch { alert('Tệp này không phải bản sao lưu của Cờ Tướng.'); }
    };
    f.click();
  }

  $('pane').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.part) openList(PARTS[d.part][0], async () => PARTS[d.part][2]);
    else if (d.hit) openHit(Number(d.hit)).catch((x) => { found = { error: x.message }; refresh(); });
    else if (d.level) openList(levelName(d.level), async () => picked(d.level, await level(Number(d.level))));
    else if (d.theme) openList(T.THEMES[d.theme][0], () => suited(d.theme));
    else if (d.mix) { const x = MIX[d.mix]; openList(x[5] ? x[5]() : x[0], x[4]); }
    else if (d.more) { const n = d.more === 'path' ? $('pane').querySelectorAll('.level').length : [...$('pane').querySelectorAll('button')].indexOf(b), y = $('pane').scrollTop; more.add(d.more); pane(); $('pane').scrollTop = y; reveal(d.more, n); }
    else if (d.act === 'all') { const n = open.keep; open.all = true; open.page = Math.floor(n / 200); pane(); const x = $('pane').querySelector(`[data-go="${n}"]`); if (x) { x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'center' }); } }
    else if (d.act === 'who') askWho(() => { pane(); $('pane').scrollTop = 0; });
    else if (d.shelf) { const b = shelf[d.shelf]; openList(b.name, () => shelfList(b)); }
    else if (d.private) openList(privateBooks[d.private].name, () => privateBook(privateBooks[d.private]));
    else if (d.go) playIn(open.all ? whole1(open.items) : open, Number(d.go), open.title);
    else if (d.id) { const ids = Object.keys(me.fav).includes(d.id) ? Object.keys(me.fav) : [d.id], items = await byIds(ids), at = items.findIndex((p) => p.id === d.id); if (at >= 0) play(items, at, 'Yêu thích'); }
    else if ('close' in d) { open = null; pane(); }
    else if (d.stage) openList(PATH[d.stage].name, () => byIds(PATH[d.stage].ids));
    else if (d.act === 'continue') { const s = PATH[unfinished()], items = await byIds(s.ids), at = items.findIndex((p) => !did(p.id)); if (at >= 0) play(items, at, s.name); }
    else if (d.act === 'siblings') openList(list.title, async () => ({ items: list.rest || list.items, keep: list.items.length }), list.at);
    else if (d.act === 'review') { const items = (await byIds(due())).map((p) => p); if (items.length) play(items, 0, 'Ôn lại'); }
    else if (d.act === 'guessone') { const items = (await shelfItems({ key: 'ma', first: 150 })).filter((p) => !me.guess[p.id]); if (items.length) { play(items, 0, 'Đoán nước'); startGuess(undefined, 0); } }
    else if (d.act === 'adaptive') adaptive();
    else if (d.act === 'best') openList('Tuyển chọn đòn đẹp', () => byIds(CATALOG.best));
    else if (d.act === 'wrong') openList('Làm lại bài sai', () => byIds(Object.keys(me.wrong)));
    else if (d.act === 'export') backup();
    else if (d.act === 'import') restore();
  };
  let typing = 0;
  $('pane').oninput = (e) => { if (e.target.id === 'find') { clearTimeout(typing); typing = setTimeout(() => search(e.target.value.trim()), 180); } };
  $('pane').addEventListener('toggle', (e) => { const t = e.target.dataset && e.target.dataset.topic; if (t !== undefined) shown[e.target.open ? 'add' : 'delete'](Number(t)); const l = e.target.dataset && e.target.dataset.levelAt; if (l !== undefined) levels[e.target.open ? 'add' : 'delete'](Number(l)); }, true);
  document.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; open = null; pane(); } };
  // Mở thêm xong thì đưa con trỏ vào mục đầu tiên mới hiện, cho người dùng bàn phím và điều khiển tivi.
  function reveal(what, n) { const el = what === 'path' ? $('pane').querySelectorAll('.level summary')[n] : $('pane').querySelectorAll('button')[n]; if (el) el.focus({ preventScroll: true }); }
  const choose = () => { held(); render(); pane(); $('picker').showModal(); const on = $('pane').querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' }); };
  $('choose').onclick = () => (me.who ? choose() : askWho(choose, choose));
  /* Hỏi trình độ. then: làm gì khi đã trả lời; shut: làm gì khi đóng hộp mà không trả lời (coi như bỏ qua, không hỏi lại nữa). */
  let answered = null, shut = null;
  function askWho(then, no) {
    answered = then; shut = no || null;
    $('who').querySelectorAll('[data-who]').forEach((b) => b.classList.toggle('on', b.dataset.who === me.who));
    held(); render(); $('who').showModal();
  }
  $('who').onclick = (e) => {
    const b = e.target.closest('[data-who]');
    if (!b) { if (e.target === $('who')) $('who').close(); return; }
    const f = answered; answered = shut = null; setWho(b.dataset.who); $('who').close(); render(); if (f) onward(() => f(b.dataset.who));
  };
  $('who').addEventListener('close', () => { const f = shut; answered = shut = null; if (!me.who) setWho('skip'); if (f) onward(f); });
  const onward = (f) => { const p = paused; f(); if (tv && !timer && !paused) paused = p; }; // tivi: nhớ là bài đang tự chạy thì bị dừng để hỏi
  $('closepick').onclick = () => $('picker').close();
  $('picker').onclick = (e) => { if (e.target === $('picker')) $('picker').close(); };
  $('say').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) { stopAuto(); go(Number(b.dataset.i), false); render(); return; }
    if (b.dataset.do) { $(b.dataset.do).onclick(); return; }
    if ('offer' in b.dataset) { accept(); return; }
    if ('peek' in b.dataset) { stopAuto(); g.peek = !g.peek; selected = undefined; draw(); renderSay(); }
  };
  $('trend').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { stopAuto(); go(Number(b.dataset.i), false); render(); } };
  $('status').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'swap') startGuess(R.other(g.q.hero), g.q.from);
    else if ('best' in b.dataset) answer();
    else if (g.asked && 'undo' in b.dataset) undo();
    else if (g.asked && 'free' in b.dataset) { g.free = true; recheck(g.ucis[g.ucis.length - 1]); }
  };
  $('guess').onclick = () => (g.mode === 'guess' ? stopGuess() : startGuess());
  $('moves').onclick = (e) => { const v = e.target.closest('[data-v]'); if (v) { stopAuto(); const i = Number(v.dataset.at), kid = (i ? g.nodes[i - 1] : g.root).kids[Number(v.dataset.v)]; usePath([...g.nodes.slice(0, i), kid, ...mainFrom(kid)], i); go(i + 1); render(); return; } const b = e.target.closest('[data-i]'); if (b) { stopAuto(); const i = Number(b.dataset.i); if (i === g.at && !g.closed) return; if (i !== g.at + 1) go(i - 1, false); go(i); render(); } };
  $('prev').onclick = () => leave(before());
  $('next').onclick = () => leave(after());
  $('stay').onclick = () => $('ask').close();
  $('leave').onclick = () => { if (Date.now() - askedAt < 400) return; const f = going; going = null; paused = ''; $('ask').close(); if (f) f(); }; // chạm đúp không tính là đồng ý
  $('ask').onclick = (e) => { if (e.target === $('ask')) $('ask').close(); };
  const step = (to, animate) => { stopAuto(); go(to, animate); render(); };
  const back = () => { if (g.closed) { stopAuto(); g.closed = false; render(); } else step(g.at - 1); };
  // Nước cuối cũng có lời bình như mọi nước: bấm Tiếp lần nữa mới ra thẻ kết bài.
  const forth = () => { if (holding()) return true; if (!latest()) step(g.at + 1); else if (g.mode === 'view' && !g.closed) close(); else return false; return true; };
  $('back').onclick = back;
  // Bấm nhanh tới cuối bài thì không nhảy luôn sang bài sau.
  $('fwd').onclick = () => { if (forth() || Date.now() - Math.max(g.endedAt || 0, g.born) < 700) return; const n = after(); if (n) leave(n); else $('replay').onclick(); };
  $('listing').onclick = () => { stopAuto(); document.body.classList.toggle('listing'); render(); };
  $('auto').onclick = () => auto();
  // Bài giảng: chạy lại từ đầu. Bài tập: bày lại thế cờ để tự đi.
  $('replay').onclick = () => { if (g.mode === 'guess') { startGuess(g.q.hero, g.q.from); return; } const p = g.p, f = g.failed || g.over || g.mode === 'view'; if (replays()) { stopAuto(); auto(true); } else { start(p, null, 'solve'); g.failed = f; } };
  $('stop').onclick = stopGuess;
  $('try').onclick = () => start(g.p, null, 'solve');
  $('hint').onclick = hint;
  $('answer').onclick = () => answer();
  $('read').onclick = () => { voiceOn = !voiceOn; if (voiceOn) speak(); else stopVoice(); render(); };
  $('learned').onclick = () => { if (me.done[g.p.id]) { delete me.done[g.p.id]; save(); } else learn(); render(); };
  $('fav').onclick = () => { const id = g.p.id; if (me.fav[id]) delete me.fav[id]; else me.fav[id] = titleOf(g.p); save(); render(); };
  $('flip').onclick = () => { turned = board.flipped = !board.flipped; store.set('turned', turned); draw(); render(); };
  $('note').oninput = () => { const v = $('note').value.trim(); if (v) me.notes[g.p.id] = v; else delete me.notes[g.p.id]; save(); };
  $('versus').onclick = () => { store.set('open', { fen: R.toFen(now()), note: 'Đánh tiếp thế cờ này với máy' }); location.href = 'play.html'; };
  document.addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]') || !g) return;
    if (e.key === 'ArrowLeft') back(); else if (e.key === 'ArrowRight') forth(); else if (e.key === 'Home') step(0, false); else if (e.key === 'End') step(end(), false);
  });
  /* ---- Hộp "Thêm" và cách hiển thị ---- */
  $('more').onclick = () => {
    const m = $('menu'), b = $('more').getBoundingClientRect();
    held(); render(); jotter.hidden = !me.notes[g.p.id]; m.showModal(); m.scrollTop = 0;
    // Máy tính: hộp mở ngay trên nút vừa bấm. Điện thoại: hộp trượt lên từ cạnh dưới.
    m.style.cssText = phone() || tv ? '' : `margin:0;inset:auto ${innerWidth - b.right}px ${innerHeight - b.top + 8}px auto;max-height:${b.top - 20}px`;
  };
  // Tivi: mở hộp thì bài dừng, đóng hộp mà không đổi bài thì chạy tiếp.
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('close', () => { if (document.querySelector('dialog[open]')) return; const p = paused; paused = ''; if (p && !timer) (p === 'rest' ? rest : auto)(); }));
  label('tv', tv ? 'Thoát chế độ tivi' : 'Chế độ tivi');
  $('tv').onclick = () => { location.href = `hoc.html?tv${tv ? '=0' : ''}${location.hash}`; };
  $('menu').addEventListener('click', (e) => { const b = e.target.closest('.act'); if (e.target === $('menu') || (b && b.id !== 'jot')) $('menu').close(); if (b && b.dataset.do) $(b.dataset.do).onclick(); });
  const jotter = $('note').parentNode;
  $('jot').onclick = () => { jotter.hidden = false; $('note').focus(); };
  const pressed = () => {
    document.querySelectorAll('[data-lens]').forEach((b) => b.setAttribute('aria-pressed', !!lens[b.dataset.lens]));
    document.querySelectorAll('[data-seg]').forEach((x) => x.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.v) === store.get(x.dataset.seg, 1))));
  };
  document.querySelectorAll('[data-lens]').forEach((b) => (b.onclick = () => { lens[b.dataset.lens] = !lens[b.dataset.lens]; store.set('lens', lens); pressed(); draw(); renderSay(); }));
  document.querySelectorAll('[data-seg]').forEach((x) => (x.onclick = (e) => { const b = e.target.closest('button'); if (b) { store.set(x.dataset.seg, Number(b.dataset.v)); pressed(); } }));
  pressed();
  window.addEventListener('skin', () => { if (g) { draw(); fitSay(); } });
  window.addEventListener('resize', () => g && fitSay());

  async function boot(first) {
    // #chang=N: mở chặng thứ N của lộ trình ở bài đầu tiên chưa học (trang chủ dẫn vào bằng cách này).
    const st = PATH[(location.hash.match(/^#chang=(\d+)$/) || [])[1] - 1];
    const stage = async (s, id) => { const items = await byIds(s.ids), at = items.findIndex((p) => (id ? p.id === id : !did(p.id))); play(items, Math.max(0, at), s.name); };
    if (st) { try { return await stage(st); } catch { /* mở bài đang học dở */ } }
    let id = (location.hash.match(/^#bai=([a-z0-9]+-[a-z0-9]+)$/) || [])[1] || (first ? me.at : '');
    id = ALIAS[id] || id;
    if (!id && !first) return;
    if (g && g.p.id === id) return;
    // Người mới vào thẳng lộ trình; bài đang học dở trong chặng nào thì mở lại đúng chặng đó.
    const newcomer = !id && first && !me.who;
    const last = store.get('last', {}), home = !id ? PATH[lane()[0]] : last.id === id ? PATH[last.stage] : /^a-/.test(id) && PATH.find((x) => x.ids.includes(id));
    if (home) { try { await stage(home, id); if (newcomer) askWho((w) => (w === 'skip' ? choose() : stage(PATH[unfinished()] || PATH[0]))); return; } catch { /* mở theo mã bài như bên dưới */ } }
    const at = course.findIndex((p) => p.id === id);
    if (at >= 0) return start(course[at], { title: 'Bài giảng', items: course, at });
    let found = [], title = 'Bài tập', key = '';
    try {
      if (/^[1-5]-/.test(id)) { found = await level(Number(id[0])); title = levelName(id[0]); key = id[0]; if (!found.some((p) => p.id === id)) found = (await older()).filter((p) => p.id === id); }
      else if (/^c-/.test(id)) for (const b of Object.keys(LIBRARY.books)) { const c = classics(b); if (c.some((p) => p.id === id)) { found = c; title = LIBRARY.books[b]; } }
      else if (shelf.some((x) => id.startsWith(x.key + '-'))) { const b = shelf.find((x) => id.startsWith(x.key + '-')); found = await shelfItems({ ...b, first: 0, player: '', sys: '' }); title = b.key === 'ma' ? 'Danh cục' : b.name; key = b.mine ? '' : b.key; }
      else if (/^s\d/.test(id)) { const b = privateBooks.find((x) => id.startsWith(`s${x.order}-`)); if (b) { found = await privateBook(b); title = b.name; } }
    } catch { /* mở bài đầu tiên */ }
    const x = picked(key, found), k = x.items.findIndex((p) => p.id === id);
    if (k >= 0) playIn(x, k, title); else if (!g) start(course[0], { title: 'Bài giảng', items: course, at: 0 });
  }
  window.addEventListener('hashchange', () => boot(false));
  fetch('api/status').then((r) => r.json()).then((s) => { hasVoice = s.voice; if (g) render(); }).catch(() => {});
  const local = isLocal ? fetch('data/rieng/muc-luc.json').then((r) => (r.ok ? r.json() : [])).then((b) => { privateBooks = b; }).then(() => fetch('data/rieng/ke-sach.json')).then((r) => (r.ok ? r.json() : [])).then((b) => { const names = new Set(SHELF.map((x) => x.name)); shelf = [...SHELF, ...b.map((x) => { let name = x.name; for (let i = 1; names.has(name); i++) name = `${x.name} (kho riêng${i > 1 ? ' ' + i : ''})`; names.add(name); return { ...x, name, mine: true }; })]; privateBooks.forEach((x) => { if (names.has(x.name)) x.name += ' (chưa có lời giải)'; }); }).catch(() => {}) : Promise.resolve();
  local.then(() => boot(true)).then(resume);
})();
