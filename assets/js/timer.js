/* ============================================================
   TIMER — Pomodoro timer engine
   ============================================================ */

const CIRCUMFERENCE = 2 * Math.PI * 120; // SVG ring radius=120 → 753.98px

// Timer state
const T = {
  mode: 'focus',        // focus | short | long
  state: 'idle',        // idle | running | paused | completed
  secondsLeft: 0,
  totalSeconds: 0,
  intervalId: null,
  sessionCount: 0,      // completed focus sessions this cycle
  autoAdvance: true,
  soundEnabled: true,
  settings: { focus: 25, short: 5, long: 15, sessionsBeforeLong: 4 },
  currentGoalLabel: '',
  sessionStartTime: null,
  motionPauseCount: 0
};

function initTimer() {
  setTimerMode(T.mode);
  rebuildDots();
}

function setTimerMode(mode) {
  if (T.state === 'running') return;
  T.mode = mode;
  const mins = mode === 'focus' ? T.settings.focus
             : mode === 'short' ? T.settings.short
             : T.settings.long;
  T.secondsLeft  = mins * 60;
  T.totalSeconds = mins * 60;
  T.state = 'idle';
  renderTimer();
  updateTabHighlight();
}

function updateTabHighlight() {
  document.querySelectorAll('.timer-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === T.mode);
  });
  const ring = document.getElementById('ring-progress');
  ring.className = 'ring-progress' + (T.mode !== 'focus' ? ' break' : '');
}

function renderTimer() {
  document.getElementById('ring-time').textContent = fmtTime(T.secondsLeft);

  const pct    = T.totalSeconds > 0 ? T.secondsLeft / T.totalSeconds : 1;
  const offset = CIRCUMFERENCE * (1 - pct);
  const ring   = document.getElementById('ring-progress');
  ring.style.strokeDashoffset = offset;

  const stateMap = {
    idle: 'Idle',
    running: T.mode === 'focus' ? 'Focusing' : 'Break',
    paused: 'Paused',
    completed: 'Done!'
  };
  document.getElementById('ring-state').textContent = stateMap[T.state] || T.state;
  document.getElementById('ring-session-label').textContent = T.currentGoalLabel;

  if (T.state === 'paused') ring.classList.add('paused');
  else ring.classList.remove('paused');

  const btn = document.getElementById('btn-start');
  if (T.state === 'running') {
    btn.textContent = '⏸ Pause';
    btn.className   = 'btn btn-secondary';
  } else if (T.state === 'paused') {
    btn.textContent = '▶ Resume';
    btn.className   = 'btn btn-primary';
  } else {
    btn.textContent = '▶ Start';
    btn.className   = 'btn btn-primary';
  }

  rebuildDots();
}

function rebuildDots() {
  const container = document.getElementById('session-dots');
  if (!container) return;
  container.innerHTML = '';
  for (let i = 0; i < T.settings.sessionsBeforeLong; i++) {
    const d = document.createElement('div');
    d.className = 'session-dot' + (i < T.sessionCount ? ' done' : '');
    container.appendChild(d);
  }
}

function startTimer() {
  if (T.state === 'idle' || T.state === 'completed') {
    T.sessionStartTime  = Date.now();
    T.motionPauseCount  = 0;
  }
  T.state = 'running';
  clearInterval(T.intervalId);
  T.intervalId = setInterval(tickTimer, 1000);
  renderTimer();
}

function pauseTimer() {
  T.state = 'paused';
  clearInterval(T.intervalId);
  renderTimer();
}

function resetTimer() {
  clearInterval(T.intervalId);
  T.state = 'idle';
  T.sessionStartTime = null;
  setTimerMode(T.mode);
}

function tickTimer() {
  if (T.state !== 'running') return;
  T.secondsLeft--;
  if (T.secondsLeft <= 0) {
    T.secondsLeft = 0;
    renderTimer();
    sessionComplete();
  } else {
    renderTimer();
  }
}

function sessionComplete() {
  clearInterval(T.intervalId);
  T.state = 'completed';
  renderTimer();

  if (T.soundEnabled) playChime();

  if (T.mode === 'focus') {
    const elapsed  = T.sessionStartTime ? Date.now() - T.sessionStartTime : T.settings.focus * 60000;
    const duration = Math.round(elapsed / 60000);
    logSession(duration);

    T.sessionCount++;
    if (T.sessionCount >= T.settings.sessionsBeforeLong) T.sessionCount = 0;
    rebuildDots();
    updateGoalProgress();
  }

  if (T.autoAdvance) {
    const nextMode = T.mode === 'focus'
      ? (T.sessionCount % T.settings.sessionsBeforeLong === 0 ? 'long' : 'short')
      : 'focus';

    showConfirm(
      T.mode === 'focus'
        ? '✅ Focus session complete! Start break?'
        : '☕ Break over! Start focus session?',
      () => { setTimerMode(nextMode); startTimer(); },
      () => { setTimerMode(nextMode); }
    );
  } else {
    const nextMode = T.mode === 'focus'
      ? (T.sessionCount % T.settings.sessionsBeforeLong === 0 ? 'long' : 'short')
      : 'focus';
    setTimerMode(nextMode);
  }
}
