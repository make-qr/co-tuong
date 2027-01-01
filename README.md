# Cờ Tướng

Trang học cờ tướng miễn phí: lộ trình, bài giảng, kho bài tập, cổ phổ và ván danh thủ có lời giải thích từng nước, đánh với Pikafish trong trình duyệt. Toàn bộ bộ bài: [DANH-MUC.md](DANH-MUC.md).

## Chạy trên máy

    bash tools/setup-tts.sh   # chỉ lần đầu: cài giọng đọc
    node server.js

Mở http://localhost:8123.

## Đưa lên mạng

    bash tools/build-site.sh

Tải thư mục `dist/` lên nơi lưu trữ web tĩnh có HTTPS và cho phép file 51 MB (`engine/pikafish.nnue`). `_headers` dùng cho Netlify; nơi không đặt được header thì `sw.js` tự lo. Giọng đọc máy chỉ có ở bản chạy trên máy.

## Cấu trúc

- `index.html` + `js/home.js`, `css/home.css`: trang chủ dạng bài viết, dẫn vào hai trang kia; `hoc.html` + `js/learn.js`: trang học; `play.html` + `js/app.js`: chơi với máy hoặc hai người chung một máy
- Liên kết vào trang học: `hoc.html#bai=<mã bài>` mở một bài, `hoc.html#chang=<số>` mở một chặng của lộ trình; liên kết cũ `index.html#bai=…` tự chuyển sang trang học
- `data/bai-*.txt`, `js/catalog.js`: kho bài tập, sinh bởi `tools/make-puzzles.js` rồi `tools/pack-puzzles.js` (bỏ bài trùng kiểu); `data/bai-cu.txt`: bài đã đăng trước khi lọc, chỉ để mở lại liên kết cũ; `js/themes.js`: nhận diện đòn chiếu bí
- `js/explain.js`: giải thích vì sao đi từng nước, kiểm chứng bằng luật cờ; hàm `gift` nhận ra nước phế quân (không tính đổi quân, đi hớ, đỡ chiếu), trang học dùng nó để báo trên bàn cờ và dừng một nhịp; `js/skins.js`: bộ bàn cờ, chữ trên quân, hiệu ứng
- `js/size.js`: bảng Chỉnh cỡ (quân cờ, bàn cờ, chữ), năm nấc mỗi mục, nhớ riêng trên từng máy; điện thoại mặc định dùng quân to hơn một nấc
- `js/full.js`: nút toàn màn hình, dùng chung cho trang học và trang chơi. iPhone không cho trang web ẩn thanh địa chỉ, nên ở đó chỉ ẩn thanh đầu trang và chỉ cách mở từ màn hình chính
- `data/sach/`, `js/shelf.js`: cổ phổ và ván cờ, sinh bởi `tools/xqf.js`, `tools/eval-positions.js`, `tools/pack-books.js`; `tools/books.js` là danh mục và bảng dịch tên. Nước đi lấy từ bộ sưu tập [weiyinfu/xqp](https://github.com/weiyinfu/xqp); chỉ dùng nước đi, không dùng lời chú của người biên soạn
- Bài bổ sung: `tools/dpxq.js` đọc [community-xiangqi-games-database](https://github.com/chasoft/community-xiangqi-games-database), `tools/collect.js` gộp thêm ván từ [wukong-xiangqi](https://github.com/maksimKorzh/wukong-xiangqi), bỏ bài trùng và xếp chủ đề, `tools/pack-more.js` (chạy sau `pack-books.js`) chọn ván theo hệ khai cuộc, rút bài trung cuộc, tàn cuộc từ ván thật, dựng bản đồ khai cuộc, ghi `data/tim.txt` (ô tìm bài) và `DANH-MUC.md`
- Bỏ trùng và xếp tàn cuộc từ ít quân tới nhiều quân: sau các bước trên chạy `node tools/dedupe.js --ghi`, rồi `node tools/make-path.js` và `node tools/make-picks.js`. Ván chép hai lần và thế có ở nhiều sách được gộp làm một, nước đi khác nhau thành biến; mã cũ ghi vào `js/alias.js` để dấu đã học và liên kết cũ vẫn dùng được
- Đáp án tính sẵn, sinh bởi `tools/make-answers.js` (chạy Pikafish trong Chrome ẩn, làm sau cùng vì nó đổi cấp và mã của bài): mỗi dòng `data/bai-*.txt` có thêm những cách khác cũng chiếu bí và những nước làm mất thế thắng; cột thứ sáu trong `data/sach/` là nước hay ngang nước trong ván, hoặc cách thắng nhanh hơn sách; `data/co-pho.txt` là phần ấy của các thế trong `js/library.js`. Nhờ vậy trang học chấm nước ngay không cần máy cờ: còn thắng thì cho đánh tiếp theo cách của người học, chỉ nước làm mất thế thắng mới tính sai, "Lời giải" là cách nhanh nhất
- `js/starter.js`: bài nhập môn; `js/path.js`: lộ trình bốn cấp, 25 chặng, sinh bởi `tools/make-path.js` (nguyên tắc xếp ghi ở đầu tệp)
- `js/picks.js`: bài hiện sẵn ở mỗi bộ, phần còn lại nằm sau nút "Xem thêm", sinh bởi `tools/make-picks.js`; thứ tự lộ trình cho ba mức người học (mới bắt đầu, hay chơi cờ, luyện thành cao thủ) là `LANES` ở cuối `js/path.js`
- `js/rules.js`: luật, FEN, ký hiệu Việt Nam
- `js/engine.js`, `engine/worker.js`: điều khiển Pikafish. Trang chạy máy cờ phải mở kèm hai header (`sw.js`, `js/coi.js`), mà mở kiểu đó thì quảng cáo không hiện; nên trang học mở bình thường, cần máy cờ mới tải lại với `?may`
- `js/ads.js`: quảng cáo ở trang chủ và trang học, trang chơi không có
- `js/board.js`, `css/style.css`: bàn cờ và giao diện; vân gỗ, đá, giấy và nét chữ Hán trên quân sinh bởi `tools/make-board-art.py`
- `js/lessons.js`: khai cuộc và bài tập chiếu bí; `js/library.js`: tàn cuộc và cổ phổ
- `js/speech.js`: đổi ký hiệu nước đi thành lời để đọc to
- `img/`, `manifest.webmanifest`: bộ nhận diện (xem dưới)
- `server.js`: phục vụ trang và đọc lời (chỉ nghe trên máy này)
- `engine/build.sh`, `engine/source.patch`: biên dịch lại engine (cần git, docker)

Engine và `pikafish.nnue` phải cùng thời điểm phát hành; đừng cập nhật riêng một thứ.

## Bộ nhận diện

- `img/logo.svg`: chữ "Cờ Tướng", hai chữ O là hai quân cờ, màu chữ theo màu trang; `img/icon.svg`: biểu tượng ứng dụng (quân Tướng trên các đường chéo của cung); `img/piece.svg`: quân cờ dùng ở đầu trang điện thoại; `img/icons.svg`: biểu tượng của nút
- Màu nằm ở đầu `css/style.css`: đỏ đất `#c24a2e`, mực `#26211c`, ngà `#fbf8f2`, có bản sáng và tối; màu từng bộ bàn cờ nằm ở `js/skins.js`; chữ giữa sông vẽ ở `Board.sign`
- Mỗi trang vừa một màn hình. Việc làm liên tục nằm ở thanh nút; việc thỉnh thoảng mới dùng nằm trong nút "Thêm"
- Trang học: hàng trên để chuyển bài, hàng dưới để chuyển nước, ở mọi màn hình. Bấm sang bài khác thì hỏi lại một lần, máy nào cũng vậy (`leave` trong `js/learn.js`); chọn từ danh sách và tivi tự chạy hết bài thì không hỏi
- Sửa JS hoặc CSS thì tăng số `?v=` trong `index.html`, `hoc.html` và `play.html` để máy người dùng không giữ bản cũ

## Kiểm tra

    node tests/lessons.test.js
    node tests/rules.test.js [đường dẫn Pikafish bản native]
    node tests/learn.test.js
    node tests/path.test.js
    node tests/books.test.js [số phần] [phần]

## Giấy phép

Pikafish và phần chỉnh sửa: GPL-3.0 (`engine/LICENSE`), commit gốc `24d602e583645eec55e82eba0966fbc07856962f`, bản vá trong `engine/source.patch`, `engine/worker.js` dựa trên brianhliou/pikafish-wasm.
Mạng `pikafish.nnue` theo `engine/NNUE-License.md`: không dùng thương mại khi chưa xin phép.
Cổ phổ: thế cờ trong `js/library.js` lấy từ liudada1980/canju12 (GPL-3.0); biên bản ván cờ và cổ phổ trong `data/sach/` lấy từ weiyinfu/xqp, chasoft/community-xiangqi-games-database và maksimKorzh/wukong-xiangqi (MIT).
Giọng đọc: Piper, giọng vais1000 huấn luyện từ bộ VAIS-1000 (CC BY 4.0), cần ghi nguồn khi đăng video.
