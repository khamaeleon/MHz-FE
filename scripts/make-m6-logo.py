#!/usr/bin/env python3
"""
기존 MHz 로고(막대 M + 흰 Hz)에서 막대 M 만 M6(막대 M + 6) 으로 바꾼다 (2026-12-14 사용자 요청).

M6 모양은 시안(assets/design/icon-source-m6-live.png, 922×492 에 시안 3개)의 세 번째 패널에서 떼어 낸다.
시안 속 로고가 작아서(약 173px)
  1) 흰 정도(알파)를 구하고 잡티를 거른 뒤 16배로 키워 흐림 + 문턱값으로 가장자리를 매끈하게 하고
  2) 따로 떨어진 막대 3개는 둥근 사각형으로, 오른쪽 큰 막대는 바닥까지 + '6' 고리와 얇은 틈으로 다시 그린 다음
  3) 필요한 크기로 줄이면서 안티에일리어싱한다. (오른쪽 아래 ✦ 는 생성 도구 워터마크라 쓰지 않는다)

바꾸는 원본은 이전 MHz 파일들(assets/design/backup-mhz-20261214/). 각 파일에서 파란 M 자리(위치·높이)를 찾아
M6 를 같은 높이·같은 파랑으로 넣고, Hz 는 원래 간격을 지켜 옆으로 옮긴다(M6 가 M 보다 넓으면 그만큼).
  assets/icon.png, adaptive-icon.png   가운데 정렬 유지
  assets/splash-icon.png, logo.png     폭이 달라지면 캔버스를 그만큼 늘린다(Logo.tsx RATIO·AnimatedSplash SRC_W 와 맞춘다)
  ../MHz-BE/src/admin/logo.png(= logo.png), favicon.png(아이콘 64px)

사용법 (Pillow, numpy, scipy 필요 — 시스템 python 에 없으면 venv):
  python3 scripts/make-m6-logo.py
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/design/icon-source-m6-live.png')
S = 16  # 키우는 배율

im = np.asarray(Image.open(SRC).convert('RGB')).astype(float)
BG = np.array([64, 83, 246], float)


def alpha_native(x0, x1, y0, y1, pad=6):
    reg = im[y0 - pad:y1 + pad + 1, x0 - pad:x1 + pad + 1]
    a = np.clip(((reg[..., :2] - BG[:2]) / (255 - BG[:2])).mean(axis=2), 0, 1)
    return ndimage.median_filter(a, size=3)


def big_mask(x0, x1, y0, y1, pad=6):
    a = alpha_native(x0, x1, y0, y1, pad)
    big = ndimage.gaussian_filter(ndimage.zoom(a, S, order=1), sigma=S * 0.9)
    m = big > 0.5
    ys, xs = np.where(m)
    # 원본 좌표계에서의 위치(패널 기준)도 함께 돌려준다
    box = ((x0 - pad) + xs.min() / S, (y0 - pad) + ys.min() / S, (x0 - pad) + (xs.max() + 1) / S, (y0 - pad) + (ys.max() + 1) / S)
    return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1], box


def rounded_rect(h, w, r):
    yy, xx = np.mgrid[0:h, 0:w]
    cx = np.clip(xx, r, w - 1 - r)
    cy = np.clip(yy, r, h - 1 - r)
    return (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r


def straighten_bars(m):
    """사각형에 가까운 덩어리(테두리 상자를 90% 이상 채운 막대)는 그 상자 크기의 둥근 사각형으로 바꾼다.
    구멍이 있는 '6' 덩어리는 그대로 두고, 아주 작은 잡티는 지운다"""
    lab, n = ndimage.label(m)
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    out = m.copy()
    for i, sl in enumerate(ndimage.find_objects(lab), start=1):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if sizes[i - 1] < 0.01 * m.sum():
            out[sl][lab[sl] == i] = False
        elif sizes[i - 1] / (h * w) > 0.9:
            out[sl] = (out[sl] & (lab[sl] != i)) | rounded_rect(h, w, int(w * 0.09))
    return out


def ellipse(shape, cy, cx, ry, rx):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    return ((yy - cy) / ry) ** 2 + ((xx - cx) / rx) ** 2 <= 1


def rebuild_six(m):
    """오른쪽 큰 막대를 원본처럼 바닥까지 내려오는 둥근 사각형으로 다시 그리고, '6'의 고리(타원)와는 얇은 틈을 둔다.
    작은 원본을 키우면 이 틈이 흐려져 막대 아랫부분이 뭉개지기 때문. '6'(세 번째 막대가 내려와 고리로 이어지는 덩어리)은
    그대로 두되 고리의 오른쪽 절반은 정확한 타원으로 다듬는다."""
    lab, n = ndimage.label(m)
    best, six_id, hole = 0, 0, None
    for i in range(1, n + 1):
        c = lab == i
        h = ndimage.binary_fill_holes(c) & ~c
        if h.sum() > best:
            best, six_id, hole = h.sum(), i, h
    six = lab == six_id
    hy, hx = np.where(hole)
    cy, cx = (hy.min() + hy.max()) / 2, (hx.min() + hx.max()) / 2
    ry_in, rx_in = (hy.max() - hy.min()) / 2, (hx.max() - hx.min()) / 2
    sy, sx = np.where(six)
    t = sy.max() - hy.max()  # 고리 두께(구멍 아래 ~ 덩어리 바닥)
    ry_out, rx_out = ry_in + t, rx_in + t
    gap = max(2, round(t * 0.22))
    outer = ellipse(m.shape, cy, cx, ry_out, rx_out)
    ring = outer & ~ellipse(m.shape, cy, cx, ry_in, rx_in)
    yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    right = (xx >= cx) & (yy >= cy - ry_out)
    six = (six & ~right) | (ring & right)
    # 오른쪽 큰 막대: '6' 이 아닌 덩어리 중 가장 오른쪽
    others = [i for i in range(1, n + 1) if i != six_id]
    bar_id = max(others, key=lambda i: np.where(lab == i)[1].mean())
    by, bx = np.where(lab == bar_id)
    top, bottom, bx0, bx1 = by.min(), m.shape[0] - 1, bx.min(), bx.max()
    w = bx1 - bx0 + 1
    bar = np.zeros_like(m)
    bar[top:bottom + 1, bx0:bx1 + 1] = rounded_rect(bottom - top + 1, w, int(w * 0.09))
    gap_zone = ellipse(m.shape, cy, cx, ry_out + gap, rx_out + gap)
    rest = m & (lab != six_id) & (lab != bar_id)
    return rest | six | (bar & ~gap_zone)


mark, mark_box = big_mask(660, 833, 152, 289)
mark = straighten_bars(mark)
mark = rebuild_six(mark)


def render(mask, size, color):
    """마스크를 size(w,h)로 줄여 color 의 RGBA 이미지로"""
    a = Image.fromarray((mask * 255).astype(np.uint8)).resize(size, Image.LANCZOS)
    img = Image.new('RGBA', size, color + (0,))
    img.putalpha(a)
    return img


BASE = os.path.join(ROOT, 'assets/design/backup-mhz-20261214')
mw, mh = mark.shape[1], mark.shape[0]


def swap_m(name, recenter):
    """name 의 파란 M 을 M6 로 바꾼 RGBA 이미지. recenter=True 면 같은 캔버스에서 가운데 정렬 유지, 아니면 폭을 늘린다"""
    src = Image.open(os.path.join(BASE, name)).convert('RGBA')
    a = np.asarray(src).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    blue = (b > r + 80) & (al > 128)
    by, bx = np.where(blue)
    m0, m1, top, bot = bx.min(), bx.max(), by.min(), by.max()
    color = tuple(int(v) for v in np.median(a[blue][:, :3], axis=0))
    opaque = a[0, 0, 3] == 255
    bg = tuple(int(v) for v in a[0, 0, :3]) + (255,) if opaque else (0, 0, 0, 0)
    h = bot - top + 1
    w6 = round(h * mw / mh)
    delta = w6 - (m1 - m0 + 1)
    W = src.width + (0 if recenter else delta)
    out = Image.new('RGBA', (W, src.height), bg)
    shift = -delta // 2 if recenter else 0  # 가운데 정렬이면 왼쪽으로 절반
    # Hz(파란 M 오른쪽 전부)를 delta 만큼 옮겨 붙이고, M 자리에는 M6
    right = src.crop((m1 + 1, 0, src.width, src.height))
    out.alpha_composite(right, (m1 + 1 + delta + shift, 0))
    out.alpha_composite(render(mark, (w6, h), color[:3]), (m0 + shift, top))
    if recenter and m0 > 0:
        left = src.crop((0, 0, m0, src.height))  # M 왼쪽 여백(배경)
        out.alpha_composite(left, (shift, 0))
    print(name, '색', color[:3], 'M', m1 - m0 + 1, '→', w6, '폭', src.width, '→', W)
    return out


def save(img, rel):
    img.save(os.path.join(ROOT, rel))
    print('저장', rel, img.size)


icon = swap_m('icon.png', recenter=True).convert('RGB')
save(icon, 'assets/icon.png')
save(swap_m('adaptive-icon.png', recenter=True), 'assets/adaptive-icon.png')
save(swap_m('splash-icon.png', recenter=False), 'assets/splash-icon.png')
logo = swap_m('logo.png', recenter=False)
save(logo, 'assets/logo.png')

be = os.path.join(os.path.dirname(ROOT), 'MHz-BE', 'src', 'admin')
if os.path.isdir(be):
    logo.save(os.path.join(be, 'logo.png'))
    icon.resize((64, 64), Image.LANCZOS).save(os.path.join(be, 'favicon.png'))
    print('저장 MHz-BE src/admin/logo.png, favicon.png')
