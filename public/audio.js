(function (root) {
  // Recognizable multi-instrument Web Audio motifs tailored per superstar
  const SUPERSTAR_THEMES = {
    undertaker: {
      title: "Rest In Peace (Funeral March)",
      stepMs: 260,
      instrument: 'organ',
      filterFreq: 880,
      // Chopin Funeral March motif in Bb minor: Bb3.. Db4 C4 C4 Bb3.. A3 Bb3
      lead: [
        233.1, 0, 233.1, 233.1, 233.1, 0, 277.2, 261.6,
        261.6, 233.1, 233.1, 220.0, 233.1, 0, 0, 0
      ],
      bass: [
        58.3, 0, 0, 0, 58.3, 0, 0, 0,
        58.3, 0, 51.9, 0, 58.3, 0, 0, 0
      ],
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      bellEveryBar: true
    },
    kane: {
      title: 'Slow Chemical (Hellfire Metal)',
      stepMs: 155,
      instrument: 'guitar',
      filterFreq: 1750,
      // Heavy chromatic industrial metal riff + eerie high organ sustain
      lead: [
        164.8, 164.8, 196.0, 233.1, 220.0, 196.0, 185.0, 164.8,
        164.8, 0, 196.0, 246.9, 233.1, 220.0, 196.0, 164.8
      ],
      bass: [
        82.4, 82.4, 98.0, 116.5, 110.0, 98.0, 92.5, 82.4,
        82.4, 82.4, 98.0, 123.5, 116.5, 110.0, 98.0, 82.4
      ],
      kick: [1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0]
    },
    roman: {
      title: 'Head of the Table (Tribal Choir)',
      stepMs: 210,
      instrument: 'brass',
      filterFreq: 1050,
      // Dark epic minor orchestral motif + heavy trap 808s
      lead: [
        164.8, 0, 196.0, 185.0, 0, 155.6, 164.8, 0,
        246.9, 0, 261.6, 246.9, 196.0, 185.0, 164.8, 0
      ],
      bass: [
        41.2, 0, 0, 41.2, 0, 38.9, 41.2, 0,
        61.7, 0, 65.4, 0, 49.0, 0, 41.2, 0
      ],
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]
    },
    brock: {
      title: 'Next Big Thing (Beast Riff)',
      stepMs: 145,
      instrument: 'guitar',
      filterFreq: 2100,
      // Fast aggressive Drop-C chugging riff
      lead: [
        130.8, 130.8, 0, 155.6, 130.8, 0, 174.6, 155.6,
        130.8, 130.8, 0, 196.0, 174.6, 155.6, 130.8, 0
      ],
      bass: [
        65.4, 65.4, 0, 77.8, 65.4, 0, 87.3, 77.8,
        65.4, 65.4, 0, 98.0, 87.3, 77.8, 65.4, 0
      ],
      kick: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1],
      snare: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0]
    },
    strowman: {
      title: 'Monster Among Men (Stomp)',
      stepMs: 185,
      instrument: 'guitar',
      filterFreq: 900,
      // Heavy low-tuned titan stomp
      lead: [
        73.4, 0, 73.4, 87.3, 0, 73.4, 110.0, 98.0,
        73.4, 0, 73.4, 103.8, 98.0, 87.3, 73.4, 0
      ],
      bass: [
        36.7, 0, 36.7, 43.7, 0, 36.7, 55.0, 49.0,
        36.7, 0, 36.7, 51.9, 49.0, 43.7, 36.7, 0
      ],
      kick: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    cena: {
      title: 'The Time Is Now (Brass Hook)',
      stepMs: 162,
      instrument: 'brass',
      filterFreq: 2200,
      // Iconic 4-note brass horn fanfare: G4-A4-F4-G4 ... Bb4-A4-F4-G4
      lead: [
        392.0, 440.0, 349.2, 392.0, 0, 0, 0, 0,
        466.2, 440.0, 349.2, 392.0, 0, 0, 0, 0
      ],
      bass: [
        98.0, 0, 87.3, 98.0, 0, 98.0, 0, 87.3,
        116.5, 0, 87.3, 98.0, 0, 98.0, 116.5, 98.0
      ],
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]
    },
    orton: {
      title: 'Voices (Apex Rock)',
      stepMs: 180,
      instrument: 'guitar',
      filterFreq: 1500,
      // Melodic minor alt-rock guitar riff
      lead: [
        293.7, 349.2, 329.6, 293.7, 220.0, 0, 293.7, 329.6,
        349.2, 392.0, 349.2, 329.6, 293.7, 0, 261.6, 0
      ],
      bass: [
        73.4, 73.4, 0, 73.4, 55.0, 0, 73.4, 0,
        87.3, 0, 87.3, 0, 73.4, 0, 65.4, 0
      ],
      kick: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    rock: {
      title: 'Electrifying (Brahma Groove)',
      stepMs: 165,
      instrument: 'guitar',
      filterFreq: 1600,
      // Swaggering funk-rock riff
      lead: [
        164.8, 0, 196.0, 220.0, 233.1, 220.0, 196.0, 164.8,
        164.8, 0, 146.8, 164.8, 0, 196.0, 220.0, 164.8
      ],
      bass: [
        82.4, 0, 98.0, 110.0, 116.5, 110.0, 98.0, 82.4,
        82.4, 0, 73.4, 82.4, 0, 98.0, 110.0, 82.4
      ],
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    rollins: {
      title: 'Visionary (Burn It Down Chant)',
      stepMs: 158,
      instrument: 'organ',
      filterFreq: 1800,
      // Rising stadium chant anthem
      lead: [
        246.9, 277.2, 293.7, 0, 293.7, 329.6, 370.0, 0,
        329.6, 293.7, 277.2, 246.9, 293.7, 277.2, 246.9, 0
      ],
      bass: [
        61.7, 61.7, 73.4, 0, 73.4, 82.4, 92.5, 0,
        82.4, 73.4, 69.3, 61.7, 73.4, 69.3, 61.7, 0
      ],
      kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    },
    mysterio: {
      title: 'Booyaka 619 (Lucha Anthem)',
      stepMs: 145,
      instrument: 'brass',
      filterFreq: 1950,
      // Fast upbeat Latin-hip-hop brass bounce
      lead: [
        440.0, 523.3, 440.0, 392.0, 329.6, 392.0, 440.0, 0,
        523.3, 587.3, 523.3, 440.0, 392.0, 329.6, 440.0, 0
      ],
      bass: [
        110.0, 0, 110.0, 98.0, 82.4, 0, 110.0, 0,
        130.8, 0, 130.8, 110.0, 98.0, 0, 110.0, 0
      ],
      kick: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1]
    }
  };

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicMode = null;
      this.activeThemeId = null;
      this.customTracks = {}; // wrestlerId -> audio URL (detected from /api/themes or user upload)
      this.activeAudioEl = null;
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

    setCustomThemeUrl(wrestlerId, url) {
      this.customTracks[wrestlerId] = url;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
      }
      if (this.activeAudioEl) {
        this.activeAudioEl.muted = this.muted;
      }
      return this.muted;
    }

    playInstrumentNote(freq, duration, instrument = 'guitar', filterFreq = 1400, gainVal = 0.14) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted || !freq) return;
      const now = ctx.currentTime;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.value = instrument === 'guitar' ? 3.5 : 1.5;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + (instrument === 'organ' ? 0.04 : 0.015));
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      if (instrument === 'organ') {
        osc1.type = 'triangle';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 2, now); // octave pipe harmonic
      } else if (instrument === 'brass') {
        osc1.type = 'sawtooth';
        osc2.type = 'square';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 1.004, now);
      } else {
        // Distorted power-chord guitar
        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 1.498, now); // fifth power chord!
      }

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.03);
      osc2.stop(now + duration + 0.03);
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

    crowdRoar(duration = 1.2, gainVal = 0.22) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      // Layered stadium crowd cheer (low chest roar + mid-high applause/cheers)
      this.playNoise(duration, gainVal, 780, 'bandpass', 0);
      this.playNoise(duration * 0.9, gainVal * 0.65, 1950, 'bandpass', 0.04);
    }

    startCrowdBed(level = 0.07) {
      this.stopCrowdBed();
      const ctx = this.ensureContext();
      if (!ctx) return;
      const dur = 3.0;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 3.2;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 880;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = level;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start();
      this.crowdBedNode = { src, gain };
    }

    setCrowdBedLevel(level) {
      if (this.crowdBedNode && this.ctx) {
        this.crowdBedNode.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.18);
      }
    }

    stopCrowdBed() {
      if (this.crowdBedNode) {
        try {
          this.crowdBedNode.src.stop();
        } catch {}
        this.crowdBedNode = null;
      }
    }

    getThemeTitle(wrestlerId) {
      if (this.customTracks[wrestlerId]) return 'Custom Superstar Audio';
      const t = SUPERSTAR_THEMES[wrestlerId];
      return t ? t.title : 'Main Event Theme';
    }

    playEntranceStinger(wrestlerId) {
      if (this.muted) return;
      this.ensureContext();
      switch (wrestlerId) {
        case 'undertaker':
          // Deep resonant gong toll + rolling thunder
          this.playTone(116.5, 114, 2.2, 'sine', 0.44, 0);
          this.playTone(174.6, 172, 1.9, 'triangle', 0.24, 0);
          this.playNoise(0.55, 0.26, 480, 'lowpass', 0.08);
          break;
        case 'kane':
          // Big red pyro boom!
          this.playNoise(0.7, 0.45, 720, 'lowpass', 0);
          this.playTone(110, 38, 0.55, 'sawtooth', 0.34, 0);
          break;
        case 'roman':
          this.playTone(150, 42, 0.55, 'sine', 0.42, 0);
          this.crowdRoar(0.75, 0.17);
          break;
        case 'brock':
          // High guitar feedback squeal into riff!
          this.playTone(1046, 523, 0.32, 'sawtooth', 0.18, 0);
          this.playNoise(0.25, 0.28, 500, 'lowpass', 0);
          break;
        case 'strowman':
          // Monster roar burst!
          this.playNoise(0.55, 0.34, 420, 'bandpass', 0);
          this.playTone(82, 52, 0.75, 'sawtooth', 0.32, 0);
          break;
        case 'cena':
          this.crowdRoar(0.65, 0.16);
          break;
        default:
          this.playNoise(0.32, 0.24, 950, 'lowpass', 0);
          break;
      }
    }

    playSuperstarTheme(wrestlerId, forceRestart = false) {
      const id = SUPERSTAR_THEMES[wrestlerId] ? wrestlerId : 'undertaker';
      if (!forceRestart && this.musicMode === `theme:${id}` && (this.musicTimer || this.activeAudioEl)) return;

      this.stopMusic();
      this.ensureContext();
      this.activeThemeId = id;
      this.musicMode = `theme:${id}`;
      this.musicStep = 0;

      // Play custom MP3/OGG if available for this superstar
      if (this.customTracks[id]) {
        const audio = new Audio(this.customTracks[id]);
        audio.loop = true;
        audio.volume = 0.65;
        audio.muted = this.muted;
        audio.play().catch(() => {});
        this.activeAudioEl = audio;
        return;
      }

      const theme = SUPERSTAR_THEMES[id];
      this.playEntranceStinger(id);

      const tick = () => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.musicStep % 16;
        if (theme.bellEveryBar && step === 0 && this.musicStep > 0) {
          this.playTone(116.5, 114, 1.8, 'sine', 0.3);
          this.playTone(174.6, 172, 1.5, 'triangle', 0.14);
        }
        this.musicStep += 1;

        const dur = (theme.stepMs / 1000) * 1.18;
        if (theme.lead[step]) {
          this.playInstrumentNote(theme.lead[step], dur, theme.instrument, theme.filterFreq, 0.11);
        }
        if (theme.bass[step]) {
          this.playTone(theme.bass[step], theme.bass[step] * 0.98, dur * 1.15, 'triangle', 0.17);
        }
        if (theme.kick[step]) {
          this.playTone(125, 36, 0.13, 'sine', 0.18);
        }
        if (theme.snare[step]) {
          this.playNoise(0.085, 0.12, 1850, 'highpass');
        }
      };

      this.musicTimer = setInterval(tick, theme.stepMs);
    }

    startMusic(mode = 'menu', wrestlerId = null) {
      if (mode === 'theme' || mode === 'menu') {
        this.playSuperstarTheme(wrestlerId || this.activeThemeId || 'undertaker');
        return;
      }
      if (this.musicMode === 'fight' && this.musicTimer) return;
      this.stopMusic();
      this.musicMode = 'fight';
      this.musicStep = 0;

      const bassNotes = [82.4, 82.4, 98.0, 110.0, 82.4, 82.4, 123.5, 110.0];
      this.musicTimer = setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const step = this.musicStep % 8;
        this.musicStep += 1;
        const freq = bassNotes[step];
        this.playTone(freq, freq * 0.98, 0.18, 'sawtooth', 0.065);
        if (step % 2 === 0) this.playTone(115, 36, 0.14, 'sine', 0.14);
        if (step === 2 || step === 6) this.playNoise(0.09, 0.09, 1800, 'highpass');
      }, 210);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      if (this.activeAudioEl) {
        this.activeAudioEl.pause();
        this.activeAudioEl.currentTime = 0;
        this.activeAudioEl = null;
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
