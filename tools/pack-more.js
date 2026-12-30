/* node tools/pack-more.js <thư mục tạm> <ev*.txt…>   Chạy sau pack-books.js.
 * Từ col.jsonl (tools/collect.js) và các ván đã chấm: thêm cổ phổ, ván danh thủ theo khai cuộc, bản đồ khai cuộc,
 * bài trung cuộc và tàn cuộc rút từ ván thật vào data/sach; phần còn lại vào data/rieng. Ghi lại js/shelf.js, chỉ mục tìm kiếm và DANH-MUC.md. */
const fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), T = require('../js/themes.js'), B = require('./books.js'), A = require('./annotate.js'), { ev, exp, sign, annotate } = A;
const [, , S, ...evs] = process.argv, dir = path.join(__dirname, '..'), web = dir + '/data/sach/', priv = dir + '/data/rieng/';
B.load(S + '/src/phienam.txt'); A.load(evs);
const read = (f) => fs.readFileSync(S + '/' + f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const START = R.START.split(' ')[0], clean = (s) => String(s || '').replace(/[|\n]/g, ' ').replace(/\s+/g, ' ').trim(), cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const line = (x) => [clean(x.n), clean(x.sub), x.fen, x.res || '', x.tree].join('|');
const mainOf = (t) => { t = t.replace(/\?\??[a-i]\d[a-i]\d|#\d+/g, ''); while (/\(/.test(t)) t = t.replace(/\([^()]*\)/g, ' '); return t.match(/[a-i]\d[a-i]\d/g) || []; };
const full = (fen) => fen.startsWith(START) && fen.split(' ')[1] === 'w', put = (fen) => (full(fen) ? '' : fen.split(' ').slice(0, 2).join(' '));
const t0 = Date.now(), tick = (s) => console.error(`${s}: ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
const SHELF = new Function(fs.readFileSync(dir + '/js/shelf.js', 'utf8') + ';return SHELF')().filter((s) => !s.more);
const known = new Set(SHELF.map((s) => s.key)), shelf = [], write = (key, rows) => fs.writeFileSync(web + key + '.txt', rows.map(line).join('\n'));
const col = read('col.jsonl');
const numbered = (rows) => { const c = {}, k = {}; rows.forEach((x) => { c[x.n] = (c[x.n] || 0) + 1; }); rows.forEach((x) => { const o = x.n; if (c[o] > 1) { k[o] = (k[o] || 0) + 1; x.n = `${o} (${k[o]})`; } }); return rows; };

/* ---- 1. Cổ phổ bổ sung ---- */
const cells = (f) => f.split(' ')[0].split('/').map((r) => r.replace(/\d/g, (d) => '.'.repeat(d))).join(''), mirror = (b) => b.match(/.{9}/g).map((r) => [...r].reverse().join('')).join('');
const apart = (a, b) => { let n = 0; for (let i = 0; i < 90 && n < 4; i++) if (a[i] !== b[i]) n++; return n; };
const pool = [];
for (const k of ['td', 'lk', 'dg', 'qc']) for (const l of fs.readFileSync(web + k + '.txt', 'utf8').split('\n')) { const f = l.split('|')[2]; if (f) pool.push(cells(f)); }
const cut = (s) => s.normalize('NFKC').replace(/\.xqf$/i, '').replace(/^竹香斋[初二三]集[-－—]?/, '').replace(/^\d+[-.]/, '').replace(/^竹香斋[初二三]集[-－—]?/, '').replace(/^适情雅趣\d+/, '').replace(/^第?[-\d一二三四五六七八九十]+局?[-:.]?(?=\p{Script=Han})/u, '').replace(/[-(]*改图\d*\)*|[-(]改编\)?|副图\d*/g, '').replace(/^-+|-+$/g, '').trim();
function ancient(g) {
  const key = g.topic[1], t = cut(g.f), han = t.replace(/[^\p{Script=Han}]/gu, '');
  if (key === 'zd') return [B.technical(t).replace(/ và /g, ' hoà ').replace(/thắng và/, 'thắng hoà'), g.name];
  if (/泥马渡康王/.test(g.f)) return ['Nê mã độ Khang vương', '泥马渡康王'];
  if (g.d === 'Quat-Trung-Bi-Tan-Cuc-Pho' || /秘残$/.test(g.d)) return [B.technical(t).replace(/ và /g, ' hoà '), 'Quất trung bí, bản tăng bổ'];
  const about = (g.date || g.event || '').match(/[)）](.+?)杀法/), n = B.poetic(han.replace(/[甲乙丙]局$/, '') || g.f);
  return [n, [han, about ? 'đòn ' + B.poetic(about[1]).toLowerCase() : ''].filter(Boolean).join(', ')];
}
const old = {}; let near = 0;
col.filter((g) => g.topic[0] === 'book').forEach((g) => {
  const b = cells(g.fen), m = mirror(b);
  if (pool.some((x) => apart(b, x) <= 2 || apart(m, x) <= 2)) { near++; return; } pool.push(b);
  const e = ev.get(g.fen); let res = g.result || (e ? (e[0] > 400 ? 'w' : e[0] < -400 ? 'b' : 'd') : '');
  // Kết quả ghi trong nguồn mà trái hẳn với Pikafish (đã thấy chiếu bí) thì theo Pikafish.
  if (e && Math.abs(e[0]) > 29000) res = e[0] > 0 ? 'w' : 'b';
  const [n, sub] = ancient(g), key = /^[tl q]2$/.test(g.topic[1]) || /^[tlq]2$/.test(g.topic[1]) ? 'kp' : g.topic[1];
  (old[key] ||= []).push({ n, sub, fen: put(g.fen), res, tree: annotate(g.fen + ' - - 0 1', g.tree), branches: g.branches, f: g.f });
});
old.to = col.filter((g) => g.d === 'Thao-Luoc-Nguyen-Co-Toan-Cuc-Pho' && g.topic[0] === 'open').map((g) => ({ n: B.technical(cut(g.f).replace(/-?\(.*$/, '').replace(/^让先/, '')), sub: /让先/.test(g.f) ? 'nhường đi trước' : '', fen: put(g.fen), res: g.result, tree: annotate(g.fen + ' - - 0 1', g.tree), branches: g.branches, f: g.f }));
for (const [key, name, group, about] of B.MORE) {
  if (known.has(key)) throw new Error('trùng mã ' + key);
  const rows = numbered(old[key].sort((a, b) => a.f.localeCompare(b.f, 'zh', { numeric: true }))); write(key, rows);
  shelf.push({ key, name, group, about, count: rows.length, branches: rows.reduce((n, x) => n + x.branches, 0), more: 1 });
}

tick('cổ phổ');
/* ---- 2. Ván danh thủ đã chấm ---- */
const PIN = eval('({' + fs.readFileSync(__dirname + '/collect.js', 'utf8').match(/const PIN = \{([^]*?)\};/)[1] + '})'), STAR = new Set(Object.values(PIN));
const W = { K: 0, A: 2, B: 2, N: 4, R: 9, C: 4.5, P: 1 }, mat = (b, s) => b.reduce((n, x) => n + (x ? sign(R.sideOf(x)) * W[x.toUpperCase()] : 0), 0) * sign(s);
const games = [];
const year = (g) => (`${g.date || ''} ${g.event || ''} ${g.f || ''} ${g.path || ''}`.match(/(19[3-9]|20[0-2])\d/) || [''])[0];
const played = new Set(); let twins = 0; // cùng một ván ghi ở hai nguồn, lệch vài nước đầu: nhận ra nhờ thế cuối giống nhau
const consider = (g, red, black, id) => {
  if (!full(g.fen) && !g.fen.startsWith(START)) return; if (!g.fen.includes(' w')) return;
  const u = mainOf(g.tree), P = [R.parseFen(R.START)]; u.forEach((x) => P.push(R.apply(P[P.length - 1], R.fromUci(x))));
  const E = P.map((p) => ev.get(R.boardKey(p))); if (E.some((e) => !e)) return;
  const last = cells(R.toFen(P[P.length - 1])), a = mirror(last), k = [red, black].sort().join() + (last < a ? last : a); if (played.has(k)) { twins++; return; } played.add(k);
  games.push({ g, red, black, u, P, E, year: year(g), id, sys: T.opening(u), web: id });
};
const selection = fs.readFileSync(web + 'ma.txt', 'utf8').split('\n').map((l) => mainOf(l.split('|')[4])), chosen = new Set(selection.map((m) => m.join(''))), selected = selection.map(T.opening);
read('items.jsonl').filter((g) => g.book === 'ma').sort((a, b) => chosen.has(mainOf(b.tree).join('')) - chosen.has(mainOf(a.tree).join(''))).forEach((g) => consider(g, B.person(g.red), B.person(g.black), chosen.has(mainOf(g.tree).join(''))));
col.forEach((g) => { if (g.topic[0] !== 'open') return; const [r, b] = g.vn || (g.red && g.black ? [B.person(g.red), B.person(g.black)] : []); if (STAR.has(r) && STAR.has(b) && r !== b) { g.star = [r, b]; consider(g, r, b, false); } });
console.log('ván danh thủ đã chấm:', games.length, 'bỏ ván ghi hai lần:', twins);
function quality(x) {
  const last = x.E[x.E.length - 1][0], win = Math.abs(last) < 250 ? '' : last > 0 ? 'w' : 'b', said = x.g.result === '1-0' || x.g.result === 'w' ? 'w' : x.g.result === '0-1' || x.g.result === 'b' ? 'b' : x.g.result ? 'd' : '';
  x.win = win; if (!win || (said && said !== win) || x.u.length < 36 || x.u.length > 130) return -9;
  let loss = 0, n = 0, worst = 0, sac = 0, down = 0;
  x.u.forEach((_, i) => {
    if (x.P[i].turn === win) { const l = Math.max(0, exp(sign(win) * x.E[i][0]) - exp(sign(win) * x.E[i + 1][0])); loss += l; n++; worst = Math.max(worst, l); }
    if (mat(x.P[i + 1].board, win) <= -3.5 && sign(win) * x.E[i + 1][0] > 150) { if (++down === 4) sac++; } else if (mat(x.P[i + 1].board, win) > -3.5) down = 0;
  });
  return 3 * sac - 40 * (loss / n) - 6 * worst + (Math.abs(last) > 29000 ? 1 : 0);
}
games.forEach((x) => { x.q = quality(x); });
const SYS = [['h1', 'Thuận pháo', 'Hai bên cùng vào pháo đầu cùng chiều. Đánh nhanh, xe dọc đối xe ngang là chủ đề chính.'], ['h2', 'Liệt pháo', 'Hai bên vào pháo đầu ngược chiều, đối công quyết liệt ngay từ đầu.'],
  ['h3', 'Trung pháo xe qua sông đối bình phong mã', 'Đỏ đưa xe qua sông đè mã. Thế khai cuộc được nghiên cứu nhiều nhất.'], ['h4', 'Ngũ thất pháo đối bình phong mã', 'Đỏ thêm pháo cột 7 ép mã, giữ thế công lâu dài.'], ['h5', 'Ngũ lục pháo đối bình phong mã', 'Đỏ đặt pháo cột 6, ra quân đều hai cánh.'], ['h6', 'Trung pháo đối bình phong mã, các lối khác', 'Pháo tuần hà, ngũ cửu, ngũ bát pháo và các lối còn lại.'],
  ['h7', 'Trung pháo đối phản cung mã', 'Đen đặt pháo giữa hai mã, phản công linh hoạt.'], ['h8', 'Trung pháo đối đơn đề mã', 'Đen để một mã biên, lối đỡ cổ nhưng vẫn gặp.'], ['h9', 'Trung pháo đối các lối đỡ khác', 'Uyên ương pháo, tam bộ hổ, quy bối pháo và các lối hiếm.'],
  ['h10', 'Tiên nhân chỉ lộ đối tốt để pháo', 'Đỏ tiến tốt dò ý, Đen đáp pháo sau tốt.'], ['h11', 'Tiên nhân chỉ lộ, các lối khác', 'Đỏ tiến tốt, Đen đáp bằng tượng, mã hoặc pháo đầu.'], ['h12', 'Đối binh cục', 'Hai bên cùng tiến tốt 7, ván cờ xoay quanh mã và nhịp ra quân.'],
  ['h13', 'Phi tượng cục', 'Đỏ lên tượng trước, vững chắc rồi mới tính công.'], ['h14', 'Khởi mã cục', 'Đỏ nhảy mã trước, dễ chuyển sang nhiều thế khác.'], ['h15', 'Quá cung pháo', 'Pháo qua cung sang cánh kia, dồn quân một bên.'], ['h16', 'Sĩ giác pháo', 'Pháo về góc sĩ, thế trận kín và lâu dài.']];
const canon = (u) => { const f = u[0]; if (!'abcd'.includes(f[0])) return u; const F = (c) => String.fromCharCode(202 - c.charCodeAt(0)); return u.map((x) => F(x[0]) + x[1] + F(x[2]) + x[3]); };
const maps = [];
let picked = 0;
for (const [key, sys, about] of SYS) {
  const all = games.filter((x) => x.sys === sys), pick = all.filter((x) => !x.web && x.q > -4).sort((a, b) => b.q - a.q).slice(0, 350);
  pick.forEach((x) => { x.web = true; }); picked += pick.length;
  const rows = numbered(pick.map((x) => ({ n: `${x.red} – ${x.black}`, sub: x.year, fen: '', res: x.win, tree: annotate(R.START, x.u.join(' ')) })));
  // Bản đồ: gộp mọi ván cùng hệ, lật gương về một chiều, giữ nước có đủ số ván đi.
  const root = { n: 0, kids: {} }, src = all.concat(); src.forEach((x) => { let c = root; c.n++; canon(x.u).slice(0, 26).forEach((u) => { c = c.kids[u] ||= { u, n: 0, kids: {} }; c.n++; }); });
  const min = Math.max(3, Math.round(src.length * 0.012)); let branches = 0;
  const out = (n) => { const k = Object.values(n.kids).filter((x) => x.n >= min).sort((a, b) => b.n - a.n).slice(0, 5); if (!k.length) return ''; branches += k.length - 1; const [a, ...r] = k; return ` ${a.u}#${a.n}${r.map((x) => ` (${x.u}#${x.n}${out(x)})`).join('')}${out(a)}`; };
  const tree = out(root).trim();
  if (src.length >= 20 && tree) maps.push({ n: sys, sub: `gộp ${src.length} ván của danh thủ, ${branches} ngã rẽ`, fen: '', res: '', tree: annotate(R.START, tree), branches });
  write(key, rows);
  const extra = selected.filter((x) => x === sys).length;
  shelf.push({ key, name: sys, group: 'Khai cuộc theo hệ', about, count: rows.length + extra, sys, more: 1 });
}
write('bd', maps); shelf.push({ key: 'bd', name: 'Bản đồ khai cuộc', group: 'Khai cuộc theo hệ', about: 'Mỗi hệ một bản đồ: danh thủ hay đi nước nào, bao nhiêu ván, ngã rẽ ở đâu.', count: maps.length, branches: maps.reduce((n, m) => n + m.branches, 0), more: 1 });

tick('ván danh thủ');
/* ---- 3. Trung cuộc: đối phương vừa đi sai, tìm cách tận dụng ---- */
const NAME = { R: 'xe', N: 'mã', C: 'pháo', P: 'tốt', A: 'sĩ', B: 'tượng' }, NUM = ['', '', 'hai ', 'ba ', 'bốn ', 'năm '];
function force(board, side) {
  const n = {}; board.forEach((p) => { if (p && R.sideOf(p) === side) n[p.toUpperCase()] = (n[p.toUpperCase()] || 0) + 1; });
  const o = 'RNCP'.split('').filter((k) => n[k]).map((k) => NUM[n[k]] + NAME[k]), a = n.A || 0, b = n.B || 0;
  if (a === 2 && b === 2) o.push('sĩ tượng toàn'); else { if (a) o.push(NUM[a] + 'sĩ'); if (b) o.push(NUM[b] + 'tượng'); }
  return { text: o.join(' ') || 'tướng trơ', key: 'RNC'.split('').map((x) => x.repeat(n[x] || 0)).join('') };
}
// Một đoạn ván, xoay để người học cầm Đỏ.
const part = (x, i, k) => { const p = x.P[i], fen = R.toFen({ ...p, half: 0, full: 1 }), t = annotate(fen, x.u.slice(i, k).join(' ')); return p.turn === 'w' ? [fen, t] : [A.swapFen(fen), A.swapTree(t)]; };
const who = (x, s) => (s === 'w' ? [x.red, x.black] : [x.black, x.red]), tail = (x, i) => [x.year, `từ nước ${Math.floor(i / 2) + 1}`].filter(Boolean).join(', ');
const KIND = { m: ['m1', 'Dồn vào thế chiếu bí', 'Đối phương vừa đi sai. Bạn cầm Đỏ, tìm chuỗi nước dẫn tới chiếu bí bắt buộc.'], s: ['m2', 'Thí quân đổi lấy ưu thế', 'Bỏ quân trước, lấy lại nhiều hơn sau. Bạn cầm Đỏ, tìm nước bất ngờ.'], r: ['m3', 'Bắt xe', 'Đối phương vừa để hở. Bạn cầm Đỏ, tìm cách bắt được xe.'], n: ['m4', 'Bắt mã, bắt pháo', 'Đối phương vừa để hở. Bạn cầm Đỏ, tìm cách bắt được quân.'] };
const tac = { m: [], s: [], r: [], n: [] }, ends = {}, spots = new Set();
for (const x of games) {
  const n = x.u.length;
  for (let i = 12; i < n - 2; i++) {
    const S0 = x.P[i].turn, v = (j) => sign(S0) * x.E[j][0];
    if (v(i) < 230 || v(i - 1) > 220 || exp(v(i)) - exp(v(i - 1)) < 0.17) continue;
    const m0 = mat(x.P[i].board, S0); let k = 0, low = 0, ok = true, kind = '';
    for (let j = i; j < Math.min(n, i + 21); j++) {
      if (x.P[j].turn === S0) { const loss = exp(v(j)) - exp(v(j + 1)); if (x.u[j] !== x.E[j][1] && loss > 0.07) { ok = false; break; } }
      const d = mat(x.P[j + 1].board, S0) - m0; if (x.P[j].turn !== S0) low = Math.min(low, d);
      if (x.P[j].turn !== S0 || j < i + 2) continue;
      const after = x.P[j + 2] ? mat(x.P[j + 2].board, S0) - m0 : d;
      if (v(j + 1) > 29000 && 30000 - v(j + 1) <= 9) { k = j + 1; kind = low <= -3.5 ? 's' : 'm'; break; }
      if (d >= 3.5 && after >= 3.4) { k = j + 1; kind = low <= -3 ? 's' : d >= 6.5 ? 'r' : 'n'; break; }
    }
    if (!ok || !kind || mat(x.P[i + 1].board, S0) - m0 >= 3) continue;
    const key = cells(R.toFen(x.P[i])); if (spots.has(key)) continue; spots.add(key);
    const [fen, tree] = part(x, i, k), [a, b] = who(x, S0);
    tac[kind].push({ n: `${a} gặp ${b}`, sub: tail(x, i), fen: put(fen), res: 't', tree, len: k - i, gain: exp(v(i)) - exp(v(i - 1)), x });
    i = k;
  }
  // Tàn cuộc: từ lúc còn ít quân tới hết ván, bên thắng đi chuẩn.
  if (!x.win) continue;
  const i = x.P.findIndex((p) => p.turn === x.win && p.board.filter(Boolean).length <= 16 && force(p.board, x.win).key.length <= 2);
  if (i < 0 || n - i < 9 || n - i > 80) continue;
  const v = (j) => sign(x.win) * x.E[j][0]; if (v(i) < 40 || v(n) < 400) continue;
  let bad = 0; for (let j = i; j < n; j++) if (x.P[j].turn === x.win) bad = Math.max(bad, exp(v(j)) - exp(v(j + 1)));
  if (bad > 0.16) continue;
  const f = force(x.P[i].board, x.win), key = !f.key ? 'P' : f.key, [fen, tree] = part(x, i, n), [a, b] = who(x, x.win);
  (ends[key] ||= []).push({ n: cap(`${f.text} đối ${force(x.P[i].board, R.other(x.win)).text}`), sub: `${a} gặp ${b}, ${tail(x, i)}`, fen: put(fen), res: 'w', tree, bad, len: n - i });
}
for (const k of ['m', 's', 'r', 'n']) {
  const [key, name, ask] = KIND[k], seenBy = {}, rows = numbered(tac[k].sort((a, b) => b.gain - a.gain || a.len - b.len).filter((y) => (seenBy[y.n] = (seenBy[y.n] || 0) + 1) <= 4).slice(0, 400).sort((a, b) => a.len - b.len)); write(key, rows);
  shelf.push({ key, name, group: 'Trung cuộc: chớp thời cơ', about: ask, ask, count: rows.length, more: 1 });
}
const ENDS = [['e1', 'Tàn cuộc xe', ['R']], ['e2', 'Tàn cuộc mã, pháo, tốt', ['N', 'C', 'P']], ['e5', 'Tàn cuộc xe mã', ['RN']], ['e6', 'Tàn cuộc xe pháo', ['RC']], ['e7', 'Tàn cuộc mã pháo', ['NC']], ['e8', 'Tàn cuộc hai mã, hai pháo, hai xe', ['NN', 'CC', 'RR']]];
for (const [key, name, ks] of ENDS) {
  const rows = numbered(ks.flatMap((k) => ends[k] || []).sort((a, b) => a.bad - b.bad || a.len - b.len).slice(0, 120).sort((a, b) => a.len - b.len)); if (!rows.length) continue; write(key, rows);
  shelf.push({ key, name, group: 'Tàn cuộc trong ván thật', about: `Danh thủ ép ưu thế thành thắng thế nào khi quân mạnh chỉ còn ${name.replace('Tàn cuộc ', '').replace('hai mã, hai pháo, hai xe', 'một đôi cùng loại').replace('mã, pháo, tốt', 'một mã, một pháo hoặc toàn tốt')}.`, count: rows.length, more: 1 });
}

const ORDER = ['Khai cuộc theo hệ', 'Khai cuộc cổ phổ', 'Trung cuộc: chớp thời cơ', 'Tàn cuộc trong ván thật', 'Tàn cuộc cổ phổ', 'Cờ thế cổ phổ', 'Danh cục', 'Ván đấu xưa'];
const every = [...SHELF, ...shelf].sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || (b.key === 'bd') - (a.key === 'bd'));
fs.writeFileSync(dir + '/js/shelf.js', '/* Sinh bởi tools/pack-books.js và tools/pack-more.js */\nconst SHELF = ' + JSON.stringify(every, null, 1) + ';\n');

tick('trung cuộc, tàn cuộc');
/* ---- 4. Phần còn lại: chỉ để trên máy, xếp theo chủ đề ---- */
const LATIN = new Map(JSON.parse(fs.readFileSync(S + '/vct-list.json')).map((x) => [x.d, x.title]));
const source = (d) => B.SOURCE[d] || (/\p{Script=Han}/u.test(d) ? B.technical(d.replace(/^中炮-\d+-/, '中炮')) : LATIN.get(d) || d);
const sect = (s) => { const p = s.normalize('NFKC').replace(/\.xqf$/i, '').replace(/[《》「」“”"'\[\]]/g, ' ').replace(/\([\d一二三四五六七八九十甲乙丙丁]+\)/g, '').split(/[-—_:]/).map((x) => x.replace(/^\s*(第?\s*[\d一二三四五六七八九十]+\s*[局题章节]?)\s*/, '').trim()).filter((x) => /\p{Script=Han}{3,}/u.test(x)); return p[p.length - 1] || ''; };
function local(g) {
  const t = g.title || g.f || '', src = source(g.d), num = (t.match(/第\s*-?(\d+)/) || t.match(/^(\d+)/) || t.match(/(\d+)\D*$/) || [])[1], ref = src + (num ? ` ${Number(num)}` : ''), m = t.normalize('NFKC').match(/([^-\d(]{2,8})-\(?(?:红)?(?:先)?(胜|和|负)\)?-?(?:[^-]{2,6}-)?([^-\d(]{2,8})/);
  let red = g.vn ? g.vn[0] : g.red && !/\?|\(|测试/.test(g.red) ? B.person(g.red) : '', black = g.vn ? g.vn[1] : g.black && !/\?|\(|测试/.test(g.black) ? B.person(g.black) : '';
  if (!red && m && g.topic[0] === 'open') { const q = t.normalize('NFKC').match(/-([^-]{2,4})-\(?(?:红)?(?:先)?(胜|和|负)\)?-[^-]{2,6}-([^-]{2,4})/); if (q) { red = B.person(q[1]); black = B.person(q[3]); if (!g.result) g.result = { 胜: 'w', 负: 'b', 和: 'd' }[q[2]]; } }
  if (g.d === '路边摊前' && num) return [`Thế vỉa hè số ${Number(num)}`, ''];
  const s = sect(t), people = red && black ? `${red} – ${black}` : '';
  if (g.topic[0] === 'end') return [cap(g.name), [s ? B.poetic(s) : '', ref].filter(Boolean).join(', ')];
  if (g.topic[0] === 'open') { const o = /炮|马|相|象|指路|兵|卒|士|车/.test(s) ? B.technical(s) : ''; return people ? [people, [o, year(g), src].filter((x) => x && x !== 'uci').join(', ')] : [o || (s ? B.poetic(s) : ref), ref]; }
  if (people) return [people, [year(g), ref].filter(Boolean).join(', ')];
  return s ? [B.poetic(s), ref] : [ref, ''];
}
const ptop = { book: 'Cờ thế và cổ phổ', open: 'Khai cuộc', mid: 'Trung cuộc', end: 'Tàn cuộc', mate: 'Đòn chiếu bí', set: 'Cờ thế và cổ phổ' }, sets = {}, webGames = new Set(games.filter((x) => x.web).map((x) => x.g));
for (const g of col) { if (g.from === 'xqp' || g.topic[0] === 'book' || webGames.has(g) || g.d === 'Thao-Luoc-Nguyen-Co-Toan-Cuc-Pho') continue; (sets[g.topic.join(':')] ||= []).push(g); }
if (!process.env.NHANH) for (const f of fs.readdirSync(priv)) if (/^k1\d\d\.txt$/.test(f)) fs.unlinkSync(priv + f);
const mine = JSON.parse(fs.readFileSync(priv + 'ke-sach.json')).filter((x) => process.env.NHANH || !/^k1\d\d$/.test(x.key)); let k = 101; // NHANH=1: giữ nguyên kho riêng đã có
const rank = { open: 0, mid: 1, end: 2, mate: 3, set: 4 };
if (!process.env.NHANH) for (const [t, list] of Object.entries(sets).sort((a, b) => rank[a[0].split(':')[0]] - rank[b[0].split(':')[0]] || b[1].length - a[1].length)) {
  const [top, name] = [t.slice(0, t.indexOf(':')), t.slice(t.indexOf(':') + 1)], key = 'k' + k++;
  const rows = numbered(list.map((g) => { const [n, sub] = local(g), e = ev.get(g.fen); return { n, sub, fen: put(g.fen), res: e && Math.abs(e[0]) > 29000 && top !== 'open' ? (e[0] > 0 ? 'w' : 'b') : g.result, tree: annotate(g.fen + ' - - 0 1', g.tree), len: g.line.length }; }).sort((a, b) => (top === 'open' ? 0 : a.len - b.len)));
  fs.writeFileSync(priv + key + '.txt', rows.map(line).join('\n'));
  mine.push({ key, name: top === 'end' ? `Tàn cuộc: ${name.toLowerCase()}` : name, group: ptop[top], count: rows.length, scored: top !== 'open' });
}
fs.writeFileSync(priv + 'ke-sach.json', JSON.stringify(mine));

tick('kho riêng');
/* ---- 5. Chỉ mục tìm kiếm và danh mục ---- */
const index = (list, from) => { const done = new Set(), o = []; for (const s of list) { if (done.has(s.key)) continue; done.add(s.key); fs.readFileSync(from + s.key + '.txt', 'utf8').split('\n').forEach((l, i) => { const [n, sub] = l.split('|'); o.push(`${s.key}|${i}|${n}|${sub}`); }); } return o; };
fs.writeFileSync(dir + '/data/tim.txt', index(every, web).join('\n')); fs.writeFileSync(priv + 'tim.txt', index(mine, priv).join('\n'));
const total = [...new Set(every.map((s) => s.key))].reduce((n, key) => n + fs.readFileSync(web + key + '.txt', 'utf8').split('\n').length, 0);
// Danh mục dạng văn bản: bản chung đi cùng mã nguồn, bản riêng chỉ nằm trên máy.
const n = (x) => x.toLocaleString('vi-VN'), list = (title, sets, note) => { const g = [...new Set(sets.map((s) => s.group))]; return `# ${title}\n\n${note}\n` + g.map((k) => `\n## ${k}\n\n| Bộ bài | Số bài | Giới thiệu |\n| --- | ---: | --- |\n` + sets.filter((s) => s.group === k).map((s) => `| ${s.name} | ${n(s.count)}${s.branches ? ` (${n(s.branches)} biến)` : ''} | ${s.about || ''} |`).join('\n') + '\n').join(''); };
const { CATALOG, LESSONS } = new Function(['catalog', 'lessons'].map((f) => fs.readFileSync(`${dir}/js/${f}.js`, 'utf8').replace(/if \(typeof module[^]*$/, '')).join('\n') + ';return { CATALOG, LESSONS }')(), LIB = require('../js/library.js'), STARTER = require('../js/starter.js');
const course = [{ group: 'Nhập môn và bài giảng', name: 'Nhập môn từng quân', count: STARTER.length, about: 'Cách đi từng quân, đọc ký hiệu, giá trị quân, chiếu và chiếu bí.' }, { group: 'Nhập môn và bài giảng', name: 'Bài giảng các đòn chiếu bí', count: Object.keys(T.THEMES).filter((k) => CATALOG.themes[k].demo).length, about: 'Mỗi đòn một thế mẫu, có bí quyết nhận ra.' }, { group: 'Nhập môn và bài giảng', name: 'Sáu khai cuộc cơ bản', count: LESSONS.openings.length, about: 'Thứ tự ra quân và ý nghĩa từng nước.' }, { group: 'Nhập môn và bài giảng', name: 'Tàn cuộc phải thuộc', count: LIB.basics.length, about: 'Thế thắng, thế hoà căn bản, tự đánh với máy.' },
  ...[1, 2, 3, 4, 5].map((k) => ({ group: 'Bài tập chiếu bí', name: 'Bài tập ' + T.LEVELS[k].toLowerCase(), count: CATALOG.counts[k], about: ['', 'Chiếu bí trong 1 nước', 'Chiếu bí trong 2 nước', 'Chiếu bí trong 3 đến 4 nước', 'Chiếu bí trong 5 đến 6 nước', 'Chiếu bí trong 7 đến 8 nước'][k] }))];
const shelfTotal = [...new Set(every.map((s) => s.key))].reduce((t, key) => t + fs.readFileSync(web + key + '.txt', 'utf8').split('\n').length, 0), mnt = LIB.classics.filter((c) => c.book === 'mnt').length;
fs.writeFileSync(dir + '/DANH-MUC.md', list('Danh mục bài học', [...course, ...every], `Sinh bởi \`tools/pack-more.js\`. Tổng cộng ${n(shelfTotal + mnt + course.reduce((t, s) => t + s.count, 0))} bài khác nhau. Bộ lọc theo danh thủ và "Ván hay tuyển chọn" lấy từ cùng một kho ván nên không cộng hai lần; mục theo hệ khai cuộc gồm cả ván trong kho đó.\n\nNguồn biên bản nước đi: [weiyinfu/xqp](https://github.com/weiyinfu/xqp), [community-xiangqi-games-database](https://github.com/chasoft/community-xiangqi-games-database), [wukong-xiangqi](https://github.com/maksimKorzh/wukong-xiangqi), [canju12](https://github.com/liudada1980/canju12). Bài trung cuộc, tàn cuộc trong ván thật và bản đồ khai cuộc do dự án tự rút ra rồi chấm bằng Pikafish.`));
fs.writeFileSync(priv + 'DANH-MUC.md', list('Danh mục kho riêng trên máy', mine, `${n(mine.reduce((t, s) => t + s.count, 0))} bài, gồm sách của tác giả hiện đại, chỉ dùng để tự học trên máy này và không đăng lên mạng.`));
console.log('bỏ gần trùng', near, '| ván chọn thêm', picked, '| tổng bài trong sách trên web', total, '| trên máy', mine.reduce((n, s) => n + s.count, 0));
console.log(every.map((s) => `${s.group} / ${s.name}: ${s.count}${s.branches ? ` (+${s.branches} biến)` : ''}`).join('\n'));
if (B.missing.size) console.log('thiếu âm:', [...B.missing].join(''));
