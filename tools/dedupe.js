/* node tools/dedupe.js [--ghi]   Gộp bài trùng giữa các sách và ván cờ. Chạy sau pack-books.js, pack-more.js và trước make-path.js.
 * Không có --ghi thì chỉ liệt kê. Hai bài là một khi cùng thế (kể cả lật gương) và cùng dãy nước, hoặc cùng ván chép hai lần dài ngắn khác nhau,
 * hoặc cùng một thế tàn cục, cờ thế với cùng kết quả: khi đó giữ một bài, nước đi riêng của bài kia thành biến.
 * Mã cũ được ghi vào js/alias.js để bài đã học, yêu thích, ghi chú và liên kết cũ không mất. */
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'), write = process.argv.includes('--ghi');
const T = require('../js/themes.js'), R = require('../js/rules.js');
const SHELF = new Function(fs.readFileSync(dir + '/js/shelf.js', 'utf8') + ';return SHELF')();
const OLD = fs.existsSync(dir + '/js/alias.js') ? require('../js/alias.js') : {};
// Bài giữ lại nằm ở bộ đứng trước trong danh sách này.
const FIRST = ['ma', 'h', 'cd', 'sd', 'lh', 'qc', 'td', 'qt', 'mh', 'mt', 'mb', 'sb', 'to', 'tl', 'tx', 'pm', 'nm', 'kb', 'e', 'm'];
const rank = (k) => { const i = FIRST.indexOf(k.length > 1 && /^[hem]\d/.test(k) ? k[0] : k); return i < 0 ? 99 : i; };
const isGame = (k) => /^(ma|h\d+|cd|lh|sd)$/.test(k);
const col = (c) => 'ihgfedcba'['abcdefghi'.indexOf(c)], mirrorMove = (u) => col(u[0]) + u[1] + col(u[2]) + u[3];
const mirrorBoard = (b) => b.split('/').map((r) => [...r].reverse().join('')).join('/');

function parse(t) {
  const root = { kids: [] }, st = []; let cur = root, prev = null;
  for (const tok of t.match(/[()]|[^\s()]+/g)) {
    if (tok === '(') { st.push([cur, prev]); cur = prev; continue; }
    if (tok === ')') { [cur, prev] = st.pop(); continue; }
    const m = tok.match(/^(.{4})([a-i])?(?:(\?\??)(.{4}))?(#\d+)?$/), n = { u: m[1], lv: m[2] || '', bad: m[3] || '', best: m[4] || '', n: m[5] || '', kids: [] };
    cur.kids.push(n); prev = cur; cur = n;
  }
  return root;
}
const tok = (n) => n.u + n.lv + n.bad + n.best + n.n;
function text(node) { // nước chính, các nước khác trong ngoặc, rồi đi tiếp nước chính
  const out = []; let n = node;
  while (n.kids.length) { const [a, ...rest] = n.kids; out.push(tok(a)); for (const r of rest) out.push('(', tok(r), text(r), ')'); n = a; }
  return out.filter(Boolean).join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
}
const flip = (n) => ({ ...n, u: n.u && mirrorMove(n.u), best: n.best && mirrorMove(n.best), kids: n.kids.map(flip) });
const line = (n) => { const out = []; while (n.kids.length) { n = n.kids[0]; out.push(n.u); } return out; };
function merge(a, b) { for (const k of b.kids) { const same = a.kids.find((x) => x.u === k.u); if (same) { if (!same.lv) Object.assign(same, { lv: k.lv, bad: k.bad, best: k.best }); merge(same, k); } else a.kids.push(k); } }

const files = {}, all = [], was = {}; // was: số ngã rẽ trước khi gộp
for (const key of new Set(SHELF.map((s) => s.key))) files[key] = fs.readFileSync(`${dir}/data/sach/${key}.txt`, 'utf8').split('\n').filter(Boolean).map((l, i) => {
  const [name, sub, f, res, tree] = l.split('|'), [b, turn] = (f || R.START).split(' '), root = parse(tree), mv = line(root), mb = mirrorBoard(b);
  const mirrored = mb < b || (mb === b && mv.map(mirrorMove).join('') < mv.join(''));
  const x = { key, i, name, sub, f, res, tree, root, id: T.bookId(key, f, tree), mirrored, pos: (mirrored ? mb : b) + turn, mv: mirrored ? mv.map(mirrorMove) : mv, men: b.replace(/[\d/]/g, '').length };
  was[key] = (was[key] || 0) + (tree.match(/\(/g) || []).length;
  x.name = x.name.replace(/(thắng|hoà)([2-5]) /, (_, w, d) => `${w} ${['hai', 'ba', 'bốn', 'năm'][d - 2]} `);
  if (key !== 'bd') all.push(x);
  return x;
});
const pair = (x) => x.name.replace(/ \(\d+\)$/, '').split(/ – | gặp /).sort().join();
function same(a, b) {
  const short = Math.min(a.mv.length, b.mv.length); let c = 0; while (c < short && a.mv[c] === b.mv[c]) c++;
  if (a.men >= 30) return (c === short && c >= 16) || (a.mv.length === b.mv.length && c === short) || (isGame(a.key) && isGame(b.key) && pair(a) === pair(b) && c >= Math.max(30, short * 0.8));
  return a.res === b.res || !a.res || !b.res || a.res === 't' || b.res === 't';
}
const groups = new Map(); all.forEach((x) => (groups.get(x.pos) || groups.set(x.pos, []).get(x.pos)).push(x));
const alias = {}, gone = new Set(), stat = {}, odd = [];
for (const g of groups.values()) {
  // Ván từ thế đầu: chỉ so các ván đứng cạnh nhau khi xếp theo nước đi và các ván cùng cặp đấu.
  g.sort((a, b) => rank(a.key) - rank(b.key) || b.mv.length - a.mv.length || a.i - b.i);
  for (let i = 0; i < g.length; i++) {
    const a = g[i]; if (gone.has(a)) continue; const twins = [];
    for (let j = i + 1; j < g.length; j++) if (!gone.has(g[j])) { if (same(a, g[j])) twins.push(g[j]); else if (a.men < 30) odd.push([a, g[j]]); }
    if (!twins.length) continue;
    const long = [a, ...twins].reduce((m, x) => { const pre = a.mv.every((u, k) => x.mv[k] === u); return x.mv.length > m.mv.length && (pre || isGame(a.key)) ? x : m; }, a);
    let root = long.root; if (long.mirrored !== a.mirrored) root = flip(root);
    root = parse(text(root));
    if (!isGame(a.key)) for (const x of [a, ...twins]) if (x !== long) merge(root, x.mirrored === a.mirrored ? x.root : flip(x.root));
    a.tree2 = text(root); a.res = a.res || twins.map((x) => x.res).find((r) => /[wbd]/.test(r)) || '';
    if (!a.sub) a.sub = (a.key === 'qc' ? twins.find((x) => x.key !== 'qc') || {} : {}).name || twins.map((x) => x.sub).find(Boolean) || '';
    for (const x of twins) { gone.add(x); x.to = a; const k = `${a.key} giữ, bỏ ở ${x.key}`; stat[k] = (stat[k] || 0) + 1; }
  }
}
for (const x of all) x.now = x.tree2 ? T.bookId(x.key, x.f, x.tree2) : x.id;
// Bộ gần như trùng hẳn với một bộ khác: vài bài còn lại chuyển sang bộ kia.
const INTO_NAME = { 'Kim bằng thập bát biến': 1 };
const INTO = { kb: ['qt', 'Kim bằng thập bát biến'] }, NOTE = { qt: 'Gồm cả Kim bằng thập bát biến.', td: 'Thế nào có trong Quất trung bí thì xếp ở bộ đó.' };
for (const [from, [to, sub]] of Object.entries(INTO)) {
  const left = (files[from] || []).filter((x) => !gone.has(x)); if (!left.length || left.length > 2) continue;
  for (const x of left) { x.sub = sub; x.now = T.bookId(to, x.f, x.tree2 || x.tree); files[to].push(x); }
  files[from] = [];
}
for (const x of all) { const t = x.to || x; if (t.now !== x.id) alias[x.id] = t.now; }
// Tàn cuộc xếp theo quân bên Đỏ, từ yếu tới mạnh: tốt, mã, pháo, xe, rồi hai quân; cùng quân thì thế thắng trước thế hoà.
const POWER = { tốt: 1, mã: 10, pháo: 11, xe: 40 }, NUM = { hai: 2, ba: 3, bốn: 4 };
const power = (name) => { let k = 1, n = 0; for (const w of name.toLowerCase().split(/ thắng| hoà| đối | lãnh/)[0].split(' ')) { if (NUM[w]) k = NUM[w]; else { n += (POWER[w] || 0) * k; k = 1; } } return n || 999; };
for (const key of ['qc', 'zd']) if (files[key]) files[key] = files[key].map((x, i) => [power(x.name), / thắng/.test(x.name) ? 0 : 1, x.name.replace(/ \(\d+\)$/, ''), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : a[3] - b[3])).map((a) => a[4]);
// Đánh số lại các tên giống nhau còn lại.
for (const key in files) {
  const keep = files[key].filter((x) => !gone.has(x)), by = {};
  keep.forEach((x) => { const m = x.name.match(/^(.*) \(\d+\)$/); if (m) (by[m[1]] ||= []).push(x); });
  for (const [n, l] of Object.entries(by)) l.forEach((x, i) => (x.name = l.length > 1 || keep.some((y) => y.name === n) ? `${n} (${i + 1})` : n));
  const twice = {}; keep.forEach((x) => (twice[x.name + '|' + x.sub] ||= []).push(x));
  for (const l of Object.values(twice)) if (l.length > 1) l.forEach((x, i) => (x.sub = [x.sub, `ván ${i + 1}`].filter(Boolean).join(', ')));
  files[key] = keep;
}
console.log('gộp', gone.size, 'bài;', Object.keys(alias).length, 'mã đổi'); console.log(stat);
if (process.argv.includes('--xem')) for (const x of gone) { const a = x.to; let c = 0; while (a.mv[c] && a.mv[c] === x.mv[c]) c++; if (isGame(x.key) && c < Math.min(a.mv.length, x.mv.length)) console.log(`${a.key} ${a.name} [${a.sub}] ${a.mv.length} / ${x.key} ${x.name} [${x.sub}] ${x.mv.length}: giống ${c}`); }
console.log('cùng thế nhưng khác kết quả, giữ cả hai:', odd.map(([a, b]) => `${a.key}:${a.name} ${a.res} / ${b.key}:${b.name} ${b.res}`));
console.log('còn lại ở bộ bị gộp nhiều:', Object.entries(files).filter(([, l]) => l.length < 12).map(([k, l]) => `${k}: ${l.map((x) => `${x.name} [${x.sub}]`).join('; ')}`));
if (!write) process.exit();

const main = (x) => line(parse(x.tree2 || x.tree)), brackets = (l) => l.reduce((n, x) => n + ((x.tree2 || x.tree).match(/\(/g) || []).length, 0);
for (const [key, l] of Object.entries(files)) { const f = `${dir}/data/sach/${key}.txt`; if (l.length) fs.writeFileSync(f, l.map((x) => [x.name, x.sub, x.f, x.res, x.tree2 || x.tree].join('|')).join('\n')); else fs.unlinkSync(f); }
const sys = files.ma.map((x) => T.opening(main(x)));
const shelf = SHELF.filter((s) => files[s.key].length).map((s) => {
  const l = files[s.key], n = s.sys ? l.length + sys.filter((x) => x === s.sys).length : s.player ? l.filter((x) => x.name.split(' – ').includes(s.player)).length : s.first ? Math.min(s.first, l.length) : l.length;
  const about = NOTE[s.key] && !s.about.includes(NOTE[s.key]) ? `${s.about} ${NOTE[s.key]}` : s.about;
  return { ...s, about, count: n, ...(s.branches ? { branches: s.branches + brackets(l) - was[s.key] } : {}) };
});
fs.writeFileSync(dir + '/js/shelf.js', '/* Sinh bởi tools/pack-books.js, tools/pack-more.js và tools/dedupe.js */\nconst SHELF = ' + JSON.stringify(shelf, null, 1) + ';\n');
const seen = new Set(), tim = []; for (const s of shelf) if (!seen.has(s.key)) { seen.add(s.key); files[s.key].forEach((x, i) => tim.push([s.key, i, x.name, x.sub].join('|'))); }
fs.writeFileSync(dir + '/data/tim.txt', tim.join('\n'));
for (const k in OLD) OLD[k] = alias[OLD[k]] || OLD[k];
const every = { ...OLD, ...alias };
fs.writeFileSync(dir + '/js/alias.js', '/* Sinh bởi tools/dedupe.js: mã cũ của bài đã gộp -> mã mới */\nconst ALIAS = ' + JSON.stringify(every) + ';\nif (typeof module !== \'undefined\') module.exports = ALIAS;\n');
// Danh mục dạng văn bản: sửa số bài, bỏ bộ không còn, tính lại tổng.
const n = (x) => x.toLocaleString('vi-VN'), T2 = tim.length, was2 = SHELF.map((s) => s.name);
let md = fs.readFileSync(dir + '/DANH-MUC.md', 'utf8').split('\n').flatMap((l) => {
  const name = (l.match(/^\| (.+?) \| [\d.]+/) || [])[1]; if (!name) return [l];
  const s = shelf.find((x) => x.name === name); if (s) return [`| ${s.name} | ${n(s.count)}${s.branches ? ` (${n(s.branches)} biến)` : ''} | ${s.about || ''} |`];
  return was2.includes(name) || name in INTO_NAME ? [] : [l];
}).join('\n');
const base = [...md.split('## Khai cuộc theo hệ')[0].matchAll(/^\| .+? \| ([\d.]+)/gm)].reduce((t, m) => t + Number(m[1].replace(/\./g, '')), 0);
md = md.replace(/Tổng cộng [\d.]+ bài/, `Tổng cộng ${n(base + T2)} bài`).replace('Sinh bởi `tools/pack-more.js`.', 'Sinh bởi `tools/pack-more.js` và `tools/dedupe.js`.');
fs.writeFileSync(dir + '/DANH-MUC.md', md);
console.log('đã ghi; tổng', n(base + T2), 'bài; tên bài', tim.length);
