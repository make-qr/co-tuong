/* Sinh bởi tools/pack-books.js */
const SHELF = [
 {
  "key": "qt",
  "name": "Quất trung bí: toàn cục",
  "group": "Khai cuộc cổ phổ",
  "about": "Chu Tấn Trinh soạn cuối đời Minh (1632). Sách kinh điển về pháo đầu, thuận pháo, liệt pháo và các ván chấp quân.",
  "count": 51,
  "branches": 489
 },
 {
  "key": "mh",
  "name": "Mai hoa phổ",
  "group": "Khai cuộc cổ phổ",
  "about": "Vương Tái Việt soạn đầu đời Thanh. Nổi tiếng vì chứng minh Bình phong mã chống được Pháo đầu.",
  "count": 31,
  "branches": 464
 },
 {
  "key": "pm",
  "name": "Phản Mai hoa phổ",
  "group": "Khai cuộc cổ phổ",
  "about": "Đáp lại Mai hoa phổ: tìm cách cho Pháo đầu thắng Bình phong mã.",
  "count": 8,
  "branches": 9
 },
 {
  "key": "nm",
  "name": "Ngô thị Mai hoa phổ",
  "group": "Khai cuộc cổ phổ",
  "about": "Bình phong mã đối phó nhiều lối đánh pháo khác nhau.",
  "count": 9,
  "branches": 59
 },
 {
  "key": "mt",
  "name": "Mai hoa tuyền",
  "group": "Khai cuộc cổ phổ",
  "about": "Đồng Thánh Công soạn đời Thanh, gồm ba quyển, nhiều thế uyên ương mã và chấp quân.",
  "count": 50,
  "branches": 175
 },
 {
  "key": "mb",
  "name": "Mai hoa biến pháp phổ",
  "group": "Khai cuộc cổ phổ",
  "about": "Các biến mở rộng của dòng Mai hoa phổ.",
  "count": 29,
  "branches": 353
 },
 {
  "key": "sb",
  "name": "Sùng bản đường Mai hoa phổ",
  "group": "Khai cuộc cổ phổ",
  "about": "Bản Mai hoa phổ chép tay đời Thanh, có cả phần được đi trước và nhường đi trước.",
  "count": 20,
  "branches": 87
 },
 {
  "key": "kb",
  "name": "Kim bằng thập bát biến",
  "group": "Khai cuộc cổ phổ",
  "about": "Phổ khai cuộc đời Minh: các ván được tiên, nhường tiên, chấp mã.",
  "count": 51,
  "branches": 403
 },
 {
  "key": "tx",
  "name": "Tự xuất động lai vô địch thủ",
  "group": "Khai cuộc cổ phổ",
  "about": "Phổ của Thuần Dương đạo nhân, bảy chữ là bảy lối pháo, mỗi lối năm ván ngắn và sắc.",
  "count": 35,
  "branches": 0
 },
 {
  "key": "tl",
  "name": "Thao lược nguyên cơ và Sự lâm quảng ký",
  "group": "Khai cuộc cổ phổ",
  "about": "Những ván khai cuộc xưa nhất còn lại, có ván từ đời Tống.",
  "count": 7,
  "branches": 20
 },
 {
  "key": "ma",
  "name": "Ván hay tuyển chọn",
  "group": "Danh cục",
  "about": "Những ván có đòn phối hợp đẹp và ít sai sót nhất, chọn bằng cách cho Pikafish chấm từng nước.",
  "count": 150,
  "first": 150
 },
 {
  "key": "ma",
  "name": "Hồ Vinh Hoa",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Hồ Vinh Hoa tham gia.",
  "count": 351,
  "player": "Hồ Vinh Hoa"
 },
 {
  "key": "ma",
  "name": "Từ Thiên Hồng",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Từ Thiên Hồng tham gia.",
  "count": 134,
  "player": "Từ Thiên Hồng"
 },
 {
  "key": "ma",
  "name": "Vương Gia Lương",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Vương Gia Lương tham gia.",
  "count": 81,
  "player": "Vương Gia Lương"
 },
 {
  "key": "ma",
  "name": "Đào Hán Minh",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Đào Hán Minh tham gia.",
  "count": 73,
  "player": "Đào Hán Minh"
 },
 {
  "key": "ma",
  "name": "Lữ Khâm",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Lữ Khâm tham gia.",
  "count": 57,
  "player": "Lữ Khâm"
 },
 {
  "key": "ma",
  "name": "Liễu Đại Hoa",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Liễu Đại Hoa tham gia.",
  "count": 53,
  "player": "Liễu Đại Hoa"
 },
 {
  "key": "ma",
  "name": "Vu Ấu Hoa",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Vu Ấu Hoa tham gia.",
  "count": 49,
  "player": "Vu Ấu Hoa"
 },
 {
  "key": "ma",
  "name": "Lưu Điện Trung",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Lưu Điện Trung tham gia.",
  "count": 48,
  "player": "Lưu Điện Trung"
 },
 {
  "key": "ma",
  "name": "Lý Lai Quần",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Lý Lai Quần tham gia.",
  "count": 46,
  "player": "Lý Lai Quần"
 },
 {
  "key": "ma",
  "name": "Vương Lâm Na",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Vương Lâm Na tham gia.",
  "count": 38,
  "player": "Vương Lâm Na"
 },
 {
  "key": "ma",
  "name": "Vương Bân",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Vương Bân tham gia.",
  "count": 34,
  "player": "Vương Bân"
 },
 {
  "key": "ma",
  "name": "Triệu Quốc Vinh",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Triệu Quốc Vinh tham gia.",
  "count": 32,
  "player": "Triệu Quốc Vinh"
 },
 {
  "key": "ma",
  "name": "Hứa Ngân Xuyên",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Hứa Ngân Xuyên tham gia.",
  "count": 30,
  "player": "Hứa Ngân Xuyên"
 },
 {
  "key": "ma",
  "name": "Vạn Xuân Lâm",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Vạn Xuân Lâm tham gia.",
  "count": 29,
  "player": "Vạn Xuân Lâm"
 },
 {
  "key": "ma",
  "name": "Diêm Văn Thanh",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Diêm Văn Thanh tham gia.",
  "count": 25,
  "player": "Diêm Văn Thanh"
 },
 {
  "key": "ma",
  "name": "Vương Bỉnh Quốc",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Vương Bỉnh Quốc tham gia.",
  "count": 18,
  "player": "Vương Bỉnh Quốc"
 },
 {
  "key": "sd",
  "name": "Thạch Dương di cục và Ngô Thiệu Long tượng kỳ phổ",
  "group": "Ván đấu xưa",
  "about": "Ván đấu thật của các danh thủ đời Thanh.",
  "count": 26,
  "branches": 0
 },
 {
  "key": "lh",
  "name": "Lâm Hưng Vinh di cục",
  "group": "Ván đấu xưa",
  "about": "Các ván của Lâm Dịch Tiên và danh thủ cùng thời.",
  "count": 14,
  "branches": 1
 },
 {
  "key": "cd",
  "name": "Cận đại quốc thủ danh cục",
  "group": "Ván đấu xưa",
  "about": "Ván của Chu Đức Dụ, Chung Trân, Lý Khánh Toàn và các quốc thủ nửa đầu thế kỷ 20.",
  "count": 95,
  "branches": 0
 },
 {
  "key": "td",
  "name": "Thích tình nhã thú",
  "group": "Cờ thế cổ phổ",
  "about": "Từ Chi soạn năm 1570, 550 thế cờ. Bộ sưu tập cờ thế lớn và nổi tiếng nhất đời Minh.",
  "count": 549,
  "branches": 0
 },
 {
  "key": "lk",
  "name": "Lạn kha thần cơ",
  "group": "Cờ thế cổ phổ",
  "about": "Vu Quốc Trụ soạn đời Thanh, gồm nhiều thế thắng và hoà tinh xảo.",
  "count": 251,
  "branches": 0
 },
 {
  "key": "dg",
  "name": "Cờ thế giang hồ",
  "group": "Cờ thế cổ phổ",
  "about": "Bát đại danh cục như Thất tinh tụ hội, Dã mã thao điền, Thiên lý độc hành. Nhiều biến và rất khó.",
  "count": 60,
  "branches": 1783
 },
 {
  "key": "qc",
  "name": "Quất trung bí: tàn cuộc",
  "group": "Tàn cuộc cổ phổ",
  "about": "Phần tàn cuộc thực dụng của Quất trung bí: ít quân, dễ gặp trong ván thật.",
  "count": 128,
  "branches": 86
 }
];
