// Web Audio API によるプロシージャル60秒空間音響エンジン（幕間遷移・時間膨張同期版）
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
    // Dマイナー・ペンタトニック〜リディアン拡張（D, E, F, A, C, D5, E5, A5）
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

    // ステレオ・シマーリバーブ
    const reverb = this._createShimmerReverb();
    this.reverbSend = reverb.input;
    reverb.output.connect(this.masterGain);

    this._setupContinuousLayers();
    this.isInitialized = true;
  }

  _createShimmerReverb() {
    const input = this.ctx.createGain();
    input.gain.value = 0.55;

    const times = [0.13, 0.21, 0.34, 0.55];
    const merger = this.ctx.createGain();
    merger.gain.value = 0.65;

    times.forEach((t, i) => {
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = t;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.5;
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
    // 1. 深宇宙サブベースドローン（D1 = 36.71Hz, D2 = 73.42Hz, A2 = 110Hz）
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

    // 2. エントロピーの川・ノイズ（ピンクノイズ風ループ → バンドパスで結晶化）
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
    this.noiseFilter.frequency.value = 380;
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

    // 4. Act III 共鳴の痕跡（Xの中に永続する黄金の長3度/長9度倍音）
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

  _triggerCrystalNote(freq, panVal, duration = 1.6, vol = 0.16) {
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
    env.gain.exponentialRampToValueAtTime(vol, now + 0.025);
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

  update(t, isPlaying) {
    if (!this.isInitialized) return;
    if (this.ctx.state === "suspended" && isPlaying) {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    if (!isPlaying || this.isMuted) {
      this.droneGain.gain.setTargetAtTime(0, now, 0.08);
      this.noiseGain.gain.setTargetAtTime(0, now, 0.08);
      this.yPadGain.gain.setTargetAtTime(0, now, 0.08);
      this.traceGlowGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const fadeIn = Math.min(1, t / 2.5);
    const fadeOut = t > 56 ? Math.max(0, (60 - t) / 4.0) : 1.0;
    const env = fadeIn * fadeOut;

    // 0-18s: Prologue + Act I
    if (t < 18.0) {
      const p = Math.max(0, (t - 2.0) / 16.0);
      this.droneGain.gain.setTargetAtTime(0.46 * env, now, 0.15);
      this.noiseGain.gain.setTargetAtTime((0.34 - 0.15 * p) * env, now, 0.15);
      this.noiseFilter.frequency.setTargetAtTime(210 + p * 380, now, 0.2);
      this.noiseFilter.Q.setTargetAtTime(0.6 + p * 12.0, now, 0.2);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.15);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.15);
    }
    // 18-24s: Transition I -> II (宇宙スケール真空ドロップ -> 時間膨張ダイブ)
    else if (t < 24.0) {
      const dive = Math.max(0, (t - 21.5) / 2.5);
      this.droneGain.gain.setTargetAtTime((0.16 + 0.34 * dive) * env, now, 0.18);
      this.noiseGain.gain.setTargetAtTime((0.04 + 0.08 * dive) * env, now, 0.18);
      this.noiseFilter.Q.setTargetAtTime(2.5, now, 0.2);
      this.yPadGain.gain.setTargetAtTime(0.16 * dive * env, now, 0.2);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.15);
    }
    // 24-41s: Act II (奇跡としての出会い・クレッシェンド)
    else if (t < 41.0) {
      const p = (t - 24.0) / 17.0;
      const swell = Math.sin(p * Math.PI * 0.85 + 0.15);
      this.droneGain.gain.setTargetAtTime(0.50 * env, now, 0.15);
      this.noiseGain.gain.setTargetAtTime(0.09 * env, now, 0.2);
      this.yPadGain.gain.setTargetAtTime((0.20 + 0.38 * swell) * env, now, 0.22);
      this.traceGlowGain.gain.setTargetAtTime(0.16 * p * env, now, 0.25);
    }
    // 41-46s: Transition II -> III (別離・Yの霧散)
    else if (t < 46.0) {
      const p = (t - 41.0) / 5.0;
      this.droneGain.gain.setTargetAtTime(0.45 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime((0.08 + 0.06 * p) * env, now, 0.2);
      this.yPadGain.gain.setTargetAtTime(0.42 * (1.0 - p * 0.8) * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime((0.16 + 0.20 * p) * env, now, 0.25);
    }
    // 46-60s: Act III + Epilogue (共鳴の痕跡)
    else {
      const p = (t - 46.0) / 14.0;
      this.droneGain.gain.setTargetAtTime(0.44 * env, now, 0.2);
      this.noiseGain.gain.setTargetAtTime(0.07 * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.08 * (1.0 - p) * env, now, 0.3);
      this.traceGlowGain.gain.setTargetAtTime(0.38 * env, now, 0.25);
    }

    // 離散的クリスタル・アルペジオ
    const step = Math.floor(t * 2.0);
    if (step !== this.lastNoteStep) {
      this.lastNoteStep = step;
      if (t >= 6.0 && t < 18.0 && step % 3 === 0) {
        const f = this.scaleFreqs[step % 4];
        this._triggerCrystalNote(f, -0.45, 2.2, 0.11);
      } else if (Math.abs(t - 21.5) < 0.35) {
        // ダイブの瞬間の高音チャイム
        this._triggerCrystalNote(880.0, 0.0, 3.2, 0.18);
      } else if (t >= 24.0 && t < 41.0) {
        const fX = this.scaleFreqs[step % 5];
        const fY = this.scaleFreqs[(step * 3 + 2) % this.scaleFreqs.length] * 1.5;
        if (step % 2 === 0) this._triggerCrystalNote(fX, -0.58, 2.0, 0.14);
        this._triggerCrystalNote(fY, 0.58, 1.8, 0.15);
      } else if (t >= 41.0 && t < 46.0 && step % 2 === 0) {
        const fFade = this.scaleFreqs[(step + 4) % 7] * 1.5;
        this._triggerCrystalNote(fFade, 0.45, 2.6, 0.09);
      } else if (t >= 46.0 && t < 56.5 && step % 2 === 0) {
        const fTrace = this.scaleFreqs[(step + 2) % 6];
        this._triggerCrystalNote(fTrace, -0.15, 2.9, 0.10 * fadeOut);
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
