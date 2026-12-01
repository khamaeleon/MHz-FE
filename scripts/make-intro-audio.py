#!/usr/bin/env python3
"""
메가헤르츠(MHz) 스플래시용 10초 홍보 사운드를 합성해 MP3 로 저장한다.
샘플·외부 음원 없이 전부 코드로 만든 소리라 저작권 걱정 없이 쓸 수 있다.

구성
  0.0 ~ 1.6초  라디오 주파수를 맞추는 소리 (잡음 + 위로 휘는 휘파람 톤, 왼쪽→오른쪽)
  1.6초        채널이 잡히는 '딸깍'
  1.7 ~ 2.9초  시그니처 멜로디: 올라가는 종소리 4음 (E5 A5 B5 E6)
  2.9 ~ 7.5초  A장조 화음 + 은은한 패드 + 반짝이는 고음 아르페지오
  7.5 ~ 10초   잔향과 함께 페이드아웃

사용법 (numpy, lameenc 필요):
  python3 scripts/make-intro-audio.py assets/audio/mhz-intro.mp3
  python3 scripts/make-intro-audio.py assets/audio/mhz-intro-voice.mp3 voice.wav   # 음성 "메가헤르츠" 합치기

음성 파일(wav, 16비트)을 주면 화음이 터지는 3.1초에 가운데로 넣고, 말하는 동안 음악을 낮춘다(덕킹).
음성은 상업적으로 쓸 수 있는 것만 넣는다(macOS 'say' 음성은 개인·비상업 용도 전용이라 시안 확인용으로만).
"""
import sys

import numpy as np

SR = 44100
DUR = 10.0
N = int(SR * DUR)
rng = np.random.default_rng(7)  # 매번 같은 소리가 나오도록 고정


def t_axis(n):
    return np.arange(n) / SR


def note_hz(name):
    names = {'C': -9, 'C#': -8, 'D': -7, 'D#': -6, 'E': -5, 'F': -4, 'F#': -3, 'G': -2, 'G#': -1, 'A': 0, 'A#': 1, 'B': 2}
    pitch, octave = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((names[pitch] + (octave - 4) * 12) / 12)


def place(buf, sig, start, pan=0.0, gain=1.0):
    """스테레오 버퍼에 신호를 start 초 위치에 더한다. pan: -1 왼쪽 ~ 1 오른쪽"""
    i = int(start * SR)
    sig = sig[: max(0, N - i)]
    left = np.cos((pan + 1) * np.pi / 4)
    right = np.sin((pan + 1) * np.pi / 4)
    buf[0, i : i + len(sig)] += sig * gain * left
    buf[1, i : i + len(sig)] += sig * gain * right


def envelope(n, attack, release, curve=4.0):
    t = t_axis(n)
    env = np.minimum(1.0, t / max(attack, 1e-4))
    tail = np.exp(-curve * np.maximum(0, t - attack) / max(release, 1e-4))
    return env * tail


def bell(freq, length=1.6, index=2.2, ratio=3.5):
    """FM 합성 종소리: 밝게 시작해서 부드럽게 사라진다"""
    n = int(length * SR)
    t = t_axis(n)
    idx = index * np.exp(-t * 3.0)
    mod = np.sin(2 * np.pi * freq * ratio * t) * idx
    tone = np.sin(2 * np.pi * freq * t + mod)
    tone += 0.25 * np.sin(2 * np.pi * freq * 2 * t)  # 맑은 배음
    return tone * envelope(n, 0.004, length * 0.55)


def pad(freqs, length, attack=0.8):
    """살짝 어긋난 톱니파를 겹쳐 부드럽게 깎은 패드"""
    n = int(length * SR)
    t = t_axis(n)
    out = np.zeros(n)
    for f in freqs:
        for detune in (-0.12, 0.0, 0.12):
            ff = f * 2 ** (detune / 12)
            saw = 2 * ((ff * t) % 1.0) - 1
            out += saw
    out /= len(freqs) * 3
    # 간단한 저역 통과(이동 평균 두 번)로 거친 고음을 깎는다
    k = 24
    kernel = np.ones(k) / k
    out = np.convolve(np.convolve(out, kernel, 'same'), kernel, 'same')
    env = np.minimum(1.0, t / attack) * np.clip((length - t) / 2.5, 0, 1)
    return out * env


def tuning_sweep(length=1.6):
    n = int(length * SR)
    t = t_axis(n)
    # 대역 잡음: 흰 잡음을 짧게 평균 내고 고음을 조금 남긴 '라디오 지직' 소리
    noise = rng.standard_normal(n)
    noise = np.convolve(noise, np.ones(6) / 6, 'same') - np.convolve(noise, np.ones(60) / 60, 'same')
    flutter = 0.6 + 0.4 * np.sin(2 * np.pi * 7 * t) * np.sin(2 * np.pi * 1.3 * t)
    noise *= flutter * np.clip(1 - t / length, 0, 1) ** 0.6
    # 주파수를 돌리는 휘파람 톤: 300Hz → 1300Hz, 살짝 흔들림
    f = 300 * (1300 / 300) ** (t / length) * (1 + 0.01 * np.sin(2 * np.pi * 9 * t))
    phase = 2 * np.pi * np.cumsum(f) / SR
    whistle = np.sin(phase) * 0.35 * np.minimum(1, t / 0.2) * np.clip((length - t) / 0.25, 0, 1)
    return noise * 0.5 + whistle


def click(length=0.06):
    n = int(length * SR)
    t = t_axis(n)
    return np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 90) + 0.4 * rng.standard_normal(n) * np.exp(-t * 300)


def reverb(x, seconds=1.8, mix=0.28):
    """감쇠하는 잡음을 임펄스 응답으로 쓰는 간단한 잔향 (FFT 합성곱)"""
    n_ir = int(seconds * SR)
    t = t_axis(n_ir)
    ir = rng.standard_normal(n_ir) * np.exp(-t * 3.2)
    ir = np.convolve(ir, np.ones(8) / 8, 'same')  # 잔향 고음 살짝 줄이기
    ir /= np.sqrt(np.sum(ir**2))
    size = 1 << int(np.ceil(np.log2(len(x) + n_ir)))
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return x * (1 - mix) + wet * mix * 1.6


VOICE_AT = 3.1  # 음성 시작 시각(초): 화음이 터지는 순간


def load_voice(path):
    """wav 를 읽어 모노 44.1kHz 로 맞추고 앞뒤 무음을 잘라 낸다"""
    import wave

    with wave.open(path) as w:
        sr, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768
    x = x.reshape(-1, ch).mean(axis=1)
    if sr != SR:
        x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
    loud = np.where(np.abs(x) > 0.02)[0]
    x = x[max(0, loud[0] - 400) : loud[-1] + 2000]
    x = x / np.max(np.abs(x))
    # 끝을 살짝 부드럽게
    x[-800:] *= np.linspace(1, 0, 800)
    return x


def build(voice=None):
    mix = np.zeros((2, N))

    # 1) 튜닝: 왼쪽에서 오른쪽으로 지나가며 주파수를 맞춘다
    sweep = tuning_sweep()
    for k, p in enumerate(np.linspace(-0.7, 0.7, 8)):
        seg = sweep[k * len(sweep) // 8 : (k + 1) * len(sweep) // 8]
        place(mix, seg, k * 1.6 / 8, pan=p, gain=0.55)

    # 2) 채널이 잡히는 딸깍 + 짧게 올라가는 확인음
    place(mix, click(), 1.58, gain=0.5)
    place(mix, bell(note_hz('A5'), 0.25, index=1.0, ratio=2.0), 1.62, gain=0.25)

    # 3) 시그니처 멜로디: 올라가는 4음
    motif = [('E5', 1.72, -0.3), ('A5', 2.02, -0.1), ('B5', 2.32, 0.1), ('E6', 2.62, 0.3)]
    for name, start, pan in motif:
        place(mix, bell(note_hz(name), 1.8), start, pan=pan, gain=0.32)

    # 4) A장조 화음 종 + 베이스 + 패드
    for name, pan in (('A4', -0.25), ('C#5', 0.0), ('E5', 0.25)):
        place(mix, bell(note_hz(name), 3.2, index=1.6), 3.0, pan=pan, gain=0.22)
    bass_n = int(3.5 * SR)
    bt = t_axis(bass_n)
    bass = np.sin(2 * np.pi * note_hz('A2') * bt) * envelope(bass_n, 0.01, 1.6, 3.0)
    place(mix, bass, 3.0, gain=0.35)
    chord_pad = pad([note_hz('A3'), note_hz('C#4'), note_hz('E4'), note_hz('A4')], 6.5)
    place(mix, chord_pad, 2.8, pan=-0.15, gain=0.16)
    place(mix, chord_pad, 2.82, pan=0.15, gain=0.16)

    # 5) 반짝이는 고음 아르페지오 (점점 작게)
    sparkle = ['A6', 'E6', 'C#6', 'A5', 'E6', 'A6']
    for k, name in enumerate(sparkle):
        place(mix, bell(note_hz(name), 1.2, index=1.2), 4.2 + k * 0.33, pan=0.6 if k % 2 else -0.6, gain=0.13 * (1 - k / 9))

    # 잔향
    mix = np.vstack([reverb(mix[0]), reverb(mix[1])])

    # 음성: 말하는 동안 음악을 약 -7dB 낮추고(덕킹), 가운데에 살짝 잔향을 묻혀 얹는다
    if voice is not None:
        start, length = int(VOICE_AT * SR), len(voice)
        duck = np.ones(N)
        ramp = int(0.12 * SR)
        lo, hi = max(0, start - ramp), min(N, start + length + ramp * 3)
        shape = np.ones(hi - lo) * 0.45
        shape[:ramp] = np.linspace(1, 0.45, ramp)
        shape[-ramp * 3 :] = np.linspace(0.45, 1, ramp * 3)
        duck[lo:hi] = shape
        mix *= duck
        v = reverb(np.concatenate([voice, np.zeros(int(0.6 * SR))]), seconds=1.2, mix=0.15)
        place(mix, v, VOICE_AT, gain=0.75)

    # 끝부분 페이드아웃, 마스터 정리
    fade = np.clip((DUR - t_axis(N)) / 2.5, 0, 1) ** 1.5
    mix *= fade
    mix = np.tanh(mix * 1.4) / np.tanh(1.4)  # 부드러운 리미터
    mix *= 0.89 / np.max(np.abs(mix))  # 최고 레벨 약 -1dBFS
    return mix


def save_mp3(stereo, path):
    import lameenc

    enc = lameenc.Encoder()
    enc.set_bit_rate(192)
    enc.set_in_sample_rate(SR)
    enc.set_channels(2)
    enc.set_quality(2)
    pcm = (np.clip(stereo.T, -1, 1) * 32767).astype('<i2').tobytes()
    data = enc.encode(pcm) + enc.flush()
    with open(path, 'wb') as f:
        f.write(data)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'assets/audio/mhz-intro.mp3'
    voice = load_voice(sys.argv[2]) if len(sys.argv) > 2 else None
    audio = build(voice)
    save_mp3(audio, out)
    rms = 20 * np.log10(np.sqrt(np.mean(audio**2)))
    print(f'저장: {out} ({DUR:.1f}초, 최고 {20 * np.log10(np.max(np.abs(audio))):.1f}dBFS, 평균 {rms:.1f}dBFS)')
