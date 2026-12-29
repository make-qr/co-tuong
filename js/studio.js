/* Trang xưởng video. */
(function () {
  const $ = (id) => document.getElementById(id);
  const R = Rules, V = Video;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('kydai.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('kydai.' + k, JSON.stringify(v)); } catch { /* chế độ riêng tư */ } },
  };
  let raw = store.get('script', null), compiled = null, server = { voice: false, video: false };
  let mix = null, playing = null, busy = false, seekAt = 0;
  const audio = new AudioContext();
  const canvas = $('screen'), g = canvas.getContext('2d', { alpha: false });

  const engine = new Engine((state, info) => {
    $('engine').className = state;
    $('engine').textContent = state === 'loading' ? `Đang tải engine: ${Math.round(info * 100)}%` : state === 'ready' ? 'Pikafish sẵn sàng' : 'Lỗi: ' + info;
  });
  const say = (t) => { $('message').textContent = t; };

  /* ---- Bản ghi âm giọng của anh, giữ trong trình duyệt, khoá theo lời đọc ---- */
  const db = new Promise((ok, fail) => {
    const q = indexedDB.open('kydai', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('voice');
    q.onsuccess = () => ok(q.result);
    q.onerror = () => fail(q.error);
  });
  db.catch(() => {});
  const voiceDb = async (mode, fn) => {
    const s = (await db).transaction('voice', mode).objectStore('voice');
    return new Promise((ok, fail) => { const q = fn(s); q.onsuccess = () => ok(q.result); q.onerror = () => fail(q.error); });
  };
  const recorded = new Set();
  const loadRecorded = async () => { try { for (const k of await voiceDb('readonly', (s) => s.getAllKeys())) recorded.add(k); } catch { /* không có IndexedDB */ } };

  /* ---- Soạn kịch bản ---- */
  function items() {
    const kind = $('source').value;
    if (kind === 'opening') return LESSONS.openings.map((o) => o.name);
    if (kind === 'basic') return LIBRARY.basics.map((b) => b.name);
    if (kind === 'puzzle') return LESSONS.puzzles.map((p, i) => `Bài ${i + 1}: chiếu bí trong ${p.mate} nước`);
    if (kind === 'classic') return LIBRARY.classics.map((c, i) => `${c.name || 'Thế ' + (i + 1)} (${c.han}), ${c.mate} nước`);
    return [];
  }
  function drawItems(pick = 0) {
    const list = items();
    $('item').replaceChildren(...list.map((n, i) => new Option(n, i)));
    if (list.length) $('item').value = pick;
    $('itembox').hidden = !list.length;
    $('fenbox').hidden = $('source').value !== 'fen';
  }

  const solve = async (fen, limit) => {
    const res = await engine.search({ fen, limit });
    if (res.cancelled || !res.lines.length) throw new Error('Engine không tính được thế này');
    return res.lines[0];
  };

  async function write() {
    const kind = $('source').value, i = Number($('item').value);
    if (kind === 'opening') return Writer.opening(LESSONS.openings[i]);
    if (kind === 'classic') {
      const c = LIBRARY.classics[i], name = c.name || 'Thế cờ số ' + (i + 1);
      return Writer.solution({ fen: c.fen, title: name, subtitle: `Cổ phổ ${LIBRARY.books[c.book]}`, intro: `Đây là thế cờ ${c.name ? c.name + ' ' : ''}trong sách cổ ${LIBRARY.books[c.book]}.` }, { mate: c.mate, pv: c.pv.split(' ') });
    }
    if (kind === 'basic') {
      const b = LIBRARY.basics[i];
      const line = await solve(b.fen, 'movetime 4000');
      return Writer.solution({ fen: b.fen, title: b.name, subtitle: 'Tàn cuộc cơ bản', intro: b.about, result: b.result, plies: b.result === 'draw' ? 6 : 10 }, line);
    }
    if (kind === 'puzzle') {
      const p = LESSONS.puzzles[i];
      return Writer.solution({ fen: p.fen, title: `Chiếu bí trong ${p.mate} nước`, subtitle: `Bài tập số ${i + 1}` }, await solve(p.fen, 'movetime 2000'));
    }
    if (kind === 'fen') {
      const fen = R.toFen(R.parseFen($('fen').value));
      return Writer.solution({ fen, title: 'Thế cờ hay' }, await solve(fen, 'movetime 5000'));
    }
    const cur = store.get('current', null);
    if (!cur || !cur.moves.length) throw new Error('Bàn cờ chưa có ván nào. Anh chơi hoặc mở một ván ở trang "Chơi và học" trước.');
    const evals = [], positions = [R.parseFen(cur.start)];
    for (const u of cur.moves) positions.push(R.apply(positions[positions.length - 1], R.fromUci(u)));
    const end = R.status(positions);
    for (let k = 0; k < positions.length; k++) {
      say(`Đang phân tích ván: ${k + 1}/${positions.length}`);
      if (k === positions.length - 1 && end.over) { evals.push({ win: end.winner ? 0 : 0.5, pv: [] }); break; }
      const res = await engine.search({ fen: cur.start, moves: cur.moves.slice(0, k), limit: 'nodes 300000' });
      evals.push(res.lines[0] || { win: 0.5, pv: [] });
    }
    const review = cur.moves.map((_, k) => ({ loss: evals[k].win - (1 - evals[k + 1].win), best: evals[k].pv }));
    return Writer.game({ start: cur.start, moves: cur.moves, title: 'Phân tích ván cờ', result: end.over ? (end.winner ? (end.winner === 'w' ? 'Đỏ' : 'Đen') + ' thắng' : 'Hai bên hoà') : '' }, review);
  }

  /* ---- Sửa kịch bản ---- */
  function setScript(s) {
    stop();
    raw = { title: s.title || '', subtitle: s.subtitle || '', channel: $('channel').value, fen: s.fen || R.START, flip: !!s.flip, scenes: s.scenes };
    for (const k of ['title', 'subtitle']) $(k).value = raw[k];
    $('flip').checked = raw.flip;
    seekAt = 0;
    drawScenes();
    changed();
  }
  function changed() {
    mix = null;
    raw.channel = $('channel').value.trim();
    store.set('script', raw);
    store.set('channel', raw.channel);
    const c = V.compile(raw);
    compiled = c.errors.length ? null : c.script;
    $('errors').replaceChildren(...c.errors.map((e) => Object.assign(document.createElement('li'), { textContent: e })));
    $('play').disabled = !compiled || busy;
    $('export').disabled = !compiled || busy || !server.video || !server.voice;
    $('copyai').disabled = !compiled;
    if (c.script) paint(c.script);
  }

  function drawScenes() {
    $('scenes').replaceChildren(...raw.scenes.map((s, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<textarea rows="3" aria-label="Lời thuyết minh cảnh ${i + 1}"></textarea>
        <div class="fields"><label>Nước đi <input data-k="moves" placeholder="P2-5 M8.7"></label><label>Mũi tên <input data-k="arrows" placeholder="h2h9"></label><label>Khoanh ô <input data-k="circles" placeholder="e9"></label><label>Dừng (giây) <input data-k="wait" inputmode="numeric" placeholder="0"></label></div>
        <div class="acts"><button data-a="show">Xem cảnh</button><button data-a="rec"></button><button data-a="unrec">Bỏ bản ghi</button><button data-a="add">Chèn sau</button><button data-a="del">Xoá</button></div>`;
      const area = li.querySelector('textarea');
      area.value = s.say || '';
      const marks = () => { const has = recorded.has(area.value.trim()); li.querySelector('[data-a=rec]').textContent = has ? '● Ghi lại giọng' : '● Ghi giọng của anh'; li.querySelector('[data-a=unrec]').hidden = !has; };
      marks();
      area.oninput = () => { s.say = area.value; marks(); seekAt = -1 - i; changed(); };
      li.querySelectorAll('input').forEach((inp) => {
        const v = s[inp.dataset.k];
        inp.value = Array.isArray(v) ? v.join(' ') : v || '';
        inp.onchange = () => { s[inp.dataset.k] = inp.dataset.k === 'wait' ? Number(inp.value) || 0 : inp.value.trim().split(/[\s,;]+/).filter(Boolean); seekAt = -1 - i; changed(); };
      });
      li.onclick = (e) => {
        const a = e.target.dataset && e.target.dataset.a;
        if (a === 'show') { stop(); seekAt = -1 - i; paint(compiled); canvas.scrollIntoView({ block: 'nearest' }); }
        if (a === 'rec') record(e.target, area.value.trim(), marks);
        if (a === 'unrec') { const k = area.value.trim(); voiceDb('readwrite', (st) => st.delete(k)).then(() => { recorded.delete(k); marks(); changed(); }); }
        if (a === 'add') { raw.scenes.splice(i + 1, 0, { say: 'Lời giảng mới.' }); drawScenes(); changed(); }
        if (a === 'del' && raw.scenes.length > 1) { raw.scenes.splice(i, 1); seekAt = 0; drawScenes(); changed(); }
      };
      return li;
    }));
  }

  let recorder = null;
  async function record(btn, key, done) {
    if (recorder) { recorder.stop(); return; }
    if (!key) { say('Anh nhập lời đọc trước khi ghi.'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { say('Trình duyệt chưa được phép dùng micro.'); return; }
    stop();
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const buf = await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer();
      recorder = null;
      try { await voiceDb('readwrite', (s) => s.put(buf, key)); recorded.add(key); say('Đã lưu giọng cho cảnh này.'); } catch { say('Không lưu được bản ghi.'); }
      done();
      changed();
    };
    recorder.start();
    btn.textContent = '■ Dừng ghi';
    say('Đang ghi âm. Anh đọc lời của cảnh này rồi bấm "Dừng ghi".');
  }

  /* ---- Âm thanh ---- */
  async function voiceOf(text) {
    if (!text) return null;
    if (recorded.has(text)) return audio.decodeAudioData((await voiceDb('readonly', (s) => s.get(text))).slice(0));
    if (!server.voice) return null;
    const res = await fetch('/api/tts', { method: 'POST', body: JSON.stringify({ text: V.spoken(text), speed: Number($('speed').value) }) });
    if (!res.ok) throw new Error((await res.json()).error);
    return audio.decodeAudioData(await res.arrayBuffer());
  }
  // Tiếng quân cờ chạm bàn, tạo bằng nhiễu ngắn.
  function knock(ctx, at) {
    const n = Math.floor(ctx.sampleRate * 0.07), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.sin(i * 0.05) * 0.6 + (Math.random() - 0.5) * 0.5) * Math.exp(-i / (n * 0.16));
    const s = ctx.createBufferSource(); s.buffer = b;
    const v = ctx.createGain(); v.gain.value = 0.35;
    s.connect(v).connect(ctx.destination); s.start(at);
  }
  async function prepare() {
    if (mix) return mix;
    const script = compiled, voices = [];
    for (let i = 0; i < script.scenes.length; i++) { say(`Đang tạo giọng đọc ${i + 1}/${script.scenes.length}`); voices.push(await voiceOf(script.scenes[i].say)); }
    const lens = voices.map((v, i) => (v ? v.duration : script.scenes[i].say.length * 0.065)), tl = V.timeline(script, lens);
    const off = new OfflineAudioContext(1, Math.ceil(tl.total * 44100), 44100);
    voices.forEach((v, i) => { if (!v) return; const s = off.createBufferSource(); s.buffer = v; const vol = off.createGain(); vol.gain.value = 0.8; s.connect(vol).connect(off.destination); s.start(tl.scenes[i].voiceAt); });
    // Tiếng chạm khi quân tới nơi
    tl.scenes.forEach((s) => s.moveAt.forEach((t) => knock(off, t + 0.36)));
    const buffer = await off.startRendering();
    say('');
    if (script !== compiled) throw new Error('Kịch bản vừa thay đổi, anh bấm lại nhé.');
    mix = { script, tl, lens, buffer };
    return mix;
  }

  /* ---- Xem thử ---- */
  function size() { const wide = $('shape').value === 'wide'; const w = wide ? 1920 : 1080, h = wide ? 1080 : 1920; if (canvas.width !== w) { canvas.width = w; canvas.height = h; } canvas.className = wide ? '' : 'tall'; }
  // seekAt < 0: cuối cảnh thứ (-1 - seekAt); ngược lại là giây.
  function paint(script) {
    if (!script) return;
    size();
    const tl = mix ? mix.tl : V.timeline(script, script.scenes.map((s) => s.say.length * 0.065));
    if (seekAt < 0) { const s = tl.scenes[Math.min(tl.scenes.length - 1, -1 - seekAt)]; seekAt = s.start + s.len - 0.05; }
    V.render(g, canvas.width, canvas.height, script, V.frameAt(tl, seekAt));
    $('seek').value = (seekAt / tl.total) * 1000;
    $('clock').textContent = `${Math.floor(seekAt / 60)}:${String(Math.floor(seekAt % 60)).padStart(2, '0')}`;
  }
  function stop() {
    if (!playing) return;
    playing.src.onended = null;
    playing.src.stop();
    cancelAnimationFrame(playing.raf);
    playing = null;
    $('play').textContent = '▶ Xem thử';
  }
  async function play() {
    if (playing) { stop(); return; }
    await audio.resume();
    let m;
    $('play').disabled = true;
    try { m = await prepare(); } catch (e) { say(e.message); return; } finally { $('play').disabled = !compiled; }
    if (seekAt < 0 || seekAt >= m.tl.total - 0.5) seekAt = 0;
    const src = audio.createBufferSource(), t0 = audio.currentTime - seekAt;
    src.buffer = m.buffer;
    src.connect(audio.destination);
    src.start(0, seekAt);
    playing = { src, raf: 0 };
    const tick = () => { seekAt = Math.min(m.tl.total, audio.currentTime - t0); paint(m.script); if (playing) playing.raf = requestAnimationFrame(tick); };
    src.onended = stop;
    $('play').textContent = '■ Dừng';
    tick();
  }

  /* ---- Xuất MP4 ---- */
  function wav(buffer) {
    const d = buffer.getChannelData(0), out = new DataView(new ArrayBuffer(44 + d.length * 2));
    const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); out.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, buffer.sampleRate, true); out.setUint32(28, buffer.sampleRate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, d.length * 2, true);
    for (let i = 0; i < d.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
    return out.buffer;
  }
  async function post(url, body) {
    const res = await fetch(url, { method: 'POST', body });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error);
    return out;
  }
  const jpeg = (c, q) => new Promise((r) => c.toBlob(r, 'image/jpeg', q));

  async function exportVideo() {
    stop();
    busy = true;
    for (const b of ['export', 'play']) $(b).disabled = true;
    $('bar').hidden = false; $('bar').value = 0;
    let job = null;
    try {
      const m = await prepare(), wide = $('shape').value === 'wide', fps = 30;
      const c = document.createElement('canvas');
      c.width = wide ? 1920 : 1080; c.height = wide ? 1080 : 1920;
      const cg = c.getContext('2d', { alpha: false }), total = Math.ceil(m.tl.total * fps);
      job = await post(`/api/video/start?fps=${fps}&title=${encodeURIComponent(m.script.title + (wide ? '' : ' doc'))}`, wav(m.buffer));
      let key = null, blob = null, run = 0;
      const flush = async () => { if (run) await post(`/api/video/frame?id=${job.id}&n=${run}`, blob); run = 0; };
      for (let f = 0; f < total; f++) {
        const at = V.frameAt(m.tl, f / fps);
        if (at.key !== key) {
          await flush();
          key = at.key;
          V.render(cg, c.width, c.height, m.script, at);
          blob = await jpeg(c, 0.95);
          $('bar').value = f / total;
          say(`Đang dựng hình ${Math.round((f / total) * 100)}%`);
        }
        run++;
      }
      await flush();
      say('Đang hoàn tất file…');
      const first = m.tl.scenes[Math.min(1, m.tl.scenes.length - 1)];
      V.render(cg, c.width, c.height, m.script, V.frameAt(m.tl, m.script.scenes.length > 1 ? first.start - 0.05 : 0));
      const bytes = new Uint8Array(await (await jpeg(c, 0.92)).arrayBuffer());
      let bin = '';
      for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
      const done = await post(`/api/video/finish?id=${job.id}`, JSON.stringify({ srt: V.srt(m.script, m.tl, m.lens), txt: postText(m), cover: btoa(bin) }));
      job = null;
      say(`Xong: videos/${done.name}.mp4`);
      drawVideos();
    } catch (e) {
      if (job) post(`/api/video/cancel?id=${job.id}`, '').catch(() => {});
      say('Không xuất được: ' + e.message);
    } finally { busy = false; $('bar').hidden = true; changedButtons(); }
  }
  function changedButtons() { $('play').disabled = !compiled; $('export').disabled = !compiled || !server.video || !server.voice; }

  // Nội dung mẫu để dán khi đăng video.
  function postText({ script, tl }) {
    const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const moves = script.scenes.map((s, i) => ({ n: s.steps.length - 1, s, i })).filter((x) => x.n);
    const ownVoice = script.scenes.every((s) => !s.say || recorded.has(s.say));
    return [script.title + (script.subtitle ? ' | ' + script.subtitle : ''), '', script.scenes[0].say, '',
      'Thế cờ (FEN): ' + R.toFen(script.scenes[0].steps[0].pos), 'Nước đi: ' + (script.scenes[script.scenes.length - 1].history.map((h) => h.note).join(' ') || 'không có'), '',
      ...(moves.length ? [`Bắt đầu đi quân: ${time(tl.scenes[moves[0].i].start)}`, ''] : []),
      '#cotuong #hoccotuong #xiangqi', '', 'Phân tích bằng Pikafish.' + (ownVoice ? '' : ' Giọng đọc máy: Piper, bộ dữ liệu VAIS-1000 (CC BY 4.0).')].join('\n');
  }

  async function drawVideos() {
    const box = $('videos');
    let list = [];
    try { list = await (await fetch('/api/videos')).json(); } catch { return; }
    box.replaceChildren(...list.map((v) => {
      const div = document.createElement('div');
      div.className = 'video';
      const link = (ext, text) => `<a href="videos/${v.name}.${ext}" ${ext === 'txt' ? 'target="_blank"' : 'download'}>${text}</a>`;
      div.innerHTML = `<video controls preload="none" ${v.extras.includes('jpg') ? `poster="videos/${v.name}.jpg"` : ''} src="videos/${v.name}.mp4"></video>
        <p><b>${v.name}</b> ${(v.size / 1e6).toFixed(1)} MB<br>${link('mp4', 'Tải video')}${v.extras.includes('jpg') ? link('jpg', 'Ảnh bìa') : ''}${v.extras.includes('srt') ? link('srt', 'Phụ đề') : ''}${v.extras.includes('txt') ? link('txt', 'Nội dung đăng') : ''}</p>`;
      return div;
    }));
    if (!list.length) box.innerHTML = '<p class="note">Chưa có video nào.</p>';
  }

  /* ---- Gắn nút ---- */
  $('source').onchange = () => drawItems();
  $('write').onclick = async () => {
    $('write').disabled = true;
    say('Đang soạn kịch bản…');
    try { setScript(await write()); say('Đã soạn xong. Anh sửa lời bên trái rồi bấm Xem thử.'); } catch (e) { say(e.message); }
    $('write').disabled = false;
  };
  for (const k of ['title', 'subtitle']) $(k).oninput = () => { raw[k] = $(k).value; changed(); };
  $('channel').oninput = changed;
  $('flip').onchange = () => { raw.flip = $('flip').checked; changed(); };
  $('addscene').onclick = () => { raw.scenes.push({ say: 'Lời giảng mới.' }); drawScenes(); changed(); };
  $('copyai').onclick = async () => {
    try { await navigator.clipboard.writeText(Writer.prompt(raw)); say('Đã chép đề bài. Anh dán vào Claude hoặc AI khác.'); }
    catch { $('reply').value = Writer.prompt(raw); $('reply').select(); say('Trình duyệt không cho chép tự động. Anh chép nội dung trong ô bên dưới.'); }
  };
  $('useai').onclick = () => {
    try {
      const s = Writer.parseReply($('reply').value), c = V.compile(s);
      if (!c.script) throw new Error(c.errors[0]);
      setScript(s);
      say(c.errors.length ? 'AI viết sai vài chỗ, anh xem phần chữ đỏ.' : 'Đã nhận kịch bản từ AI, mọi nước đi đều hợp lệ.');
      if (!c.errors.length) $('reply').value = '';
    } catch (e) { say(e.message); }
  };
  $('play').onclick = play;
  $('seek').oninput = () => { stop(); if (!compiled) return; const tl = mix ? mix.tl : V.timeline(compiled, compiled.scenes.map((s) => s.say.length * 0.065)); seekAt = (Number($('seek').value) / 1000) * tl.total; paint(compiled); };
  $('shape').onchange = () => { stop(); store.set('shape', $('shape').value); if (compiled) paint(compiled); };
  $('speed').onchange = () => { stop(); mix = null; store.set('speed', $('speed').value); };
  $('export').onclick = exportVideo;

  (async () => {
    $('channel').value = store.get('channel', '');
    $('shape').value = store.get('shape', 'wide');
    $('speed').value = store.get('speed', '1');
    await loadRecorded();
    try { server = await (await fetch('/api/status')).json(); } catch { /* bản tĩnh trên mạng */ }
    if (!server.video || !server.voice) say(location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'Thiếu giọng đọc hoặc ffmpeg nên chưa xuất được. Chạy: bash tools/setup-tts.sh' : 'Xuất video và giọng đọc máy chỉ chạy ở bản cài trên máy. Ở đây anh vẫn soạn và xem kịch bản được.');
    const ask = store.get('studio', null);
    store.set('studio', null);
    if (ask && ask.script) { drawItems(); setScript(ask.script); say('Đã mở kịch bản từ trang học.'); }
    else if (ask) { $('source').value = ask.source; drawItems(ask.item || 0); if (ask.fen) $('fen').value = ask.fen; $('write').click(); }
    else { drawItems(); if (raw) { $('title').value = raw.title; $('subtitle').value = raw.subtitle; $('flip').checked = raw.flip; drawScenes(); changed(); } else setScript(Writer.opening(LESSONS.openings[0])); }
    await document.fonts.ready;
    if (compiled) paint(compiled);
    drawVideos();
  })();
})();
