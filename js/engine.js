/* Điều khiển Pikafish. Mỗi lần chỉ có một lượt tính; lượt mới tự huỷ lượt cũ. */
class Engine {
  constructor(onState) {
    this.token = 0;
    this.chain = Promise.resolve();
    this.waiters = [];
    this.running = null;
    this.failed = null;
    this.ready = new Promise((ok, fail) => { this._ok = ok; this._fail = fail; });
    this.ready.catch(() => {});
    if (!self.crossOriginIsolated) {
      this._die(/^(localhost|127\.0\.0\.1|)$/.test(location.hostname) ? 'Trang phải mở qua máy chủ kèm theo: chạy "node server.js" rồi vào http://localhost:8123'
        : 'Trình duyệt chưa cho phép máy cờ chạy. Bạn thử tải lại trang, hoặc dùng Chrome hay Edge bản mới', onState);
      return;
    }
    this.worker = new Worker('engine/worker.js');
    this.worker.onerror = (e) => this._die(e.message || 'Máy cờ gặp lỗi', onState);
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'progress') onState('loading', data.total ? data.loaded / data.total : 0);
      else if (data.type === 'ready') this._setup(onState);
      else if (data.type === 'error') this._die(data.error, onState);
      else if (data.type === 'line') for (const l of data.line.split('\n')) this._line(l);
      else if (data.type === 'stderr') console.warn('[pikafish]', data.line);
    };
    this.worker.postMessage({ type: 'init' });
  }

  async _setup(onState) {
    this.threads = Math.max(1, Math.min(8, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
    this.send('setoption name Threads value ' + this.threads);
    this.send('setoption name Hash value 128');
    this.send('setoption name UCI_ShowWDL value true');
    const ok = this._wait('readyok');
    this.send('isready');
    await ok;
    onState('ready');
    this._ok();
  }

  _die(message, onState) {
    this.failed = message;
    onState('error', message);
    this._fail(new Error(message));
    if (this.running) this.running.finish(null);
  }

  send(cmd) { this.worker.postMessage({ type: 'command', command: cmd }); }
  _wait(text) { return new Promise((r) => this.waiters.push({ text, r })); }

  _line(line) {
    this.waiters = this.waiters.filter((w) => (line.startsWith(w.text) ? (w.r(), false) : true));
    const run = this.running;
    if (!run) return;
    if (line.startsWith('bestmove')) { run.finish(line.split(' ')[1]); return; }
    const m = line.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)(.*?) nodes (\d+) nps (\d+).*? pv (.+)$/);
    if (!m || /bound/.test(m[5])) return;
    const wdl = m[5].match(/wdl (\d+) (\d+) (\d+)/);
    const value = Number(m[4]), mate = m[3] === 'mate';
    run.lines[Number(m[2]) - 1] = {
      depth: Number(m[1]), nodes: Number(m[6]), nps: Number(m[7]), pv: m[8].trim().split(' '),
      mate: mate ? value : null,
      cp: mate ? (value > 0 ? 30000 - value : -30000 - value) : value,
      // Điểm kỳ vọng 0..1 của bên đang đi
      win: wdl ? (Number(wdl[1]) + Number(wdl[2]) / 2) / 1000 : 1 / (1 + Math.exp(-value / 200)),
    };
    if (run.onInfo && !run.stale()) run.onInfo(run.lines.filter(Boolean));
  }

  cancel() { this.token++; if (this.running) this.send('stop'); }

  /* limit: "movetime 3000" | "nodes 5000" | "infinite". Trả về {best, lines, cancelled}. */
  search({ fen, moves = [], limit, multipv = 1, onInfo }) {
    this.cancel();
    const mine = this.token;
    const job = this.chain.then(() => this.ready).then(() => {
      if (mine !== this.token || this.failed) return { cancelled: true, lines: [], best: null };
      return new Promise((resolve) => {
        const run = this.running = {
          lines: [], onInfo, stale: () => mine !== this.token,
          finish: (best) => {
            this.running = null;
            resolve({ cancelled: mine !== this.token || !!this.failed, lines: run.lines.filter(Boolean),
              best: best && best !== '(none)' ? best : null });
          },
        };
        this.send('setoption name MultiPV value ' + multipv);
        this.send('position fen ' + fen + (moves.length ? ' moves ' + moves.join(' ') : ''));
        this.send('go ' + limit);
      });
    });
    this.chain = job.catch(() => {});
    return job;
  }
}
