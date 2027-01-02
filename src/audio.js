/**
 * src/audio.js — V2.3
 * 6 大獨立地貌氛圍 BGM（八音盒／長笛木琴／海風琶音／水晶星鈴／夕陽和弦／聖光合唱）
 * ＋ ±10% 隨機音高微調（Pitch Jitter）與柔和破空／水晶層次音效，徹底消除刺耳疲勞。
 */

const MUTE_KEY = 'wind_fantasy_muted_v1';

const BIOME_BGM = {
  angel_city: {
    stepMs: 360,
    cutoff: 1950,
    leadWave: 'sine',
    arpWave: 'sine',
    overtone: 2.0,
    pad: [130.81, 98, 110, 87.31],
    lead: [523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25, 587.33, 0, 698.46, 880, 783.99, 0, 659.25, 0],
    arp: [261.63, 329.63, 392, 329.63, 196, 246.94, 293.66, 246.94, 220, 261.63, 329.63, 261.63, 174.61, 220, 261.63, 220],
  },
  emerald_forest: {
    stepMs: 410,
    cutoff: 1650,
    leadWave: 'triangle',
    arpWave: 'sine',
    overtone: 0,
    pad: [98, 110, 87.31, 98],
    lead: [392, 0, 493.88, 587.33, 523.25, 493.88, 440, 0, 392, 440, 523.25, 659.25, 587.33, 0, 493.88, 0],
    arp: [196, 246.94, 293.66, 392, 220, 261.63, 329.63, 261.63, 174.61, 220, 261.63, 329.63, 196, 246.94, 293.66, 246.94],
  },
  coral_bay: {
    stepMs: 315,
    cutoff: 2250,
    leadWave: 'sine',
    arpWave: 'triangle',
    overtone: 1.5,
    pad: [130.81, 146.83, 110, 123.47],
    lead: [587.33, 659.25, 783.99, 0, 880, 783.99, 659.25, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 0, 523.25, 0],
    arp: [261.63, 329.63, 392, 493.88, 293.66, 349.23, 440, 349.23, 220, 261.63, 329.63, 392, 246.94, 293.66, 392, 293.66],
  },
  crystal_canyon: {
    stepMs: 430,
    cutoff: 2350,
    leadWave: 'sine',
    arpWave: 'sine',
    overtone: 2.004,
    pad: [110, 123.47, 98, 110],
    lead: [659.25, 0, 783.99, 987.77, 880, 0, 783.99, 659.25, 587.33, 0, 783.99, 880, 987.77, 0, 783.99, 0],
    arp: [220, 329.63, 440, 329.63, 246.94, 369.99, 493.88, 369.99, 196, 293.66, 392, 293.66, 220, 329.63, 440, 329.63],
  },
  crimson_ruins: {
    stepMs: 350,
    cutoff: 1580,
    leadWave: 'triangle',
    arpWave: 'triangle',
    overtone: 0,
    pad: [73.42, 82.41, 65.41, 82.41],
    lead: [440, 0, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88, 440, 493.88, 523.25, 659.25, 587.33, 0, 440, 0],
    arp: [146.83, 220, 293.66, 220, 164.81, 246.94, 329.63, 246.94, 130.81, 196, 261.63, 196, 164.81, 246.94, 293.66, 220],
  },
  sky_altar: {
    stepMs: 285,
    cutoff: 2100,
    leadWave: 'sine',
    arpWave: 'triangle',
    overtone: 1.498,
    pad: [87.31, 98, 110, 98],
    lead: [523.25, 659.25, 783.99, 1046.5, 987.77, 880, 783.99, 659.25, 698.46, 880, 1046.5, 880, 783.99, 659.25, 587.33, 0],
    arp: [174.61, 261.63, 349.23, 261.63, 196, 293.66, 392, 293.66, 220, 329.63, 440, 329.63, 196, 246.94, 392, 293.66],
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.muted = false;
    this.biome = 'angel_city';
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmUnlocked = false;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    this._onVisibilityChange = () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } else if (!this.muted && this.bgmUnlocked && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }
  }

  _ensureBus() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    this.ctx = new AudioCtx();

    // 溫暖低通濾波器 ＋ 輕柔殘響延遲，完全唔會刺耳
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 1900;
    this.filter.Q.value = 0.7;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;

    const delay = this.ctx.createDelay(0.5);
    delay.delayTime.value = 0.24;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.22;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.24;

    this.filter.connect(this.master);
    this.filter.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(this.master);
    this.master.connect(this.ctx.destination);
    return true;
  }

  unlock() {
    this.bgmUnlocked = true;
    if (this.muted) return;
    if (!this._ensureBus()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._ensureBgmLoop();
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.muted) {
      this._stopBgmLoop();
    } else {
      this.unlock();
      this.playClick();
    }
    return this.muted;
  }

  setBgmBiome(biome) {
    if (!BIOME_BGM[biome]) biome = 'angel_city';
    if (this.biome === biome) return;
    this.biome = biome;
    this.bgmStep = 0;
    if (this.filter && this.ctx) {
      this.filter.frequency.setTargetAtTime(BIOME_BGM[biome].cutoff, this.ctx.currentTime, 0.25);
    }
    if (!this.muted && this.bgmUnlocked) {
      this._stopBgmLoop();
      this._ensureBgmLoop();
    }
  }

  _stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _ensureBgmLoop() {
    if (this.muted || this.bgmTimer || !this.ctx) return;
    const cfg = BIOME_BGM[this.biome] || BIOME_BGM.angel_city;
    if (this.filter) this.filter.frequency.value = cfg.cutoff;

    this.bgmTimer = setInterval(() => {
      if ((typeof document !== 'undefined' && document.hidden) || this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.bgmStep;
      const lead = cfg.lead[idx % cfg.lead.length];
      const arp = cfg.arp[idx % cfg.arp.length];

      if (idx % 4 === 0 && cfg.pad?.length) {
        const pf = cfg.pad[Math.floor(idx / 4) % cfg.pad.length];
        if (pf > 0) {
          this._tone({ type: 'triangle', freq: pf, duration: (cfg.stepMs * 4.2) / 1000, volume: 0.022, attack: 0.14 });
        }
      }
      if (lead > 0) {
        this._tone({ type: cfg.leadWave || 'sine', freq: lead, duration: 0.62, volume: 0.032, attack: 0.03 });
        if (cfg.overtone > 0) {
          this._tone({ type: 'sine', freq: lead * cfg.overtone, duration: 0.34, volume: 0.011, attack: 0.015 });
        }
      }
      if (arp > 0) {
        this._tone({ type: cfg.arpWave || 'sine', freq: arp, duration: 0.42, volume: 0.018, attack: 0.02 });
      }
      this.bgmStep = (this.bgmStep + 1) % 64;
    }, cfg.stepMs);
  }

  _jitter(freq, pct = 0.10) {
    return freq * (1 + (Math.random() * 2 - 1) * pct);
  }

  _tone({ type = 'sine', freq = 440, freqEnd = null, duration = 0.16, volume = 0.08, delay = 0, attack = 0.018 }) {
    if (this.muted) return;
    if (!this._ensureBus()) return;
    if (this.ctx.state !== 'running') return;

    const safeType = type === 'triangle' ? 'triangle' : 'sine';
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = safeType;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.filter || this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  _softNoise({ duration = 0.09, volume = 0.04, freq = 1400, delay = 0 }) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.filter || this.ctx.destination);
    src.start(now);
  }

  playClick() {
    this._tone({ type: 'sine', freq: 720, freqEnd: 980, duration: 0.09, volume: 0.065 });
  }

  playDialogueTick() {
    this._tone({ type: 'sine', freq: 620 + Math.random() * 110, duration: 0.045, volume: 0.02 });
  }

  playAttack(classId) {
    if (classId === 'gunner') {
      this._softNoise({ duration: 0.075, volume: 0.052, freq: this._jitter(1150, 0.10) });
      this._tone({ type: 'triangle', freq: this._jitter(440, 0.10), freqEnd: this._jitter(165, 0.10), duration: 0.09, volume: 0.055 });
    } else if (classId === 'mage') {
      // 柔和破空＋微閃水晶鈴，徹底消除刺耳重複嗶波聲
      this._softNoise({ duration: 0.07, volume: 0.026, freq: this._jitter(2200, 0.10) });
      this._tone({ type: 'sine', freq: this._jitter(680, 0.10), freqEnd: this._jitter(940, 0.10), duration: 0.14, volume: 0.042, attack: 0.014 });
      this._tone({ type: 'sine', freq: this._jitter(1360, 0.10), duration: 0.11, volume: 0.022, delay: 0.02, attack: 0.01 });
    } else {
      this._softNoise({ duration: 0.08, volume: 0.042, freq: this._jitter(1900, 0.10) });
      this._tone({ type: 'triangle', freq: this._jitter(340, 0.10), freqEnd: this._jitter(165, 0.10), duration: 0.11, volume: 0.052 });
    }
  }

  playSkill(vfxType = '') {
    const isMagic = vfxType === 'frost_ring' || vfxType === 'magic_star' || vfxType === 'meteor';
    this._softNoise({ duration: 0.11, volume: isMagic ? 0.032 : 0.045, freq: this._jitter(isMagic ? 2350 : 1650, 0.10) });
    if (isMagic) {
      this._tone({ type: 'sine', freq: this._jitter(520, 0.10), freqEnd: this._jitter(1080, 0.10), duration: 0.24, volume: 0.058, attack: 0.02 });
      this._tone({ type: 'triangle', freq: this._jitter(784, 0.10), freqEnd: this._jitter(1320, 0.10), duration: 0.26, volume: 0.044, delay: 0.045 });
    } else {
      this._tone({ type: 'triangle', freq: this._jitter(410, 0.10), freqEnd: this._jitter(880, 0.10), duration: 0.21, volume: 0.068 });
      this._tone({ type: 'sine', freq: this._jitter(740, 0.10), freqEnd: this._jitter(1240, 0.10), duration: 0.24, volume: 0.054, delay: 0.05 });
    }
  }

  playHit(isCrit) {
    if (isCrit) {
      this._tone({ type: 'triangle', freq: this._jitter(280, 0.10), freqEnd: this._jitter(112, 0.10), duration: 0.14, volume: 0.08 });
      this._tone({ type: 'sine', freq: this._jitter(920, 0.10), freqEnd: this._jitter(1280, 0.10), duration: 0.18, volume: 0.062 });
      this._tone({ type: 'sine', freq: this._jitter(1560, 0.08), duration: 0.12, volume: 0.028, delay: 0.03 });
    } else {
      this._softNoise({ duration: 0.045, volume: 0.024, freq: this._jitter(1400, 0.10) });
      this._tone({ type: 'sine', freq: this._jitter(220, 0.10), freqEnd: this._jitter(105, 0.10), duration: 0.09, volume: 0.05 });
    }
  }

  playTelegraphWarn() {
    this._softNoise({ duration: 0.24, volume: 0.038, freq: 520 });
    this._tone({ type: 'triangle', freq: 148, freqEnd: 92, duration: 0.28, volume: 0.065, attack: 0.04 });
  }

  playPerfectDodge() {
    this._softNoise({ duration: 0.11, volume: 0.05, freq: 2600 });
    [783.99, 1174.66, 1567.98].forEach((f, i) => {
      this._tone({ type: 'sine', freq: f, duration: 0.26, volume: 0.075, delay: i * 0.045 });
    });
  }

  playRareDropBeam(rarity = 'rare') {
    const chords = {
      rare: [783.99, 1046.5, 1318.5],
      epic: [659.25, 880, 1174.66, 1567.98],
      legend: [587.33, 880, 1174.66, 1396.91, 1760],
    };
    const notes = chords[rarity] || chords.rare;
    notes.forEach((f, i) => {
      this._tone({ type: 'sine', freq: f, duration: 0.34, volume: 0.068, delay: i * 0.055, attack: 0.012 });
      this._tone({ type: 'sine', freq: f * 2, duration: 0.18, volume: 0.018, delay: i * 0.055 + 0.02 });
    });
  }

  playDrop(isRare) {
    if (isRare) {
      this.playRareDropBeam('rare');
    } else {
      this._tone({ type: 'sine', freq: 1040, freqEnd: 1360, duration: 0.09, volume: 0.045 });
    }
  }

  playPickup() {
    this._tone({ type: 'sine', freq: 820, freqEnd: 1180, duration: 0.1, volume: 0.055 });
  }

  playPotion() {
    this._tone({ type: 'sine', freq: 480, freqEnd: 780, duration: 0.18, volume: 0.07 });
    this._tone({ type: 'sine', freq: 660, freqEnd: 980, duration: 0.16, volume: 0.055, delay: 0.07 });
  }

  playEmote() {
    this._tone({ type: 'sine', freq: 660, freqEnd: 880, duration: 0.09, volume: 0.055 });
  }

  playLevelUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone({ type: 'triangle', freq: f, duration: 0.36, volume: 0.085, delay: i * 0.08 });
      this._tone({ type: 'sine', freq: f * 1.5, duration: 0.28, volume: 0.032, delay: i * 0.08 });
    });
  }

  playSideQuestComplete() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone({ type: 'triangle', freq: f, duration: 0.34, volume: 0.075, delay: i * 0.065 });
      this._tone({ type: 'sine', freq: f * 2, duration: 0.24, volume: 0.022, delay: i * 0.065 });
    });
  }

  playQuestComplete() {
    this.playSideQuestComplete();
  }

  playForgeClang(step = 0) {
    const base = 780 + step * 75;
    this._tone({ type: 'triangle', freq: base, freqEnd: base * 0.72, duration: 0.14, volume: 0.07 });
    this._tone({ type: 'sine', freq: base * 1.5, duration: 0.18, volume: 0.045 });
  }

  playForgeSuccess(level) {
    const seq = level >= 10
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [587.33, 739.99, 880, 1174.66];
    seq.forEach((f, i) => {
      this._tone({ type: 'sine', freq: f, duration: 0.42, volume: 0.09, delay: i * 0.08 });
    });
  }

  playForgeFail(protectedFlag) {
    if (protectedFlag) {
      this._tone({ type: 'sine', freq: 520, freqEnd: 600, duration: 0.24, volume: 0.075 });
      this._tone({ type: 'triangle', freq: 392, freqEnd: 330, duration: 0.26, volume: 0.06, delay: 0.08 });
    } else {
      this._tone({ type: 'triangle', freq: 290, freqEnd: 135, duration: 0.38, volume: 0.075 });
    }
  }

  playBossDefeat() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this._tone({ type: 'sine', freq: f, duration: 0.48, volume: 0.095, delay: i * 0.09 });
    });
  }
}
