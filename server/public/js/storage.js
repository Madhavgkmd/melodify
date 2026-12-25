const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

window.MelodifyStorage = {
  getLikes: () => read('m_likes', []),
  isLiked(id) { return this.getLikes().some((t) => t.id === id); },
  toggleLike(track) {
    const list = this.getLikes();
    const idx = list.findIndex((t) => t.id === track.id);
    if (idx > -1) { list.splice(idx, 1); write('m_likes', list); return false; }
    list.unshift(track); write('m_likes', list); return true;
  },

  getRecents: () => read('m_recents', []),
  addRecent(track) {
    const list = this.getRecents().filter((t) => t.id !== track.id);
    list.unshift(track);
    write('m_recents', list.slice(0, 30));
  },
  clearRecents: () => write('m_recents', []),

  getSearchHistory: () => read('m_history', []),
  addSearchHistory(q) {
    const clean = q.trim();
    if (!clean) return;
    const list = this.getSearchHistory().filter((x) => x.toLowerCase() !== clean.toLowerCase());
    list.unshift(clean);
    write('m_history', list.slice(0, 10));
  },
  removeSearchHistory(q) {
    write('m_history', this.getSearchHistory().filter((x) => x !== q));
  },

  getPlaylists: () => read('m_playlists', []),
  createPlaylist(name) {
    const list = this.getPlaylists();
    list.unshift({ id: `pl_${Date.now()}`, name: name.trim(), tracks: [] });
    write('m_playlists', list);
  },
  addTrackToPlaylist(plId, track) {
    const list = this.getPlaylists();
    const pl = list.find((p) => p.id === plId);
    if (pl && !pl.tracks.some((t) => t.id === track.id)) {
      pl.tracks.push(track);
      write('m_playlists', list);
    }
  },

  getSettings: () => read('m_settings', { aurora: true, qualityBadge: true, autoQueue: false }),
  saveSettings(patch) { write('m_settings', { ...this.getSettings(), ...patch }); },

  exportAll() {
    return JSON.stringify({
      likes: this.getLikes(),
      recents: this.getRecents(),
      playlists: this.getPlaylists(),
      settings: this.getSettings(),
    }, null, 2);
  },
  importAll(jsonStr) {
    const d = JSON.parse(jsonStr);
    if (d.likes) write('m_likes', d.likes);
    if (d.recents) write('m_recents', d.recents);
    if (d.playlists) write('m_playlists', d.playlists);
    if (d.settings) write('m_settings', d.settings);
  },
};
