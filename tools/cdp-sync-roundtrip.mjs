import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9352;
const ROOT = path.resolve(process.argv[2] || '.');
const OUT = path.join(ROOT, 'shots');
const PROFILE = path.join(OUT, '.sync-roundtrip-profile');
const BASE = 'https://guijia-life-coach.netlify.app/';
const CODE = 'ZZTEST' + Date.now().toString(36).toUpperCase().padEnd(26, 'X');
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
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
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
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

await cmd('Page.enable');
await cmd('Runtime.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cmd('Page.navigate', { url: BASE });
await sleep(2500);

const seeded = await evaluate(`(() => {
  const k = keyOf();
  const now = new Date().toISOString();
  state = normalizeState({
    ...defaultState(),
    updatedAt: Date.now(),
    sleep: [{ id: 'debug_sleep', date: k, bed: '23:00', wake: '06:30', hours: 7.5, updatedAt: now }],
    insights: [{ id: 'debug_insight', date: k, text: '这是一条云端同步测试感悟', stage: 0, nextReview: addDays(k, 1), lastReviewed: null, createdAt: now }]
  });
  save({ sync: false });
  saveSyncConfig({ code: ${JSON.stringify(CODE)}, enabled: true, lastSyncedAt: 0, deviceId: 'debug-a' });
  return { sleep: state.sleep.length, insights: state.insights.length, updatedAt: state.updatedAt };
})()`);
await evaluate(`syncPush()`);
await sleep(1200);
const cloud = await evaluate(`fetchCloud().then(c => ({ empty: c.empty, sleep: c.state?.sleep?.length, insights: c.state?.insights?.length, updatedAt: c.updatedAt }))`);

// Simulate a fresh phone: drop local state, reload, reconnect same code, download.
await evaluate(`localStorage.clear(); location.reload()`);
await sleep(2500);
await evaluate(`saveSyncConfig({ code: ${JSON.stringify(CODE)}, enabled: true, lastSyncedAt: 0, deviceId: 'debug-b' })`);
const adopted = await evaluate(`fetchCloud().then(c => { adoptCloud(c); return { empty: c.empty, sleep: state.sleep.length, insights: state.insights.length, sleepDate: state.sleep[0]?.date, insightText: state.insights[0]?.text, stored: JSON.parse(localStorage.getItem('guijia.life.v2')).sleep.length }; })`);

// Simulate an empty phone with a newer local timestamp: push must merge, not erase cloud.
const merged = await evaluate(`(async () => {
  state = normalizeState({ ...defaultState(), updatedAt: Date.now() + 5000 });
  save({ sync: false });
  const ok = await syncPush({ silent: true });
  return { ok, sleep: state.sleep.length, insights: state.insights.length };
})()`);
const cloudAfterMerge = await evaluate(`fetchCloud().then(c => ({ sleep: c.state?.sleep?.length, insights: c.state?.insights?.length }))`);

// Simulate a cloud snapshot containing only today, while local also has yesterday:
// adopting cloud must keep the local-only yesterday insight.
const adoptUnion = await evaluate(`(() => {
  const k = keyOf();
  const y = addDays(k, -1);
  state.insights.push({ id: 'local_yesterday', date: y, text: '昨天的感悟', stage: 0, nextReview: addDays(y, 1), lastReviewed: null, createdAt: new Date().toISOString() });
  save({ sync: false });
  const cloudOnlyToday = normalizeState({
    ...state,
    sleep: [],
    insights: state.insights.filter(item => item.date === k),
    updatedAt: Date.now() + 10000
  });
  adoptCloud({ state: cloudOnlyToday, updatedAt: Date.now() + 10000 });
  return { dates: state.insights.map(item => item.date).sort(), count: state.insights.length };
})()`);
await sleep(2200);

const sameDayMerge = await evaluate(`(() => {
  const k = keyOf();
  const mk = (id, text) => ({ id, date: k, text, stage: 0, nextReview: addDays(k, 1), lastReviewed: null, createdAt: new Date().toISOString() });
  const local = normalizeState({ ...state, insights: [mk('a', 'A'), mk('b', 'B')], updatedAt: Date.now() });
  const remote = normalizeState({ ...state, insights: [mk('c', 'C')], updatedAt: Date.now() + 1000 });
  return mergeCloudState(local, remote, 'remote').insights.length;
})()`);

// Clean up the test slot.
await evaluate(`fetch('/api/sync', { method: 'DELETE', headers: { Authorization: 'Bearer ' + ${JSON.stringify(CODE)} } }).then(r => r.status)`);

console.log(JSON.stringify({ code: CODE, seeded, cloud, adopted, merged, cloudAfterMerge, adoptUnion, sameDayMerge, errors }, null, 2));
await cmd('Browser.close').catch(() => {});
edge.kill();
