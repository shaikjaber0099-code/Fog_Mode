import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function run(name, args) {
  const proc = spawn(npmCmd, args, {
    stdio: 'pipe',
    shell: isWin,
    env: process.env,
  });
  proc.stdout.on('data', (d) => process.stdout.write(`[${name}] ${d}`));
  proc.stderr.on('data', (d) => process.stderr.write(`[${name}] ${d}`));
  proc.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return proc;
}

const backend = run('api', ['run', 'dev:backend']);
const web = run('web', ['run', 'dev:web']);

function shutdown() {
  backend.kill();
  web.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
