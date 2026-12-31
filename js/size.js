/* Chỉnh cỡ quân cờ, bàn cờ và chữ, dùng chung cho trang học và trang chơi; nhớ riêng trên từng máy.
 * Mỗi mục năm nấc. Chưa chỉnh thì theo máy: điện thoại dùng quân to hơn một nấc và bớt viền thừa quanh bàn. */
(function () {
  const root = document.documentElement, small = matchMedia('(max-width:600px) and (orientation:portrait), (max-height:520px)');
  const ITEMS = [['quan', 'Quân cờ'], ['ban', 'Bàn cờ'], ['chu', 'Chữ']];
  const STEPS = { quan: [0.76, 0.86, 0, 1.07, 1.14], ban: [0.68, 0.76, 0.84, 0.92, 1], chu: [0.86, 0.93, 1, 1.18, 1.36] }; // 0: cỡ gốc của bộ bàn cờ
  const get = (k) => { try { return JSON.parse(localStorage.getItem('kydai.' + k)); } catch (e) { return null; } };
  const put = (v) => { try { localStorage.setItem('kydai.co', JSON.stringify(v)); } catch (e) { /* chế độ riêng tư */ } };
  let mine = get('co') || {};
  if (!mine.chu && get('text') > 1) mine.chu = get('text') > 1.3 ? 5 : 4; // cỡ chữ đã chọn ở bản trước
  const tv = 'tv' in root.dataset, usual = { quan: () => (small.matches && !tv ? 4 : 3), ban: () => 5, chu: () => 3 };
  const at = (k) => mine[k] || usual[k](), value = (k) => STEPS[k][at(k) - 1];
  function apply() {
    root.style.setProperty('--bz', value('ban')); root.style.setProperty('--say', value('chu'));
    Board.zoom = value('quan');
    Board.frame = small.matches && !tv ? '-8 -55 916 1120' : '-20 -69.5 940 1149';
    root.classList.toggle('tight', small.matches && !tv);
    const svg = document.querySelector('#board svg');
    if (svg) svg.setAttribute('viewBox', Board.frame);
    window.dispatchEvent(new Event('skin'));
  }
  apply();
  if (small.addEventListener) small.addEventListener('change', apply); else small.addListener(apply);

  const dlg = document.createElement('dialog');
  dlg.id = 'sizes'; dlg.className = 'sheet'; dlg.setAttribute('aria-label', 'Chỉnh cỡ');
  dlg.innerHTML = `<div class="dhead"><h2>Chỉnh cỡ</h2><button data-reset>Mặc định</button><button class="main" data-done>Xong</button></div>
    <div class="sizes">${ITEMS.map(([k, name]) => `<div><b class="${k}">${name}</b><span role="img">${'<i></i>'.repeat(5)}</span><button data-k="${k}" data-d="-1" aria-label="${name} nhỏ lại">−</button><button data-k="${k}" data-d="1" aria-label="${name} to lên">+</button></div>`).join('')}</div>`;
  document.body.appendChild(dlg);
  function show() {
    ITEMS.forEach(([k, name], n) => {
      const box = dlg.querySelectorAll('.sizes > div')[n], v = at(k);
      box.querySelectorAll('i').forEach((x, i) => x.classList.toggle('lit', i < v));
      box.querySelector('span').setAttribute('aria-label', `${name}: nấc ${v} trên 5`);
      box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-disabled', v + Number(b.dataset.d) < 1 || v + Number(b.dataset.d) > 5));
    });
  }
  dlg.onclick = (e) => {
    const b = e.target.closest('button');
    if (e.target === dlg || (b && 'done' in b.dataset)) { dlg.close(); return; }
    if (!b) return;
    if ('reset' in b.dataset) mine = {}; else mine[b.dataset.k] = Math.max(1, Math.min(5, at(b.dataset.k) + Number(b.dataset.d)));
    put(mine); apply(); show();
  };
  document.querySelectorAll('[data-sizes]').forEach((o) => o.addEventListener('click', () => {
    // Máy tính: hộp nằm trên hàng nút cuối, để vẫn thấy bàn cờ và lời bình đổi theo. Điện thoại: sát cạnh dưới, không che bàn cờ.
    const m = document.getElementById('more').getBoundingClientRect();
    show(); dlg.showModal();
    dlg.style.cssText = tv || !m.width || getComputedStyle(document.querySelector('header .site')).display === 'none' ? '' : `margin:0;inset:auto ${innerWidth - m.right}px ${innerHeight - m.top + 8}px auto`;
  }));
})();
