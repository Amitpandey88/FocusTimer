/* ============================================================
   MUSIC — YouTube + local audio player
   ============================================================ */

// Music state
const M = {
  files: [],
  currentIndex: 0,
  shuffle: false,
  loop: false,
  playing: false
};

/* ---- YouTube ---- */

function loadYouTube() {
  const url = document.getElementById('yt-url').value.trim();
  if (!url) return;

  const videoId  = extractYtId(url);
  const listId   = extractYtPlaylist(url);

  if (!videoId && !listId) {
    showToast('Invalid YouTube URL', 'warn');
    return;
  }

  // Build a safe embed URL using only the regex-extracted identifiers
  // (videoId matches [A-Za-z0-9_-]{11}, listId matches [A-Za-z0-9_-]+)
  let safeEmbed;
  if (videoId) {
    const vid = encodeURIComponent(videoId);
    safeEmbed = 'https://www.youtube.com/embed/' + vid + '?autoplay=1&loop=1&playlist=' + vid;
  } else {
    const lid = encodeURIComponent(listId);
    safeEmbed = 'https://www.youtube.com/embed/?listType=playlist&list=' + lid + '&autoplay=1&loop=1';
  }

  document.getElementById('yt-frame-container').style.display = 'block';
  document.getElementById('yt-frame').src = safeEmbed;

  if (videoId) {
    fetch('https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=' + videoId + '&format=json')
      .then(r => r.json())
      .then(d => { document.getElementById('yt-title').textContent = d.title || ''; })
      .catch(() => { document.getElementById('yt-title').textContent = ''; });
  } else {
    document.getElementById('yt-title').textContent = 'Playlist loaded';
  }
}

function extractYtId(url) {
  const m = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function extractYtPlaylist(url) {
  const m = url.match(/[?&]list=([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

/* ---- Local files ---- */

function getAudioEl() {
  return document.getElementById('audio-player');
}

function addFiles(files) {
  Array.from(files).forEach(f => {
    if (!f.type.startsWith('audio/')) return;
    M.files.push({ name: f.name, url: URL.createObjectURL(f) });
  });
  renderPlaylist();
  if (M.files.length === 1) playTrack(0);
}

function renderPlaylist() {
  const pl = document.getElementById('playlist');
  if (!pl) return;
  pl.innerHTML = '';
  M.files.forEach((f, i) => {
    const el = document.createElement('div');
    el.className = 'playlist-item' + (i === M.currentIndex && M.playing ? ' playing' : '');
    el.innerHTML = `<span class="track-name">${escHtml(f.name)}</span><span class="track-remove" data-i="${i}">✕</span>`;
    el.addEventListener('click', ev => {
      if (ev.target.dataset.i !== undefined) {
        removeTrack(parseInt(ev.target.dataset.i));
        return;
      }
      playTrack(i);
    });
    pl.appendChild(el);
  });
}

function playTrack(i) {
  if (i < 0 || i >= M.files.length) return;
  const audioEl = getAudioEl();
  M.currentIndex = i;
  audioEl.src    = M.files[i].url;
  audioEl.volume = parseFloat(document.getElementById('local-volume').value);
  audioEl.play().catch(() => {});
  M.playing = true;
  document.getElementById('btn-play-local').textContent = '⏸️';
  document.getElementById('now-playing').textContent    = '▶ ' + M.files[i].name;
  renderPlaylist();
}

function removeTrack(i) {
  const audioEl = getAudioEl();
  const isCurrentlyPlaying = (i === M.currentIndex) && !audioEl.paused;
  if (isCurrentlyPlaying) {
    audioEl.pause();
    audioEl.src = '';
    M.playing   = false;
    document.getElementById('btn-play-local').textContent = '▶️';
    document.getElementById('now-playing').textContent    = '';
  }
  const url = M.files[i].url;
  M.files.splice(i, 1);
  if (i < M.currentIndex) M.currentIndex--;
  else if (M.currentIndex >= M.files.length) M.currentIndex = Math.max(0, M.files.length - 1);
  URL.revokeObjectURL(url);
  if (isCurrentlyPlaying && M.files.length > 0) playTrack(M.currentIndex);
  renderPlaylist();
}

function togglePlayPause() {
  const audioEl = getAudioEl();
  if (!M.files.length) return;
  if (audioEl.paused) {
    if (!audioEl.src) playTrack(M.currentIndex);
    else audioEl.play().catch(() => {});
    M.playing = true;
    document.getElementById('btn-play-local').textContent = '⏸️';
  } else {
    audioEl.pause();
    M.playing = false;
    document.getElementById('btn-play-local').textContent = '▶️';
  }
}

function nextTrack() {
  if (!M.files.length) return;
  const i = M.shuffle
    ? Math.floor(Math.random() * M.files.length)
    : (M.currentIndex + 1) % M.files.length;
  playTrack(i);
}

function prevTrack() {
  if (!M.files.length) return;
  const i = (M.currentIndex - 1 + M.files.length) % M.files.length;
  playTrack(i);
}

function initMusicEvents() {
  const audioEl = getAudioEl();
  audioEl.addEventListener('ended', () => {
    if (M.loop) audioEl.play().catch(() => {});
    else nextTrack();
  });

  const dropZone = document.getElementById('drop-zone');
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    addFiles(e.dataTransfer.files);
  });
  dropZone.addEventListener('click', () => document.getElementById('file-picker').click());
  document.getElementById('file-picker').addEventListener('change', e => addFiles(e.target.files));

  document.getElementById('btn-play-local').addEventListener('click', togglePlayPause);
  document.getElementById('btn-next').addEventListener('click', nextTrack);
  document.getElementById('btn-prev').addEventListener('click', prevTrack);
  document.getElementById('btn-shuffle').addEventListener('click', () => {
    M.shuffle = !M.shuffle;
    document.getElementById('btn-shuffle').classList.toggle('active', M.shuffle);
  });
  document.getElementById('btn-loop').addEventListener('click', () => {
    M.loop    = !M.loop;
    audioEl.loop = M.loop;
    document.getElementById('btn-loop').classList.toggle('active', M.loop);
  });
  document.getElementById('local-volume').addEventListener('input', e => {
    audioEl.volume = parseFloat(e.target.value);
  });

  // Music tabs
  document.querySelectorAll('.tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const bar  = btn.closest('.tab-bar');
      bar.querySelectorAll('.tab-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const card = btn.closest('.card');
      card.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      const target = card.querySelector('#' + btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });

  // YouTube
  document.getElementById('btn-yt-load').addEventListener('click', loadYouTube);
  document.getElementById('yt-url').addEventListener('keydown', e => {
    if (e.key === 'Enter') loadYouTube();
  });
  document.getElementById('yt-volume').addEventListener('input', e => {
    document.getElementById('yt-vol-label').textContent = e.target.value + '%';
    sessionStorage.setItem('ytVolume', e.target.value);
  });
}
