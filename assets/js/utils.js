/* ============================================================
   UTILS — Helpers: time format, date, PIN hash, escape
   ============================================================ */

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function fmtMin(m) {
  if (m >= 60) return Math.round(m / 60 * 10) / 10 + 'h';
  return m + 'm';
}

function fmtTime(seconds) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return mm + ':' + ss;
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Hash a PIN string using SHA-256 via Web Crypto API.
 * Returns a hex string promise.
 */
async function hashPin(pin) {
  const encoder = new TextEncoder();
  const data = encoder.encode('studyapp_pin_salt_' + pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Check if the provided PIN matches the stored hash.
 * Returns a boolean promise.
 */
async function verifyPin(pin) {
  const stored = lsGet('pinHash', null);
  if (!stored) return true; // no PIN set
  const hash = await hashPin(pin);
  return hash === stored;
}

/* ---- Toast notification (shared by setup and app pages) ---- */

let _toastTimer = null;

function showToast(msg, type = 'info') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.className   = 'show';
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}
