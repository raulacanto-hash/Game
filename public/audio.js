(function () {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this.lastHitTime = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuffer = this._createNoiseBuffer(0.6);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _createNoiseBuffer(durationSec) {
      const length = Math.floor(this.ctx.sampleRate * durationSec);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _ready() {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
      return true;
    }

    playShoot(weaponId) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      if (weaponId === 0) {
        // Rifle de Pulso: golpe seco + chasquido metálico
        this._tone('triangle', 260, 72, 0.085, 0.16, now);
        this._noise(0.055, 1900, 'bandpass', 0.11, now);
      } else if (weaponId === 1) {
        // Escopeta Táctica: estampido grave + dispersión
        this._tone('sawtooth', 150, 38, 0.19, 0.24, now);
        this._noise(0.18, 950, 'lowpass', 0.25, now);
      } else if (weaponId === 2) {
        // Cañón de Riel: carga electromagnética + latigazo agudo
        this._tone('sawtooth', 880, 140, 0.24, 0.18, now);
        this._tone('sine', 1600, 420, 0.18, 0.14, now);
        this._noise(0.12, 3200, 'highpass', 0.13, now);
      } else if (weaponId === 3) {
        // Lanzacohetes: ignición presurizada
        this._tone('triangle', 190, 62, 0.22, 0.18, now);
        this._noise(0.24, 1200, 'bandpass', 0.17, now);
      }
    }

    playEnemyShoot(heavy) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (heavy) {
        this._tone('sawtooth', 220, 95, 0.14, 0.09, now);
      } else {
        this._tone('square', 460, 180, 0.08, 0.06, now);
      }
    }

    playHit(isCrit) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastHitTime < 0.03) return;
      this.lastHitTime = now;

      if (isCrit) {
        this._tone('triangle', 980, 1380, 0.075, 0.13, now);
      } else {
        this._tone('triangle', 480, 290, 0.045, 0.08, now);
      }
    }

    playExplosion(scale) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const dur = Math.min(0.55, 0.22 + scale * 0.12);
      const gain = Math.min(0.32, 0.14 + scale * 0.07);
      this._tone('sine', 110, 28, dur, gain, now);
      this._noise(dur, 620, 'lowpass', gain * 0.9, now);
    }

    playDash() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this._tone('sine', 240, 560, 0.12, 0.11, now);
      this._noise(0.14, 1600, 'bandpass', 0.12, now);
    }

    playPlayerHurt(shieldAbsorbed) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (shieldAbsorbed) {
        this._tone('sine', 520, 240, 0.13, 0.15, now);
      } else {
        this._tone('sawtooth', 160, 55, 0.22, 0.24, now);
        this._noise(0.14, 700, 'lowpass', 0.18, now);
      }
    }

    playPickup(isPower) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (isPower) {
        this._tone('triangle', 440, 880, 0.18, 0.15, now);
        this._tone('sine', 660, 1320, 0.22, 0.12, now + 0.07);
      } else {
        this._tone('triangle', 520, 780, 0.11, 0.12, now);
      }
    }

    playWaveClear() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const notes = [392, 523.25, 659.25];
      notes.forEach((freq, idx) => {
        this._tone('triangle', freq, freq * 1.01, 0.18, 0.12, now + idx * 0.085);
      });
    }

    playBossAlert() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        this._tone('sawtooth', 140, 110, 0.26, 0.16, now + i * 0.34);
      }
    }

    playClick() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      this._tone('triangle', 620, 420, 0.04, 0.08, now);
    }

    _tone(type, startFreq, endFreq, duration, volume, startTime) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.01);
    }

    _noise(duration, filterFreq, filterType, volume, startTime) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, startTime);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(startTime);
      src.stop(startTime + duration + 0.01);
    }
  }

  window.SoundEngine = SoundEngine;
})();
