"""Independent check of Palmada's echo measurement.

Classrooms are simulated with pyroomacoustics (image sources + ray tracing),
a library Palmada does not use. The reference echo time comes from the clean
impulse response with a separate SciPy implementation. Palmada only receives
what a phone would record: four imperfect claps plus background noise.

    pip install pyroomacoustics scipy numpy
    python tools/validate_rooms.py      (needs Node for the JavaScript side)
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import pyroomacoustics as pra
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfiltfilt

ROOT = Path(__file__).resolve().parent.parent
FS = 32000
ROOMS = [  # name, (length, width, height) in m, share of sound the surfaces absorb
    ("Bare classroom", (8, 7, 3), 0.10),
    ("Some posters", (8, 7, 3), 0.15),
    ("Treated classroom", (8, 7, 3), 0.27),
    ("Small room", (5, 4, 2.6), 0.12),
    ("Large bare hall", (13, 9, 4), 0.12),
]


def impulse_response(size, alpha, seed):
    np.random.seed(seed)
    room = pra.ShoeBox(size, fs=FS, materials=pra.Material(alpha, 0.3), max_order=3,
                       ray_tracing=True, air_absorption=False)
    room.set_ray_tracing(receiver_radius=0.5, n_rays=20000, energy_thres=1e-8)
    room.add_source([1.2, size[1] / 2, 1.5])
    room.add_microphone([size[0] * 0.7, size[1] * 0.35, 1.1])
    room.compute_rir()
    return room.rir[0][0]


def reference(ir):
    """Echo time (T20) and clarity (C50), averaged over the speech bands."""
    values, clarity = [], []
    onset = int(np.argmax(np.abs(ir) > np.abs(ir).max() / 10))
    for centre in (500, 1000, 2000):
        band = [centre / 2**0.5, centre * 2**0.5]
        y = sosfiltfilt(butter(4, band, "bandpass", fs=FS, output="sos"), ir)
        decay = np.cumsum(y[::-1] ** 2)[::-1]
        level = 10 * np.log10(decay / decay[0] + 1e-30)
        use = (level <= -5) & (level >= -25)
        slope = np.polyfit(np.flatnonzero(use) / FS, level[use], 1)[0]
        values.append(-60 / slope)
        early, late = y[max(0, onset - 32): onset + FS // 20], y[onset + FS // 20:]
        clarity.append(10 * np.log10((early**2).sum() / (late**2).sum()))
    return float(np.mean(values)), float(np.mean(clarity))


def phone_recording(ir, seed):
    rng = np.random.default_rng(seed)
    out = np.zeros(int(13.5 * FS))
    for i in range(4):
        n = int(0.012 * FS)  # a clap is a ~3 ms burst, never twice the same
        clap = rng.normal(size=n) * np.exp(-np.arange(n) / (0.003 * FS)) * rng.uniform(0.7, 1.2)
        wet = fftconvolve(clap, ir)
        at = int((1.5 + 3 * i) * FS)
        wet = wet[: len(out) - at]
        out[at : at + len(wet)] += wet
    out *= 0.6 / np.abs(out).max()
    out += rng.normal(size=len(out)) * 0.6 * 10 ** (-58 / 20)
    return (np.clip(out, -1, 1) * 32767).astype(np.int16)


def main():
    rows = []
    with tempfile.TemporaryDirectory() as tmp:
        for i, (name, size, alpha) in enumerate(ROOMS):
            ir = impulse_response(size, alpha, i)
            wav = Path(tmp) / "claps.wav"
            wavfile.write(wav, FS, phone_recording(ir, i))
            answer = subprocess.run(["node", str(ROOT / "tools/analyse_wav.mjs"), str(wav)],
                                    capture_output=True, text=True, check=True)
            got = json.loads(answer.stdout)
            truth, c50 = reference(ir)
            value = got.get("rt")
            error = f"{100 * (value - truth) / truth:+.1f} %" if value else got.get("reason")
            rows.append((name, "x".join(map(str, size)), f"{truth:.2f}", f"{value or 0:.2f}", error, f"{c50:.1f}", f"{got.get('c50') or 0:.1f}", got.get("quality", "-")))
    lines = ["| Simulated room | Size (m) | Reference (s) | Palmada (s) | Error | Reference C50 (dB) | Palmada C50 (dB) | Quality shown |", "|---|---|---|---|---|---|---|---|"]
    lines += ["| " + " | ".join(r) + " |" for r in rows]
    table = "\n".join(lines)
    print(table)
    (ROOT / "docs/validation.md").write_text(
        "# Validation against simulated rooms\n\nProduced by `python tools/validate_rooms.py`. "
        "These are simulations, not real classrooms.\n\n" + table + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
