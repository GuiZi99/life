import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9337;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(OUT, '.cdp-v2-test-profile');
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
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

// Start clean
await navigate(BASE);
await evaluate(`localStorage.clear()`);
await navigate(BASE, 1100);

check('4 tabs', await evaluate(`document.querySelectorAll('.tabbar a').length`) === 4);
const expectedDay = await evaluate(`(() => {
  const d = new Date();
  const start = new Date(d.getFullYear(), 0, 1);
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.floor((today - start) / 86400000) + 1;
})()`);
check('day of year', (await evaluate(`document.querySelector('.date-line').textContent`)).includes(`今年第 ${expectedDay} 天`));

const expectedChores = await evaluate(`(() => {
  const d = new Date();
  const day = d.getDay();
  let n = 2; // 每天：洗内裤袜子、物件归位
  if (day === 1) n += 1; // 丢垃圾，周一
  if (day === 0 || day === 3) n += 2; // 扫地拖地 + 洗衣服，周三/周日
  if (day === 6) n += 1; // 卫生间，周六
  const anchor = new Date(2026, 10, 22); // 换洗床单，从 11/22 起每两周
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.floor((today - anchor) / 86400000);
  if (day === 0 && days >= 0 && days % 14 === 0) n += 1;
  return n;
})()`);
check(`today chores (${expectedChores})`, await evaluate(`document.querySelectorAll('.task-row').length`) === expectedChores,
  await evaluate(`document.querySelectorAll('.task-row').length`));
check('empty state saved', await evaluate(`!!localStorage.getItem('guijia.life.v2')`) === false);

// Toggle first chore, check persistence
const firstTitle = await evaluate(`document.querySelector('.task-row .task-copy b').textContent`);
await evaluate(`document.querySelector('.task-check').click()`);
await sleep(400);
const progress = await evaluate(`document.querySelector('.focus-number').textContent.replace(/\\s+/g,'')`);
check('chore toggle updates progress', progress === `1/${expectedChores}`, `${firstTitle} → ${progress}`);
const savedAfterToggle = await evaluate(`JSON.parse(localStorage.getItem('guijia.life.v2')).choresDone`);
check('chore persisted', Object.values(savedAfterToggle).some((ids) => ids.length === 1));
await navigate(BASE, 1000);
check('chore survives reload', await evaluate(`document.querySelectorAll('.task-row.is-done').length`) === 1);

// Savings
await evaluate(`location.hash='#/modules'`);
await sleep(550);
await evaluate(`document.querySelector('[data-action="record-savings"]').click()`);
await sleep(450);
await evaluate(`document.querySelector('[data-form="savings"] input[name="amount"]').value = '3565'`);
await evaluate(`document.querySelector('[data-form="savings"]').requestSubmit()`);
await sleep(550);
const savingCard = await evaluate(`document.querySelector('.money-card .module-value').textContent.replace(/\\s+/g,' ')`);
check('saving update', savingCard.includes('3,565'), savingCard);

// Workout
await evaluate(`location.hash='#/modules'`);
await sleep(500);
await evaluate(`document.querySelector('[data-action="record-workout"]').click()`);
await sleep(450);
await evaluate(`document.querySelector('[data-form="workout"] input[name="min"]').value = '30'`);
await evaluate(`document.querySelector('[data-form="workout"]').requestSubmit()`);
await sleep(550);
const bodyCard = await evaluate(`document.querySelector('.body-card .module-value').textContent.replace(/\\s+/g,' ')`);
check('workout update', bodyCard.includes('1') && bodyCard.includes('3'), bodyCard);

// Sleep
await evaluate(`document.querySelector('[data-action="record-sleep"]').click()`);
await sleep(450);
await evaluate(`document.querySelector('[data-form="sleep"] input[name="bed"]').value = '23:50'`);
await evaluate(`document.querySelector('[data-form="sleep"] input[name="wake"]').value = '07:20'`);
await evaluate(`document.querySelector('[data-form="sleep"]').requestSubmit()`);
await sleep(550);
const sleepCard = await evaluate(`document.querySelector('.sleep-card .module-value').textContent.replace(/\\s+/g,' ')`);
check('sleep hours', sleepCard.includes('7.5'), sleepCard);

// Insight: save the words as they are, no generated reminder
await evaluate(`location.hash='#/insights'`);
await sleep(550);
const originalInsight = '让ai做编码的活，人做解码的活，把生活中的流程和卡点重新梳理，用ai做成定制化程序，帮助目标完成。';
await evaluate(`document.querySelector('[data-form="insight"] textarea').value = ${JSON.stringify(originalInsight)}`);
await evaluate(`document.querySelector('[data-form="insight"]').requestSubmit()`);
await sleep(550);
const rows = await evaluate(`document.querySelectorAll('.reminder-row').length`);
check('insight library', rows === 1, `${rows} row`);
check('insight saved verbatim', await evaluate(`document.querySelector('.reminder-row .reminder-text').textContent.trim()`) === originalInsight);
const storedInsight = await evaluate(`JSON.parse(localStorage.getItem('guijia.life.v2')).insights[0]`);
check('no generated reminder field', storedInsight.text === originalInsight && storedInsight.reminder === undefined);

await evaluate(`document.querySelector('textarea[name="text"]').value = '今天有点累，但还是把袜子洗了。';`);
await evaluate(`document.querySelector('[data-form="insight"]').requestSubmit()`);
await sleep(600);
const twoInsights = await evaluate(`JSON.parse(localStorage.getItem('guijia.life.v2')).insights`);
check('multiple insights per day', twoInsights.length === 2 && twoInsights.every(item => item.text), `${twoInsights.length} insights`);
check('both insights visible', await evaluate(`document.querySelectorAll('.reminder-row').length`) === 2);
check('insight input clears', await evaluate(`document.querySelector('textarea[name="text"]').value`) === '');

await evaluate(`[...document.querySelectorAll('[data-action="review-reminder"]')].find(btn => btn.closest('.reminder-row').innerText.includes('袜子')).click()`);
await sleep(500);
const reviewedSock = await evaluate(`JSON.parse(localStorage.getItem('guijia.life.v2')).insights.find(item => item.text.includes('袜子')).stage`);
check('review advances stage', reviewedSock === 1, `stage ${reviewedSock}`);

const promptHasBoth = await evaluate(`(() => {
  const prompt = buildAIPrompt(new Date());
  return prompt.includes('让ai做编码的活') && prompt.includes('把袜子洗了');
})()`);
check('AI prompt includes all today insights', promptHasBoth === true);

// Coach (this regression uses the local fallback; AI path is in cdp-ai-test)
await evaluate(`location.hash='#/coach'`);
await sleep(500);
const hasLocalFallback = await evaluate(`!!document.querySelector('[data-action="generate-local"]')`);
check('coach offers local fallback without key', hasLocalFallback === true);
await evaluate(`document.querySelector('[data-action="generate-local"]').click()`);
await sleep(700);
const reportLen = await evaluate(`document.querySelector('.report-body').innerText.replace(/\\s+/g,'').length`);
const reportText = await evaluate(`document.querySelector('.report-body').innerText`);
check('report length 150-500', reportLen >= 150 && reportLen <= 500, `${reportLen} chars`);
check('report has tomorrow + five years', reportText.includes('明天可以试') && reportText.includes('五年后的你'));

// Settings / dark / 360
await evaluate(`document.querySelector('[data-action="open-settings"]').click()`);
await sleep(450);
check('settings sheet', await evaluate(`!!document.querySelector('.settings-group')`));
await evaluate(`document.querySelector('.switch').click()`);
await sleep(500);
check('dark theme', await evaluate(`document.documentElement.dataset.theme`) === 'dark');
await evaluate(`document.querySelector('[data-action="close-sheet"]').click()`);
await sleep(400);
await cmd('Emulation.setDeviceMetricsOverride', {
  width: 360, height: 780, deviceScaleFactor: 2, mobile: true, screenWidth: 360, screenHeight: 780
});
await evaluate(`location.hash='#/today'`);
await sleep(500);
const scrollWidth = await evaluate(`document.documentElement.scrollWidth`);
check('360 no horizontal overflow', scrollWidth <= 360, `${scrollWidth}px`);

// Backup / restore / reset
await evaluate(`document.querySelector('[data-action="open-settings"]').click()`);
await sleep(450);
await evaluate(`window.confirm = () => true;
  window.__exportName = null;
  window.__backupBlob = null;
  const oldCreate = URL.createObjectURL;
  URL.createObjectURL = (b) => { window.__backupBlob = b; return oldCreate(b); };
  const oldClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { window.__exportName = this.download; };
  exportBackup();
  HTMLAnchorElement.prototype.click = oldClick;`);
await sleep(350);
const exported = await evaluate(`(async () => {
  const text = await window.__backupBlob.text();
  const data = JSON.parse(text);
  return { name: window.__exportName, version: data.version, insights: data.insights.length };
})()`);
check('export backup', String(exported.name || '').startsWith('归家-备份-') && exported.version === 2, JSON.stringify(exported));

await evaluate(`(async () => {
  const text = await window.__backupBlob.text();
  const data = JSON.parse(text);
  data.theme = 'light';
  data.savings = [{ id: 'import-test', month: data.savings[0].month, amount: 9999, updatedAt: new Date().toISOString() }];
  const file = new File([JSON.stringify(data)], 'backup.json', { type: 'application/json' });
  const dt = new DataTransfer();
  dt.items.add(file);
  const input = document.querySelector('#import-file');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`);
await sleep(800);
const imported = await evaluate(`JSON.parse(localStorage.getItem('guijia.life.v2'))`);
check('import backup', imported.savings?.[0]?.amount === 9999 && imported.theme === 'light', `saved=${imported.savings?.[0]?.amount}`);

await evaluate(`document.querySelector('[data-action="open-settings"]').click()`);
await sleep(450);
await evaluate(`document.querySelector('[data-action="reset-data"]').click()`);
await sleep(600);
const reset = await evaluate(`JSON.parse(localStorage.getItem('guijia.life.v2'))`);
check('reset clears records', reset.insights.length === 0 && !reset.report && reset.savings.length === 0, `insights=${reset.insights.length}`);

await evaluate(`location.hash='#/coach'`);
await sleep(600);
const emptyCoach = await evaluate(`document.querySelector('.stat-strip')?.innerText || ''`);
check('empty coach has no dangling unit', !emptyCoach.includes('—h'), emptyCoach.replace(/\\s+/g, ' '));

console.log(`\n${results.filter(r => r.ok).length}/${results.length} PASS`);
console.log(`JS errors: ${errors.length}`);
for (const e of errors) console.log('ERR ' + e);

await cmd('Browser.close').catch(() => {});
ws.close();
edge.kill();
await sleep(400);
process.exit(results.every(r => r.ok) && errors.length === 0 ? 0 : 1);
