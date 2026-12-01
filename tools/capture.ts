// Renders the screenshots in screenshots/ from the game's own code: serves game/, opens each scene
// listed in shots.json in headless Chrome at 1280x800 through the DevTools protocol, waits for the
// page to say the frame is drawn, and saves a JPEG under the scorer's 256 KiB cap.
//
//   node tools/capture.ts [path to chrome]
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const chrome = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WEB_PORT = 8137;
const DEBUG_PORT = 9333;
const WIDTH = 1280;
const HEIGHT = 800;
const MAX_BYTES = 256 * 1024;

type Shot = { name: string; query: string };
const shots: Shot[] = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));

const server = spawn(process.execPath, ['serve.ts', '--port', String(WEB_PORT)], { cwd: root, stdio: 'ignore' });
const profile = join(tmpdir(), `lanternwake-chrome-${process.pid}`);
const browser = spawn(chrome, [
  '--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--window-size=${WIDTH},${HEIGHT}`,
  `--user-data-dir=${profile}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pageSocket(): Promise<string> {
  for (let i = 0; i < 100; i += 1) {
    try {
      const list = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(100);
  }
  throw new Error('Chrome did not open a page to drive');
}

function connect(url: string) {
  const ws = new WebSocket(url);
  let id = 0;
  const waiting = new Map<number, (v: any) => void>();
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(String(e.data));
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)!(msg.error ? Promise.reject(new Error(msg.error.message)) : msg.result);
      waiting.delete(msg.id);
    }
  });
  const ready = new Promise<void>((r) => ws.addEventListener('open', () => r()));
  const send = (method: string, params: object = {}) =>
    new Promise<any>((resolve) => {
      id += 1;
      waiting.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  return { ready, send, close: () => ws.close() };
}

try {
  const cdp = connect(await pageSocket());
  await cdp.ready;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  mkdirSync(join(root, 'screenshots'), { recursive: true });
  for (const shot of shots) {
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${WEB_PORT}/index.html${shot.query}` });
    let ok = false;
    for (let i = 0; i < 100 && !ok; i += 1) {
      await sleep(100);
      const r = await cdp.send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
      ok = r?.result?.value === true;
    }
    if (!ok) throw new Error(`scene ${shot.query} never drew`);
    await sleep(150);
    let quality = 90;
    let bytes: Buffer;
    do {
      const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
      bytes = Buffer.from(r.data, 'base64');
      quality -= 5;
    } while (bytes.length > MAX_BYTES && quality > 30);
    writeFileSync(join(root, 'screenshots', shot.name), bytes);
    console.log(`${shot.name}: ${bytes.length} bytes at quality ${quality + 5}`);
  }
  cdp.close();
} finally {
  browser.kill();
  server.kill();
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still hold its profile for a moment; the temp folder is left behind then.
  }
}
