#!/usr/bin/env python3
"""
로고 시안 이미지(어두운 배경 위 로고)에서 로고만 떼어 내 앱 아이콘 3종을 만든다.

  assets/icon.png           1024×1024, 배경 #0E0E12 불투명 (iOS·Expo 아이콘)
  assets/adaptive-icon.png  1024×1024, 투명 배경, 가운데 지름 66% 원 안 (Android 적응형 아이콘 전경)
  assets/splash-icon.png    로고만, 투명 배경 (스플래시; app.json imageWidth 로 크기 조절)

사용법 (Pillow, numpy 필요):
  python3 scripts/make-app-icons.py assets/design/icon-source-m6hz.webp [배경 R,G,B]
배경 색을 생략하면 이미지 가운데 위쪽에서 읽는다. 시안의 둥근 카드·바깥 여백은 배경으로 보고 버린다.
"""
import sys

import numpy as np
from PIL import Image

APP_BG = (14, 14, 18)  # #0E0E12, app.json backgroundColor 와 같게


def extract_logo(path, bg=None):
    im = np.asarray(Image.open(path).convert('RGB')).astype(float)
    h, w, _ = im.shape
    if bg is None:
        bg = im[int(h * 0.25), w // 2]  # 로고 위쪽 카드 배경
    bg = np.array(bg, float)
    # 배경과 섞인 정도로 알파를 구한다 (p = a·fg + (1-a)·bg)
    alpha = np.clip(((im - bg) / (255 - bg)).max(axis=2), 0, 1)
    alpha[alpha < 0.08] = 0  # 카드·바깥 여백의 미세한 색 차이·잡티 제거
    fg = np.clip(bg + (im - bg) / np.maximum(alpha[..., None], 1e-6), 0, 255)
    logo = Image.fromarray(np.dstack([fg, alpha * 255]).astype(np.uint8))  # 4채널 → RGBA
    ys, xs = np.where(alpha > 0.3)
    return logo.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def place(mark, canvas, width, bg):
    c = Image.new('RGBA', (canvas, canvas), bg)
    h = round(mark.height * width / mark.width)
    m = mark.resize((width, h), Image.LANCZOS)
    c.alpha_composite(m, ((canvas - width) // 2, (canvas - h) // 2))
    return c


if __name__ == '__main__':
    src = sys.argv[1]
    bg = tuple(int(v) for v in sys.argv[2].split(',')) if len(sys.argv) > 2 else None
    mark = extract_logo(src, bg)
    print('로고 크기', mark.size)
    place(mark, 1024, 760, APP_BG + (255,)).convert('RGB').save('assets/icon.png', optimize=True)
    place(mark, 1024, 600, (0, 0, 0, 0)).save('assets/adaptive-icon.png', optimize=True)
    pad = 24
    splash = Image.new('RGBA', (mark.width + pad * 2, mark.height + pad * 2), (0, 0, 0, 0))
    splash.alpha_composite(mark, (pad, pad))
    splash.save('assets/splash-icon.png', optimize=True)
    # 앱 안 헤더 로고 (투명, 여백 없이). 화면에서 22pt 높이로 쓰므로 @3x 이상 선명하게 높이 132px
    logo_h = 132
    mark.resize((round(mark.width * logo_h / mark.height), logo_h), Image.LANCZOS).save('assets/logo.png', optimize=True)
    print('저장: assets/icon.png, assets/adaptive-icon.png, assets/splash-icon.png, assets/logo.png')
