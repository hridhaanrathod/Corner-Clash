(function (root) {
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicMode = null; // 'menu' | 'fight'
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
      }
      return this.muted;
    }

    playTone(freq, endFreq, duration, type = 'triangle', gainVal = 0.25, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.02, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoise(duration, gainVal = 0.25, filterFreq = 900, filterType = 'lowpass', delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      const now = ctx.currentTime + delay;
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
    }

    uiClick() {
      this.playTone(620, 880, 0.06, 'sine', 0.14);
    }

    uiConfirm() {
      this.playTone(440, 660, 0.08, 'triangle', 0.18, 0);
      this.playTone(660, 880, 0.12, 'triangle', 0.18, 0.06);
    }

    crowdRoar(duration = 0.9, gainVal = 0.18) {
      this.playNoise(duration, gainVal, 1100, 'bandpass');
    }

    playEntranceStinger(wrestlerId) {
      if (this.muted) return;
      this.ensureContext();
      switch (wrestlerId) {
        case 'undertaker':
          // Iconic Deadman church gong + lightning thunder!
          this.playTone(98, 96, 1.9, 'sine', 0.42, 0);
          this.playTone(147, 145, 1.7, 'triangle', 0.22, 0);
          this.playTone(294, 288, 1.3, 'sine', 0.12, 0);
          this.playNoise(0.55, 0.28, 520, 'lowpass', 0.08);
          break;
        case 'kane':
          // Hellfire pyro blast + dark organ chord
          this.playNoise(0.65, 0.4, 700, 'lowpass', 0);
          this.playTone(110, 40, 0.5, 'sawtooth', 0.3, 0);
          this.playTone(130.8, 130.8, 0.85, 'sawtooth', 0.14, 0.12);
          this.playTone(155.5, 155.5, 0.85, 'sawtooth', 0.12, 0.12);
          break;
        case 'roman':
          // Tribal Chief deep bass drop + synth hit
          this.playTone(150, 42, 0.55, 'sine', 0.42, 0);
          this.playTone(220, 220, 0.6, 'sawtooth', 0.14, 0.08);
          this.playTone(330, 330, 0.6, 'triangle', 0.14, 0.08);
          this.crowdRoar(0.7, 0.16);
          break;
        case 'brock':
          // Heavy beast power riff + impact
          this.playTone(92, 82, 0.45, 'sawtooth', 0.28, 0);
          this.playTone(110, 98, 0.5, 'sawtooth', 0.25, 0.18);
          this.playNoise(0.25, 0.3, 450, 'lowpass', 0);
          break;
        case 'strowman':
          // Monster horn + ground shake
          this.playTone(82, 55, 0.85, 'sawtooth', 0.34, 0);
          this.playNoise(0.45, 0.32, 350, 'lowpass', 0.05);
          break;
        case 'cena':
          // Energetic brass fanfare!
          this.playTone(392, 392, 0.14, 'sawtooth', 0.18, 0);
          this.playTone(440, 440, 0.14, 'sawtooth', 0.18, 0.15);
          this.playTone(523, 523, 0.32, 'sawtooth', 0.22, 0.3);
          this.crowdRoar(0.65, 0.15);
          break;
        default:
          // Energetic arena pyro + synth chord
          this.playNoise(0.32, 0.26, 950, 'lowpass', 0);
          this.playTone(220, 440, 0.22, 'triangle', 0.2, 0.02);
          this.playTone(330, 660, 0.28, 'sine', 0.16, 0.08);
          break;
      }
    }

    startMusic(mode = 'menu') {
      if (this.musicMode === mode && this.musicTimer) return;
      this.stopMusic();
      this.musicMode = mode;
      this.musicStep = 0;

      const tempoMs = mode === 'fight' ? 210 : 260;
      const bassNotes = mode === 'fight'
        ? [82.4, 82.4, 98.0, 110.0, 82.4, 82.4, 123.5, 110.0]
        : [73.4, 73.4, 87.3, 98.0, 73.4, 73.4, 110.0, 98.0];

      this.musicTimer = setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.musicStep % 8;
        this.musicStep += 1;

        // Driving rock-arena sub bass
        const freq = bassNotes[step];
        this.playTone(freq, freq * 0.98, 0.18, 'sawtooth', mode === 'fight' ? 0.065 : 0.05);

        // Kick drum on 0, 2, 4, 6
        if (step % 2 === 0) {
          this.playTone(115, 36, 0.14, 'sine', mode === 'fight' ? 0.14 : 0.1);
        }
        // Arena snare on 2, 6
        if (step === 2 || step === 6) {
          this.playNoise(0.09, mode === 'fight' ? 0.09 : 0.06, 1800, 'highpass');
        }
      }, tempoMs);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.musicMode = null;
    }

    bell(rings = 1) {
      for (let i = 0; i < rings; i += 1) {
        setTimeout(() => {
          this.playTone(1180, 1175, 0.6, 'sine', 0.3);
          this.playTone(2360, 2350, 0.48, 'sine', 0.14);
        }, i * 210);
      }
    }

    hit(heavy = false) {
      this.playNoise(heavy ? 0.16 : 0.09, heavy ? 0.42 : 0.28, heavy ? 680 : 1500);
      this.playTone(heavy ? 135 : 220, 42, heavy ? 0.2 : 0.1, 'sawtooth', heavy ? 0.32 : 0.22);
    }

    slam() {
      this.playNoise(0.28, 0.48, 440);
      this.playTone(115, 32, 0.3, 'triangle', 0.4);
      this.crowdRoar(0.65, 0.14);
    }

    finisher() {
      this.playNoise(0.36, 0.55, 560);
      this.playTone(185, 28, 0.42, 'sawtooth', 0.42);
      this.playTone(540, 240, 0.3, 'triangle', 0.22, 0.06);
      this.crowdRoar(1.1, 0.24);
    }

    parry() {
      this.playTone(520, 980, 0.16, 'sine', 0.28);
    }

    rope() {
      this.playTone(150, 230, 0.18, 'sine', 0.22);
    }

    count(num) {
      const base = num === 1 ? 420 : num === 2 ? 520 : 660;
      this.playTone(base, base * 0.96, 0.2, 'square', 0.18);
      this.playNoise(0.09, 0.22, 500);
      if (num === 2) this.crowdRoar(0.6, 0.16);
    }

    kickout() {
      this.playTone(320, 760, 0.24, 'triangle', 0.28);
      this.crowdRoar(0.95, 0.24);
    }

    handleEvents(events) {
      if (!events || !events.length || this.muted) return;
      for (const evt of events) {
        switch (evt.type) {
          case 'bell_start':
            this.bell(1);
            this.crowdRoar(0.9, 0.18);
            break;
          case 'bell':
            this.bell(3);
            this.crowdRoar(1.4, 0.28);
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
          case 'taunt':
            this.playTone(340, 620, 0.22, 'triangle', 0.2);
            this.crowdRoar(0.7, 0.15);
            break;
          case 'swing':
            this.playNoise(0.07, 0.12, 2200);
            break;
          default:
            break;
        }
      }
    }
  }

  root.WrestlingAudio = new SoundFX();
}(typeof window !== 'undefined' ? window : this));
