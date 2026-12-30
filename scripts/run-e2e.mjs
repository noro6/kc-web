import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const playwrightCli = path.join(rootDir, 'node_modules', '@playwright', 'test', 'cli.js');

const HOST = '127.0.0.1';
const PORT = 4173;
const SERVER_URL = `http://${HOST}:${PORT}/`;
const SERVER_TIMEOUT_MS = 60_000;
const POLL_INTERVAL_MS = 250;
const STOP_TIMEOUT_MS = 2_000;

function checkServerReady(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 1500 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(proc, url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(`Vite サーバーが予期せず終了しました (exit code: ${proc.exitCode})`);
    }
    if (await checkServerReady(url)) {
      return;
    }
    await wait(POLL_INTERVAL_MS);
  }
  throw new Error(`Vite サーバーが ${timeoutMs}ms 以内に応答しませんでした: ${url}`);
}

function stopProcess(proc) {
  return new Promise((resolve) => {
    if (!proc || proc.exitCode !== null || proc.killed) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      resolve();
    }, STOP_TIMEOUT_MS);

    proc.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });

    try {
      proc.kill();
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

async function main() {
  let viteProc = null;
  let cleanedUp = false;

  const cleanup = async () => {
    if (cleanedUp) return;
    cleanedUp = true;
    await stopProcess(viteProc);
  };

  const handleSignal = (signal) => {
    void cleanup().finally(() => {
      process.exit(signal === 'SIGINT' ? 130 : 143);
    });
  };

  process.on('SIGINT', () => handleSignal('SIGINT'));
  process.on('SIGTERM', () => handleSignal('SIGTERM'));

  try {
    const canReuse = !process.env.CI && (await checkServerReady(SERVER_URL));
    if (!canReuse) {
      // cmd.exe / npx を介さず node を直接起動し、stdio: 'ignore' でパイプ継承による終了ハングを防ぐ
      viteProc = spawn(
        process.execPath,
        [viteBin, '--host', HOST, '--port', String(PORT), '--strictPort'],
        {
          cwd: rootDir,
          stdio: 'ignore',
          windowsHide: true,
        },
      );
      await waitForServer(viteProc, SERVER_URL, SERVER_TIMEOUT_MS);
    }

    const args = process.argv.slice(2);
    const exitCode = await new Promise((resolve) => {
      const pwProc = spawn(
        process.execPath,
        [playwrightCli, 'test', ...args],
        {
          cwd: rootDir,
          stdio: 'inherit',
          windowsHide: true,
          env: {
            ...process.env,
            PW_EXTERNAL_SERVER: '1',
          },
        },
      );
      pwProc.on('error', (err) => {
        console.error(err);
        resolve(1);
      });
      pwProc.on('exit', (code, signal) => {
        if (typeof code === 'number') {
          resolve(code);
        } else {
          resolve(signal === 'SIGINT' ? 130 : 1);
        }
      });
    });

    await cleanup();
    process.exit(exitCode);
  } catch (err) {
    console.error(err);
    await cleanup();
    process.exit(1);
  }
}

void main();
