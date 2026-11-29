import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(ROOT, 'shots', '.cdp-profile');
const BASE = 'http://127.0.0.1:8765/index.html';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await mkdir(OUT, { recursive: true });
await rm(PROFILE, { recursive: true, force: true });

const edge = spawn(EDGE, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--disable-background-networking',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  '--remote-allow-origins=*',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  'about:blank',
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
if (!target) throw new Error('no page target');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let nextId = 0;
const pending = new Map();
const errors = [];
const logs = [];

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
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    logs.push(`${msg.params.entry.text} ${msg.params.entry.url || ''}`);
  }
});

function cmd(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject, method });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}

await cmd('Page.enable');
await cmd('Runtime.enable');
await cmd('Log.enable');
await cmd('Page.bringToFront');

const MOBILE = {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
  screenWidth: 390,
  screenHeight: 844,
};
await cmd('Emulation.setDeviceMetricsOverride', MOBILE);
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

const metricsExpr = `(() => {
  const pick = (s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.x), w: Math.round(r.width), right: Math.round(r.right), sw: e.scrollWidth };
  };
  return JSON.stringify({
    innerWidth, innerHeight, dpr: devicePixelRatio,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    app: pick('.app-shell'), view: pick('.view'), pills: pick('.status-pills'),
    pill: pick('.status-pill'), ritual: pick('.ritual-grid'), task: pick('.task-row'),
    tabbar: pick('.tabbar'), sheet: pick('.sheet'), onboarding: pick('.onboarding')
  });
})()`;

async function evaluate(expression) {
  const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

async function navigate(url, wait = 1100) {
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

async function scrollBottom() {
  await evaluate(`window.scrollTo(0, document.body.scrollHeight)`);
  await sleep(500);
}

async function report(label) {
  const m = await evaluate(metricsExpr);
  console.log(`metrics ${label}: ${m}`);
  return JSON.parse(m);
}

// 1. Today demo, viewport + full
await navigate(`${BASE}?demo=1#/today`, 1800);
const m = await report('today');
await shot('01-today.png');
await shot('02-today-full.png', { full: true });
await scrollBottom();
await shot('02b-today-bottom.png');

// 2. Other tabs
for (const [slug, file] of [
  ['plan', '03-plan.png'],
  ['areas', '04-areas.png'],
  ['review', '09-review.png'],
  ['settings', '10-settings.png'],
]) {
  await navigate(`${BASE}?demo=1#/${slug}`);
  await report(slug);
  await shot(file, { full: true });
  if (slug === 'review' || slug === 'settings') {
    await scrollBottom();
    await shot(slug === 'review' ? '09b-review-bottom.png' : '10b-settings-bottom.png');
  }
}

// 3. Four area details
for (const [area, file] of [
  ['money', '05-money.png'],
  ['body', '06-body.png'],
  ['play', '07-play.png'],
  ['home', '08-home.png'],
]) {
  await navigate(`${BASE}?demo=1#/area/${area}`);
  await report(`area-${area}`);
  await shot(file, { full: true });
}

// 4. Quick sheet
await navigate(`${BASE}?demo=1#/today`);
await evaluate(`document.querySelector('#fab').click()`);
await sleep(650);
await report('quick-sheet');
await shot('11-quick-sheet.png');

// 4b. Money sheet: category should be hidden for savings, visible for expense.
await evaluate(`document.querySelector('#layer-root [data-action="money-add"][data-type="expense"]').click()`);
await sleep(500);
console.log('money category visible:', await evaluate(`getComputedStyle(document.querySelector('[data-money-category]')).display`));
await shot('11b-money-expense.png');
await navigate(`${BASE}?demo=1#/today`);
await evaluate(`document.querySelector('#fab').click()`);
await sleep(400);
await evaluate(`document.querySelector('#layer-root [data-action="money-add"][data-type="saving"]').click()`);
await sleep(500);
console.log('saving category display:', await evaluate(`getComputedStyle(document.querySelector('[data-money-category]')).display`));
await shot('11c-money-saving.png');

// 4c. Check-in sheet.
await navigate(`${BASE}?demo=1#/today`);
await evaluate(`document.querySelector('#fab').click()`);
await sleep(400);
await evaluate(`document.querySelector('#layer-root [data-action="checkin"]').click()`);
await sleep(500);
await shot('11d-checkin.png');

// 5. Tonight plan
await navigate(`${BASE}?demo=1#/today`);
await evaluate(`document.querySelector('[data-action="tonight-plan"]').click()`);
await sleep(650);
await report('tonight-sheet');
await shot('12-tonight.png');

// 6. New task sheet
await navigate(`${BASE}?demo=1#/plan`);
await evaluate(`document.querySelector('[data-action="task-new"]').click()`);
await sleep(650);
await report('task-sheet');
await shot('13-task-sheet.png');
await evaluate(`document.querySelector('input[name="cadence"][value="weekly"]').click()`);
await sleep(350);
console.log('weekly panel display:', await evaluate(`getComputedStyle(document.querySelector('[data-cadence-panel="weekly"]')).display`));
await shot('13b-task-weekly.png');

// 7. Small viewport check (360x780)
await cmd('Emulation.setDeviceMetricsOverride', {
  width: 360, height: 780, deviceScaleFactor: 2, mobile: true, screenWidth: 360, screenHeight: 780,
});
await navigate(`${BASE}?demo=1#/today`, 1300);
await report('today-360');
await shot('14-today-360.png');

// 8. Large viewport check (430x932)
await cmd('Emulation.setDeviceMetricsOverride', {
  width: 430, height: 932, deviceScaleFactor: 2, mobile: true, screenWidth: 430, screenHeight: 932,
});
await navigate(`${BASE}?demo=1#/today`, 1300);
await report('today-430');
await shot('15-today-430.png');

// 9. Fresh onboarding at phone size
await cmd('Emulation.setDeviceMetricsOverride', MOBILE);
await navigate(`${BASE}`, 1200);
await evaluate(`localStorage.clear()`);
await navigate(`${BASE}`, 1400);
await report('onboarding');
await shot('16-onboarding.png');
await evaluate(`document.querySelector('[data-form="onboarding-1"]').requestSubmit()`);
await sleep(700);
await report('onboarding-2');
await shot('17-onboarding-2.png');
await evaluate(`document.querySelector('[data-form="onboarding-2"]').requestSubmit()`);
await sleep(1400);
await report('after-onboarding');
await shot('18-first-home.png');

// 10. Dark mode contrast pass
await navigate(`${BASE}#/settings`);
await evaluate(`document.querySelector('[data-action="theme-toggle"]').click()`);
await sleep(500);
await shot('22-dark-settings.png', { full: true });
await navigate(`${BASE}#/today`);
await shot('20-dark-today.png', { full: true });
await navigate(`${BASE}#/area/body`);
await shot('23-dark-body.png', { full: true });

// 10b. Dark form controls
await navigate(`${BASE}#/today`);
await evaluate(`document.querySelector('#fab').click()`);
await sleep(400);
await evaluate(`document.querySelector('#layer-root [data-action="checkin"]').click()`);
await sleep(500);
await shot('24-dark-checkin.png');
await navigate(`${BASE}#/plan`);
await evaluate(`document.querySelector('[data-action="task-new"]').click()`);
await sleep(500);
await evaluate(`document.querySelector('input[name="cadence"][value="weekly"]').click()`);
await sleep(300);
await shot('25-dark-task-weekly.png');

console.log(`JS errors: ${errors.length}`);
for (const e of errors) console.log('ERR ' + e);
console.log(`Console/log errors: ${logs.length}`);
for (const l of logs) console.log('LOG ' + l);

await cmd('Browser.close').catch(() => {});
ws.close();
edge.kill();
await sleep(500);
process.exit(errors.length ? 1 : 0);
