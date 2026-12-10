(function (root) {
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playTone(freq, endFreq, duration, type = 'triangle', gainVal = 0.2) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playNoise(duration, gainVal = 0.2, filterFreq = 900) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    }

    bell(rings = 1) {
      for (let i = 0; i < rings; i += 1) {
        setTimeout(() => {
          this.playTone(1180, 1175, 0.55, 'sine', 0.22);
          this.playTone(2360, 2350, 0.45, 'sine', 0.1);
        }, i * 210);
      }
    }

    hit(heavy = false) {
      this.playNoise(heavy ? 0.16 : 0.08, heavy ? 0.34 : 0.2, heavy ? 650 : 1400);
      this.playTone(heavy ? 130 : 210, 42, heavy ? 0.18 : 0.09, 'sawtooth', heavy ? 0.26 : 0.16);
    }

    slam() {
      this.playNoise(0.24, 0.42, 420);
      this.playTone(110, 32, 0.26, 'triangle', 0.34);
    }

    finisher() {
      this.playNoise(0.32, 0.48, 520);
      this.playTone(180, 28, 0.38, 'sawtooth', 0.35);
      setTimeout(() => this.playTone(540, 240, 0.28, 'triangle', 0.18), 60);
    }

    parry() {
      this.playTone(520, 960, 0.14, 'sine', 0.22);
    }

    rope() {
      this.playTone(145, 220, 0.16, 'sine', 0.18);
    }

    count(num) {
      const base = num === 1 ? 420 : num === 2 ? 520 : 660;
      this.playTone(base, base * 0.96, 0.18, 'square', 0.14);
      this.playNoise(0.08, 0.18, 500);
    }

    kickout() {
      this.playTone(320, 740, 0.22, 'triangle', 0.22);
      this.playNoise(0.18, 0.22, 1800);
    }

    handleEvents(events) {
      if (!events || !events.length || this.muted) return;
      for (const evt of events) {
        switch (evt.type) {
          case 'bell_start':
            this.bell(1);
            break;
          case 'bell':
            this.bell(3);
            break;
          case 'hit':
            this.hit(false);
            break;
          case 'slam':
          case 'signature':
          case 'thud':
          case 'mat_impact':
            this.slam();
            break;
          case 'taunt':
            this.playTone(340, 620, 0.22, 'triangle', 0.16);
            break;
          case 'finisher':
          case 'ko':
            this.finisher();
            break;
          case 'parry':
          case 'block':
            this.parry();
            break;
          case 'rope':
            this.rope();
            break;
          case 'count':
            this.count(evt.count);
            break;
          case 'kickout':
            this.kickout();
            break;
          case 'swing':
            this.playNoise(0.06, 0.08, 2200);
            break;
          default:
            break;
        }
      }
    }
  }

  root.WrestlingAudio = new SoundFX();
}(typeof window !== 'undefined' ? window : this));
