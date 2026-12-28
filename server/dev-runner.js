import { spawn } from 'node:child_process';
import path from 'node:path';

const viteBin = path.resolve(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js');
const api = spawn(process.execPath, ['server/dev.js'], { stdio: 'inherit' });
const web = spawn(process.execPath, [viteBin], { stdio: 'inherit' });

function shutdown() {
  api.kill('SIGTERM');
  web.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
api.on('exit', (code) => {
  if (code && code !== 0) {
    web.kill('SIGTERM');
    process.exit(code);
  }
});
web.on('exit', (code) => {
  if (code && code !== 0) {
    api.kill('SIGTERM');
    process.exit(code);
  }
});
