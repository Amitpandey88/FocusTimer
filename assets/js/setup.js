/* ============================================================
   SETUP — Setup wizard logic + localStorage save
   ============================================================ */

const SETUP_TOTAL_STEPS = 6;

const setup = {
  currentStep: 1,
  cameraGranted: false,
  cameraStream: null,
  // Collected values
  timerFocus: 25,
  timerShort: 5,
  timerLong: 15,
  timerSessions: 4,
  autoAdvance: true,
  soundEnabled: true,
  dailyTargetHrs: 2,
  studyDays: ['Mon','Tue','Wed','Thu','Fri'],
  goalLabel: '',
  startDate: todayStr(),
  pin: '',
  pinSkipped: true,
  wallpaper: 'deep-ocean',
  darkMode: true,
  fontSize: 'medium'
};

// ── Step navigation ──────────────────────────────────────────

function setupGo(step) {
  setup.currentStep = step;

  // Update dots
  document.querySelectorAll('.setup-step-dot').forEach((dot, i) => {
    const n = i + 1;
    dot.classList.toggle('done',   n < step);
    dot.classList.toggle('active', n === step);
  });

  // Update connector lines
  document.querySelectorAll('.setup-step-line').forEach((line, i) => {
    line.classList.toggle('done', i + 1 < step);
  });

  // Show correct step
  document.querySelectorAll('.setup-step').forEach(s => s.classList.remove('active'));
  const el = document.getElementById('step-' + step);
  if (el) el.classList.add('active');

  // Step-specific init
  if (step === 6) buildSummary();
}

function setupNext() { setupGo(Math.min(setup.currentStep + 1, SETUP_TOTAL_STEPS)); }
function setupBack() { setupGo(Math.max(setup.currentStep - 1, 1)); }

// ── Step 1: Camera ───────────────────────────────────────────

async function requestCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showCameraStatus('unsupported'); return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 320, height: 240 },
      audio: false
    });
    setup.cameraGranted = true;
    setup.cameraStream  = stream;

    const preview = document.getElementById('setup-camera-preview');
    preview.srcObject = stream;
    preview.style.display = 'block';

    showCameraStatus('granted');
    document.getElementById('btn-grant-camera').style.display = 'none';
  } catch(e) {
    showCameraStatus('denied');
  }
}

function showCameraStatus(status) {
  const grantedEl = document.getElementById('camera-status-granted');
  const deniedEl  = document.getElementById('camera-status-denied');
  if (status === 'granted') {
    if (grantedEl) grantedEl.style.display = 'inline-flex';
    if (deniedEl)  deniedEl.style.display  = 'none';
  } else {
    if (grantedEl) grantedEl.style.display = 'none';
    if (deniedEl)  deniedEl.style.display  = 'inline-flex';
  }
}

function stopSetupCamera() {
  if (setup.cameraStream) {
    setup.cameraStream.getTracks().forEach(t => t.stop());
    setup.cameraStream = null;
  }
}

// ── Step 2: Timer ────────────────────────────────────────────

function bindTimerStep() {
  const bindSlider = (sliderId, valId, key, suffix) => {
    const slider = document.getElementById(sliderId);
    const valEl  = document.getElementById(valId);
    if (!slider) return;
    slider.addEventListener('input', () => {
      setup[key] = parseInt(slider.value);
      if (valEl) valEl.textContent = setup[key] + (suffix || '');
    });
  };
  bindSlider('s2-focus',    's2-focus-val',    'timerFocus',    ' min');
  bindSlider('s2-short',    's2-short-val',    'timerShort',    ' min');
  bindSlider('s2-long',     's2-long-val',     'timerLong',     ' min');
  bindSlider('s2-sessions', 's2-sessions-val', 'timerSessions', '');

  const autoEl  = document.getElementById('s2-auto');
  const soundEl = document.getElementById('s2-sound');
  if (autoEl)  autoEl.addEventListener('change',  e => { setup.autoAdvance  = e.target.checked; });
  if (soundEl) soundEl.addEventListener('change', e => { setup.soundEnabled = e.target.checked; });
}

// ── Step 3: Daily Goal ───────────────────────────────────────

function bindGoalStep() {
  // Day toggles
  document.querySelectorAll('.day-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const day = btn.dataset.day;
      const idx = setup.studyDays.indexOf(day);
      if (idx >= 0) {
        setup.studyDays.splice(idx, 1);
        btn.classList.remove('active');
      } else {
        setup.studyDays.push(day);
        btn.classList.add('active');
      }
    });
  });

  const targetSlider = document.getElementById('s3-target');
  const targetInput  = document.getElementById('s3-target-num');
  if (targetSlider && targetInput) {
    targetSlider.addEventListener('input', () => {
      setup.dailyTargetHrs = parseInt(targetSlider.value);
      targetInput.value = setup.dailyTargetHrs;
    });
    targetInput.addEventListener('input', () => {
      const v = Math.min(12, Math.max(1, parseInt(targetInput.value) || 1));
      setup.dailyTargetHrs  = v;
      targetSlider.value    = v;
    });
  }

  const labelEl = document.getElementById('s3-label');
  if (labelEl) labelEl.addEventListener('input', () => { setup.goalLabel = labelEl.value.trim(); });

  const dateEl = document.getElementById('s3-start-date');
  if (dateEl) {
    dateEl.value = todayStr();
    dateEl.addEventListener('change', () => { setup.startDate = dateEl.value; });
  }
}

// ── Step 4: PIN ──────────────────────────────────────────────

function bindPinStep() {
  const digits  = document.querySelectorAll('#step-4 .pin-digit');
  const digits2 = document.querySelectorAll('#step-4 .pin-digit-confirm');
  const errorEl = document.getElementById('pin-error');

  const wireDigits = (nodeList, cb) => {
    nodeList.forEach((digit, i) => {
      digit.addEventListener('input', () => {
        digit.value = digit.value.replace(/\D/, '').slice(-1);
        if (digit.value && i < nodeList.length - 1) nodeList[i + 1].focus();
        cb();
      });
      digit.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && !digit.value && i > 0) nodeList[i - 1].focus();
      });
    });
  };

  const getPin  = nl => Array.from(nl).map(d => d.value).join('');

  wireDigits(digits,  () => {});
  wireDigits(digits2, async () => {
    const p1 = getPin(digits);
    const p2 = getPin(digits2);
    if (p1.length < 4 || p2.length < 4) return;
    if (p1 !== p2) {
      if (errorEl) errorEl.textContent = '❌ PINs do not match';
      digits2.forEach(d => { d.value = ''; });
      digits2[0].focus();
      return;
    }
    if (errorEl) errorEl.textContent = '✅ PINs match';
    setup.pin      = p1;
    setup.pinSkipped = false;
  });
}

function skipPin() {
  setup.pin      = '';
  setup.pinSkipped = true;
  const errorEl = document.getElementById('pin-error');
  if (errorEl) errorEl.textContent = '';
  setupNext();
}

// ── Step 5: Appearance ───────────────────────────────────────

function bindAppearanceStep() {
  // Wallpaper swatches
  document.querySelectorAll('.setup-wp-swatch').forEach(s => {
    s.addEventListener('click', () => {
      document.querySelectorAll('.setup-wp-swatch').forEach(x => x.classList.remove('active'));
      s.classList.add('active');
      setup.wallpaper = s.dataset.wp;
      applySetupWallpaperPreview(s.dataset.wp);
    });
  });

  // Dark/light toggle
  const dmEl = document.getElementById('s5-darkmode');
  if (dmEl) {
    dmEl.addEventListener('change', () => {
      setup.darkMode = dmEl.checked;
      if (setup.darkMode) document.documentElement.classList.remove('light');
      else document.documentElement.classList.add('light');
    });
  }

  // Font size
  document.querySelectorAll('.font-size-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.font-size-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      setup.fontSize = btn.dataset.size;
    });
  });
}

function applySetupWallpaperPreview(wp) {
  const bg = document.getElementById('bg-layer');
  if (!bg) return;
  const MAP = {
    'deep-ocean':    'linear-gradient(135deg,#0d0f1a,#0a2a4a,#0d3b6e)',
    'forest-night':  'linear-gradient(135deg,#0a1f0a,#1a3a1a,#0d2b0d)',
    'lofi-purple':   'linear-gradient(135deg,#1a0a2e,#2d1b69,#1a0a3e)',
    'minimal-white': 'linear-gradient(135deg,#f8f9ff,#e8eaf6,#ede9fe)',
    'sunset-warm':   'linear-gradient(135deg,#2d1b0e,#7c2d12,#451a03)',
    'space-dark':    'linear-gradient(135deg,#030712,#111827,#0c0a1e)',
    'aurora':        'linear-gradient(135deg,#022c22,#064e3b,#0a4747)',
    'midnight':      'linear-gradient(135deg,#0f172a,#1e1b4b,#0f172a)'
  };
  bg.style.background = MAP[wp] || MAP['deep-ocean'];
}

// ── Step 6: Summary + Finish ─────────────────────────────────

function buildSummary() {
  const rows = [
    ['Focus duration',    setup.timerFocus + ' min'],
    ['Short break',       setup.timerShort + ' min'],
    ['Long break',        setup.timerLong  + ' min'],
    ['Daily target',      setup.dailyTargetHrs + ' hr' + (setup.dailyTargetHrs > 1 ? 's' : '')],
    ['Goal label',        setup.goalLabel || '—'],
    ['Study days',        setup.studyDays.join(', ') || 'None'],
    ['Theme',             setup.darkMode ? 'Dark' : 'Light'],
    ['Font size',         setup.fontSize.charAt(0).toUpperCase() + setup.fontSize.slice(1)],
    ['Wallpaper',         setup.wallpaper.replace(/-/g,' ')],
    ['PIN protection',    setup.pinSkipped ? 'None' : 'Enabled']
  ];

  const container = document.getElementById('setup-summary');
  if (!container) return;
  container.innerHTML = rows.map(([k, v]) =>
    `<div class="setup-summary-item">
      <span class="setup-summary-key">${k}</span>
      <span class="setup-summary-val">${escHtml(String(v))}</span>
    </div>`
  ).join('');
}

// ── Save & redirect ──────────────────────────────────────────

async function finishSetup() {
  // Timer settings
  lsSet('settings', {
    focus:              setup.timerFocus,
    short:              setup.timerShort,
    long:               setup.timerLong,
    sessionsBeforeLong: setup.timerSessions
  });
  lsSet('autoAdvance',  setup.autoAdvance);
  lsSet('soundEnabled', setup.soundEnabled);

  // Goal
  lsSet('dailyTarget',  setup.dailyTargetHrs * 60);
  lsSet('goalLabel',    setup.goalLabel);
  lsSet('studyDays',    setup.studyDays);
  lsSet('streakStart',  setup.startDate);

  // PIN (hashed)
  if (!setup.pinSkipped && setup.pin.length === 4) {
    const hash = await hashPin(setup.pin);
    lsSet('pinHash', hash);
  }

  // Appearance
  lsSet('wallpaper', setup.wallpaper);
  lsSet('theme',     setup.darkMode ? 'dark' : 'light');
  lsSet('fontSize',  setup.fontSize);
  lsSet('blur', 0);

  // Mark setup complete
  lsSet('setup_complete', true);

  // Stop any camera stream opened during setup
  stopSetupCamera();

  window.location.href = 'app.html';
}

// ── Boot ─────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);

  // If setup already done AND not in settings-revisit mode → go to app
  if (lsGet('setup_complete', false) && !params.has('settings')) {
    window.location.replace('app.html');
    return;
  }

  // Re-open at step 1 (or a specific step if needed)
  setupGo(1);

  // Bind step controls
  bindTimerStep();
  bindGoalStep();
  bindPinStep();
  bindAppearanceStep();

  // Camera step
  const grantBtn = document.getElementById('btn-grant-camera');
  if (grantBtn) grantBtn.addEventListener('click', requestCamera);

  // Step navigation buttons
  document.getElementById('btn-s1-next').addEventListener('click', setupNext);
  document.getElementById('btn-s1-skip').addEventListener('click', setupNext);

  document.getElementById('btn-s2-back').addEventListener('click', setupBack);
  document.getElementById('btn-s2-next').addEventListener('click', setupNext);

  document.getElementById('btn-s3-back').addEventListener('click', setupBack);
  document.getElementById('btn-s3-next').addEventListener('click', setupNext);

  document.getElementById('btn-s4-back').addEventListener('click', setupBack);
  document.getElementById('btn-s4-next').addEventListener('click', setupNext);
  document.getElementById('btn-s4-skip').addEventListener('click', skipPin);

  document.getElementById('btn-s5-back').addEventListener('click', setupBack);
  document.getElementById('btn-s5-next').addEventListener('click', setupNext);

  document.getElementById('btn-s6-back').addEventListener('click', setupBack);
  document.getElementById('btn-s6-finish').addEventListener('click', finishSetup);

  // Background layer (for preview)
  const bg = document.getElementById('bg-layer');
  if (bg) applySetupWallpaperPreview(setup.wallpaper);
});
