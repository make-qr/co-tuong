/* node tools/make-path.js   Sinh js/path.js: lộ trình học từ đầu, mỗi chặng là danh sách mã bài đã có trong kho. */
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..');
const T = require('../js/themes.js'), R = require('../js/rules.js'), LIB = require('../js/library.js'), STARTER = require('../js/starter.js');
const { LESSONS, CATALOG } = new Function(fs.readFileSync(dir + '/js/lessons.js', 'utf8').replace(/if \(typeof module[^]*$/, '') + fs.readFileSync(dir + '/js/catalog.js', 'utf8') + ';return {LESSONS,CATALOG}')();
const puzzles = [1, 2, 3, 4, 5].map((n) => fs.readFileSync(`${dir}/data/bai-${n}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => T.parse(l, n)));
const book = (k) => fs.readFileSync(`${dir}/data/sach/${k}.txt`, 'utf8').split('\n').filter(Boolean).map((l) => { const [name, sub, f, res, tree] = l.split('|'); let t = tree; while (/\(/.test(t)) t = t.replace(/\([^()]*\)/g, ''); return { id: T.bookId(k, f, tree), name, f, res, len: t.split(' ').filter(Boolean).length, branches: (tree.match(/\(/g) || []).length }; });
const used = new Set(), take = (list, n) => { const out = []; for (const x of list) { if (out.length >= n) break; if (used.has(x.id)) continue; used.add(x.id); out.push(x.id); } return out; };
const every = (list, n) => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0).slice(0, n);
const kinds = Object.keys(T.THEMES).filter((k) => CATALOG.themes[k].demo);
// Mỗi đòn: một bài giảng rồi bốn bài dễ cùng đòn để làm ngay.
const mates = kinds.flatMap((k) => ['d-' + k, ...take([...puzzles[0], ...puzzles[1]].filter((p) => p.tags.includes(k)).sort((a, b) => a.rating - b.rating), 4)]);
const seq = (list) => list.sort((a, b) => a.len - b.len);
const PATH = [
  { name: 'Làm quen', about: 'Cách đi từng quân, đọc ký hiệu, giá trị quân, chiếu và chiếu bí.', ids: STARTER.map((s) => s.id) },
  { name: 'Các đòn chiếu bí', about: 'Mỗi đòn một bài giảng, làm ngay bốn bài cùng đòn cho nhớ.', ids: mates },
  { name: 'Tàn cuộc cần thuộc', about: 'Thế thắng và thế hoà cơ bản, rồi tới tàn cuộc thực dụng trong Quất trung bí.', ids: [...LIB.basics.map((b) => 'b-' + T.idOf(b.fen)), ...take(seq(book('qc').filter((x) => x.f.endsWith('w') && x.res)), 40)] },
  { name: 'Khai cuộc nền tảng', about: 'Sáu khai cuộc hay gặp, bản đồ những nước danh thủ hay đi, rồi ván mẫu trong Quất trung bí và Mai hoa phổ.', ids: [...LESSONS.openings.map((_, i) => 'o-' + i), ...take(book('bd').filter((x) => /^(Thuận pháo|Trung pháo xe qua sông|Trung pháo đối phản cung|Tiên nhân chỉ lộ đối|Đối binh|Phi tượng)/.test(x.name)), 6), ...take(every(book('qt'), 16), 16), ...take(every(book('mh'), 14), 14)] },
  { name: 'Phối hợp tấn công', about: 'Bài ba, bốn nước, xen với các thế nổi tiếng trong Thích tình nhã thú.', ids: (() => { const a = take(every(puzzles[2], 60), 60), b = take(seq(book('td').filter((x) => x.res === 'w')), 40); return a.flatMap((x, i) => (i % 3 === 2 && b[(i - 2) / 3] ? [x, b[(i - 2) / 3]] : [x])).concat(b.slice(20)); })() },
  { name: 'Chớp thời cơ ở trung cuộc', about: 'Đối phương vừa đi sai, bạn tìm nước tận dụng. Rút từ ván thật của danh thủ.', ids: (() => { const k = ['m4', 'm3', 'm2', 'm1'].map((f) => take(every(book(f), 20), 20)); return k[0].flatMap((_, i) => k.map((x) => x[i]).filter(Boolean)); })() },
  { name: 'Ép ưu thế ở tàn cuộc', about: 'Danh thủ biến ưu thế nhỏ thành thắng khi còn ít quân. Nên xem một lượt rồi đoán nước.', ids: ['e1', 'e2', 'e5', 'e6', 'e7', 'e8'].flatMap((f) => take(every(book(f), 6), 6)) },
  { name: 'Học từ ván của danh thủ', about: 'Xem hoặc đoán từng nước, chú ý bước ngoặt của mỗi ván.', ids: take(book('ma'), 60) },
  { name: 'Thử thách', about: 'Chiếu bí từ năm nước trở lên, xen thế khó trong cổ phổ.', ids: [...take(every(puzzles[3], 40), 40), ...take(every(puzzles[4], 30), 30), ...take(book('lk').filter((x) => x.res === 'w').sort((a, b) => a.len - b.len), 30)] },
];
fs.writeFileSync(dir + '/js/path.js', '/* Sinh bởi tools/make-path.js */\nconst PATH = ' + JSON.stringify(PATH, null, 0).replace(/\{"name"/g, '\n{"name"') + ';\nif (typeof module !== \'undefined\') module.exports = PATH;\n');
console.log(PATH.map((s) => `${s.name}: ${s.ids.length}`).join('\n'), '\ntổng', PATH.reduce((n, s) => n + s.ids.length, 0));
