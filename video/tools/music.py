"""Original music and sound effects, made from scratch (no samples, no licences). usage: music.py"""
from pathlib import Path
import numpy as np, soundfile as sf
SR = 44100; out = Path(__file__).resolve().parent.parent / "public/audio"; rng = np.random.default_rng(4)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def pluck(m, dur, bright=.5):                      # Karplus-Strong string, close to an oud
    n = int(SR * dur); p = int(SR / hz(m)); buf = rng.uniform(-1, 1, p); k = max(1, int(6 - bright * 5))
    buf = np.convolve(np.r_[buf, buf[:k]], np.ones(k) / k, "same")[:p]; y = np.zeros(n)
    for i in range(0, n, p):
        m2 = min(p, n - i); y[i:i + m2] = buf[:m2]; buf = .996 * .5 * (buf + np.roll(buf, 1))
    return y * np.exp(-np.arange(n) / SR * 1.6)
def drum(f, dur, noise): t = np.arange(int(SR * dur)) / SR; return np.sin(2 * np.pi * (f * t + 12 * (1 - np.exp(-t * 30)) / 6)) * np.exp(-t * 14) + noise * rng.normal(size=len(t)) * np.exp(-t * 60)
def tone(f, dur, d=5, h=(1, .3, .12)): t = np.arange(int(SR * dur)) / SR; return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * np.exp(-t * d) * np.minimum(1, t * 200)
def add(mix, y, at, g=1, pan=0):
    i = int(at * SR); y = y[:max(0, len(mix) - i)]; mix[i:i + len(y), 0] += y * g * (1 - max(0, pan)); mix[i:i + len(y), 1] += y * g * (1 + min(0, pan))
def finish(mix, name, peak, fade=1.5):
    wet = mix.copy()
    for d, g in ((.031, .22), (.047, .18), (.083, .13), (.129, .09)): k = int(d * SR); wet[k:] += mix[:-k, ::-1] * g
    f = int(fade * SR); wet[-f:] *= np.linspace(1, 0, f)[:, None]; sf.write(out / name, np.tanh(wet / np.abs(wet).max() * 1.2) / np.tanh(1.2) * peak, SR)
HIJAZ = [50, 51, 54, 55, 57, 58, 60, 62, 63, 66, 67, 69]   # D hijaz
def song(length, bpm, name, drive, peak):
    beat = 60 / bpm; mix = np.zeros((int(length * SR), 2)); bars = int(length / beat / 4) + 1; pos = 7
    roots = [38, 38, 43, 38, 36, 38, 43, 38]
    t = np.arange(len(mix)) / SR
    for b in range(bars):
        T = b * 4 * beat; r = roots[b % 8]; lift = min(1, b / 2)
        pad = sum(np.sin(2 * np.pi * hz(r + 12 + x) * np.arange(int(4.4 * beat * SR)) / SR) for x in (0, 7, 12)); pad *= np.hanning(len(pad))
        add(mix, pad, T, .05 * (1 + drive)); add(mix, pluck(r, 2.2, .2), T, .5); add(mix, pluck(r, 1.4, .2), T + 2.5 * beat, .32)
        for s in range(8):                                    # the tune: small steps, resting often
            if s in (0, 3, 6) or rng.random() < (.35 + .35 * drive):
                pos = int(np.clip(pos + rng.choice([-2, -1, -1, 1, 1, 2]), 3, 11)); pos = 7 if (b % 4 == 3 and s == 6) else pos
                add(mix, pluck(HIJAZ[pos] + 12, 1.3, .8), T + s * beat / 2, .34 * (.8 + .2 * (s % 2 == 0)), rng.uniform(-.4, .4))
        if b >= (1 if drive else 2):                          # maqsum rhythm: dum tek - tek dum - tek -
            for s, k in ((0, "d"), (1, "t"), (3, "t"), (4, "d"), (6, "t")):
                add(mix, drum(72, .35, .02) if k == "d" else drum(330, .12, .5), T + s * beat / 2, (.75 if k == "d" else .16) * (.5 + .5 * drive) * lift)
            if drive:
                for s in range(8): add(mix, rng.normal(size=1800) * np.exp(-np.arange(1800) / 260), T + s * beat / 2, .05, .3)
    finish(mix, name, peak)
song(181, 84, "howto.wav", 0, .8); song(34, 112, "ad.wav", 1, .9); song(260, 84, "howto-ar.wav", 0, .8)
def fx(name, dur, parts, peak=.7):
    m = np.zeros((int(dur * SR), 2)); [add(m, y, a, g) for y, a, g in parts]; finish(m, name, peak, .1)
fx("tap.wav", .25, [(tone(880, .12, 40), 0, 1), (tone(1320, .1, 50), .015, .5)], .4)
c = rng.normal(size=2200) * np.exp(-np.arange(2200) / 300); fx("shutter.wav", .4, [(c, 0, 1), (c, .09, .7)], .5)
fx("chime.wav", 1.2, [(tone(hz(m), 1, 5), i * .09, 1) for i, m in enumerate((74, 78, 81))], .5)
fx("reward.wav", 2.6, [(tone(hz(m), 1.6, 3), i * .1, 1) for i, m in enumerate((62, 66, 69, 74, 78, 81, 86))] + [(tone(hz(m), 1.8, 2), .75, .6) for m in (74, 78, 81)], .6)
n = int(.7 * SR); w = np.convolve(rng.normal(size=n), np.ones(24) / 24, "same") * np.hanning(n); fx("whoosh.wav", .8, [(w, 0, 1)], .4)
