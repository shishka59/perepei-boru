// Основная игровая логика «ПЕРЕПЕЙ БОРЮ»
// Три советские хрустальные рюмки (1 с Водкой, 2 с Минералкой), предметы застолья, карты 90-х и 2 фазы Бориса Ельцина.

const CARD_DEFS = {
  tank: {
    id: 'tank',
    title: 'ТАНК • АВГУСТ 1991',
    sub: 'Удваивает градус Водки на столе (×2)!',
    img: 'assets/card_art_tank.jpg',
  },
  decree: {
    id: 'decree',
    title: 'БОРИС ЕЛЬЦИН • УКАЗ',
    sub: '«Принимаю решение!» — Боря пьёт вместо тебя',
    img: 'assets/card_art_yeltsin.jpg',
  },
  constitution: {
    id: 'constitution',
    title: 'КОНСТИТУЦИЯ • 1993',
    sub: 'Иммунитет от следующей Водки в раунде',
    img: 'assets/card_art_constitution.jpg',
  },
};

const BORYA_RANKS = [
  { threshold: 0, text: 'Трезв, работает с документами' },
  { threshold: 5, text: 'Слегка размялся, понимаешь' },
  { threshold: 10, text: 'Просит баян и микрофон' },
  { threshold: 15, text: 'Дирижирует берлинским оркестром' },
  { threshold: 19, text: 'На грани: «Я устал, я ухожу...»' },
];

const PLAYER_RANKS = [
  { threshold: 0, text: 'Трезвый как стёклышко' },
  { threshold: 4, text: 'Тепло пошло по жилам' },
  { threshold: 8, text: 'Люстра начала качаться' },
  { threshold: 11, text: 'Вертолёты над золотым камином!' },
];

class PerepeiBoruGame {
  constructor() {
    this.stage = new window.BoryaVideoStage('borya-canvas');
    this.sfx = window.soundEngine;

    this.state = null;
    this.timers = [];
    this.matchToken = 0;
    this.captionTimer = null;
    this.toastTimer = null;

    this.cacheDom();
    this.spawnDustMotes();
    this.bindEvents();
    this.resetMatchState();
    this.renderAll();
  }

  // Безопасный планировщик таймеров с автоочисткой при рестарте / смене стола
  schedule(fn, delayMs) {
    const token = this.matchToken;
    const id = setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      if (this.matchToken !== token) return;
      fn();
    }, delayMs);
    this.timers.push(id);
    return id;
  }

  clearGameTimers() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers = [];
    this.matchToken += 1;
  }

  cacheDom() {
    this.viewport = document.getElementById('drunk-viewport');
    this.boryaCurEl = document.getElementById('borya-cur');
    this.boryaMaxEl = document.getElementById('borya-max');
    this.boryaBarEl = document.getElementById('borya-bar');
    this.boryaRankEl = document.getElementById('borya-rank');

    this.playerCurEl = document.getElementById('player-cur');
    this.playerMaxEl = document.getElementById('player-max');
    this.playerBarEl = document.getElementById('player-bar');
    this.playerRankEl = document.getElementById('player-rank');
    this.shieldBadgeEl = document.getElementById('shield-badge');

    this.roundLabelEl = document.getElementById('round-label');
    this.vodkaDmgTagEl = document.getElementById('vodka-dmg-tag');
    this.turnBannerEl = document.getElementById('turn-banner');
    this.turnBannerTextEl = document.getElementById('turn-banner-text');

    this.memeCaptionEl = document.getElementById('meme-caption');
    this.captionTopEl = document.getElementById('caption-top');
    this.captionBottomEl = document.getElementById('caption-bottom');

    this.glassSlots = [0, 1, 2].map((i) => ({
      slot: document.getElementById(`glass-slot-${i}`),
      qmark: document.getElementById(`qmark-${i}`),
      peek: document.getElementById(`peek-${i}`),
      bpick: document.getElementById(`bpick-${i}`),
      flame: document.getElementById(`flame-${i}`),
      bubbles: document.getElementById(`bubbles-${i}`),
      prob: document.getElementById(`prob-${i}`),
    }));

    this.fpOverlay = document.getElementById('fp-drink-overlay');
    this.fpGlassImg = document.getElementById('fp-glass-img');
    this.propFx = document.getElementById('active-prop-fx');
    this.propFxImg = document.getElementById('active-prop-img');

    this.itemBtns = {
      lighter: document.getElementById('item-lighter'),
      pickle: document.getElementById('item-pickle'),
      bell: document.getElementById('item-bell'),
      gavel: document.getElementById('item-gavel'),
    };
    this.itemCnts = {
      lighter: document.getElementById('cnt-lighter'),
      pickle: document.getElementById('cnt-pickle'),
      bell: document.getElementById('cnt-bell'),
      gavel: document.getElementById('cnt-gavel'),
    };

    this.cardsHandEl = document.getElementById('cards-hand');
    this.toastEl = document.getElementById('toast-popup');

    this.startModal = document.getElementById('start-modal');
    this.rulesModal = document.getElementById('rules-modal');
    this.endModal = document.getElementById('end-modal');
    this.endKicker = document.getElementById('end-kicker');
    this.endTitle = document.getElementById('end-title');
    this.endSubtitle = document.getElementById('end-subtitle');
    this.endStats = document.getElementById('end-stats');

    this.btnMute = document.getElementById('btn-mute');
    this.btnRules = document.getElementById('btn-rules');
  }

  spawnDustMotes() {
    const layer = document.getElementById('dust-layer');
    if (!layer) return;
    for (let i = 0; i < 20; i++) {
      const m = document.createElement('div');
      m.className = 'dust-mote';
      m.style.left = `${Math.random() * 100}%`;
      m.style.top = `${25 + Math.random() * 70}%`;
      m.style.animationDuration = `${6 + Math.random() * 7}s`;
      m.style.animationDelay = `${-Math.random() * 8}s`;
      layer.appendChild(m);
    }
  }

  bindEvents() {
    document.getElementById('btn-start-game').addEventListener('click', () => {
      this.sfx.init();
      this.sfx.playCrystalClink(1.05);
      this.startModal.classList.add('hidden');
      this.startMatch();
    });

    document.getElementById('btn-restart-game').addEventListener('click', () => {
      this.sfx.init();
      this.sfx.playCrystalClink(1.1);
      this.endModal.classList.add('hidden');
      this.startMatch();
    });

    this.btnRules.addEventListener('click', () => {
      this.rulesModal.classList.remove('hidden');
    });

    document.getElementById('btn-close-rules').addEventListener('click', () => {
      this.rulesModal.classList.add('hidden');
    });

    this.btnMute.addEventListener('click', () => {
      const muted = this.sfx.toggleMute();
      this.btnMute.textContent = muted ? '🔇' : '🔊';
      this.btnMute.classList.toggle('active', muted);
    });

    this.glassSlots.forEach((g, idx) => {
      g.slot.addEventListener('mouseenter', () => {
        if (this.canPlayerAct() && !this.state.glasses[idx].consumed) {
          this.sfx.playCrystalClink(1.22 + idx * 0.08);
        }
      });
      g.slot.addEventListener('click', () => this.onGlassClick(idx));
    });

    Object.entries(this.itemBtns).forEach(([key, btn]) => {
      btn.addEventListener('click', () => this.onItemClick(key));
    });

    window.addEventListener('keydown', (e) => {
      if (!this.rulesModal.classList.contains('hidden') && e.key === 'Escape') {
        this.rulesModal.classList.add('hidden');
        return;
      }
      if (!this.startModal.classList.contains('hidden') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        document.getElementById('btn-start-game').click();
        return;
      }
      if (!this.endModal.classList.contains('hidden') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        document.getElementById('btn-restart-game').click();
        return;
      }
      if (e.key === 'Escape' && this.state && this.state.selectingLighter) {
        this.state.selectingLighter = false;
        this.renderAll();
        return;
      }
      if (['1', '2', '3'].includes(e.key) && this.canPlayerAct()) {
        this.onGlassClick(Number(e.key) - 1);
      }
    });
  }

  resetMatchState() {
    this.clearGameTimers();
    this.state = {
      round: 1,
      phase: 1,
      boryaCur: 0,
      boryaMax: 22,
      secondWindUsed: false,
      playerCur: 0,
      playerMax: 14,
      playerShield: false,
      baseVodkaDmg: 5,
      vodkaMult: 1,
      turn: 'player',
      busy: true,
      selectingLighter: false,
      boryaTargetIdx: -1,
      gameOver: false,
      stats: {
        vodkasPlayer: 0,
        vodkasBorya: 0,
        watersDrunk: 0,
        tricksUsed: 0,
      },
      items: {
        lighter: 1,
        pickle: 1,
        bell: 1,
        gavel: 1,
      },
      hand: ['tank', 'decree', 'constitution'],
      glasses: [
        { isVodka: false, consumed: false, peeked: false },
        { isVodka: true, consumed: false, peeked: false },
        { isVodka: false, consumed: false, peeked: false },
      ],
    };
  }

  startMatch() {
    this.resetMatchState();
    this.fpOverlay.classList.add('hidden');
    this.propFx.classList.add('hidden');
    this.stage.setDefaultIdle('idle_think');
    this.stage.playReaction('idle_think', { loop: true });
    this.showMemeCaption('ПЕРЕПЬЁШЬ', 'ЕЛЬЦИНА?', 1500);
    this.dealNewGlasses('player', { advanceRound: false });
  }

  canPlayerAct() {
    return Boolean(this.state && !this.state.busy && !this.state.gameOver && this.state.turn === 'player');
  }

  dealNewGlasses(starter = 'player', opts = {}) {
    const { advanceRound = true } = opts;
    const s = this.state;
    if (!s || s.gameOver) return;

    if (advanceRound) {
      s.round += 1;
      // В каждом чётном раунде официант подносит случайный предмет и свежий козырь 90-х
      if (s.round % 2 === 0) {
        const itemKeys = ['lighter', 'pickle', 'bell', 'gavel'];
        const bonusItem = itemKeys[Math.floor(Math.random() * itemKeys.length)];
        s.items[bonusItem] += 1;
        this.grantRandomCard();
        this.showToast('🍽️ Кремлёвский буфет: +1 предмет на стол и новый козырь 90-х!', 'neutral', 2000);
      }
    }

    s.vodkaMult = 1;
    s.selectingLighter = false;
    s.boryaTargetIdx = -1;
    s.busy = true;

    const vodkaIdx = Math.floor(Math.random() * 3);
    s.glasses = [0, 1, 2].map((i) => ({
      isVodka: i === vodkaIdx,
      consumed: false,
      peeked: false,
    }));

    this.turnBannerTextEl.textContent = `Раунд ${s.round}: разливаем 1 Водку и 2 Минералки по хрустальным рюмкам...`;
    this.renderAll();
    this.sfx.playPour();

    const animClasses = ['shuffling-left', 'shuffling-mid', 'shuffling-right'];
    this.glassSlots.forEach((g, i) => g.slot.classList.add(animClasses[i]));

    this.schedule(() => {
      this.glassSlots.forEach((g, i) => g.slot.classList.remove(animClasses[i]));
      this.sfx.playCrystalClink(1.0);

      if (starter === 'player') {
        s.turn = 'player';
        s.busy = false;
        this.stage.playReaction('point_you');
        this.turnBannerTextEl.textContent = '👉 ТВОЙ ХОД: выбери хрустальную рюмку или сыграй предмет / козырь!';
        this.renderAll();
      } else {
        s.turn = 'borya';
        this.turnBannerTextEl.textContent = '🕴️ ХОД БОРИ: Борис Николаевич присматривается к хрусталю...';
        this.renderAll();
        this.schedule(() => this.runBoryaTurn(1), 620);
      }
    }, 600);
  }

  // Стараемся выдавать разнообразные карты без лишних дубликатов
  grantRandomCard() {
    const s = this.state;
    if (s.hand.length >= 3) return;
    const allKeys = Object.keys(CARD_DEFS);
    const missing = allKeys.filter((k) => !s.hand.includes(k));
    const pool = missing.length > 0 ? missing : allKeys;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    s.hand.push(pick);
  }

  // Честный расчёт вероятностей водки для каждой рюмки с учётом проверок Зажигалкой
  computeGlassProbabilities() {
    const glasses = this.state.glasses;
    const alive = glasses.map((g, i) => ({ ...g, i })).filter((g) => !g.consumed);
    const knownVodka = alive.find((g) => g.peeked && g.isVodka);

    const probs = [0, 0, 0];
    if (knownVodka) {
      probs[knownVodka.i] = 100;
      return probs;
    }

    const candidates = alive.filter((g) => !g.peeked);
    const each = candidates.length > 0 ? Math.round(100 / candidates.length) : 0;
    candidates.forEach((c) => {
      probs[c.i] = each;
    });
    return probs;
  }

  isTableFullyKnown() {
    const probs = this.computeGlassProbabilities();
    return this.state.glasses.every((g, i) => g.consumed || probs[i] === 100 || probs[i] === 0);
  }

  onGlassClick(idx) {
    if (!this.canPlayerAct()) return;
    const s = this.state;
    const g = s.glasses[idx];
    if (!g || g.consumed) return;

    if (s.selectingLighter) {
      if (g.peeked) {
        this.showToast('Эта рюмка уже проверена огнём! Выбери другую.', 'neutral', 1400);
        return;
      }
      s.selectingLighter = false;
      s.items.lighter -= 1;
      s.stats.tricksUsed += 1;
      g.peeked = true;

      this.playPropVisual('assets/item_lighter.png');
      this.sfx.playLighter(g.isVodka);
      this.stage.playReaction('squint_trick');

      if (g.isVodka) {
        this.showToast('🔥 ВСПЫХНУЛО СИНИМ ПЛАМЕНЕМ! В этой рюмке — ВОДКА 40°!', 'vodka', 2100);
      } else {
        this.showToast('💧 Огонь погас! В этой рюмке — чистая МИНЕРАЛКА!', 'water', 2100);
      }
      this.turnBannerTextEl.textContent = '👉 ТВОЙ ХОД: тайна раскрыта — пей сам или подставь Борю!';
      this.renderAll();
      return;
    }

    this.playerDrinkGlass(idx);
  }

  playerDrinkGlass(idx) {
    const s = this.state;
    const g = s.glasses[idx];
    s.busy = true;
    s.selectingLighter = false;
    g.consumed = true;

    this.sfx.playCrystalClink(1.12);
    this.playFirstPersonDrink();
    this.turnBannerTextEl.textContent = '🥃 Опрокидываешь советскую хрустальную рюмку...';
    this.renderAll();

    this.schedule(() => {
      if (g.isVodka) {
        s.stats.vodkasPlayer += 1;
        const rawDmg = s.baseVodkaDmg * s.vodkaMult;

        if (s.playerShield) {
          s.playerShield = false;
          this.sfx.playDrinkReveal(false);
          this.stage.playReaction('squint_trick');
          this.showMemeCaption('ЗАЩИЩЕНО', 'КОНСТИТУЦИЕЙ!', 1600);
          this.showToast(`🛡️ КОНСТИТУЦИЯ 1993: Водка (${rawDmg} ‰) нейтрализована!`, 'water', 2300);
        } else {
          s.playerCur = Math.min(s.playerMax, s.playerCur + rawDmg);
          this.sfx.playDrinkReveal(true);
          this.triggerVodkaShake();
          this.stage.playReaction(s.phase === 2 ? 'white_cheer' : 'suit_dance');
          this.showToast(`🔥 УХ, ВОДКА «СТОЛИЧНАЯ» 40°! Обжигает горло (+${rawDmg} ‰)!`, 'vodka', 2200);
        }

        this.renderAll();

        if (s.playerCur >= s.playerMax) {
          this.schedule(() => this.finishMatch(false), 1150);
          return;
        }

        this.schedule(() => this.dealNewGlasses('borya'), 1400);
      } else {
        s.stats.watersDrunk += 1;
        this.sfx.playDrinkReveal(false);
        this.showToast('💧 ХОЛОДНАЯ МИНЕРАЛОЧКА! Пронесло (+0 ‰)!', 'water', 1750);
        this.renderAll();

        s.turn = 'borya';
        this.turnBannerTextEl.textContent = '🕴️ Минералка! Теперь очередь Бори выбирать из оставшихся рюмок...';
        this.schedule(() => this.runBoryaTurn(1), 1000);
      }
    }, 820);
  }

  runBoryaTurn(drinksRemaining = 1, isChainDrink = false) {
    const s = this.state;
    if (!s || s.gameOver) return;

    const available = s.glasses
      .map((g, idx) => ({ g, idx }))
      .filter((item) => !item.g.consumed);

    if (available.length === 0) {
      this.dealNewGlasses('player');
      return;
    }

    s.turn = 'borya';
    s.busy = true;
    s.boryaTargetIdx = -1;
    this.renderAll();

    if (!isChainDrink) {
      this.stage.playReaction('idle_think', { loop: true });
      this.sfx.playVoice('reshenie');
      this.showMemeCaption('ПРИНИМАЮ', 'РЕШЕНИЕ', 1250);
      this.turnBannerTextEl.textContent = '🤔 Боря хмуро изучает рюмки: «Принимаю решение...»';
    } else {
      this.turnBannerTextEl.textContent = '🔔 Боря тянется за рюмкой со стола!';
    }

    const pick = available[Math.floor(Math.random() * available.length)];
    const chosenGlass = s.glasses[pick.idx];
    const thinkDelay = isChainDrink ? 420 : 1050;

    // Шаг 1: Боря указывает на выбранную рюмку (подсветка на столе)
    this.schedule(() => {
      s.boryaTargetIdx = pick.idx;
      this.sfx.playCrystalClink(1.18);
      this.turnBannerTextEl.textContent = `👈 Боря выбрал рюмку №${pick.idx + 1} и поднимает её!`;
      this.renderAll();

      // Шаг 2: Рюмка исчезает со стола ровно в момент, когда Боря подносит её к губам в видео!
      this.schedule(() => {
        s.boryaTargetIdx = -1;
        chosenGlass.consumed = true;
        this.stage.playReaction('drink_shot');
        this.turnBannerTextEl.textContent = `🥃 Борис Николаевич опрокидывает рюмку №${pick.idx + 1} до дна!`;
        this.renderAll();

        // Шаг 3: В момент глотка раскрываем — Водка или Минералка
        this.schedule(() => {
          if (chosenGlass.isVodka) {
            s.stats.vodkasBorya += 1;
            const dmg = s.baseVodkaDmg * s.vodkaMult;
            s.boryaCur = Math.min(s.boryaMax, s.boryaCur + dmg);
            this.sfx.playDrinkReveal(true);
            this.renderAll();

            if (s.boryaCur >= s.boryaMax) {
              if (!s.secondWindUsed) {
                this.triggerSecondWindCutscene();
                return;
              }
              this.showToast(`🔥 БОРЯ ВЫПИЛ ВОДКУ (+${dmg} ‰) И ПЕРЕБРАЛ ЛИМИТ!`, 'vodka', 2300);
              this.schedule(() => this.finishMatch(true), 1150);
              return;
            }

            this.showToast(`🔥 БОРЯ НАРВАЛСЯ НА ВОДКУ! (+${dmg} ‰ опьянения)`, 'vodka', 2100);

            if (s.boryaCur >= 12 && s.phase === 1) {
              this.enterPhaseTwo();
              this.schedule(() => this.dealNewGlasses('player'), 2200);
              return;
            }

            this.schedule(() => {
              this.stage.playReaction('loosen_tie');
              this.showMemeCaption('КРЕПКАЯ,', 'ПОНИМАЕШЬ!', 1250);
            }, 680);

            this.schedule(() => this.dealNewGlasses('player'), 2000);
          } else {
            s.stats.watersDrunk += 1;
            this.sfx.playDrinkReveal(false);
            this.showToast('💧 Боре попалась МИНЕРАЛКА! (+0 ‰)', 'water', 1700);
            this.renderAll();

            const stillLeft = s.glasses.some((gl) => !gl.consumed);
            if (drinksRemaining > 1 && stillLeft) {
              this.schedule(() => this.runBoryaTurn(drinksRemaining - 1, true), 900);
            } else if (stillLeft) {
              this.schedule(() => {
                s.turn = 'player';
                s.busy = false;
                this.stage.playReaction('point_you');
                const remCnt = s.glasses.filter((gl) => !gl.consumed).length;
                this.turnBannerTextEl.textContent =
                  remCnt === 1
                    ? '⚠️ НА СТОЛЕ ОСТАЛАСЬ 1 РЮМКА (100% ВОДКА)! Используй молоток, указ, щит или пей!'
                    : '👉 ТВОЙ ХОД: выбери из оставшихся рюмок!';
                this.renderAll();
              }, 900);
            } else {
              this.schedule(() => this.dealNewGlasses('player'), 950);
            }
          }
        }, 1250);
      }, 480);
    }, thinkDelay);
  }

  enterPhaseTwo() {
    const s = this.state;
    s.phase = 2;
    s.baseVodkaDmg = 6;
    this.stage.setDefaultIdle('white_cheer');
    this.stage.playReaction('loosen_tie');
    this.sfx.playVoice('zavtra');
    this.showMemeCaption('ЗАВТРА БУДЕТ!', 'ГРАДУС ПОВЫШЕН: +6 ‰', 2100);
    this.grantRandomCard();
    this.renderAll();
  }

  triggerSecondWindCutscene() {
    const s = this.state;
    s.secondWindUsed = true;
    s.phase = 2;
    s.baseVodkaDmg = 6;
    s.boryaCur = 17;

    this.stage.setDefaultIdle('white_cheer');
    this.stage.playReaction('boss_mics', { loop: true });
    this.sfx.playVoice('alternativy');
    this.triggerVodkaShake();

    this.showMemeCaption('ИМЕННО СЕГОДНЯ', 'АЛЬТЕРНАТИВЫ ЕЛЬЦИНУ НЕТ!', 3100);
    this.showToast(
      '🦅 ВТОРОЕ ДЫХАНИЕ ПРЕЗИДЕНТА! Боря устоял (17/22 ‰)! Ещё одна Водка — и победа твоя!',
      'vodka',
      3200
    );
    this.turnBannerTextEl.textContent = '🦅 «Именно сегодня альтернативы Ельцину нет!» — Финальный раунд!';
    this.grantRandomCard();
    this.renderAll();

    this.schedule(() => {
      this.stage.playReaction('white_cheer', { loop: true });
      this.dealNewGlasses('player');
    }, 3300);
  }

  onItemClick(key) {
    if (!this.canPlayerAct()) return;
    const s = this.state;
    if ((s.items[key] || 0) <= 0) return;

    if (key === 'lighter') {
      if (!s.selectingLighter && this.isTableFullyKnown()) {
        this.showToast('Ты уже на 100% знаешь, где водка! Побереги зажигалку!', 'neutral', 1700);
        return;
      }
      s.selectingLighter = !s.selectingLighter;
      this.turnBannerTextEl.textContent = s.selectingLighter
        ? '🔥 ЗАЖИГАЛКА В РУКЕ: кликни по неизвестной рюмке, чтобы поджечь её!'
        : '👉 ТВОЙ ХОД: выбери рюмку или предмет!';
      this.renderAll();
      return;
    }

    s.selectingLighter = false;

    if (key === 'pickle') {
      if (s.playerCur <= 0) {
        this.showToast('Ты и так трезв как стёклышко! Прибереги огурчик!', 'neutral', 1600);
        return;
      }
      s.items.pickle -= 1;
      s.stats.tricksUsed += 1;
      s.playerCur = Math.max(0, s.playerCur - 4);
      s.playerMax = Math.max(8, s.playerMax - 1);
      // Если после уменьшения лимита текущее опьянение оказалось близко к новому лимиту, оставляем минимум 1 запас
      s.playerCur = Math.min(s.playerCur, s.playerMax - 1);
      this.playPropVisual('assets/item_pickle.png');
      this.sfx.playPickleCrunch();
      this.stage.playReaction('squint_trick');
      this.showToast(`🥒 ХРУСТЬ! Малосольный огурчик снял −4 ‰ (лимит ${s.playerMax} ‰)!`, 'water', 2000);
      this.renderAll();
      return;
    }

    if (key === 'bell') {
      s.items.bell -= 1;
      s.stats.tricksUsed += 1;
      s.busy = true;
      this.playPropVisual('assets/item_bell.png');
      this.sfx.playBell();
      this.stage.playReaction('taiko_rage');
      this.showMemeCaption('ЗВОНОК СПИКЕРА!', 'БОРЯ ПЬЁТ ДВЕ ПОДРЯД!', 1600);
      this.showToast('🔔 ЗВОНОК РЕГЛАМЕНТА! Боря оглушён и пьёт до 2 рюмок подряд!', 'vodka', 2100);
      this.renderAll();

      this.schedule(() => this.runBoryaTurn(2, true), 1200);
      return;
    }

    if (key === 'gavel') {
      s.items.gavel -= 1;
      s.stats.tricksUsed += 1;
      s.busy = true;
      this.playPropVisual('assets/item_gavel.png');
      this.sfx.playGavel();
      this.sfx.playVoice('dosvidaniya');
      this.stage.playReaction('squint_trick');
      this.showMemeCaption('МОЛОТОК СПИКЕРА:', 'ДО СВИДАНИЯ!', 1500);
      this.showToast('🔨 «ДО СВИДАНИЯ!» — старые рюмки убраны, наливаем 3 свежие!', 'neutral', 1900);
      this.renderAll();

      this.schedule(() => this.dealNewGlasses('player', { advanceRound: false }), 1300);
    }
  }

  onCardClick(handIndex) {
    if (!this.canPlayerAct()) return;
    const s = this.state;
    const cardId = s.hand[handIndex];
    if (!cardId) return;

    s.selectingLighter = false;

    if (cardId === 'constitution' && s.playerShield) {
      this.showToast('Щит Конституции уже активен!', 'neutral', 1400);
      return;
    }

    s.hand.splice(handIndex, 1);
    s.stats.tricksUsed += 1;

    if (cardId === 'tank') {
      s.vodkaMult *= 2;
      const totalDmg = s.baseVodkaDmg * s.vodkaMult;
      this.sfx.playGavel();
      this.stage.playReaction('taiko_rage');
      this.showMemeCaption('ТАНК • АВГУСТ 1991', `ВОДКА УСИЛЕНА: +${totalDmg} ‰!`, 1800);
      this.showToast(`🪖 ТАНК 1991: в водку плеснули спирт «Рояль»! Урон рюмки: +${totalDmg} ‰!`, 'vodka', 2200);
      this.renderAll();
      return;
    }

    if (cardId === 'constitution') {
      s.playerShield = true;
      this.sfx.playCrystalClink(1.4);
      this.showMemeCaption('КОНСТИТУЦИЯ 1993', 'НЕПРИКОСНОВЕННОСТЬ!', 1600);
      this.showToast('📕 КОНСТИТУЦИЯ 1993: иммунитет защитит тебя от следующей Водки!', 'water', 2100);
      this.renderAll();
      return;
    }

    if (cardId === 'decree') {
      s.busy = true;
      this.sfx.playVoice('reshenie');
      this.showMemeCaption('УКАЗ ПРЕЗИДЕНТА', 'ХОД ПЕРЕДАН БОРЕ!', 1550);
      this.showToast('📜 УКАЗ №1400: ты передал свой ход Борису Николаевичу!', 'neutral', 1950);
      this.renderAll();

      this.schedule(() => this.runBoryaTurn(1, true), 900);
    }
  }

  finishMatch(playerWon) {
    const s = this.state;
    this.clearGameTimers();
    s.gameOver = true;
    s.busy = true;

    if (playerWon) {
      this.sfx.playVoice('dosvidaniya');
      this.stage.playReaction('boss_mics', { loop: true });
      this.endKicker.textContent = '🏆 ИСТОРИЧЕСКАЯ ПОБЕДА ЗА СТОЛОМ 🏆';
      this.endTitle.textContent = 'ТЫ ПЕРЕПИЛ БОРЮ!';
      this.endSubtitle.textContent = '«Я устал... я ухожу... До свидания!» — Борис Николаевич передал тебе ключи от золотой гостиной!';
    } else {
      this.stage.setDefaultIdle('full_dance');
      this.stage.playReaction('full_dance', { loop: true });
      this.sfx.playVoice('alternativy');
      this.endKicker.textContent = '💃 БОРИС ЕЛЬЦИН ТАНЦУЕТ ПОБЕДНЫЙ ТВИСТ 1996 💃';
      this.endTitle.textContent = 'БОРЯ ТЕБЯ ПЕРЕПИЛ!';
      this.endSubtitle.textContent = '«Альтернативы Ельцину нет! Наливай или проиграешь!» — ты уснул лицом в малосольных огурчиках.';
    }

    this.endStats.innerHTML = `
      <div>🗓️ Раундов застолья: <strong>${s.round}</strong></div>
      <div>🔥 Боря выпил водки: <strong>${s.stats.vodkasBorya} шт.</strong></div>
      <div>🥃 Ты выпил водки: <strong>${s.stats.vodkasPlayer} шт.</strong></div>
      <div>💧 Минералки выпито: <strong>${s.stats.watersDrunk} шт.</strong></div>
    `;
    this.endModal.classList.remove('hidden');
  }

  playFirstPersonDrink() {
    this.fpOverlay.classList.remove('hidden');
    this.fpGlassImg.style.animation = 'none';
    void this.fpGlassImg.offsetWidth;
    this.fpGlassImg.style.animation = '';
    this.schedule(() => {
      this.fpOverlay.classList.add('hidden');
    }, 980);
  }

  playPropVisual(imgSrc) {
    const resolve = window.resolveAsset || ((p) => p);
    this.propFxImg.src = resolve(imgSrc);
    this.propFx.classList.remove('hidden');
    this.propFx.style.animation = 'none';
    void this.propFx.offsetWidth;
    this.propFx.style.animation = '';
    this.schedule(() => {
      this.propFx.classList.add('hidden');
    }, 920);
  }

  triggerVodkaShake() {
    this.viewport.classList.remove('vodka-hit-shake');
    void this.viewport.offsetWidth;
    this.viewport.classList.add('vodka-hit-shake');
    setTimeout(() => {
      this.viewport.classList.remove('vodka-hit-shake');
    }, 580);
  }

  showMemeCaption(topText, bottomText, duration = 1500) {
    if (this.captionTimer) clearTimeout(this.captionTimer);
    this.captionTopEl.textContent = topText;
    this.captionBottomEl.textContent = bottomText;
    this.memeCaptionEl.classList.remove('hidden');
    this.captionTimer = setTimeout(() => {
      this.memeCaptionEl.classList.add('hidden');
    }, duration);
  }

  showToast(msg, type = 'neutral', duration = 1900) {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastEl.textContent = msg;
    this.toastEl.className = `toast-popup ${type}`;
    if (this.turnBannerEl) this.turnBannerEl.style.visibility = 'hidden';
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
      if (this.turnBannerEl) this.turnBannerEl.style.visibility = 'visible';
    }, duration);
  }

  getRankText(list, val) {
    let res = list[0].text;
    for (const item of list) {
      if (val >= item.threshold) res = item.text;
    }
    return res;
  }

  renderAll() {
    const s = this.state;
    if (!s) return;

    this.boryaCurEl.textContent = s.boryaCur;
    this.boryaMaxEl.textContent = s.boryaMax;
    this.boryaBarEl.style.width = `${Math.min(100, (s.boryaCur / s.boryaMax) * 100)}%`;
    this.boryaRankEl.textContent = this.getRankText(BORYA_RANKS, s.boryaCur);

    this.playerCurEl.textContent = s.playerCur;
    this.playerMaxEl.textContent = s.playerMax;
    this.playerBarEl.style.width = `${Math.min(100, (s.playerCur / s.playerMax) * 100)}%`;
    this.playerRankEl.textContent = this.getRankText(PLAYER_RANKS, s.playerCur);
    this.shieldBadgeEl.classList.toggle('hidden', !s.playerShield);

    const ratio = s.playerCur / s.playerMax;
    const blurPx = ratio > 0.55 ? ((ratio - 0.55) * 3.0).toFixed(2) : '0';
    document.documentElement.style.setProperty('--drunk-blur', `${blurPx}px`);
    this.viewport.classList.toggle('tipsy-sway', ratio >= 0.45 && ratio < 0.78);
    this.viewport.classList.toggle('heavy-sway', ratio >= 0.78);

    this.roundLabelEl.textContent = s.phase === 2 ? `РАУНД ${s.round} • II` : `РАУНД ${s.round}`;
    const curDmg = s.baseVodkaDmg * s.vodkaMult;
    this.vodkaDmgTagEl.textContent =
      s.vodkaMult > 1 ? `🔥 ВОДКА ×${s.vodkaMult}: +${curDmg} ‰` : `ВОДКА: +${curDmg} ‰`;
    this.vodkaDmgTagEl.classList.toggle('boosted', s.vodkaMult > 1);

    const probs = this.computeGlassProbabilities();
    const canClick = this.canPlayerAct();

    this.glassSlots.forEach((ui, i) => {
      const g = s.glasses[i];
      const isBoryaTarget = s.boryaTargetIdx === i && !g.consumed;
      ui.slot.classList.toggle('consumed', g.consumed);
      ui.slot.classList.toggle('disabled', !canClick);
      ui.slot.classList.toggle('borya-target', isBoryaTarget);
      ui.bpick.classList.toggle('hidden', !isBoryaTarget);
      ui.slot.classList.toggle('lighter-target', canClick && s.selectingLighter && !g.peeked && !g.consumed);

      if (isBoryaTarget) {
        ui.qmark.classList.add('hidden');
        ui.peek.classList.add('hidden');
      } else if (g.peeked && !g.consumed) {
        ui.qmark.classList.add('hidden');
        ui.peek.classList.remove('hidden');
        if (g.isVodka) {
          ui.peek.textContent = '🔥 ВОДКА 40°';
          ui.peek.className = 'glass-peek-tag is-vodka';
          ui.flame.classList.remove('hidden');
          ui.bubbles.classList.add('hidden');
        } else {
          ui.peek.textContent = '💧 МИНЕРАЛКА';
          ui.peek.className = 'glass-peek-tag is-water';
          ui.flame.classList.add('hidden');
          ui.bubbles.classList.remove('hidden');
        }
      } else {
        ui.qmark.classList.remove('hidden');
        ui.peek.classList.add('hidden');
        ui.flame.classList.add('hidden');
        ui.bubbles.classList.remove('hidden');
      }

      if (!g.consumed) {
        if (g.peeked) {
          ui.prob.textContent = g.isVodka ? `Точно Водка (+${curDmg} ‰)` : 'Точно Минералка (0 ‰)';
        } else if (probs[i] === 100) {
          ui.prob.textContent = `⚠️ 100% Водка (+${curDmg} ‰)`;
        } else if (probs[i] === 0) {
          ui.prob.textContent = '💧 100% Минералка';
        } else {
          ui.prob.textContent = `${probs[i]}% водка`;
        }
      }
    });

    Object.entries(this.itemBtns).forEach(([key, btn]) => {
      const count = s.items[key] || 0;
      this.itemCnts[key].textContent = count;
      btn.disabled = !canClick || count <= 0;
      btn.classList.toggle('selected', key === 'lighter' && s.selectingLighter);
    });

    this.cardsHandEl.innerHTML = '';
    if (s.hand.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-hand-msg';
      empty.textContent = 'Новые козыри поднесут в чётном раунде!';
      this.cardsHandEl.appendChild(empty);
    } else {
      const resolve = window.resolveAsset || ((p) => p);
      s.hand.forEach((cardId, idx) => {
        const def = CARD_DEFS[cardId];
        if (!def) return;
        const btn = document.createElement('button');
        btn.className = 'meme-card';
        btn.title = `${def.title}: ${def.sub}`;
        btn.disabled = !canClick;
        btn.innerHTML = `
          <img src="${resolve(def.img)}" alt="${def.title}" class="meme-card-thumb" draggable="false" />
          <div class="meme-card-text">
            <span class="meme-card-title">${def.title}</span>
            <span class="meme-card-sub">${def.sub}</span>
          </div>
        `;
        btn.addEventListener('click', () => this.onCardClick(idx));
        this.cardsHandEl.appendChild(btn);
      });
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new PerepeiBoruGame();
});
