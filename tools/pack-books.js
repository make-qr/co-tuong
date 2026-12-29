/* node tools/pack-books.js <items.jsonl> <all.jsonl> <phienam.txt> <ev*.txt...>
 * Ghi data/sach/<mã>.txt (đăng web), js/shelf.js (mục lục) và data/rieng/k*.txt (chỉ trên máy).
 * Dòng: tên|phụ đề|thế đầu|kết quả|cây. Trong cây, mỗi nước là uci + chữ cái mức ưu thế (a..i, e là cân bằng) + "?nước nên đi" hoặc "??…". */
const fs = require('fs'), path = require('path');
const R = require('../js/rules.js'), B = require('./books.js'), LIB = require('../js/library.js');
const [, , itemsFile, allFile, dict, ...evs] = process.argv;
B.load(dict);
const read = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const ev = new Map();
for (const f of evs) for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const [k, v, m] = l.split('\t'); if (m) ev.set(k, [Number(v), m]); }
const items = read(itemsFile), START = R.START.split(' ')[0];
const exp = (cp) => 1 / (1 + 10 ** (-cp / 210)), sign = (s) => (s === 'w' ? 1 : -1);
const bucket = (cp) => { const a = Math.abs(cp), k = a < 60 ? 0 : a < 150 ? 1 : a < 400 ? 2 : a < 29000 ? 3 : 4; return 'abcdefghi'[4 + Math.sign(cp) * k]; };
const clean = (s) => String(s).replace(/[|\n]/g, ' ').trim();

function annotate(fen, tree) {
  const st = []; let p = R.parseFen(fen), prev = p, out = [];
  for (const t of tree.match(/[()]|[a-i]\d[a-i]\d/g)) {
    if (t === '(') { st.push([p, prev]); p = prev; out.push('('); continue; }
    if (t === ')') { [p, prev] = st.pop(); out.push(')'); continue; }
    prev = p; p = R.apply(p, R.fromUci(t));
    const a = ev.get(R.boardKey(prev)), z = ev.get(R.boardKey(p));
    let s = t;
    if (z) s += bucket(R.legalMoves(p).length ? z[0] : -sign(p.turn) * 30000);
    if (a && z && a[1] !== t && R.legalMoves(p).length) { const g = sign(prev.turn), loss = exp(g * a[0]) - exp(g * z[0]); if (loss >= 0.25) s += '??' + a[1]; else if (loss >= 0.12) s += '?' + a[1]; }
    out.push(s);
  }
  return out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
}

const base = (g) => g.path.split('/').pop().replace(/\.xqf$/i, '').normalize('NFKC');
const strip = (s) => s.normalize('NFKC').replace(/^(第[\d一二三四五六七八九十]+局|N\d+|适情雅趣\d+)[::\s]*/, '').replace(/J?\d{3}$/, '').replace(/\s+/g, '').replace(/([^象残])局$/, '$1');
const order = (g) => { const s = base(g), m = s.match(/第([\d一二三四五六七八九十]+)局/) || s.match(/^N(\d+)/) || s.match(/(\d{2,3})$/); return m ? B.cn(m[1]) : 999; };
const goalOf = (s) => (/红胜/.test(s) ? 'w' : /黑胜/.test(s) ? 'b' : /正?和$/.test(s) ? 'd' : '');
const known = new Map(LIB.classics.filter((c) => c.name).map((c) => [c.han, c.name]));
const SEVEN = { 自: 'Tự', 出: 'Xuất', 洞: 'Động', 来: 'Lai', 无: 'Vô', 敌: 'Địch', 手: 'Thủ' };

// Tiêu đề ván hiện đại chỉ dùng khi là tên khai cuộc, bỏ tên giải và tên đội.
const opening = (t) => { const s = strip(t).replace(/[(（].*/, ''); return /炮|马|相|指路|兵|士/.test(s) && !/先[胜负和]|年|队|杯|赛|战|[-－—:]/.test(s) ? B.technical(s) : ''; };
const ly = (s) => s.replace(/(^| )Lí /g, '$1Lý ');
function name(g) {
  const s = base(g);
  if (g.book === 'cd' || g.book === 'ma') return [`${B.person(g.red)} – ${B.person(g.black)}`, [opening(g.title || ''), (g.date.match(/\d{4}/) || g.path.match(/(19|20)\d\d/) || [''])[0]].filter(Boolean).join(', ')];
  if (g.book === 'td') { const h = strip(s); return [known.get(h) || B.poetic(h), h]; }
  if (g.book === 'lk') { const h = s.replace(/\s*(红胜|黑胜|正和|和)/, ''); return [B.poetic(h), h.replace(/\(\d\)/, '')]; }
  if (g.book === 'dg') return [B.poetic(s), s];
  if (g.book === 'lh') return [`Ván ${s.match(/\d+$/) ? Number(s.match(/\d+$/)[0]) : ''}`.trim(), g.red ? `${B.person(g.red)} – ${B.person(g.black)}` : ''];
  if (g.book === 'tx') { const m = s.match(/[“"](.)[”"]字\s*第(.)局/); return [`Chữ ${SEVEN[m[1]]}, ván ${B.cn(m[2])}`, B.technical(g.path.split('/')[2].replace(/^.*字\s*/, '').replace(/[（(].*$/, ''))]; }
  if (g.book === 'sd') { const m = s.match(/让(.+?)(单先|双先)第(.+?)局/); if (m) return [`Ngô Thiệu Long chấp ${B.person(m[1])}`, `${m[2] === '单先' ? 'chấp một nước' : 'chấp hai nước'}, ván ${B.cn(m[3])}`]; return [B.technical(strip(s).replace(/\(.*\)/, '')), 'Thạch Dương di cục']; }
  if (g.book === 'qc') { const h = strip(s).replace(/\(.*?\)|\d+$/g, ''), t = (g.title || '').replace(/[(（].*/, ''); return [B.technical(h).replace(/ và /g, ' hoà '), /^\p{Script=Han}{4}$/u.test(t) && t !== h ? B.poetic(t) : '']; }
  const folder = g.path.split('/').slice(-2)[0], sub = /[卷先马局]$/.test(folder) || g.book === 'mh' ? B.technical(folder) : '';
  return [B.technical(strip(s).replace(/^(让先|让左马|让双马|得先)[-]/, '')), sub];
}

const dir = path.join(__dirname, '..', 'data', 'sach'), priv = path.join(__dirname, '..', 'data', 'rieng');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const shelf = [], stat = [];
function row(g) {
  const [n, sub] = name(g).map(ly), full = g.fen.split(' ')[0] === START, e = ev.get(g.fen.split(' ').slice(0, 2).join(' '));
  const s = base(g) + (g.title || '');
  let res = goalOf(base(g)) || (g.result === '1-0' ? 'w' : g.result === '0-1' ? 'b' : g.result === '1/2' ? 'd' : '');
  if (g.book === 'qc') { const h = strip(base(g)); res = /胜/.test(h) ? 'w' : /和|当/.test(h) ? 'd' : res; }
  if (!full && !/^(qt|qc|mt|kb|mb|sb)$/.test(g.book) && e && !res) res = e[0] > 400 ? 'w' : 'd';
  return { n: clean(n), sub: clean(sub), fen: full && g.fen.includes(' w') ? '' : g.fen.split(' ').slice(0, 2).join(' '), res, tree: annotate(g.fen, g.tree), g, full };
}
const line = (x) => [x.n, x.sub, x.fen, x.res, x.tree].join('|');
for (const [key, nm, group, about, dirs] of B.WEB) {
  const list = items.filter((g) => g.book === key).sort((a, b) => dirs.indexOf(path.dirname(a.path)) - dirs.indexOf(path.dirname(b.path)) || order(a) - order(b) || (a.path < b.path ? -1 : 1)).map(row);
  const used = {}; // tên trùng thì đánh số
  list.forEach((x) => { used[x.n] = (used[x.n] || 0) + 1; }); const k = {};
  list.forEach((x) => { if (used[x.n] > 1) { k[x.n] = (k[x.n] || 0) + 1; const o = x.n; x.n += ` (${k[o]})`; } });
  fs.writeFileSync(path.join(dir, key + '.txt'), list.map(line).join('\n'));
  shelf.push({ key, name: nm, group, about, count: list.length, branches: list.reduce((n, x) => n + x.g.branches * (key === 'td' ? 0 : 1), 0) });
}

/* Ván hiện đại: chấm điểm để chọn ván hay. */
const W = { K: 0, A: 2, B: 2, N: 4, R: 9, C: 4.5, P: 1 };
function quality(g) {
  const u = g.tree.match(/[a-i]\d[a-i]\d/g), win = g.result === '1-0' ? 'w' : g.result === '0-1' ? 'b' : '';
  if (!win || u.length < 36 || u.length > 130) return -9;
  let p = R.parseFen(g.fen), loss = 0, n = 0, worst = 0, sac = 0, down = 0;
  const mat = (b) => b.reduce((s, x) => s + (x ? sign(R.sideOf(x)) * W[x.toUpperCase()] : 0), 0) * sign(win);
  for (const t of u) {
    const a = ev.get(R.boardKey(p)), q = R.apply(p, R.fromUci(t)), z = ev.get(R.boardKey(q));
    if (!a || !z) return -9;
    if (p.turn === win) { const l = Math.max(0, exp(sign(win) * a[0]) - exp(sign(win) * z[0])); loss += l; n++; worst = Math.max(worst, l); }
    // Bỏ quân mà vẫn đang thắng thế: dấu hiệu của đòn phối hợp thật.
    if (mat(q.board) <= -3.5 && sign(win) * z[0] > 150) { if (++down === 4) sac++; } else if (mat(q.board) > -3.5) down = 0;
    p = q;
  }
  const end = ev.get(R.boardKey(p));
  if (!end || sign(win) * end[0] < 250) return -9;
  return 3 * sac - 40 * (loss / n) - 6 * worst + (Math.abs(end[0]) > 29000 ? 1 : 0);
}
const masters = items.filter((g) => g.book === 'ma').map((g) => ({ g, q: quality(g) }));
const chosen = masters.filter((x) => x.q > -9).sort((a, b) => b.q - a.q);
const rank = new Map(chosen.map((x, i) => [x.g, i]));
// Bỏ ván quá nhiều sai sót; giữ các ván sạch cho phần theo danh thủ.
const keep = masters.filter((x) => rank.has(x.g) ? rank.get(x.g) < 900 : false).map((x) => row(x.g));
keep.sort((a, b) => rank.get(a.g) - rank.get(b.g));
fs.writeFileSync(path.join(dir, 'ma.txt'), keep.map(line).join('\n'));
const players = {};
keep.forEach((x) => x.n.split(' – ').forEach((p) => { players[p] = (players[p] || 0) + 1; }));
const top = Object.entries(players).filter(([, n]) => n >= 15).sort((a, b) => b[1] - a[1]).slice(0, 16);
shelf.push({ key: 'ma', name: 'Ván hay tuyển chọn', group: 'Danh cục', about: 'Những ván có đòn phối hợp đẹp và ít sai sót nhất, chọn bằng cách cho Pikafish chấm từng nước.', count: Math.min(150, keep.length), first: 150 });
for (const [p, n] of top) shelf.push({ key: 'ma', name: p, group: 'Danh cục', about: `Các ván thắng thua rõ ràng có ${p} tham gia.`, count: n, player: p });
const ORDER = ['Khai cuộc cổ phổ', 'Danh cục', 'Ván đấu xưa', 'Cờ thế cổ phổ', 'Tàn cuộc cổ phổ'];
shelf.sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
fs.writeFileSync(path.join(__dirname, '..', 'js', 'shelf.js'), '/* Sinh bởi tools/pack-books.js */\nconst SHELF = ' + JSON.stringify(shelf, null, 1) + ';\n');

/* Phần còn lại, gồm sách của tác giả hiện đại: chỉ để trên máy, không chấm điểm. */
fs.mkdirSync(priv, { recursive: true });
for (const f of fs.readdirSync(priv)) if (/^k\d+\.txt$/.test(f)) fs.unlinkSync(path.join(priv, f));
const taken = new Set(items.filter((g) => g.book !== 'ma').map((g) => g.path)), groups = {}, seen = new Set();
for (const g of read(allFile)) {
  if (taken.has(g.path) || B.MASTER.some((r) => r.test(g.path)) && g.fen.startsWith(START) && !/布局/.test(g.path) && keep.some((x) => x.g.path === g.path)) continue;
  const k = g.fen + g.tree; if (seen.has(k)) continue; seen.add(k);
  const p = g.path.split('/'), d = p.slice(0, Math.min(2, p.length - 1)).join('/');
  (groups[d] ||= []).push(g);
}
const TOP = { 全局: 'Toàn cục', 残局: 'Tàn cuộc', 布局: 'Khai cuộc', 大师专集: 'Danh thủ', 比赛对局: 'Giải đấu', 实战中局夺子取胜技巧150局: 'Trung cuộc', 让子局: 'Ván chấp', 近代国手名局: 'Cận đại', 未分类: 'Khác' };
const index = Object.entries(groups).map(([d, list], i) => {
  const p = d.split('/'), file = 'k' + i;
  list.sort((a, b) => a.path.localeCompare(b.path, 'zh', { numeric: true }));
  fs.writeFileSync(path.join(priv, file + '.txt'), list.map((g) => {
    const people = g.red && g.black, full = g.fen.startsWith(START) && g.fen.includes(' w');
    const nm = people ? `${B.person(g.red)} – ${B.person(g.black)}` : B.technical(strip(base(g)) || base(g)), sub = people ? B.technical(strip(g.title || '')) : g.path.split('/').slice(2, -1).map(B.technical).join(', ');
    return [clean(ly(nm)), clean(ly(sub)), full ? '' : g.fen.split(' ').slice(0, 2).join(' '), g.result === '1-0' ? 'w' : g.result === '0-1' ? 'b' : g.result ? 'd' : '', g.tree].join('|');
  }).join('\n'));
  return { key: file, name: B.LOCAL[d] || B.technical(p[1] || p[0]), group: TOP[p[0]] || 'Khác', count: list.length };
}).sort((a, b) => (a.group < b.group ? -1 : a.group > b.group ? 1 : 0));
fs.writeFileSync(path.join(priv, 'ke-sach.json'), JSON.stringify(index));
console.log('web:', shelf.filter((s) => s.key !== 'ma').reduce((n, s) => n + s.count, 0), 'cổ phổ +', keep.length, 'ván hiện đại; trên máy:', index.length, 'bộ', index.reduce((n, s) => n + s.count, 0));
console.log(shelf.map((s) => `${s.name} ${s.count}${s.branches ? ' (+' + s.branches + ' biến)' : ''}`).join('\n'));
if (B.missing.size) console.log('thiếu âm:', [...B.missing].join(''));
