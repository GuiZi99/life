/* ============================================================
   归家 · v2 core
   数据、日期、家务、记录、感悟记忆、教练报告
   ============================================================ */

const APP_VERSION = '2.1.3';
const STORAGE_KEY = 'guijia.life.v2';
const DAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const MODULES = {
  money: { key: 'money', name: '储蓄', icon: '💰', color: '#B08445', tint: '#F3E7D3', goal: 8000, unit: '元', desc: '给未来留出选择' },
  body: { key: 'body', name: '体魄', icon: '🏃', color: '#4D7C68', tint: '#DFECE5', goal: 3, unit: '次/周', desc: '身体是所有计划的底盘' },
  home: { key: 'home', name: '家务', icon: '🧹', color: '#5B6E8A', tint: '#E2E8F1', desc: '让家接住疲惫的你' },
  sleep: { key: 'sleep', name: '睡眠', icon: '🌙', color: '#7B679E', tint: '#EAE3F3', goal: 7.5, unit: '小时', desc: '把夜晚还给自己' }
};

const CHORES = [
  { id: 'trash', title: '丢垃圾', icon: '🗑️', freq: 'weekly', weekdays: [1], estMin: 5 },
  { id: 'bath', title: '卫生间清洁', icon: '🧽', freq: 'weekly', weekdays: [6], estMin: 20 },
  { id: 'bedding', title: '换洗床单', icon: '🛏️', freq: 'biweekly', anchor: '2026-11-22', estMin: 15 },
  { id: 'floor', title: '扫地拖地', icon: '🧹', freq: 'weekly', weekdays: [3, 0], estMin: 20 },
  { id: 'underwear', title: '洗内裤袜子', icon: '🧺', freq: 'daily', estMin: 5 },
  { id: 'laundry', title: '洗衣服', icon: '👕', freq: 'weekly', weekdays: [3, 0], estMin: 15 },
  { id: 'reset', title: '物件归位', icon: '🪴', freq: 'daily', estMin: 10 }
];

const WORKOUT_TYPES = ['力量', '有氧', '拉伸', '散步', '其他'];
const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60];

const QUOTES = [
  '把重复交给系统，把注意力留给喜欢的人。',
  '不用一次全做到，今天做一件就很好。',
  '生活不是待办清单，是你可以回去的地方。',
  '先照顾身体，再处理世界。',
  '慢慢来，比较快。'
];

/* ---------- basic helpers ---------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const pad2 = n => String(n).padStart(2, '0');
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const esc = value => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function keyOf(date = new Date()) {
  const d = date instanceof Date ? date : dateOf(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function dateOf(key) {
  if (key instanceof Date) return new Date(key.getFullYear(), key.getMonth(), key.getDate(), 12);
  const parts = String(key || '').split('-').map(Number);
  if (parts.length < 3 || parts.some(n => !Number.isFinite(n))) return new Date();
  return new Date(parts[0], parts[1] - 1, parts[2], 12);
}

function dayNumber(date) {
  const d = typeof date === 'string' ? dateOf(date) : date;
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}

function daysBetween(from, to) {
  return Math.round(dayNumber(to) - dayNumber(from));
}

function addDays(key, amount) {
  const d = dateOf(key);
  d.setDate(d.getDate() + amount);
  return keyOf(d);
}

function startOfWeek(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d;
}

function weekDates(date = new Date()) {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return keyOf(d);
  });
}

function fmtMD(key) {
  const d = dateOf(key);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function fmtTime(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function fmtDateCN(key) {
  const d = dateOf(key);
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${DAY_CN[d.getDay()]}`;
}

function fmtNum(n) {
  return Math.round(num(n)).toLocaleString('zh-CN');
}

function fmtMoney(n) {
  return `¥${fmtNum(n)}`;
}

function fmtHours(h) {
  if (h == null || !Number.isFinite(Number(h))) return '—';
  return `${Number(h).toFixed(1)}h`;
}

function parseHM(value) {
  const m = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function fmtHM(minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

function sleepHours(bed, wake) {
  const b = parseHM(bed);
  const w = parseHM(wake);
  if (b == null || w == null) return null;
  let mins = w - b;
  if (mins <= 0) mins += 1440;
  if (mins > 18 * 60) return null;
  return Math.round(mins / 6) / 10;
}

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return '夜深了';
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

function quoteOfDay(date = new Date()) {
  return QUOTES[date.getDate() % QUOTES.length];
}

function pct(value, goal) {
  if (!goal) return 0;
  return clamp(Math.round((num(value) / goal) * 100), 0, 100);
}

function sum(list, pick = x => x) {
  return (list || []).reduce((total, item) => total + num(pick(item)), 0);
}

function avg(list) {
  return list.length ? sum(list) / list.length : 0;
}

/* ---------- state ---------- */

function defaultState() {
  return {
    version: 2,
    updatedAt: 0,
    theme: 'light',
    profile: {
      homeTime: '19:30',
      bedtime: '00:00'
    },
    choresDone: {},
    savings: [],
    workouts: [],
    sleep: [],
    insights: [],
    report: null
  };
}

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw };
  s.version = 2;
  s.updatedAt = Math.max(0, Math.floor(num(raw.updatedAt)));
  s.theme = raw.theme === 'dark' ? 'dark' : 'light';
  s.profile = { ...base.profile, ...(raw.profile || {}) };
  s.choresDone = raw.choresDone && typeof raw.choresDone === 'object' ? raw.choresDone : {};
  s.savings = Array.isArray(raw.savings) ? raw.savings : [];
  s.workouts = Array.isArray(raw.workouts) ? raw.workouts : [];
  s.sleep = Array.isArray(raw.sleep) ? raw.sleep : [];
  s.insights = Array.isArray(raw.insights) ? raw.insights : [];
  s.report = raw.report && typeof raw.report === 'object' ? raw.report : null;
  s.insights = s.insights.map(it => {
    const { reminder, ...rest } = it;
    return {
      ...rest,
      text: String(it.text || reminder || '').trim(),
      stage: clamp(Math.round(num(it.stage)), 0, REVIEW_INTERVALS.length - 1),
      nextReview: it.nextReview || keyOf()
    };
  });
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : defaultState();
  } catch (err) {
    return defaultState();
  }
}

const DEMO = new URLSearchParams(location.search).has('demo');
const isDemo = DEMO;

let state = DEMO ? demoState() : loadState();

function save(options = {}) {
  if (isDemo) return;
  if (options.touch !== false) state.updatedAt = Date.now();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    /* 空间不足或隐私模式：界面仍然可用 */
  }
  if (options.sync !== false && typeof scheduleCloudSync === 'function') {
    scheduleCloudSync();
  }
}

function looksLikeState(obj) {
  return !!obj && typeof obj === 'object'
    && (obj.version === 2 || Array.isArray(obj.choresDone)
      || Array.isArray(obj.savings) || Array.isArray(obj.workouts)
      || Array.isArray(obj.sleep) || Array.isArray(obj.insights));
}

/* ---------- chores ---------- */

function choreById(id) {
  return CHORES.find(c => c.id === id) || null;
}

function choreDueOn(chore, dateKey) {
  if (chore.freq === 'daily') return true;
  const d = dateOf(dateKey);
  if (chore.freq === 'weekly') return (chore.weekdays || []).includes(d.getDay());
  if (chore.freq === 'biweekly') {
    return daysBetween(chore.anchor, dateKey) >= 0
      && daysBetween(chore.anchor, dateKey) % 14 === 0;
  }
  return false;
}

function isChoreDone(id, dateKey = keyOf()) {
  return (state.choresDone[dateKey] || []).includes(id);
}

function todayChores(now = new Date()) {
  const key = keyOf(now);
  return CHORES
    .filter(chore => choreDueOn(chore, key))
    .map(chore => ({ ...chore, done: isChoreDone(chore.id, key) }));
}

function toggleChore(id, now = new Date()) {
  const key = keyOf(now);
  if (!choreDueOn(choreById(id) || {}, key)) return null;
  const done = new Set(state.choresDone[key] || []);
  if (done.has(id)) done.delete(id);
  else done.add(id);
  state.choresDone[key] = [...done];
  save();
  return done.has(id);
}

function choreDaysLabel(chore) {
  if (chore.freq === 'daily') return '每天';
  if (chore.freq === 'biweekly') return '每 2 周';
  const days = (chore.weekdays || []).map(d => DAY_CN[d]).join('、');
  return days ? `每${days}` : '每周';
}

function homeTodayStats(now = new Date()) {
  const list = todayChores(now);
  return {
    list,
    total: list.length,
    done: list.filter(item => item.done).length
  };
}

function lastChoreDone(now = new Date()) {
  const today = keyOf(now);
  for (let i = 0; i < 90; i += 1) {
    const key = addDays(today, -i);
    const ids = state.choresDone[key] || [];
    if (ids.length) return { id: ids[ids.length - 1], date: key };
  }
  return null;
}

/* ---------- savings ---------- */

function monthKey(now = new Date()) {
  return keyOf(now).slice(0, 7);
}

function savingEntry(now = new Date()) {
  const month = monthKey(now);
  return state.savings.find(item => item.month === month) || null;
}

function savingsThisMonth(now = new Date()) {
  const item = savingEntry(now);
  return item ? num(item.amount) : 0;
}

function latestSaving() {
  return [...state.savings].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0] || null;
}

function upsertSaving(amount, now = new Date()) {
  const month = monthKey(now);
  const value = Math.max(0, Math.round(num(amount)));
  let item = state.savings.find(entry => entry.month === month);
  if (item) {
    item.amount = value;
    item.updatedAt = new Date().toISOString();
  } else {
    item = { id: uid('save'), month, amount: value, updatedAt: new Date().toISOString() };
    state.savings.push(item);
  }
  save();
  return item;
}

/* ---------- workouts ---------- */

function workoutsThisWeek(now = new Date()) {
  const start = keyOf(startOfWeek(now));
  const end = addDays(start, 6);
  return state.workouts
    .filter(item => item.date >= start && item.date <= end)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function latestWorkout() {
  return [...state.workouts].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] || null;
}

function addWorkout({ date, type, min }, now = new Date()) {
  const item = {
    id: uid('workout'),
    date: date || keyOf(now),
    type: type || WORKOUT_TYPES[0],
    min: clamp(Math.round(num(min)), 1, 600),
    createdAt: new Date().toISOString()
  };
  state.workouts.push(item);
  save();
  return item;
}

/* ---------- sleep ---------- */

function sleepForDate(dateKey) {
  return state.sleep.find(item => item.date === dateKey) || null;
}

function latestSleep() {
  return [...state.sleep].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] || null;
}

function upsertSleep({ date, bed, wake }) {
  const hours = sleepHours(bed, wake);
  if (hours == null) return null;
  const item = {
    id: sleepForDate(date)?.id || uid('sleep'),
    date,
    bed,
    wake,
    hours,
    updatedAt: new Date().toISOString()
  };
  const idx = state.sleep.findIndex(entry => entry.date === date);
  if (idx >= 0) state.sleep[idx] = item;
  else state.sleep.push(item);
  save();
  return item;
}

function sleepInLastDays(days = 7, now = new Date()) {
  const end = keyOf(now);
  const start = addDays(end, -(days - 1));
  return state.sleep
    .filter(item => item.date >= start && item.date <= end)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function avgSleep(days = 7, now = new Date()) {
  const list = sleepInLastDays(days, now);
  return list.length ? avg(list.map(item => num(item.hours))) : null;
}

function bedMinutes(bed) {
  const m = parseHM(bed);
  if (m == null) return null;
  return m < 12 * 60 ? m + 1440 : m;
}

function avgBedtime(days = 7, now = new Date()) {
  const list = sleepInLastDays(days, now).filter(item => parseHM(item.bed) != null);
  if (!list.length) return null;
  return fmtHM(avg(list.map(item => bedMinutes(item.bed))));
}

function bedTrend(now = new Date()) {
  const recent = sleepInLastDays(7, now);
  const end = addDays(keyOf(now), -7);
  const start = addDays(end, -6);
  const previous = state.sleep.filter(item => item.date >= start && item.date <= end);
  if (recent.length < 3 || previous.length < 3) return null;
  const a = avg(recent.map(item => bedMinutes(item.bed)).filter(v => v != null));
  const b = avg(previous.map(item => bedMinutes(item.bed)).filter(v => v != null));
  if (!a || !b) return null;
  return Math.round(b - a); // 正数 = 最近更早
}

/* ---------- insights & memory ---------- */

function insightsOn(dateKey = keyOf()) {
  return state.insights
    .filter(item => item.date === dateKey)
    .sort((a, b) =>
      String(a.createdAt || '').localeCompare(String(b.createdAt || '')) ||
      String(a.id || '').localeCompare(String(b.id || ''))
    );
}

function insightFor(dateKey = keyOf()) {
  return insightsOn(dateKey)[0] || null;
}

function saveInsight(text, now = new Date()) {
  const key = keyOf(now);
  const clean = String(text || '').trim();
  if (!clean) return null;
  const item = {
    id: uid('insight'),
    date: key,
    text: clean,
    stage: 0,
    nextReview: addDays(key, 1),
    lastReviewed: null,
    createdAt: new Date().toISOString()
  };
  state.insights.push(item);
  save();
  return item;
}

function reviewInsight(id, now = new Date()) {
  const item = state.insights.find(entry => entry.id === id);
  if (!item) return null;
  const stage = Math.min(num(item.stage) + 1, REVIEW_INTERVALS.length - 1);
  item.stage = stage;
  item.lastReviewed = keyOf(now);
  item.nextReview = addDays(keyOf(now), REVIEW_INTERVALS[stage]);
  save();
  return item;
}

function sortedReminders(now = new Date()) {
  const today = keyOf(now);
  return state.insights
    .map(item => {
      const overdue = Math.max(0, daysBetween(item.nextReview, today));
      return { ...item, overdue, status: reminderStatus(item, now) };
    })
    .sort((a, b) =>
      b.overdue - a.overdue ||
      String(a.nextReview).localeCompare(String(b.nextReview)) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
}

function reminderStatus(item, now = new Date()) {
  const diff = daysBetween(item.nextReview, keyOf(now));
  if (diff > 0) return { label: `已等 ${diff} 天`, tone: 'due' };
  if (diff === 0) return { label: '今天回看', tone: 'due' };
  if (diff === 1) return { label: '明天回看', tone: 'soon' };
  return { label: `${diff} 天后`, tone: 'later' };
}

function stageDots(stage) {
  return Array.from({ length: REVIEW_INTERVALS.length }, (_, i) =>
    `<i class="${i < stage ? 'on' : ''}"></i>`).join('');
}

/* ---------- coach report ---------- */

function buildAIPrompt(now = new Date()) {
  const hs = homeTodayStats(now);
  const chores = todayChores(now);
  const week = workoutsThisWeek(now);
  const saved = savingsThisMonth(now);
  const sleep = avgSleep(7, now);
  const bed = avgBedtime(7, now);
  const todayInsights = insightsOn(keyOf(now));
  const due = sortedReminders(now)
    .filter(item => item.overdue > 0 || item.nextReview === keyOf(now))
    .slice(0, 6)
    .map(item => ({ date: item.date, text: item.text }));
  const recent = [...state.insights]
    .sort((a, b) =>
      String(b.date).localeCompare(String(a.date)) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 5)
    .map(item => ({ date: item.date, text: item.text }));
  const context = {
    date: keyOf(now),
    weekday: DAY_CN[now.getDay()],
    routine: {
      homeTime: state.profile.homeTime,
      bedtime: state.profile.bedtime,
      painPoints: ['看到家务就烦', '手机停不下来', '舍不得睡']
    },
    goals: {
      monthlySaving: MODULES.money.goal,
      weeklyWorkouts: MODULES.body.goal,
      sleepHours: MODULES.sleep.goal
    },
    today: {
      choresDone: hs.done,
      choresTotal: hs.total,
      doneTitles: chores.filter(item => item.done).map(item => item.title),
      pendingTitles: chores.filter(item => !item.done).map(item => item.title)
    },
    workouts: {
      thisWeek: week.length,
      minutes: week.reduce((sum, item) => sum + num(item.min), 0),
      latest: week[0] ? { date: week[0].date, type: week[0].type, min: week[0].min } : null
    },
    saving: { thisMonth: saved, goal: MODULES.money.goal },
    sleep: { averageHours: sleep, averageBedtime: bed, goal: MODULES.sleep.goal },
    todayInsights: todayInsights.map(item => item.text),
    recentInsights: recent,
    dueInsights: due
  };
  return `请根据下面这份真实记录，给用户写今天的教练报告。

${JSON.stringify(context, null, 2)}

写作要求：
- 中文，150—500 字，3—4 个自然段，语气温和、具体，不评判、不喊口号。
- 先观察今天的完成、运动、储蓄、睡眠和感悟，引用具体数字，但不要逐条复述；如果今天写了多条感悟，可以只点出共同的感觉。
- 再给一个明天可以尝试的、小到不用下决心的建议，尽量接住“看到家务就烦、手机停不下来、舍不得睡”这些卡点。
- 最后基于目标和卡点，描述如果这样的日子继续五年，用户可能过上什么样的生活；要具体、有画面感，但不要编造记录里没有的事实。
- 只输出报告正文，不要标题、列表或 Markdown。`;
}

function buildReport(now = new Date()) {
  const hs = homeTodayStats(now);
  const week = workoutsThisWeek(now);
  const saved = savingsThisMonth(now);
  const sleep = avgSleep(7, now);
  const bed = avgBedtime(7, now);
  const bedLate = bed ? bedMinutes(bed) >= 23 * 60 + 30 : false;
  const todayInsights = insightsOn(keyOf(now));
  const due = sortedReminders(now).filter(item => item.overdue > 0 || item.nextReview === keyOf(now)).length;

  let observation = '';
  if (hs.done > 0) observation = `今天你把 ${hs.done}/${hs.total} 件家务做掉了。`;
  else if (hs.total > 0) observation = `今天还有 ${hs.total} 件家务，不用一次做完。`;
  else observation = '今天没有安排家务。';
  observation += `本周运动 ${week.length} 次（目标 3 次），${monthKey(now).slice(5)} 月已存 ${fmtMoney(saved)} / ${fmtMoney(MODULES.money.goal)}。`;
  if (sleep != null) {
    observation += `近 7 天平均睡 ${sleep.toFixed(1)} 小时${bed ? `，平均 ${bed} 上床` : ''}。`;
  } else {
    observation += '睡眠还没有记录。';
  }
  if (todayInsights.length) {
    const first = todayInsights[0].text;
    const preview = first.length > 30 ? first.slice(0, 30) + '…' : first;
    if (todayInsights.length === 1) {
      observation += `你写道：“${preview}”。`;
    } else {
      observation += `你今天写下了 ${todayInsights.length} 条感悟，其中一条是：“${preview}”。`;
    }
  }
  if (due) observation += `有 ${due} 条感悟，到了可以回看的时候。`;

  let suggestion;
  if (hs.total && hs.done < hs.total) {
    suggestion = '回家后，先做 2 分钟「物件归位」，只做这一件。把“看到家务就烦”变成一个小到不用下决心的动作。';
  } else if (sleep != null && (sleep < 7.5 || bedLate)) {
    suggestion = '明晚试着把上床时间提前 10 分钟，先把手机放到够不着的地方。不用一下子改到十二点前。';
  } else if (week.length < 3) {
    suggestion = '给自己留 20 分钟散步，不用换运动服，走到楼下也算。';
  } else if (saved < 8000) {
    suggestion = '先转 200 元到储蓄，让这个月的进度往前挪一点。';
  } else {
    suggestion = '保持现在的节奏，不用加码，把已经做到的再做一遍。';
  }

  const future = '如果这样的日子过五年，你可能会住在一个不用大扫除也能维持的家里：内裤袜子当天洗掉，物件有固定位置，周末不再被家务追着跑。每月能存下 8000，身体每周有三次运动；晚上不再靠熬到十二点换自己的时间，而是能慢慢提前到十一点半前睡着。你仍然会有忙乱的日子，但你知道怎么把自己接回来。';
  const closing = '不用一次全做到。今天完成的那一两件，已经在改变五年后的你。';

  return `${observation}\n\n明天可以试：${suggestion}\n\n五年后的你：${future}\n\n${closing}`;
}

function reportIsToday(now = new Date()) {
  return !!state.report && state.report.date === keyOf(now);
}

/* ---------- demo ---------- */

function demoState() {
  const s = defaultState();
  const now = new Date();
  const today = keyOf(now);
  s.theme = 'light';
  s.choresDone = { [today]: ['underwear', 'reset'] };
  s.savings = [{ id: 'demo-save', month: monthKey(now), amount: 5200, updatedAt: new Date().toISOString() }];
  s.workouts = [
    { id: 'demo-w1', date: addDays(today, -2), type: '有氧', min: 35, createdAt: new Date().toISOString() },
    { id: 'demo-w2', date: addDays(today, -5), type: '力量', min: 45, createdAt: new Date().toISOString() }
  ];
  const bedTimes = ['00:20', '23:50', '00:10', '23:35', '00:05', '23:45'];
  const wakeTimes = ['07:20', '07:10', '07:25', '07:00', '07:15', '07:20'];
  for (let i = 1; i <= 6; i += 1) {
    s.sleep.push({
      id: `demo-sleep-${i}`,
      date: addDays(today, -i),
      bed: bedTimes[i - 1],
      wake: wakeTimes[i - 1],
      hours: sleepHours(bedTimes[i - 1], wakeTimes[i - 1])
    });
  }
  s.insights = [
    {
      id: 'demo-i1', date: addDays(today, -8), text: '回家看到水槽里的碗，整个人就泄气了。',
      stage: 1, nextReview: addDays(today, -2), lastReviewed: addDays(today, -5), createdAt: `${addDays(today, -8)}T20:00:00.000Z`
    },
    {
      id: 'demo-i2', date: addDays(today, -4), text: '本来只想躺十分钟，结果刷手机刷到一点。',
      stage: 0, nextReview: today, lastReviewed: null, createdAt: `${addDays(today, -4)}T22:10:00.000Z`
    },
    {
      id: 'demo-i3', date: addDays(today, -2), text: '舍不得睡，好像只有夜里这几个小时是自己的。',
      stage: 0, nextReview: addDays(today, 2), lastReviewed: null, createdAt: `${addDays(today, -2)}T23:40:00.000Z`
    },
    {
      id: 'demo-i4', date: addDays(today, -1), text: '今天把内裤袜子洗掉了，阳台有阳光的味道。',
      stage: 0, nextReview: addDays(today, 6), lastReviewed: null, createdAt: `${addDays(today, -1)}T20:30:00.000Z`
    }
  ];
  return s;
}
