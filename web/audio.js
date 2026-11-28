// Web Audio API によるプロシージャル180秒空間音響エンジン（Afterglow自然減衰対応）
export class ProceduralAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.mediaDest = null;
    this.isInitialized = false;
    this.isMuted = false;

    this.droneGain = null;
    this.noiseGain = null;
    this.noiseFilter = null;
    this.yPadGain = null;
    this.traceGlowGain = null;
    this.reverbSend = null;

    this.lastNoteStep = -1;
    this.chimeTriggered = false;
    // Dマイナー・ペンタトニック〜リディアン拡張
    this.scaleFreqs = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0];
  }

  init() {
    if (this.isInitialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.72;

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.ratio.value = 4;

    this.masterGain.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.mediaDest = this.ctx.createMediaStreamDestination();
    compressor.connect(this.mediaDest);

    const reverb = this._createShimmerReverb();
    this.reverbSend = reverb.input;
    reverb.output.connect(this.masterGain);

    this._setupContinuousLayers();
    this.isInitialized = true;
  }

  _createShimmerReverb() {
    const input = this.ctx.createGain();
    input.gain.value = 0.58;

    const times = [0.15, 0.24, 0.39, 0.63];
    const merger = this.ctx.createGain();
    merger.gain.value = 0.68;

    times.forEach((t, i) => {
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = t;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.52;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 3600 - i * 420;
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = i % 2 === 0 ? -0.62 : 0.62;

      input.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(pan);
      pan.connect(merger);
    });

    return { input, output: merger };
  }

  _setupContinuousLayers() {
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0;
    [36.71, 73.42, 110.0].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.55 : idx === 1 ? 0.25 : 0.12;
      osc.connect(g);
      g.connect(this.droneGain);
      osc.start();
    });
    this.droneGain.connect(this.masterGain);

    const bufferSize = this.ctx.sampleRate * 4;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.35;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    this.noiseFilter = this.ctx.createBiquadFilter();
    this.noiseFilter.type = "bandpass";
    this.noiseFilter.frequency.value = 360;
    this.noiseFilter.Q.value = 0.7;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.0;

    noiseSrc.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.masterGain);
    this.noiseGain.connect(this.reverbSend);
    noiseSrc.start();

    this.yPadGain = this.ctx.createGain();
    this.yPadGain.gain.value = 0.0;
    [146.83, 220.0, 277.18, 329.63, 369.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.detune.value = (i - 2) * 6;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1150;
      const g = this.ctx.createGain();
      g.gain.value = 0.09;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.yPadGain);
      osc.start();
    });
    this.yPadGain.connect(this.masterGain);
    this.yPadGain.connect(this.reverbSend);

    this.traceGlowGain = this.ctx.createGain();
    this.traceGlowGain.gain.value = 0.0;
    [146.83, 185.0, 293.66, 329.63].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = 0.14;
      osc.connect(g);
      g.connect(this.traceGlowGain);
      osc.start();
    });
    this.traceGlowGain.connect(this.masterGain);
    this.traceGlowGain.connect(this.reverbSend);
  }

  _triggerCrystalNote(freq, panVal, duration = 1.8, vol = 0.15) {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oscHarm = this.ctx.createOscillator();
    osc.type = "sine";
    oscHarm.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    oscHarm.frequency.setValueAtTime(freq * 2.0, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(vol, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.24;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    osc.connect(env);
    oscHarm.connect(harmGain);
    harmGain.connect(env);
    env.connect(pan);
    pan.connect(this.masterGain);
    pan.connect(this.reverbSend);

    osc.start(now);
    oscHarm.start(now);
    osc.stop(now + duration + 0.05);
    oscHarm.stop(now + duration + 0.05);
  }

  update(t, isPlaying, afterglowSec = 0) {
    if (!this.isInitialized) return;
    if (this.ctx.state === "suspended" && (isPlaying || afterglowSec > 0)) {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const isAudible = (isPlaying || afterglowSec > 0) && !this.isMuted;
    if (!isAudible) {
      this.droneGain.gain.setTargetAtTime(0, now, 0.1);
      this.noiseGain.gain.setTargetAtTime(0, now, 0.1);
      this.yPadGain.gain.setTargetAtTime(0, now, 0.1);
      this.traceGlowGain.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    const fadeIn = Math.min(1, t / 4.0);
    // 168s〜180s+6s にかけて自然で深いリバーブ減衰
    const tailEnv = t >= 168.0
      ? Math.max(0, 1.0 - (t + afterglowSec - 168.0) / 17.0)
      : 1.0;
    const env = fadeIn * tailEnv * tailEnv;

    if (t < 54.0) {
      // Prologue + Act I
      const p = Math.max(0, (t - 12.0) / 42.0);
      this.droneGain.gain.setTargetAtTime(0.45 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime((0.34 - 0.16 * p) * env, now, 0.2);
      this.noiseFilter.frequency.setTargetAtTime(200 + p * 380, now, 0.25);
      this.noiseFilter.Q.setTargetAtTime(0.6 + p * 11.0, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.2);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.2);
    } else if (t < 72.0) {
      // Transition I -> II: 宇宙スケール真空ドロップ
      this.droneGain.gain.setTargetAtTime(0.14 * env, now, 0.25);
      this.noiseGain.gain.setTargetAtTime(0.03 * env, now, 0.25);
      this.noiseFilter.Q.setTargetAtTime(2.0, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.25);
    } else if (t < 82.0) {
      // Ignition: 点としての出会い -> 開花開始
      const p = (t - 72.0) / 10.0;
      this.droneGain.gain.setTargetAtTime((0.18 + 0.30 * p) * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime((0.04 + 0.05 * p) * env, now, 0.2);
      this.yPadGain.gain.setTargetAtTime(0.22 * p * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.2);
    } else if (t < 118.0) {
      // Act II: 広がる関係性・シンフォニッククレッシェンド
      const p = (t - 82.0) / 36.0;
      const swell = Math.sin(p * Math.PI * 0.85 + 0.15);
      this.droneGain.gain.setTargetAtTime(0.50 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime(0.09 * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime((0.22 + 0.38 * swell) * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.15 * p * env, now, 0.3);
    } else if (t < 136.0) {
      // Transition II -> III: 収束と別離
      const p = (t - 118.0) / 18.0;
      this.droneGain.gain.setTargetAtTime(0.45 * env, now, 0.25);
      this.noiseGain.gain.setTargetAtTime((0.08 + 0.06 * p) * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.40 * (1.0 - p * 0.85) * env, now, 0.3);
      this.traceGlowGain.gain.setTargetAtTime((0.15 + 0.22 * p) * env, now, 0.3);
    } else {
      // Act III + Epilogue + Living Afterglow
      const p = Math.min(1.0, (t - 136.0) / 30.0);
      this.droneGain.gain.setTargetAtTime(0.42 * env, now, 0.3);
      this.noiseGain.gain.setTargetAtTime(0.06 * env, now, 0.3);
      this.yPadGain.gain.setTargetAtTime(0.06 * (1.0 - p) * env, now, 0.35);
      this.traceGlowGain.gain.setTargetAtTime(0.38 * env, now, 0.3);
    }

    if (t < 70.0) this.chimeTriggered = false;
    if (!this.chimeTriggered && t >= 73.5 && t < 76.0) {
      this.chimeTriggered = true;
      this._triggerCrystalNote(880.0, 0.0, 4.2, 0.18);
    }

    const step = Math.floor(t * 1.5); // 約0.66秒ごとのゆったりした呼吸ステップ
    if (step !== this.lastNoteStep && t < 174.0) {
      this.lastNoteStep = step;
      if (t >= 26.0 && t < 54.0 && step % 3 === 0) {
        const f = this.scaleFreqs[step % 4];
        this._triggerCrystalNote(f, -0.45, 2.6, 0.11);
      } else if (t >= 78.0 && t < 118.0) {
        const fX = this.scaleFreqs[step % 5];
        const fY = this.scaleFreqs[(step * 3 + 2) % this.scaleFreqs.length] * 1.5;
        if (step % 2 === 0) this._triggerCrystalNote(fX, -0.58, 2.4, 0.13);
        this._triggerCrystalNote(fY, 0.58, 2.1, 0.14);
      } else if (t >= 118.0 && t < 136.0 && step % 2 === 0) {
        const fFade = this.scaleFreqs[(step + 4) % 7] * 1.5;
        this._triggerCrystalNote(fFade, 0.45, 2.8, 0.08);
      } else if (t >= 136.0 && t < 170.0 && step % 2 === 0) {
        const fTrace = this.scaleFreqs[(step + 2) % 6];
        this._triggerCrystalNote(fTrace, -0.15, 3.2, 0.09 * tailEnv);
      }
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  getAudioStream() {
    return this.mediaDest ? this.mediaDest.stream : null;
  }
}
