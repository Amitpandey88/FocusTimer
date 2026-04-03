/* ============================================================
   WALLPAPER — Background/theme manager
   ============================================================ */

const MAX_BG_IMAGE_SIZE = 2 * 1024 * 1024; // 2 MB

const WP_CLASSES = {
  'deep-ocean':    'wp-deep-ocean',
  'forest-night':  'wp-forest-night',
  'lofi-purple':   'wp-lofi-purple',
  'minimal-white': 'wp-minimal-white',
  'sunset-warm':   'wp-sunset-warm',
  'space-dark':    'wp-space-dark',
  'aurora':        'wp-aurora',
  'midnight':      'wp-midnight'
};

const WP_ACCENTS = {
  'deep-ocean':    '#3b82f6',
  'forest-night':  '#22c55e',
  'lofi-purple':   '#a78bfa',
  'minimal-white': '#6366f1',
  'sunset-warm':   '#f97316',
  'space-dark':    '#818cf8',
  'aurora':        '#34d399',
  'midnight':      '#a5b4fc'
};

function applyWallpaper(wp) {
  const bg = document.getElementById('bg-layer');
  Object.values(WP_CLASSES).forEach(c => bg.classList.remove(c));
  bg.classList.remove('has-image');

  if (WP_CLASSES[wp]) {
    bg.classList.add(WP_CLASSES[wp]);
    if (WP_ACCENTS[wp]) {
      document.documentElement.style.setProperty('--accent', WP_ACCENTS[wp]);
    }
  }

  document.querySelectorAll('.wp-swatch').forEach(s => {
    s.classList.toggle('active', s.dataset.wp === wp);
  });
  lsSet('wallpaper', wp);
}

function applyCustomBg(dataUrl) {
  const bg = document.getElementById('bg-layer');
  Object.values(WP_CLASSES).forEach(c => bg.classList.remove(c));
  bg.classList.add('has-image');
  bg.style.backgroundImage = 'url(' + dataUrl + ')';
  document.querySelectorAll('.wp-swatch').forEach(s => s.classList.remove('active'));
}

function clearCustomBg() {
  lsSet('customBg', null);
  const fileNameEl = document.getElementById('bg-file-name');
  if (fileNameEl) fileNameEl.textContent = 'No image uploaded';
  const bg = document.getElementById('bg-layer');
  bg.style.backgroundImage = '';
  bg.classList.remove('has-image');
  const wp = lsGet('wallpaper', 'deep-ocean');
  applyWallpaper(wp);
}

function applyBlur(px) {
  document.getElementById('bg-layer').style.filter = px > 0 ? 'blur(' + px + 'px)' : '';
}

function initWallpaperEvents() {
  document.querySelectorAll('.wp-swatch').forEach(s => {
    s.addEventListener('click', () => {
      clearCustomBg();
      applyWallpaper(s.dataset.wp);
    });
  });

  const uploadBtn = document.getElementById('btn-upload-bg');
  const picker    = document.getElementById('bg-image-picker');
  if (uploadBtn && picker) {
    uploadBtn.addEventListener('click', () => picker.click());
    picker.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const fileNameEl = document.getElementById('bg-file-name');
      if (fileNameEl) fileNameEl.textContent = file.name;
      const warnEl = document.getElementById('bg-size-warn');
      if (warnEl) warnEl.style.display = file.size > MAX_BG_IMAGE_SIZE ? 'block' : 'none';
      const reader = new FileReader();
      reader.onload = ev => {
        const data = ev.target.result;
        lsSet('customBg', data);
        applyCustomBg(data);
        document.querySelectorAll('.wp-swatch').forEach(s => s.classList.remove('active'));
      };
      reader.readAsDataURL(file);
    });
  }

  const clearBtn = document.getElementById('btn-clear-bg');
  if (clearBtn) clearBtn.addEventListener('click', clearCustomBg);

  const blurSlider = document.getElementById('blur-slider');
  if (blurSlider) {
    blurSlider.addEventListener('input', e => {
      const v = parseInt(e.target.value);
      document.getElementById('blur-label').textContent = v + 'px';
      applyBlur(v);
      lsSet('blur', v);
    });
  }
}
