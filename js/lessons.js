/* Khai cuộc cơ bản và bài tập chiếu bí. Bài tập do Pikafish tạo và kiểm chứng: chỉ một nước đầu dẫn tới chiếu bí. */
const LESSONS = {
 "openings": [
  {
   "name": "Pháo đầu – Bình phong mã",
   "about": "Phổ biến nhất. Đỏ đưa pháo vào giữa để ép tốt đầu; Đen dùng hai mã giữ trung lộ, thủ chắc rồi phản công.",
   "moves": [
    "h2e2",
    "h9g7",
    "h0g2",
    "i9h9",
    "i0h0",
    "b9c7",
    "c3c4",
    "g6g5",
    "h0h6",
    "h7i7",
    "h6g6",
    "i7i8"
   ],
   "say": [
    "Đỏ đưa pháo vào giữa, nhắm thẳng tốt đầu của Đen.",
    "Đen nhảy mã, vừa ra quân vừa giữ tốt đầu.",
    "Đỏ cũng ra mã và mở đường cho xe.",
    "Đen ra xe, chiếm cột 8.",
    "Đỏ ra xe, đối mặt với xe Đen trên cùng một cột.",
    "Đen đã có hai mã che trung lộ. Đó chính là thế bình phong mã.",
    "Đỏ tiến tốt 7, mở đường cho mã bên trái.",
    "Đen cũng tiến tốt 7, kìm mã bên phải của Đỏ.",
    "Xe Đỏ qua sông, lên tới hàng tốt của Đen.",
    "Đen đưa pháo ra biên, mời Đỏ đổi xe.",
    "Đỏ không đổi, đưa xe sang cột 3 để gây sức ép lên tốt và mã.",
    "Đen lùi pháo, chuẩn bị sang cột 7 đuổi xe Đỏ."
   ]
  },
  {
   "name": "Thuận pháo",
   "about": "Đen cũng vào pháo đầu ở cùng cánh với Đỏ. Thế trận đối công, hai bên tranh nhau ra xe trước.",
   "moves": [
    "h2e2",
    "h7e7",
    "h0g2",
    "h9g7",
    "i0h0",
    "i9i8",
    "h0h6",
    "i8d8"
   ],
   "say": [
    "Đỏ vào pháo giữa, nhắm tốt đầu.",
    "Đen cũng vào pháo giữa ở cùng cánh với Đỏ. Đó là thuận pháo.",
    "Đỏ ra mã giữ tốt đầu của mình.",
    "Đen cũng ra mã giữ tốt đầu.",
    "Đỏ ra xe trước, chiếm cột đã mở.",
    "Đen tiến xe một nước để chuẩn bị đi ngang. Lối này gọi là hoành xa.",
    "Xe Đỏ qua sông, gây sức ép sớm.",
    "Xe Đen sang cột 4, nhắm vào cánh trái của Đỏ. Hai bên bắt đầu đối công."
   ]
  },
  {
   "name": "Nghịch pháo",
   "about": "Đen vào pháo đầu từ cánh ngược lại. Hai pháo lệch hướng nên mỗi bên có một cánh hở để tấn công.",
   "moves": [
    "h2e2",
    "b7e7",
    "h0g2",
    "h9g7",
    "i0h0",
    "b9c7",
    "b0c2",
    "a9b9"
   ],
   "say": [
    "Đỏ vào pháo giữa như thường lệ.",
    "Đen vào pháo giữa từ cánh ngược lại. Hai pháo lệch hướng nên gọi là nghịch pháo.",
    "Đỏ ra mã giữ tốt đầu.",
    "Đen cũng ra mã giữ tốt đầu.",
    "Đỏ ra xe, chiếm cột 2.",
    "Đen ra nốt mã còn lại.",
    "Đỏ cũng có đủ hai mã giữ trung lộ.",
    "Xe Đen chiếm cột 2 vừa trống. Giờ mỗi bên mạnh ở một cánh."
   ]
  },
  {
   "name": "Tiên nhân chỉ lộ",
   "about": "Đỏ tiến tốt 7 để thăm dò và mở đường cho mã. Đen kê pháo sau tốt 3 để doạ lại ngay.",
   "moves": [
    "c3c4",
    "b7c7",
    "h2e2",
    "c9e7",
    "h0g2",
    "i9i8",
    "i0h0"
   ],
   "say": [
    "Đỏ tiến tốt trước, như ông tiên chỉ đường, để dò ý đối phương.",
    "Đen đặt pháo sau tốt 3, nhắm vào tốt vừa tiến của Đỏ.",
    "Đỏ vào pháo giữa, chuyển sang tấn công trung lộ.",
    "Đen lên tượng, củng cố trung lộ.",
    "Đỏ ra mã, mở đường cho xe.",
    "Đen tiến xe một nước, chuẩn bị đi ngang.",
    "Đỏ ra xe. Thế trận hai bên cân bằng."
   ]
  },
  {
   "name": "Phi tượng cục",
   "about": "Đỏ lên tượng, củng cố nhà trước rồi mới triển khai. Lối chơi chậm, ít rủi ro, hợp với người mới.",
   "moves": [
    "g0e2",
    "h7e7",
    "h0g2",
    "h9g7",
    "i0h0",
    "i9h9",
    "c3c4"
   ],
   "say": [
    "Đỏ lên tượng, củng cố trung lộ trước khi ra quân.",
    "Đen vào pháo giữa, chọn cách tấn công.",
    "Đỏ ra mã giữ tốt đầu.",
    "Đen cũng ra mã.",
    "Đỏ đưa xe ra sau pháo.",
    "Đen ra xe, chiếm cột 8.",
    "Đỏ tiến tốt 7, chuẩn bị ra mã còn lại. Thế trận chắc chắn, ít sơ hở."
   ]
  },
  {
   "name": "Khởi mã cục",
   "about": "Đỏ nhảy mã trước, chưa lộ ý định của pháo và có thể chuyển sang nhiều thế trận khác.",
   "moves": [
    "h0g2",
    "g6g5",
    "c3c4",
    "h9g7",
    "b0c2",
    "b9c7"
   ],
   "say": [
    "Đỏ nhảy mã trước, chưa lộ ý định của pháo.",
    "Đen tiến tốt 7 để hạn chế con mã này.",
    "Đỏ tiến tốt 7, mở đường cho mã bên kia.",
    "Đen ra mã.",
    "Đỏ có đủ hai mã, thế quân cân đối.",
    "Đen cũng ra đủ hai mã. Từ đây hai bên mới chọn chỗ cho pháo và xe."
   ]
  }
 ],
 "puzzles": [
  {
   "fen": "9/3k5/9/9/2p6/2P4R1/5r3/4BA3/2n6/2B2K3 b - - 0 1",
   "mate": 1,
   "best": "f3f2"
  },
  {
   "fen": "3k1a3/2P1ac3/4R4/9/9/2B6/9/4K4/3r5/7C1 w - - 0 1",
   "mate": 1,
   "best": "h0h9"
  },
  {
   "fen": "4k4/4a4/b3b4/4CR3/8p/9/8P/3Ar4/4C4/5K3 w - - 0 1",
   "mate": 1,
   "best": "f6f9"
  },
  {
   "fen": "2bk1a3/6N2/3a5/2P6/2b6/9/7r1/3R1A2B/9/5K3 w - - 0 1",
   "mate": 1,
   "best": "d2d7"
  },
  {
   "fen": "2bk1a3/9/3a5/3R5/2r4P1/3p1r3/P8/9/9/3AKA3 w - - 0 1",
   "mate": 1,
   "best": "d6d7"
  },
  {
   "fen": "5a3/4kr2R/2P6/9/3R5/9/6np1/3KB4/1r2A4/5AB2 b - - 0 1",
   "mate": 1,
   "best": "g3e4"
  },
  {
   "fen": "2bk1a3/4P4/9/5P3/5r2n/9/9/2R1B1N1B/3r5/3AK4 w - - 0 1",
   "mate": 1,
   "best": "c2c9"
  },
  {
   "fen": "3a1k3/9/5a3/5P2R/p8/5N3/6P1P/4C4/4K4/2rr1AB2 b - - 0 1",
   "mate": 1,
   "best": "c0c1"
  },
  {
   "fen": "5k3/9/b8/p3p3R/4r1p1P/P8/6P2/4B4/3KA2r1/2B2A3 b - - 0 1",
   "mate": 1,
   "best": "e5d5"
  },
  {
   "fen": "2baka2R/4c4/9/p5p2/2b1P4/6P2/P8/4r3C/9/3K1C3 b - - 0 1",
   "mate": 1,
   "best": "e2d2"
  },
  {
   "fen": "3k2b2/4R4/4b4/3r2n2/6p2/9/c2RN1P2/4BC3/9/4KAB2 w - - 0 1",
   "mate": 1,
   "best": "d3d6"
  },
  {
   "fen": "4k4/4a4/b3b4/5R2p/9/8P/7p1/3A4B/n3CN3/2rcK4 b - - 0 1",
   "mate": 1,
   "best": "d0d1"
  },
  {
   "fen": "3a5/5k3/b3b4/9/2r6/4R1B2/9/3KC4/4A4/9 w - - 0 1",
   "mate": 2,
   "best": "e4f4"
  },
  {
   "fen": "3k5/1P6C/4R4/9/9/7p1/4r3P/5A3/9/4KA3 w - - 0 1",
   "mate": 2,
   "best": "e7e3"
  },
  {
   "fen": "9/P4k3/3ab4/9/6b2/2B6/3C5/9/3Nr1r2/3K3R1 b - - 0 1",
   "mate": 2,
   "best": "e1d1"
  },
  {
   "fen": "2brkab1C/9/9/9/1R7/2B6/9/B4A3/4A4/4K4 w - - 0 1",
   "mate": 2,
   "best": "b5e5"
  },
  {
   "fen": "5Cb2/7R1/4k4/9/7R1/5p3/6P1P/9/4A4/2BrK4 w - - 0 1",
   "mate": 2,
   "best": "e0d0"
  },
  {
   "fen": "4k1b2/4a1P2/9/4p4/6b2/1p7/6R2/6N1B/1n1K5/2r6 b - - 0 1",
   "mate": 2,
   "best": "c0c1"
  },
  {
   "fen": "2R3b2/9/4k4/p5p2/7n1/P1p4C1/4Pr3/8c/9/4K4 b - - 0 1",
   "mate": 2,
   "best": "f3e3"
  },
  {
   "fen": "2Ca1a1n1/3k5/8b/P3P3N/9/4P4/9/5K3/4A4/3nr4 b - - 0 1",
   "mate": 2,
   "best": "e0e1"
  },
  {
   "fen": "2b1ka3/4a4/4b4/3NC4/p2R1P2P/7c1/9/2r1p4/3K5/9 w - - 0 1",
   "mate": 2,
   "best": "d6c8"
  },
  {
   "fen": "3ak4/4a4/b3bc3/9/4p4/1pB6/1n5r1/8R/9/3AKA3 b - - 0 1",
   "mate": 2,
   "best": "b3c1"
  },
  {
   "fen": "3aka3/5c3/9/3P1Np2/5NP2/9/2n6/5K3/4C4/2Br1A3 b - - 0 1",
   "mate": 2,
   "best": "d0f0"
  },
  {
   "fen": "2baka3/9/9/1R7/2b6/p8/3Cr2nP/5p3/4A4/2BK1A3 b - - 0 1",
   "mate": 2,
   "best": "e3d3"
  },
  {
   "fen": "3R5/4k4/9/9/2bnr4/9/9/6p2/9/2BK1AB2 b - - 0 1",
   "mate": 3,
   "best": "e5e0"
  },
  {
   "fen": "4k4/9/5a3/9/3r5/R4pp2/8c/3AB3B/9/2CK5 b - - 0 1",
   "mate": 3,
   "best": "d5d2"
  },
  {
   "fen": "2b3b2/3k5/3R5/9/7P1/2r1c4/9/4B4/4A4/2B1KA3 b - - 0 1",
   "mate": 3,
   "best": "d8d7"
  },
  {
   "fen": "3r5/4k4/b3b4/9/P8/8p/4R4/3pB4/2c1K4/3A2B2 b - - 0 1",
   "mate": 3,
   "best": "d2d1"
  },
  {
   "fen": "2b2R3/3k5/2N6/1P7/6b1p/9/5r3/2pA5/9/2BA1K3 w - - 0 1",
   "mate": 3,
   "best": "f9f3"
  },
  {
   "fen": "2b1k1R2/4a4/9/5r3/9/8p/2pn5/8B/4A4/3AK1B2 b - - 0 1",
   "mate": 3,
   "best": "e8f9"
  },
  {
   "fen": "2bak4/4a4/9/2r5p/9/1p2R2N1/8P/5A3/9/4KAr2 b - - 0 1",
   "mate": 3,
   "best": "c6c0"
  },
  {
   "fen": "4kab1C/4a4/2n1b4/2R1cN3/9/6B2/3c5/1C7/3K5/2B6 w - - 0 1",
   "mate": 3,
   "best": "f6g8"
  },
  {
   "fen": "3ak1b2/4a4/4b4/7r1/p8/9/9/4B4/r4Rn2/2BAKA3 b - - 0 1",
   "mate": 3,
   "best": "a1f1"
  },
  {
   "fen": "3a1k2c/9/4b4/1N1RP4/2b2P1r1/P1B5C/8P/9/9/3K2B2 w - - 0 1",
   "mate": 3,
   "best": "i4f4"
  },
  {
   "fen": "2b1k4/9/b1Ra5/4p1p2/9/1n2p4/1r5n1/3A5/9/C2AK1B2 b - - 0 1",
   "mate": 3,
   "best": "h3g1"
  },
  {
   "fen": "3k2b2/5R3/1R6n/p5p1p/1N3r3/9/P3P3P/4B4/4AK3/3A5 w - - 0 1",
   "mate": 3,
   "best": "f8f5"
  }
 ]
};
if (typeof module !== "undefined") module.exports = LESSONS;
