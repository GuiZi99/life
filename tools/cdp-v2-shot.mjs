import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9338;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(OUT, '.cdp-v2-shot-profile');
const BASE = 'http://127.0.0.1:8765/index.html';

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
    if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`));
    else p.resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    errors.push(d.exception?.description || d.text || 'unknown exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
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

async function navigate(url, wait = 900) {
  await cmd('Page.navigate', { url });
  await sleep(wait);
}

async function shot(name, { full = false } = {}) {
  let params = { format: 'png', fromSurface: true, captureBeyondViewport: full };
  if (full) {
    const { cssContentSize } = await cmd('Page.getLayoutMetrics');
    params.clip = { x: 0, y: 0, width: 390, height: Math.ceil(cssContentSize.height), scale: 1 };
  }
  const { data } = await cmd('Page.captureScreenshot', params);
  await writeFile(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log(`shot ${name}${full ? ' (full)' : ''}`);
}

async function metrics(label) {
  const value = await evaluate(`JSON.stringify({
    w: innerWidth, h: innerHeight, dpr: devicePixelRatio,
    scroll: document.documentElement.scrollWidth,
    app: document.querySelector('.app-shell')?.getBoundingClientRect().width,
    tasks: document.querySelectorAll('.task-row').length,
    rows: document.querySelectorAll('.reminder-row').length
  })`);
  console.log(`metrics ${label}: ${value}`);
}

await cmd('Page.enable');
await cmd('Runtime.enable');
await cmd('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844
});
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

await navigate(`${BASE}?demo=1#/today`, 1300);
await metrics('today');
await shot('v2-today.png');
await shot('v2-today-full.png', { full: true });

await navigate(`${BASE}?demo=1#/modules`);
await metrics('modules');
await shot('v2-modules.png', { full: true });
await evaluate(`window.scrollTo(0, document.body.scrollHeight)`);
await sleep(500);
await shot('v2-modules-bottom.png');
await evaluate(`window.scrollTo(0, 0)`);
await sleep(250);

await navigate(`${BASE}?demo=1#/insights`);
await evaluate(`(() => {
  const k = keyOf();
  state.insights.push({ id: 'demo_extra_insight', date: k, text: '今天又想通了一点点：先把眼前这一件做好，就已经在往前走了。', stage: 0, nextReview: addDays(k, 1), lastReviewed: null, createdAt: new Date().toISOString() });
  render();
})()`);
await sleep(400);
await metrics('insights');
await shot('v2-insights.png', { full: true });

await navigate(`${BASE}?demo=1#/coach`);
await shot('v2-coach-empty.png');
await evaluate(`(() => {
  const btn = document.querySelector('[data-action="generate-local"]') || document.querySelector('[data-action="generate-report"]');
  if (btn) btn.click();
})()`);
await sleep(700);
await metrics('coach-report');
await sleep(1900);
await shot('v2-coach-report.png');
await shot('v2-coach-report-full.png', { full: true });

await navigate(`${BASE}?demo=1#/modules`);
await evaluate(`document.querySelector('[data-action="record-savings"]').click()`);
await sleep(500);
await shot('v2-sheet-savings.png');
await evaluate(`document.querySelector('[data-action="close-sheet"]').click()`);
await sleep(350);
await evaluate(`document.querySelector('[data-action="record-workout"]').click()`);
await sleep(500);
await shot('v2-sheet-workout.png');
await evaluate(`document.querySelector('[data-action="close-sheet"]').click()`);
await sleep(350);
await evaluate(`document.querySelector('[data-action="record-sleep"]').click()`);
await sleep(500);
await shot('v2-sheet-sleep.png');

await navigate(`${BASE}?demo=1#/today`);
await evaluate(`document.querySelector('[data-action="open-settings"]').click()`);
await sleep(500);
await shot('v2-settings.png');

await navigate(`${BASE}?demo=1#/today`);
await evaluate(`document.querySelector('[data-action="close-sheet"]')?.click()`);
await sleep(400);
await evaluate(`document.querySelector('[data-action="toggle-theme"]').click()`);
await sleep(600);
await shot('v2-dark-today.png', { full: true });await evaluate(`location.hash='#/insights'`);
await sleep(700);
await shot('v2-dark-insights.png', { full: true });
await evaluate(`location.hash='#/coach'`);
await sleep(700);
await shot('v2-dark-coach.png');

await cmd('Emulation.setDeviceMetricsOverride', {
  width: 360, height: 780, deviceScaleFactor: 2, mobile: true, screenWidth: 360, screenHeight: 780
});
await navigate(`${BASE}?demo=1&w=360#/today`);
await metrics('today-360');
await shot('v2-today-360.png');
await navigate(`${BASE}?demo=1&w=360#/modules`);
await shot('v2-modules-360.png', { full: true });

await cmd('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844
});
await navigate(`${BASE}`);
await evaluate(`localStorage.clear()`);
await navigate(`${BASE}`, 1200);
await metrics('fresh');
await shot('v2-fresh.png');
await evaluate(`location.hash='#/modules'`);
await sleep(700);
await shot('v2-fresh-modules.png', { full: true });
await evaluate(`window.scrollTo(0, document.body.scrollHeight)`);
await sleep(450);
await shot('v2-fresh-modules-bottom.png');
await evaluate(`window.scrollTo(0, 0)`);
await sleep(250);
await evaluate(`location.hash='#/insights'`);
await sleep(700);
await shot('v2-fresh-insights.png', { full: true });
await evaluate(`location.hash='#/coach'`);
await sleep(700);
await shot('v2-fresh-coach.png');

console.log(`JS errors: ${errors.length}`);
for (const e of errors) console.log('ERR ' + e);

await cmd('Browser.close').catch(() => {});
ws.close();
edge.kill();
await sleep(400);
