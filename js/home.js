/* Trang chủ: một thế cờ để thử ngay, mời học tiếp bài đang dở, và mặt quân theo bộ người dùng đã chọn. */
(function () {
  const $ = (id) => document.getElementById(id), R = Rules, get = (k) => { try { return JSON.parse(localStorage.getItem('kydai.' + k)); } catch { return null; } };
  // Bài 1-kgb8g2 trong kho: pháo vào sau mã là chiếu hết (Mã hậu pháo).
  const START = R.parseFen('3a1a3/5k3/4b3b/5Nc2/p8/6P2/P8/4C4/4A4/2BA1KB2 w - - 0 1'), KEY = R.fromUci('e2f2'), ASK = $('ask').innerHTML;
  let pos = START, last, selected, busy = 0, hinted = false;
  const board = new Board($('board'), pick);

  function draw(animate, slide) {
    board.draw({ board: pos.board, last, selected, animate, slide, targets: selected === undefined ? [] : R.legalMoves(pos, selected).map((m) => m.to), check: R.inCheck(pos, pos.turn) ? R.kingSq(pos.board, pos.turn) : undefined });
  }
  function reset() { clearTimeout(busy); busy = 0; pos = START; last = selected = undefined; $('ask').innerHTML = ASK; $('reset').hidden = $('lesson').hidden = true; $('hint').hidden = false; draw(); }
  function pick(s) {
    if (busy || pos !== START) return;
    const m = selected !== undefined && R.legalMoves(pos, selected).find((x) => x.to === s);
    if (!m) { selected = R.sideOf(pos.board[s]) === 'w' && s !== selected ? s : undefined; draw(); return; }
    pos = R.apply(START, m); last = m; selected = undefined;
    draw(true);
    const left = R.legalMoves(pos).length, check = R.inCheck(pos, 'b');
    $('hint').hidden = true;
    if (!left && check) { $('ask').innerHTML = '<b>Chiếu hết!</b> Tướng hết đường chạy.'; $('reset').hidden = $('lesson').hidden = false; return; }
    $('ask').textContent = check ? `Đen còn ${left} cách đỡ. Thử nước khác nhé.` : 'Chưa chiếu tướng. Thử nước khác nhé.';
    busy = setTimeout(() => { busy = 0; pos = START; last = undefined; draw(true, { from: m.to, to: m.from }); $('hint').hidden = false; }, Board.motion !== 'off' && check ? 1900 : 1500);
  }
  $('hint').onclick = () => { if (busy) return; selected = KEY.from; $('ask').innerHTML = hinted ? 'Đưa pháo sang <b>ngay sau lưng mã</b>.' : 'Nhìn quân <b>pháo</b> đang sáng.'; hinted = true; draw(); };
  $('reset').onclick = () => { hinted = false; reset(); };

  // Quân trong danh sách mang cùng mặt chữ và màu với bàn cờ.
  function men() {
    const g = Board.glyphs || { K: '帥', A: '仕', B: '相', N: '馬', R: '俥', C: '砲', P: '兵' }, css = $('board').style.cssText;
    document.querySelectorAll('[data-piece]').forEach((x) => { x.style.cssText = css; x.innerHTML = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><g class="pc red"><g>${Board.piece(g[x.dataset.piece])}</g></g></svg>`; });
  }
  window.addEventListener('skin', () => { draw(); men(); });
  draw(); men();

  const me = get('learn'), last1 = get('last');
  if (me && me.at) $('resume').textContent = last1 && last1.id === me.at ? `Học tiếp: ${last1.name}` : 'Học tiếp bài đang dở';

  // Đăng ký sẵn sw.js để máy cờ chạy được ngay khi sang trang kia, khỏi phải tải lại trang (xem js/coi.js).
  if (!self.crossOriginIsolated && self.isSecureContext && navigator.serviceWorker) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
