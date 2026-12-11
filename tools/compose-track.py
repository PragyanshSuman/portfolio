# "Paper Skies": an original, gentle cinematic-anime style piece for the portfolio.
# Piano arpeggios, string pad, celesta sparkles, airy lead, soft drums, hall reverb.
# Usage: python compose_soft.py out.wav
import sys, wave
import numpy as np
import scipy.signal as sg

sr = 44100
bpm = 78
beat = 60 / bpm
bar = 4 * beat
e8 = beat / 2
s16 = beat / 4
rng = np.random.default_rng(11)

# Form: intro 4 · verse 8 · chorus 8 · bridge 8 · chorus 8  (last chord A resolves into the intro's D)
SECTIONS = [('intro', 4), ('verse', 8), ('chorus', 8), ('bridge', 8), ('chorus2', 8)]
NBARS = sum(n for _, n in SECTIONS)
N = int(round(NBARS * bar * sr))

def sec_of(b):
    acc = 0
    for name, n in SECTIONS:
        if b < acc + n: return name, b - acc
        acc += n

dry = np.zeros((2, N))
send = np.zeros((2, N))

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(d * sr)) / sr

def place(start, sig, gain=1.0, pan=0.0, rev=0.3):
    gl = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2)
    gr = np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
    i = int(round(start * sr)) % N
    s = sig * gain
    for buf, amt in ((dry, 1.0), (send, rev)):
        if amt == 0: continue
        n = min(len(s), N - i)
        buf[0, i:i + n] += s[:n] * gl * amt
        buf[1, i:i + n] += s[:n] * gr * amt
        if len(s) > n:                                   # wrap tails for a seamless loop
            buf[0, :len(s) - n] += s[n:] * gl * amt
            buf[1, :len(s) - n] += s[n:] * gr * amt

def lp(x, fc, order=2):
    b, a = sg.butter(order, min(fc, sr / 2 - 100) / (sr / 2), 'low'); return sg.lfilter(b, a, x)
def hp(x, fc, order=2):
    b, a = sg.butter(order, fc / (sr / 2), 'high'); return sg.lfilter(b, a, x)
def bp(x, lo, hi):
    b, a = sg.butter(2, [lo / (sr / 2), hi / (sr / 2)], 'band'); return sg.lfilter(b, a, x)

def env(n, a, r):
    e = np.ones(n); na, nr = int(a * sr), int(r * sr)
    if na: e[:min(na, n)] = np.linspace(0, 1, min(na, n))
    if nr and nr < n: e[-nr:] *= np.linspace(1, 0, nr)
    return e

# ---------------- instruments ----------------
def piano(m, vel=0.7, dur=None):
    f0 = mtof(m)
    dur = dur or float(np.clip(3.6 - (m - 48) * 0.035, 1.4, 3.6))
    t = tt(dur)
    B = 0.00035
    x = np.zeros(len(t))
    for n in range(1, 13):
        fn = n * f0 * np.sqrt(1 + B * n * n)
        if fn > 12000: break
        amp = (1 / n ** 1.05) * (0.7 + 0.3 * vel) ** (n - 1)
        tau = (2.8 / (1 + 0.38 * n)) * (440 / max(f0, 110)) ** 0.35
        for det in (-0.0004, 0.0004):                  # two strings, gentle beating
            x += amp * np.sin(2 * np.pi * fn * (1 + det) * t + rng.random() * 6.28) * np.exp(-t / tau)
    x *= 0.5
    hammer = lp(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.004) * 0.05 * vel
    out = (x + hammer) * env(len(t), 0.002, 0.25)
    return lp(out, 4000 + 6000 * vel) * vel

def strings(notes, dur):
    t = tt(dur + 1.2)
    x = np.zeros(len(t))
    for m in notes:
        for d in (-0.12, -0.05, 0.0, 0.05, 0.12):
            vib = 1 + 0.003 * np.sin(2 * np.pi * (4.8 + rng.random()) * t + rng.random() * 6)
            ph = 2 * np.pi * np.cumsum(mtof(m + d) * vib) / sr
            x += sg.sawtooth(ph + rng.random() * 6)
    x = lp(x / (5 * len(notes)), 3000, 2)
    return x * env(len(t), 0.9, 1.2)

def celesta(m, vel=0.6):
    t = tt(1.8); f = mtof(m)
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.9)
         + 0.35 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t / 0.18)
         + 0.12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / 0.06))
    return x * env(len(t), 0.001, 0.3) * vel

def airlead(m, dur):
    t = tt(dur + 0.15)
    vib = 1 + 0.0045 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.18) * 4, 0, 1)
    ph = 2 * np.pi * np.cumsum(mtof(m) * vib) / sr
    x = np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.14 * np.sin(3 * ph) + 0.05 * np.sin(4 * ph)
    breath = bp(rng.standard_normal(len(t)), 1500, 6000) * 0.035
    return (x + breath) * env(len(t), 0.07, 0.15)

def bass(m, dur):
    t = tt(dur); f = mtof(m)
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
    return lp(x, 900) * env(len(t), 0.02, 0.12)

def kick(vel=1.0):
    t = tt(0.5)
    f = 46 + 70 * np.exp(-t / 0.045)
    x = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t / 0.3)
    return np.tanh(1.3 * x) * vel

def snare(vel=1.0):
    t = tt(0.4)
    body = np.sin(2 * np.pi * 200 * t) * np.exp(-t / 0.04) * 0.4
    nz = bp(rng.standard_normal(len(t)), 900, 7000) * np.exp(-t / 0.12)
    return (body + nz) * vel

def rim(vel=1.0):
    t = tt(0.08)
    return (np.sin(2 * np.pi * 1700 * t) * 0.6 + bp(rng.standard_normal(len(t)), 2000, 6000)) * np.exp(-t / 0.012) * vel

def shaker(vel=1.0):
    t = tt(0.09)
    return hp(rng.standard_normal(len(t)), 6000, 4) * np.sin(np.pi * t / t[-1]) ** 2 * vel

def swell(dur):
    t = tt(dur)
    x = hp(rng.standard_normal(len(t)), 4000, 2)
    return x * (t / dur) ** 3

def cymbal():
    t = tt(3.0)
    return hp(rng.standard_normal(len(t)), 5000, 2) * np.exp(-t / 0.9)

# ---------------- harmony (D major) ----------------
C = {  # name: (bass midi, voicing)
    'Dmaj9': (50, [62, 66, 69, 73, 76]), 'Gmaj7': (43, [62, 66, 67, 71]),
    'D': (50, [62, 66, 69, 74]), 'A/C#': (49, [61, 64, 69, 73]), 'Bm': (47, [59, 62, 66, 71]),
    'Bm/A': (45, [59, 62, 66, 71]), 'G': (43, [59, 62, 67, 71]), 'D/F#': (42, [62, 66, 69, 74]),
    'Em7': (40, [59, 62, 64, 67]), 'A7': (45, [61, 64, 67, 69]), 'A': (45, [61, 64, 69, 73]),
    'F#m7': (42, [61, 64, 66, 69]), 'Bm7': (47, [62, 66, 69, 71]), 'Asus4': (45, [62, 64, 69, 74]),
}
PROG = {
    'intro':   ['Dmaj9', 'Dmaj9', 'Gmaj7', 'Gmaj7'],
    'verse':   ['D', 'A/C#', 'Bm', 'Bm/A', 'G', 'D/F#', 'Em7', 'A7'],
    'chorus':  ['Gmaj7', 'A', 'F#m7', 'Bm7', 'Em7', 'F#m7', 'Gmaj7', 'Asus4|A'],
    'bridge':  ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'D', 'A'],
}
PROG['chorus2'] = PROG['chorus']

# melodies on an eighth-note grid: (slot, length, midi)
VERSE_MEL = [
    (2, 1, 69), (3, 1, 74), (4, 3, 78), (7, 1, 76),
    (8, 2, 76), (10, 1, 73), (11, 1, 69), (12, 4, 76),
    (16, 1, 74), (17, 1, 76), (18, 2, 78), (20, 2, 81), (22, 2, 78),
    (24, 6, 76), (30, 1, 74), (31, 1, 76),
    (32, 2, 74), (34, 2, 71), (36, 2, 74), (38, 2, 79),
    (40, 4, 78), (44, 2, 76), (46, 2, 74),
    (48, 2, 76), (50, 1, 74), (51, 1, 71), (52, 4, 74),
    (56, 6, 73),
]
CHORUS_MEL = [
    (0, 2, 83), (2, 2, 81), (4, 3, 78), (7, 1, 81),
    (8, 3, 81), (11, 1, 76), (12, 2, 85), (14, 2, 81),
    (16, 3, 81), (19, 1, 78), (20, 4, 76),
    (24, 2, 74), (26, 2, 76), (28, 4, 78),
    (32, 2, 79), (34, 2, 78), (36, 3, 76), (39, 1, 74),
    (40, 2, 73), (42, 2, 76), (44, 4, 81),
    (48, 2, 83), (50, 2, 81), (52, 2, 79), (54, 2, 78),
    (56, 4, 74), (60, 4, 73),
]
ARP = [0, 1, 2, 3, 2, 1, 2, 3]

def sec_start(name):
    acc = 0
    for nm, n in SECTIONS:
        if nm == name: return acc
        acc += n

for b in range(NBARS):
    sec, k = sec_of(b)
    t0 = b * bar
    chord_names = PROG[sec][k].split('|')
    half = len(chord_names) == 2
    for ci, cname in enumerate(chord_names):
        cs = t0 + ci * (bar / 2)
        clen = bar / 2 if half else bar
        root, voic = C[cname]

        # piano left hand: flowing arpeggio from the bass up through the voicing
        lh = [root + 12] + [v - 12 for v in voic[:3]] + [voic[0]]
        lh = sorted(set(lh))
        steps = ARP[: (4 if half else 8)]
        loud = {'intro': 0.42, 'verse': 0.5, 'chorus': 0.55, 'bridge': 0.48, 'chorus2': 0.58}[sec]
        for j, s in enumerate(steps):
            m = lh[min(s, len(lh) - 1)]
            vel = loud * (1.0 if j == 0 else 0.78 + 0.08 * rng.random())
            place(cs + j * e8 + rng.normal(0, 0.004), piano(m, vel), 0.55, -0.25 + 0.12 * s, 0.32)

        # bass
        if sec not in ('intro',) and not (sec == 'bridge' and k < 4):
            place(cs, bass(root - 12 if root > 45 else root, clen * 0.95), 0.36, 0.0, 0.05)

        # strings
        if sec != 'intro':
            g = {'verse': 0.10, 'chorus': 0.16, 'bridge': 0.18, 'chorus2': 0.2}[sec]
            place(cs, strings(voic[1:] + [voic[1] + 12], clen), g, 0.0, 0.55)
        elif k >= 2:
            place(cs, strings(voic[1:], clen), 0.06, 0.0, 0.6)

    # piano right-hand block chords on bridge downbeats
    if sec == 'bridge':
        root, voic = C[chord_names[0]]
        for v in voic:
            place(t0, piano(v + 12, 0.45), 0.4, 0.25, 0.4)

    # drums
    if sec == 'verse':
        for q in (0, 2):
            place(t0 + q * beat, kick(0.8), 0.62, 0, 0.04)
        for q in (1, 3):
            place(t0 + q * beat, rim(0.5), 0.18, 0.2, 0.3)
        for j in range(8):
            place(t0 + j * e8, shaker(0.6 if j % 2 else 0.35), 0.09, 0.4, 0.15)
    elif sec in ('chorus', 'chorus2'):
        for q in (0, 1.5, 2):
            place(t0 + q * beat, kick(0.95), 0.72, 0, 0.04)
        for q in (1, 3):
            place(t0 + q * beat, snare(0.8), 0.34, 0.05, 0.45)
        for j in range(16):
            place(t0 + j * s16, shaker(0.7 if j % 2 else 0.4), 0.08, 0.4, 0.15)
        if k == 0:
            place(t0, cymbal(), 0.08, -0.3, 0.6)
    elif sec == 'bridge' and k >= 4:
        hits = [0] if k == 4 else ([0, 2] if k == 5 else ([0, 1, 2, 3] if k == 6 else [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.25, 3.5, 3.75]))
        for q in hits:
            place(t0 + q * beat, kick(0.7 + 0.04 * k), 0.7, 0, 0.04)
        if k == 7:
            for j in range(8):
                place(t0 + bar / 2 + j * s16, snare(0.35 + 0.08 * j), 0.28, 0.05, 0.45)
            place(t0, swell(bar), 0.1, 0, 0.5)
    elif sec == 'intro' and k == 3:
        place(t0, swell(bar), 0.05, 0, 0.6)

# melodies
def play(mel, start_bar, inst, gain, transpose=0, pan=0.0, rev=0.35):
    for slot, ln, m in mel:
        st = start_bar * bar + slot * e8 + rng.normal(0, 0.003)
        if inst == 'piano':
            place(st, piano(m + transpose, 0.62), gain, pan, rev)
        else:
            place(st, airlead(m + transpose, ln * e8 * 0.95), gain, pan, rev)

v0, c0, c2 = sec_start('verse'), sec_start('chorus'), sec_start('chorus2')
play(VERSE_MEL, v0, 'piano', 0.75, 0, 0.15)
play(CHORUS_MEL, c0, 'piano', 0.7, 0, 0.15)
play(CHORUS_MEL, c0, 'lead', 0.12, -12, -0.2, 0.45)
play(CHORUS_MEL, c2, 'piano', 0.72, 0, 0.15)
play(CHORUS_MEL, c2, 'lead', 0.16, 0, -0.2, 0.5)
play(CHORUS_MEL, c2, 'lead', 0.08, -12, 0.25, 0.5)

# celesta sparkles: intro motif, bridge answers, chorus2 top-line accents
SPARK = [(0, 81), (3, 85), (6, 88), (10, 86), (12, 81)]
for rep in range(2):
    for slot, m in SPARK:
        place((rep * 2) * bar + slot * e8, celesta(m, 0.5), 0.16, 0.45, 0.6)
bb = sec_start('bridge')
for k, (slot, m) in enumerate([(0, 83), (4, 81), (8, 78), (12, 81), (16, 86), (20, 85), (24, 81), (28, 78)]):
    place(bb * bar + slot * e8 * 2, celesta(m, 0.5), 0.15, 0.4, 0.6)
for slot, ln, m in CHORUS_MEL[::3]:
    place(c2 * bar + slot * e8, celesta(m + 12, 0.35), 0.1, 0.5, 0.6)

# ---------------- reverb (synthetic hall) + master ----------------
ir_len = int(2.6 * sr)
ti = np.arange(ir_len) / sr
ir = np.stack([lp(rng.standard_normal(ir_len), 6500) * np.exp(-ti / 0.55) for _ in range(2)])
ir[:, : int(0.018 * sr)] = 0                    # predelay
ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
wet = np.stack([sg.fftconvolve(send[c], ir[c])[:N + ir_len] for c in range(2)])
tail = wet[:, N:]
wet = wet[:, :N]
wet[:, :tail.shape[1]] += tail                   # wrap reverb tail into the loop start
mix = dry + 0.5 * wet
mix = hp(mix, 30)
mix = mix + 0.7 * hp(mix, 3200, 2) - 0.25 * lp(mix, 180, 2)   # air shelf up, mud down
mix = np.tanh(mix * 0.8)
mix /= np.max(np.abs(mix)) / 0.92
pcm = (mix.T * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(pcm.tobytes())
print('seconds:', round(N / sr, 1))
