// Web Audio API による大聖堂コンボリューション残響・チェロ呼吸・フェルトピアノ音響エンジン
// （自前RMS正規化・ブリックウォールリミッター・シーク時ソフトフェード対応）
export class ProceduralAudioEngine {
  constructor() {
    this.ctx = null;
    this.mixBus = null;
    this.playFadeGain = null;
    this.userGain = null;
    this.analyser = null;
    this.analyserBuf = null;
    this.mediaDest = null;

    this.isInitialized = false;
    this.isMuted = false;
    this.userVolume = 0.45;
    this.wasAudible = false;

    this.sourceMode = "synth"; // "synth" | "master"
    this.masterBuffer = null;
    this.masterSource = null;
    this.masterTrackGain = null;
    this.masterPlaying = false;

    this.subGain = null;
    this.droneGain = null;
    this.noiseGain = null;
    this.noiseFilter = null;
    this.yPadGain = null;
    this.traceGlowGain = null;
    this.reverbSend = null;

    this.lastNoteStep = -1;
    this.impactTriggered = false;
    this.seekGraceUntil = 0;

    // Dマイナー・ペンタトニック〜リディアン拡張
    this.scaleFreqs = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0];
  }

  init() {
    if (this.isInitialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    // 信号経路: mixBus -> playFadeGain -> userGain -> limiter -> analyser -> destination / mediaDest
    this.mixBus = this.ctx.createGain();
    this.mixBus.gain.value = 1.0;

    this.playFadeGain = this.ctx.createGain();
    this.playFadeGain.gain.value = 0.0;

    this.masterTrackGain = this.ctx.createGain();
    this.masterTrackGain.gain.value = 0.0;
    this.masterTrackGain.connect(this.playFadeGain);

    this.userGain = this.ctx.createGain();
    this.userGain.gain.value = this.isMuted ? 0.0 : this.userVolume;

    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyserBuf = new Float32Array(this.analyser.fftSize);

    this.mixBus.connect(this.playFadeGain);
    this.playFadeGain.connect(this.userGain);
    this.userGain.connect(limiter);
    limiter.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.mediaDest = this.ctx.createMediaStreamDestination();
    this.analyser.connect(this.mediaDest);

    // 大聖堂コンボリューションリバーブ（convolver.normalize = false で自前RMS正規化）
    const reverb = this._createCathedralReverb();
    this.reverbSend = reverb.input;
    reverb.output.connect(this.mixBus);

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
      let sumSq = 0;
      for (let i = 0; i < length; i++) {
        const t = i / sr;
        const early = t < 0.08 ? Math.exp(-t * 25.0) * 0.45 : 0.0;
        const tail = Math.exp(-t * 1.15);
        const raw = (Math.random() * 2 - 1) * (early + tail);
        lpState = lpState * 0.72 + raw * 0.28;
        data[i] = lpState;
        sumSq += lpState * lpState;
      }
      const norm = Math.sqrt(sumSq) || 1.0;
      const scale = 1.0 / (norm * 2.6);
      for (let i = 0; i < length; i++) {
        data[i] *= scale;
      }
    }

    const input = this.ctx.createGain();
    input.gain.value = 0.28;

    const convolver = this.ctx.createConvolver();
    convolver.normalize = false;
    convolver.buffer = ir;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.36;

    input.connect(convolver);
    convolver.connect(wetGain);

    return { input, output: wetGain };
  }

  _setupContinuousLayers() {
    // 1a. サブベース（36.71Hz：ドライのみへ接続しリバーブ濁りを防ぐ）
    this.subGain = this.ctx.createGain();
    this.subGain.gain.value = 0.0;
    const subOsc = this.ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.value = 36.71;
    const subTrim = this.ctx.createGain();
    subTrim.gain.value = 0.45;
    subOsc.connect(subTrim);
    subTrim.connect(this.subGain);
    this.subGain.connect(this.mixBus);
    subOsc.start();

    // 1b. チェロの弓引きフォルマント＋ビブラート付き中高域ドローン
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0;

    const lfo = this.ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 4.8;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain);
    lfo.start();

    const fmt1 = this.ctx.createBiquadFilter();
    fmt1.type = "bandpass";
    fmt1.frequency.value = 240;
    fmt1.Q.value = 1.8;

    const fmt2 = this.ctx.createBiquadFilter();
    fmt2.type = "bandpass";
    fmt2.frequency.value = 680;
    fmt2.Q.value = 2.2;

    [73.42, 110.0].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      lfoGain.connect(osc.frequency);

      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.24 : 0.12;
      osc.connect(g);
      g.connect(fmt1);
      g.connect(fmt2);
      osc.start();
    });

    const fmtGain = this.ctx.createGain();
    fmtGain.gain.value = 0.65;
    fmt1.connect(fmtGain);
    fmt2.connect(fmtGain);
    fmtGain.connect(this.droneGain);

    this.droneGain.connect(this.mixBus);
    this.droneGain.connect(this.reverbSend);

    // 2. エントロピーの川・ノイズ（Q上限4.2に抑えて共振暴走を防止）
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
    this.noiseGain.connect(this.mixBus);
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
      g.gain.value = 0.055;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.yPadGain);
      osc.start();
    });
    this.yPadGain.connect(this.mixBus);
    this.yPadGain.connect(this.reverbSend);

    // 4. Act III 共鳴の痕跡
    this.traceGlowGain = this.ctx.createGain();
    this.traceGlowGain.gain.value = 0.0;
    [146.83, 185.0, 293.66, 329.63].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = 0.08;
      osc.connect(g);
      g.connect(this.traceGlowGain);
      osc.start();
    });
    this.traceGlowGain.connect(this.mixBus);
    this.traceGlowGain.connect(this.reverbSend);
  }

  _triggerFeltPiano(freq, panVal, duration = 2.6, vol = 0.09) {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;
    if (now < this.seekGraceUntil) return;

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
    pan.connect(this.playFadeGain);
    pan.connect(this.reverbSend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  _triggerGlassHarp(freq, panVal, duration = 1.9, vol = 0.09, cutoffHz = 3200) {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;
    if (now < this.seekGraceUntil) return;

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
    harmGain.gain.value = 0.22;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    osc.connect(lp);
    oscHarm.connect(harmGain);
    harmGain.connect(lp);
    lp.connect(env);
    env.connect(pan);
    pan.connect(this.playFadeGain);
    pan.connect(this.reverbSend);

    osc.start(now);
    oscHarm.start(now);
    osc.stop(now + duration + 0.05);
    oscHarm.stop(now + duration + 0.05);
  }

  _triggerSubImpact() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;
    if (now < this.seekGraceUntil) return;

    const sub = this.ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(92.0, now);
    sub.frequency.exponentialRampToValueAtTime(36.71, now + 1.6);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.20, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);

    sub.connect(env);
    env.connect(this.playFadeGain);
    sub.start(now);
    sub.stop(now + 3.1);

    this._triggerGlassHarp(880.0, 0.0, 4.2, 0.10, 4000);
  }

  onSeek(t) {
    this.lastNoteStep = Math.floor(t * 1.5);
    this.impactTriggered = t >= 73.5;
    if (this.sourceMode === "master") {
      this._stopMasterSource();
    }
    if (this.isInitialized) {
      const now = this.ctx.currentTime;
      this.seekGraceUntil = now + 0.35;
      // 再開時と同様に穏やかなソフトフェードを準備
      this.playFadeGain.gain.setTargetAtTime(0.0, now, 0.04);
      this.wasAudible = false;
    }
  }

  _stopMasterSource() {
    if (this.masterSource) {
      try { this.masterSource.stop(); } catch (_) {}
      try { this.masterSource.disconnect(); } catch (_) {}
      this.masterSource = null;
    }
    this.masterPlaying = false;
  }

  _startMasterSource(offsetSec) {
    this._stopMasterSource();
    if (!this.masterBuffer || !this.isInitialized) return;
    const clamped = Math.max(0, Math.min(this.masterBuffer.duration - 0.05, offsetSec));
    const src = this.ctx.createBufferSource();
    src.buffer = this.masterBuffer;
    src.connect(this.masterTrackGain);
    src.start(0, clamped);
    this.masterSource = src;
    this.masterPlaying = true;
  }

  async loadMasterFile(fileOrUrl) {
    this.init();
    try {
      let arrayBuf;
      if (typeof fileOrUrl === "string") {
        const res = await fetch(fileOrUrl);
        if (!res.ok) return false;
        arrayBuf = await res.arrayBuffer();
      } else {
        arrayBuf = await fileOrUrl.arrayBuffer();
      }
      this.masterBuffer = await this.ctx.decodeAudioData(arrayBuf);
      this.setSourceMode("master");
      return true;
    } catch (_) {
      return false;
    }
  }

  setSourceMode(mode) {
    if (mode === "master" && !this.masterBuffer) return false;
    this.sourceMode = mode;
    if (mode !== "master") {
      this._stopMasterSource();
    }
    return true;
  }

  setVolume(v) {
    this.userVolume = Math.max(0.0, Math.min(1.0, v));
    if (this.isInitialized) {
      const now = this.ctx.currentTime;
      this.userGain.gain.setTargetAtTime(this.isMuted ? 0.0 : this.userVolume, now, 0.04);
    }
  }

  getPeakLevel() {
    if (!this.isInitialized || !this.analyser) return 0.0;
    this.analyser.getFloatTimeDomainData(this.analyserBuf);
    let peak = 0.0;
    for (let i = 0; i < this.analyserBuf.length; i++) {
      const a = Math.abs(this.analyserBuf[i]);
      if (a > peak) peak = a;
    }
    return peak;
  }

  update(t, isPlaying, afterglowSec = 0) {
    if (!this.isInitialized) return;
    if (this.ctx.state === "suspended" && (isPlaying || afterglowSec > 0)) {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const isAudible = (isPlaying || afterglowSec > 0) && !this.isMuted;

    if (!isAudible) {
      this.wasAudible = false;
      this._stopMasterSource();
      this.playFadeGain.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }

    if (!this.wasAudible) {
      this.wasAudible = true;
      // 一時停止・シーク後の再開は 0.7秒のソフトフェードインで急上昇を防止
      this.playFadeGain.gain.setTargetAtTime(1.0, now, 0.24);
    }

    if (this.sourceMode === "master" && this.masterBuffer) {
      this.subGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.droneGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.noiseGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.masterTrackGain.gain.setTargetAtTime(1.0, now, 0.08);
      const pos = t + afterglowSec;
      if (!this.masterPlaying && pos < this.masterBuffer.duration - 0.1) {
        this._startMasterSource(pos);
      }
      return;
    }

    if (this.masterPlaying) this._stopMasterSource();
    this.masterTrackGain.gain.setTargetAtTime(0.0, now, 0.08);

    const fadeIn = Math.min(1, t / 4.0);
    const tailEnv = t >= 168.0
      ? Math.max(0, 1.0 - (t + afterglowSec - 168.0) / 17.0)
      : 1.0;
    const env = fadeIn * tailEnv * tailEnv;

    if (t < 54.0) {
      const p = Math.max(0, (t - 12.0) / 42.0);
      this.subGain.gain.setTargetAtTime(0.24 * env, now, 0.2);
      this.droneGain.gain.setTargetAtTime(0.22 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime((0.13 - 0.06 * p) * env, now, 0.2);
      this.noiseFilter.frequency.setTargetAtTime(200 + p * 360, now, 0.25);
      this.noiseFilter.Q.setTargetAtTime(0.7 + p * 3.5, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.2);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.2);
    } else if (t < 72.0) {
      this.subGain.gain.setTargetAtTime(0.08 * env, now, 0.25);
      this.droneGain.gain.setTargetAtTime(0.07 * env, now, 0.25);
      this.noiseGain.gain.setTargetAtTime(0.02 * env, now, 0.25);
      this.noiseFilter.Q.setTargetAtTime(1.8, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.25);
    } else if (t < 82.0) {
      const p = (t - 72.0) / 10.0;
      this.subGain.gain.setTargetAtTime((0.10 + 0.14 * p) * env, now, 0.2);
      this.droneGain.gain.setTargetAtTime((0.09 + 0.14 * p) * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime((0.02 + 0.03 * p) * env, now, 0.2);
      this.yPadGain.gain.setTargetAtTime(0.10 * p * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.2);
    } else if (t < 118.0) {
      const p = (t - 82.0) / 36.0;
      const swell = Math.sin(p * Math.PI * 0.85 + 0.15);
      this.subGain.gain.setTargetAtTime(0.24 * env, now, 0.2);
      this.droneGain.gain.setTargetAtTime(0.24 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime(0.04 * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime((0.10 + 0.10 * swell) * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.08 * p * env, now, 0.3);
    } else if (t < 136.0) {
      const p = (t - 118.0) / 18.0;
      this.subGain.gain.setTargetAtTime(0.22 * env, now, 0.25);
      this.droneGain.gain.setTargetAtTime(0.21 * env, now, 0.25);
      this.noiseGain.gain.setTargetAtTime((0.04 + 0.03 * p) * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.16 * (1.0 - p * 0.85) * env, now, 0.3);
      this.traceGlowGain.gain.setTargetAtTime((0.08 + 0.08 * p) * env, now, 0.3);
    } else {
      const p = Math.min(1.0, (t - 136.0) / 30.0);
      this.subGain.gain.setTargetAtTime(0.20 * env, now, 0.3);
      this.droneGain.gain.setTargetAtTime(0.19 * env, now, 0.3);
      this.noiseGain.gain.setTargetAtTime(0.03 * env, now, 0.3);
      this.yPadGain.gain.setTargetAtTime(0.03 * (1.0 - p) * env, now, 0.35);
      this.traceGlowGain.gain.setTargetAtTime(0.16 * env, now, 0.3);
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
        this._triggerFeltPiano(this.scaleFreqs[step % 4], -0.42, 2.8, 0.085);
      } else if (t >= 78.0 && t < 118.0) {
        const fX = this.scaleFreqs[step % 5];
        const fY = this.scaleFreqs[(step * 3 + 2) % this.scaleFreqs.length] * 1.5;
        if (step % 2 === 0) this._triggerFeltPiano(fX, -0.55, 2.5, 0.09);
        this._triggerGlassHarp(fY, 0.55, 2.0, 0.085, 3200);
      } else if (t >= 118.0 && t < 136.0 && step % 2 === 0) {
        const p = (t - 118.0) / 18.0;
        const fFade = this.scaleFreqs[(step + 4) % 7] * 1.5;
        this._triggerGlassHarp(fFade, 0.45 + 0.43 * p, 2.6, 0.065 * (1.0 - 0.6 * p), 2800 - 2320 * p);
      } else if (t >= 136.0 && t < 170.0 && step % 2 === 0) {
        const fTrace = this.scaleFreqs[(step + 2) % 6];
        this._triggerFeltPiano(fTrace, -0.15, 3.2, 0.075 * tailEnv);
      }
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isInitialized) {
      const now = this.ctx.currentTime;
      this.userGain.gain.setTargetAtTime(this.isMuted ? 0.0 : this.userVolume, now, 0.04);
    }
    return this.isMuted;
  }

  getAudioStream() {
    return this.mediaDest ? this.mediaDest.stream : null;
  }
}
