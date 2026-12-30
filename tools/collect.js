/* node tools/collect.js <thư mục tạm>   Gộp các kho đã đọc (all.jsonl, v*.jsonl, ván UCI), bỏ bài trùng kể cả lật gương, xếp theo chủ đề.
 * Ra: col.jsonl (bài kèm chủ đề) và pos3.txt (thế cần chấm, dòng chính trước). */
const fs = require('fs'), path = require('path'), R = require('../js/rules.js'), T = require('../js/themes.js'), B = require('./books.js');
const S = process.argv[2], read = (f) => fs.readFileSync(path.join(S, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
B.load(S + '/src/phienam.txt');
const START = R.START.split(' ')[0], F = (c) => String.fromCharCode(202 - c.charCodeAt(0)), mir = (u) => F(u[0]) + u[1] + F(u[2]) + u[3];
const line = (t) => { let d = 0; const o = []; for (const x of t.match(/[()]|[a-i]\d[a-i]\d/g) || []) if (x === '(') d++; else if (x === ')') d--; else if (!d) o.push(x); return o; };
const mf = (f) => f.split('/').map((r) => [...r].reverse().join('')).join('/');
const keys = (g) => { const [f, t] = g.fen.split(' '), a = f + ' ' + t, b = mf(f) + ' ' + t, m = g.line.join(''), n = g.line.map(mir).join(''); return [a + m < b + n ? a + m : b + n, a < b ? a : b]; };

const PIN = { 'Lv Qin': 'Lữ Khâm', 'HU RongHua': 'Hồ Vinh Hoa', 'ZHAO GuoRong': 'Triệu Quốc Vinh', 'XU YinChuan': 'Hứa Ngân Xuyên', 'LIU DaHua': 'Liễu Đại Hoa', 'XU TianHong': 'Từ Thiên Hồng', 'TAO HanMing': 'Đào Hán Minh', 'YU YouHua': 'Vu Ấu Hoa', 'HONG Zhi': 'Hồng Trí', 'JIANG Chuan': 'Tưởng Xuyên', 'SUN YongZheng': 'Tôn Dũng Chinh', 'WANG Bin': 'Vương Bân', 'LI LaiQun': 'Lý Lai Quần', 'BU FengBo': 'Bốc Phượng Ba', 'LIU DianZhong': 'Lưu Điện Trung', 'ZHANG Qiang': 'Trương Cường', 'WAN ChunLin': 'Vạn Xuân Lâm', 'ZHAO XinXin': 'Triệu Hâm Hâm', 'JIN Bo': 'Kim Ba', 'WANG Yang': 'Uông Dương', 'ZHUANG YuTing': 'Trang Ngọc Đình', 'NEI TieWen': 'Nhiếp Thiết Văn', 'XIE Jing': 'Tạ Tĩnh', 'YAN WenQing': 'Diêm Văn Thanh', 'ZHANG ShenHong': 'Trương Thân Hoành', 'HUANG HaiLin': 'Hoàng Hải Lâm', 'ZHENG YiHong': 'Trịnh Nhất Hoằng', 'Li Hong Jia': 'Lý Hồng Gia', 'WANG LinNa': 'Vương Lâm Na', 'ZHANG XiaoPing': 'Trương Hiểu Bình', 'LI XueSong': 'Lý Tuyết Tùng', 'CHEN FuJie': 'Trần Phú Kiệt', 'SHEN Peng': 'Thân Bằng', 'LIN HongMin': 'Lâm Hoành Mẫn', 'WANG YueFei': 'Vương Dược Phi', 'SHANG Wei': 'Thượng Uy', 'ZHANG Jiang': 'Trương Giang', 'YANG DeQi': 'Dương Đức Kỳ', 'CHEN HanFeng': 'Trần Hàn Phong', 'MIAO LiMing': 'Miêu Lợi Minh', 'JING XueYi': 'Cảnh Học Nghĩa', 'FU GuangMing': 'Phó Quang Minh', 'CHEN XiaoKun': 'Trần Hiếu Khôn', 'LIAO ErPing': 'Liêu Nhị Bình', 'ZONG YongSheng': 'Tông Vĩnh Sinh', 'HU Ming': 'Hồ Minh', 'WANG JiaLiang': 'Vương Gia Lương', 'TANG Dan': 'Đường Đan', 'LI ShaoGeng': 'Lý Thiếu Canh', 'SUN HaoYu': 'Tôn Hạo Vũ', 'WANG TianYi': 'Vương Thiên Nhất', 'ZHENG Weitong': 'Trịnh Duy Đồng', 'YANG GuanLin': 'Dương Quan Lân', 'LI YiTing': 'Lý Nghĩa Đình', 'MENG Chen': 'Mạnh Thần', 'XU JianMiao': 'Từ Kiện Miểu', 'ZHAO GuanFang': 'Triệu Quán Phương', 'Nguyen Thanh Bao': 'Nguyễn Thành Bảo', 'ZHANG XueChao': 'Trương Học Triều', 'CHENG Ming': 'Trình Minh', 'LI DeZhi': 'Lý Đức Chí', 'LIU ZongZe': 'Lưu Tông Trạch' };
function uci() {
  const out = [], f = fs.readdirSync(S + '/src/wk/u').find((x) => /pgn$/.test(x));
  for (const b of fs.readFileSync(`${S}/src/wk/u/${f}`, 'utf8').split(/(?=\[Event )/)) {
    const h = (k) => (b.match(new RegExp(`\\[${k} "([^"]*)"`)) || [])[1], red = PIN[h('Red')], black = PIN[h('Black')];
    if (!red || !black) continue;
    const u = b.match(/\b[a-i]\d[a-i]\d\b/g) || []; let p = R.parseFen(R.START); const ok = [];
    for (const x of u) { const m = R.fromUci(x); if (!R.legalMoves(p, m.from).some((y) => y.to === m.to)) break; ok.push(x); p = R.apply(p, m); }
    if (ok.length >= 40 && ok.length >= u.length - 1) out.push({ from: 'uci', d: 'uci', fen: R.START, tree: ok.join(' '), branches: 0, vn: [red, black], date: (h('Event').match(/(19|20)\d\d/) || [''])[0], title: '', result: '' });
  }
  return out;
}
// Lực lượng: "xe mã tốt đối xe sĩ tượng toàn"
const NAME = { R: 'xe', N: 'mã', C: 'pháo', P: 'tốt', A: 'sĩ', B: 'tượng' }, NUM = ['', '', 'hai ', 'ba ', 'bốn ', 'năm '];
function force(board, red) {
  const n = {}; board.forEach((p) => { if (p && (p < 'a') === red) n[p.toUpperCase()] = (n[p.toUpperCase()] || 0) + 1; });
  const main = 'RNCP'.split('').filter((k) => n[k]).map((k) => NUM[n[k]] + NAME[k]), a = n.A || 0, b = n.B || 0;
  if (a === 2 && b === 2) main.push('sĩ tượng toàn'); else { if (a) main.push(NUM[a] + (a === 1 && !main.length ? 'một ' : '') + 'sĩ'); if (b) main.push(NUM[b] + (b === 1 && !main.length ? 'một ' : '') + 'tượng'); }
  return { text: main.join(' ') || 'tướng trơ', n };
}
function material(board, turn) {
  const w = force(board, turn === 'w'), k = 'RNC'.split('').map((x) => x.repeat(w.n[x] || 0)).join('');
  const group = !k ? 'Tốt' : /RR/.test(k) || k.length > 2 ? 'Nhiều quân mạnh' : k === 'R' ? 'Xe, xe tốt' : k === 'RN' ? 'Xe mã' : k === 'RC' ? 'Xe pháo' : k === 'N' ? 'Mã, mã tốt' : k === 'C' ? 'Pháo, pháo tốt' : k === 'NC' ? 'Mã pháo' : 'Hai mã, hai pháo';
  return { group, text: w.text + ' đối ' + force(board, turn !== 'w').text };
}
// Đổi màu và xoay bàn cờ để bên giải luôn là Đỏ, dùng khi nhận diện đòn chiếu bí.
const swap = (fen, ucis) => { const p = R.parseFen(fen), b = Array(90).fill(''); p.board.forEach((x, s) => { if (x) b[89 - s] = x < 'a' ? x.toLowerCase() : x.toUpperCase(); }); const q = (s) => 89 - s; return [R.toFen({ board: b, turn: R.other(p.turn), half: 0, full: 1 }), ucis.map((u) => { const m = R.fromUci(u); return R.toUci({ from: q(m.from), to: q(m.to) }); })]; };

const ANCIENT = { 'Tam-Vo-Tan-Bien': 'tv', 心武残编: 'tv', 'Truc-Huong-Trai-Ky-Pho': 'th', 'Bach-Bien-Tuong-Ky-Pho': 'bb', 'An-Tu-Trai-Tuong-Hi-Pho': 'at', 'Mong-Nhap-Than-Co': 'mn', 'Thao-Luoc-Nguyen-Co-Tan-Cuc-Pho': 'tn', 韬略元残: 'tn', 'Tieu-Truc-Trai': 'tt', 'Tieu-Song-Dat-Pham': 'tt', 江湖百局: 'gh', 'Ne-Ma-Do-Khang-Vuong': 'gh', 古谱残局: 'kp', 古谱闷杀: 'kp', 象棋老谱: 'kp', 周德裕局: 'zd', 德裕残局: 'zd', 'Quat-Trung-Bi-Tan-Cuc-Pho': 'q2', 橘中秘残: 'q2', 桔中秘残: 'q2', 'Lan-Kha-Than-Co': 'l2', 适情雅趣: 't2', 'Thich-Tinh-Nha-Thu': 't2' };
const RANK = (d) => (ANCIENT[d] ? 0 : /[A-Za-z]/.test(d) ? 1 : 2);
const web = new Set(read('items.jsonl').map((g) => g.path)), all = read('all.jsonl');
const src = [...all.map((g) => ({ ...g, from: web.has(g.path) ? 'web' : 'xqp', d: g.path.split('/')[1] || g.path.split('/')[0], result: g.result === '1-0' ? 'w' : g.result === '0-1' ? 'b' : g.result ? 'd' : '' })),
  ...Array.from({ length: 12 }, (_, i) => read(`v${i}.jsonl`)).flat().map((g) => ({ ...g, from: 'vct' })), ...uci()];
src.sort((a, b) => (a.from === 'web' ? -1 : 0) - (b.from === 'web' ? -1 : 0) || RANK(a.d) - RANK(b.d) || b.branches - a.branches);
const seen = new Set(), spot = new Set(), out = [], stat = {}; let dup = 0;
for (const g of src) {
  g.line = line(g.tree); const [k, p] = keys(g), full = g.fen.startsWith(START);
  if (seen.has(k)) { dup++; continue; } seen.add(k);
  if (!full) { if (spot.has(p)) { dup++; continue; } spot.add(p); }
  if (g.from === 'web') continue; // đã có trên trang
  let topic, name = '';
  const pos = R.parseFen(g.fen), men = pos.board.filter(Boolean).length, folder = g.d || '';
  if (ANCIENT[folder] && !full) topic = ['book', ANCIENT[folder]];
  else if (full) { if (g.line.length < 12) continue; topic = ['open', T.opening(g.line)]; }
  else if (men >= 28 && pos.board.filter((x) => x && x < 'a').length !== pos.board.filter((x) => x && x > 'a').length && g.line.length > 16) topic = ['open', 'Ván chấp quân'];
  else {
    let end = pos; g.line.forEach((u) => { end = R.apply(end, R.fromUci(u)); });
    const mated = !R.legalMoves(end).length && R.inCheck(end, end.turn) && end.turn !== pos.turn;
    if (g.sec === 'mid-games' || /中局|实战中局/.test(g.path || '') || men > 22) topic = ['mid', /弃车|献车|弃车绝杀/.test(folder) ? 'Thí xe' : /弃马/.test(folder) ? 'Thí mã' : /弃炮/.test(folder) ? 'Thí pháo' : /弃兵/.test(folder) ? 'Thí tốt' : /弃仕|弃相/.test(folder) ? 'Thí sĩ tượng' : /弃|Khi-Tu/.test(folder) ? 'Phối hợp thí quân' : /夺子/.test(folder) ? 'Đòn bắt quân' : mated ? 'Trung cuộc kết thúc bằng chiếu bí' : 'Diệu thủ và chiến thuật'];
    else if (mated && g.line.length <= 41) {
      const [f2, l2] = pos.turn === 'w' ? [g.fen, g.line] : swap(g.fen, g.line);
      let tags = ''; try { tags = T.classify(f2, l2).tags; } catch { /* không nhận ra đòn */ }
      const main = ['h', 't', 'n', 'q', 'd', 'i', 'm', 'x', 'b', 's', 'l'].find((x) => tags.includes(x));
      topic = ['mate', main ? T.THEMES[main][0] : 'Đòn khác']; g.tags = tags;
    } else if (men <= 14) { const m = material(pos.board, pos.turn); topic = ['end', m.group]; name = m.text; }
    else topic = ['set', g.result === 'd' ? 'Cờ thế hoà' : 'Cờ thế thắng'];
  }
  stat[topic.join(': ')] = (stat[topic.join(': ')] || 0) + 1;
  out.push({ topic, name, d: folder, from: g.from, f: g.f || (g.path || '').split('/').pop(), title: g.title, event: g.event, date: g.date, red: g.red, black: g.black, vn: g.vn, result: g.result, tags: g.tags, fen: g.fen.split(' ').slice(0, 2).join(' '), tree: g.tree, line: g.line, branches: g.branches });
}
fs.writeFileSync(S + '/col.jsonl', out.map((x) => JSON.stringify(x)).join('\n'));
console.log('tổng', src.length, 'trùng', dup, 'mới', out.length); console.log(Object.entries(stat).sort().map(([k, n]) => `${k} ${n}`).join('\n'));
const have = new Set(['pos.txt', 'pos2.txt'].flatMap((f) => fs.readFileSync(`${S}/${f}`, 'utf8').split('\n'))), first = [], later = [];
const add = (list, p) => { const k = R.boardKey(p); if (!have.has(k)) { have.add(k); list.push(k); } };
for (const g of out) { let p = R.parseFen(g.fen + ' - - 0 1'); add(first, p); for (const u of g.line) { p = R.apply(p, R.fromUci(u)); add(first, p); } }
fs.writeFileSync(S + '/pos3.txt', first.join('\n')); console.log('thế cần chấm', first.length);
