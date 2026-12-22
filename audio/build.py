#!/usr/bin/env python3
"""Builds every sound in the game from real Creative Commons recordings.

Giants are made the way film crews make them: slow a real animal down, stack a second one under it, add weight.
Run:  python3 audio/build.py   ->  assets/sfx.mp3, assets/fight.mp3, assets/menu.mp3, src/core/sounds.json
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
from fractions import Fraction

SR = 44100
DL = os.environ.get('SOUNDS', '/home/claude/monster-mixup/dl')
CC0 = f'{DL}/lavenderdotpet_CC0-Public-Domain-Sounds/repo'
ST = f'{DL}/arianne_stendhal/repo/data/sounds'
AD = f'{DL}/0ad_0ad/repo/binaries/data/mods/public/audio'
P = {
    'imp': f'{CC0}/kenney_impactsounds/Audio', 'say': f'{CC0}/kenney_voiceoverfighter/Audio', 'ui': f'{CC0}/kenney_uiaudio/Audio', 'if': f'{CC0}/kenney_interfacesounds/Audio', 'sf': f'{CC0}/sci-fi-sounds/Audio',
    'bfh': f'{CC0}/75-cc0-breaking-falling-hit-sfx', 'c1': f'{CC0}/100-CC0-SFX', 'c2': f'{CC0}/100-cc0-sfx-2', 'bang': f'{CC0}/25-CC0-bang-sfx', 'goo': f'{CC0}/40-cc0-water-splash-slime-sfx', 'rpg': f'{CC0}/80-CC0-RPG-SFX', 'cr': f'{CC0}/80-CC0-creature-SFX', 'cr2': f'{CC0}/80-CC0-creature-sfx-2',
    'sw': f'{CC0}/Micro Pack - Organic Wooshes', 'mel': f'{CC0}/Micro Pack - CaptSubtle - Melon', 'st': ST, 'wx': f'{ST}/weather', 'fa': f'{AD}/actor/fauna/animal', 'fk': f'{AD}/actor/fauna/attack', 'ds': f'{AD}/attack/destruction',
}
CREDIT = {
    'imp': ('Impact Sounds', 'Kenney (kenney.nl)', 'CC0'), 'say': ('Voiceover Pack: Fighter', 'Kenney (kenney.nl)', 'CC0'), 'ui': ('UI Audio', 'Kenney (kenney.nl)', 'CC0'), 'if': ('Interface Sounds', 'Kenney (kenney.nl)', 'CC0'), 'sf': ('Sci-fi Sounds', 'Kenney (kenney.nl)', 'CC0'),
    'bfh': ('75 CC0 breaking / falling / hit sfx', 'rubberduck (OpenGameArt)', 'CC0'), 'c1': ('100 CC0 SFX', 'rubberduck (OpenGameArt)', 'CC0'), 'c2': ('100 CC0 SFX #2', 'rubberduck (OpenGameArt)', 'CC0'), 'bang': ('25 CC0 bang / firework SFX', 'rubberduck (OpenGameArt)', 'CC0'), 'goo': ('40 CC0 water / splash / slime SFX', 'rubberduck (OpenGameArt)', 'CC0'), 'rpg': ('80 CC0 RPG SFX', 'rubberduck (OpenGameArt)', 'CC0'), 'cr': ('80 CC0 creature SFX', 'rubberduck (OpenGameArt)', 'CC0'), 'cr2': ('80 CC0 creature SFX #2', 'rubberduck (OpenGameArt)', 'CC0'),
    'sw': ('Micro Pack: Organic Wooshes', 'Benjamin Burnes (abstractionmusic.com)', 'CC0'), 'mel': ('Micro Pack: Melon', 'Benjamin Burnes (abstractionmusic.com)', 'CC0'),
    'fa': ('0 A.D. animal recordings', 'Wildfire Games (wildfiregames.com)', 'CC BY-SA 3.0'), 'fk': ('0 A.D. animal recordings', 'Wildfire Games (wildfiregames.com)', 'CC BY-SA 3.0'), 'ds': ('0 A.D. building collapse', 'Wildfire Games (wildfiregames.com)', 'CC BY-SA 3.0'),
}
# single files from the Stendhal project, each with its own author
ONE = {
    'roar-dragon-1': ('Joel Azzopardi (JoelAudio), freesound', 'CC0'), 'roar-dragon-2': ('frasbr, freesound', 'CC0'), 'roar-large-1': ('ibm5155, freesound', 'CC0'), 'growl-large-3': ('SmallQuadruped, freesound', 'CC0'), 'grunt-large-1': ('SmallQuadruped, freesound', 'CC0'), 'grunt-large-2': ('SmallQuadruped, freesound', 'CC0'),
    'lion-roar-01': ('Info-farmer, Wikimedia Commons', 'public domain'), 'lion-roar-02': ('Bidone, freesound', 'CC0'), 'tiger-roar-01': ('mediacollege.com', 'public domain'), 'tiger-roar-02': ('videog, freesound', 'CC BY 3.0'), 'tiger-snarl-01': ('videog, freesound', 'CC BY 3.0'), 'tiger-snarl-02': ('schots, freesound', 'CC0'), 'tiger-snarl-03': ('schots, freesound', 'CC0'), 'tiger-snarl-04': ('schots, freesound', 'CC0'),
    'bear-01': ('U.S. Fish & Wildlife Service', 'public domain'), 'bear-02': ('U.S. Fish & Wildlife Service', 'public domain'), 'alligator-1': ('U.S. Fish & Wildlife Service', 'public domain'), 'rattlesnake-1': ('U.S. Fish & Wildlife Service', 'public domain'), 'elephant-1': ('vataaa, freesound', 'CC0'), 'elephant-2': ('vataaa, freesound', 'CC0'), 'snake-cobra-1': ('Florian Reichelt, freesound', 'CC0'), 'snake-cobra-2': ('Florian Reichelt, freesound', 'CC0'),
    'cow-2': ('FunnyMan374, freesound', 'CC0'), 'horse-snort-01': ('Andune, freesound', 'CC BY 3.0'), 'horse-whinny-01': ('foxen10, freesound', 'CC0'), 'bird-raven-01': ('dauser, freesound', 'CC0'), 'werewolf_howl-01': ('NaturesTemper, freesound', 'CC0'), 'werewolf_growl-02': ('ketamineface, freesound', 'CC0'), 'werewolf_snarl-01': ('ketamineface, freesound', 'CC0'), 'wolf-growl-01': ('newagesoup, freesound', 'CC BY 3.0'), 'wings-flap-large-1': ('dave.des, freesound', 'CC0'), 'fire-1': ('Jordan Irwin (AntumDeluge)', 'CC0'), 'attack-fire-1': ('Nic3_one, freesound', 'CC0'), 'loop-drag-slimy-1': ('altfuture, freesound', 'CC0'), 'rocks-1': ('Allan K Zepeda (ALLANZ10D), freesound', 'CC0'),
    'thunder-01': ('vonz, freesound', 'CC0'), 'thunder-04': ('sphion, freesound', 'CC0'), 'thunder-06': ('Dave Welsh, freesound', 'CC0'), 'thunder-07': ('Xythe, freesound', 'CC0'), 'wind_heavy': ('stewdio2003, freesound', 'CC0'),
}
LINK = {  # the licences that ask for a link back
    'tiger-roar-02': 'https://freesound.org/people/videog/sounds/149190/', 'tiger-snarl-01': 'https://freesound.org/people/videog/sounds/149190/', 'horse-snort-01': 'https://freesound.org/people/Andune/sounds/61605/', 'wolf-growl-01': 'https://freesound.org/people/newagesoup/sounds/338674/',
}
WFG = 'http://www.wildfiregames.com/'
used = {}

def load(key):
    k, name = key.split(':'); base = P[k]
    for ext in ('.ogg', '.wav', '.mp3', ''):
        f = f'{base}/{name}{ext}'
        if os.path.isfile(f): break
    else: raise SystemExit(f'missing {key}')
    if k in ('st', 'wx'):
        a, lic = ONE[name]; used[(name.replace('-', ' ').replace('_', ' ').rstrip('0123456789 '), a, lic, LINK.get(name, ''))] = 1
    else: used[(*CREDIT[k], WFG if 'BY-SA' in CREDIT[k][2] else '')] = 1
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    x = np.frombuffer(r, dtype=np.float32).astype(np.float64); return x / (np.abs(x).max() + 1e-9)

def cut(x, a=0, b=None): return x[int(a * SR): None if b is None else int(b * SR)]
def slow(x, rate):  # below 1 is lower and longer, the way tape was slowed down
    if abs(rate - 1) < 1e-3: return x
    q = Fraction(1 / rate).limit_denominator(60); return resample_poly(x, q.numerator, q.denominator)
def filt(x, kind, hz, order=2): return sosfilt(butter(order, hz, kind, fs=SR, output='sos'), x)
def fade(x, i=0.003, o=0.05):
    x = x.copy(); a, b = min(len(x) // 2, int(i * SR)), min(len(x) // 2, int(o * SR))
    if a: x[:a] *= np.linspace(0, 1, a)
    if b: x[-b:] *= np.linspace(1, 0, b) ** 1.5
    return x
def drive(x, k): return np.tanh(x * k) / np.tanh(k)
def trim(x, th=0.02):
    on = np.where(np.abs(x) > th * np.abs(x).max())[0]; return x[max(0, on[0] - 60): on[-1] + 1] if len(on) else x

# L(source, gain, rate, from, to, delay, low-pass, high-pass)
def L(src, g=1, rate=1, a=0, b=None, at=0, lp=None, hp=None, rev=False):
    x = trim(load(src)) if a == 0 and b is None else cut(load(src), a, b); x = x[::-1] if rev else x; x = slow(x, rate)
    if lp: x = filt(x, 'lowpass', lp)
    if hp: x = filt(x, 'highpass', hp)
    return fade(x / (np.abs(x).max() + 1e-9)) * g, int(at * SR)

def peak_rms(y, t=0.05):
    w = int(t * SR); return np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9

# Small speakers play almost nothing below 200 Hz. So: hold the deep part to a share of the whole, push the mix hard
# enough that the ear hears the weight in the overtones, and set loudness by the part a phone can actually play.
def mix(*layers, long=None, k=1.6, bass=0.0, level=0.95, out=0.06, loud=0.30, low=0.42):
    n = max(len(x) + o for x, o in layers); y = np.zeros(n)
    for x, o in layers: y[o:o + len(x)] += x
    if long: y = y[: int(long * SR)]
    deep = filt(y, 'lowpass', 170); rest = y - deep; ratio = peak_rms(deep) ** 2 / peak_rms(rest) ** 2; cap = low / (1 - low)
    if ratio > cap: deep = deep * np.sqrt(cap / ratio)
    y = deep + rest; y = y / (np.abs(y).max() + 1e-9); y = drive(y, k); y = filt(y, 'highpass', 32, 1); y = fade(y, 0.001, out)
    y *= loud * 0.80 / peak_rms(filt(y, 'highpass', 200, 1)); return level * np.tanh(y / level)

def loop(x, seconds, blend=0.35):  # a seamless loop: the tail melts into the head
    n, b = int(seconds * SR), int(blend * SR); x = x[: n + b].copy(); t = np.linspace(0, 1, b); x[:b] = x[:b] * np.sqrt(t) + x[n:n + b] * np.sqrt(1 - t); return x[:n]

S = {}
# ---- weight: feet, falls, blows ----
for i, n in enumerate(('000', '002', '003')):
    S[f'step{i+1}'] = mix(L(f'imp:impactSoft_heavy_{n}', 1, 0.75), L(('bang:bang_10', 'c1:hit_04', 'bang:bang_07')[i], 0.75, 0.46, lp=1100), L(f'bfh:bfh1_rock_falling_0{(2, 3, 7)[i]}', 0.13, 0.62, at=0.02), long=0.55, loud=0.30, k=2.2, out=0.2)
S['stomp'] = mix(L('sf:lowFrequency_explosion_001', 1, 0.95), L('bang:bang_01', 0.8, 0.5, lp=1500), L('imp:impactMining_000', 0.7, 0.7), L('bfh:bfh1_rock_falling_01', 0.22, 0.6, at=0.04), L('st:rocks-1', 0.22, 0.7, at=0.05), long=1.2, loud=0.40, k=2.4, out=0.4)
S['fall'] = mix(L('sf:lowFrequency_explosion_000', 1, 0.9), L('bang:cannon_02', 0.9, 0.5, lp=1800), L('c1:slam_02', 0.8, 0.6), L('bfh:bfh1_rock_falling_01', 0.28, 0.55, at=0.06), L('bfh:bfh1_rock_falling_03', 0.22, 0.6, at=0.35), long=1.8, loud=0.44, k=2.6, out=0.7)
for i, n in enumerate(('000', '002', '004')):
    S[f'hit{i+1}'] = mix(L(f'imp:impactPunch_heavy_{n}', 1, 0.85), L(('c1:hit_03', 'c1:slam_03', 'bang:bang_03')[i], 0.8, 0.62), L(f'mel:Slap the Melon {i+1}', 0.7, 0.8), L('c2:sfx100v2_hit_01', 0.4, 0.75), long=0.5, loud=0.38, k=2.2, out=0.15)
S['hit_big1'] = mix(L('imp:impactPunch_heavy_001', 1, 0.7), L('bang:bang_03', 1, 0.62), L('bang:bang_09', 0.6, 0.55), L('mel:Hammer Strike', 0.8, 0.8), L('sf:lowFrequency_explosion_001', 0.6, 1), long=1.0, loud=0.46, k=2.8, out=0.4)
S['hit_big2'] = mix(L('imp:impactPunch_heavy_004', 1, 0.7), L('bang:cannon_01', 0.9, 0.55), L('c1:slam_03', 1, 0.6), L('c1:explosion', 0.5, 0.5), L('sf:lowFrequency_explosion_001', 0.6, 0.9), long=1.0, loud=0.46, k=2.8, out=0.4)
S['punch'] = mix(L('c1:hit_03', 1, 0.7), L('imp:impactPlate_heavy_001', 0.4, 0.7), long=0.4, loud=0.32)
S['bite'] = mix(L('cr:eat_02', 1, 0.7), L('bfh:bfh1_wood_breaking_03', 0.8, 0.7), L('mel:Rip and Tear 2', 0.5, 0.8, 0.6, 1.2, at=0.05), L('c2:sfx100v2_hit_02', 0.7, 0.7), long=0.6, loud=0.36)
S['slash'] = mix(L('sw:Slash', 0.8, 0.6), L('mel:Rip and Tear 1', 0.9, 0.9, 0, 0.5), L('bfh:bfh1_hit_10', 0.5, 0.8), long=0.5, loud=0.32)
S['tail'] = mix(L('imp:impactWood_heavy_002', 1, 0.7), L('c1:slam_06', 0.9, 0.6), L('mel:Slap the Melon 2', 0.7, 0.6), L('bang:bang_08', 0.6, 0.55), long=0.6, loud=0.40, k=2.2)
S['block'] = mix(L('imp:impactPlate_heavy_004', 1, 0.8), L('bfh:bfh1_hit_06', 0.7, 0.6), L('bfh:bfh1_hit_02', 0.6, 0.8), L('imp:impactSoft_heavy_001', 0.5, 0.9), long=0.45, loud=0.32, k=2)
S['snap'] = mix(L('bfh:bfh1_hit_12', 1, 0.7), L('imp:impactPlate_heavy_003', 0.8, 0.8), L('bfh:bfh1_wood_breaking_04', 0.5, 0.7), long=0.4, loud=0.32)
S['prick'] = mix(L('bfh:bfh1_hit_09', 1, 0.9), L('bfh:bfh1_hit_11', 0.6, 0.8), long=0.25, loud=0.24)
# ---- air ----
for i, n in enumerate(('Swish 2', 'Swish 6', 'Swish 1')):
    S[f'whoosh{i+1}'] = mix(L(f'sw:{n}', 1, 0.42), L('sw:Whistle 1', 0.35, 0.45, 0, 0.35), long=0.5, k=2.2, loud=0.22, level=0.7)
S['whoosh_big'] = mix(L('sw:Twirl 1', 1, 0.45, 0.9, 1.5), L('c2:sfx100v2_air_03', 0.4, 0.4), L('sw:Swish 2', 0.8, 0.35, at=0.12), long=0.85, k=2.2, loud=0.28, level=0.8)
S['whip'] = mix(L('sw:Classic Swish 1', 1, 0.55), L('sw:Slash', 0.8, 0.6, at=0.10), L('goo:slime_04', 0.35, 0.7, at=0.10), long=0.45, k=2, loud=0.26)
S['flap'] = mix(L('st:wings-flap-large-1', 1, 0.8, 1.06, 1.8), L('sw:Swish 6', 0.5, 0.4), L('sw:Twirl 3', 0.5, 0.42, 0.7, 1.1), long=0.8, loud=0.32, k=2)
S['jump'] = mix(L('bang:bang_10', 0.35, 0.45, lp=800), L('sw:Twirl 3', 1, 0.45, 0.7, 1.1), L('imp:impactSoft_heavy_004', 0.8, 0.7), long=0.6, k=2, loud=0.28)
S['slither'] = mix(L('st:loop-drag-slimy-1', 1, 0.6, 3.6, 4.2), L('bfh:bfh1_rock_falling_07', 0.3, 0.5), long=0.7, k=2, loud=0.16, level=0.6)
# ---- the city breaking ----
S['collapse1'] = mix(L('ds:building_collapse_large_01', 1, 0.9), L('sf:lowFrequency_explosion_000', 0.7, 0.7), L('bfh:bfh1_glass_breaking_06', 0.18, 0.8, at=0.1), L('bfh:bfh1_glass_breaking_04', 0.15, 0.7, at=0.5), long=3.6, loud=0.38, out=1.2, k=2)
S['collapse2'] = mix(L('ds:building_collapse_large_02', 1, 0.9, 0.5, 4.4), L('sf:explosionCrunch_004', 0.4, 0.6), L('bfh:bfh1_glass_breaking_03', 0.18, 0.8, at=0.3), long=3.6, loud=0.38, out=1.2, k=2)
S['crunch1'] = mix(L('bfh:bfh1_metal_falling_02', 1, 0.7), L('bfh:bfh1_glass_breaking_02', 0.6, 0.9), L('imp:impactSoft_heavy_002', 0.7, 0.9), long=0.7, loud=0.24)
S['crunch2'] = mix(L('bfh:bfh1_metal_falling_01', 1, 0.75), L('bfh:bfh1_glass_breaking_05', 0.6, 0.9, at=0.05), L('imp:impactSoft_heavy_000', 0.7, 0.9), long=0.8, loud=0.24)
S['rock'] = mix(L('imp:impactMining_003', 1, 0.7), L('bang:bang_01', 0.7, 0.5, lp=1400), L('bfh:bfh1_rock_breaking_02', 0.5, 0.6), L('rpg:stones_03', 0.4, 0.6), long=0.9, loud=0.34, k=2.2, out=0.3)
# ---- powers ----
S['inhale'] = mix(L('cr2:breath_02', 1, 0.45, rev=True), L('st:tiger-snarl-03', 0.35, 0.5, 0.2, 1.0), L('wx:wind_heavy', 0.4, 0.7, 2, 3), long=0.75, k=2, loud=0.20, level=0.7)
S['fire'] = loop(mix(L('sf:thrusterFire_000', 1, 1.0), L('st:fire-1', 0.9, 0.7, 0.4, 3.4), L('st:attack-fire-1', 0.8, 0.6), L('rpg:spell_fire_03', 0.5, 0.6), long=2.4, loud=0.34, out=0.01, k=2.2), 1.9)
S['ice'] = loop(mix(L('wx:wind_heavy', 1, 1.1, 1, 5), L('sf:thrusterFire_004', 0.45, 1.3, hp=900), L('c2:sfx100v2_air_01', 0.7, 0.7), long=2.4, loud=0.28, out=0.01), 1.9)
S['beam'] = loop(mix(L('sf:thrusterFire_003', 1, 1.15), L('sf:forceField_002', 0.7, 0.62), L('sf:forceField_002', 0.6, 0.5, at=0.9), L('sf:laserLarge_001', 0.8, 0.8), L('wx:thunder-06', 0.5, 1.1, 0.6, 3), long=2.4, loud=0.34, out=0.01, k=2.4), 1.9)
S['zap1'] = mix(L('wx:thunder-01', 1, 1.15, 0.15, 1.6), L('bang:shot_02', 0.8, 0.8), L('bfh:bfh1_hit_11', 0.6, 0.7), long=1.1, loud=0.42, out=0.4)
S['zap2'] = mix(L('wx:thunder-07', 1, 1.2, 0.17, 1.7), L('bang:bang_02', 0.7, 0.9), L('bfh:bfh1_breaking_02', 0.6, 0.7), long=1.1, loud=0.42, out=0.4)
S['zapped'] = mix(L('bfh:bfh1_breaking_01', 1, 0.9), L('bang:fw_03', 0.5, 0.9, 0, 0.5), long=0.5, loud=0.22)
S['lightning'] = mix(L('wx:thunder-04', 1, 0.95, 2.0, 5.0), long=2.6, loud=0.30, out=1.2)
S['spit'] = mix(L('cr:spit_02', 1, 0.6, 0.12, 0.69), L('goo:slime_10', 0.8, 0.6), long=0.6, loud=0.30)
S['splat1'] = mix(L('goo:slime_04', 1, 0.6), L('goo:slime_16', 0.8, 0.6), L('imp:impactSoft_heavy_003', 0.5, 0.9), long=0.6, loud=0.32)
S['splat2'] = mix(L('rpg:creature_slime_02', 1, 0.6), L('goo:slime_15', 0.8, 0.6), L('imp:impactSoft_heavy_001', 0.5, 0.9), long=0.6, loud=0.32)
S['venom'] = mix(L('goo:bubble_01', 1, 0.5), L('goo:bubble_03', 0.6, 0.5, at=0.2), L('st:snake-cobra-2', 0.5, 0.7), long=1.0, loud=0.24)
S['quake'] = mix(L('wx:thunder-04', 1, 0.8, 2.2, 4.8), L('sf:explosionCrunch_002', 0.8, 0.5), L('bang:cannon_02', 0.9, 0.42), L('st:rocks-1', 0.6, 0.5), L('bfh:bfh1_rock_falling_01', 0.3, 0.5, at=0.4), L('sf:lowFrequency_explosion_000', 0.7, 0.8), long=2.6, loud=0.44, out=0.8, k=2.6)
S['freeze'] = mix(L('bfh:bfh1_glass_breaking_04', 0.8, 1.2, rev=True), L('c2:sfx100v2_glass_05', 0.6, 0.7, at=0.45), L('c2:sfx100v2_air_02', 0.8, 0.7), long=1.0, loud=0.30)
S['shatter'] = mix(L('bfh:bfh1_glass_breaking_03', 1, 0.7), L('bfh:bfh1_glass_breaking_06', 0.7, 0.8, 0.4, 0.9), L('bfh:bfh1_rock_breaking_01', 0.5, 0.8), L('imp:impactSoft_heavy_004', 0.6, 0.8), long=1.1, loud=0.36)
S['vanish'] = mix(L('c2:sfx100v2_air_02', 1, 0.6), L('sw:Twirl 2', 0.8, 0.5, 0.2, 0.6), L('imp:impactSoft_heavy_000', 0.5, 0.6), long=0.9, k=2, loud=0.26)
S['hiss'] = mix(L('st:rattlesnake-1', 1, 0.7, 0.2, 0.9), long=0.8, loud=0.18)
# ---- voices: each head has its own animals ----
def voice(k, roar, atk, hurt): S[f'{k}_roar'] = roar; [S.__setitem__(f'{k}_attack{i+1}', a) for i, a in enumerate(atk)]; [S.__setitem__(f'{k}_hurt{i+1}', a) for i, a in enumerate(hurt)]
V = dict(k=2.3)
voice('dragon', mix(L('st:roar-dragon-1', 1, 0.62), L('st:tiger-roar-02', 0.7, 0.55), L('fa:elephant_attack2', 0.45, 0.5, 0.6, 2.2, at=0.1), L('st:roar-dragon-2', 0.6, 0.6, at=0.35), long=3.0, loud=0.46, out=0.8, **V),
      [mix(L('st:tiger-snarl-04', 1, 0.6, 0.3, 1.5), L('st:growl-large-3', 0.7, 0.6), long=1.1, loud=0.36, out=0.25, **V), mix(L('st:roar-large-1', 1, 0.7), L('st:tiger-snarl-01', 0.6, 0.6), long=1.0, loud=0.36, out=0.25, **V)],
      [mix(L('st:bear-02', 1, 0.62), L('st:grunt-large-2', 0.6, 0.6), long=1.0, loud=0.36, out=0.25, **V), mix(L('st:roar-dragon-2', 1, 0.8, 0.5, 1.4), L('st:bear-01', 0.6, 0.6), long=0.95, loud=0.36, out=0.25, **V)])
voice('lion', mix(L('fk:lion3', 1, 0.72), L('fa:lion_attack2', 0.8, 0.7, 3.6, 5.3, at=0.3), L('st:lion-roar-02', 0.6, 0.6), long=2.9, loud=0.48, out=0.6, **V),
      [mix(L('fk:lion1', 1, 0.72, 0, 1.0), long=1.1, loud=0.38, out=0.3, **V), mix(L('fk:lion2', 1, 0.75, 0.16, 1.14), long=1.1, loud=0.38, out=0.3, **V)],
      [mix(L('fa:lion_select1', 1, 0.75), L('st:tiger-snarl-04', 0.4, 0.7, 0.6, 1.3), long=0.9, loud=0.36, out=0.2, **V), mix(L('st:lion-roar-02', 1, 0.8, 0.8, 1.7), long=0.95, loud=0.36, out=0.25, **V)])
voice('serpent', mix(L('st:snake-cobra-1', 1, 0.55, 0.9, 2.4), L('st:alligator-1', 0.8, 0.55), L('st:rattlesnake-1', 0.35, 0.7, 0.2, 2.0), long=2.6, k=2.4, loud=0.42, out=0.7),
      [mix(L('st:snake-cobra-2', 1, 0.6), L('st:alligator-1', 0.5, 0.65, 0, 0.6), long=1.0, k=2, loud=0.32, out=0.25), mix(L('st:snake-cobra-1', 1, 0.65, 1.5, 2.3), long=1.0, k=2, loud=0.32, out=0.25)],
      [mix(L('st:alligator-1', 1, 0.7, 0, 0.7), L('st:snake-cobra-2', 0.6, 0.8), long=0.8, k=2, loud=0.34, out=0.2), mix(L('st:alligator-1', 1, 0.8, 0.7, 1.5), L('st:snake-cobra-2', 0.5, 0.9), long=0.8, k=2, loud=0.34, out=0.2)])
voice('bull', mix(L('st:cow-2', 1, 0.6, 0.18, 2.1), L('fa:cattle_05', 0.7, 0.6, 0.8, 2.2), L('st:bear-01', 0.8, 0.55, at=0.1), L('st:lion-roar-02', 0.4, 0.5), long=3.0, loud=0.44, out=0.6, k=2.3),
      [mix(L('st:horse-snort-01', 1, 0.6), L('st:grunt-large-1', 0.6, 0.7), long=1.0, loud=0.36, out=0.2, **V), mix(L('st:horse-snort-01', 1, 0.7), L('fa:cattle_02', 0.7, 0.55, 0.7, 1.3), long=1.0, loud=0.36, out=0.2, **V)],
      [mix(L('st:cow-2', 1, 0.65, 0.7, 1.3), L('st:grunt-large-2', 0.6, 0.6), long=0.9, loud=0.36, out=0.2, **V), mix(L('fa:cattle_04', 1, 0.6, 0.6, 1.2), L('st:bear-02', 0.5, 0.6), long=0.9, loud=0.36, out=0.2, **V)])
voice('eagle', mix(L('fa:peacock_call_01', 1, 0.62, 0.3, 1.4), L('st:bird-raven-01', 0.7, 0.55, 2.7, 3.6), L('st:elephant-1', 0.6, 0.6), L('st:tiger-roar-02', 0.4, 0.6), long=2.6, loud=0.42, out=0.5, k=2),
      [mix(L('st:bird-raven-01', 1, 0.6, 0.2, 0.9), L('st:elephant-2', 0.4, 0.7, 0, 0.6), long=1.0, loud=0.34, out=0.2, k=2), mix(L('st:bird-raven-01', 1, 0.65, 2.9, 3.6), L('fa:peacock_call_01', 0.5, 0.75, 0.45, 0.9), long=1.0, loud=0.34, out=0.2, k=2)],
      [mix(L('fa:peacock_call_01', 1, 0.8, 0.45, 1.0), L('st:bird-raven-01', 0.6, 0.6, 0.2, 0.7), long=0.7, loud=0.34, out=0.2, k=2), mix(L('st:elephant-2', 1, 0.75, 0.22, 0.9), L('st:bird-raven-01', 0.6, 0.6, 1.4, 2.0), long=0.8, loud=0.34, out=0.2, k=2)])
voice('wolf', mix(L('st:werewolf_howl-01', 1, 0.62, 0.2, 2.6), L('st:wolf-growl-01', 0.8, 0.6, 0.3, 2.2), L('st:werewolf_snarl-01', 0.4, 0.6, 0, 1.4), long=3.4, loud=0.44, out=0.8, k=2.2),
      [mix(L('st:werewolf_snarl-01', 1, 0.62, 0.05, 0.8), L('st:wolf-growl-01', 0.6, 0.6, 0.5, 1.2), long=1.0, loud=0.36, out=0.2, **V), mix(L('st:werewolf_growl-02', 1, 0.7, 2.2, 2.8), L('st:bear-01', 0.5, 0.6), long=0.9, loud=0.36, out=0.2, **V)],
      [mix(L('st:werewolf_snarl-01', 1, 0.75, 0.9, 1.5), L('st:growl-large-3', 0.6, 0.7), long=0.8, loud=0.36, out=0.2, **V), mix(L('st:bear-01', 1, 0.75), L('st:werewolf_snarl-01', 0.4, 0.8, 0.1, 0.6), long=0.85, loud=0.36, out=0.2, **V)])
voice('shark', mix(L('st:alligator-1', 1, 0.5), L('st:roar-dragon-1', 0.7, 0.5), L('st:tiger-snarl-03', 0.5, 0.5, 0.7, 2.0), L('goo:bubble_01', 0.3, 0.4, at=0.2), long=3.0, loud=0.44, out=0.7, k=2.6),
      [mix(L('st:alligator-1', 1, 0.6, 0, 0.7), L('st:roar-large-1', 0.5, 0.6), long=1.0, loud=0.36, out=0.2, **V), mix(L('st:tiger-snarl-02', 1, 0.55, 0.5, 1.2), L('st:grunt-large-1', 0.6, 0.6), long=1.0, loud=0.36, out=0.2, **V)],
      [mix(L('st:bear-02', 1, 0.55), L('goo:bubble_01', 0.4, 0.5), long=1.0, loud=0.36, out=0.2, **V), mix(L('st:alligator-1', 1, 0.65, 0.8, 1.6), long=0.95, loud=0.36, out=0.2, **V)])
voice('kraken', mix(L('fa:elephant_trained1', 1, 0.5, 0.2, 2.0), L('fa:elephant_attack3', 0.7, 0.45, 0.3, 1.6), L('st:alligator-1', 0.5, 0.5), L('goo:bubble_01', 0.5, 0.4), L('goo:bubble_03', 0.4, 0.4, at=0.8), long=3.2, loud=0.44, out=0.8, k=2.4),
      [mix(L('fa:elephant_select1', 1, 0.5), L('goo:slime_09', 0.7, 0.5), long=1.1, loud=0.34, out=0.2, **V), mix(L('fa:elephant_attack3', 1, 0.55, 0.4, 1.0), L('goo:bubble_01', 0.7, 0.5), long=1.0, loud=0.34, out=0.2, **V)],
      [mix(L('fa:elephant_death2', 1, 0.6, 0.4, 1.1), L('goo:slime_10', 0.6, 0.5), long=1.0, loud=0.34, out=0.2, **V), mix(L('fa:elephant_select2', 1, 0.55, 0.3, 0.9), L('goo:bubble_02', 0.7, 0.6), long=0.95, loud=0.34, out=0.2, **V)])
# ---- announcer and buttons ----
for n in ('round_1', 'round_2', 'final_round', 'fight', 'winner', 'you_win', 'you_lose', 'choose_your_character', 'flawless_victory', 'time', 'combo', 'prepare_yourself', 'player_1', 'player_2'): S['say_' + n] = mix(L(f'say:{n}'), k=1.8, loud=0.34, level=0.92, out=0.05, low=0.5)
S['click'] = mix(L('ui:switch3'), loud=0.16, level=0.5); S['pick'] = mix(L('if:drop_002'), L('imp:impactSoft_medium_001', 0.7, 1), loud=0.22, level=0.6); S['go'] = mix(L('if:confirmation_002'), L('imp:impactSoft_heavy_001', 0.8, 1), loud=0.28, level=0.7); S['back'] = mix(L('if:back_002'), loud=0.18, level=0.5); S['empty'] = mix(L('if:error_004'), loud=0.14, level=0.4)
S['build'] = mix(L('goo:slime_09', 1, 0.7), L('imp:impactSoft_heavy_002', 0.8, 0.9), L('sw:Swish 6', 0.6, 0.5), long=0.6, loud=0.26)

def write(name, y, rate, ch=1):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, name], input=y.astype(np.float32).tobytes()); p.check_returncode()

gap = np.zeros(int(0.12 * SR)); head = np.zeros(int(0.30 * SR)); head[int(0.10 * SR)] = 1.0; head[int(0.10 * SR) + 1] = -1.0; parts, at, table = [head], len(head), {}
for k, y in S.items(): table[k] = [round(at / SR, 5), round(len(y) / SR, 5)]; parts += [y, gap]; at += len(y) + len(gap)
os.makedirs('assets', exist_ok=True); Y = np.concatenate(parts); write('assets/sfx.mp3', Y, '96k')

def music(src, out, a, b, gain, rate='112k'):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), '-t', str(b - a + 1.5), '-i', f'{AD}/music/{src}', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout; x = np.frombuffer(r, dtype=np.float32).reshape(-1, 2).astype(np.float64); x = x / np.abs(x).max() * gain; n, k = int((b - a) * SR), int(1.2 * SR); t = np.linspace(0, 1, k)[:, None]
    if len(x) >= n + k: x = x[: n + k].copy(); x[:k] = x[:k] * np.sqrt(t) + x[n:n + k] * np.sqrt(1 - t); x = x[:n]
    write(out, x.reshape(-1), rate, 2); return len(x) / SR
if '--sfx' not in sys.argv:
    M = {'fight': music('Taiko_1.ogg', 'assets/fight.mp3', *json.loads(os.environ.get('FIGHT', '[33.5, 73.5]')), 0.8), 'menu': music('Taiko_2.ogg', 'assets/menu.mp3', *json.loads(os.environ.get('MENU', '[88, 134]')), 0.7)}
    print(M)
used[('music: Taiko 1 and Taiko 2, from the game 0 A.D.', 'Wildfire Games (wildfiregames.com)', 'CC BY-SA 3.0', WFG)] = 1
json.dump({'mark': 0.10, 'at': table, 'credits': sorted([list(k) for k in used])}, open('src/core/sounds.json', 'w'), separators=(',', ':'))
print(len(S), 'sounds', round(len(Y) / SR, 1), 's', os.path.getsize('assets/sfx.mp3') // 1024, 'KB', len(used), 'sources')
