const API = window.MelodifyAPI;
const Store = window.MelodifyStorage;
const Player = window.MelodifyPlayer;

const CATEGORIES = ['All', 'Malayalam', 'Hindi', 'Tamil', 'Phonk', 'English', 'Hip-Hop', 'Anime', 'Lo-fi'];
const ARTISTS = [
  { name: 'Arijit Singh', code: 'AS' },
  { name: 'Anirudh', code: 'A' },
  { name: 'Sushin Shyam', code: 'SS' },
  { name: 'Shreya Ghoshal', code: 'SG' },
  { name: 'The Weeknd', code: 'TW' },
  { name: 'Sid Sriram', code: 'SS' },
];

let activeCategory = 'All';
let activeLibTab = 'playlists';
let searchTimer = null;
let lastActiveLyric = -1;

const $ = (id) => document.getElementById(id);
const fmtTime = (s) => (!Number.isFinite(s) || s < 0 ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2200);
}

function switchTab(tab) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  $(`view-${tab}`)?.classList.add('active');
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'library') renderLibrary();
  if (tab === 'search') renderSearchHistory();
}

function makeCard(track) {
  const card = document.createElement('div');
  card.className = 'music-card';
  card.innerHTML = `
    <div class="card-art-wrap">
      <img src="${track.artwork}" loading="lazy" alt="" />
      <button class="card-dots" title="Options">⋮</button>
    </div>
    <p class="track-title">${track.title}</p>
    <p class="track-artist">${track.artist}</p>
  `;
  card.onclick = (e) => {
    if (e.target.closest('.card-dots')) {
      e.stopPropagation();
      return openSheet(track);
    }
    Player.playTrack(track);
  };
  return card;
}

function makeRow(track) {
  const row = document.createElement('div');
  row.className = `track-row ${Player.currentTrack?.id === track.id ? 'playing' : ''}`;
  row.innerHTML = `
    <img class="row-art" src="${track.artwork}" loading="lazy" alt="" />
    <div class="min-w-0">
      <p class="track-title">${track.title}</p>
      <p class="track-artist">${track.artist}</p>
    </div>
    <span class="row-duration">${fmtTime(track.duration)}</span>
    <button class="icon-btn row-more">⋮</button>
  `;
  row.onclick = (e) => {
    if (e.target.closest('.row-more')) {
      e.stopPropagation();
      return openSheet(track);
    }
    Player.playTrack(track);
  };
  return row;
}

function openSheet(track) {
  $('sheetArt').src = track.artwork;
  $('sheetTitle').textContent = track.title;
  $('sheetArtist').textContent = track.artist;
  const actions = $('sheetActions');
  actions.innerHTML = '';

  const items = [
    { label: Store.isLiked(track.id) ? '♥ Remove from Liked' : '♡ Save to Liked', fn: () => { Store.toggleLike(track); updateUI(); toast('Updated Liked Songs'); } },
    { label: '⏭ Play Next', fn: () => { Player.playNext(track); toast('Playing next'); } },
    { label: '➕ Add to Queue', fn: () => { Player.addToQueue(track); toast('Added to Queue'); } },
    ...Store.getPlaylists().map((pl) => ({
      label: `🎵 Add to "${pl.name}"`,
      fn: () => { Store.addTrackToPlaylist(pl.id, track); toast(`Added to ${pl.name}`); },
    })),
  ];

  items.forEach(({ label, fn }) => {
    const b = document.createElement('button');
    b.className = 'sheet-action-btn';
    b.textContent = label;
    b.onclick = () => { fn(); $('actionSheetBackdrop').classList.add('hidden'); };
    actions.appendChild(b);
  });
  $('actionSheetBackdrop').classList.remove('hidden');
}

function renderCategories() {
  const wrap = $('categoryChips');
  wrap.innerHTML = '';
  CATEGORIES.forEach((cat) => {
    const btn = document.createElement('button');
    btn.className = `chip ${cat === activeCategory ? 'active' : ''}`;
    btn.textContent = cat;
    btn.onclick = () => {
      activeCategory = cat;
      renderCategories();
      loadHome(cat.toLowerCase());
    };
    wrap.appendChild(btn);
  });
}

function renderArtists() {
  const row = $('artistsRow');
  row.innerHTML = '';
  ARTISTS.forEach((a) => {
    const div = document.createElement('div');
    div.className = 'artist-item';
    div.innerHTML = `<div class="artist-circle">${a.code}</div><p class="artist-name">${a.name}</p>`;
    div.onclick = () => {
      switchTab('search');
      $('searchInput').value = a.name;
      $('clearSearchBtn').classList.remove('hidden');
      runSearch(a.name, true);
    };
    row.appendChild(div);
  });
}

async function loadHome(category = 'all') {
  const h = new Date().getHours();
  $('greetingText').textContent = h < 12 ? 'Good Morning' : h < 18 ? 'Good Afternoon' : 'Good Evening';
  $('trendingRow').innerHTML = '<p class="muted-text">Loading...</p>';
  $('madeForYouRow').innerHTML = '';

  try {
    const data = await API.getHome(category);
    $('trendingRow').innerHTML = '';
    $('madeForYouRow').innerHTML = '';
    data.trending.forEach((t) => $('trendingRow').appendChild(makeCard(t)));
    data.madeForYou.forEach((t) => $('madeForYouRow').appendChild(makeCard(t)));
  } catch {
    $('trendingRow').innerHTML = '<p class="muted-text">Failed to load feed.</p>';
  }
}

function renderSearchHistory() {
  const wrap = $('searchHistorySection');
  const hist = Store.getSearchHistory();
  if (!hist.length) { wrap.innerHTML = ''; return; }
  wrap.innerHTML = '<p class="muted-text">Recent Searches</p><div class="history-chips"></div>';
  const box = wrap.querySelector('.history-chips');
  hist.forEach((q) => {
    const c = document.createElement('div');
    c.className = 'history-chip';
    c.innerHTML = `<span>${q}</span><button>✕</button>`;
    c.querySelector('span').onclick = () => {
      $('searchInput').value = q;
      $('clearSearchBtn').classList.remove('hidden');
      runSearch(q, false);
    };
    c.querySelector('button').onclick = (e) => {
      e.stopPropagation();
      Store.removeSearchHistory(q);
      renderSearchHistory();
    };
    box.appendChild(c);
  });
}

async function runSearch(query, saveHistory = false) {
  const resEl = $('searchResults');
  const topEl = $('topResultBox');
  if (!query.trim()) {
    resEl.innerHTML = '';
    topEl.classList.add('hidden');
    return;
  }
  resEl.innerHTML = '<p class="muted-text">Searching JioSaavn & YouTube...</p>';
  topEl.classList.add('hidden');

  try {
    const { results } = await API.search(query);
    if (saveHistory) { Store.addSearchHistory(query); renderSearchHistory(); }
    resEl.innerHTML = '';
    if (!results.length) { resEl.innerHTML = '<p class="muted-text">No songs found.</p>'; return; }

    const top = results[0];
    topEl.classList.remove('hidden');
    topEl.innerHTML = `
      <div class="top-result-card">
        <img src="${top.artwork}" class="top-result-art" alt="" />
        <div class="min-w-0">
          <p class="top-result-badge">TOP RESULT • SONG</p>
          <p class="track-title">${top.title}</p>
          <p class="track-artist">${top.artist}</p>
        </div>
        <button class="top-result-play">▶</button>
      </div>
    `;
    topEl.querySelector('.top-result-card').onclick = () => {
      Store.addSearchHistory(query);
      renderSearchHistory();
      Player.playTrack(top);
    };

    results.slice(1).forEach((t) => {
      const row = makeRow(t);
      row.addEventListener('click', () => { Store.addSearchHistory(query); renderSearchHistory(); });
      resEl.appendChild(row);
    });
  } catch {
    resEl.innerHTML = '<p class="muted-text">Search error.</p>';
  }
}

function renderLibrary() {
  const el = $('libraryContent');
  el.innerHTML = '';
  if (activeLibTab === 'liked') {
    const likes = Store.getLikes();
    if (!likes.length) el.innerHTML = '<p class="muted-text">No liked songs yet.</p>';
    likes.forEach((t) => el.appendChild(makeRow(t)));
  } else if (activeLibTab === 'recents') {
    const rec = Store.getRecents();
    if (!rec.length) el.innerHTML = '<p class="muted-text">No recently played songs.</p>';
    rec.forEach((t) => el.appendChild(makeRow(t)));
  } else {
    const pls = Store.getPlaylists();
    if (!pls.length) { el.innerHTML = '<p class="muted-text">Tap + New Playlist to create one.</p>'; return; }
    pls.forEach((pl) => {
      const d = document.createElement('div');
      d.className = 'track-row';
      d.innerHTML = `<div class="row-art" style="display:grid;place-items:center;font-size:1.3rem;">🎵</div><div class="min-w-0"><p class="track-title">${pl.name}</p><p class="track-artist">${pl.tracks.length} songs</p></div>`;
      d.onclick = () => {
        el.innerHTML = `<h3 class="section-heading">${pl.name}</h3>`;
        if (!pl.tracks.length) el.innerHTML += '<p class="muted-text">Empty playlist.</p>';
        pl.tracks.forEach((t) => el.appendChild(makeRow(t)));
      };
      el.appendChild(d);
    });
  }
}

function renderLyrics() {
  const el = $('lyricsLines');
  lastActiveLyric = -1;
  if (Player.lyrics.length) {
    el.innerHTML = '';
    Player.lyrics.forEach((l, i) => {
      const p = document.createElement('p');
      p.textContent = l.text;
      p.onclick = () => { Player.audio.currentTime = l.timeMs / 1000; };
      el.appendChild(p);
    });
    return;
  }
  el.innerHTML = Player.plainLyrics
    ? `<pre style="white-space:pre-wrap;font-family:inherit;line-height:1.7;color:rgba(255,255,255,0.85);">${Player.plainLyrics}</pre>`
    : '<p class="muted-text">No lyrics available for this song.</p>';
}

function syncLyrics(ms) {
  let idx = -1;
  for (let i = 0; i < Player.lyrics.length; i++) if (ms >= Player.lyrics[i].timeMs) idx = i;
  if (idx === lastActiveLyric) return;
  lastActiveLyric = idx;
  const nodes = document.querySelectorAll('#lyricsLines p');
  nodes.forEach((p, i) => p.classList.toggle('active', i === idx));
  if (idx >= 0 && nodes[idx]) nodes[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderQueue() {
  const list = $('queueList');
  list.innerHTML = '';
  Player.queue.forEach((t, i) => {
    const row = makeRow(t);
    row.classList.toggle('playing', i === Player.currentIndex);
    row.onclick = () => Player.playQueueIndex(i);
    list.appendChild(row);
  });
}

function updateUI(type, msg) {
  if (type === 'error') return toast(msg || 'Playback error');
  const t = Player.currentTrack;
  if (!t) return;

  $('miniPlayer').classList.remove('hidden');
  $('miniArtwork').src = $('fullArtwork').src = t.artwork;
  $('miniTitle').textContent = $('fullTitle').textContent = t.title;
  $('miniArtist').textContent = $('fullArtist').textContent = t.artist;
  $('fullQualityBadge').textContent = t.quality || '320K HQ';

  const paused = Player.audio.paused;
  $('miniPlayBtn').textContent = $('fullPlayBtn').textContent = paused ? '▶' : '⏸';
  const liked = Store.isLiked(t.id);
  $('miniLikeBtn').textContent = $('fullLikeBtn').textContent = liked ? '♥' : '♡';

  const cur = Player.audio.currentTime || 0;
  const dur = Player.audio.duration || t.duration || 0;
  const pct = dur > 0 ? (cur / dur) * 100 : 0;
  $('miniProgressFill').style.width = `${pct}%`;
  $('seekBar').value = pct;
  $('currentTimeLabel').textContent = fmtTime(cur);
  $('durationLabel').textContent = fmtTime(dur);

  if (type === 'lyrics') renderLyrics();
  if (type === 'time' && Player.lyrics.length) syncLyrics(cur * 1000);
  if (type === 'queue' || type === 'track') renderQueue();
}

function applySettings() {
  const s = Store.getSettings();
  $('toggleAurora').checked = s.aurora;
  $('toggleQualityBadge').checked = s.qualityBadge;
  $('toggleAutoQueue').checked = s.autoQueue;
  $('auroraFrame').classList.toggle('off', !s.aurora);
  $('fullQualityBadge').classList.toggle('hidden', !s.qualityBadge);
}

document.addEventListener('DOMContentLoaded', () => {
  Player.init(updateUI);
  renderCategories();
  renderArtists();
  applySettings();
  loadHome('all');

  document.querySelectorAll('.nav-btn').forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)));
  $('brandLogo').onclick = () => switchTab('home');
  $('headerRefreshBtn').onclick = () => { loadHome(activeCategory.toLowerCase()); toast('Feed refreshed'); };

  const input = $('searchInput');
  input.oninput = (e) => {
    $('clearSearchBtn').classList.toggle('hidden', !e.target.value);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(e.target.value, false), 450);
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && input.value.trim()) { clearTimeout(searchTimer); runSearch(input.value, true); }
  };
  $('clearSearchBtn').onclick = () => { input.value = ''; $('clearSearchBtn').classList.add('hidden'); $('searchResults').innerHTML = ''; $('topResultBox').classList.add('hidden'); };

  document.querySelectorAll('.pill-tab').forEach((b) => {
    b.onclick = () => {
      activeLibTab = b.dataset.libTab;
      document.querySelectorAll('.pill-tab').forEach((x) => x.classList.toggle('active', x === b));
      renderLibrary();
    };
  });
  $('newPlaylistBtn').onclick = () => {
    const name = prompt('Playlist name:');
    if (name?.trim()) { Store.createPlaylist(name); activeLibTab = 'playlists'; renderLibrary(); toast(`Created "${name}"`); }
  };

  $('miniPlayBtn').onclick = $('fullPlayBtn').onclick = () => Player.togglePlay();
  $('miniNextBtn').onclick = $('nextBtn').onclick = () => Player.next();
  $('prevBtn').onclick = () => Player.prev();
  $('miniLikeBtn').onclick = $('fullLikeBtn').onclick = () => {
    if (!Player.currentTrack) return;
    toast(Store.toggleLike(Player.currentTrack) ? 'Saved to Liked' : 'Removed from Liked');
    updateUI();
  };
  $('shuffleBtn').onclick = (e) => { Player.shuffle = !Player.shuffle; e.currentTarget.classList.toggle('active', Player.shuffle); toast(Player.shuffle ? 'Shuffle On' : 'Shuffle Off'); };
  $('repeatBtn').onclick = (e) => {
    const m = ['off', 'all', 'one'];
    Player.repeat = m[(m.indexOf(Player.repeat) + 1) % m.length];
    e.currentTarget.classList.toggle('active', Player.repeat !== 'off');
    toast(`Repeat: ${Player.repeat}`);
  };
  $('seekBar').oninput = (e) => { Player.audio.currentTime = (parseFloat(e.target.value) / 100) * (Player.audio.duration || 0); };
  $('volumeBar').oninput = (e) => { Player.audio.volume = parseFloat(e.target.value); };

  $('openFullPlayerBtn').onclick = () => $('fullPlayerModal').classList.remove('hidden');
  $('closeFullPlayerBtn').onclick = () => $('fullPlayerModal').classList.add('hidden');
  $('toggleQueueBtn').onclick = () => { $('queuePanel').classList.toggle('hidden'); $('playerMainPanel').classList.toggle('hidden'); };
  $('clearQueueBtn').onclick = () => { Player.clearQueue(); toast('Queue cleared'); };
  $('toggleLyricsBtn').onclick = () => { $('lyricsPanel').classList.toggle('hidden'); renderLyrics(); };
  $('actionSheetBackdrop').onclick = (e) => { if (e.target.id === 'actionSheetBackdrop') e.currentTarget.classList.add('hidden'); };

  // Settings Toggles & Backup/Restore
  $('toggleAurora').onchange = (e) => { Store.saveSettings({ aurora: e.target.checked }); applySettings(); };
  $('toggleQualityBadge').onchange = (e) => { Store.saveSettings({ qualityBadge: e.target.checked }); applySettings(); };
  $('toggleAutoQueue').onchange = (e) => { Store.saveSettings({ autoQueue: e.target.checked }); };
  $('clearStatsBtn').onclick = () => { Store.clearRecents(); toast('Listening history cleared'); };
  $('backupDataBtn').onclick = () => {
    const blob = new Blob([Store.exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'melodify-backup.json';
    a.click();
  };
  $('restoreDataBtn').onclick = () => $('restoreFileInput').click();
  $('restoreFileInput').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { Store.importAll(await file.text()); applySettings(); toast('Backup restored!'); } catch { toast('Invalid backup file'); }
  };

  // PC Keyboard Shortcut: Space for Play/Pause
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      Player.togglePlay();
    }
  });
});
