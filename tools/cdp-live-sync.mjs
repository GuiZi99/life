import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9340;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(OUT, '.cdp-live-sync-profile');
const BASE = 'https://guijia-life-coach.netlify.app/';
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
  for (let i = 0; i < 80; i++) {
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
    msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  }
});

function cmd(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject, method });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error('missing ' + selector);
}

await cmd('Page.enable');
await cmd('Runtime.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cmd('Page.navigate', { url: BASE });
await sleep(2200);

await click('[data-action="open-settings"]');
await sleep(500);
await click('[data-action="open-sync"]');
await sleep(500);
await click('[data-action="generate-sync-code"]');
await sleep(300);
const code = await evaluate(`document.querySelector('input[name="code"]').value.replace(/\\s/g,'')`);
const before = await evaluate(`JSON.stringify(loadSyncConfig())`);
await evaluate(`document.querySelector('form[data-form="sync-config"]').requestSubmit()`);
await sleep(2500);
const after = await evaluate(`JSON.stringify(loadSyncConfig())`);
const status = await evaluate(`syncStatusText()`);
const sheetText = await evaluate(`document.querySelector('#layer-root .sheet')?.innerText || ''`);
await cmd('Page.captureScreenshot', { format: 'png' }).then(r => import('node:fs').then(fs => fs.writeFileSync(path.join(OUT, 'live-sync.png'), Buffer.from(r.data, 'base64'))));

console.log(JSON.stringify({ codeLength: code.length, code, before, after, status, sheetHasUpload: sheetText.includes('上传本机'), errors }, null, 2));
await cmd('Browser.close').catch(() => {});
edge.kill();
