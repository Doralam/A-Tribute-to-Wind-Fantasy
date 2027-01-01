/**
 * src/audio.js
 * Web Audio API 復古日系 MMORPG 音效合成器（零外部音檔依賴，含靜音開關與持久化）
 */

const MUTE_KEY = 'wind_fantasy_muted_v1';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmZone = 'town'; // 'town' | 'field' | 'boss'
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmUnlocked = false;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  unlock() {
    this.bgmUnlocked = true;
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
      // ignore storage errors
    }
    if (this.muted) {
      this._stopBgmLoop();
    } else {
      this.unlock();
      this.playClick();
    }
    return this.muted;
  }

  setBgmZone(zone) {
    if (!['town', 'field', 'boss'].includes(zone)) return;
    if (this.bgmZone === zone) return;
    this.bgmZone = zone;
    this.bgmStep = 0;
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

    // 懷舊日系 RPG 音符表（頻率 Hz）
    const TOWN_LEAD = [
      523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
      587.33, 0, 698.46, 880.0, 783.99, 0, 659.25, 0,
      659.25, 783.99, 1046.5, 0, 880.0, 783.99, 659.25, 587.33,
      523.25, 0, 587.33, 659.25, 523.25, 0, 0, 0,
    ];
    const TOWN_ARP = [
      261.63, 329.63, 392.0, 329.63, 196.0, 246.94, 293.66, 246.94,
      220.0, 261.63, 329.63, 261.63, 174.61, 220.0, 261.63, 220.0,
    ];

    const FIELD_LEAD = [
      523.25, 587.33, 659.25, 0, 783.99, 659.25, 587.33, 523.25,
      698.46, 0, 880.0, 783.99, 659.25, 0, 587.33, 0,
      783.99, 880.0, 1046.5, 0, 987.77, 880.0, 783.99, 659.25,
      587.33, 659.25, 783.99, 0, 659.25, 0, 523.25, 0,
    ];
    const FIELD_BASS = [
      130.81, 0, 196.0, 0, 146.83, 0, 220.0, 0,
      174.61, 0, 261.63, 0, 196.0, 0, 146.83, 0,
    ];

    const BOSS_LEAD = [
      440.0, 440.0, 523.25, 659.25, 587.33, 0, 523.25, 493.88,
      440.0, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      698.46, 698.46, 880.0, 1046.5, 987.77, 880.0, 783.99, 698.46,
      659.25, 587.33, 659.25, 880.0, 659.25, 0, 0, 0,
    ];
    const BOSS_BASS = [
      110.0, 164.81, 110.0, 164.81, 130.81, 196.0, 130.81, 196.0,
      146.83, 220.0, 146.83, 220.0, 164.81, 246.94, 164.81, 110.0,
    ];

    const stepMs = this.bgmZone === 'boss' ? 210 : this.bgmZone === 'field' ? 235 : 310;

    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.bgmStep;

      if (this.bgmZone === 'town') {
        // 天使城：治癒八音盒＋柔和長笛
        const lead = TOWN_LEAD[idx % TOWN_LEAD.length];
        const arp = TOWN_ARP[idx % TOWN_ARP.length];
        if (lead > 0) {
          this._tone({ type: 'sine', freq: lead, duration: 0.56, volume: 0.036 });
          this._tone({ type: 'triangle', freq: lead * 2, duration: 0.22, volume: 0.014 });
        }
        if (arp > 0) {
          this._tone({ type: 'sine', freq: arp, duration: 0.34, volume: 0.022 });
        }
      } else if (this.bgmZone === 'field') {
        // 彩虹草原：輕快冒險旋律
        const lead = FIELD_LEAD[idx % FIELD_LEAD.length];
        const bass = FIELD_BASS[idx % FIELD_BASS.length];
        if (lead > 0) {
          this._tone({ type: 'triangle', freq: lead, duration: 0.26, volume: 0.035 });
        }
        if (bass > 0) {
          this._tone({ type: 'sine', freq: bass, duration: 0.22, volume: 0.032 });
        }
      } else {
        // 世界王祭壇：緊湊熱血決戰
        const lead = BOSS_LEAD[idx % BOSS_LEAD.length];
        const bass = BOSS_BASS[idx % BOSS_BASS.length];
        if (lead > 0) {
          this._tone({ type: 'sawtooth', freq: lead, duration: 0.19, volume: 0.018 });
          this._tone({ type: 'triangle', freq: lead, duration: 0.21, volume: 0.026 });
        }
        if (bass > 0) {
          this._tone({ type: 'triangle', freq: bass, duration: 0.18, volume: 0.038 });
        }
      }

      this.bgmStep = (this.bgmStep + 1) % 64;
    }, stepMs);
  }

  _tone({ type = 'triangle', freq = 440, freqEnd = null, duration = 0.12, volume = 0.12, delay = 0 }) {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (!this.ctx || this.ctx.state !== 'running') return;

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
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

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

  playDialogueTick() {
    this._tone({ type: 'sine', freq: 760 + Math.random() * 140, duration: 0.035, volume: 0.026 });
  }

  playQuestComplete() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone({ type: 'sine', freq: f, duration: 0.28, volume: 0.09, delay: i * 0.07 });
    });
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
