/* node tools/make-path.js   Sinh js/path.js: lộ trình học từ đầu. Chạy sau tools/dedupe.js.
 * Bốn cấp, mỗi cấp gồm các chặng ngắn. Nguyên tắc xếp: học lý thuyết rồi làm ngay; dễ trước khó sau; đan xen đòn chiếu bí, tàn cuộc, khai cuộc,
 * trung cuộc để không học dồn một thứ; cuối mỗi cấp có chặng kiểm tra trộn nhiều đòn, không báo trước tên đòn. */
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..');
const T = require('../js/themes.js'), LIB = require('../js/library.js'), STARTER = require('../js/starter.js');
const { LESSONS } = new Function(fs.readFileSync(dir + '/js/lessons.js', 'utf8').replace(/if \(typeof module[^]*$/, '') + ';return {LESSONS}')();
const puzzles = [1, 2, 3, 4, 5].flatMap((n) => fs.readFileSync(`${dir}/data/bai-${n}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => T.parse(l, n))).sort((a, b) => a.rating - b.rating);
const main = (t) => { t = t.replace(/\?\??[a-i]\d[a-i]\d|#\d+/g, ''); while (/\(/.test(t)) t = t.replace(/\([^()]*\)/g, ' '); return t.match(/[a-i]\d[a-i]\d/g); };
const book = (k) => fs.readFileSync(`${dir}/data/sach/${k}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => { const [name, sub, f, res, tree] = l.split('|'), mv = main(tree); return { id: T.bookId(k, f, tree), name, sub, f, res, len: mv.length, sys: f ? '' : T.opening(mv) }; });
const used = new Set(), take = (list, n) => { const out = []; for (const x of list) { if (out.length >= n) break; if (used.has(x.id)) continue; used.add(x.id); out.push(x.id); } return out; };
const every = (list, n) => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0);
const weave = (...lists) => lists.reduce((m, l) => (l.length > m ? l.length : m), 0) && Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.map((l) => l[i]).filter(Boolean)).flat();
const short = (l) => l.slice().sort((a, b) => a.len - b.len);

const opening = (name) => 'o-' + LESSONS.openings.findIndex((o) => o.name.startsWith(name));
// Một đòn: bài giảng rồi các bài dễ cùng đòn, một nước trước, hai nước sau.
const drill = (k, one, two) => ['d-' + k, ...take(puzzles.filter((p) => p.n === 1 && p.tags.includes(k)), one), ...take(puzzles.filter((p) => p.n === 2 && p.tags.includes(k)), two)];
// Bài kiểm tra: xoay vòng qua các đòn để hai bài liền nhau không cùng một đòn.
const mixed = (n, count) => { const kinds = [...'htmnqdixb'], pool = puzzles.filter((p) => p.n === n && !used.has(p.id)), out = []; for (let i = 0; out.length < count && i < 400; i++) { const x = pool.find((p) => !used.has(p.id) && p.tags.includes(kinds[i % kinds.length])); if (x) out.push(...take([x], 1)); } return out; };
const map = (...names) => take(names.map((n) => book('bd').find((x) => x.name === n)), 9);
const qc = book('qc').filter((x) => x.f.endsWith('w') && x.res), ends = (re, win, draw) => { // mỗi thế một bài (không lấy bản 2, 3 của cùng một thế), thế thắng trước, thế hoà sau
  const seen = new Set(), l = qc.filter((x) => { const n = x.name.replace(/ \(\d+\)$/, ''); return re.test(n) && !seen.has(n) && seen.add(n); });
  return [...take(l.filter((x) => x.res === 'w'), win), ...take(l.filter((x) => x.res === 'd'), draw)];
};
const ma = book('ma'), games = (n, ...sys) => weave(...sys.map((s) => take(ma.filter((x) => x.sys === s), n)));

const COURSE = [
  { name: 'Biết chơi', about: 'Chưa biết gì cũng học được. Xong cấp này bạn chơi trọn một ván đúng luật.' },
  { name: 'Nắm đòn cơ bản', about: 'Nhận ra chín đòn chiếu bí, thuộc các tàn cuộc tối thiểu, biết ra quân.' },
  { name: 'Biết tính nước', about: 'Tính trước ba, bốn nước, biết phế quân, giữ được thế có lợi tới cuối ván.' },
  { name: 'Đánh như danh thủ', about: 'Học từ ván thật và cờ thế: tạo ưu thế, dứt điểm, đánh trọn ván.' },
];
const PATH = [
  [1, 'Luật', 'Cách đi từng quân', 'Bảy quân, mỗi quân một bài ngắn.', () => STARTER.slice(0, 7).map((s) => s.id)],
  [1, 'Luật', 'Ký hiệu, giá trị quân, thắng và thua', 'Đọc được lời bình như "P2-5", biết quân nào đáng giá hơn, biết khi nào hết cờ.', () => STARTER.slice(7).map((s) => s.id)],
  [1, 'Chiếu bí', 'Kết thúc trong một nước', 'Tướng Đen chỉ còn một nước nữa là bí. Tập nhìn ô tướng có thể chạy.', () => take(puzzles.filter((p) => p.n === 1 && p.fen.split(' ')[0].replace(/[\d/]/g, '').length <= 16), 18)],
  [1, 'Khai cuộc', 'Ra quân cho đúng', 'Ba cách mở ván dễ nhớ. Học xong hãy đánh thử với máy cấp 1.', () => [opening('Pháo đầu'), opening('Phi tượng'), opening('Tiên nhân')]],

  [2, 'Chiếu bí', 'Đòn của pháo', 'Mã hậu pháo, trùng pháo, muộn cung. Mỗi đòn một bài giảng rồi làm năm bài.', () => [...drill('h', 3, 2), ...drill('t', 3, 2), ...drill('m', 3, 2)]],
  [2, 'Tàn cuộc', 'Tàn cuộc phải thuộc', 'Mười hai thế thắng, thế hoà mà ván nào cũng có thể gặp.', () => LIB.basics.map((b) => 'b-' + T.idOf(b.fen))],
  [2, 'Chiếu bí', 'Đòn của mã', 'Ngoạ tào mã, quải giác mã, điếu ngư mã.', () => [...drill('n', 2, 3), ...drill('q', 2, 3), ...drill('d', 3, 2)]],
  [2, 'Khai cuộc', 'Thuận pháo, nghịch pháo, khởi mã', 'Ba khai cuộc nữa, kèm bản đồ những nước danh thủ hay đi.', () => [opening('Thuận pháo'), ...map('Thuận pháo'), opening('Nghịch pháo'), ...map('Liệt pháo'), opening('Khởi mã'), ...map('Khởi mã cục')]],
  [2, 'Chiếu bí', 'Đòn của xe và tướng', 'Song xa thác, thiết môn thuyên, bạch diện tướng.', () => [...drill('x', 3, 2), ...drill('i', 1, 4), ...drill('b', 3, 2)]],
  [2, 'Kiểm tra', 'Kiểm tra: tự nhận ra đòn', 'Hai nước, trộn cả chín đòn, không báo trước là đòn gì.', () => mixed(2, 24)],

  [3, 'Chiếu bí', 'Phế quân và nước lặng', 'Bỏ quân để thắng, và nước không chiếu mà không đỡ được.', () => ['d-s', ...take(puzzles.filter((p) => p.n === 2 && p.tags.includes('s')), 8), 'd-l', ...take(puzzles.filter((p) => p.n === 2 && p.tags.includes('l')), 8)]],
  [3, 'Tàn cuộc', 'Tàn cuộc tốt, mã, pháo', 'Từ Quất trung bí: khi nào thắng, khi nào hoà, đi sao cho đúng.', () => [...ends(/^(Hai tốt|Tốt)/, 3, 3), ...ends(/^Mã/, 5, 4), ...ends(/^Pháo/, 7, 3)]],
  [3, 'Chiếu bí', 'Tính trước ba nước', 'Đỏ đi, Đen đỡ, Đỏ đi tiếp. Tập nhìn hết các nước đỡ của Đen.', () => take(puzzles.filter((p) => p.n === 3), 28)],
  [3, 'Khai cuộc', 'Pháo đầu đối bình phong mã, phản cung mã', 'Hệ khai cuộc nhiều người chơi nhất: xem bản đồ rồi xem ván mẫu.', () => [...map('Trung pháo xe qua sông đối bình phong mã', 'Ngũ thất pháo đối bình phong mã', 'Trung pháo đối phản cung mã'), ...games(3, 'Trung pháo xe qua sông đối bình phong mã', 'Ngũ thất pháo đối bình phong mã', 'Trung pháo đối phản cung mã'), ...take(book('mh').filter((x) => /Bình phong/.test(x.sub)), 5)]],
  [3, 'Tàn cuộc', 'Tàn cuộc xe', 'Xe thắng được những gì, và bên yếu giữ hoà thế nào.', () => [...ends(/^Xe (thắng|hoà)/, 8, 7), ...ends(/^Xe (tốt|hai tốt|pháo|mã)/, 8, 5)]],
  [3, 'Trung cuộc', 'Chớp thời cơ: bắt quân', 'Đối phương vừa đi sai trong ván thật. Tìm nước bắt mã, bắt pháo, bắt xe.', () => weave(take(every(short(book('m4')), 16), 14), take(every(short(book('m3')), 12), 10))],
  [3, 'Khai cuộc', 'Tiên nhân chỉ lộ, phi tượng, quá cung pháo', 'Các lối đi mềm, chưa vội va chạm.', () => [...map('Tiên nhân chỉ lộ đối tốt để pháo', 'Đối binh cục', 'Phi tượng cục', 'Quá cung pháo'), ...games(3, 'Tiên nhân chỉ lộ đối tốt để pháo', 'Đối binh cục', 'Phi tượng cục')]],
  [3, 'Kiểm tra', 'Kiểm tra: bốn nước, trộn đòn', 'Khoảng cách từ người biết chơi tới người chơi khá nằm ở đây.', () => mixed(4, 24)],

  [4, 'Trung cuộc', 'Chớp thời cơ: phế quân, dồn chiếu bí', 'Bỏ quân lấy thế, rồi kết thúc. Rút từ ván của danh thủ.', () => weave(take(every(short(book('m2')), 14), 12), take(every(short(book('m1')), 14), 12))],
  [4, 'Ván mẫu', 'Ván mẫu: pháo đầu', 'Xem một lượt, rồi bấm "Tự đoán nước" để tìm từng nước như danh thủ.', () => games(8, 'Trung pháo xe qua sông đối bình phong mã', 'Trung pháo đối phản cung mã', 'Thuận pháo')],
  [4, 'Tàn cuộc', 'Ép ưu thế ở tàn cuộc', 'Hơn một chút thì thắng thế nào. Từ tàn cuộc ít quân tới nhiều quân.', () => ['e2', 'e1', 'e7', 'e5', 'e6', 'e8'].flatMap((f) => take(every(book(f), 6), 6))],
  [4, 'Chiếu bí', 'Tính năm, sáu nước', 'Bài dài. Chưa ra thì bấm Gợi ý, đừng vội xem lời giải.', () => take(every(puzzles.filter((p) => p.n === 5 || p.n === 6), 36), 36)],
  [4, 'Ván mẫu', 'Ván mẫu: tiên nhân chỉ lộ, phi tượng', 'Ván chậm, thắng bằng từng chút lợi thế.', () => games(8, 'Tiên nhân chỉ lộ đối tốt để pháo', 'Phi tượng cục', 'Khởi mã cục')],
  [4, 'Cờ thế', 'Cờ thế nổi tiếng', 'Những thế đẹp và gọn trong Thích tình nhã thú, soạn từ thế kỷ 16.', () => take(short(book('td').filter((x) => x.res === 'w' && x.len >= 5)), 30)],
  [4, 'Kiểm tra', 'Thử thách cuối', 'Bảy, tám nước, xen thế khó trong Lạn kha thần cơ.', () => weave(take(every(puzzles.filter((p) => p.n >= 7), 26), 24), take(short(book('lk').filter((x) => x.res === 'w' && x.len >= 9)), 16))],
].map(([level, kind, name, about, ids]) => ({ level, kind, name, about, ids: ids() }));
// Ba kiểu người học đi lộ trình theo ba thứ tự khác nhau (tên chặng hoặc "cấp N"); chặng không kể ở đây nằm sau nút "Xem thêm".
const at = (name) => { const i = PATH.findIndex((s) => s.name === name); if (i < 0) throw Error('không có chặng ' + name); return i; }, all = (l) => PATH.map((s, i) => (s.level === l ? i : -1)).filter((i) => i >= 0);
const LANES = {
  new: [...all(1), ...all(2), ...all(3), ...all(4)],
  play: [...new Set([at('Chớp thời cơ: bắt quân'), at('Phế quân và nước lặng'), at('Tính trước ba nước'), at('Tàn cuộc tốt, mã, pháo'), ...all(3), ...all(4)])],
  pro: [...new Set([at('Tính năm, sáu nước'), at('Chớp thời cơ: phế quân, dồn chiếu bí'), at('Cờ thế nổi tiếng'), at('Ép ưu thế ở tàn cuộc'), ...all(4)])],
};
fs.writeFileSync(dir + '/js/path.js', '/* Sinh bởi tools/make-path.js */\nconst COURSE = ' + JSON.stringify(COURSE) + ';\nconst PATH = ' + JSON.stringify(PATH).replace(/\{"level"/g, '\n{"level"') + ';\nconst LANES = ' + JSON.stringify(LANES) + ';\nif (typeof module !== \'undefined\') module.exports = Object.assign(PATH, { LANES });\n');
PATH.forEach((s, i) => console.log(`${s.level}.${i + 1} [${s.kind}] ${s.name}: ${s.ids.length}`)); console.log('tổng', PATH.reduce((n, s) => n + s.ids.length, 0), 'lặp', PATH.flatMap((s) => s.ids).length - new Set(PATH.flatMap((s) => s.ids)).size);
