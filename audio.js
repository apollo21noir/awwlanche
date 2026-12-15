/**
 * Procedural 8-bit Web Audio API sound engine (zero external audio files).
 * Generates snow carving hiss, avalanche rumble, jump/ramp sweeps, flip chimes,
 * bonus pickups, obstacle graze, and crash effects.
 */
(function (global) {
  'use strict';

  const STORAGE_MUTE_KEY = 'lavina_snowboard_muted';

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;

      // Continuous loop nodes
      this.snowGain = null;
      this.snowFilter = null;
      this.avalancheGain = null;
      this.avalancheFilter = null;

      this.muted = this._loadMuted();
      this.musicMuted = false;
      this.music = global.MusicEngine ? new global.MusicEngine.MusicPlayer() : null;
      this.initialized = false;
    }

    _loadMuted() {
      try {
        return localStorage.getItem(STORAGE_MUTE_KEY) === '1';
      } catch (_) {
        return false;
      }
    }

    _saveMuted() {
      try {
        localStorage.setItem(STORAGE_MUTE_KEY, this.muted ? '1' : '0');
      } catch (_) {
        // Ignore storage errors in restricted contexts
      }
    }

    unlock() {
      if (!this.initialized) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;

        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.45;
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(2.0);
        this._setupContinuousLoops();
        if (this.music) {
          this.music.attachContext(this.ctx, this.masterGain);
          this.music.setMuted(this.musicMuted);
        }
        this.initialized = true;
      }

      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
    }

    _createNoiseBuffer(seconds) {
      const length = Math.floor(this.ctx.sampleRate * seconds);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _setupContinuousLoops() {
      // 1. Snow carving hiss (bandpass-filtered white noise)
      const snowSrc = this.ctx.createBufferSource();
      snowSrc.buffer = this.noiseBuffer;
      snowSrc.loop = true;

      this.snowFilter = this.ctx.createBiquadFilter();
      this.snowFilter.type = 'bandpass';
      this.snowFilter.frequency.value = 1400;
      this.snowFilter.Q.value = 1.1;

      this.snowGain = this.ctx.createGain();
      this.snowGain.gain.value = 0;

      snowSrc.connect(this.snowFilter);
      this.snowFilter.connect(this.snowGain);
      this.snowGain.connect(this.masterGain);
      snowSrc.start();

      // 2. Distant avalanche rumble (lowpass-filtered white noise)
      const avSrc = this.ctx.createBufferSource();
      avSrc.buffer = this.noiseBuffer;
      avSrc.loop = true;

      this.avalancheFilter = this.ctx.createBiquadFilter();
      this.avalancheFilter.type = 'lowpass';
      this.avalancheFilter.frequency.value = 210;
      this.avalancheFilter.Q.value = 1.6;

      this.avalancheGain = this.ctx.createGain();
      this.avalancheGain.gain.value = 0;

      avSrc.connect(this.avalancheFilter);
      this.avalancheFilter.connect(this.avalancheGain);
      this.avalancheGain.connect(this.masterGain);
      avSrc.start();
    }

    toggleMute() {
      this.muted = !this.muted;
      this._saveMuted();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime, 0.02);
      }
      return this.muted;
    }

    isMuted() {
      return this.muted;
    }

    getTrackInfo() {
      if (global.MusicEngine && global.MusicEngine.getTrackInfo) {
        return global.MusicEngine.getTrackInfo();
      }
      return { id: 'custom', label: 'CUSTOM' };
    }

    cycleTrack() {
      if (!global.MusicEngine || !global.MusicEngine.cycleTrack) {
        return this.getTrackInfo();
      }
      const next = global.MusicEngine.cycleTrack();
      if (this.initialized && this.music) {
        this.music.setSong(global.MusicEngine.getTrackSong(next.id));
        if (this.music.isPlaying) {
          this.music.start(true);
        } else if (!this.muted) {
          this._playTone(659.25, this.ctx.currentTime, 0.055, 'square', 0.12);
          this._playTone(880, this.ctx.currentTime + 0.05, 0.075, 'square', 0.12);
        }
      }
      return next;
    }

    startMusic() {
      if (!this.initialized || !this.music) return;
      if (global.MusicEngine) {
        const song = global.MusicEngine.getTrackSong
          ? global.MusicEngine.getTrackSong()
          : global.MusicEngine.loadSong();
        this.music.setSong(song);
      }
      this.music.setMuted(this.musicMuted);
      this.music.start(true);
    }

    stopMusic() {
      if (this.music) {
        this.music.stop();
      }
    }

    toggleMusic() {
      this.musicMuted = !this.musicMuted;
      if (this.music) {
        this.music.setMuted(this.musicMuted);
      }
      return this.musicMuted;
    }

    updateContinuous(isPlaying, isGrounded, speedRatio, avalancheThreat, isPressing) {
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;

      if (this.music && isPlaying) {
        this.music.setTempoScale(1.0 + speedRatio * 0.045);
      }

      const targetSnow = isPlaying && isGrounded ? (isPressing ? 0.14 : 0.09) + speedRatio * 0.08 : 0;
      const targetSnowFreq = (isPressing ? 1650 : 1100) + speedRatio * 1200;
      this.snowGain.gain.setTargetAtTime(targetSnow, now, 0.04);
      this.snowFilter.frequency.setTargetAtTime(targetSnowFreq, now, 0.06);

      const targetAv = isPlaying ? Math.max(0.015, avalancheThreat * 0.24) : 0;
      const targetAvFreq = 150 + avalancheThreat * 320;
      this.avalancheGain.gain.setTargetAtTime(targetAv, now, 0.08);
      this.avalancheFilter.frequency.setTargetAtTime(targetAvFreq, now, 0.08);
    }

    playJump() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;

      // Retro rising square/triangle pitch sweep
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);

      // Tiny crisp snow pop
      this._playNoiseBurst(0.06, 2200, 'highpass', 0.08);
    }

    playRampBoost(isSuper) {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(isSuper ? 260 : 220, now);
      osc.frequency.exponentialRampToValueAtTime(isSuper ? 920 : 720, now + 0.18);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.21);

      this._playNoiseBurst(0.12, 1600, 'bandpass', 0.12);
    }

    playFlipTick(flipNumber) {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      const baseFreq = 440 * Math.pow(1.25, Math.min(flipNumber, 4));

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.4, now + 0.09);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playGrabLock(grabCount) {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      const step = Math.min(Math.max(0, (grabCount || 1) - 1), 5);
      const base = 523.25 * Math.pow(1.12246, step * 2); // climbs whole tones for 2x, 3x, 4x+ grabs!
      this._playTone(base, now, 0.05, 'square', 0.14);
      this._playTone(base * 1.25, now + 0.045, 0.08, 'triangle', 0.16);
      if (grabCount >= 3) {
        this._playTone(base * 1.5, now + 0.09, 0.10, 'square', 0.14);
      }
    }

    playComboCashout(mult) {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      const pitch = Math.pow(1.045, Math.min(Math.max(0, (mult || 1) - 1), 8));
      const notes = mult >= 4
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this._playTone(f * pitch, now + idx * 0.045, 0.11, 'square', 0.15);
      });
    }

    playComboBail() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      // Classic THPS-style descending combo-lost blip
      this._playTone(260, now, 0.09, 'sawtooth', 0.16);
      this._playTone(195, now + 0.08, 0.11, 'sawtooth', 0.15);
      this._playTone(130, now + 0.16, 0.16, 'sawtooth', 0.14);
    }

    playPressLock() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      // Snappy retro butter-lock chirp
      this._playTone(392.0, now, 0.045, 'triangle', 0.16);
      this._playTone(587.33, now + 0.04, 0.075, 'square', 0.13);
      this._playNoiseBurst(0.07, 2400, 'highpass', 0.09);
    }

    playLand(isRough, flips, hadGrab, comboLevel, staleLevel) {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;

      // Snow thump
      this._playNoiseBurst(isRough ? 0.18 : 0.1, isRough ? 700 : 1200, 'lowpass', isRough ? 0.28 : 0.18);

      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(isRough ? 110 : 140, now);
      thump.frequency.exponentialRampToValueAtTime(42, now + 0.1);

      thumpGain.gain.setValueAtTime(isRough ? 0.28 : 0.16, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      thump.connect(thumpGain);
      thumpGain.connect(this.masterGain);
      thump.start(now);
      thump.stop(now + 0.12);

      // Celebratory 8-bit arpeggio (pitch escalates with combo; muted flat cue if stale!)
      if (!isRough && (flips > 0 || hadGrab)) {
        if (staleLevel && staleLevel >= 1) {
          const drop = staleLevel >= 2 ? 0.84 : 0.94;
          this._playTone(330 * drop, now, 0.06, 'triangle', 0.11);
          this._playTone(293.66 * drop, now + 0.055, 0.09, 'triangle', 0.10);
          return;
        }

        const comboPitch = Math.pow(1.06, Math.max(0, Math.min((comboLevel || 1) - 1, 4)));
        let notes;
        if (flips > 0 && hadGrab) {
          notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
        } else if (flips >= 2) {
          notes = [523.25, 659.25, 783.99, 1046.5];
        } else if (flips === 1) {
          notes = [523.25, 659.25, 783.99];
        } else {
          notes = [440, 554.37, 659.25];
        }
        notes.forEach((freq, idx) => {
          this._playTone(freq * comboPitch, now + idx * 0.048, 0.09, 'square', 0.14);
        });
      }
    }

    playCoin() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      // Classic 8-bit coin ding (B5 -> E6)
      this._playTone(987.77, now, 0.065, 'square', 0.16);
      this._playTone(1318.51, now + 0.06, 0.16, 'square', 0.16);
    }

    playEnergyCan() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        this._playTone(freq, now + i * 0.045, 0.085, 'square', 0.15);
      });
    }

    playSkierBonk() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      // Playful arcade boing + turbo chirp
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.11);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);

      this._playTone(880, now + 0.06, 0.09, 'triangle', 0.16);
      this._playTone(1174.66, now + 0.11, 0.12, 'square', 0.14);
    }

    playGraze() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      this._playNoiseBurst(0.14, 1500, 'bandpass', 0.25);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playCrash() {
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;

      // Impact snow explosion
      this._playNoiseBurst(0.35, 900, 'lowpass', 0.35);

      // Classic retro descending wipeout
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.38);

      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.42);

      // Low sub hit
      this._playTone(90, now, 0.18, 'square', 0.2);
      this._playTone(62, now + 0.12, 0.24, 'square', 0.18);
    }

    _playTone(freq, startTime, duration, type, volume) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(volume, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.01);
    }

    _playNoiseBurst(duration, freq, filterType, volume) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType || 'lowpass';
      filter.frequency.value = freq || 1000;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      src.start(now);
      src.stop(now + duration + 0.02);
    }
  }

  global.AudioEngine = AudioEngine;
})(window);
