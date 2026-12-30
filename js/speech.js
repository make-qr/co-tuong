/* Đổi ký hiệu nước đi thành chữ để đọc thành tiếng: "P2-5" → "pháo hai bình năm". */
(function (root) {
  const NUM = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const PIECE = { Tg: 'tướng', S: 'sĩ', T: 'tượng', M: 'mã', X: 'xe', P: 'pháo', B: 'tốt' };
  const OP = { '.': 'tiến', '/': 'thoái', '-': 'bình' };
  const POS = { t: 'trước', s: 'sau', g: 'giữa' };

  function spoken(text) {
    return text
      .replace(/(?<![\p{L}\d])(Tg|[STMXPB])([1-9tsg])([1-9]?)([./-])([1-9])(?![\p{L}\d])/gu,
        (_, p, a, b, op, n) => [PIECE[p], POS[a] || NUM[a], b && NUM[b], OP[op], NUM[n]].filter(Boolean).join(' '))
      .replace(/(?<![\p{L}\d.,])([1-9])(?![\p{L}\d]|[.,]\d)/gu, (_, n) => NUM[n]);
  }

  const api = { spoken };
  if (typeof module !== 'undefined') module.exports = api; else root.Speech = api;
})(typeof self !== 'undefined' ? self : this);
