/* Danh mục sách và ván cờ lấy từ kho xqf, tên tiếng Việt. web: đăng lên trang; còn lại chỉ dùng trên máy. */
const fs = require('fs');
// [mã, tên, nhóm, giới thiệu, thư mục, tuỳ chọn]
const WEB = [
  ['qt', 'Quất trung bí: toàn cục', 'Khai cuộc cổ phổ', 'Chu Tấn Trinh soạn cuối đời Minh (1632). Sách kinh điển về pháo đầu, thuận pháo, liệt pháo và các ván chấp quân.', ['全局/橘中秘/得先', '全局/橘中秘/让先', '全局/橘中秘/让左马', '全局/橘中秘/让双马']],
  ['qc', 'Quất trung bí: tàn cuộc', 'Tàn cuộc cổ phổ', 'Phần tàn cuộc thực dụng của Quất trung bí: ít quân, dễ gặp trong ván thật.', ['全局/橘中秘/桔中秘残局谱']],
  ['mh', 'Mai hoa phổ', 'Khai cuộc cổ phổ', 'Vương Tái Việt soạn đầu đời Thanh. Nổi tiếng vì chứng minh Bình phong mã chống được Pháo đầu.', ['全局/梅花谱/屏风马破当头炮', '全局/梅花谱/顺炮直车破横车', '全局/梅花谱/顺炮横车破直车', '全局/梅花谱/列手炮', '全局/梅花谱/当头炮破过宫炮', '全局/梅花谱/当头炮破转角马']],
  ['pm', 'Phản Mai hoa phổ', 'Khai cuộc cổ phổ', 'Đáp lại Mai hoa phổ: tìm cách cho Pháo đầu thắng Bình phong mã.', ['全局/反梅花谱']],
  ['nm', 'Ngô thị Mai hoa phổ', 'Khai cuộc cổ phổ', 'Bình phong mã đối phó nhiều lối đánh pháo khác nhau.', ['全局/吴氏梅花谱', '全局/无双品梅花谱']],
  ['mt', 'Mai hoa tuyền', 'Khai cuộc cổ phổ', 'Đồng Thánh Công soạn đời Thanh, gồm ba quyển, nhiều thế uyên ương mã và chấp quân.', ['全局/梅花泉/上卷', '全局/梅花泉/中卷', '全局/梅花泉/下卷']],
  ['mb', 'Mai hoa biến pháp phổ', 'Khai cuộc cổ phổ', 'Các biến mở rộng của dòng Mai hoa phổ.', ['全局/梅花变法谱', '全局/善庆堂重订梅花变/得先', '全局/善庆堂重订梅花变/让先', '全局/善庆堂重订梅花变/杂局']],
  ['sb', 'Sùng bản đường Mai hoa phổ', 'Khai cuộc cổ phổ', 'Bản Mai hoa phổ chép tay đời Thanh, có cả phần được đi trước và nhường đi trước.', ['全局/崇本堂梅花谱/得先', '全局/崇本堂梅花谱/让先']],
  ['kb', 'Kim bằng thập bát biến', 'Khai cuộc cổ phổ', 'Phổ khai cuộc đời Minh: các ván được tiên, nhường tiên, chấp mã.', ['全局/金鹏十八变/得先', '全局/金鹏十八变/让先', '全局/金鹏十八变/让左马', '全局/金鹏十八变/让双马']],
  ['tx', 'Tự xuất động lai vô địch thủ', 'Khai cuộc cổ phổ', 'Phổ của Thuần Dương đạo nhân, bảy chữ là bảy lối pháo, mỗi lối năm ván ngắn và sắc.', [1, 2, 3, 4, 5, 6, 7].map((n) => n)],
  ['tl', 'Thao lược nguyên cơ và Sự lâm quảng ký', 'Khai cuộc cổ phổ', 'Những ván khai cuộc xưa nhất còn lại, có ván từ đời Tống.', ['全局/韬略元机', '全局/事林广记（总2局）']],
  ['td', 'Thích tình nhã thú', 'Cờ thế cổ phổ', 'Từ Chi soạn năm 1570, 550 thế cờ. Bộ sưu tập cờ thế lớn và nổi tiếng nhất đời Minh.', ['卷一', '卷二', '卷三', '卷四', '卷五', '卷六'].map((k) => '残局/适情雅趣/适情雅趣550局全本[徐家亮诠注本]/' + k), { main: true }],
  ['lk', 'Lạn kha thần cơ', 'Cờ thế cổ phổ', 'Vu Quốc Trụ soạn đời Thanh, gồm nhiều thế thắng và hoà tinh xảo.', ['残局/烂柯神机']],
  ['dg', 'Cờ thế giang hồ', 'Cờ thế cổ phổ', 'Bát đại danh cục như Thất tinh tụ hội, Dã mã thao điền, Thiên lý độc hành. Nhiều biến và rất khó.', ['残局/江湖八大排局/七星聚会', '残局/江湖八大排局/野马操田', '残局/江湖八大排局/带子入朝', '残局/江湖八大排局/大九连环', '残局/江湖八大排局/小征东', '残局/江湖八大排局/征西', '残局/江湖八大排局/火烧连营', '残局/江湖八大排局/炮炸两狼关', '残局/四大名局', '残局/蕉窗逸品']],
  ['sd', 'Thạch Dương di cục và Ngô Thiệu Long tượng kỳ phổ', 'Ván đấu xưa', 'Ván đấu thật của các danh thủ đời Thanh.', ['全局/石杨遗局', '全局/吴绍龙象棋谱']],
  ['lh', 'Lâm Hưng Vinh di cục', 'Ván đấu xưa', 'Các ván của Lâm Dịch Tiên và danh thủ cùng thời.', ['全局/林兴荣遗局']],
  ['cd', 'Cận đại quốc thủ danh cục', 'Ván đấu xưa', 'Ván của Chu Đức Dụ, Chung Trân, Lý Khánh Toàn và các quốc thủ nửa đầu thế kỷ 20.', ['近代国手名局'], { people: true }],
];
// Ván hiện đại: chỉ lấy biên bản nước đi, chọn ván hay bằng engine.
const MASTER = [/^大师专集\//, /^比赛对局\//];
const SEVEN = ['1“自”字 信手炮', '2“出”字 列手炮', '3“洞”字 入手炮', '4“来”字 顺手炮', '5“无”字 袖手炮', '6“敌”字 出手炮', '7“手”字 应手炮'];
WEB.find((b) => b[0] === 'tx')[4] = SEVEN.map((s) => `全局/自出洞来无敌手/${s} （共五局）`);

/* ---- Dịch tên ---- */
const PHRASE = {
  难和: 'khó hoà', 双高卒: 'hai tốt cao', 双低卒: 'hai tốt thấp', 高卒: 'tốt cao', 低卒: 'tốt thấp', 双低兵: 'hai tốt thấp', 例胜: 'chắc thắng', 例和: 'chắc hoà', 巧胜: 'khéo thắng', 巧和: 'khéo hoà', 必胜: 'tất thắng', 必和: 'tất hoà', 难胜: 'khó thắng', 一车: 'một xe', 多卒: 'nhiều tốt', 多兵: 'nhiều tốt', 单车: 'một xe',
  当头炮: 'pháo đầu', 中炮: 'trung pháo', 屏风马: 'bình phong mã', 反宫马: 'phản cung mã', 单提马: 'đơn đề mã', 顺手炮: 'thuận pháo', 顺炮: 'thuận pháo', 大列手炮: 'đại liệt pháo', 小列手炮: 'tiểu liệt pháo', 半途列炮: 'bán đồ liệt pháo', 列手炮: 'liệt pháo', 列炮: 'liệt pháo',
  直车: 'xe dọc', 横车: 'xe ngang', 双直车: 'hai xe dọc', 过河车: 'xe qua sông', 巡河车: 'xe tuần hà', 巡河炮: 'pháo tuần hà', 过河炮: 'pháo qua sông', 过宫炮: 'quá cung pháo', 士角炮: 'sĩ giác pháo', 仕角炮: 'sĩ giác pháo', 金钩炮: 'kim câu pháo', 五六炮: 'ngũ lục pháo', 五七炮: 'ngũ thất pháo', 五八炮: 'ngũ bát pháo', 五九炮: 'ngũ cửu pháo', 五六七炮: 'ngũ lục thất pháo',
  仙人指路: 'tiên nhân chỉ lộ', 飞相局: 'phi tượng cục', 飞相: 'phi tượng', 起马局: 'khởi mã cục', 起马: 'khởi mã', 对兵局: 'đối binh cục', 进兵局: 'tiến tốt', 卒底炮: 'tốt để pháo', 鸳鸯炮: 'uyên ương pháo', 鸳鸯马: 'uyên ương mã', 三步虎: 'tam bộ hổ', 盘头马: 'bàn đầu mã', 夹马炮: 'giáp mã pháo', 转角马: 'chuyển giác mã', 拐角马: 'quải giác mã', 边马: 'mã biên', 缠角马: 'triền giác mã', 穿宫马: 'xuyên cung mã', 右叠炮: 'hữu điệp pháo', 左叠炮: 'tả điệp pháo', 敛炮: 'liễm pháo', 袖手炮: 'tụ thủ pháo', 应手炮: 'ứng thủ pháo', 信手炮: 'tín thủ pháo', 入手炮: 'nhập thủ pháo', 出手炮: 'xuất thủ pháo',
  平炮兑车: 'bình pháo đổi xe', 平炮: 'bình pháo', 兑车: 'đổi xe', 兑炮: 'đổi pháo', 兑马: 'đổi mã', 兑兵: 'đổi tốt', 弃马: 'bỏ mã', 弃车: 'bỏ xe', 弃炮: 'bỏ pháo', 弃子: 'bỏ quân', 压马: 'đè mã', 捉马: 'bắt mã', 捉车: 'bắt xe', 活捉车: 'bắt sống xe', 抢先: 'cướp tiên', 夺先: 'đoạt tiên', 争先: 'tranh tiên', 得先: 'được tiên', 让先: 'nhường tiên', 饶先: 'nhường tiên', 让左马: 'chấp mã trái', 让右马: 'chấp mã phải', 让双马: 'chấp hai mã', 让双先: 'chấp hai nước', 饶双先: 'chấp hai nước', 让三先: 'chấp ba nước', 让单先: 'chấp một nước', 饶右炮: 'chấp pháo phải',
  中兵: 'tốt đầu', 中卒: 'tốt đầu', 七兵: 'tốt 7', 过河: 'qua sông', 河口: 'bờ sông', 守河: 'giữ sông', 巡河: 'tuần hà', 沉炮: 'pháo chìm', 先上马: 'lên mã trước', 上马: 'lên mã', 出车: 'ra xe', 进兵: 'tiến tốt', 进卒: 'tiến tốt', 吃卒: 'ăn tốt', 去卒: 'ăn tốt', 去兵: 'ăn tốt', 打象: 'bắn tượng', 去象: 'ăn tượng', 打车: 'bắn xe', 取马: 'bắt mã', 换士: 'đổi sĩ', 移中: 'vào giữa', 不: 'không', 他: 'đối phương',
  双低兵: 'hai tốt thấp', 双高兵: 'hai tốt cao', 高低兵: 'tốt cao tốt thấp', 高兵: 'tốt cao', 低兵: 'tốt thấp', 底兵: 'tốt lụt', 双车: 'hai xe', 双炮: 'hai pháo', 双马: 'hai mã', 双士: 'hai sĩ', 双仕: 'hai sĩ', 双象: 'hai tượng', 双相: 'hai tượng', 双卒: 'hai tốt', 双兵: 'hai tốt', 三卒: 'ba tốt', 三兵: 'ba tốt', 单车: 'một xe', 单士: 'một sĩ', 单象: 'một tượng', 士象全: 'đủ sĩ tượng', 仕相全: 'đủ sĩ tượng',
  右车: 'xe phải', 左车: 'xe trái', 右马: 'mã phải', 左马: 'mã trái', 右炮: 'pháo phải', 左炮: 'pháo trái', 右士: 'sĩ phải', 左士: 'sĩ trái', 士象: 'sĩ tượng', 破象局: 'phá tượng cục', 象局: 'tượng cục', 转角马象局: 'chuyển giác mã tượng cục', 夺先局: 'đoạt tiên', 对攻: 'đối công', 两头蛇: 'lưỡng đầu xà', 挺卒: 'tiến tốt', 挺兵: 'tiến tốt', 骑河: 'kỵ hà', 士角: 'sĩ giác', 软: 'nhuyễn', 当头: 'pháo đầu', 起着: 'mở đầu', 收: 'thu', 追: 'đuổi', 连: 'liên', 三路马: 'mã lộ 3', 打: 'đánh',
  退而复进: 'lùi rồi lại tiến', 尾随: 'bám đuôi', 拦河: 'chặn sông', 歇兵: 'nghỉ tốt', 上右马: 'lên mã phải', 上左马: 'lên mã trái', 上右士: 'lên sĩ phải', 上左士: 'lên sĩ trái', 上士: 'lên sĩ', 右横左直车: 'xe ngang phải, xe dọc trái', 兑: 'đổi', 挺: 'tiến', 再: 'lại', 弃: 'bỏ', 去: 'bỏ', 贪: 'tham', 吃: 'ăn', 上: 'lên', 诱: 'dụ', 捉: 'bắt', 过: 'qua', 守: 'giữ', 夹: 'kẹp', 夺: 'đoạt', 直: 'dọc', 横: 'ngang', 两: 'hai', 上卷: 'quyển thượng', 中卷: 'quyển trung', 下卷: 'quyển hạ', 让子局: 'ván chấp quân', 杂局: 'ván khác',
  破: 'phá', 对: 'đối', 攻: 'đánh', 胜: 'thắng', 和: 'và', 抵: 'chống', 右: 'phải', 左: 'trái', 车: 'xe', 马: 'mã', 炮: 'pháo', 兵: 'tốt', 卒: 'tốt', 士: 'sĩ', 仕: 'sĩ', 象: 'tượng', 相: 'tượng', 将: 'tướng', 帅: 'tướng', 双: 'song', 单: 'đơn', 局: 'cục', 高: 'cao', 低: 'thấp', 法: 'pháp', 补: 'bổ', 后: 'sau', 用: 'dùng', 变: 'biến', 着: 'nước', 进: 'tiến', 退: 'thoái', 平: 'bình', 路: 'lộ', 借: 'mượn', 使: 'dùng',
};
const PLACES = '浦东新区|浦东|开滦|中华台北|中国台湾|中国香港|中国澳门|新加坡|马来西亚|西马|东马|菲律宾|越南|泰国|美国|加拿大|法国|英国|德国|日本|澳大利亚|印尼|文莱|柬埔寨|黑龙江|内蒙古|中国|中华|台湾|台北|香港|澳门|北京|上海|天津|重庆|河北|山西|辽宁|吉林|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|广西|海南|四川|贵州|云南|陕西|甘肃|青海|宁夏|新疆|西藏|沈阳|大连|广州|深圳|杭州|南京|武汉|成都|厦门|哈尔滨|长春|石家庄|火车头|煤矿|机电|农协|邮电|银荔|金环|铁路|林业|邮政|郵電|石油|解放军|纺织|建设|轻工|八一'.split('|');
let table = null;
function load(file) { table = {}; for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n/)) { const [k, v] = l.split('='); if (k && v) table[k] = v.split(/[,/;]/)[0].trim().toLowerCase(); }
  Object.assign(table, { 吕: 'lữ', 广: 'quảng', 将: 'tướng', 机: 'cơ', 李: 'lý', 卜: 'bốc', 蒋: 'tưởng', 聂: 'nhiếp', 汤: 'thang', 黎: 'lê', 杨: 'dương', 赵: 'triệu', 柳: 'liễu', 荣: 'vinh', 华: 'hoa', 许: 'hứa', 银: 'ngân', 川: 'xuyên', 钦: 'khâm', 陶: 'đào', 汉: 'hán', 明: 'minh', 徐: 'từ', 天: 'thiên', 红: 'hồng', 于: 'vu', 璘: 'lân', 官: 'quan', 任: 'nhậm', 沈: 'thẩm', 傅: 'phó', 光: 'quang', 曾: 'tăng', 行: 'hành', 长: 'trường', 重: 'trọng', 朝: 'triều', 乐: 'lạc', 降: 'hàng', 少: 'thiếu', 解: 'giải', 相: 'tương', 盖: 'cái', 诸: 'chư', 葛: 'cát', 娘: 'nương', 蚯: 'khâu', 蚓: 'dẫn', 龙: 'long', 黄: 'hoàng', 张: 'trương', 武: 'vũ', 周: 'chu', 珍: 'trân', 二: 'nhị', 三: 'tam', 四: 'tứ', 七: 'thất', 一: 'nhất' }); }
const missing = new Set();
const hv = (c) => { if (table[c]) return table[c]; missing.add(c); return ''; };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const tidy = (s) => s.replace(/\s+/g, ' ').replace(/ ([,.:)])/g, '$1').replace(/\( /g, '(').trim();
const CJ = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const cn = (s) => (/^\d+$/.test(s) ? Number(s) : s.includes('十') ? (CJ[s.split('十')[0]] || 1) * 10 + (CJ[s.split('十')[1]] || 0) : CJ[s] || 0);

// Tên kỹ thuật: ghép cụm từ khai cuộc rồi mới phiên âm phần còn lại.
function technical(s) {
  let out = '';
  s = s.normalize('NFKC');
  for (let i = 0; i < s.length;) {
    let hit = '';
    for (let n = 5; n > 0 && !hit; n--) if (PHRASE[s.slice(i, i + n)]) hit = s.slice(i, i + n);
    if (hit) { out += ' ' + PHRASE[hit]; i += hit.length; }
    else { out += /\p{Script=Han}/u.test(s[i]) ? ' ' + hv(s[i]) : s[i]; i++; }
  }
  return cap(tidy(out));
}
const poetic = (s) => cap(tidy([...s.normalize('NFKC')].map((c) => (/\p{Script=Han}/u.test(c) ? ' ' + hv(c) : c)).join('')));
const person = (s) => {
  s = s.normalize('NFKC').replace(/\s+/g, '').replace(/[（(].*?[)）]|[-—].*$/g, '');
  for (let k = 0; k < 3; k++) { const p = PLACES.find((x) => s.startsWith(x) && s.length - x.length >= 2); if (p) s = s.slice(p.length); }
  return [...s].map((c) => (/\p{Script=Han}/u.test(c) ? cap(hv(c)) : c)).join(' ').replace(/\s+/g, ' ').trim();
};
// Tên các bộ chỉ để trên máy
const LOCAL = {
  '大师专集/万春林专集': 'Vạn Xuân Lâm', '大师专集/于幼华专集': 'Vu Ấu Hoa', '大师专集/于红木专集': 'Vu Hồng Mộc', '大师专集/刘殿中专集': 'Lưu Điện Trung', '大师专集/吴贵临专集': 'Ngô Quý Lâm', '大师专集/吴陶十局赛': 'Trận mười ván Ngô Quý Lâm – Đào Hán Minh', '大师专集/女子特级大师王琳娜专集': 'Nữ đặc cấp đại sư Vương Lâm Na', '大师专集/孙勇征专集': 'Tôn Dũng Chinh', '大师专集/戴荣光专集': 'Đái Vinh Quang', '大师专集/王嘉良专集': 'Vương Gia Lương', '大师专集/王斌专集': 'Vương Bân', '大师专集/王秉国专集': 'Vương Bỉnh Quốc', '大师专集/胡荣华集': 'Hồ Vinh Hoa', '大师专集/阎文清专集': 'Diêm Văn Thanh',
  '比赛对局/2004将军杯象棋甲级联赛': 'Giải hạng A Trung Quốc 2004', '比赛对局/2004年全国团体赛': 'Giải đồng đội toàn quốc Trung Quốc 2004', '比赛对局/互联星空杯电子竞技大会象棋赛': 'Cúp Hỗ Liên Tinh Không', '比赛对局/全国最佳一盘棋5局': 'Ván cờ hay nhất năm', '比赛对局/冠军赛': 'Giải vô địch', '比赛对局/华山对局棋谱': 'Ván đấu Hoa Sơn', '比赛对局/象甲联赛22轮': 'Giải hạng A, 22 vòng', '比赛对局/越南队访华实录': 'Đội Việt Nam sang Trung Quốc', '比赛对局/雷霆最新五大赛棋谱': 'Năm giải lớn',
  '布局/《马炮争雄》': 'Mã pháo tranh hùng', '布局/中炮': 'Trung pháo', '布局/五六炮对反宫马': 'Ngũ lục pháo đối phản cung mã', '布局/仙人指路布局667作': 'Tiên nhân chỉ lộ', '布局/会珍阁－绿榕桥': 'Hội Trân Các', '布局/其他布局': 'Khai cuộc khác', '布局/列手炮布局': 'Liệt pháo', '布局/列炮纵横谈 黄少龙': 'Liệt pháo tung hoành đàm (Hoàng Thiếu Long)', '布局/单提马横车过宫专辑': 'Đơn đề mã xe ngang', '布局/双炮过河': 'Hai pháo qua sông', '布局/反宫马专集': 'Phản cung mã', '布局/后手布局应对方略': 'Cách đối phó khi đi sau', '布局/士角炮布局': 'Sĩ giác pháo', '布局/布局研究': 'Nghiên cứu khai cuộc', '布局/布局陷阱': 'Bẫy khai cuộc', '布局/流行布局新变探索': 'Biến mới của khai cuộc thịnh hành', '布局/特级大师布局精华': 'Khai cuộc tinh hoa của đặc cấp đại sư', '布局/特级大师的五七炮对屏风马布局': 'Ngũ thất pháo đối bình phong mã', '布局/现代布局精要': 'Khai cuộc hiện đại tinh yếu', '布局/象棋定式与战理': 'Định thức và chiến lý', '布局/象棋定式与战理［顺炮部分］': 'Định thức và chiến lý: thuận pháo', '布局/象棋布局基本战术': 'Chiến thuật cơ bản trong khai cuộc', '布局/象棋布局疑形攻击': 'Tấn công thế khai cuộc lạ', '布局/象棋布局陷阱100局': '100 bẫy khai cuộc', '布局/过宫炮': 'Quá cung pháo', '布局/顺炮全集': 'Thuận pháo toàn tập', '布局/飞相对左中炮': 'Phi tượng đối trung pháo trái', '布局/飞相局': 'Phi tượng cục',
  '全局/奕乘': 'Dịch thừa: ván đấu thời Dân quốc', '全局/胜象棋大师III之法': 'Cách thắng phần mềm Tượng kỳ đại sư', '实战中局夺子取胜技巧150局': '150 thế trung cuộc bắt quân thắng cờ', '让子局': 'Ván chấp quân', '未分类': 'Chưa phân loại',
  '残局/《实用残局窥秘》（郑德丰著）': 'Bí quyết tàn cuộc thực dụng (Trịnh Đức Phong)', '残局/《象棋实用残局》第一集': 'Tàn cuộc thực dụng, tập 1', '残局/《象棋实用残局》第二集': 'Tàn cuộc thực dụng, tập 2', '残局/《象棋绝杀与妙和》（郑德丰、樊文兆、潘煜春编著）': 'Tuyệt sát và diệu hoà', '残局/中国象棋中局妙手300': '300 diệu thủ trung cuộc', '残局/残局': 'Tàn cuộc tổng hợp', '残局/炮卒专集': 'Pháo tốt chuyên đề', '残局/烂柯神机': 'Lạn kha thần cơ (biến khác)', '残局/象局汇存': 'Tượng cục hối tồn', '残局/车马专集': 'Xe mã chuyên đề', '残局/适情雅趣': 'Thích tình nhã thú (bản 360 thế)',
};
// Cổ phổ bổ sung, đăng lên trang: [mã, tên, nhóm, giới thiệu]. Phần chưa tra được năm soạn thì không ghi năm.
const MORE = [
  ['to', 'Thao lược nguyên cơ: toàn cuộc', 'Khai cuộc cổ phổ', 'Các ván trọn vẹn được tiên, nhường tiên trong một phổ lớn đời Thanh.'],
  ['tv', 'Tâm vũ tàn biên', 'Cờ thế cổ phổ', 'Tiết Bính soạn, in năm 1800. Một trong bốn phổ cờ thế lớn đời Thanh.'],
  ['th', 'Trúc hương trai tượng hí phổ', 'Cờ thế cổ phổ', 'Trương Kiều Đống soạn, bản tăng bổ in năm 1817. Rất nhiều biến, được coi là phổ cờ thế tinh vi bậc nhất.'],
  ['tn', 'Thao lược nguyên cơ: tàn cuộc', 'Cờ thế cổ phổ', 'Cùng Tâm vũ tàn biên, Trúc hương trai và Bách cục tượng kỳ phổ hợp thành bốn phổ lớn đời Thanh.'],
  ['bb', 'Bách biến tượng kỳ phổ', 'Cờ thế cổ phổ', 'Phổ cờ thế xưa, tên gọi có nghĩa là trăm lối biến hoá.'],
  ['mn', 'Mộng nhập thần cơ', 'Cờ thế cổ phổ', 'Phổ cờ thế cổ, lưu truyền nhiều đời bằng bản chép tay.'],
  ['tt', 'Tiêu trúc trai và Tiêu song dật phẩm', 'Cờ thế cổ phổ', 'Hai tập cờ thế xưa, phần lớn là thế hoà tinh tế.'],
  ['at', 'Ẩn tú trai tượng hí phổ', 'Cờ thế cổ phổ', 'Tập cờ thế nhỏ, tên các thế lấy từ thơ cổ.'],
  ['gh', 'Giang hồ bách cục', 'Cờ thế cổ phổ', 'Cờ thế bày ở hội chợ, đường phố ngày xưa, thêm bộ Nê mã độ Khang vương.'],
  ['kp', 'Cổ phổ tuyển thêm', 'Cờ thế cổ phổ', 'Các thế lẻ chọn từ nhiều phổ cũ, có ghi đòn chiếu bí chính.'],
  ['zd', 'Chu Đức Dụ tàn cuộc', 'Tàn cuộc cổ phổ', 'Năm mươi tàn cuộc thực dụng của Chu Đức Dụ, danh thủ nửa đầu thế kỷ 20.'],
];
// Tên tiếng Việt của các bộ trong kho cộng đồng, dùng cho phần chỉ để trên máy.
const SOURCE = {
  路边摊前: 'Cờ thế vỉa hè', 'Tuong-Ky-Sat-Tru-Dai-Toan-Ly-Duc-Lam': 'Sát trứ đại toàn (Lý Đức Lâm)', 杀法强化: 'Luyện sát pháp', 杀局宝典: 'Bảo điển sát cục', 残局全书: 'Tàn cuộc toàn thư', 基本杀法: 'Sát pháp cơ bản', 'Tan-Cuc-Thuc-Dung-Do-Canh-Minh': 'Tàn cuộc thực dụng (Đồ Cảnh Minh)', 步步追杀: 'Từng bước truy sát', 胜和定式: 'Định thức thắng hoà', 'Tuong-Ky-Chien-Thuat-Tinh-Tuy': 'Chiến thuật tinh tuý', 残局答疑: 'Giải đáp tàn cuộc', 实战精选: 'Thực chiến tuyển chọn', 中局答疑: 'Giải đáp trung cuộc', 残局手册: 'Sổ tay tàn cuộc', 实残增订: 'Tàn cuộc thực dụng, bản tăng bổ', 残局巧胜: 'Tàn cuộc xảo thắng', 中局精妙战法: 'Chiến pháp trung cuộc tinh diệu', 'Thuc-Chien-Cong-Sat-Ky-Xao': 'Kỹ xảo công sát thực chiến', 排局二百: 'Hai trăm cờ thế', 大师残局: 'Tàn cuộc của đại sư', 残局胜和: 'Tàn cuộc thắng hoà', 残棋妙式: 'Tàn cờ diệu thức', 残局杀技: 'Kỹ thuật sát tàn cuộc', 'Co-Tan-Thuc-Dung': 'Cờ tàn thực dụng', 'Trung-Cuc-Sat-Phap': 'Trung cuộc sát pháp', 残局杀势: 'Thế sát tàn cuộc', 残局基础: 'Tàn cuộc cơ sở', 弃子杀法: 'Sát pháp thí quân', 趣味象棋: 'Cờ tướng thú vị', 马兵攻杀: 'Mã tốt công sát', 实残艺术: 'Nghệ thuật tàn cuộc', 实用残五: 'Tàn cuộc thực dụng, năm tập', 弈海烟波: 'Dịch hải yên ba', 象棋弈理: 'Kỳ lý', 棋题测验: 'Đề kiểm tra', 残局提高: 'Nâng cao tàn cuộc', 中局妙手: 'Diệu thủ trung cuộc', 炮兵攻杀: 'Pháo tốt công sát', 形势判断: 'Phán đoán hình thế', 高残教程: 'Giáo trình tàn cuộc nâng cao', 杀法大全: 'Sát pháp đại toàn', 炮马兵残: 'Tàn cuộc pháo mã tốt', 一百零八: 'Một trăm lẻ tám thế', 官璘残局: 'Tàn cuộc Dương Quan Lân', 东萍网录: 'Cờ thế Đông Bình', 京华棋全: 'Kinh Hoa kỳ toàn', 弃子中局: 'Thí quân trung cuộc', 'Khi-Tu-Thap-Tam-Dao': 'Khí tử thập tam đao', 'Xa-Ma-vs-Xa-Song-Tuong-chuyen-de': 'Chuyên đề xe mã đối xe hai tượng', 'Dao-Tinh-Dat-Thu': 'Đào tình dật thú', 中局全书: 'Trung cuộc toàn thư', 中局快速提高: 'Nâng nhanh trung cuộc', 妙杀巧和: 'Diệu sát xảo hoà', 象棋中局精华: 'Tinh hoa trung cuộc', 'Thi-Xa-Dieu-Phap': 'Khí xa diệu sát', 棋藝残杀: 'Kỳ nghệ tàn sát', 实战中局: 'Trung cuộc thực chiến', 杀法运用: 'Vận dụng sát pháp', 'Dich-Hai-Chinh-Pham': 'Dịch hải chinh phàm', 弃子攻杀: 'Thí quân công sát',
  布局全书: 'Bố cục toàn thư', 象棋布局全书: 'Bố cục toàn thư', 顺炮对局选: 'Thuận pháo tuyển tập', 开局大全: 'Khai cuộc đại toàn', 大师短局集锦: 'Ván ngắn của đại sư', 大师对局: 'Đối cục đại sư', 大师百局: 'Trăm ván đại sư', '刘殿中著-怎样学习布局': 'Học khai cuộc thế nào (Lưu Điện Trung)', 单提马汇编: 'Đơn đề mã tổng hợp', '顺炮全集-(下卷)': 'Thuận pháo toàn tập', 弃子实用: 'Thí quân thực dụng', 梁文斌布局: 'Khai cuộc Lương Văn Bân', '黄少龙-讲布局': 'Hoàng Thiếu Long giảng khai cuộc', '葛维蒲著-开局全局': 'Khai cuộc và toàn cục (Cát Duy Bồ)', 象棋时尚开局诀窍: 'Bí quyết khai cuộc thịnh hành', 布局妙手: 'Diệu thủ khai cuộc', 布局点穴: 'Điểm huyệt khai cuộc', 布局探究: 'Tìm hiểu khai cuộc', 起马开局谱: 'Khởi mã khai cuộc phổ', 布局陷井: 'Cạm bẫy khai cuộc', 象棋布局疑难问题解答: 'Giải đáp khó khai cuộc', '黄少龙-象棋开局快速提高捷径': 'Nâng nhanh khai cuộc (Hoàng Thiếu Long)', 中局妙弃: 'Thí quân diệu kỳ', 转角马专辑: 'Chuyển giác mã', 名谱选注: 'Danh phổ tuyển chú', 实战象棋开局: 'Khai cuộc thực chiến', 成名局谱: 'Ván thành danh', 布局骗着与对策: 'Nước lừa và cách đối phó', 列炮对局选: 'Liệt pháo tuyển tập', 流行布局图例细解: 'Khai cuộc thịnh hành có hình', 单霞丽讲棋: 'Đơn Hà Lệ giảng cờ', 杨官璘开局: 'Khai cuộc Dương Quan Lân', 象棋精深探秘: 'Khám phá chiều sâu',
};
module.exports = { LOCAL, WEB, MORE, SOURCE, MASTER, load, technical, poetic, person, cn, missing };
