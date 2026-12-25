function sanitizeTrackTitle(raw = '') {
  return raw
    .replace(/\([^)]*(official|video|audio|lyric|lyrics|hd|4k|full song|feat|ft\.|from)[^)]*\)/gi, '')
    .replace(/\[[^\]]*(official|video|audio|lyric|lyrics|hd|4k)[^\]]*\]/gi, '')
    .replace(/\|.*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parseLrc(lrc = '') {
  const lines = [];
  const rx = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;
  for (const row of lrc.split('\n')) {
    const m = row.match(rx);
    if (!m) continue;
    const text = m[4].trim();
    if (!text) continue;
    const ms = (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) * 1000 + parseInt(m[3].padEnd(3, '0'), 10);
    lines.push({ timeMs: ms, text });
  }
  return lines;
}

window.MelodifyAPI = {
  async getHome(category = 'all') {
    const res = await fetch(`/api/music/home?category=${encodeURIComponent(category)}`);
    if (!res.ok) throw new Error('Home failed');
    return res.json();
  },

  async search(query) {
    const res = await fetch(`/api/music/search?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error('Search failed');
    return res.json();
  },

  async getYouTubeStream(videoId) {
    const res = await fetch(`/api/music/stream/${encodeURIComponent(videoId)}`);
    if (!res.ok) throw new Error('YouTube stream failed');
    const data = await res.json();
    return data.streamUrl;
  },

  async getLyrics(title, artist = '', album = '', duration = 0) {
    const cleanTitle = sanitizeTrackTitle(title);
    const cleanArtist = (artist || '').replace(/\s*-\s*Topic$/i, '').trim();
    try {
      const p = new URLSearchParams({ track_name: cleanTitle });
      if (cleanArtist) p.set('artist_name', cleanArtist);
      if (duration > 0) p.set('duration', Math.round(duration));

      const exact = await fetch(`https://lrclib.net/api/get?${p}`);
      if (exact.ok) {
        const d = await exact.json();
        if (d.syncedLyrics || d.plainLyrics) {
          return { synced: d.syncedLyrics ? parseLrc(d.syncedLyrics) : [], plain: d.plainLyrics || '' };
        }
      }

      const sr = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${cleanArtist}`)}`);
      if (sr.ok) {
        const list = await sr.json();
        const best = list.find((x) => x.syncedLyrics) || list[0];
        if (best) return { synced: best.syncedLyrics ? parseLrc(best.syncedLyrics) : [], plain: best.plainLyrics || '' };
      }
    } catch {}
    return { synced: [], plain: '' };
  },
};
