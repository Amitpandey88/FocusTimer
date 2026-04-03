/* ============================================================
   APP — App init, router, global state, event wiring
   ============================================================ */

/* ---- Shared UI helpers ---- */

let _confirmYes = null;
let _confirmNo  = null;

function showConfirm(msg, onYes, onNo) {
  document.getElementById('confirm-msg').textContent = msg;
  document.getElementById('confirm-overlay').classList.add('show');
  _confirmYes = onYes;
  _confirmNo  = onNo;
}

/* ---- PIN lock ---- */

function showPinLock(onSuccess) {
  const pinHash = lsGet('pinHash', null);
  if (!pinHash) { onSuccess(); return; }

  const overlay = document.getElementById('pin-lock-overlay');
  overlay.classList.add('show');

  const digits  = overlay.querySelectorAll('.pin-digit');
  const errorEl = document.getElementById('pin-lock-error');
  digits.forEach(d => { d.value = ''; });
  if (errorEl) errorEl.textContent = '';
  digits[0].focus();

  // Auto-advance on input
  digits.forEach((digit, i) => {
    digit.addEventListener('input', () => {
      digit.value = digit.value.slice(-1);
      if (digit.value && i < digits.length - 1) digits[i + 1].focus();
    });
    digit.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !digit.value && i > 0) digits[i - 1].focus();
    });
  });

  const tryUnlock = async () => {
    const pin = Array.from(digits).map(d => d.value).join('');
    if (pin.length < 4) return;
    const ok = await verifyPin(pin);
    if (ok) {
      overlay.classList.remove('show');
      onSuccess();
    } else {
      if (errorEl) errorEl.textContent = '❌ Incorrect PIN. Try again.';
      digits.forEach(d => { d.value = ''; });
      digits[0].focus();
    }
  };

  digits[digits.length - 1].addEventListener('input', tryUnlock);
}

/* ---- Data loading ---- */

function loadData() {
  const s = lsGet('settings');
  if (s) Object.assign(T.settings, s);
  T.autoAdvance  = lsGet('autoAdvance',  true);
  T.soundEnabled = lsGet('soundEnabled', true);
  T.currentGoalLabel = lsGet('goalLabel', '');

  DB.sessions = lsGet('sessions', []);
  rebuildDailyMap();

  // Theme
  const theme = lsGet('theme', 'dark');
  if (theme === 'light') document.documentElement.classList.add('light');

  // Font size
  const fs = lsGet('fontSize', 'medium');
  applyFontSize(fs);

  // Wallpaper
  const wp = lsGet('wallpaper', 'deep-ocean');
  applyWallpaper(wp);
  const customBg = lsGet('customBg', null);
  if (customBg) applyCustomBg(customBg);

  const blurSlider = document.getElementById('blur-slider');
  const blurVal    = lsGet('blur', 0);
  if (blurSlider) {
    blurSlider.value = blurVal;
    document.getElementById('blur-label').textContent = blurVal + 'px';
  }
  applyBlur(blurVal);

  // Populate settings fields
  document.getElementById('set-focus').value    = T.settings.focus;
  document.getElementById('set-short').value    = T.settings.short;
  document.getElementById('set-long').value     = T.settings.long;
  document.getElementById('set-sessions').value = T.settings.sessionsBeforeLong;
  document.getElementById('toggle-autoadvance').checked = T.autoAdvance;
  document.getElementById('toggle-sound').checked       = T.soundEnabled;

  // Goals
  const gt = lsGet('dailyTarget', 0);
  const gl = lsGet('goalLabel',   '');
  const dailyTargetEl = document.getElementById('daily-target');
  const goalLabelEl   = document.getElementById('goal-label');
  if (dailyTargetEl && gt) dailyTargetEl.value = gt;
  if (goalLabelEl   && gl) goalLabelEl.value   = gl;

  // Webcam sensitivity/grace from saved preferences
  W.sensitivity = lsGet('camSensitivity', 30);
  W.gracePeriod = lsGet('camGrace',       3);
  const sensEl  = document.getElementById('motion-sensitivity');
  const graceEl = document.getElementById('grace-period');
  if (sensEl)  sensEl.value  = W.sensitivity;
  if (graceEl) graceEl.value = W.gracePeriod;
}

function applyFontSize(size) {
  const map = { small: '13px', medium: '15px', large: '17px' };
  document.documentElement.style.setProperty('font-size', map[size] || '15px');
}

/* ---- Event wiring ---- */

function wireEvents() {
  // Sidebar navigation
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const pageId = btn.dataset.page;
      document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === pageId));
      if (pageId === 'analytics-page') updateAnalytics();
      if (pageId === 'goals-page')     updateGoalProgress();
    });
  });

  // Sidebar toggle
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('expanded');
  });

  // Theme toggle
  const themeToggle = document.getElementById('theme-toggle');
  themeToggle.addEventListener('click', () => {
    const isLight = document.documentElement.classList.toggle('light');
    themeToggle.textContent = isLight ? '☀️' : '🌙';
    lsSet('theme', isLight ? 'light' : 'dark');
  });
  if (lsGet('theme') === 'light') themeToggle.textContent = '☀️';

  // Timer tabs
  document.querySelectorAll('.timer-tab').forEach(btn => {
    btn.addEventListener('click', () => setTimerMode(btn.dataset.mode));
  });

  // Timer buttons
  document.getElementById('btn-start').addEventListener('click', () => {
    if (T.state === 'running') pauseTimer();
    else startTimer();
  });
  document.getElementById('btn-reset').addEventListener('click', resetTimer);
  document.getElementById('btn-skip').addEventListener('click', () => {
    clearInterval(T.intervalId);
    sessionComplete();
  });

  // Timer settings save
  document.getElementById('btn-save-settings').addEventListener('click', () => {
    T.settings.focus            = parseInt(document.getElementById('set-focus').value)    || 25;
    T.settings.short            = parseInt(document.getElementById('set-short').value)    || 5;
    T.settings.long             = parseInt(document.getElementById('set-long').value)     || 15;
    T.settings.sessionsBeforeLong = parseInt(document.getElementById('set-sessions').value) || 4;
    lsSet('settings', T.settings);
    setTimerMode(T.mode);
    showToast('⚙️ Settings saved!');
  });

  document.getElementById('toggle-autoadvance').addEventListener('change', e => {
    T.autoAdvance = e.target.checked;
    lsSet('autoAdvance', T.autoAdvance);
  });
  document.getElementById('toggle-sound').addEventListener('change', e => {
    T.soundEnabled = e.target.checked;
    lsSet('soundEnabled', T.soundEnabled);
  });

  // Webcam controls
  document.getElementById('toggle-webcam').addEventListener('change', async e => {
    if (e.target.checked) await startWebcam();
    else stopWebcam();
  });
  document.getElementById('toggle-preview').addEventListener('change', e => {
    W.previewVisible = e.target.checked;
    const overlay = document.getElementById('webcam-overlay');
    if (W.enabled) overlay.classList.toggle('visible', W.previewVisible);
  });
  document.getElementById('motion-sensitivity').addEventListener('input', e => {
    W.sensitivity = parseInt(e.target.value);
    lsSet('camSensitivity', W.sensitivity);
    const labels = ['Very Low','Low','Medium','High','Very High'];
    const idx    = Math.floor((W.sensitivity - 1) / 25);
    document.getElementById('sensitivity-label').textContent = labels[Math.min(4, idx)];
  });
  document.getElementById('grace-period').addEventListener('input', e => {
    W.gracePeriod = parseInt(e.target.value);
    lsSet('camGrace', W.gracePeriod);
    document.getElementById('grace-label').textContent = W.gracePeriod + 's';
  });

  // Confirm dialog
  document.getElementById('confirm-yes').addEventListener('click', () => {
    document.getElementById('confirm-overlay').classList.remove('show');
    if (_confirmYes) _confirmYes();
  });
  document.getElementById('confirm-no').addEventListener('click', () => {
    document.getElementById('confirm-overlay').classList.remove('show');
    if (_confirmNo) _confirmNo();
  });

  // Music events
  initMusicEvents();

  // Wallpaper events
  initWallpaperEvents();

  // Analytics events
  initAnalyticsEvents();

  // Settings nav link (lock gate)
  const settingsBtn = document.getElementById('btn-settings-nav');
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      showPinLock(() => {
        window.location.href = 'index.html?settings=1';
      });
    });
  }
}

/* ---- Boot ---- */

document.addEventListener('DOMContentLoaded', () => {
  // Guard: if setup not complete, redirect to wizard
  if (!lsGet('setup_complete', false)) {
    window.location.replace('index.html');
    return;
  }

  loadData();
  initTimer();
  wireEvents();
  updateGoalProgress();
});
