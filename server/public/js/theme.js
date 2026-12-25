window.MelodifyTheme = {
  applyColor(r, g, b) {
    // Boost brightness slightly so dark covers still glow nicely on AMOLED
    const max = Math.max(r, g, b, 1);
    const boost = max < 140 ? 170 / max : 1;
    const nr = Math.min(255, Math.round(r * boost));
    const ng = Math.min(255, Math.round(g * boost));
    const nb = Math.min(255, Math.round(b * boost));

    const root = document.documentElement;
    root.style.setProperty('--accent', `rgb(${nr}, ${ng}, ${nb})`);
    root.style.setProperty('--accent-rgb', `${nr}, ${ng}, ${nb}`);
  },

  reset() {
    this.applyColor(169, 0, 255);
  },

  fromArtwork(artworkUrl) {
    if (!artworkUrl) return this.reset();
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = `/api/music/image-proxy?url=${encodeURIComponent(artworkUrl)}`;

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 24;
        canvas.height = 24;
        ctx.drawImage(img, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);

        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const sat = Math.max(pr, pg, pb) - Math.min(pr, pg, pb);
          if (sat > 25) {
            r += pr; g += pg; b += pb; count++;
          }
        }
        if (count > 0) this.applyColor(r / count, g / count, b / count);
        else this.reset();
      } catch {
        this.reset();
      }
    };
    img.onerror = () => this.reset();
  },
};
