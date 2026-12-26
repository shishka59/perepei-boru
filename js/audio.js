// Звуковой движок «Перепей Борю»: оригинальный трек DEMON'S SHOT, советский хрусталь, закуска и реплики Б. Н. Ельцина
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmBaseVol = 0.28;
    this.bgmDuckedVol = 0.10;
    this.bgmStarted = false;
    this.userActivated = false;

    const resolve = window.resolveAsset || ((p) => p);
    this.bgm = new Audio(resolve('assets/audio/bgm.mp3'));
    this.bgm.loop = true;
    this.bgm.preload = 'auto';
    this.bgm.volume = this.bgmBaseVol;
    this.bgm.addEventListener('canplay', () => {
      if (this.userActivated && !this.muted && this.bgm.paused) {
        this.bgm.play().catch(() => {});
      }
    });

    this.voices = {
      reshenie: new Audio(resolve('assets/audio/prinimayu_reshenie.mp3')),
      alternativy: new Audio(resolve('assets/audio/alternativy_net.mp3')),
      zavtra: new Audio(resolve('assets/audio/zavtra_budet.mp3')),
      dosvidaniya: new Audio(resolve('assets/audio/do_svidaniya.mp3')),
    };

    Object.values(this.voices).forEach((a) => {
      a.preload = 'auto';
      a.volume = 0.96;
      a.addEventListener('ended', () => this.restoreBgmVolume());
      a.addEventListener('pause', () => this.restoreBgmVolume());
    });

    // Автостарт фоновой музыки при любом первом клике/нажатии в окне
    const unlockAudio = () => {
      this.startBgm();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
  }

  init() {
    this.userActivated = true;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.startBgm();
  }

  startBgm() {
    if (this.muted) return;
    if (this.bgm.paused) {
      this.bgm.play().then(() => {
        this.bgmStarted = true;
      }).catch(() => {});
    }
  }

  restoreBgmVolume() {
    const anySpeaking = Object.values(this.voices).some((v) => !v.paused && !v.ended);
    if (!anySpeaking) {
      this.bgm.volume = this.bgmBaseVol;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.bgm.muted = this.muted;
    Object.values(this.voices).forEach((a) => {
      a.muted = this.muted;
    });
    if (!this.muted) {
      this.startBgm();
    }
    return this.muted;
  }

  playVoice(key) {
    if (this.muted) return;
    const clip = this.voices[key];
    if (!clip) return;

    Object.values(this.voices).forEach((a) => {
      if (a !== clip && !a.paused) {
        a.pause();
        a.currentTime = 0;
      }
    });

    // Приглушаем фоновую музыку, чтобы голос Бориса Николаевича звучал максимально чётко
    this.bgm.volume = this.bgmDuckedVol;
    clip.currentTime = 0;
    clip.play().catch(() => {
      this.restoreBgmVolume();
    });
  }

  // Звон советского хрусталя Гусь-Хрустальный
  playCrystalClink(pitchMult = 1.0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const partials = [
      { freq: 2460 * pitchMult, amp: 0.15, decay: 0.62 },
      { freq: 3715 * pitchMult, amp: 0.10, decay: 0.45 },
      { freq: 5180 * pitchMult, amp: 0.055, decay: 0.30 },
      { freq: 6890 * pitchMult, amp: 0.025, decay: 0.16 },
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
      const boom = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      boom.type = 'sawtooth';
      boom.frequency.setValueAtTime(135, now + 0.16);
      boom.frequency.exponentialRampToValueAtTime(46, now + 0.58);
      bGain.gain.setValueAtTime(0.21, now + 0.16);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      boom.connect(bGain);
      bGain.connect(this.ctx.destination);
      boom.start(now + 0.16);
      boom.stop(now + 0.62);
    } else {
      [587.33, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const t = now + 0.14 + idx * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.085, t);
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
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.22);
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
}

window.soundEngine = new SoundEngine();
