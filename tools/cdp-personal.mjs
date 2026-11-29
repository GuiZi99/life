import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9336;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(ROOT, 'shots', '.cdp-personal-profile');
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

async function go(url, wait = 1200) {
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

async function setCheck(selector, checked) {
  const ok = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false; e.checked = ${checked ? 'true' : 'false'}; e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  if (!ok) throw new Error('missing checkbox: ' + selector);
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

// 1. Step 1: rhythm.
await go(`${BASE}#/today`, 1600);
check('fresh profile opens interview', await evaluate(`!!document.querySelector('[data-form="onboarding-1"]') && document.querySelectorAll('.onb-step i').length === 4`));
await fill('input[name="name"]', '阿岚');
await fill('input[name="homeTime"]', '18:45');
await fill('input[name="bedtime"]', '23:15');
await shot('30-setup-1.png');
await submit('[data-form="onboarding-1"]');
check('step 1 → blockers', await evaluate(`!!document.querySelector('[data-form="onboarding-2"]')`));

// 2. Step 2: blockers, max 3.
await setCheck('input[name="blocker"][value="phone"]', true);
await setCheck('input[name="blocker"][value="chores"]', true);
await setCheck('input[name="blocker"][value="revenge"]', true);
await fill('input[name="blockerNote"]', '合租室友很少收拾公共区域');
await shot('31-setup-2.png');
await submit('[data-form="onboarding-2"]');
check('step 2 → chores', await evaluate(`!!document.querySelector('[data-form="onboarding-3"]')`));

// 3. Step 3: real chores + frequencies + custom.
await setCheck('input[name="chore"][value="trash"]', true);
await setCheck('input[name="chore"][value="bath"]', true);
await setCheck('input[name="chore"][value="dishes"]', true);
await fill('select[name="freq_bath"]', 'twice');
await fill('select[name="freq_dishes"]', 'weekly');
await fill('input[name="customChore"]', '浇花');
await fill('select[name="customFreq"]', 'monthly');
const countText = await evaluate(`({ text: document.querySelector('[data-chore-count]').textContent, checked: document.querySelectorAll('input[name="chore"]:checked').length, inForm: document.querySelectorAll('[data-form="onboarding-3"] input[name="chore"]:checked').length })`);
check('chore count updates', countText.text.includes('3'), JSON.stringify(countText));
await sleep(350);
await shot('32-setup-3.png');
await evaluate(`document.querySelector('#onboarding-root').scrollTop = 9999; true`);
await sleep(300);
await shot('32b-setup-3-bottom.png');
await evaluate(`document.querySelector('#onboarding-root').scrollTop = 0; true`);
await submit('[data-form="onboarding-3"]');

// 4. Step 4: summary + finish.
const summary = await evaluate(`document.querySelector('.onb-summary').textContent`);
check('summary mentions blockers and chores', summary.includes('手机') && summary.includes('倒垃圾') && summary.includes('浇花'), summary.replace(/\\s+/g, ' ').slice(0, 90));
await shot('33-setup-4.png');
await submit('[data-form="onboarding-4"]');

const saved = await evaluate(`({
  onboarded: state.onboarded,
  name: state.profile.name,
  homeTime: state.profile.homeTime,
  blockers: state.profile.blockers,
  note: state.profile.blockerNote,
  chores: state.profile.chores,
  personalized: state.profile.personalized,
  homeTasks: state.tasks.filter(t => t.area === 'home' && !t.archived).map(t => ({ title: t.title, cadence: t.cadence, source: t.source })),
  starterCount: state.tasks.filter(t => t.source === 'starter').length,
  insightTitle: blockerInsight().title
})`);
check('profile saved', saved.onboarded && saved.name === '阿岚' && saved.personalized, JSON.stringify({ name: saved.name, blockers: saved.blockers }));
check('chores saved with frequencies', saved.chores.length === 4 && saved.chores.find(c => c.title === '浇花')?.freq === 'monthly', JSON.stringify(saved.chores));
check('home tasks generated', saved.homeTasks.length === 4 && saved.homeTasks.some(t => t.title === '倒垃圾' && t.cadence.type === 'weekly'), saved.homeTasks.map(t => t.title).join(' / '));
check('no fixed template chores leaked', !saved.homeTasks.some(t => t.title === '厨房深度清洁' || t.title === '检查日用补给'), saved.homeTasks.map(t => t.title).join(' / '));
check('starter tasks kept', saved.starterCount >= 6, `starter=${saved.starterCount}`);
const freshStatus = await evaluate(`({ overdue: state.tasks.filter(t => !t.archived && taskStatus(t) === 'overdue').map(t => t.title), pending: state.tasks.filter(t => !t.archived && ['due','overdue'].includes(taskStatus(t))).length })`);
check('no false overdue on fresh setup', freshStatus.overdue.length === 0, JSON.stringify(freshStatus));

// 5. Home page keeps future chores visible, not just today's due ones.
await go(`${BASE}#/area/home`, 700);
const homeText = await evaluate(`document.querySelector('.view').textContent`);
check('home shows scheduled chores', homeText.includes('倒垃圾') && homeText.includes('洗碗') && homeText.includes('接下来'), homeText.replace(/\s+/g, ' ').slice(0, 140));
await shot('34c-personal-home.png');
await go(`${BASE}#/today`, 900);
const coachText = await evaluate(`document.querySelector('.coach-card').textContent`);
check('coach uses blocker', coachText.includes(saved.insightTitle.replace(/[。！]/g, '')), `${saved.insightTitle} / ${coachText.includes(saved.insightTitle)}`);
check('coach includes the blocker note', coachText.includes('合租室友'), coachText.replace(/\s+/g, ' ').slice(0, 120));
await shot('34-personal-today.png');
await evaluate(`document.querySelector('.coach-card').scrollIntoView({ block: 'center' }); true`);
await sleep(350);
await shot('34b-personal-coach.png');

// 6. Settings shows customization; reopen prefilled.
await go(`${BASE}#/settings`);
const settingsText = await evaluate(`document.querySelector('[data-action="restart-setup"]').textContent`);
check('settings customization row', settingsText.includes('重新定制') && settingsText.includes('4 项家务'), settingsText.replace(/\\s+/g, ' '));
await click('[data-action="restart-setup"]');
const prefilled = await evaluate(`({ name: document.querySelector('input[name="name"]').value, step: !!document.querySelector('[data-form="onboarding-1"]'), bars: document.querySelectorAll('.onb-step i').length })`);
check('recustomize prefilled', prefilled.name === '阿岚' && prefilled.step && prefilled.bars === 4, JSON.stringify(prefilled));
await shot('35-recustomize-1.png');

// 7. Max-3 guard on step 2, then finish with one chore removed.
await submit('[data-form="onboarding-1"]');
await setCheck('input[name="blocker"][value="late"]', true);
await submit('[data-form="onboarding-2"]');
const guard = await evaluate(`({ still: !!document.querySelector('[data-form="onboarding-2"]'), toast: document.querySelector('#toast').textContent })`);
check('max-3 blocker guard', guard.still && guard.toast.includes('3 个'), guard.toast);
await setCheck('input[name="blocker"][value="late"]', false);
await submit('[data-form="onboarding-2"]');

// Preserve task history before recustomizing.
await evaluate(`(() => { const t = state.tasks.find(x => x.title === '洗碗 / 清空水槽'); t.history.push(keyOf()); t.lastDone = keyOf(); save(); return true; })()`);
await setCheck('input[name="chore"][value="bath"]', false);
await submit('[data-form="onboarding-3"]');
await submit('[data-form="onboarding-4"]');

const after = await evaluate(`({
  homeTasks: state.tasks.filter(t => t.area === 'home').map(t => ({ title: t.title, archived: !!t.archived, source: t.source, history: t.history.length })),
  chores: state.profile.chores.map(c => c.title),
  customCount: state.tasks.filter(t => t.title === '浇花').length
})`);
check('recustomize archives removed chore', after.chores.length === 3 && after.homeTasks.find(t => t.title === '卫生间清洁')?.archived === true, JSON.stringify(after.chores));
check('recustomize keeps custom without duplicate', after.customCount === 1 && after.chores.includes('浇花'), `count=${after.customCount}`);
check('recustomize preserves history', after.homeTasks.find(t => t.title === '洗碗 / 清空水槽')?.history === 1, JSON.stringify(after.homeTasks.find(t => t.title === '洗碗 / 清空水槽')));
await shot('36-personal-settings.png');

// 8. Cancelling re-customization leaves the current setup untouched.
await click('[data-action="restart-setup"]');
await click('[data-action="onboarding-skip"]');
const cancelled = await evaluate(`({ onboarding: !!document.querySelector('.onboarding'), chores: state.profile.chores.length })`);
check('cancel recustomize keeps setup', !cancelled.onboarding && cancelled.chores === 3, JSON.stringify(cancelled));

// 9. Narrow 360px viewport still has no horizontal overflow.
await cmd('Emulation.setDeviceMetricsOverride', { width: 360, height: 780, deviceScaleFactor: 2, mobile: true });
await go(`${BASE}#/settings`, 500);
await click('[data-action="restart-setup"]');
await submit('[data-form="onboarding-1"]');
await shot('37-360-setup-2.png');
const narrow2 = await evaluate(`({ w: innerWidth, sw: document.documentElement.scrollWidth })`);
check('360 step 2 fits', narrow2.w === 360 && narrow2.sw === 360, JSON.stringify(narrow2));
await submit('[data-form="onboarding-2"]');
await shot('38-360-setup-3.png');
const narrow3 = await evaluate(`({ w: innerWidth, sw: document.documentElement.scrollWidth })`);
check('360 step 3 fits', narrow3.w === 360 && narrow3.sw === 360, JSON.stringify(narrow3));

console.log(`JS errors: ${errors.length}`);
for (const e of errors) console.log('ERR ' + e);
const failed = results.filter((r) => !r.ok).length;
console.log(`RESULT ${results.length - failed}/${results.length} passed`);
await cmd('Browser.close').catch(() => {});
ws.close();
edge.kill();
process.exit(failed ? 1 : 0);
