/* ============================================================
   STORAGE — All localStorage read/write operations
   ============================================================ */
const NS = 'studyapp_';
const _key = k => NS + k;

function lsGet(k, def = null) {
  try {
    const v = localStorage.getItem(_key(k));
    return v !== null ? JSON.parse(v) : def;
  } catch {
    return def;
  }
}

function lsSet(k, v) {
  try {
    localStorage.setItem(_key(k), JSON.stringify(v));
  } catch(e) {
    showToast('Unable to save data — storage may be full or restricted', 'warn');
  }
}

function lsRemove(k) {
  try { localStorage.removeItem(_key(k)); } catch {}
}

function lsClear() {
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(NS));
    keys.forEach(k => localStorage.removeItem(k));
  } catch {}
}
