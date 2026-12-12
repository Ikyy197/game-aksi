// Synthesizer efek suara prosedural menggunakan Web Audio API (tanpa file audio eksternal)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.muted = false;
    this.lastPlayed = {};
  }

  // Inisialisasi AudioContext saat interaksi pertama pengguna agar tidak diblokir browser
  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  // Mengatur volume utama (0.0 - 1.0)
  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  // Mengaktifkan atau mematikan suara (Mute)
  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  // Pembatas frekuensi suara agar efek berulang cepat tidak menumpuk berlebihan
  canPlay(tag, minGapMs = 45) {
    if (this.muted || !this.ensureContext()) return false;
    const now = performance.now();
    if (this.lastPlayed[tag] && now - this.lastPlayed[tag] < minGapMs) return false;
    this.lastPlayed[tag] = now;
    return true;
  }

  tone(type, freqStart, freqEnd, duration, gainPeak = 0.14, delay = 0) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  noise(duration, filterFreq = 900, gainPeak = 0.16) {
    if (!this.ctx || !this.master) return;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  playWeapon(id, evolved = false) {
    if (!this.canPlay(`wpn_${id}`, 65)) return;
    const boost = evolved ? 1.2 : 1.0;
    switch (id) {
      case 'pulse_blaster':
        this.tone('square', 720 * boost, 240, 0.09, 0.08);
        break;
      case 'plasma_blades':
        this.tone('triangle', 340 * boost, 520, 0.08, 0.05);
        break;
      case 'chain_lightning':
        this.tone('sawtooth', 1200 * boost, 380, 0.14, 0.09);
        this.tone('square', 1650, 620, 0.09, 0.05, 0.03);
        break;
      case 'thermal_nova':
        this.tone('sine', 160, 95, 0.16, 0.06);
        break;
      case 'micro_missiles':
        this.tone('sawtooth', 260, 90, 0.15, 0.09);
        break;
      case 'cyber_kunai':
        this.tone('triangle', 980 * boost, 320, 0.07, 0.08);
        break;
      default:
        this.tone('sine', 440, 220, 0.08, 0.06);
    }
  }

  playExplosion() {
    if (!this.canPlay('explosion', 75)) return;
    this.noise(0.22, 420, 0.16);
    this.tone('sine', 130, 38, 0.22, 0.14);
  }

  playXp(combo = 0) {
    if (!this.canPlay('xp', 32)) return;
    const base = 520 + Math.min(combo, 18) * 32;
    this.tone('sine', base, base * 1.35, 0.08, 0.08);
  }

  playCoin() {
    if (!this.canPlay('coin', 45)) return;
    this.tone('triangle', 980, 1480, 0.09, 0.09);
  }

  playDash() {
    if (!this.canPlay('dash', 100)) return;
    this.noise(0.18, 1600, 0.18);
    this.tone('sine', 300, 680, 0.14, 0.08);
  }

  playHit() {
    if (!this.canPlay('hit', 120)) return;
    this.tone('sawtooth', 160, 55, 0.16, 0.16);
  }

  playLevelUp() {
    if (!this.canPlay('lvl', 150)) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => this.tone('triangle', f, f, 0.26, 0.11, i * 0.055));
  }

  playBossSiren() {
    if (!this.canPlay('siren', 500)) return;
    for (let i = 0; i < 3; i++) {
      this.tone('sawtooth', 320, 640, 0.24, 0.14, i * 0.28);
    }
  }

  playChestFanfare(isEvo = false) {
    if (!this.canPlay('chest', 200)) return;
    const notes = isEvo ? [523, 659, 784, 1046, 1318] : [440, 554, 659, 880];
    notes.forEach((f, i) => this.tone('triangle', f, f * 1.02, 0.3, 0.13, i * 0.08));
  }

  playEmp() {
    if (!this.canPlay('emp', 200)) return;
    this.tone('sawtooth', 900, 45, 0.55, 0.2);
    this.noise(0.45, 1400, 0.18);
  }

  playMagnet() {
    if (!this.canPlay('magnet', 200)) return;
    this.tone('sine', 240, 1200, 0.35, 0.14);
  }

  playUiClick() {
    if (!this.canPlay('ui', 40)) return;
    this.tone('sine', 660, 880, 0.05, 0.07);
  }
}

export const audio = new SoundEngine();
