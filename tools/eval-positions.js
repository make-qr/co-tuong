/* node tools/eval-positions.js <pikafish> <danh-sách.txt> <ra.txt> <phần> <số-phần> [nodes]
 * Mỗi dòng ra: thế<TAB>điểm phía Đỏ (centitốt, chiếu bí = ±(30000-n))<TAB>nước tốt nhất. Chạy lại thì làm tiếp phần còn thiếu.
 * Từ dòng quickFrom trở đi chỉ tính `quick` nút. */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const [, , engine, list, out, part, parts, nodes = '25000', quickFrom = '1e9', quick = '10000'] = process.argv;
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').map((l) => l.split('\t')[0]) : []);
const deep = new Set(), todo = fs.readFileSync(list, 'utf8').split('\n').filter((l, i) => { if (!l || i % parts !== Number(part) || done.has(l)) return false; if (i < Number(quickFrom)) deep.add(l); return true; });
const p = spawn(engine, [], { cwd: path.dirname(engine) }), file = fs.openSync(out, 'a');
let i = -1, info = '', rest = '', buf = '';
const send = (s) => p.stdin.write(s + '\n');
function next() {
  if (++i >= todo.length) { fs.writeSync(file, buf); send('quit'); return; }
  info = ''; send('position fen ' + todo[i] + ' - - 0 1'); send('go nodes ' + (deep.has(todo[i]) ? nodes : quick));
}
p.stdout.on('data', (d) => {
  const lines = (rest + d).split('\n'); rest = lines.pop();
  for (const l of lines) {
    if (l === 'uciok') { send('setoption name Threads value 1'); send('setoption name Hash value 32'); next(); }
    else if (/ score (cp|mate) /.test(l) && !/bound/.test(l)) info = l;
    else if (l.startsWith('bestmove')) {
      const m = info.match(/score (cp|mate) (-?\d+)/), s = todo[i].endsWith('w') ? 1 : -1;
      const v = !m ? 0 : m[1] === 'cp' ? Number(m[2]) : m[2] === '0' ? -30000 : Math.sign(m[2]) * (30000 - Math.abs(m[2]));
      buf += `${todo[i]}\t${s * v}\t${l.split(' ')[1]}\n`;
      if (i % 200 === 0) { fs.writeSync(file, buf); buf = ''; }
      next();
    }
  }
});
p.on('exit', () => { if (i < todo.length) { fs.writeSync(file, buf); console.error(`Engine dừng ở thế: ${todo[i]} (${i}/${todo.length})`); process.exit(1); } });
send('uci');
