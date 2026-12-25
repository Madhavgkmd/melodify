const axios = require('axios');
const CryptoJS = require('crypto-js');

const SAAVN_API = 'https://www.jiosaavn.com/api.php';
const DES_KEY = '38346591';

function decodeHtml(str = '') {
  return String(str)
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function decryptMediaUrl(encryptedUrl) {
  if (!encryptedUrl) return '';
  try {
    const key = CryptoJS.enc.Utf8.parse(DES_KEY);
    const decrypted = CryptoJS.DES.decrypt(
      { ciphertext: CryptoJS.enc.Base64.parse(encryptedUrl) },
      key,
      { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }
    );
    let url = decrypted.toString(CryptoJS.enc.Utf8).trim();
    if (!url) return '';
    return url.replace(/_96\.mp4/i, '_320.mp4').replace(/^http:\/\//i, 'https://');
  } catch {
    return '';
  }
}

function extractArtists(song) {
  const more = song.more_info || {};
  const fromMap =
    more.artistMap?.primary_artists?.map((a) => a.name).filter(Boolean).join(', ') ||
    more.artistMap?.artists?.map((a) => a.name).filter(Boolean).join(', ');

  const raw =
    fromMap ||
    song.primary_artists ||
    song.singers ||
    more.singers ||
    song.music ||
    more.music ||
    song.subtitle ||
    '';

  return decodeHtml(raw).trim() || 'Unknown Artist';
}

function formatJioSaavnSong(song) {
  const more = song.more_info || {};
  const encryptedUrl = more.encrypted_media_url || song.encrypted_media_url;
  const streamUrl = decryptMediaUrl(encryptedUrl);

  const artwork = (song.image || '')
    .replace('150x150', '500x500')
    .replace('50x50', '500x500')
    .replace(/^http:\/\//i, 'https://');

  return {
    id: `saavn_${song.id}`,
    title: decodeHtml(song.title || song.song || 'Unknown Title'),
    artist: extractArtists(song),
    album: decodeHtml(more.album || song.album || 'Single'),
    duration: Number(more.duration || song.duration) || 0,
    artwork,
    streamUrl,
    quality: '320K HQ',
    provider: 'jiosaavn',
  };
}

async function searchJioSaavn(query, limit = 15) {
  try {
    const res = await axios.get(SAAVN_API, {
      params: {
        __call: 'search.getResults',
        _format: 'json',
        _marker: '0',
        api_version: '4',
        ctx: 'web6dot0',
        cc: 'in',
        includeMetaTags: '1',
        p: 1,
        n: limit * 2,
        q: query,
      },
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: 'https://www.jiosaavn.com/',
      },
      timeout: 8000,
    });

    const results = res.data?.results || [];
    const seen = new Set();
    const unique = [];

    for (const song of results) {
      const track = formatJioSaavnSong(song);
      if (!track.streamUrl) continue;
      const key = track.title.toLowerCase().trim();
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(track);
      if (unique.length >= limit) break;
    }

    return unique;
  } catch (err) {
    console.warn('JioSaavn failed:', err.message);
    return [];
  }
}

module.exports = { searchJioSaavn };
