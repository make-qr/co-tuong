/* Worker chạy Pikafish. Dựa trên worker.js của brianhliou/pikafish-wasm (GPL-3.0).
 * Nhận {type:'init'} rồi {type:'command', command}. */
let command = null;

async function fetchNet(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Không tải được mạng nơ-ron (' + res.status + ')');
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader(), chunks = [];
  let loaded = 0, shown = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (loaded - shown > 5e5) { shown = loaded; postMessage({ type: 'progress', loaded, total }); }
  }
  const bytes = new Uint8Array(loaded);
  let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.byteLength; }
  return bytes;
}

self.onmessage = async ({ data }) => {
  if (data.type === 'command') { if (command) command(data.command); return; }
  if (data.type !== 'init') return;
  try {
    const netPromise = fetchNet('pikafish.nnue');
    importScripts('pikafish.js');
    const jsUrl = new URL('pikafish.js', self.location.href).href;
    const module = await self.Pikafish({
      locateFile: (f) => new URL(f, jsUrl).href,
      mainScriptUrlOrBlob: jsUrl,
      print: (line) => postMessage({ type: 'line', line: String(line) }),
      printErr: (line) => postMessage({ type: 'stderr', line: String(line) }),
      onAbort: (why) => postMessage({ type: 'error', error: 'Engine dừng đột ngột: ' + why }),
    });
    module.FS.writeFile('/pikafish.nnue', await netPromise);
    command = module.cwrap('pikafish_command', null, ['string']);
    module.cwrap('pikafish_initialize', null, [])();
    postMessage({ type: 'ready' });
  } catch (e) {
    postMessage({ type: 'error', error: e && e.message ? e.message : String(e) });
  }
};
