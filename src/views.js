/* ============================================================
   归家 · v2 views
   ============================================================ */

const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21h-4v-.08A1.7 1.7 0 0 0 8.96 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.04H3v-4h.08A1.7 1.7 0 0 0 4.6 8.92a1.7 1.7 0 0 0-.34-1.87L4.2 7l2.83-2.83.06.06a1.7 1.7 0 0 0 1.87.34A1.7 1.7 0 0 0 10 3.01V3h4v.08a1.7 1.7 0 0 0 1.04 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06L19.8 7l-.06.06a1.7 1.7 0 0 0-.34 1.87A1.7 1.7 0 0 0 20.96 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.5 4.5l1.4 1.4M18.1 18.1l1.4 1.4M2.5 12h2M19.5 12h2M4.5 19.5l1.4-1.4M18.1 5.9l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z"/><path d="m18.2 15 .7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 5.5A3.5 3.5 0 0 1 8 2h11.5v17H8a3.5 3.5 0 0 0-3.5 3.5v-17Z"/><path d="M4.5 5.5v14"/><path d="M8 6.5h7M8 10h5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M14 7l5 5-5 5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 20h16"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0 4 4m-4-4L8 8M4 20h16"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6.5 7l.8 13h9.4l.8-13M10 11v5M14 11v5"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4c-8 0-14 3.5-14 10a6 6 0 0 0 6 6c6.5 0 8-6.5 8-16Z"/><path d="M4 21c2.5-6 7-9.5 12-12"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18.5h9.2a3.8 3.8 0 0 0 .4-7.6A5.6 5.6 0 0 0 6 9.4 4.6 4.6 0 0 0 7 18.5Z"/><path d="M12 12v6m0-6 2.2 2.2M12 12l-2.2 2.2"/></svg>'
};

function topbar(now = new Date()) {
  const dark = state.theme === 'dark';
  return `<header class="topbar">
    <a class="brand" href="#/today" aria-label="归家首页">
      <span class="brand-mark">归</span>
      <span class="brand-words"><b>归家</b><small>LIFE COACH</small></span>
    </a>
    <div class="top-actions">
      ${isDemo ? '<span class="demo-pill">示例</span>' : ''}
      <button class="icon-btn" type="button" data-action="toggle-theme" aria-label="${dark ? '切换到浅色' : '切换到夜间'}">${dark ? ICON.sun : ICON.moon}</button>
      <button class="icon-btn" type="button" data-action="open-settings" aria-label="设置">${ICON.gear}</button>
    </div>
  </header>`;
}

function pageHead(kicker, title, sub) {
  return `<div class="page-head">
    <p class="eyebrow">${kicker}</p>
    <h1>${title}</h1>
    ${sub ? `<p class="page-sub">${sub}</p>` : ''}
  </div>`;
}

function sectionHead(title, meta = '') {
  return `<div class="section-head"><h2>${title}</h2>${meta ? `<span>${meta}</span>` : ''}</div>`;
}

function emptyState(icon, title, text) {
  return `<div class="empty-state"><span class="empty-icon">${icon}</span><b>${title}</b><p>${text}</p></div>`;
}

function taskRow(task) {
  return `<div class="task-row ${task.done ? 'is-done' : ''}">
    <button class="task-check" type="button" data-action="toggle-chore" data-chore="${task.id}" aria-label="${task.done ? '取消完成' : '完成'}${task.title}" aria-pressed="${task.done}">
      ${task.done ? ICON.check : ''}
    </button>
    <div class="task-copy">
      <b>${task.title}</b>
      <span>${choreDaysLabel(task)} · ${task.estMin} 分钟</span>
    </div>
    <span class="row-mark">${task.done ? '已完成' : '待做'}</span>
  </div>`;
}

function todayView(now = new Date()) {
  const hs = homeTodayStats(now);
  const allDone = hs.total > 0 && hs.done === hs.total;
  const today = keyOf(now);
  const insight = insightFor(today);
  const report = reportIsToday(now);
  const d0 = dateOf(today);
  const dayNo = Math.floor((Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()) - Date.UTC(d0.getFullYear(), 0, 1)) / 86400000) + 1;

  const message = allDone
    ? '今天的家务已经收尾。剩下的时间，是你自己的。'
    : hs.done > 0
      ? '已经开始了。先做完手边这一件，不用想整张清单。'
      : '先挑一件最小的。两分钟也算，做完再决定下一步。';

  return `${topbar(now)}
  <section class="today-head">
    <div class="date-line"><span>${fmtDateCN(today)}</span><span>今年第 ${dayNo} 天</span></div>
    <h1>${greeting(now)}。<br><em>今天只做这几件。</em></h1>
    <p class="today-quote">${quoteOfDay(now)}</p>
  </section>

  <section class="focus-card">
    <div class="focus-copy">
      <p class="eyebrow">TODAY · 家务</p>
      <div class="focus-number">${hs.done}<span> / ${hs.total}</span></div>
      <p>${message}</p>
    </div>
    <div class="focus-ring" style="--value:${hs.total ? Math.round(hs.done / hs.total * 100) : 0}">
      <span>${hs.total ? Math.round(hs.done / hs.total * 100) : 0}<small>%</small></span>
    </div>
  </section>

  ${sectionHead('今天必做', `${hs.done}/${hs.total} 件`)}
  <section class="task-card">
    ${hs.list.length ? hs.list.map(taskRow).join('') : emptyState('🌿', '今天没有家务', '给自己留一点空白，也很好。')}
  </section>

  <div class="quick-row">
    <button class="quick-link" type="button" data-action="record-sleep"><span>🌙</span><b>记睡眠</b></button>
    <button class="quick-link" type="button" data-action="go-insights"><span>✍️</span><b>写感悟</b></button>
    <button class="quick-link" type="button" data-action="go-coach"><span>${report ? '📄' : '✨'}</span><b>${report ? '今日报告' : '找教练'}</b></button>
  </div>

  <p class="home-foot">${insight ? '今天的感悟已经存下，晚上回来看看。' : '今天的一句话，会留在未来某天等你回来。'}</p>`;
}

function moduleCard(key, now) {
  if (key === 'money') {
    const saved = savingsThisMonth(now);
    const latest = latestSaving();
    const progress = pct(saved, MODULES.money.goal);
    return `<article class="module-card money-card">
      <div class="module-top"><span class="module-icon">${MODULES.money.icon}</span><div><b>储蓄</b><span>${MODULES.money.desc}</span></div><em>${progress}%</em></div>
      <div class="module-value">${fmtMoney(saved)}<small> / ${fmtMoney(MODULES.money.goal)}</small></div>
      <div class="bar"><i style="width:${progress}%"></i></div>
      <div class="module-foot"><span>${latest ? `更新于 ${fmtMD(latest.updatedAt.slice(0, 10))}` : '这个月还没有记录'}</span><button class="mini-btn" type="button" data-action="record-savings">更新</button></div>
    </article>`;
  }
  if (key === 'body') {
    const week = workoutsThisWeek(now);
    const latest = latestWorkout();
    const progress = pct(week.length, MODULES.body.goal);
    return `<article class="module-card body-card">
      <div class="module-top"><span class="module-icon">${MODULES.body.icon}</span><div><b>体魄</b><span>${MODULES.body.desc}</span></div><em>${progress}%</em></div>
      <div class="module-value">${week.length}<small> / 3 次</small></div>
      <div class="bar"><i style="width:${progress}%"></i></div>
      <div class="module-foot"><span>${latest ? `${fmtMD(latest.date)} · ${latest.type} ${latest.min} 分钟` : '本周还没有运动'}</span><button class="mini-btn" type="button" data-action="record-workout">记录</button></div>
    </article>`;
  }
  if (key === 'home') {
    const hs = homeTodayStats(now);
    const last = lastChoreDone(now);
    const progress = hs.total ? Math.round(hs.done / hs.total * 100) : 100;
    return `<article class="module-card home-card">
      <div class="module-top"><span class="module-icon">${MODULES.home.icon}</span><div><b>家务</b><span>${MODULES.home.desc}</span></div><em>${progress}%</em></div>
      <div class="module-value">${hs.done}<small> / ${hs.total} 件</small></div>
      <div class="bar"><i style="width:${progress}%"></i></div>
      <div class="module-foot"><span>${last ? `最近完成：${choreById(last.id)?.title || '一件小事'} · ${fmtMD(last.date)}` : '今天还没有勾选'}</span><button class="mini-btn" type="button" data-action="go-today">去勾选</button></div>
    </article>`;
  }
  const avg = avgSleep(7, now);
  const latest = latestSleep();
  const bed = avgBedtime(7, now);
  const trend = bedTrend(now);
  const progress = avg == null ? 0 : pct(avg, MODULES.sleep.goal);
  return `<article class="module-card sleep-card">
    <div class="module-top"><span class="module-icon">${MODULES.sleep.icon}</span><div><b>睡眠</b><span>${MODULES.sleep.desc}</span></div><em>${avg == null ? '—' : progress + '%'}</em></div>
    <div class="module-value">${avg == null ? '—' : fmtHours(avg)}<small> / 7.5h · 近7天</small></div>
    <div class="bar"><i style="width:${progress}%"></i></div>
    <div class="module-foot"><span>${latest ? `最近：${fmtMD(latest.date)} ${latest.bed} → ${latest.wake}${bed ? ` · 均 ${bed} 上床` : ''}${trend ? ` · 比上周${trend > 0 ? '早' : '晚'} ${Math.abs(trend)} 分钟` : ''}` : '还没有睡眠记录'}</span><button class="mini-btn" type="button" data-action="record-sleep">记录</button></div>
  </article>`;
}

function modulesView(now = new Date()) {
  return `${topbar(now)}
  ${pageHead('LIFE MODULES', '四个模块', '目标不是用来抽打自己的，只是让你知道，什么时候该停一停。')}
  <div class="module-summary">
    <span>${workoutsThisWeek(now).length}/3 次运动</span>
    <span>${fmtMoney(savingsThisMonth(now))} / 8,000</span>
    <span>${avgSleep(7, now) == null ? '睡眠待记录' : fmtHours(avgSleep(7, now)) + ' 睡眠'}</span>
  </div>
  <section class="module-list">
    ${moduleCard('money', now)}
    ${moduleCard('body', now)}
    ${moduleCard('home', now)}
    ${moduleCard('sleep', now)}
  </section>
  <p class="home-foot">只记录最近的一条，不追求完整。记录是为了看见，不是为了打分。</p>`;
}

function insightView(now = new Date()) {
  const today = keyOf(now);
  const todayInsight = insightFor(today);
  const insights = sortedReminders(now);

  return `${topbar(now)}
  ${pageHead('ONE LINE A DAY', '感悟', '今天的一句话，过一阵子回来看看。')}
  <section class="insight-card">
    <form data-form="insight">
      <label class="field-label" for="insight-text">今天想留下的一句话</label>
      <textarea class="textarea insight-textarea" id="insight-text" name="text" maxlength="140" rows="4" placeholder="比如：回家看到水槽里的碗，整个人就泄气了。">${esc(todayInsight?.text || '')}</textarea>
      <div class="form-between"><span>一句就够，不用组织语言。</span><button class="btn primary" type="submit">${todayInsight ? '更新今天的感悟' : '存下今天的感悟'}</button></div>
    </form>
  </section>

  ${sectionHead('过往感悟', `${insights.length} 条 · 按记忆优先`)}
  <section class="reminder-list">
    ${insights.length ? insights.map(item => `<article class="reminder-row ${item.status.tone === 'due' ? 'is-due' : ''}">
      <div class="reminder-head"><span class="due-pill ${item.status.tone}">${item.status.label}</span><span class="reminder-date">${fmtMD(item.date)}</span></div>
      <p class="reminder-text">${esc(item.text)}</p>
      <div class="reminder-foot">
        <span class="memory">${stageDots(item.stage)}<em>记忆 ${item.stage + 1}/6</em></span>
        <button class="mini-btn" type="button" data-action="review-reminder" data-id="${item.id}">记住了</button>
      </div>
    </article>`).join('') : emptyState('🌱', '还没有感悟', '写下今天的一句话，它会留在这里。')}
  </section>
  <p class="home-foot">越久没回看的越靠前。忘了也没关系，回来就好。</p>`;
}

function reportHTML(now) {
  const cfg = loadAIConfig();
  const serverReady = Boolean(aiRuntime.server && aiRuntime.server.configured);
  const ready = Boolean(cfg.key || serverReady);
  const model = cfg.model || 'deepseek-flash';

  if (aiRuntime.loading && !state.report) {
    return `<section class="coach-empty is-loading">
      <span class="coach-orb">${ICON.spark}</span>
      <span class="ai-badge">DeepSeek · ${esc(model)}</span>
      <h2>正在读你的记录。</h2>
      <p>把今天的完成、睡眠、运动、储蓄和感悟放在一起，大概需要十几秒。</p>
      <button class="btn primary wide" type="button" disabled>正在写报告…</button>
      <span class="coach-note">只有你点它时，才会发送给 AI。</span>
    </section>`;
  }

  if (!state.report) {
    if (!ready) {
      return `<section class="coach-empty">
        <span class="coach-orb">${ICON.spark}</span>
        <span class="ai-badge">还没有连接 AI</span>
        <h2>让我看一眼你的记录。</h2>
        <p>连接 DeepSeek 后，我会把今天的完成、最近的睡眠和运动、储蓄进度，还有你写下的感悟放在一起，给你一段不催促的观察。</p>
        ${aiRuntime.error ? `<p class="report-error">${esc(aiRuntime.error)}</p>` : ''}
        <button class="btn primary wide" type="button" data-action="open-ai">连接 DeepSeek</button>
        <button class="text-link" type="button" data-action="generate-local">先用本地规则生成</button>
        <span class="coach-note">Key 只留在本机，不进入备份。</span>
      </section>`;
    }
    return `<section class="coach-empty">
      <span class="coach-orb">${ICON.spark}</span>
      <span class="ai-badge">DeepSeek · ${esc(model)}</span>
      <h2>让我看一眼你的记录。</h2>
      <p>我会把今天的完成、最近的睡眠和运动、储蓄进度，还有你写下的感悟放在一起，给你一段不催促的观察。</p>
      ${aiRuntime.error ? `<p class="report-error">${esc(aiRuntime.error)}</p>` : ''}
      <button class="btn primary wide" type="button" data-action="generate-report">${aiRuntime.error ? '再试一次' : '生成今日报告'}</button>
      ${aiRuntime.error ? '<button class="text-link" type="button" data-action="generate-local">先用本地规则生成</button>' : ''}
      <span class="coach-note">只有你点它时，才发送摘要给 AI，不自动打扰。</span>
    </section>`;
  }

  const text = String(state.report.text || '');
  const paragraphs = text.split(/\n{2,}/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
  const isToday = state.report.date === keyOf(now);
  const source = state.report.source === 'ai'
    ? `AI · ${esc(state.report.model || model)}`
    : '本地规则生成';
  return `<article class="report-card ${isToday ? '' : 'is-past'}">
    <div class="report-head">
      <div><span class="eyebrow">COACH NOTE</span><h2>${isToday ? '今天的报告' : '上次的报告'}</h2></div>
      <span class="report-date">${fmtDateCN(state.report.date)}</span>
    </div>
    <div class="report-body">${paragraphs}</div>
    ${aiRuntime.error ? `<div class="report-error"><span>${esc(aiRuntime.error)}</span><button class="text-link" type="button" data-action="generate-local">改用本地规则</button></div>` : ''}
    <div class="report-foot">
      <span>${source}${isToday ? '' : ' · 今天还没有生成'}</span>
      <button class="btn ghost" type="button" data-action="generate-report" ${aiRuntime.loading ? 'disabled' : ''}>${aiRuntime.loading ? '生成中…' : (isToday ? '重新生成' : '生成今日报告')}</button>
    </div>
  </article>`;
}

function coachView(now = new Date()) {
  const hs = homeTodayStats(now);
  const week = workoutsThisWeek(now).length;
  const saved = savingsThisMonth(now);
  const sleep = avgSleep(7, now);
  const due = sortedReminders(now).filter(item => item.overdue > 0 || item.nextReview === keyOf(now)).length;
  return `${topbar(now)}
  ${pageHead('YOUR COACH', '教练', '不评判，只帮你把下一步看清楚一点。')}
  <div class="stat-strip">
    <div><b>${hs.done}<small>/${hs.total}</small></b><span>今日家务</span></div>
    <div><b>${week}<small>/3</small></b><span>本周运动</span></div>
    <div><b>${saved ? fmtMoney(saved) : '¥0'}</b><span>本月储蓄</span></div>
    <div><b>${sleep == null ? '—' : sleep.toFixed(1)}${sleep == null ? '' : '<small>h</small>'}</b><span>7天睡眠</span></div>
  </div>
  ${reportHTML(now)}
  <div class="coach-basis">
    <span class="eyebrow">报告会参考</span>
    <div class="basis-chips">
      <span>每日完成</span><span>睡眠与运动</span><span>储蓄进度</span><span>你的感悟</span>${due ? `<span class="hot">${due} 条待回看感悟</span>` : ''}
    </div>
  </div>
  <p class="home-foot">记录只保存在这台设备。生成报告时，摘要会发送给你配置的 AI 服务。</p>`;
}

function settingsSheet() {
  const dark = state.theme === 'dark';
  return `${sheetHead('设置', '把系统调成适合你的样子，而不是反过来。', 'SETTINGS')}
  <div class="settings-group">
    <div class="setting-row">
      <span class="setting-icon">${dark ? ICON.moon : ICON.sun}</span>
      <div><b>夜间模式</b><span>晚上打开时更柔和</span></div>
      <button class="switch ${dark ? 'on' : ''}" type="button" role="switch" aria-checked="${dark}" data-action="toggle-theme"><i></i></button>
    </div>
  </div>
  <div class="settings-group">
    <button class="setting-row" type="button" data-action="open-ai">
      <span class="setting-icon">${ICON.spark}</span><div><b>AI 报告</b><span>${aiStatusText()}</span></div><span class="chev">›</span>
    </button>
    <button class="setting-row" type="button" data-action="open-sync">
      <span class="setting-icon">${ICON.cloud}</span><div><b>云端同步</b><span>${syncStatusText()}</span></div><span class="chev">›</span>
    </button>
  </div>
  <div class="settings-group">
    <button class="setting-row" type="button" data-action="export-data">
      <span class="setting-icon">${ICON.download}</span><div><b>导出备份</b><span>存成 JSON，换设备时可恢复</span></div><span class="chev">›</span>
    </button>
    <button class="setting-row" type="button" data-action="import-data">
      <span class="setting-icon">${ICON.upload}</span><div><b>导入备份</b><span>会覆盖当前设备上的记录</span></div><span class="chev">›</span>
    </button>
    <button class="setting-row danger" type="button" data-action="reset-data">
      <span class="setting-icon">${ICON.trash}</span><div><b>清空本机数据</b><span>不可恢复，建议先导出</span></div><span class="chev">›</span>
    </button>
  </div>
  <p class="about-note"><b>归家 ${APP_VERSION}</b> · 单文件生活教练<br>记录只存在这台设备的浏览器里；生成报告时摘要会发送给你配置的 AI 服务。<br>换手机或清理浏览器前，记得先导出备份。</p>
  <input type="file" id="import-file" accept="application/json,.json" hidden>`;
}

function aiConfigSheet() {
  const cfg = loadAIConfig();
  const server = aiRuntime.server;
  const envReady = Boolean(server && server.configured);
  return `${sheetHead('AI 报告', '用 DeepSeek 把你今天的生活记录写成一段报告。', 'AI COACH')}
  <form data-form="ai-config" class="ai-form">
    <label class="field"><span class="label">模型</span>
      <input class="input" name="model" value="${esc(cfg.model)}" placeholder="deepseek-flash" list="ai-model-options" maxlength="80" autocomplete="off" spellcheck="false">
      <datalist id="ai-model-options">${AI_KNOWN_MODELS.map(m => `<option value="${m}"></option>`).join('')}</datalist>
      <span class="field-hint">当前接口支持 deepseek-flash / deepseek-v4-pro；flash 更快、更省。</span>
    </label>
    <label class="field"><span class="label">DeepSeek API Key</span>
      <input class="input" type="password" name="apiKey" value="${esc(cfg.key)}" placeholder="${envReady ? '已由服务端配置，可留空' : 'sk-...'}" autocomplete="off" spellcheck="false">
    </label>
    <p class="ai-hint">Key 只保存在这台设备的 localStorage，不进入 JSON 备份。生成时经 AI 服务转发，不写进服务端日志。使用本地 serve.py 且手机经局域网打开时，Key 会经同一 Wi-Fi 发给电脑；公网 HTTPS 部署则加密传输。请在自己信任的环境填写。</p>
    <p class="ai-hint ${envReady ? 'ok' : 'warn'}">${envReady ? `服务端已配置 Key，可以留空；当前模型 ${esc(server.model || cfg.model)}。` : (server ? 'AI 服务已连接，但还没有配置 Key。请填写你的 Key，或在部署环境设置 DEEPSEEK_API_KEY。' : '需要通过 HTTPS 部署或运行 serve.py 才能调用 AI；直接打开静态文件时只能用本地规则。')}</p>
    <button class="btn primary wide" type="submit">保存 AI 设置</button>
  </form>
  <button class="text-link" type="button" data-action="clear-ai">清除这台设备的 Key</button>
  <p class="about-note">模型名必须在你使用的 DeepSeek 接口中存在。生成失败时会保留原来的报告。</p>`;
}

function syncSheet() {
  const cfg = loadSyncConfig();
  const on = cfg.enabled && cfg.code;
  const busy = syncRuntime.busy;
  return `${sheetHead('云端同步', '电脑、手机用同一串同步码，记录就能互通。', 'CLOUD SYNC')}
  <form data-form="sync-config" class="sync-form">
    <label class="field"><span class="label">同步码</span>
      <input class="input sync-code-input" name="code" value="${esc(formatSyncCode(cfg.code))}" placeholder="XXXX XXXX XXXX XXXX" maxlength="100" autocomplete="off" spellcheck="false">
      <span class="field-hint">第一次用：点“生成新同步码”。已有：输入电脑或手机上显示的同一串码。同步码是唯一钥匙，忘记无法找回。</span>
    </label>
    <div class="sync-buttons">
      <button class="btn primary" type="submit" ${busy ? 'disabled' : ''}>${on ? '保存并重新连接' : '保存并连接'}</button>
      <button class="btn ghost" type="button" data-action="generate-sync-code" ${busy ? 'disabled' : ''}>生成新同步码</button>
    </div>
  </form>
  ${on ? `<div class="sync-state">
    <span class="${syncRuntime.error ? 'warn' : 'ok'}">${esc(syncStatusText())}</span>
    ${cfg.lastSyncedAt ? `<small>本机上次同步 ${fmtMD(keyOf(new Date(cfg.lastSyncedAt)))} ${pad2(new Date(cfg.lastSyncedAt).getHours())}:${pad2(new Date(cfg.lastSyncedAt).getMinutes())}</small>` : '<small>还没有完成首次同步</small>'}
    <small>本机：睡眠 ${state.sleep.length} 条 · 感悟 ${state.insights.length} 条</small>
    ${syncRuntime.cloud ? `<small>云端：睡眠 ${syncRuntime.cloud.sleep} 条 · 感悟 ${syncRuntime.cloud.insights} 条</small>` : ''}
    <small>同步码尾号 ${esc(cfg.code.slice(-4))} · 两台设备必须完全一致</small>
  </div>
  <div class="sync-buttons">
    <button class="btn primary" type="button" data-action="sync-upload" ${busy ? 'disabled' : ''}>上传本机</button>
    <button class="btn" type="button" data-action="sync-download" ${busy ? 'disabled' : ''}>从云端下载</button>
  </div>
  <button class="text-link" type="button" data-action="sync-disable">关闭这台设备的同步</button>` : ''}
  <p class="ai-hint">同步码不会上传到服务器；云端只保存加密后的数据。两台设备都开启后，会自动以最后保存的一份为准。</p>`;
}

function sheetHead(title, sub, kicker = '') {
  return `<div class="sheet-head">
    <button class="icon-btn sheet-close" type="button" data-action="close-sheet" aria-label="关闭">${ICON.close}</button>
    ${kicker ? `<p class="eyebrow">${kicker}</p>` : ''}
    <h2>${title}</h2>
    ${sub ? `<p class="sheet-sub">${sub}</p>` : ''}
  </div>`;
}
