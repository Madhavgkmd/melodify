const axios = require('axios');

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.private.coffee',
];

async function fetchPiped(path) {
  for (const base of PIPED_INSTANCES) {
    try {
      const res = await axios.get(`${base}${path}`, { timeout: 6500 });
      if (res.data) return res.data;
    } catch {
      continue;
    }
  }
  return null;
}

function extractVideoId(url = '') {
  const match = url.match(/v=([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : '';
}

async function searchYouTube(query, limit = 10) {
  const data = await fetchPiped(
    `/search?q=${encodeURIComponent(query)}&filter=music_songs`
  );
  const items = data?.items || [];
  const tracks = [];

  for (const item of items) {
    const videoId = extractVideoId(item.url);
    if (!videoId) continue;

    tracks.push({
      id: `yt_${videoId}`,
      videoId,
      title: item.title || 'Unknown Title',
      artist: (item.uploaderName || 'YouTube').replace(/\s*-\s*Topic$/i, ''),
      album: 'YouTube Music',
      duration: Number(item.duration) || 0,
      artwork: item.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      streamUrl: '',
      quality: 'YT HQ',
      provider: 'youtube',
    });
    if (tracks.length >= limit) break;
  }
  return tracks;
}

async function getYouTubeAudioUrl(videoId) {
  const data = await fetchPiped(`/streams/${encodeURIComponent(videoId)}`);
  const streams = data?.audioStreams || [];
  if (!streams.length) throw new Error('YouTube audio unavailable');

  const m4a = streams
    .filter((s) => (s.mimeType || '').includes('mp4') && s.url)
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

  const best = m4a[0] || streams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
  if (!best?.url) throw new Error('No playable stream found');
  return best.url;
}

module.exports = { searchYouTube, getYouTubeAudioUrl };
