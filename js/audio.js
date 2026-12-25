// Звуковой движок «Перепей Борю»: советский хрусталь, наливание, закуска и реальные реплики Б. Н. Ельцина
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicOn = false;
    this.musicTimer = null;
    this.musicStep = 0;

    this.voices = {
      reshenie: new Audio('assets/audio/prinimayu_reshenie.mp3'),
      alternativy: new Audio('assets/audio/alternativy_net.mp3'),
      zavtra: new Audio('assets/audio/zavtra_budet.mp3'),
      dosvidaniya: new Audio('assets/audio/do_svidaniya.mp3'),
    };
    Object.values(this.voices).forEach((a) => {
      a.preload = 'auto';
      a.volume = 0.92;
    });
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    Object.values(this.voices).forEach((a) => {
      a.muted = this.muted;
    });
    if (this.muted && this.musicOn) {
      this.stopMusicLoop();
    } else if (!this.muted && this.musicOn) {
      this.startMusicLoop();
    }
    return this.muted;
  }

  toggleMusic() {
    this.init();
    this.musicOn = !this.musicOn;
    if (this.musicOn && !this.muted) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
    return this.musicOn;
  }

  playVoice(key) {
    if (this.muted) return;
    const clip = this.voices[key];
    if (!clip) return;
    // Останавливаем предыдущую реплику, чтобы голоса не накладывались
    Object.values(this.voices).forEach((a) => {
      if (!a.paused) {
        a.pause();
        a.currentTime = 0;
      }
    });
    clip.currentTime = 0;
    clip.play().catch(() => {});
  }

  // Звон советского хрусталя Гусь-Хрустальный
  playCrystalClink(pitchMult = 1.0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const partials = [
      { freq: 2460 * pitchMult, amp: 0.16, decay: 0.65 },
      { freq: 3715 * pitchMult, amp: 0.11, decay: 0.48 },
      { freq: 5180 * pitchMult, amp: 0.06, decay: 0.32 },
      { freq: 6890 * pitchMult, amp: 0.03, decay: 0.18 },
    ];

    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.amp, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    });
  }

  // Бульканье при разливе по трём рюмкам
  playPour() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const t = now + i * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const baseF = 340 + i * 55;
      osc.frequency.setValueAtTime(baseF, t);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.65, t + 0.06);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.075);
    }
  }

  // Глоток + реакция (водка = обжигающий выдох, минералка = свежие пузырьки)
  playDrinkReveal(isVodka) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Глоток
    const gulp = this.ctx.createOscillator();
    const gGain = this.ctx.createGain();
    gulp.type = 'sine';
    gulp.frequency.setValueAtTime(240, now);
    gulp.frequency.exponentialRampToValueAtTime(115, now + 0.14);
    gGain.gain.setValueAtTime(0.18, now);
    gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    gulp.connect(gGain);
    gGain.connect(this.ctx.destination);
    gulp.start(now);
    gulp.stop(now + 0.16);

    if (isVodka) {
      // Обжигающий удар 40° + низкий бас
      const boom = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      boom.type = 'sawtooth';
      boom.frequency.setValueAtTime(135, now + 0.16);
      boom.frequency.exponentialRampToValueAtTime(46, now + 0.58);
      bGain.gain.setValueAtTime(0.22, now + 0.16);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      boom.connect(bGain);
      bGain.connect(this.ctx.destination);
      boom.start(now + 0.16);
      boom.stop(now + 0.62);
    } else {
      // Освежающий аккорд минералки
      [587.33, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const t = now + 0.14 + idx * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
  }

  // Чирк кремниевой зажигалки
  playLighter(ignited) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.22;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * (ignited ? 0.09 : 0.03)));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = ignited ? 'bandpass' : 'highpass';
    filter.frequency.value = ignited ? 950 : 2800;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.24;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  // Хруст малосольного огурчика
  playPickleCrunch() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    [0, 0.14].forEach((offset) => {
      const now = this.ctx.currentTime + offset;
      const len = Math.floor(this.ctx.sampleRate * 0.09);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1850;
      filt.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.value = 0.3;
      src.connect(filt);
      filt.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
    });
  }

  // Звон кремлёвского колокольчика
  playBell() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    [0, 0.16, 0.32].forEach((offset) => {
      const now = this.ctx.currentTime + offset;
      [1568, 3136, 4435].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.15 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.47);
      });
    });
  }

  // Удар деревянного судейского молотка
  playGavel() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.13);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // Лёгкий застольный синт-баян 90-х в фоне (по кнопке Музыка)
  startMusicLoop() {
    this.stopMusicLoop();
    if (!this.ctx) return;
    const bassNotes = [110, 110, 146.83, 130.81, 164.81, 146.83, 130.81, 98.0];
    const leadNotes = [440, 523.25, 587.33, 523.25, 659.25, 587.33, 523.25, 493.88];

    this.musicTimer = setInterval(() => {
      if (this.muted || !this.musicOn || !this.ctx) return;
      const now = this.ctx.currentTime;
      const idx = this.musicStep % bassNotes.length;
      this.musicStep++;

      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bassNotes[idx], now);
      bGain.gain.setValueAtTime(0.055, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      bOsc.connect(bGain);
      bGain.connect(this.ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.23);

      const lOsc = this.ctx.createOscillator();
      const lGain = this.ctx.createGain();
      lOsc.type = 'sawtooth';
      lOsc.frequency.setValueAtTime(leadNotes[idx], now + 0.12);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 1200;
      lGain.gain.setValueAtTime(0.025, now + 0.12);
      lGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      lOsc.connect(filt);
      filt.connect(lGain);
      lGain.connect(this.ctx.destination);
      lOsc.start(now + 0.12);
      lOsc.stop(now + 0.27);
    }, 260);
  }

  stopMusicLoop() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

window.soundEngine = new SoundEngine();
