/* ============================================================
   ANALYTICS — Stats tracking + chart rendering
   ============================================================ */

// Analytics store
const DB = {
  sessions: [],   // { date, duration, goalLabel, distractions, ts }
  dailyMap: {}    // { 'YYYY-MM-DD': minutes }
};

function rebuildDailyMap() {
  DB.dailyMap = {};
  for (const s of DB.sessions) {
    const d = s.date || todayStr();
    DB.dailyMap[d] = (DB.dailyMap[d] || 0) + (s.duration || 0);
  }
}

function logSession(duration) {
  const entry = {
    date: todayStr(),
    duration: Math.max(1, duration),
    goalLabel: T.currentGoalLabel,
    distractions: T.motionPauseCount,
    ts: Date.now()
  };
  DB.sessions.push(entry);
  DB.dailyMap[entry.date] = (DB.dailyMap[entry.date] || 0) + entry.duration;
  lsSet('sessions', DB.sessions);
  updateAnalytics();
}

function updateAnalytics() {
  const sessions  = DB.sessions;
  const todayMins = DB.dailyMap[todayStr()] || 0;

  let weekMins = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    weekMins += DB.dailyMap[d.toISOString().slice(0,10)] || 0;
  }

  const totalMins        = sessions.reduce((a, s) => a + s.duration, 0);
  const avgMins          = sessions.length ? Math.round(totalMins / sessions.length) : 0;
  const totalDistractions = sessions.reduce((a, s) => a + (s.distractions || 0), 0);
  const longestStreak    = calcLongestStreak();

  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setEl('stat-today',        fmtMin(todayMins));
  setEl('stat-week',         fmtMin(weekMins));
  setEl('stat-total',        fmtMin(totalMins));
  setEl('stat-sessions',     sessions.length);
  setEl('stat-avg',          fmtMin(avgMins));
  setEl('stat-streak',       longestStreak);
  setEl('stat-distractions', totalDistractions);

  renderBarChart();
  renderSessionLog();
}

function calcStreak() {
  let streak = 0;
  const target = lsGet('dailyTarget', 0);
  if (!target) return 0;

  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    if ((DB.dailyMap[ds] || 0) >= target) streak++;
    else break;
  }
  return streak;
}

function calcLongestStreak() {
  const target = lsGet('dailyTarget', 0);
  if (!target) return 0;
  let max = 0, cur = 0;
  const days = Object.keys(DB.dailyMap).sort();
  for (const d of days) {
    if (DB.dailyMap[d] >= target) { cur++; max = Math.max(max, cur); }
    else cur = 0;
  }
  return max;
}

function updateGoalProgress() {
  const label    = lsGet('goalLabel', '');
  const target   = lsGet('dailyTarget', 0);
  const todayMins = DB.dailyMap[todayStr()] || 0;

  const displayEl = document.getElementById('goal-display');
  if (displayEl) displayEl.textContent = label || 'Set your goal below ↓';

  const progressLabel = document.getElementById('goal-progress-label');
  if (progressLabel) progressLabel.textContent = `${todayMins} / ${target} min`;

  const pct = target > 0 ? Math.min(100, (todayMins / target) * 100) : 0;
  const bar = document.getElementById('goal-progress-bar');
  if (bar) bar.style.width = pct + '%';

  const streak = calcStreak();
  const badgeEl = document.getElementById('streak-badge');
  if (badgeEl) badgeEl.textContent = '🔥 ' + streak + ' day streak';
}

function renderBarChart() {
  const chart = document.getElementById('bar-chart');
  if (!chart) return;
  chart.innerHTML = '';
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0,10));
  }
  const maxMins = Math.max(1, ...days.map(d => DB.dailyMap[d] || 0));
  days.forEach(d => {
    const mins      = DB.dailyMap[d] || 0;
    const heightPx  = Math.round((mins / maxMins) * 100);
    const shortDate = d.slice(5);
    const col = document.createElement('div');
    col.className = 'bar-col';
    col.innerHTML = `<div class="bar-fill" style="height:${heightPx}px;" data-tip="${shortDate}: ${mins}min"></div>
                     <div class="bar-label">${shortDate}</div>`;
    chart.appendChild(col);
  });
}

function renderSessionLog() {
  const tbody = document.getElementById('log-body');
  if (!tbody) return;
  const sorted = [...DB.sessions].sort((a,b) => (b.ts||0)-(a.ts||0)).slice(0,50);
  tbody.innerHTML = sorted.map(s =>
    `<tr><td>${s.date}</td><td>${s.duration}m</td><td>${escHtml(s.goalLabel||'—')}</td><td>${s.distractions||0}</td></tr>`
  ).join('');
}

function saveGoals() {
  const label  = document.getElementById('goal-label').value.trim();
  const target = parseInt(document.getElementById('daily-target').value) || 0;
  T.currentGoalLabel = label;
  lsSet('goalLabel', label);
  lsSet('dailyTarget', target);
  updateGoalProgress();
  showToast('✅ Goals saved!');
}

function exportData() {
  const data = {
    sessions:   DB.sessions,
    dailyMap:   DB.dailyMap,
    settings:   T.settings,
    exportedAt: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'studyfocus-data-' + todayStr() + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

function initAnalyticsEvents() {
  const exportBtn = document.getElementById('btn-export');
  if (exportBtn) exportBtn.addEventListener('click', exportData);

  const clearBtn = document.getElementById('btn-clear-data');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      showConfirm('Clear ALL study data? This cannot be undone.', () => {
        DB.sessions = [];
        DB.dailyMap = {};
        lsSet('sessions', []);
        updateAnalytics();
        updateGoalProgress();
        showToast('🗑 Data cleared');
      });
    });
  }

  const saveGoalsBtn = document.getElementById('btn-save-goals');
  if (saveGoalsBtn) saveGoalsBtn.addEventListener('click', saveGoals);
}
