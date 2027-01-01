/**
 * src/audio.js
 * Web Audio API 復古日系 MMORPG 音效合成器（零外部音檔依賴，含靜音開關與持久化）
 */

const MUTE_KEY = 'wind_fantasy_muted_v1';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (!this.muted) {
      this.unlock();
      this.playClick();
    }
    return this.muted;
  }

  _tone({ type = 'triangle', freq = 440, freqEnd = null, duration = 0.12, volume = 0.12, delay = 0 }) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise({ duration = 0.08, volume = 0.08, freq = 1800, delay = 0 }) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playClick() {
    this._tone({ type: 'sine', freq: 920, freqEnd: 1240, duration: 0.06, volume: 0.08 });
  }

  playAttack(classId) {
    if (classId === 'gunner') {
      this._noise({ duration: 0.09, volume: 0.12, freq: 1400 });
      this._tone({ type: 'square', freq: 520, freqEnd: 140, duration: 0.09, volume: 0.06 });
    } else if (classId === 'mage') {
      this._tone({ type: 'sine', freq: 680, freqEnd: 1320, duration: 0.14, volume: 0.08 });
    } else {
      this._noise({ duration: 0.09, volume: 0.07, freq: 2400 });
      this._tone({ type: 'triangle', freq: 380, freqEnd: 160, duration: 0.11, volume: 0.08 });
    }
  }

  playSkill(vfxType) {
    if (vfxType === 'heal') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone({ type: 'sine', freq: f, duration: 0.22, volume: 0.09, delay: i * 0.06 });
      });
    } else if (vfxType === 'bullet_twin' || vfxType === 'bullet_fan' || vfxType === 'bullet_storm') {
      const shots = vfxType === 'bullet_storm' ? 4 : 2;
      for (let i = 0; i < shots; i++) {
        this._noise({ duration: 0.08, volume: 0.11, freq: 1600, delay: i * 0.06 });
        this._tone({ type: 'square', freq: 620 - i * 40, freqEnd: 130, duration: 0.08, volume: 0.05, delay: i * 0.06 });
      }
    } else {
      this._tone({ type: 'triangle', freq: 440, freqEnd: 1120, duration: 0.18, volume: 0.09 });
      this._tone({ type: 'sine', freq: 880, freqEnd: 1560, duration: 0.24, volume: 0.08, delay: 0.05 });
    }
  }

  playHit(isCrit) {
    if (isCrit) {
      this._tone({ type: 'sawtooth', freq: 260, freqEnd: 95, duration: 0.13, volume: 0.1 });
      this._tone({ type: 'triangle', freq: 1080, freqEnd: 1520, duration: 0.16, volume: 0.09 });
    } else {
      this._tone({ type: 'triangle', freq: 210, freqEnd: 90, duration: 0.09, volume: 0.07 });
    }
  }

  playDrop(isRare) {
    if (isRare) {
      [880, 1174.66, 1567.98].forEach((f, i) => {
        this._tone({ type: 'sine', freq: f, duration: 0.26, volume: 0.1, delay: i * 0.055 });
      });
    } else {
      this._tone({ type: 'sine', freq: 1240, freqEnd: 1680, duration: 0.08, volume: 0.06 });
    }
  }

  playPickup() {
    this._tone({ type: 'sine', freq: 980, freqEnd: 1480, duration: 0.09, volume: 0.08 });
  }

  playPotion() {
    this._tone({ type: 'sine', freq: 480, freqEnd: 880, duration: 0.16, volume: 0.09 });
    this._tone({ type: 'sine', freq: 720, freqEnd: 1180, duration: 0.14, volume: 0.07, delay: 0.07 });
  }

  playEmote() {
    this._tone({ type: 'sine', freq: 740, freqEnd: 980, duration: 0.08, volume: 0.08 });
    this._tone({ type: 'sine', freq: 980, freqEnd: 1260, duration: 0.12, volume: 0.08, delay: 0.06 });
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this._tone({ type: 'triangle', freq: f, duration: 0.34, volume: 0.12, delay: i * 0.085 });
      this._tone({ type: 'sine', freq: f * 1.5, duration: 0.24, volume: 0.04, delay: i * 0.085 });
    });
  }

  playForgeClang(step = 0) {
    const base = 1040 + step * 95;
    this._tone({ type: 'square', freq: base, freqEnd: base * 0.65, duration: 0.12, volume: 0.07 });
    this._tone({ type: 'sine', freq: base * 2.1, freqEnd: base * 1.8, duration: 0.18, volume: 0.08 });
    this._noise({ duration: 0.06, volume: 0.07, freq: 3800 });
  }

  playForgeSuccess(level) {
    const seq = level >= 10
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
      : [587.33, 739.99, 880, 1174.66];
    seq.forEach((f, i) => {
      this._tone({ type: 'triangle', freq: f, duration: 0.38, volume: 0.12, delay: i * 0.075 });
    });
  }

  playForgeFail(protectedFlag) {
    if (protectedFlag) {
      this._tone({ type: 'sine', freq: 520, freqEnd: 620, duration: 0.22, volume: 0.1 });
      this._tone({ type: 'triangle', freq: 340, freqEnd: 280, duration: 0.26, volume: 0.08, delay: 0.08 });
    } else {
      this._tone({ type: 'sawtooth', freq: 240, freqEnd: 75, duration: 0.45, volume: 0.11 });
      this._noise({ duration: 0.22, volume: 0.1, freq: 900 });
    }
  }

  playBossDefeat() {
    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this._tone({ type: 'triangle', freq: f, duration: 0.45, volume: 0.13, delay: i * 0.09 });
    });
  }
}
