/* Sinh bởi tools/pack-books.js và tools/pack-more.js */
const SHELF = [
 {
  "key": "bd",
  "name": "Bản đồ khai cuộc",
  "group": "Khai cuộc theo hệ",
  "about": "Mỗi hệ một bản đồ: danh thủ hay đi nước nào, bao nhiêu ván, ngã rẽ ở đâu.",
  "count": 16,
  "branches": 472,
  "more": 1
 },
 {
  "key": "h1",
  "name": "Thuận pháo",
  "group": "Khai cuộc theo hệ",
  "about": "Hai bên cùng vào pháo đầu cùng chiều. Đánh nhanh, xe dọc đối xe ngang là chủ đề chính.",
  "count": 174,
  "sys": "Thuận pháo",
  "more": 1
 },
 {
  "key": "h2",
  "name": "Liệt pháo",
  "group": "Khai cuộc theo hệ",
  "about": "Hai bên vào pháo đầu ngược chiều, đối công quyết liệt ngay từ đầu.",
  "count": 121,
  "sys": "Liệt pháo",
  "more": 1
 },
 {
  "key": "h3",
  "name": "Trung pháo xe qua sông đối bình phong mã",
  "group": "Khai cuộc theo hệ",
  "about": "Đỏ đưa xe qua sông đè mã. Thế khai cuộc được nghiên cứu nhiều nhất.",
  "count": 562,
  "sys": "Trung pháo xe qua sông đối bình phong mã",
  "more": 1
 },
 {
  "key": "h4",
  "name": "Ngũ thất pháo đối bình phong mã",
  "group": "Khai cuộc theo hệ",
  "about": "Đỏ thêm pháo cột 7 ép mã, giữ thế công lâu dài.",
  "count": 244,
  "sys": "Ngũ thất pháo đối bình phong mã",
  "more": 1
 },
 {
  "key": "h5",
  "name": "Ngũ lục pháo đối bình phong mã",
  "group": "Khai cuộc theo hệ",
  "about": "Đỏ đặt pháo cột 6, ra quân đều hai cánh.",
  "count": 18,
  "sys": "Ngũ lục pháo đối bình phong mã",
  "more": 1
 },
 {
  "key": "h6",
  "name": "Trung pháo đối bình phong mã, các lối khác",
  "group": "Khai cuộc theo hệ",
  "about": "Pháo tuần hà, ngũ cửu, ngũ bát pháo và các lối còn lại.",
  "count": 241,
  "sys": "Trung pháo đối bình phong mã, các lối khác",
  "more": 1
 },
 {
  "key": "h7",
  "name": "Trung pháo đối phản cung mã",
  "group": "Khai cuộc theo hệ",
  "about": "Đen đặt pháo giữa hai mã, phản công linh hoạt.",
  "count": 208,
  "sys": "Trung pháo đối phản cung mã",
  "more": 1
 },
 {
  "key": "h8",
  "name": "Trung pháo đối đơn đề mã",
  "group": "Khai cuộc theo hệ",
  "about": "Đen để một mã biên, lối đỡ cổ nhưng vẫn gặp.",
  "count": 37,
  "sys": "Trung pháo đối đơn đề mã",
  "more": 1
 },
 {
  "key": "h9",
  "name": "Trung pháo đối các lối đỡ khác",
  "group": "Khai cuộc theo hệ",
  "about": "Uyên ương pháo, tam bộ hổ, quy bối pháo và các lối hiếm.",
  "count": 80,
  "sys": "Trung pháo đối các lối đỡ khác",
  "more": 1
 },
 {
  "key": "h10",
  "name": "Tiên nhân chỉ lộ đối tốt để pháo",
  "group": "Khai cuộc theo hệ",
  "about": "Đỏ tiến tốt dò ý, Đen đáp pháo sau tốt.",
  "count": 434,
  "sys": "Tiên nhân chỉ lộ đối tốt để pháo",
  "more": 1
 },
 {
  "key": "h11",
  "name": "Tiên nhân chỉ lộ, các lối khác",
  "group": "Khai cuộc theo hệ",
  "about": "Đỏ tiến tốt, Đen đáp bằng tượng, mã hoặc pháo đầu.",
  "count": 168,
  "sys": "Tiên nhân chỉ lộ, các lối khác",
  "more": 1
 },
 {
  "key": "h12",
  "name": "Đối binh cục",
  "group": "Khai cuộc theo hệ",
  "about": "Hai bên cùng tiến tốt 7, ván cờ xoay quanh mã và nhịp ra quân.",
  "count": 150,
  "sys": "Đối binh cục",
  "more": 1
 },
 {
  "key": "h13",
  "name": "Phi tượng cục",
  "group": "Khai cuộc theo hệ",
  "about": "Đỏ lên tượng trước, vững chắc rồi mới tính công.",
  "count": 335,
  "sys": "Phi tượng cục",
  "more": 1
 },
 {
  "key": "h14",
  "name": "Khởi mã cục",
  "group": "Khai cuộc theo hệ",
  "about": "Đỏ nhảy mã trước, dễ chuyển sang nhiều thế khác.",
  "count": 82,
  "sys": "Khởi mã cục",
  "more": 1
 },
 {
  "key": "h15",
  "name": "Quá cung pháo",
  "group": "Khai cuộc theo hệ",
  "about": "Pháo qua cung sang cánh kia, dồn quân một bên.",
  "count": 69,
  "sys": "Quá cung pháo",
  "more": 1
 },
 {
  "key": "h16",
  "name": "Sĩ giác pháo",
  "group": "Khai cuộc theo hệ",
  "about": "Pháo về góc sĩ, thế trận kín và lâu dài.",
  "count": 34,
  "sys": "Sĩ giác pháo",
  "more": 1
 },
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
  "key": "to",
  "name": "Thao lược nguyên cơ: toàn cuộc",
  "group": "Khai cuộc cổ phổ",
  "about": "Các ván trọn vẹn được tiên, nhường tiên trong một phổ lớn đời Thanh.",
  "count": 67,
  "branches": 0,
  "more": 1
 },
 {
  "key": "m1",
  "name": "Dồn vào thế chiếu bí",
  "group": "Trung cuộc: chớp thời cơ",
  "about": "Đối phương vừa đi sai. Bạn cầm Đỏ, tìm chuỗi nước dẫn tới chiếu bí bắt buộc.",
  "ask": "Đối phương vừa đi sai. Bạn cầm Đỏ, tìm chuỗi nước dẫn tới chiếu bí bắt buộc.",
  "count": 79,
  "more": 1
 },
 {
  "key": "m2",
  "name": "Thí quân đổi lấy ưu thế",
  "group": "Trung cuộc: chớp thời cơ",
  "about": "Bỏ quân trước, lấy lại nhiều hơn sau. Bạn cầm Đỏ, tìm nước bất ngờ.",
  "ask": "Bỏ quân trước, lấy lại nhiều hơn sau. Bạn cầm Đỏ, tìm nước bất ngờ.",
  "count": 99,
  "more": 1
 },
 {
  "key": "m3",
  "name": "Bắt xe",
  "group": "Trung cuộc: chớp thời cơ",
  "about": "Đối phương vừa để hở. Bạn cầm Đỏ, tìm cách bắt được xe.",
  "ask": "Đối phương vừa để hở. Bạn cầm Đỏ, tìm cách bắt được xe.",
  "count": 64,
  "more": 1
 },
 {
  "key": "m4",
  "name": "Bắt mã, bắt pháo",
  "group": "Trung cuộc: chớp thời cơ",
  "about": "Đối phương vừa để hở. Bạn cầm Đỏ, tìm cách bắt được quân.",
  "ask": "Đối phương vừa để hở. Bạn cầm Đỏ, tìm cách bắt được quân.",
  "count": 366,
  "more": 1
 },
 {
  "key": "e1",
  "name": "Tàn cuộc xe",
  "group": "Tàn cuộc trong ván thật",
  "about": "Danh thủ ép ưu thế thành thắng thế nào khi quân mạnh chỉ còn xe.",
  "count": 22,
  "more": 1
 },
 {
  "key": "e2",
  "name": "Tàn cuộc mã, pháo, tốt",
  "group": "Tàn cuộc trong ván thật",
  "about": "Danh thủ ép ưu thế thành thắng thế nào khi quân mạnh chỉ còn một mã, một pháo hoặc toàn tốt.",
  "count": 11,
  "more": 1
 },
 {
  "key": "e5",
  "name": "Tàn cuộc xe mã",
  "group": "Tàn cuộc trong ván thật",
  "about": "Danh thủ ép ưu thế thành thắng thế nào khi quân mạnh chỉ còn xe mã.",
  "count": 111,
  "more": 1
 },
 {
  "key": "e6",
  "name": "Tàn cuộc xe pháo",
  "group": "Tàn cuộc trong ván thật",
  "about": "Danh thủ ép ưu thế thành thắng thế nào khi quân mạnh chỉ còn xe pháo.",
  "count": 114,
  "more": 1
 },
 {
  "key": "e7",
  "name": "Tàn cuộc mã pháo",
  "group": "Tàn cuộc trong ván thật",
  "about": "Danh thủ ép ưu thế thành thắng thế nào khi quân mạnh chỉ còn mã pháo.",
  "count": 71,
  "more": 1
 },
 {
  "key": "e8",
  "name": "Tàn cuộc hai mã, hai pháo, hai xe",
  "group": "Tàn cuộc trong ván thật",
  "about": "Danh thủ ép ưu thế thành thắng thế nào khi quân mạnh chỉ còn một đôi cùng loại.",
  "count": 34,
  "more": 1
 },
 {
  "key": "qc",
  "name": "Quất trung bí: tàn cuộc",
  "group": "Tàn cuộc cổ phổ",
  "about": "Phần tàn cuộc thực dụng của Quất trung bí: ít quân, dễ gặp trong ván thật.",
  "count": 128,
  "branches": 86
 },
 {
  "key": "zd",
  "name": "Chu Đức Dụ tàn cuộc",
  "group": "Tàn cuộc cổ phổ",
  "about": "Năm mươi tàn cuộc thực dụng của Chu Đức Dụ, danh thủ nửa đầu thế kỷ 20.",
  "count": 47,
  "branches": 34,
  "more": 1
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
  "key": "tv",
  "name": "Tâm vũ tàn biên",
  "group": "Cờ thế cổ phổ",
  "about": "Tiết Bính soạn, in năm 1800. Một trong bốn phổ cờ thế lớn đời Thanh.",
  "count": 86,
  "branches": 0,
  "more": 1
 },
 {
  "key": "th",
  "name": "Trúc hương trai tượng hí phổ",
  "group": "Cờ thế cổ phổ",
  "about": "Trương Kiều Đống soạn, bản tăng bổ in năm 1817. Rất nhiều biến, được coi là phổ cờ thế tinh vi bậc nhất.",
  "count": 201,
  "branches": 1745,
  "more": 1
 },
 {
  "key": "tn",
  "name": "Thao lược nguyên cơ: tàn cuộc",
  "group": "Cờ thế cổ phổ",
  "about": "Cùng Tâm vũ tàn biên, Trúc hương trai và Bách cục tượng kỳ phổ hợp thành bốn phổ lớn đời Thanh.",
  "count": 125,
  "branches": 0,
  "more": 1
 },
 {
  "key": "bb",
  "name": "Bách biến tượng kỳ phổ",
  "group": "Cờ thế cổ phổ",
  "about": "Phổ cờ thế xưa, tên gọi có nghĩa là trăm lối biến hoá.",
  "count": 61,
  "branches": 380,
  "more": 1
 },
 {
  "key": "mn",
  "name": "Mộng nhập thần cơ",
  "group": "Cờ thế cổ phổ",
  "about": "Phổ cờ thế cổ, lưu truyền nhiều đời bằng bản chép tay.",
  "count": 115,
  "branches": 95,
  "more": 1
 },
 {
  "key": "tt",
  "name": "Tiêu trúc trai và Tiêu song dật phẩm",
  "group": "Cờ thế cổ phổ",
  "about": "Hai tập cờ thế xưa, phần lớn là thế hoà tinh tế.",
  "count": 67,
  "branches": 0,
  "more": 1
 },
 {
  "key": "at",
  "name": "Ẩn tú trai tượng hí phổ",
  "group": "Cờ thế cổ phổ",
  "about": "Tập cờ thế nhỏ, tên các thế lấy từ thơ cổ.",
  "count": 26,
  "branches": 95,
  "more": 1
 },
 {
  "key": "gh",
  "name": "Giang hồ bách cục",
  "group": "Cờ thế cổ phổ",
  "about": "Cờ thế bày ở hội chợ, đường phố ngày xưa, thêm bộ Nê mã độ Khang vương.",
  "count": 75,
  "branches": 152,
  "more": 1
 },
 {
  "key": "kp",
  "name": "Cổ phổ tuyển thêm",
  "group": "Cờ thế cổ phổ",
  "about": "Các thế lẻ chọn từ nhiều phổ cũ, có ghi đòn chiếu bí chính.",
  "count": 111,
  "branches": 69,
  "more": 1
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
  "count": 349,
  "player": "Hồ Vinh Hoa"
 },
 {
  "key": "ma",
  "name": "Từ Thiên Hồng",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Từ Thiên Hồng tham gia.",
  "count": 135,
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
  "count": 72,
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
  "count": 50,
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
  "name": "Triệu Quốc Vinh",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Triệu Quốc Vinh tham gia.",
  "count": 33,
  "player": "Triệu Quốc Vinh"
 },
 {
  "key": "ma",
  "name": "Vương Bân",
  "group": "Danh cục",
  "about": "Các ván thắng thua rõ ràng có Vương Bân tham gia.",
  "count": 32,
  "player": "Vương Bân"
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
 }
];
