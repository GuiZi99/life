import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9334;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(ROOT, 'shots', '.cdp-test-profile');
const BASE = 'http://127.0.0.1:8765/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await mkdir(OUT, { recursive: true });
await rm(PROFILE, { recursive: true, force: true });

const edge = spawn(EDGE, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
  '--hide-scrollbars', '--remote-allow-origins=*', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`, 'about:blank',
], { stdio: 'ignore' });

async function targets() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(150);
  }
  throw new Error('CDP did not start');
}

const list = await targets();
const target = list.find((t) => t.type === 'page') || list[0];
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let seq = 0;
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
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
});
const cmd = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});

await cmd('Page.enable');
await cmd('Runtime.enable');
await cmd('Page.bringToFront');
await cmd('Emulation.setDeviceMetricsOverride', {
  width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
});
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

const evaluate = async (expression) => {
  const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

async function go(url, wait = 1100) {
  await cmd('Page.navigate', { url });
  await sleep(wait);
}

async function click(selector) {
  const ok = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false; e.click(); return true; })()`);
  if (!ok) throw new Error('missing selector: ' + selector);
  await sleep(350);
}

async function fill(selector, value) {
  const ok = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false; e.value = ${JSON.stringify(String(value))}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  if (!ok) throw new Error('missing selector: ' + selector);
}

async function submit(selector) {
  const ok = await evaluate(`(() => { const f = document.querySelector(${JSON.stringify(selector)}); if (!f) return false; f.requestSubmit(); return true; })()`);
  if (!ok) throw new Error('missing form: ' + selector);
  await sleep(600);
}

async function shot(name) {
  const { data } = await cmd('Page.captureScreenshot', { format: 'png', fromSurface: true });
  await writeFile(path.join(OUT, name), Buffer.from(data, 'base64'));
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
}

// 1. Toggle a task.
await go(`${BASE}?demo=1#/today`, 1600);
const beforeDone = await evaluate(`document.querySelectorAll('.task-row.is-done').length`);
await click('.task-row [data-action="toggle-task"]');
const afterDone = await evaluate(`document.querySelectorAll('.task-row.is-done').length`);
const toast1 = await evaluate(`document.querySelector('#toast').textContent`);
check('task toggle', afterDone >= beforeDone && toast1.includes('完成'), `done ${beforeDone}→${afterDone}, toast=${toast1}`);

// 2. Add an expense.
await click('#fab');
await click('#layer-root [data-action="money-add"][data-type="expense"]');
await fill('#money-amount', 88);
await submit('[data-form="money"]');
const expenseCount = await evaluate(`state.finance.expenses.length`);
const hasExpense = await evaluate(`state.finance.expenses.some(e => e.amount === 88)`);
check('expense submit', hasExpense, `entries=${expenseCount}`);

// 3. Create a weekly task.
await go(`${BASE}?demo=1#/plan`);
await click('[data-action="task-new"]');
await fill('input[name="title"]', '测试周任务');
await click('input[name="cadence"][value="weekly"]');
await submit('[data-form="task"]');
const newTask = await evaluate(`state.tasks.find(t => t.title === '测试周任务')`);
check('weekly task submit', !!newTask && newTask.cadence.type === 'weekly', JSON.stringify(newTask && newTask.cadence));

// 4. Save a review.
await go(`${BASE}?demo=1#/review`);
await click('[data-action="rate"][data-value="4"]');
await fill('textarea[name="wins"]', '这周有好好吃饭。');
await fill('textarea[name="stuck"]', '晚上时间有点碎。');
await fill('input[name="focus"]', '先把睡眠稳住。');
await submit('[data-form="review"]');
const review = await evaluate(`state.reviews.find(r => r.weekStart === keyOf(startOfWeek()))`);
check('review submit', !!review && review.rating === 4 && review.wins.includes('好好吃饭'), review ? `rating=${review.rating}` : 'missing');

// 5. Check-in defaults and submit.
await go(`${BASE}?demo=1#/today`);
await click('[data-action="checkin"]');
const checkedEnergy = await evaluate(`document.querySelector('input[name="energy"]:checked')?.value`);
await shot('19-checkin-default.png');
await submit('[data-form="checkin"]');
const checkin = await evaluate(`state.checkins.find(c => c.date === keyOf())`);
check('checkin defaults', checkedEnergy === '3' && !!checkin && checkin.energy === 3, `checked=${checkedEnergy}, saved=${checkin && checkin.energy}`);

// 6. Dark mode.
await go(`${BASE}?demo=1#/settings`);
await click('[data-action="theme-toggle"]');
const theme = await evaluate(`document.documentElement.dataset.theme`);
check('dark theme toggle', theme === 'dark', theme);
await go(`${BASE}?demo=1#/today`);
await shot('20-dark-today.png');

// 7. Reset returns to onboarding and hides FAB.
await go(`${BASE}?demo=1#/settings`);
await evaluate(`window.confirm = () => true; true`);
await click('[data-action="reset-data"]');
await sleep(500);
const onboarding = await evaluate(`!!document.querySelector('.onboarding')`);
const fabShown = await evaluate(`document.querySelector('#fab').classList.contains('show')`);
check('reset onboarding', onboarding && !fabShown, `onboarding=${onboarding}, fab=${fabShown}`);
await shot('21-reset-onboarding.png');

console.log(`JS errors: ${errors.length}`);
for (const e of errors) console.log('ERR ' + e);
const failed = results.filter((r) => !r.ok).length;
console.log(`RESULT ${results.length - failed}/${results.length} passed`);
await cmd('Browser.close').catch(() => {});
ws.close();
edge.kill();
process.exit(failed ? 1 : 0);
