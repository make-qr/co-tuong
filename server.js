/* Máy chủ nhỏ, không cần cài gói npm nào.  Chạy: node server.js [cổng]
 * - Gửi trang kèm COOP/COEP để trình duyệt chạy được engine đa luồng.
 * - Trên máy này: đọc lời tiếng Việt (Piper) và ghép video MP4 (ffmpeg). Chỉ nghe 127.0.0.1. */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { once } = require('events');
const { spawn, spawnSync } = require('child_process');

const ROOT = __dirname;
const PORT = Number(process.argv[2] || process.env.PORT) || 8123;
const VIDEOS = path.join(ROOT, 'videos');
const TTS = path.join(ROOT, 'tools', 'tts');
const CACHE = path.join(TTS, 'cache');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm', '.nnue': 'application/octet-stream', '.md': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.srt': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const PUBLIC = /^\/(index\.html|play\.html|studio\.html|README\.md|(js|css|engine|videos|data|data\/sach|data\/rieng)\/[^/]+)$/;
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

/* ---- Giọng đọc ---- */
let speaker = null, seq = 0;
const jobs = new Map(), making = new Map();
const python = path.join(TTS, 'venv', 'bin', 'python');
const hasVoice = fs.existsSync(python) && fs.existsSync(path.join(TTS, 'voice', 'vi_VN-vais1000-medium.onnx'));
function startSpeaker() {
  speaker = spawn(python, ['-W', 'ignore', path.join(TTS, 'speak.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
  const gone = () => { speaker = null; for (const j of jobs.values()) j.fail(new Error('Bộ đọc bị dừng')); jobs.clear(); };
  speaker.on('error', gone);
  speaker.on('exit', gone);
  speaker.stdin.on('error', () => {});
  readline.createInterface({ input: speaker.stdout }).on('line', (l) => {
    const r = JSON.parse(l), j = jobs.get(r.id);
    if (!j) return;
    jobs.delete(r.id);
    if (r.error) j.fail(new Error(r.error)); else j.ok();
  });
}
function speak(text, speed) {
  const key = crypto.createHash('sha1').update(speed + '|' + text).digest('hex'), out = path.join(CACHE, key + '.wav');
  if (fs.existsSync(out)) return Promise.resolve(out);
  if (making.has(key)) return making.get(key);
  fs.mkdirSync(CACHE, { recursive: true });
  if (!speaker) startSpeaker();
  const id = ++seq;
  const p = new Promise((ok, fail) => { jobs.set(id, { ok: () => ok(out), fail }); speaker.stdin.write(JSON.stringify({ id, text, speed, out }) + '\n'); })
    .finally(() => making.delete(key));
  making.set(key, p);
  return p;
}

/* ---- Ghép video ---- */
const renders = new Map();
function runFfmpeg(args, input) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
  let err = '';
  p.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
  if (input) p.stdin.on('error', () => {});
  p.done = new Promise((ok, fail) => { p.on('error', fail); p.on('close', (c) => (c === 0 ? ok() : fail(new Error('ffmpeg: ' + (err || 'mã lỗi ' + c))))); });
  p.done.catch(() => {});
  return p;
}
function freeName(title) {
  const base = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'video';
  fs.mkdirSync(VIDEOS, { recursive: true });
  let name = base;
  for (let i = 2; fs.existsSync(path.join(VIDEOS, name + '.mp4')) || [...renders.values()].some((r) => r.name === name); i++) name = `${base}-${i}`;
  return name;
}
const H264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p'];
const AAC = ['-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart'];

async function body(req, limit) {
  const chunks = [];
  let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw Object.assign(new Error('Dữ liệu quá lớn'), { code: 413 }); chunks.push(c); }
  return Buffer.concat(chunks);
}
const bad = (m, code = 400) => Object.assign(new Error(m), { code });

const API = {
  'GET /api/status': async () => ({ voice: hasVoice, video: hasFfmpeg }),
  'GET /api/videos': async () => {
    if (!fs.existsSync(VIDEOS)) return [];
    return fs.readdirSync(VIDEOS).filter((f) => f.endsWith('.mp4') && !f.endsWith('.part.mp4')).map((f) => {
      const st = fs.statSync(path.join(VIDEOS, f)), base = f.slice(0, -4);
      return { name: base, size: st.size, at: st.mtimeMs, extras: ['srt', 'txt', 'jpg'].filter((x) => fs.existsSync(path.join(VIDEOS, base + '.' + x))) };
    }).sort((a, b) => b.at - a.at);
  },
  'POST /api/tts': async (req, q, res) => {
    if (!hasVoice) throw bad('Chưa cài giọng đọc. Chạy: bash tools/setup-tts.sh', 503);
    const { text, speed } = JSON.parse(await body(req, 1e5));
    if (typeof text !== 'string' || !text.trim() || text.length > 3000) throw bad('Lời đọc trống hoặc quá dài');
    const file = await speak(text.trim().replace(/\s+/g, ' '), Math.min(1.6, Math.max(0.6, Number(speed) || 1)));
    res.writeHead(200, { 'Content-Type': 'audio/wav' });
    fs.createReadStream(file).pipe(res);
  },
  // Thân yêu cầu là file WAV đã trộn; sau đó gửi từng khung JPEG.
  'POST /api/video/start': async (req, q) => {
    if (!hasFfmpeg) throw bad('Máy chưa có ffmpeg', 503);
    const wav = await body(req, 5e8), fps = Number(q.get('fps'));
    if (![24, 25, 30, 60].includes(fps)) throw bad('fps không hợp lệ');
    const id = crypto.randomUUID(), name = freeName(q.get('title') || 'video');
    const audio = path.join(os.tmpdir(), `kydai-${id}.wav`), out = path.join(VIDEOS, name + '.part.mp4');
    fs.writeFileSync(audio, wav);
    const proc = runFfmpeg(['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-i', audio,
      '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      ...H264, ...AAC, '-shortest', out], true);
    const r = { name, proc, audio, out, timer: null };
    r.close = () => { clearTimeout(r.timer); renders.delete(id); fs.rmSync(audio, { force: true }); };
    r.touch = () => { clearTimeout(r.timer); r.timer = setTimeout(() => { proc.kill(); r.close(); fs.rmSync(out, { force: true }); }, 120000); };
    r.touch();
    renders.set(id, r);
    return { id, name };
  },
  'POST /api/video/frame': async (req, q) => {
    const r = renders.get(q.get('id')), n = Number(q.get('n'));
    if (!r) throw bad('Lượt xuất video không còn', 404);
    if (!Number.isInteger(n) || n < 1 || n > 20000) throw bad('Số khung không hợp lệ');
    const jpg = await body(req, 2e7);
    r.touch();
    for (let i = 0; i < n; i++) {
      if (r.proc.exitCode !== null) await r.proc.done;
      if (!r.proc.stdin.write(jpg)) { r.touch(); await Promise.race([once(r.proc.stdin, 'drain'), r.proc.done]); }
    }
    return {};
  },
  'POST /api/video/finish': async (req, q) => {
    const r = renders.get(q.get('id'));
    if (!r) throw bad('Lượt xuất video không còn', 404);
    const extra = JSON.parse(await body(req, 2e7));
    clearTimeout(r.timer);
    r.proc.stdin.end();
    try { await r.proc.done; } catch (e) { fs.rmSync(r.out, { force: true }); throw e; } finally { r.close(); }
    const at = path.join(VIDEOS, r.name);
    fs.renameSync(r.out, at + '.mp4');
    if (extra.srt) fs.writeFileSync(at + '.srt', String(extra.srt));
    if (extra.txt) fs.writeFileSync(at + '.txt', String(extra.txt));
    if (extra.cover) fs.writeFileSync(at + '.jpg', Buffer.from(String(extra.cover), 'base64'));
    return { name: r.name };
  },
  'POST /api/video/cancel': async (req, q) => {
    const r = renders.get(q.get('id'));
    if (r) { r.proc.kill(); r.close(); await r.proc.done.catch(() => {}); fs.rmSync(r.out, { force: true }); }
    return {};
  },
  // Đổi bản quay màn hình (webm) sang MP4.
  'POST /api/convert': async (req) => {
    if (!hasFfmpeg) throw bad('Máy chưa có ffmpeg', 503);
    const name = freeName('quay-man-hinh-' + new Date().toISOString().slice(0, 16)), tmp = path.join(os.tmpdir(), `kydai-${crypto.randomUUID()}.webm`);
    const part = path.join(VIDEOS, name + '.part.mp4');
    try {
      await require('stream/promises').pipeline(req, fs.createWriteStream(tmp));
      await runFfmpeg(['-i', tmp, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-r', '30', ...H264, ...AAC, part]).done;
      fs.renameSync(part, path.join(VIDEOS, name + '.mp4'));
    } finally { fs.rmSync(tmp, { force: true }); fs.rmSync(part, { force: true }); }
    return { name };
  },
};

const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const server = http.createServer(async (req, res) => {
  const base = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' };
  for (const [k, v] of Object.entries(base)) res.setHeader(k, v);
  let url;
  try { url = new URL(req.url, 'http://x'); url.path = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  const send = (code, o) => { if (!res.headersSent) res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };

  if (url.pathname.startsWith('/api/')) {
    // Chặn trang web khác gọi vào máy chủ này.
    const origin = req.headers.origin;
    if (!HOSTS.includes(req.headers.host) || (origin && !HOSTS.includes(origin.replace(/^http:\/\//, ''))) || (req.method === 'POST' && !origin)) { send(403, { error: 'Không được phép' }); return; }
    const fn = API[`${req.method} ${url.pathname}`];
    if (!fn) { send(404, { error: 'Không có chức năng này' }); return; }
    try { const out = await fn(req, url.searchParams, res); if (out !== undefined) send(200, out); } catch (e) { req.resume(); send(e.code >= 400 && e.code < 600 ? e.code : 500, { error: e.message }); }
    return;
  }

  const rel = url.path === '/' ? '/index.html' : url.path;
  const type = TYPES[path.extname(rel)];
  if (!type || !PUBLIC.test(rel) || rel.includes('\\') || rel.includes('/.')) { res.writeHead(404).end('Không tìm thấy'); return; }
  const file = path.join(ROOT, rel);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404).end('Không tìm thấy'); return; }
    const etag = `"${st.size}-${Math.floor(st.mtimeMs)}"`;
    const headers = { 'Content-Type': type, ETag: etag, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers).end(); return; }
    let start = 0, end = st.size - 1;
    if (range) {
      start = Number(range[1]);
      end = range[2] ? Math.min(end, Number(range[2])) : end;
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end(); return; }
      headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
    }
    res.writeHead(range ? 206 : 200, { ...headers, 'Content-Length': st.size ? end - start + 1 : 0 });
    if (req.method === 'HEAD' || !st.size) res.end(); else fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
  });
});
server.requestTimeout = 0;
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Kỳ Đài đang chạy: http://localhost:${PORT}`);
  if (!hasVoice) console.log('Chưa có giọng đọc tiếng Việt. Cài bằng: bash tools/setup-tts.sh');
  if (!hasFfmpeg) console.log('Chưa có ffmpeg nên không xuất được MP4.');
});
process.on('exit', () => { if (speaker) speaker.kill(); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
