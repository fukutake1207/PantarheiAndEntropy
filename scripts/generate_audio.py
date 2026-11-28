"""
Panta rhei & Entropy — 数式連動プロシージャル60秒ステレオ音響ジェネレーター
NumPy / SciPy を用いて以下の物理量を音色・倍音・定位・空間残響へマッピングする:
  - Act I  (0-20s) : dS_local/dt <= 0 に伴うノイズの結晶化とシアン渦Xの立ち上がり
  - Act II (20-42s): 相互情報量 I(X;Y) > 0 によるX/Y 2声対位法と共鳴パッドのクレッシェンド
  - Act III(42-60s): Yの霧散と、Xの内部に永続する共鳴の痕跡（長3度・長9度倍音）
"""

import os
import subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

SAMPLE_RATE = 44100
DURATION = 60.0


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def add_stereo_delay(sig: np.ndarray, sr: int) -> np.ndarray:
    """マルチタップ・シマー風ステレオ残響を付加する。"""
    out = sig.copy()
    taps = [(0.14, 0.34, 0.20), (0.23, 0.22, 0.38), (0.37, 0.28, 0.16), (0.53, 0.14, 0.26)]
    for delay_sec, g_l, g_r in taps:
        d = int(delay_sec * sr)
        if d < len(sig):
            out[d:, 0] += sig[:-d, 1] * g_l
            out[d:, 1] += sig[:-d, 0] * g_r
    return out


def synth_note(t_arr: np.ndarray, onset: float, freq: float, dur: float, amp: float) -> np.ndarray:
    """クリスタル・ハープ / ベル風の減衰正弦波＋2倍音を生成する。"""
    mask = (t_arr >= onset) & (t_arr < onset + dur)
    out = np.zeros_like(t_arr)
    if not np.any(mask):
        return out
    dt = t_arr[mask] - onset
    env = (1.0 - np.exp(-dt / 0.015)) * np.exp(-dt / (dur * 0.38))
    wave = np.sin(2.0 * np.pi * freq * dt) + 0.24 * np.sin(2.0 * np.pi * (freq * 2.0) * dt) * np.exp(-dt * 2.5)
    out[mask] = wave * env * amp
    return out


def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root_dir, "assets", "audio")
    os.makedirs(out_dir, exist_ok=True)
    wav_path = os.path.join(out_dir, "panta_rhei_ost.wav")
    mp3_path = os.path.join(out_dir, "panta_rhei_ost.mp3")

    n_samples = int(SAMPLE_RATE * DURATION)
    t = np.linspace(0.0, DURATION, n_samples, endpoint=False, dtype=np.float64)

    # 時間関数（3幕エンベロープ）
    master_env = smoothstep(0.0, 2.5, t) * (1.0 - smoothstep(55.5, 60.0, t))
    order_x = smoothstep(2.0, 18.0, t)
    encounter = smoothstep(20.0, 30.0, t) * (1.0 - smoothstep(37.0, 43.0, t))
    trace = smoothstep(32.0, 44.0, t)

    # 1. 深宇宙サブベースドローン（D1=36.71Hz, D2=73.42Hz, A2=110Hz）
    drone = (
        0.38 * np.sin(2.0 * np.pi * 36.71 * t)
        + 0.18 * np.sin(2.0 * np.pi * 73.42 * t)
        + 0.08 * np.sin(2.0 * np.pi * 110.0 * t + 0.3 * np.sin(0.2 * t))
    ) * (0.45 + 0.55 * order_x)

    stereo = np.zeros((n_samples, 2), dtype=np.float64)
    stereo[:, 0] += drone
    stereo[:, 1] += drone

    # 2. エントロピー・ノイズ（Act Iでバンドパス収束）
    rng = np.random.default_rng(1207)
    white = rng.standard_normal(n_samples)
    b_lp, a_lp = signal.butter(2, 1200.0 / (SAMPLE_RATE * 0.5), btype="low")
    pink_like = signal.lfilter(b_lp, a_lp, white)
    b_bp, a_bp = signal.butter(2, [180.0 / (SAMPLE_RATE * 0.5), 620.0 / (SAMPLE_RATE * 0.5)], btype="band")
    resonant_noise = signal.lfilter(b_bp, a_bp, white)
    noise_mix = (pink_like * (1.0 - order_x) * 0.22 + resonant_noise * order_x * 0.14) * (1.0 - 0.6 * trace)
    stereo[:, 0] += noise_mix * 0.95
    stereo[:, 1] += noise_mix * 1.05

    # 3. Act II 共鳴オーケストラ・パッド（Dmaj9）
    pad_freqs = [146.83, 220.0, 277.18, 329.63, 369.99]
    pad_l = np.zeros(n_samples, dtype=np.float64)
    pad_r = np.zeros(n_samples, dtype=np.float64)
    for i, f in enumerate(pad_freqs):
        det = 1.0 + (i - 2) * 0.0018
        w1 = np.sin(2.0 * np.pi * f * det * t)
        w2 = np.sin(2.0 * np.pi * (f * 2.0) * t) * 0.18
        pan = (i / (len(pad_freqs) - 1))  # 0..1
        pad_l += (w1 + w2) * (1.0 - pan * 0.6)
        pad_r += (w1 + w2) * (0.4 + pan * 0.6)
    pad_env = 0.08 * encounter + 0.03 * trace * (1.0 - smoothstep(46.0, 58.0, t))
    stereo[:, 0] += pad_l * pad_env
    stereo[:, 1] += pad_r * pad_env

    # 4. Act III 共鳴の痕跡（Xの中に永続する温かい長3度・長9度倍音）
    trace_wave = (
        0.11 * np.sin(2.0 * np.pi * 146.83 * t)
        + 0.08 * np.sin(2.0 * np.pi * 185.00 * t)
        + 0.07 * np.sin(2.0 * np.pi * 329.63 * t)
    ) * trace
    stereo[:, 0] += trace_wave
    stereo[:, 1] += trace_wave

    # 5. 離散的クリスタル・アルペジオ（X声部=左、Y声部=右、痕跡=中央）
    scale = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0]
    for step in range(12, 112):
        onset = step * 0.5
        if 6.0 <= onset < 20.0 and step % 3 == 0:
            note = synth_note(t, onset, scale[step % 4], 2.2, 0.11)
            stereo[:, 0] += note * 0.85
            stereo[:, 1] += note * 0.35
        elif 21.0 <= onset < 42.0:
            if step % 2 == 0:
                nx = synth_note(t, onset, scale[step % 5], 2.0, 0.12)
                stereo[:, 0] += nx * 0.88
                stereo[:, 1] += nx * 0.32
            ny = synth_note(t, onset, scale[(step * 3 + 2) % len(scale)] * 1.5, 1.8, 0.13)
            stereo[:, 0] += ny * 0.32
            stereo[:, 1] += ny * 0.88
        elif 42.0 <= onset < 56.0 and step % 2 == 0:
            nt = synth_note(t, onset, scale[(step + 2) % 6], 2.8, 0.09)
            stereo[:, 0] += nt * 0.65
            stereo[:, 1] += nt * 0.55

    # リバーブ＆マスターエンベロープ＆ノーマライズ
    stereo = add_stereo_delay(stereo, SAMPLE_RATE)
    stereo *= master_env[:, None]

    peak = float(np.max(np.abs(stereo)))
    if peak > 0:
        stereo = stereo / peak * 0.88
    stereo = np.tanh(stereo * 1.15) * 0.92

    pcm16 = (np.clip(stereo, -1.0, 1.0) * 32767.0).astype(np.int16)
    wavfile.write(wav_path, SAMPLE_RATE, pcm16)
    print(f"Generated WAV: {wav_path} (peak={peak:.4f}, samples={n_samples})")

    subprocess.run(
        ["ffmpeg", "-y", "-i", wav_path, "-codec:a", "libmp3lame", "-b:a", "192k", mp3_path],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Encoded MP3: {mp3_path}")


if __name__ == "__main__":
    main()
