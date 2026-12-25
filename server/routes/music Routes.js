const express = require('express');
const axios = require('axios');
const router = express.Router();
const { searchJioSaavn } = require('../services/jiosaavnService');
const { searchYouTube, getYouTubeAudioUrl } = require('../services/youtubeService');

const homeCache = new Map();
const CACHE_TTL = 10 * 60 * 1000;

const CATEGORY_QUERIES = {
  all: { trending: 'trending indian hit songs 2026', madeForYou: 'malayalam hindi tamil melody hits' },
  malayalam: { trending: 'latest malayalam hit songs', madeForYou: 'malayalam evergreen melody songs' },
  hindi: { trending: 'trending hindi bollywood songs', madeForYou: 'arijit singh shreya ghoshal hits' },
  tamil: { trending: 'latest tamil hit songs anirudh', madeForYou: 'tamil melody hits ar rahman' },
  phonk: { trending: 'brazilian phonk drift phonk', madeForYou: 'sigma gym phonk remix' },
  english: { trending: 'english pop hits 2026', madeForYou: 'the weeknd billie eilish hits' },
  'hip-hop': { trending: 'indian hip hop rap hits', madeForYou: 'hanumankind vedan rap songs' },
  anime: { trending: 'anime opening ost hits', madeForYou: 'naruto demon slayer jujutsu kaisen ost' },
  lofi: { trending: 'indian lofi chill beats', madeForYou: 'lofi study night drive beats' },
};

async function fetchMixed(query, limit = 10) {
  const saavn = await searchJioSaavn(query, limit);
  if (saavn.length >= 4) return saavn;
  const yt = await searchYouTube(query, limit);
  return [...saavn, ...yt].slice(0, limit);
}

router.get('/home', async (req, res) => {
  const cat = (req.query.category || 'all').toLowerCase();
  const cfg = CATEGORY_QUERIES[cat] || CATEGORY_QUERIES.all;
  const cached = homeCache.get(cat);
  if (cached && Date.now() - cached.time < CACHE_TTL) return res.json(cached.data);

  try {
    const [trending, madeForYou] = await Promise.all([
      fetchMixed(cfg.trending, 10),
      fetchMixed(cfg.madeForYou, 10),
    ]);
    const payload = { category: cat, trending, madeForYou };
    if (trending.length || madeForYou.length) homeCache.set(cat, { data: payload, time: Date.now() });
    res.json(payload);
  } catch {
    res.status(500).json({ error: 'Home feed load failed' });
  }
});

// Unified Search: JioSaavn + YouTube
router.get('/search', async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Query required' });

  try {
    const [saavn, yt] = await Promise.all([searchJioSaavn(q, 10), searchYouTube(q, 10)]);
    const seen = new Set();
    const results = [];

    for (const track of [...saavn, ...yt]) {
      const key = `${track.title.toLowerCase().trim()}_${track.artist.toLowerCase().slice(0, 8)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(track);
    }
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Resolve YouTube Audio URL
router.get('/stream/:videoId', async (req, res) => {
  try {
    const streamUrl = await getYouTubeAudioUrl(req.params.videoId);
    res.json({ streamUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Image Proxy for Dynamic Theme Color
router.get('/image-proxy', async (req, res) => {
  const imgUrl = req.query.url;
  if (!imgUrl || !/^https?:\/\//i.test(imgUrl)) return res.status(400).end();
  try {
    const upstream = await axios.get(imgUrl, { responseType: 'arraybuffer', timeout: 8000 });
    res.setHeader('Content-Type', upstream.headers['content-type'] || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(upstream.data);
  } catch {
    res.status(404).end();
  }
});

module.exports = router;
