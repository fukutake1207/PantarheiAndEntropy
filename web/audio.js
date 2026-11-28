// Web Audio API によるプロシージャル60秒空間音響エンジン
export class ProceduralAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.mediaDest = null;
    this.isInitialized = false;
    this.isMuted = false;

    // 連続パラメータ制御用ノード
    this.droneGain = null;
    this.noiseGain = null;
    this.noiseFilter = null;
    this.xHarmonicGain = null;
    this.yPadGain = null;
    this.traceGlowGain = null;

    // アルペジオ・ノートスケジューラ
    this.lastNoteStep = -1;
    // Dマイナー・ペンタトニック〜リディアン拡張（D, E, F, A, C, G#, B）
    this.scaleFreqs = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0];
  }

  init() {
    if (this.isInitialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.72;

    // コンプレッサーでクリッピング防止
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.ratio.value = 4;

    this.masterGain.connect(compressor);
    compressor.connect(this.ctx.destination);

    // WebM録画用のMediaStreamDestination
    this.mediaDest = this.ctx.createMediaStreamDestination();
    compressor.connect(this.mediaDest);

    // 簡易ステレオリバーブ（フィードバックディレイネットワーク）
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
      fb.gain.value = 0.48;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 3400 - i * 400;
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = i % 2 === 0 ? -0.6 : 0.6;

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
    // 1. 深宇宙サブベースドローン（D1 = 36.71Hz, D2 = 73.42Hz）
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

    // 2. エントロピー・ノイズ（ピンクノイズ風ループ → バンドパスで結晶化）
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
    this.noiseFilter.frequency.value = 420;
    this.noiseFilter.Q.value = 0.8;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.0;

    noiseSrc.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.masterGain);
    this.noiseGain.connect(this.reverbSend);
    noiseSrc.start();

    // 3. Act II 共鳴パッド（Dmaj9 / F# / A / E）
    this.yPadGain = this.ctx.createGain();
    this.yPadGain.gain.value = 0.0;
    [146.83, 220.0, 277.18, 329.63, 369.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.detune.value = (i - 2) * 6;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1100;
      const g = this.ctx.createGain();
      g.gain.value = 0.09;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.yPadGain);
      osc.start();
    });
    this.yPadGain.connect(this.masterGain);
    this.yPadGain.connect(this.reverbSend);

    // 4. Act III 共鳴の痕跡（Xの中に残る黄金の長3度/長9度倍音）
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
    harmGain.gain.value = 0.25;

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

    // 全体エンベロープ（フェードイン/アウト）
    const fadeIn = Math.min(1, t / 2.5);
    const fadeOut = t > 56 ? Math.max(0, (60 - t) / 4.0) : 1.0;
    const env = fadeIn * fadeOut;

    // ドローンは全編を通して基盤を支える
    this.droneGain.gain.setTargetAtTime(0.48 * env, now, 0.15);

    // Act I (0-20s): エントロピーノイズが徐々に共鳴（Q値上昇・周波数収束）
    if (t < 20) {
      const p = Math.max(0, (t - 2) / 18);
      this.noiseGain.gain.setTargetAtTime((0.32 - 0.14 * p) * env, now, 0.15);
      this.noiseFilter.frequency.setTargetAtTime(220 + p * 360, now, 0.2);
      this.noiseFilter.Q.setTargetAtTime(0.6 + p * 12.0, now, 0.2);
      this.yPadGain.gain.setTargetAtTime(0.0, now, 0.2);
      this.traceGlowGain.gain.setTargetAtTime(0.0, now, 0.2);
    }
    // Act II (20-42s): 出会いのクレッシェンドと2声対位法
    else if (t < 42) {
      const p = (t - 20) / 22;
      const encounterCurve = Math.sin(p * Math.PI);
      this.noiseGain.gain.setTargetAtTime(0.1 * env, now, 0.2);
      this.yPadGain.gain.setTargetAtTime((0.12 + 0.42 * encounterCurve) * env, now, 0.25);
      this.traceGlowGain.gain.setTargetAtTime(0.18 * p * env, now, 0.25);
    }
    // Act III (42-60s): Yが去り、痕跡の温かい倍音が残る
    else {
      const p = (t - 42) / 18;
      this.noiseGain.gain.setTargetAtTime(0.06 * env, now, 0.25);
      this.yPadGain.gain.setTargetAtTime(0.32 * (1 - p * 0.85) * env, now, 0.3);
      this.traceGlowGain.gain.setTargetAtTime(0.36 * env, now, 0.3);
    }

    // 離散的なクリスタル・アルペジオ（0.5秒ステップ）
    const step = Math.floor(t * 2.0);
    if (step !== this.lastNoteStep) {
      this.lastNoteStep = step;
      if (t >= 6 && t < 20 && step % 3 === 0) {
        // Act I: Xの孤高なシアン声部（左寄り）
        const f = this.scaleFreqs[step % 4];
        this._triggerCrystalNote(f, -0.45, 2.2, 0.11);
      } else if (t >= 21 && t < 42) {
        // Act II: X（左）とY（右）の2声対位法
        const fX = this.scaleFreqs[step % 5];
        const fY = this.scaleFreqs[(step * 3 + 2) % this.scaleFreqs.length] * 1.5;
        if (step % 2 === 0) this._triggerCrystalNote(fX, -0.55, 2.0, 0.14);
        this._triggerCrystalNote(fY, 0.55, 1.8, 0.15);
      } else if (t >= 42 && t < 56 && step % 2 === 0) {
        // Act III: Xの中に残ったYのモチーフ（中央へ収束）
        const fTrace = this.scaleFreqs[(step + 2) % 6];
        this._triggerCrystalNote(fTrace, -0.15, 2.8, 0.10 * fadeOut);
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
