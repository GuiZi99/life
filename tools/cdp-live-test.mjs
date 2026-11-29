import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9341;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(OUT, '.cdp-live-profile');
const URL = process.argv[3] || 'https://guijia-life-coach.netlify.app/';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(OUT, { recursive: true });
await rm(PROFILE, { recursive: true, force: true });

const edge = spawn(EDGE, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
  '--hide-scrollbars', '--remote-allow-origins=*',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'
], { stdio: 'ignore' });

async function waitForEndpoint() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(150);
  }
  throw new Error('Edge CDP endpoint did not start');
}

const targets = await waitForEndpoint();
const target = targets.find((t) => t.type === 'page') || targets[0];
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let nextId = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id) {
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.error) p.reject(new Error(msg.error.message));
    else p.resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails?.exception?.description || 'exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
  }
});

function cmd(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return r.result?.value;
}

async function shot(name, full = false) {
  const metrics = await cmd('Page.getLayoutMetrics');
  const params = { format: 'png', fromSurface: true, captureBeyondViewport: full };
  if (full) params.clip = { x: 0, y: 0, width: 390, height: Math.ceil(metrics.contentSize.height), scale: 1 };
  const r = await cmd('Page.captureScreenshot', params);
  await (await import('node:fs/promises')).writeFile(path.join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('shot', name, full ? Math.ceil(metrics.contentSize.height) : 844);
}

await cmd('Runtime.enable');
await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

await cmd('Page.navigate', { url: URL });
await sleep(2500);

const state = await evaluate(`({
  title: document.title,
  tabs: [...document.querySelectorAll('.tabbar a, .tabbar button')].map(e => e.innerText.trim()),
  body: document.body.innerText.slice(0, 500),
  width: document.documentElement.scrollWidth,
  theme: document.documentElement.dataset.theme,
  hasSettings: !!document.querySelector('[data-action="open-settings"]'),
  hasAI: !!document.querySelector('[data-action="open-ai"]')
})`);
console.log(JSON.stringify(state, null, 2));

await shot('live-today.png');
await evaluate(`document.querySelectorAll('.tabbar a, .tabbar button')[3]?.click()`);
await sleep(700);
await shot('live-coach.png');
await evaluate(`document.querySelector('[data-action="open-ai"], [data-action="generate-report"]')?.click()`);
await sleep(900);
await shot('live-ai-config.png');

const health = await evaluate(`fetch('/api/health').then(r => r.json())`);
console.log('health', JSON.stringify(health));
console.log('JS errors', errors.length, errors.slice(0, 3));

ws.close();
edge.kill();
if (errors.length) process.exitCode = 1;
