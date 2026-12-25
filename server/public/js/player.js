window.MelodifyPlayer = {
  audio: document.getElementById('audioEngine'),
  queue: [],
  currentIndex: -1,
  currentTrack: null,
  shuffle: false,
  repeat: 'off',
  lyrics: [],
  plainLyrics: '',
  onUpdate: null,

  init(cb) {
    this.onUpdate = cb;
    this.audio.addEventListener('timeupdate', () => this.onUpdate?.('time'));
    this.audio.addEventListener('play', () => this.onUpdate?.('state'));
    this.audio.addEventListener('pause', () => this.onUpdate?.('state'));
    this.audio.addEventListener('ended', () => {
      if (this.repeat === 'one') {
        this.audio.currentTime = 0;
        this.audio.play();
      } else {
        this.next();
      }
    });
  },

  async playTrack(track) {
    if (!track) return;
    const idx = this.queue.findIndex((t) => t.id === track.id);
    if (idx === -1) {
      this.queue.splice(this.currentIndex + 1, 0, track);
      this.currentIndex += 1;
    } else {
      this.currentIndex = idx;
    }
    await this._loadAndPlay(track);
  },

  async playQueueIndex(idx) {
    if (idx < 0 || idx >= this.queue.length) return;
    this.currentIndex = idx;
    await this._loadAndPlay(this.queue[idx]);
  },

  async _loadAndPlay(track) {
    this.currentTrack = track;
    this.lyrics = [];
    this.plainLyrics = '';
    this.onUpdate?.('track');

    // Dynamic Aurora Theme from Thumbnail
    window.MelodifyTheme.fromArtwork(track.artwork);

    try {
      let src = track.streamUrl;
      if (!src && track.provider === 'youtube') {
        src = await window.MelodifyAPI.getYouTubeStream(track.videoId);
        track.streamUrl = src;
      }
      if (!src) throw new Error('Audio stream unavailable');

      this.audio.src = src;
      await this.audio.play();
      window.MelodifyStorage.addRecent(track);
      this._updateMediaSession(track);
      this.onUpdate?.('state');

      const lyr = await window.MelodifyAPI.getLyrics(
        track.title,
        track.artist,
        track.album,
        track.duration
      );
      this.lyrics = lyr.synced || [];
      this.plainLyrics = lyr.plain || '';
      this.onUpdate?.('lyrics');
    } catch (err) {
      this.onUpdate?.('error', err.message);
    }
  },

  _updateMediaSession(track) {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'Melodify',
      artwork: [{ src: track.artwork, sizes: '512x512', type: 'image/jpeg' }],
    });
    navigator.mediaSession.setActionHandler('play', () => this.audio.play());
    navigator.mediaSession.setActionHandler('pause', () => this.audio.pause());
    navigator.mediaSession.setActionHandler('previoustrack', () => this.prev());
    navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
  },

  togglePlay() {
    if (!this.currentTrack) return;
    if (this.audio.paused) this.audio.play();
    else this.audio.pause();
  },

  async next() {
    if (!this.queue.length) return;
    if (this.shuffle && this.queue.length > 1) {
      return this.playQueueIndex(Math.floor(Math.random() * this.queue.length));
    }
    if (this.currentIndex + 1 < this.queue.length) {
      return this.playQueueIndex(this.currentIndex + 1);
    }
    if (this.repeat === 'all') return this.playQueueIndex(0);

    // Optional Auto-Queue Similar Songs
    const settings = window.MelodifyStorage.getSettings();
    if (settings.autoQueue && this.currentTrack) {
      try {
        const data = await window.MelodifyAPI.search(this.currentTrack.artist);
        const nextSong = data.results.find((t) => !this.queue.some((q) => q.id === t.id));
        if (nextSong) return this.playTrack(nextSong);
      } catch {}
    }
  },

  prev() {
    if (this.audio.currentTime > 3) {
      this.audio.currentTime = 0;
      return;
    }
    if (this.currentIndex > 0) this.playQueueIndex(this.currentIndex - 1);
  },

  addToQueue(track) {
    this.queue.push(track);
    this.onUpdate?.('queue');
  },
  playNext(track) {
    this.queue.splice(this.currentIndex + 1, 0, track);
    this.onUpdate?.('queue');
  },
  removeFromQueue(idx) {
    this.queue.splice(idx, 1);
    if (idx < this.currentIndex) this.currentIndex -= 1;
    this.onUpdate?.('queue');
  },
  clearQueue() {
    this.queue = this.currentTrack ? [this.currentTrack] : [];
    this.currentIndex = this.currentTrack ? 0 : -1;
    this.onUpdate?.('queue');
  },
};
