/* ============================================================
   CAMERA — Webcam + person presence detection logic
   ============================================================ */

// Detection constants
const PIXEL_DIFF_THRESHOLD = 30;   // per-channel sum counted as changed pixel
const MOTION_MAX_THRESHOLD  = 15;  // % of pixels changed at lowest sensitivity
const MOTION_THRESHOLD_RANGE = 13; // sensitivity range (2%–15%)

// Webcam state
const W = {
  stream: null,
  enabled: false,
  previewVisible: true,
  sensitivity: 30,
  gracePeriod: 3,
  motionState: 'focused', // focused | motion | paused
  prevImageData: null,
  graceTimer: null,
  checkInterval: null,
  pausedByMotion: false
};

async function startWebcam() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showDenied(); return;
  }
  try {
    W.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 320, height: 240 },
      audio: false
    });
    const video = document.getElementById('webcam-preview');
    video.srcObject = W.stream;
    W.enabled = true;
    document.getElementById('webcam-denied').style.display = 'none';
    if (W.previewVisible) {
      document.getElementById('webcam-overlay').classList.add('visible');
    }
    startMotionDetection();
    showToast('📷 Webcam active — processing locally', 'info');
  } catch(e) {
    showDenied();
    const toggle = document.getElementById('toggle-webcam');
    if (toggle) toggle.checked = false;
  }
}

function stopWebcam() {
  if (W.stream) {
    W.stream.getTracks().forEach(t => t.stop());
    W.stream = null;
  }
  W.enabled = false;
  clearInterval(W.checkInterval);
  clearTimeout(W.graceTimer);
  document.getElementById('webcam-overlay').classList.remove('visible');
  if (W.pausedByMotion) {
    W.pausedByMotion = false;
    if (T.state === 'paused') startTimer();
  }
}

function showDenied() {
  const el = document.getElementById('webcam-denied');
  if (el) el.style.display = 'flex';
  showToast('Camera permission denied — grant access in browser settings', 'warn');
}

function startMotionDetection() {
  clearInterval(W.checkInterval);
  W.checkInterval = setInterval(detectMotion, 500);
}

function detectMotion() {
  if (!W.enabled || !W.stream) return;
  const video  = document.getElementById('webcam-preview');
  const canvas = document.getElementById('webcam-canvas');
  if (video.readyState < 2) return;

  const w = 160, h = 120;
  canvas.width  = w;
  canvas.height = h;
  const ctx  = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, w, h);
  const curr = ctx.getImageData(0, 0, w, h);

  if (!W.prevImageData) {
    W.prevImageData = curr;
    return;
  }

  // Pixel difference heuristic
  const threshold = mapSensitivity(W.sensitivity);
  let diffCount = 0;
  for (let i = 0; i < curr.data.length; i += 4) {
    const dr = Math.abs(curr.data[i]   - W.prevImageData.data[i]);
    const dg = Math.abs(curr.data[i+1] - W.prevImageData.data[i+1]);
    const db = Math.abs(curr.data[i+2] - W.prevImageData.data[i+2]);
    if (dr + dg + db > PIXEL_DIFF_THRESHOLD) diffCount++;
  }
  W.prevImageData = curr;

  const motionPct     = diffCount / (w * h) * 100;
  const motionDetected = motionPct > threshold;

  updateMotionStatus(motionDetected);
}

function mapSensitivity(s) {
  // s: 1-100; high sensitivity → lower threshold (easier to trigger)
  return MOTION_MAX_THRESHOLD - (s / 100) * MOTION_THRESHOLD_RANGE;
}

function updateMotionStatus(motionDetected) {
  const statusEl = document.getElementById('motion-status');

  if (motionDetected) {
    W.motionState = 'motion';
    if (statusEl) statusEl.textContent = '🟡 Motion Detected';

    if (T.state === 'running' && !W.pausedByMotion) {
      T.motionPauseCount++;
      pauseTimer();
      W.pausedByMotion = true;
    }

    clearTimeout(W.graceTimer);
    W.graceTimer = setTimeout(() => {
      if (W.motionState === 'motion') {
        W.motionState = 'paused';
        if (statusEl) statusEl.textContent = '⏸ Paused';
      }
    }, W.gracePeriod * 1000);

  } else {
    if (W.motionState !== 'focused') {
      W.motionState = 'focused';
      if (statusEl) statusEl.textContent = '🟢 Focused';
      clearTimeout(W.graceTimer);

      if (W.pausedByMotion && T.state === 'paused') {
        W.pausedByMotion = false;
        startTimer();
      }
    }
  }
}
