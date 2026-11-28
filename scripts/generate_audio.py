"""
Panta rhei & Entropy — 数式連動プロシージャル180秒ステレオ音響ジェネレーター
（チェロ倍音ドローン・73.5s サブインパクト・別離の距離減衰対応）
"""

import os
import subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

SAMPLE_RATE = 44100
DURATION = 180.0


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def add_stereo_delay(sig: np.ndarray, sr: int) -> np.ndarray:
    out = sig.copy()
    taps = [(0.15, 0.34, 0.20), (0.24, 0.22, 0.38), (0.39, 0.28, 0.16), (0.63, 0.15, 0.27)]
    for delay_sec, g_l, g_r in taps:
        d = int(delay_sec * sr)
        if d < len(sig):
            out[d:, 0] += sig[:-d, 1] * g_l
            out[d:, 1] += sig[:-d, 0] * g_r
    return out


def add_synth_note(stereo: np.ndarray, sr: int, onset: float, freq: float, dur: float, amp: float, pan_l: float, pan_r: float, harm_ratio: float = 0.24):
    i0 = max(0, int(onset * sr))
    i1 = min(len(stereo), int((onset + dur) * sr))
    if i1 <= i0:
        return
    dt = np.arange(i1 - i0, dtype=np.float64) / sr
    env = (1.0 - np.exp(-dt / 0.022)) * np.exp(-dt / (dur * 0.38))
    wave = (np.sin(2.0 * np.pi * freq * dt) + harm_ratio * np.sin(2.0 * np.pi * (freq * 2.0) * dt) * np.exp(-dt * 2.5)) * env * amp
    stereo[i0:i1, 0] += wave * pan_l
    stereo[i0:i1, 1] += wave * pan_r


def add_sub_impact(stereo: np.ndarray, sr: int, onset: float):
    i0 = max(0, int(onset * sr))
    i1 = min(len(stereo), int((onset + 3.2) * sr))
    if i1 <= i0:
        return
    dt = np.arange(i1 - i0, dtype=np.float64) / sr
    freq = 36.71 + (92.0 - 36.71) * np.exp(-dt * 2.2)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    env = (1.0 - np.exp(-dt / 0.025)) * np.exp(-dt / 1.1)
    wave = np.sin(phase) * env * 0.42
    stereo[i0:i1, 0] += wave
    stereo[i0:i1, 1] += wave


def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root_dir, "assets", "audio")
    os.makedirs(out_dir, exist_ok=True)
    wav_path = os.path.join(out_dir, "panta_rhei_ost.wav")
    mp3_path = os.path.join(out_dir, "panta_rhei_ost.mp3")

    n_samples = int(SAMPLE_RATE * DURATION)
    t = np.linspace(0.0, DURATION, n_samples, endpoint=False, dtype=np.float64)

    master_env = smoothstep(0.0, 4.0, t) * (1.0 - smoothstep(168.0, 180.0, t)) ** 1.6
    order_x = smoothstep(14.0, 42.0, t)
    vac_drop = 1.0 - 0.72 * (smoothstep(53.0, 58.0, t) * (1.0 - smoothstep(72.0, 78.0, t)))
    rel_size = smoothstep(74.0, 102.0, t) * (1.0 - smoothstep(108.0, 128.0, t))
    trace = smoothstep(96.0, 134.0, t)

    # チェロ的ビブラートと温かい倍音を含むドローン
    vib = 0.35 * np.sin(2.0 * np.pi * 4.8 * t)
    drone = (
        0.38 * np.sin(2.0 * np.pi * 36.71 * t)
        + 0.18 * np.sin(2.0 * np.pi * (73.42 + vib) * t)
        + 0.09 * np.sin(2.0 * np.pi * (146.83 + vib) * t)
        + 0.08 * np.sin(2.0 * np.pi * 110.0 * t + 0.3 * np.sin(0.15 * t))
    ) * (0.42 + 0.58 * order_x) * vac_drop

    stereo = np.zeros((n_samples, 2), dtype=np.float64)
    stereo[:, 0] += drone
    stereo[:, 1] += drone

    rng = np.random.default_rng(1207)
    white = rng.standard_normal(n_samples)
    b_lp, a_lp = signal.butter(2, 1100.0 / (SAMPLE_RATE * 0.5), btype="low")
    pink_like = signal.lfilter(b_lp, a_lp, white)
    b_bp, a_bp = signal.butter(2, [180.0 / (SAMPLE_RATE * 0.5), 620.0 / (SAMPLE_RATE * 0.5)], btype="band")
    resonant_noise = signal.lfilter(b_bp, a_bp, white)
    noise_mix = (pink_like * (1.0 - order_x) * 0.22 + resonant_noise * order_x * 0.14) * (1.0 - 0.65 * trace) * vac_drop
    stereo[:, 0] += noise_mix * 0.95
    stereo[:, 1] += noise_mix * 1.05

    pad_freqs = [146.83, 220.0, 277.18, 329.63, 369.99]
    pad_l = np.zeros(n_samples, dtype=np.float64)
    pad_r = np.zeros(n_samples, dtype=np.float64)
    for i, f in enumerate(pad_freqs):
        det = 1.0 + (i - 2) * 0.0018
        w1 = np.sin(2.0 * np.pi * f * det * t)
        w2 = np.sin(2.0 * np.pi * (f * 2.0) * t) * 0.18
        pan = i / (len(pad_freqs) - 1)
        pad_l += (w1 + w2) * (1.0 - pan * 0.6)
        pad_r += (w1 + w2) * (0.4 + pan * 0.6)
    pad_env = 0.085 * rel_size + 0.025 * trace * (1.0 - smoothstep(136.0, 170.0, t))
    stereo[:, 0] += pad_l * pad_env
    stereo[:, 1] += pad_r * pad_env

    trace_wave = (
        0.11 * np.sin(2.0 * np.pi * 146.83 * t)
        + 0.08 * np.sin(2.0 * np.pi * 185.00 * t)
        + 0.07 * np.sin(2.0 * np.pi * 329.63 * t)
    ) * trace
    stereo[:, 0] += trace_wave
    stereo[:, 1] += trace_wave

    scale = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0]
    add_sub_impact(stereo, SAMPLE_RATE, 73.5)
    add_synth_note(stereo, SAMPLE_RATE, 73.5, 880.0, 4.4, 0.16, 0.72, 0.72)

    for step in range(38, 256):
        onset = step * 0.66
        if 26.0 <= onset < 54.0 and step % 3 == 0:
            add_synth_note(stereo, SAMPLE_RATE, onset, scale[step % 4], 2.8, 0.11, 0.85, 0.35, 0.16)
        elif 78.0 <= onset < 118.0:
            if step % 2 == 0:
                add_synth_note(stereo, SAMPLE_RATE, onset, scale[step % 5], 2.5, 0.12, 0.88, 0.32, 0.16)
            add_synth_note(stereo, SAMPLE_RATE, onset, scale[(step * 3 + 2) % len(scale)] * 1.5, 2.0, 0.13, 0.32, 0.88, 0.24)
        elif 118.0 <= onset < 136.0 and step % 2 == 0:
            p = (onset - 118.0) / 18.0
            add_synth_note(stereo, SAMPLE_RATE, onset, scale[(step + 4) % 7] * 1.5, 2.6, 0.09 * (1.0 - 0.6 * p), 0.35 * (1.0 - p), 0.85 + 0.1 * p, 0.24 * (1.0 - 0.8 * p))
        elif 136.0 <= onset < 170.0 and step % 2 == 0:
            add_synth_note(stereo, SAMPLE_RATE, onset, scale[(step + 2) % 6], 3.2, 0.09, 0.65, 0.55, 0.16)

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
        ["ffmpeg", "-y", "-i", wav_path, "-codec:a", "libmp3lame", "-b:a", "160k", mp3_path],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Encoded MP3: {mp3_path}")


if __name__ == "__main__":
    main()
