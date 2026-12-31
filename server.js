/* Máy chủ nhỏ, không cần cài gói npm nào.  Chạy: node server.js [cổng]
 * - Gửi trang kèm COOP/COEP để trình duyệt chạy được engine đa luồng.
 * - Trên máy này: đọc lời tiếng Việt (Piper). Chỉ nghe 127.0.0.1. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { spawn } = require('child_process');

const ROOT = __dirname;
const PORT = Number(process.argv[2] || process.env.PORT) || 8123;
const TTS = path.join(ROOT, 'tools', 'tts');
const CACHE = path.join(TTS, 'cache');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm', '.nnue': 'application/octet-stream', '.md': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.srt': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const PUBLIC = /^\/(index\.html|hoc\.html|tv\.html|play\.html|sitemap\.xml|manifest\.webmanifest|README\.md|(js|css|img|engine|videos|data|data\/sach|data\/rieng)\/[^/]+)$/;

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

async function body(req, limit) {
  const chunks = [];
  let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw Object.assign(new Error('Dữ liệu quá lớn'), { code: 413 }); chunks.push(c); }
  return Buffer.concat(chunks);
}
const bad = (m, code = 400) => Object.assign(new Error(m), { code });

const API = {
  'GET /api/status': async () => ({ voice: hasVoice }),
  'POST /api/tts': async (req, q, res) => {
    if (!hasVoice) throw bad('Chưa cài giọng đọc. Chạy: bash tools/setup-tts.sh', 503);
    const { text, speed } = JSON.parse(await body(req, 1e5));
    if (typeof text !== 'string' || !text.trim() || text.length > 3000) throw bad('Lời đọc trống hoặc quá dài');
    const file = await speak(text.trim().replace(/\s+/g, ' '), Math.min(1.6, Math.max(0.6, Number(speed) || 1)));
    res.writeHead(200, { 'Content-Type': 'audio/wav' });
    fs.createReadStream(file).pipe(res);
  },
};

const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const server = http.createServer(async (req, res) => {
  const base = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' };
  for (const [k, v] of Object.entries(base)) res.setHeader(k, v);
  let url;
  try { url = new URL(req.url, 'http://x'); url.path = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  // Như sw.js: trang nào không chạy máy cờ thì bỏ hai header này, để quảng cáo hiện được.
  if (/(\/|\.html)$/.test(url.pathname) && url.pathname !== '/play.html' && !/[?&]may\b/.test(url.search)) { res.removeHeader('Cross-Origin-Opener-Policy'); res.removeHeader('Cross-Origin-Embedder-Policy'); }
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
  console.log(`Cờ Tướng đang chạy: http://localhost:${PORT}`);
  if (!hasVoice) console.log('Chưa có giọng đọc tiếng Việt. Cài bằng: bash tools/setup-tts.sh');
});
process.on('exit', () => { if (speaker) speaker.kill(); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
