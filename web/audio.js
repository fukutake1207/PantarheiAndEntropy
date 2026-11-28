// Web Audio API による大聖堂コンボリューション残響・チェロ呼吸・フェルトピアノ音響エンジン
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
    this.impactTriggered = false;
    // Dマイナー・ペンタトニック〜リディアン拡張
    this.scaleFreqs = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0];
  }

  init() {
    if (this.isInitialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.74;

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.ratio.value = 4;

    this.masterGain.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.mediaDest = this.ctx.createMediaStreamDestination();
    compressor.connect(this.mediaDest);

    // 大聖堂アルゴリズム・コンボリューションリバーブ（4.2秒）
    const reverb = this._createCathedralReverb();
    this.reverbSend = reverb.input;
    reverb.output.connect(this.masterGain);

    this._setupContinuousLayers();
    this.isInitialized = true;
  }

  _createCathedralReverb() {
    const sr = this.ctx.sampleRate;
    const length = Math.floor(sr * 4.2);
    const ir = this.ctx.createBuffer(2, length, sr);

    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lpState = 0;
      for (let i = 0; i < length; i++) {
        const t = i / sr;
        // 初期反射（0〜80ms）+ 指数減衰テール + 高域ダンピング
        const early = t < 0.08 ? Math.exp(-t * 25.0) * 0.45 : 0.0;
        const tail = Math.exp(-t * 1.15);
        const raw = (Math.random() * 2 - 1) * (early + tail);
        lpState = lpState * 0.72 + raw * 0.28;
        data[i] = lpState * 0.55;
      }
    }

    const input = this.ctx.createGain();
    input.gain.value = 0.58;

    const convolver = this.ctx.createConvolver();
    convolver.buffer = ir;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.72;

    input.connect(convolver);
    convolver.connect(wetGain);

    return { input, output: wetGain };
  }

  _setupContinuousLayers() {
    // 1. チェロの弓引きフォルマント＋ビブラート付き深宇宙ドローン
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0;

    // 4.8Hz 穏やかなビブラートLFO
    const lfo = this.ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 4.8;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain);
    lfo.start();

    // 240Hz（チェロ胴鳴り）と 680Hz（木の温もり）のデュアル・フォルマント
    const fmt1 = this.ctx.createBiquadFilter();
    fmt1.type = "bandpass";
    fmt1.frequency.value = 240;
    fmt1.Q.value = 1.8;

    const fmt2 = this.ctx.createBiquadFilter();
    fmt2.type = "bandpass";
    fmt2.frequency.value = 680;
    fmt2.Q.value = 2.2;

    [36.71, 73.42, 110.0].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? "sine" : "sawtooth";
      osc.frequency.value = freq;
      if (idx > 0) lfoGain.connect(osc.frequency);

      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.52 : idx === 1 ? 0.24 : 0.12;
      osc.connect(g);
      if (idx === 0) {
        g.connect(this.droneGain);
      } else {
        g.connect(fmt1);
        g.connect(fmt2);
      }
      osc.start();
    });

    const fmtGain = this.ctx.createGain();
    fmtGain.gain.value = 0.75;
    fmt1.connect(fmtGain);
    fmt2.connect(fmtGain);
    fmtGain.connect(this.droneGain);

    this.droneGain.connect(this.masterGain);
    this.droneGain.connect(this.reverbSend);

    // 2. エントロピーの川・ノイズ（バンドパスで結晶化）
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

    // 3. Act II 共鳴パッド（Dmaj9）
    this.yPadGain = this.ctx.createGain();
    this.yPadGain.gain.value = 0.0;
    [146.83, 220.0, 277.18, 329.63, 369.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.detune.value = (i - 2) * 6;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1080;
      const g = this.ctx.createGain();
      g.gain.value = 0.085;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.yPadGain);
      osc.start();
    });
    this.yPadGain.connect(this.masterGain);
    this.yPadGain.connect(this.reverbSend);

    // 4. Act III 共鳴の痕跡（Xの中に永続する黄金の長3度/長9度倍音）
    this.traceGlowGain = this.ctx.createGain();
    this.traceGlowGain.gain.value = 0.0;
    [146.83, 185.0, 293.66, 329.63].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = 0.13;
      osc.connect(g);
      g.connect(this.traceGlowGain);
      osc.start();
    });
    this.traceGlowGain.connect(this.masterGain);
    this.traceGlowGain.connect(this.reverbSend);
  }

  _triggerFeltPiano(freq, panVal, duration = 2.6, vol = 0.13) {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = "triangle";
    osc2.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + duration * 0.8);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(vol, now + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.18;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(env);
    env.connect(pan);
    pan.connect(this.masterGain);
    pan.connect(this.reverbSend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  _triggerGlassHarp(freq, panVal, duration = 1.9, vol = 0.14, cutoffHz = 3200) {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oscHarm = this.ctx.createOscillator();
    osc.type = "sine";
    oscHarm.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    oscHarm.frequency.setValueAtTime(freq * 2.0, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(cutoffHz, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(vol, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.24;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    osc.connect(lp);
    oscHarm.connect(harmGain);
    harmGain.connect(lp);
    lp.connect(env);
    env.connect(pan);
    pan.connect(this.masterGain);
    pan.connect(this.reverbSend);

    osc.start(now);
    oscHarm.start(now);
    osc.stop(now + duration + 0.05);
    oscHarm.stop(now + duration + 0.05);
  }

  _triggerSubImpact() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(92.0, now);
    sub.frequency.exponentialRampToValueAtTime(36.71, now + 1.6);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.42, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    sub.connect(env);
    env.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 3.3);

    this._triggerGlassHarp(880.0, 0.0, 4.4, 0.16, 4000);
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
    const tailEnv = t >= 168.0
      ? Math.max(0, 1.0 - (t + afterglowSec - 168.0) / 17.0)
      : 1.0;
    const env = fadeIn * tailEnv * tailEnv;

    if (t < 54.0) {
      const p = Math.max(0, (t - 12.0) / 42.0);
      this.droneGain.gain.setTargetAtTime(0.45 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime((0.32 - 0.15 * p) * env, now, 0.2);
      this.noiseFilter.frequency.setTargetAtTime(200 + p * 380, now, 0.25);
      this.noiseFilter.Q.setTargetAtTime(0.6 + p * 11.0, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.2);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.2);
    } else if (t < 72.0) {
      this.droneGain.gain.setTargetAtTime(0.14 * env, now, 0.25);
      this.noiseGain.gain.setTargetAtTime(0.03 * env, now, 0.25);
      this.noiseFilter.Q.setTargetAtTime(2.0, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.25);
    } else if (t < 82.0) {
      const p = (t - 72.0) / 10.0;
      this.droneGain.gain.setTargetAtTime((0.18 + 0.30 * p) * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime((0.04 + 0.05 * p) * env, now, 0.2);
      this.yPadGain.gain.setTargetAtTime(0.22 * p * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.2);
    } else if (t < 118.0) {
      const p = (t - 82.0) / 36.0;
      const swell = Math.sin(p * Math.PI * 0.85 + 0.15);
      this.droneGain.gain.setTargetAtTime(0.50 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime(0.09 * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime((0.22 + 0.38 * swell) * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.15 * p * env, now, 0.3);
    } else if (t < 136.0) {
      const p = (t - 118.0) / 18.0;
      this.droneGain.gain.setTargetAtTime(0.45 * env, now, 0.25);
      this.noiseGain.gain.setTargetAtTime((0.08 + 0.06 * p) * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.40 * (1.0 - p * 0.85) * env, now, 0.3);
      this.traceGlowGain.gain.setTargetAtTime((0.15 + 0.22 * p) * env, now, 0.3);
    } else {
      const p = Math.min(1.0, (t - 136.0) / 30.0);
      this.droneGain.gain.setTargetAtTime(0.42 * env, now, 0.3);
      this.noiseGain.gain.setTargetAtTime(0.06 * env, now, 0.3);
      this.yPadGain.gain.setTargetAtTime(0.06 * (1.0 - p) * env, now, 0.35);
      this.traceGlowGain.gain.setTargetAtTime(0.38 * env, now, 0.3);
    }

    if (t < 70.0) this.impactTriggered = false;
    if (!this.impactTriggered && t >= 73.5 && t < 76.0) {
      this.impactTriggered = true;
      this._triggerSubImpact();
    }

    const step = Math.floor(t * 1.5);
    if (step !== this.lastNoteStep && t < 174.0) {
      this.lastNoteStep = step;
      if (t >= 26.0 && t < 54.0 && step % 3 === 0) {
        this._triggerFeltPiano(this.scaleFreqs[step % 4], -0.42, 2.8, 0.12);
      } else if (t >= 78.0 && t < 118.0) {
        const fX = this.scaleFreqs[step % 5];
        const fY = this.scaleFreqs[(step * 3 + 2) % this.scaleFreqs.length] * 1.5;
        if (step % 2 === 0) this._triggerFeltPiano(fX, -0.55, 2.5, 0.13);
        this._triggerGlassHarp(fY, 0.55, 2.0, 0.13, 3200);
      } else if (t >= 118.0 && t < 136.0 && step % 2 === 0) {
        // 別離の距離減衰：LPFが閉じながら右遠方へ消えていく
        const p = (t - 118.0) / 18.0;
        const fFade = this.scaleFreqs[(step + 4) % 7] * 1.5;
        this._triggerGlassHarp(fFade, 0.45 + 0.43 * p, 2.6, 0.10 * (1.0 - 0.6 * p), 2800 - 2320 * p);
      } else if (t >= 136.0 && t < 170.0 && step % 2 === 0) {
        const fTrace = this.scaleFreqs[(step + 2) % 6];
        this._triggerFeltPiano(fTrace, -0.15, 3.2, 0.10 * tailEnv);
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
