/* Tính sẵn đáp án để trang chấm nước ngay, khỏi phải tải máy cờ:
 *   node tools/make-answers.js tinh <kết-quả.txt> [số luồng] [số giây]   hỏi Pikafish (chạy trong Chrome ẩn), chạy lại thì làm tiếp phần còn thiếu
 *   node tools/make-answers.js ghi <kết-quả.txt>                          ghi vào data/bai-*.txt, data/sach/*.txt, data/co-pho.txt và js/library.js
 * Ba loại việc: bài chiếu bí (mọi nước đầu còn chiếu bí được), ván thật (nước nào hay ngang nước danh thủ đã đi), sách cổ (có cách thắng nhanh hơn không). */
const fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), R = require('../js/rules.js'), T = require('../js/themes.js');
const [, , what, OUT, LANES = '10', LIMIT = '540'] = process.argv;
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), rows = (f) => read(f).split('\n').filter(Boolean);
const main = (t) => { const o = []; let d = 0; for (const k of t.match(/[()]|[^\s()]+/g) || []) { if (k === '(') d++; else if (k === ')') d--; else if (!d) o.push(k.slice(0, 4)); } return o; };
const played = (fen, moves) => { const at = [R.parseFen(fen)]; for (const u of moves) { const p = at[at.length - 1], m = R.legalMoves(p).find((x) => R.toUci(x) === u); if (!m) return null; at.push(R.apply(p, m)); } return at; };
const wins = (fen, moves) => { const at = played(fen, moves), st = at && R.status(at); return !!st && st.over && st.winner === at[0].turn; };
const box = {}; vm.createContext(box); vm.runInContext(read('js/library.js') + '\n' + read('js/shelf.js') + ';this.LIBRARY=LIBRARY;this.SHELF=SHELF', box);
const REAL = ['m1', 'm2', 'm3', 'm4'], BOOKS = [...new Set(box.SHELF.map((b) => b.key))].filter((k) => !REAL.includes(k) && fs.existsSync(path.join(ROOT, `data/sach/${k}.txt`)));

const MORE = 3; // giữ cả lời giải của những cách chậm hơn tới chừng này nước
function jobs(have) {
  const nodes = (n) => (n <= 2 ? 150000 : n <= 4 ? 500000 : 1500000), out = [];
  const puzzle = (key, fen, n) => {
    out.push({ key, fen, nodes: nodes(n), want: 10, mates: n + MORE });
    out.push({ key: 'C' + key, fen, nodes: 500000, want: 99 }); // mọi nước đầu: nước nào vẫn thắng, nước nào mất thế thắng
  };
  for (const n of [5, 4, 3, 2, 1]) for (const l of rows(`data/bai-${n}.txt`)) { const p = T.parse(l, n); puzzle(p.id, p.fen, p.n); }
  for (const c of box.LIBRARY.classics) puzzle('c-' + T.idOf(c.fen), c.fen, c.mate);
  // Dồn hết sức vào một nước tốt nhất: lời giải ghi trong bài phải là cách nhanh nhất.
  for (const j of out.slice()) if (j.mates && j.mates - MORE > 2) out.push({ key: 'F' + j.key, fen: j.fen, nodes: j.nodes > 1e6 ? 3000000 : 1000000, want: 1, mates: j.mates - MORE });
  for (const j of out.slice()) { if (j.key[0] === 'F') continue; const r = j.mates && have.get(j.key), gap = r && r.filter((l) => l[1] > 0 && l[1] <= j.mates && !l[3]).map((l) => [l[0], l[1]]); if (gap && gap.length) out.push({ key: 'L' + j.key, fen: j.fen, lines: gap }); }
  for (const k of REAL) for (const l of rows(`data/sach/${k}.txt`)) { const [, , f, , tree] = l.split('|'), m = main(tree); for (let i = 0; i < m.length; i += 2) out.push({ key: T.bookId(k, f, tree) + '#' + i, fen: f + ' - - 0 1', moves: m.slice(0, i), move: m[i], nodes: 600000, want: 12 }); }
  for (const j of out.slice()) { // ván thật: dòng cuối vẫn còn tốt thì phải xét mọi nước
    const r = j.move && have.get(j.key); if (!r || r.length < j.want) continue;
    const v = (l) => (l[1] === null ? l[2] : l[1] > 0 ? 3e4 : -3e4), right = v(r.find((l) => l[0] === j.move));
    if (v(r[j.want - 1]) >= Math.min(300, right - 50)) out.push({ key: 'A' + j.key, fen: j.fen, moves: j.moves, nodes: 600000, want: 99 });
  }
  for (const k of BOOKS) for (const l of rows(`data/sach/${k}.txt`)) {
    const [, , f, res, tree] = l.split('|'); if (!f || !f.endsWith('w') || res !== 'w') continue;
    const fen = f + ' - - 0 1', m = main(tree), most = (m.length - 1) / 2; // chỉ khi sách đi tới chiếu bí thì mới so được nhanh chậm
    if (most >= 1 && wins(fen, m)) out.push({ key: T.bookId(k, f, tree), fen, nodes: 600000, want: 1, mates: Math.floor(most) });
  }
  return out;
}

// Phần chạy trong trình duyệt: mỗi luồng một Pikafish, lấy việc ở /viec, gửi kết quả về /xong.
async function lane() {
  const w = new Worker('/engine/worker.js'); let on = () => {}, pv = 1;
  await new Promise((ok, no) => { w.onmessage = ({ data }) => { if (data.type === 'ready') ok(); else if (data.type === 'error') no(new Error(data.error)); else if (data.type === 'line') data.line.split('\n').forEach((l) => on(l)); }; w.postMessage({ type: 'init' }); });
  const say = (command) => w.postMessage({ type: 'command', command });
  say('setoption name Threads value 1'); say('setoption name Hash value 32');
  const go = (fen, moves, nodes, want = 1) => new Promise((ok) => {
    if (want !== pv) say('setoption name MultiPV value ' + (pv = want));
    const lines = [];
    on = (l) => {
      const m = l.match(/multipv (\d+) .*?score (cp|mate) (-?\d+)(.*?) nodes \d+.* pv (.+)$/);
      if (m && !/bound/.test(m[4])) lines[m[1] - 1] = { mate: m[2] === 'mate' ? Number(m[3]) : null, cp: m[2] === 'cp' ? Number(m[3]) : null, pv: m[5].trim().split(' ') };
      if (l.startsWith('bestmove')) { on = () => {}; ok(lines.filter(Boolean)); }
    };
    say('position fen ' + fen + (moves.length ? ' moves ' + moves.join(' ') : '')); say('go nodes ' + nodes);
  });
  const R = Rules, played = (fen, moves) => { const at = [R.parseFen(fen)]; for (const u of moves) { const p = at[at.length - 1], m = R.legalMoves(p).find((x) => R.toUci(x) === u); if (!m) return null; at.push(R.apply(p, m)); } return at; };
  // Nối lời giải cho tới nước chiếu bí thật, vì Pikafish hay cắt ngắn. Không tới được thì để trống.
  async function whole(fen, pv, mate) {
    const line = pv.slice(0, 2 * mate - 1);
    for (let i = 0; i < 12; i++) {
      const at = played(fen, line); if (!at) return '';
      const st = R.status(at); if (st.over) return st.winner === at[0].turn ? line.join('') : '';
      if (line.length >= 2 * mate - 1) return '';
      const l = (await go(fen, line, 200000))[0]; if (!l || l.mate === null || (l.mate > 0) !== (line.length % 2 === 0)) return '';
      line.push(...l.pv.slice(0, 2 * mate - 1 - line.length));
    }
    return '';
  }
  for (;;) {
    const j = await (await fetch('/viec')).json(); if (!j) return;
    const send = (r) => fetch('/xong', { method: 'POST', body: JSON.stringify({ key: j.key, r }) });
    if (j.lines) { const r = []; for (const [u, n] of j.lines) r.push([u, n, null, await whole(j.fen, [u], n)]); await send(r); continue; }
    const moves = j.moves || [], legal = R.legalMoves(played(j.fen, moves).pop()).length;
    let want = Math.min(j.want, legal), lines = await go(j.fen, moves, j.nodes, want);
    if (j.mates) { // mọi dòng đều thắng thì còn nước thắng khác: hỏi rộng thêm
      if (want > 1 && lines.length === want && want < legal && lines[want - 1].mate > 0) lines = await go(j.fen, moves, j.nodes * 2, want = Math.min(30, legal));
      for (const l of lines) if (l.mate > 0 && l.mate <= j.mates) l.line = await whole(j.fen, l.pv, l.mate);
    } else if (j.move && !lines.some((l) => l.pv[0] === j.move)) { // nước danh thủ đi không nằm trong các nước đầu: hỏi riêng
      const l = (await go(j.fen, [...moves, j.move], Math.round(j.nodes / 2)))[0];
      lines.push({ mate: l ? (l.mate === null ? null : l.mate > 0 ? -l.mate : 1 - l.mate) : 1, cp: l && l.cp !== null ? -l.cp : null, pv: [j.move] });
    }
    await send(lines.map((l) => [l.pv[0], l.mate, l.cp, l.line || '']));
  }
}

const results = () => new Map(fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((x) => [x.key, x.r]) : []);
function compute() {
  const have = results(), all = jobs(have), todo = all.filter((j) => !have.has(j.key)), end = Date.now() + LIMIT * 1000, t0 = Date.now(); let given = 0, done = 0;
  console.log(`${all.length} việc, còn ${todo.length}`); if (!todo.length) return;
  const head = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' }, type = { '.js': 'text/javascript', '.wasm': 'application/wasm' };
  const bye = (why) => { console.log(`${why}: xong ${done}, còn ${todo.length - done}, ${Math.round((Date.now() - t0) / 1000)} giây`); chrome.kill(); server.close(); setTimeout(() => process.exit(0), 300); };
  const server = http.createServer((q, r) => {
    if (q.url === '/') return r.writeHead(200, { ...head, 'Content-Type': 'text/html' }).end(`<!doctype html><meta charset=utf-8><script src="/js/rules.js"></script><script>${lane}\nPromise.all(Array.from({length:${Number(LANES)}},lane)).catch((e)=>fetch('/loi',{method:'POST',body:String(e.stack||e)}))</script>`);
    if (q.url === '/viec') return r.writeHead(200, head).end(JSON.stringify(Date.now() < end && given < todo.length ? todo[given++] : null));
    if (q.method === 'POST') { let b = ''; q.on('data', (d) => (b += d)).on('end', () => { r.writeHead(204, head).end(); if (q.url === '/loi') return bye('LỖI ' + b); fs.appendFileSync(OUT, b + '\n'); if (++done === given && (given === todo.length || Date.now() >= end)) bye(given === todo.length ? 'Đủ' : 'Hết giờ'); }); return; }
    fs.readFile(path.join(ROOT, path.normalize(q.url)), (e, b) => (e ? r.writeHead(404, head).end() : r.writeHead(200, { ...head, 'Content-Type': type[path.extname(q.url)] || 'application/octet-stream', 'Content-Length': b.length }).end(b)));
  });
  let chrome; const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dap-an-'));
  server.listen(0, '127.0.0.1', () => { chrome = require('child_process').spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' }); });
  setTimeout(() => bye('Quá giờ'), (Number(LIMIT) + 40) * 1000).unref();
}

const WON = 300, EVEN = 50; // còn thắng: hơn từ ba tốt; ngang nhau: lệch không quá nửa tốt (cùng số với js/learn.js)
const cut = (s) => s.match(/.{4}/g), val = (l) => (l[1] === null ? l[2] : l[1] > 0 ? 30000 - l[1] : -30000 - l[1]);
// Mọi điều biết được về nước đầu của một bài chiếu bí: cách thắng nhanh nhất, các cách khác, và nước nào làm mất thế thắng.
function judged(got, key, fen, pv) {
  const a = got.get(key), c = got.get('C' + key), n = (pv.length + 1) / 2; if (!a || !c) return null;
  const mate = new Map(), at = new Map(c.map((l) => [l[0], val(l)]));
  a.forEach((l) => at.set(l[0], val(l))); (got.get('F' + key) || []).forEach((l) => at.set(l[0], val(l)));
  for (const l of [...c, ...a, ...(got.get('F' + key) || []), ...(got.get('L' + key) || [])]) if (l[1] > 0) { const line = l[3] && wins(fen, cut(l[3])) ? cut(l[3]) : null, old = mate.get(l[0]); if (!old || (line && (!old.line || line.length < old.line.length)) || (!line && !old.line && l[1] < old.n)) mate.set(l[0], { n: line ? (line.length + 1) / 2 : l[1], line }); }
  const quick = [...mate.values()].filter((x) => x.line && x.n < n).sort((x, y) => x.n - y.n)[0], best = quick ? quick.line : pv, most = (best.length + 1) / 2 + MORE;
  const ways = [...mate].filter(([u]) => u !== best[0]).sort((x, y) => x[1].n - y[1].n).map(([u, x]) => (x.line && x.n <= most ? x.line.join('') : u));
  if (best !== pv && pv[0] !== best[0]) { const i = ways.findIndex((w) => w.startsWith(pv[0])); if (i < 0) ways.push(pv.join('')); else if (ways[i].length === 4 || ways[i].length > pv.length * 4) ways[i] = pv.join(''); }
  const lost = new Set([...at].filter(([u, v]) => v < WON && !mate.has(u) && u !== pv[0]).map(([u]) => u));
  return { pv: best, ways, lost: T.pack(R.parseFen(fen), lost), faster: best !== pv };
}
function write() {
  const got = results(), save = (f, t) => fs.writeFileSync(path.join(ROOT, f), t), move = {}, count = { bai: 0, nhanh: 0, doiCap: 0, cachKhac: 0, vanThat: 0, sachCo: 0, thieu: 0 };
  const level = [[], [], [], [], [], []], old = {}, now = {}; // số nước và độ khó của từng bài, trước và sau
  for (const n of [1, 2, 3, 4, 5]) for (const l of rows(`data/bai-${n}.txt`)) {
    const p = T.parse(l, n), j = judged(got, p.id, p.fen, p.pv), board = p.fen.split(' ')[0]; count.bai++; old[p.id] = now[p.id] = { n: p.n, rating: p.rating };
    if (!j) { count.thieu++; level[n].push({ board, rating: p.rating, tags: p.tags, line: l }); continue; }
    const c = j.faster ? T.classify(p.fen, j.pv) : p, to = T.levelOf((j.pv.length + 1) / 2);
    if (j.faster) count.nhanh++; if (to !== n) { count.doiCap++; move[p.id] = p.id.replace(/^\d/, to); } count.cachKhac += j.ways.length;
    if (j.faster) { delete now[p.id]; now[move[p.id] || p.id] = { n: (j.pv.length + 1) / 2, rating: c.rating }; }
    level[to].push({ board, rating: c.rating, tags: c.tags, line: [board, j.pv.join(''), c.tags, c.rating, j.ways.join(','), j.lost].join('|') });
  }
  level.forEach((l, n) => n && save(`data/bai-${n}.txt`, l.sort((a, b) => a.rating - b.rating || (a.board < b.board ? -1 : 1)).map((x) => x.line).join('\n')));
  for (const k of [...REAL, ...BOOKS]) save(`data/sach/${k}.txt`, read(`data/sach/${k}.txt`).split('\n').map((l) => {
    if (!l) return l;
    const [name, sub, f, res, tree, old] = l.split('|'), id = T.bookId(k, f, tree), m = main(tree), fen = f + ' - - 0 1', out = (x) => [name, sub, f, res, tree, ...(x ? [x] : [])].join('|');
    if (REAL.includes(k)) {
      const at = played(fen, m), plies = m.map((u, i) => {
        if (i % 2) return null; const top = got.get(`${id}#${i}`), all = got.get(`A${id}#${i}`); if (!top) return undefined;
        const v = new Map([...(all || []), ...top].map((x) => [x[0], val(x)])), right = v.get(u), even = new Set(), weak = new Set();
        for (const [x, s] of v) if (x !== u) { if (s >= right - EVEN || (s > 29000 && right > 29000)) even.add(x); else if (s >= WON) weak.add(x); }
        const e = T.pack(at[i], even), w = T.pack(at[i], weak); count.even = (count.even || 0) + even.size; count.weak = (count.weak || 0) + weak.size;
        return w ? `${e}.${w}` : e;
      }).filter((x) => x !== null);
      if (plies.includes(undefined)) { count.thieu++; return out(old); }
      count.vanThat++; return out(plies.join(',') || ',');
    }
    const r = res === 'w' && got.get(id), line = r && r[0] && r[0][3] && cut(r[0][3]);
    if (!line || line.length >= m.length || !wins(fen, line)) return out(old);
    count.sachCo++; return out(line.join(''));
  }).join('\n'));
  // Cổ phổ chiếu bí nằm trong js/library.js: ở đó chỉ thay lời giải chậm hoặc dở dang; cách khác và nước hỏng ghi riêng, trang học mở bài mới tải.
  let lib = read('js/library.js'); const extra = [];
  for (const c of box.LIBRARY.classics) {
    const id = 'c-' + T.idOf(c.fen), given = c.pv.split(' ').slice(0, 2 * c.mate - 1), lines = ['', 'F', 'L'].flatMap((k) => got.get(k + id) || []).filter((l) => l[1] > 0 && l[3] && wins(c.fen, cut(l[3]))).map((l) => cut(l[3])).sort((a, b) => a.length - b.length);
    const pv = wins(c.fen, given) ? given : lines[0], j = pv && judged(got, id, c.fen, pv); if (!j) { count.coPhoThieu = (count.coPhoThieu || 0) + 1; continue; }
    extra.push([id, j.ways.join(','), j.lost].join('|'));
    if (j.pv === given) continue;
    const was = `"mate":${c.mate},"fen":"${c.fen}","pv":"${c.pv}"`; if (!lib.includes(was)) { console.log('không thấy trong library.js:', c.name); extra.pop(); continue; }
    lib = lib.replace(was, `"mate":${(j.pv.length + 1) / 2},"fen":"${c.fen}","pv":"${j.pv.join(' ')}"`); count.coPho = (count.coPho || 0) + 1;
  }
  save('data/co-pho.txt', extra.join('\n'));
  save('js/library.js', lib);
  // Bài đổi cấp thì đổi mã: mã cũ dẫn sang mã mới để không mất dấu đã học, yêu thích, ghi chú.
  const rename = (t) => t.replace(/"([1-5]-[a-z0-9]+)"/g, (x, id) => (move[id] ? `"${move[id]}"` : x));
  // Chặng "Tính năm, sáu nước" mà có bài nay chỉ còn bốn nước thì thay bằng bài chưa dùng, đủ số nước, độ khó gần nhất.
  const PATH = require('../js/path.js').PATH || require('../js/path.js'), used = new Set(PATH.flatMap((s) => s.ids).map((id) => move[id] || id)), swap = {};
  for (const s of PATH) {
    const mine = s.ids.filter((id) => old[id]), span = mine.map((id) => old[id].n); if (!span.length) continue;
    for (const id of mine) {
      const to = move[id] || id, lo = Math.min(...span), hi = Math.max(...span); if (now[to].n >= lo && now[to].n <= hi) continue;
      const next = Object.keys(now).filter((x) => !used.has(x) && now[x].n >= lo && now[x].n <= hi).sort((a, b) => Math.abs(now[a].rating - old[id].rating) - Math.abs(now[b].rating - old[id].rating))[0];
      used.add(next); swap[id] = next;
    }
  }
  count.thayLoTrinh = Object.keys(swap).length;
  save('js/path.js', rename(read('js/path.js').replace(/"([1-5]-[a-z0-9]+)"/g, (x, id) => (swap[id] ? `"${swap[id]}"` : x))));
  save('js/picks.js', rename(read('js/picks.js')));
  const ALIAS = { ...require('../js/alias.js') }; for (const a in ALIAS) if (move[ALIAS[a]]) ALIAS[a] = move[ALIAS[a]]; Object.assign(ALIAS, move);
  save('js/alias.js', read('js/alias.js').split('\n')[0] + '\nconst ALIAS = ' + JSON.stringify(ALIAS) + ";\nif (typeof module !== 'undefined') module.exports = ALIAS;\n");
  const C = new Function(read('js/catalog.js') + ';return CATALOG')();
  C.counts = level.map((l) => l.length); C.total = C.counts.reduce((a, b) => a + b);
  for (const t in C.themes) C.themes[t].count = level.map((l) => l.filter((x) => x.tags.includes(t)).length);
  C.best = C.best.map((id) => move[id] || id);
  save('js/catalog.js', read('js/catalog.js').split('\n')[0] + '\nconst CATALOG = ' + JSON.stringify(C) + ';\n');
  console.log(count, 'số bài từng cấp', C.counts.slice(1).join(' '));
}

if (what === 'tinh') compute();
else if (what === 'ghi') write();
else console.log('Cách dùng: xem đầu tệp.');
