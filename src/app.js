/* ============================================================
   归家 · v2 app
   路由、渲染、交互、备份
   ============================================================ */

let currentRoute = parseRoute();
let sheetTimer = null;
let toastTimer = null;
let renderedDay = keyOf();

function parseRoute() {
  const hash = String(location.hash || '').replace(/^#\/?/, '').split('?')[0];
  if (['modules', 'insights', 'coach'].includes(hash)) return hash;
  return 'today';
}

function viewFor(route, now) {
  if (route === 'modules') return modulesView(now);
  if (route === 'insights') return insightView(now);
  if (route === 'coach') return coachView(now);
  return todayView(now);
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const meta = document.getElementById('theme-color');
  if (meta) meta.content = state.theme === 'dark' ? '#111714' : '#F4EFE4';
}

function render(options = {}) {
  const now = new Date();
  currentRoute = parseRoute();
  renderedDay = keyOf(now);
  const root = document.getElementById('view');
  if (!root) return;
  root.innerHTML = viewFor(currentRoute, now);
  document.querySelectorAll('.tabbar a[data-tab]').forEach(link => {
    const active = link.dataset.tab === currentRoute;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (!options.keepScroll) window.scrollTo(0, 0);
}

function navigateTo(route) {
  const hash = `#/${route}`;
  if (location.hash === hash) {
    render();
    return;
  }
  location.hash = hash;
}

function clearToast() {
  clearTimeout(toastTimer);
  const el = document.getElementById('toast');
  if (el) el.classList.remove('is-visible');
}

function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  clearTimeout(toastTimer);
  el.textContent = message;
  el.classList.add('is-visible');
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

/* ---------- sheet ---------- */

function openSheet(html) {
  const layer = document.getElementById('layer-root');
  if (!layer) return;
  clearToast();
  clearTimeout(sheetTimer);
  layer.innerHTML = `<div class="scrim" data-action="close-sheet"></div>
    <section class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-grip" aria-hidden="true"></div>
      ${html}
    </section>`;
  layer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('sheet-open');
  const sheet = layer.querySelector('.sheet');
  requestAnimationFrame(() => sheet && sheet.classList.add('is-open'));
  if (sheet) sheet.scrollTop = 0;
}

function setSheet(html) {
  const layer = document.getElementById('layer-root');
  const sheet = layer && layer.querySelector('.sheet');
  if (!sheet) return;
  sheet.innerHTML = `<div class="sheet-grip" aria-hidden="true"></div>${html}`;
  sheet.scrollTop = 0;
}

function closeSheet() {
  const layer = document.getElementById('layer-root');
  if (!layer) return;
  const sheet = layer.querySelector('.sheet');
  if (!sheet) return;
  sheet.classList.remove('is-open');
  layer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('sheet-open');
  clearTimeout(sheetTimer);
  sheetTimer = setTimeout(() => {
    layer.innerHTML = '';
  }, 280);
}

/* ---------- backup ---------- */

function exportBackup() {
  const data = JSON.stringify(state, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `归家-备份-${keyOf()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast('备份已经导出');
}

function importBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      const data = parsed && parsed.data ? parsed.data : parsed;
      if (!looksLikeState(data)) throw new Error('格式不对');
      if (!window.confirm('导入会覆盖当前设备上的记录，确定继续吗？')) return;
      state = normalizeState(data);
      save();
      applyTheme();
      closeSheet();
      render();
      toast('备份已经导入');
    } catch (err) {
      toast('这个文件不是归家的备份');
    }
  };
  reader.onerror = () => toast('读取文件失败');
  reader.readAsText(file);
}

/* ---------- cloud sync ---------- */

const SYNC_STORAGE_KEY = 'guijia.sync.v1';
const SYNC_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let syncRuntime = { busy: false, error: '', lastAt: 0, cloud: null };
let syncTimer = null;
let syncApplying = false;

function defaultSyncConfig() {
  return {
    code: '',
    enabled: false,
    lastSyncedAt: 0,
    deviceId: (crypto.randomUUID ? crypto.randomUUID() : 'dev-' + Math.random().toString(36).slice(2, 12))
  };
}

function normalizeSyncCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 80);
}

function formatSyncCode(code) {
  return normalizeSyncCode(code).replace(/(.{4})/g, '$1 ').trim();
}

function generatedSyncCode() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => SYNC_ALPHABET[b % SYNC_ALPHABET.length]).join('');
}

function loadSyncConfig() {
  const base = defaultSyncConfig();
  try {
    const raw = localStorage.getItem(SYNC_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const code = normalizeSyncCode(parsed.code);
    return {
      code,
      enabled: Boolean(parsed.enabled && code.length >= 20),
      lastSyncedAt: Number(parsed.lastSyncedAt) || 0,
      deviceId: String(parsed.deviceId || base.deviceId).slice(0, 80)
    };
  } catch (err) {
    return base;
  }
}

function saveSyncConfig(config) {
  localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify({
    code: normalizeSyncCode(config.code),
    enabled: Boolean(config.enabled),
    lastSyncedAt: Number(config.lastSyncedAt) || 0,
    deviceId: String(config.deviceId || '').slice(0, 80)
  }));
}

function syncStatusText() {
  const cfg = loadSyncConfig();
  if (!cfg.enabled || !cfg.code) return '未开启 · 用同步码连接';
  if (syncRuntime.busy) return '正在同步…';
  if (syncRuntime.error) return '同步失败 · 点击查看';
  if (cfg.lastSyncedAt) {
    const t = new Date(cfg.lastSyncedAt);
    return `已连接 · ${pad2(t.getHours())}:${pad2(t.getMinutes())} 同步`;
  }
  return '已连接 · 等待首次同步';
}

function syncB64(bytes) {
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return btoa(binary);
}

function syncBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

async function syncKey(code) {
  if (!crypto.subtle) throw new Error('云端同步需要 HTTPS 或 localhost。');
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode('guijia-sync:' + normalizeSyncCode(code)),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: new TextEncoder().encode('guijia-sync-v1'), iterations: 120000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptSync(value, code) {
  const key = await syncKey(code);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(value))
  );
  const bytes = new Uint8Array(iv.length + cipher.byteLength);
  bytes.set(iv, 0);
  bytes.set(new Uint8Array(cipher), iv.length);
  return syncB64(bytes);
}

async function decryptSync(payload, code) {
  const bytes = syncBytes(payload);
  if (bytes.length < 17) throw new Error('云端数据损坏。');
  const key = await syncKey(code);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, 12) },
    key,
    bytes.slice(12)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

async function syncApi(method, body, extraHeaders = {}) {
  const cfg = loadSyncConfig();
  if (!cfg.code) throw new Error('还没有设置同步码。');
  const res = await fetch('/api/sync', {
    method,
    cache: 'no-store',
    headers: {
      'Authorization': 'Bearer ' + cfg.code,
      'Content-Type': 'application/json',
      ...extraHeaders
    },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try { data = await res.json(); } catch (err) { data = {}; }
  if (res.status === 404) return { empty: true };
  if (!res.ok || !data.ok) throw new Error(data.error || `同步失败（${res.status}）`);
  return data;
}

async function fetchCloud() {
  const cfg = loadSyncConfig();
  const data = await syncApi('GET');
  if (data.empty) {
    syncRuntime.cloud = { sleep: 0, insights: 0, updatedAt: 0 };
    return { empty: true };
  }
  const decoded = await decryptSync(data.payload, cfg.code);
  const remoteState = normalizeState(decoded.state || decoded);
  const summary = {
    sleep: remoteState.sleep.length,
    insights: remoteState.insights.length,
    updatedAt: Number(decoded.updatedAt || data.updatedAt || remoteState.updatedAt) || 0
  };
  syncRuntime.cloud = summary;
  return {
    empty: false,
    state: remoteState,
    updatedAt: summary.updatedAt
  };
}

function mergeCloudState(local, remote, prefer = 'local') {
  const merged = { ...local };
  const byKey = (localList, remoteList, keyFn) => {
    const map = new Map();
    const first = prefer === 'local' ? remoteList : localList;
    const second = prefer === 'local' ? localList : remoteList;
    (first || []).forEach(item => { if (item) map.set(keyFn(item), item); });
    (second || []).forEach(item => { if (item) map.set(keyFn(item), item); });
    return [...map.values()];
  };
  merged.choresDone = { ...(remote.choresDone || {}) };
  Object.entries(local.choresDone || {}).forEach(([date, ids]) => {
    merged.choresDone[date] = [...new Set([...(merged.choresDone[date] || []), ...(ids || [])])];
  });
  merged.savings = byKey(local.savings, remote.savings, item => item.month);
  merged.workouts = byKey(local.workouts, remote.workouts, item => item.id || `${item.date}|${item.type}|${item.min}`);
  merged.sleep = byKey(local.sleep, remote.sleep, item => item.date);
  merged.insights = byKey(local.insights, remote.insights, item => item.id || `${item.date}|${item.text}`);
  if (prefer === 'remote') {
    if (remote.report) merged.report = remote.report;
  } else if (!merged.report) {
    merged.report = remote.report || null;
  }
  merged.updatedAt = Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0);
  return normalizeState(merged);
}

async function syncPush(options = {}) {
  const cfg = loadSyncConfig();
  if (!cfg.enabled || !cfg.code) return false;
  let cloud = null;
  try {
    cloud = await fetchCloud();
  } catch (err) {
    syncRuntime.error = String(err.message || err).slice(0, 160);
    if (!options.silent) toast(syncRuntime.error);
    return false;
  }
  if (cloud && !cloud.empty) {
    // 上传前先合并云端，避免手机的空状态覆盖电脑已有的睡眠/感悟。
    state = mergeCloudState(state, cloud.state);
    save({ touch: false, sync: false });
  }
  state.updatedAt = Date.now();
  try {
    const payload = await encryptSync({ state, updatedAt: state.updatedAt }, cfg.code);
    await syncApi('PUT', {
      payload,
      updatedAt: state.updatedAt,
      deviceId: cfg.deviceId
    }, {
      'X-Sync-Sleep': String(state.sleep.length),
      'X-Sync-Insights': String(state.insights.length)
    });
    cfg.lastSyncedAt = Date.now();
    saveSyncConfig(cfg);
    syncRuntime.error = '';
    syncRuntime.cloud = { sleep: state.sleep.length, insights: state.insights.length, updatedAt: state.updatedAt };
    if (!options.silent) toast('本机记录已合并并上传');
    return true;
  } catch (err) {
    syncRuntime.error = String(err.message || err).slice(0, 160);
    if (!options.silent) toast(syncRuntime.error);
    return false;
  }
}

function adoptCloud(cloud) {
  syncApplying = true;
  // 以云端同日期记录为准，但保留本机独有的睡眠/感悟，避免任何一端被整份覆盖。
  state = mergeCloudState(state, cloud.state, 'remote');
  state.updatedAt = Date.now();
  save({ touch: false, sync: false });
  syncApplying = false;
  applyTheme();
  render();
  // 把本机独有、云端还没有的记录补传回去。
  scheduleCloudSync();
}

async function syncNow(options = {}) {
  const cfg = loadSyncConfig();
  if (!cfg.enabled) {
    if (!options.silent) openSheet(syncSheet());
    return;
  }
  if (syncRuntime.busy) return;
  syncRuntime.busy = true;
  syncRuntime.error = '';
  try {
    const cloud = await fetchCloud();
    if (cloud.empty) {
      await syncPush({ silent: true });
    } else if (cloud.updatedAt > (state.updatedAt || 0)) {
      const ok = options.silent ? true : window.confirm('云端有比本机更新的记录。用云端覆盖本机吗？取消则保留本机。');
      if (ok) {
        adoptCloud(cloud);
        cfg.lastSyncedAt = Date.now();
        saveSyncConfig(cfg);
        if (!options.silent) toast('已合并云端记录，本机独有记录也保留了');
      }
    } else if ((state.updatedAt || 0) > cloud.updatedAt) {
      // 手机上刚打开、还是空白状态时，不要用空白记录覆盖云端已有的睡眠/感悟。
      const localBlank = state.sleep.length === 0 && state.insights.length === 0;
      const cloudHasRecords = cloud.state.sleep.length > 0 || cloud.state.insights.length > 0;
      if (options.silent && localBlank && cloudHasRecords) {
        adoptCloud(cloud);
        cfg.lastSyncedAt = Date.now();
        saveSyncConfig(cfg);
      } else {
        await syncPush({ silent: true });
      }
    } else {
      cfg.lastSyncedAt = Date.now();
      saveSyncConfig(cfg);
    }
  } catch (err) {
    syncRuntime.error = String(err.message || err).slice(0, 160);
    if (!options.silent) toast(syncRuntime.error);
  } finally {
    syncRuntime.busy = false;
    if (currentRoute === 'modules' || currentRoute === 'coach') render({ keepScroll: true });
    if (document.querySelector('.sheet')) setSheet(syncSheet());
  }
}

async function connectSync(code) {
  const cfg = loadSyncConfig();
  cfg.code = normalizeSyncCode(code);
  cfg.enabled = true;
  saveSyncConfig(cfg);
  syncRuntime.busy = true;
  syncRuntime.error = '';
  try {
    const cloud = await fetchCloud();
    if (cloud.empty) {
      await syncPush({ silent: true });
      toast('云端已建立，本机记录上传完成');
    } else {
      const useCloud = window.confirm('这个同步码已有云端记录。确定用云端覆盖本机吗？取消则用本机覆盖云端。');
      if (useCloud) {
        adoptCloud(cloud);
        cfg.lastSyncedAt = Date.now();
        saveSyncConfig(cfg);
        toast('已连接，云端为主，本机独有记录也保留了');
      } else {
        cfg.lastSyncedAt = 0;
        saveSyncConfig(cfg);
        toast('已保留本机记录，云端没有改动；需要覆盖云端时点“上传本机”');
        closeSheet();
        render();
        return;
      }
    }
    closeSheet();
    render();
  } catch (err) {
    syncRuntime.error = String(err.message || err).slice(0, 160);
    toast(syncRuntime.error);
  } finally {
    syncRuntime.busy = false;
    if (document.querySelector('.sheet')) setSheet(syncSheet());
  }
}

async function downloadCloud() {
  const cfg = loadSyncConfig();
  if (!cfg.enabled || !cfg.code) {
    openSheet(syncSheet());
    return;
  }
  syncRuntime.busy = true;
  try {
    const cloud = await fetchCloud();
    if (cloud.empty) {
      toast('云端没有记录。请确认手机同步码尾号和电脑完全一致，并先在电脑点“上传本机”');
      return;
    }
    if (!window.confirm('从云端下载会覆盖本机记录，确定继续吗？')) return;
    adoptCloud(cloud);
    cfg.lastSyncedAt = Date.now();
    saveSyncConfig(cfg);
    toast('已从云端下载并合并，本机独有记录也保留了');
  } catch (err) {
    toast(String(err.message || err).slice(0, 160));
  } finally {
    syncRuntime.busy = false;
    if (document.querySelector('.sheet')) setSheet(syncSheet());
  }
}

function scheduleCloudSync() {
  if (syncApplying) return;
  const cfg = loadSyncConfig();
  if (!cfg.enabled || !cfg.code) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (!syncRuntime.busy) syncNow({ silent: true });
  }, 1600);
}

async function initCloudSync() {
  const cfg = loadSyncConfig();
  if (!cfg.enabled || !cfg.code) return;
  await syncNow({ silent: true });
}

/* ---------- ai report ---------- */

const AI_STORAGE_KEY = 'guijia.ai.v1';
const AI_DEFAULT_MODEL = 'deepseek-flash';
const AI_KNOWN_MODELS = ['deepseek-flash', 'deepseek-v4-pro'];
let aiRuntime = { loading: false, error: '', server: null };

function defaultAIConfig() {
  return { model: AI_DEFAULT_MODEL, key: '' };
}

function loadAIConfig() {
  try {
    const raw = localStorage.getItem(AI_STORAGE_KEY);
    if (!raw) return defaultAIConfig();
    const parsed = JSON.parse(raw);
    let model = String(parsed.model || AI_DEFAULT_MODEL).trim().slice(0, 80);
    if (model === 'deepseek-v4.1-flash') model = AI_DEFAULT_MODEL;
    return {
      model,
      key: String(parsed.key || '').trim()
    };
  } catch (err) {
    return defaultAIConfig();
  }
}

function saveAIConfig(config) {
  localStorage.setItem(AI_STORAGE_KEY, JSON.stringify({
    model: String(config.model || AI_DEFAULT_MODEL).trim().slice(0, 80),
    key: String(config.key || '').trim()
  }));
}

function aiReady() {
  const cfg = loadAIConfig();
  return Boolean(cfg.key || (aiRuntime.server && aiRuntime.server.configured));
}

function aiStatusText() {
  const cfg = loadAIConfig();
  if (aiRuntime.loading) return '正在生成报告…';
  if (cfg.key) return `已配置 Key · ${cfg.model}`;
  if (aiRuntime.server && aiRuntime.server.configured) return `已连接 AI 服务 · ${aiRuntime.server.model || cfg.model}`;
  if (!aiRuntime.server) return '未连接 · 需要 HTTPS 部署或本地服务';
  return '未配置 Key · 点击连接';
}

async function refreshAIHealth() {
  if (!/^https?:$/.test(location.protocol)) {
    aiRuntime.server = null;
    return;
  }
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) throw new Error('health failed');
    const data = await res.json();
    aiRuntime.server = data && data.ok ? data : null;
  } catch (err) {
    aiRuntime.server = null;
  }
}

async function generateReport() {
  if (aiRuntime.loading) return;
  const now = new Date();
  const cfg = loadAIConfig();
  if (!cfg.key && !(aiRuntime.server && aiRuntime.server.configured)) {
    aiRuntime.error = '还没有连接 AI。先配置 Key，或先用本地规则生成。';
    openSheet(aiConfigSheet());
    return;
  }
  aiRuntime.loading = true;
  aiRuntime.error = '';
  render({ keepScroll: true });
  try {
    const res = await fetch('/api/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: buildAIPrompt(now),
        model: cfg.model,
        apiKey: cfg.key
      })
    });
    let data = {};
    try {
      data = await res.json();
    } catch (err) {
      data = {};
    }
    if (!res.ok || !data.ok || !data.text) {
      throw new Error(data.error || `生成失败（${res.status}）`);
    }
    state.report = {
      date: keyOf(now),
      text: String(data.text).trim(),
      source: 'ai',
      model: data.model || cfg.model,
      createdAt: new Date().toISOString()
    };
    save();
    aiRuntime.loading = false;
    render({ keepScroll: true });
    toast('AI 报告已经写好');
  } catch (err) {
    aiRuntime.loading = false;
    const raw = String(err.message || err);
    aiRuntime.error = /Failed to fetch|NetworkError|Load failed/i.test(raw)
      ? '连接不上 AI 服务。检查网络，或稍后再试。'
      : raw.slice(0, 180);
    render({ keepScroll: true });
    toast('这次没有生成成功');
  }
}

function generateLocalReport() {
  const now = new Date();
  state.report = {
    date: keyOf(now),
    text: buildReport(now),
    source: 'local',
    createdAt: new Date().toISOString()
  };
  aiRuntime.error = '';
  save();
  render({ keepScroll: true });
  toast('本地报告已经写好');
}

/* ---------- actions ---------- */

function handleAction(button) {
  const action = button.dataset.action;
  switch (action) {
    case 'toggle-chore': {
      const id = button.dataset.chore;
      const chore = choreById(id);
      const done = toggleChore(id);
      if (done == null) return;
      render({ keepScroll: true });
      toast(done ? `完成：${chore ? chore.title : '一件小事'}` : '已取消完成');
      break;
    }
    case 'record-savings':
      openSheet(savingsSheet());
      break;
    case 'record-workout':
      openSheet(workoutSheet());
      break;
    case 'record-sleep':
      openSheet(sleepSheet());
      break;
    case 'open-settings':
      openSheet(settingsSheet());
      break;
    case 'close-sheet':
      closeSheet();
      break;
    case 'toggle-theme': {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      save();
      applyTheme();
      render({ keepScroll: true });
      if (document.querySelector('.sheet')) setSheet(settingsSheet());
      break;
    }
    case 'go-today':
      navigateTo('today');
      break;
    case 'go-insights':
      navigateTo('insights');
      break;
    case 'go-coach':
      navigateTo('coach');
      break;
    case 'review-reminder': {
      const item = reviewInsight(button.dataset.id);
      if (!item) return;
      render({ keepScroll: true });
      toast(`下次回看：${fmtMD(item.nextReview)}`);
      break;
    }
    case 'generate-report':
      generateReport();
      break;
    case 'generate-local':
      generateLocalReport();
      break;
    case 'open-ai':
      openSheet(aiConfigSheet());
      break;
    case 'open-sync':
      openSheet(syncSheet());
      break;
    case 'generate-sync-code': {
      const input = document.querySelector('.sync-form [name="code"]');
      if (input) {
        input.value = formatSyncCode(generatedSyncCode());
        input.focus();
      }
      toast('新同步码已生成，点“保存并连接”');
      break;
    }
    case 'sync-now':
      syncNow();
      break;
    case 'sync-upload':
      syncPush();
      break;
    case 'sync-download':
      downloadCloud();
      break;
    case 'sync-disable': {
      if (!window.confirm('关闭这台设备的云端同步？云端副本会保留，重新输入同步码可以再连。')) return;
      localStorage.removeItem(SYNC_STORAGE_KEY);
      syncRuntime = { busy: false, error: '', lastAt: 0 };
      closeSheet();
      render({ keepScroll: true });
      toast('这台设备已关闭云端同步');
      break;
    }
    case 'clear-ai': {
      const cfg = loadAIConfig();
      saveAIConfig({ model: cfg.model, key: '' });
      aiRuntime.error = '';
      if (document.querySelector('.sheet')) setSheet(aiConfigSheet());
      render({ keepScroll: true });
      toast('这台设备的 Key 已清除');
      break;
    }
    case 'set-input': {
      const name = button.dataset.target;
      const value = button.dataset.value;
      const input = name && document.querySelector(`[name="${name}"]`);
      if (input) {
        input.value = value;
        input.focus();
      }
      break;
    }
    case 'export-data':
      exportBackup();
      break;
    case 'import-data': {
      const input = document.getElementById('import-file');
      if (input) input.click();
      break;
    }
    case 'reset-data': {
      if (!window.confirm('清空本机数据？所有记录都会消失，建议先导出备份。')) return;
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(AI_STORAGE_KEY);
      localStorage.removeItem(SYNC_STORAGE_KEY);
      aiRuntime.error = '';
      state = defaultState();
      save({ sync: false });
      closeSheet();
      applyTheme();
      render();
      toast('已经清空，重新开始');
      break;
    }
    default:
      break;
  }
}

document.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const button = target.closest('[data-action]');
  if (!button) return;
  event.preventDefault();
  handleAction(button);
});

/* ---------- forms ---------- */

document.addEventListener('submit', event => {
  const form = event.target instanceof HTMLFormElement ? event.target : null;
  if (!form || !form.dataset.form) return;
  event.preventDefault();
  const type = form.dataset.form;
  const fd = new FormData(form);
  const now = new Date();

  if (type === 'sync-config') {
    const code = normalizeSyncCode(fd.get('code'));
    if (code.length < 20) {
      toast('同步码至少 20 位，请检查');
      return;
    }
    connectSync(code);
    return;
  }

  if (type === 'ai-config') {
    const cfg = {
      model: String(fd.get('model') || AI_DEFAULT_MODEL).trim() || AI_DEFAULT_MODEL,
      key: String(fd.get('apiKey') || '').trim()
    };
    saveAIConfig(cfg);
    closeSheet();
    render({ keepScroll: true });
    toast(cfg.key ? 'AI 设置已经保存' : '设置已保存；还没有填写 Key');
    refreshAIHealth().then(() => {
      if (currentRoute === 'coach') render({ keepScroll: true });
    });
    return;
  }

  if (type === 'insight') {
    const text = String(fd.get('text') || '').trim();
    if (!text) {
      toast('先写一句，再存下来');
      return;
    }
    saveInsight(text, now);
    const count = insightsOn(keyOf(now)).length;
    render({ keepScroll: true });
    toast(count > 1 ? `已记下今天第 ${count} 条` : '已经存下这条感悟');
    return;
  }

  if (type === 'savings') {
    const amount = Math.max(0, Math.round(num(fd.get('amount'))));
    upsertSaving(amount, now);
    closeSheet();
    render({ keepScroll: true });
    toast(`本月已存 ${fmtMoney(amount)}`);
    return;
  }

  if (type === 'workout') {
    const date = String(fd.get('date') || keyOf(now));
    const min = clamp(Math.round(num(fd.get('min'))), 1, 600);
    const workout = addWorkout({ date, type: String(fd.get('type') || WORKOUT_TYPES[0]), min }, now);
    closeSheet();
    render({ keepScroll: true });
    toast(`记下 ${workout.type} ${workout.min} 分钟`);
    return;
  }

  if (type === 'sleep') {
    const date = String(fd.get('date') || keyOf(now));
    const bed = String(fd.get('bed') || '');
    const wake = String(fd.get('wake') || '');
    const hours = sleepHours(bed, wake);
    if (hours == null) {
      toast('时间看起来不对，再看看入睡和起床时间');
      return;
    }
    upsertSleep({ date, bed, wake });
    closeSheet();
    render({ keepScroll: true });
    toast(`昨晚睡了 ${hours} 小时`);
  }
});

document.addEventListener('change', event => {
  const target = event.target;
  if (target && target.id === 'import-file') {
    importBackup(target.files && target.files[0]);
    target.value = '';
  }
});

/* ---------- keyboard / day ---------- */

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSheet();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && keyOf() !== renderedDay) render();
});

window.addEventListener('hashchange', () => {
  closeSheet();
  clearToast();
  render();
});

/* ---------- boot ---------- */

if (!location.hash) {
  history.replaceState(null, '', '#/today');
}
applyTheme();
render();
refreshAIHealth().then(() => {
  if (currentRoute === 'coach') render({ keepScroll: true });
});
setTimeout(initCloudSync, 600);
