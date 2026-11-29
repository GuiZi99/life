import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9338;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(OUT, '.cdp-ai-test-profile');
const BASE = 'http://127.0.0.1:8766/index.html';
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

async function navigate(url, wait = 1000) {
  await cmd('Page.navigate', { url });
  await sleep(wait);
}

async function shot(name) {
  const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, fromSurface: true });
  await import('node:fs/promises').then(fs => fs.writeFile(path.join(OUT, name), Buffer.from(r.data, 'base64')));
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
}

await cmd('Page.enable');
await cmd('Runtime.enable');
await cmd('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844
});

await navigate(`${BASE}?demo=1#/coach`);
await evaluate(`localStorage.removeItem('guijia.ai.v1')`);
await navigate(`${BASE}?demo=1#/coach`, 1200);

const ready = await evaluate(`(() => {
  const t = document.querySelector('#view').innerText;
  return { hasGenerate: t.includes('生成今日报告'), hasConnect: t.includes('连接 DeepSeek'), status: document.querySelector('.ai-badge')?.textContent || '' };
})()`);
check('server AI is ready', ready.hasGenerate && !ready.hasConnect, JSON.stringify(ready));

await evaluate(`document.querySelector('[data-action="generate-report"]').click()`);
await sleep(1200);
const report = await evaluate(`(() => {
  const card = document.querySelector('.report-card');
  return {
    card: !!card,
    text: card ? card.querySelector('.report-body').innerText : '',
    foot: card ? card.querySelector('.report-foot').innerText : '',
    state: typeof state !== 'undefined' ? state.report : null
  };
})()`);
check('AI report card rendered', report.card && report.text.length >= 150, `len=${report.text.length}`);
check('AI report persisted with source', report.state && report.state.source === 'ai', JSON.stringify(report.state && { source: report.state.source, model: report.state.model }));
check('AI report footer labels model', /AI · deepseek-flash/.test(report.foot), report.foot.replace(/\n/g, ' | '));
check('no JS errors', errors.length === 0, errors.join(' | '));
await shot('v2-ai-report.png');

await navigate(`${BASE}?demo=1#/coach`, 600);
await evaluate(`document.querySelector('[data-action="open-settings"]').click()`);
await sleep(400);
const status = await evaluate(`document.querySelector('.sheet')?.innerText.includes('AI 报告') && document.querySelector('.sheet')?.innerText.includes('已连接 AI 服务')`);
check('settings shows AI connection', status === true);
await shot('v2-ai-settings.png');
await evaluate(`document.querySelector('[data-action="open-ai"]').click()`);
await sleep(400);
await shot('v2-ai-config.png');
await evaluate(`document.querySelector('[data-action="close-sheet"]').click()`);
await sleep(350);

// Error state when the proxy cannot be reached
await cmd('Network.enable');
await cmd('Network.emulateNetworkConditions', {
  offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
});
await evaluate(`document.querySelector('[data-action="generate-report"]').click()`);
await sleep(900);
const failure = await evaluate(`(() => ({
  err: document.querySelector('.report-error')?.innerText || '',
  kept: !!document.querySelector('.report-card')
}))()`);
check('AI error state is friendly and keeps report', failure.err.includes('连接不上 AI 服务') && failure.kept, failure.err.slice(0, 120));
await cmd('Network.emulateNetworkConditions', {
  offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1
});
await shot('v2-ai-error.png');

// Fallback path on the no-key server
await navigate('http://127.0.0.1:8765/index.html?demo=1#/coach', 1200);
const fallback = await evaluate(`(() => {
  const t = document.querySelector('#view').innerText;
  return { hasConnect: t.includes('连接 DeepSeek'), hasLocal: t.includes('先用本地规则生成') };
})()`);
check('no-key server offers fallback', fallback.hasConnect && fallback.hasLocal, JSON.stringify(fallback));
await evaluate(`document.querySelector('[data-action="open-ai"]').click()`);
await sleep(400);
const emptyConfig = await evaluate(`document.querySelector('.sheet')?.innerText || ''`);
check('empty config explains server key', emptyConfig.includes('还没有配置 Key'), emptyConfig.replace(/\n/g, ' | ').slice(0, 180));
await shot('v2-ai-config-empty.png');
await evaluate(`document.querySelector('[data-action="close-sheet"]').click()`);
await sleep(350);
await evaluate(`document.querySelector('[data-action="generate-local"]').click()`);
await sleep(500);
const local = await evaluate(`(() => {
  const card = document.querySelector('.report-card');
  return { text: card ? card.querySelector('.report-body').innerText : '', foot: card ? card.querySelector('.report-foot').innerText : '', source: state.report?.source };
})()`);
check('local fallback report works', local.text.length >= 150 && local.source === 'local', `len=${local.text.length}`);
check('local fallback is labelled', local.foot.includes('本地规则生成'), local.foot.replace(/\n/g, ' | '));
await shot('v2-ai-local-report.png');

// BYOK storage must stay out of the app backup
await evaluate(`document.querySelector('[data-action="open-settings"]').click()`);
await sleep(300);
await evaluate(`document.querySelector('[data-action="open-ai"]').click()`);
await sleep(350);
await evaluate(`(() => {
  document.querySelector('input[name="apiKey"]').value = 'sk-test-local-only';
  document.querySelector('form[data-form="ai-config"]').requestSubmit();
})()`);
await sleep(700);
const stored = await evaluate(`(() => ({
  ai: localStorage.getItem('guijia.ai.v1') || '',
  stateJson: JSON.stringify(state),
  inState: JSON.stringify(state).includes('sk-test-local-only')
}))()`);
check('BYOK key is stored separately', stored.ai.includes('sk-test-local-only'), stored.ai.replace(/sk-test-local-only/, 'sk-***'));
check('BYOK key stays out of app state', !stored.inState);
await evaluate(`document.querySelector('[data-action="open-settings"]').click()`);
await sleep(350);
const configStatus = await evaluate(`document.querySelector('.sheet')?.innerText.includes('已配置 Key')`);
check('settings reflects BYOK config', configStatus === true);
await shot('v2-ai-settings-byok.png');

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
if (failed.length) process.exitCode = 1;
ws.close();
edge.kill();
