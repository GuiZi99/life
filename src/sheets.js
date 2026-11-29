/* ============================================================
   归家 · v2 sheets
   ============================================================ */

function savingsSheet() {
  const saved = savingsThisMonth();
  return `${sheetHead('更新储蓄', '这个月已经存下多少？只记总额，不用记每一笔。', 'MONEY')}
  <form data-form="savings">
    <label class="field">
      <span class="label">本月已存 <em>元</em></span>
      <input class="input big-input" type="number" name="amount" inputmode="numeric" min="0" step="1" value="${saved || ''}" placeholder="比如 3565" required>
    </label>
    <p class="field-hint">本月目标 ${fmtMoney(MODULES.money.goal)}。数字可以随时改，不要求一次到位。</p>
    <div class="form-actions"><button class="btn primary wide" type="submit">保存这个月的进度</button></div>
  </form>`;
}

function workoutSheet() {
  const today = keyOf();
  return `${sheetHead('记录一次运动', '几分钟也算。身体会记住。', 'BODY')}
  <form data-form="workout">
    <div class="row2">
      <label class="field"><span class="label">日期</span><input class="input" type="date" name="date" value="${today}" required></label>
      <label class="field"><span class="label">时长 <em>分钟</em></span><input class="input" type="number" name="min" min="1" max="300" step="1" value="30" required></label>
    </div>
    <div class="field">
      <span class="label">类型</span>
      <div class="chips type-chips">
        ${WORKOUT_TYPES.map((type, i) => `<label class="chip"><input type="radio" name="type" value="${type}" ${i === 1 ? 'checked' : ''}><span>${type}</span></label>`).join('')}
      </div>
    </div>
    <div class="quick-min">
      <span>快捷</span>
      ${[20, 30, 45, 60].map(m => `<button class="chip" type="button" data-action="set-input" data-target="min" data-value="${m}"><span>${m}′</span></button>`).join('')}
    </div>
    <div class="form-actions"><button class="btn primary wide" type="submit">记下这次运动</button></div>
  </form>`;
}

function sleepSheet() {
  const today = keyOf();
  const latest = latestSleep();
  return `${sheetHead('记录昨晚的睡眠', '按手环上的入睡和起床时间填就好。', 'SLEEP')}
  <form data-form="sleep">
    <label class="field"><span class="label">起床日期</span><input class="input" type="date" name="date" value="${today}" required></label>
    <div class="row2">
      <label class="field"><span class="label">入睡 <em>昨晚</em></span><input class="input" type="time" name="bed" value="${latest?.bed || ''}" required></label>
      <label class="field"><span class="label">起床 <em>今早</em></span><input class="input" type="time" name="wake" value="${latest?.wake || ''}" required></label>
    </div>
    <p class="field-hint">跨过午夜会自动算对。比如 00:20 入睡、07:20 起床，是 7 小时。</p>
    <div class="form-actions"><button class="btn primary wide" type="submit">保存昨晚的睡眠</button></div>
  </form>`;
}
