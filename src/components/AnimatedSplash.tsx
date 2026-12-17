import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';

/**
 * 움직이는 스플래시 — 시안 4번 '오로라 + 떨어지는 로고'(2026-12-17 결정, 시안: assets/design/splash-bg/).
 * 1) 네이티브(정지) 스플래시는 배경색만(로고 없음, app.json) → 이 화면이 같은 색에서 오로라 배경을 서서히 띄운다
 * 2) 출렁이는 파형 두 줄이 왼쪽에서 크게 출렁이며 들어와 잦아들고, 이후에도 옅게 계속 물결친다
 * 3) 흰 로고를 글자 6조각(M 막대 1·2·3 · 막대4+6 · H · z)으로 잘라 하늘에서 하나씩 떨어뜨려 통통 튀며 자리 잡게 하고,
 *    다 모이면 한 번 숨 쉬듯 커졌다 돌아온다. 오로라는 계속 천천히 옆으로 흐른다
 * visible 이 false 가 되면 서서히 사라지고 onHidden 을 부른다. '동작 줄이기' 설정이면 움직임 없이 오로라 + 완성된 로고만.
 */

/** 네이티브 스플래시 배경색 = 오로라 이미지 가운데 색 (app.json expo-splash-screen backgroundColor 와 같게) */
const BG = '#040413';
/** splash-icon.png 원본 크기(px)와 글자 사이 빈칸 가운데에서 자른 경계(px) */
const SRC_W = 1002;
const SRC_H = 376;
const CUTS = [0, 109, 190.5, 271, 451, 769, 1002];
/** aurora.jpg 비율(853×1280) */
const AURORA_RATIO = 853 / 1280;
/** wave*.png 1200×120: 가로는 물결 주기의 배수라 왼쪽으로 절반만큼 흘리면 끊김 없이 이어진다 */
const WAVE_H = 56;

const DROP_START = 500; // 파형이 들어온 뒤 첫 조각이 떨어지기 시작
const DROP_GAP = 140; // 조각 사이 간격
const DROP_MS = 750; // 한 조각이 떨어져 자리 잡는 시간
const SETTLE_AT = DROP_START + DROP_GAP * (CUTS.length - 2) + DROP_MS + 150;

const logo = require('../../assets/splash-icon.png');
const aurora = require('../../assets/splash/aurora.jpg');
const waveImages = [require('../../assets/splash/wave1.png'), require('../../assets/splash/wave2.png')];

type Props = {
  visible: boolean;
  /** 첫 화면을 그렸을 때 한 번 (여기서 네이티브 스플래시를 내린다) */
  onShown: () => void;
  /** 사라지는 애니메이션이 끝났을 때 */
  onHidden: () => void;
};

const timing = (v: Animated.Value, toValue: number, duration: number, easing: (t: number) => number, delay = 0) =>
  Animated.timing(v, { toValue, duration, easing, delay, useNativeDriver: true });

export function AnimatedSplash({ visible, onShown, onHidden }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const logoW = Math.min(220, W * 0.56);
  const logoH = (SRC_H * logoW) / SRC_W;
  const scale = logoW / SRC_W;
  // 오로라는 화면 높이를 채우고(cover) 남는 가로 폭 안에서 좌우로 흐른다
  const auroraW = Math.max(W, H * AURORA_RATIO);
  const pan = (auroraW - W) / 2;

  const opacity = useRef(new Animated.Value(1)).current; // 전체(사라질 때)
  const bgIn = useRef(new Animated.Value(0)).current; // 오로라 나타나기
  const drift = useRef(new Animated.Value(0)).current; // 오로라 흐름 0↔1
  const waves = useRef(waveImages.map(() => ({ enter: new Animated.Value(0), ripple: new Animated.Value(0) }))).current;
  const drops = useRef(CUTS.slice(1).map(() => new Animated.Value(0))).current;
  const settle = useRef(new Animated.Value(0)).current;
  const [loaded, setLoaded] = useState(false);
  const [reduce, setReduce] = useState<boolean | null>(null);
  const shownRef = useRef(false);

  // 오로라 이미지가 준비되면(또는 늦어도 0.8초 뒤) 네이티브 스플래시를 내린다 — 둘 다 같은 배경색이라 이어진다
  useEffect(() => {
    const show = () => {
      if (shownRef.current) return;
      shownRef.current = true;
      requestAnimationFrame(() => onShown());
    };
    if (loaded) show();
    const t = setTimeout(show, 800);
    return () => clearTimeout(t);
  }, [loaded, onShown]);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((r) => !cancelled && setReduce(r));
    return () => {
      cancelled = true;
    };
  }, []);

  // 연출 시작
  useEffect(() => {
    if (reduce === null) return;
    if (reduce) {
      // 동작 줄이기: 오로라와 완성된 로고만 바로
      bgIn.setValue(1);
      drops.forEach((d) => d.setValue(1));
      return;
    }
    const linear = Easing.linear;
    const anims: Animated.CompositeAnimation[] = [
      timing(bgIn, 1, 450, Easing.out(Easing.quad)),
      Animated.loop(
        Animated.sequence([
          timing(drift, 1, 8000, Easing.inOut(Easing.sin)),
          timing(drift, 0, 8000, Easing.inOut(Easing.sin)),
        ]),
      ),
      ...waves.flatMap((w, i) => [
        timing(w.enter, 1, 2400, Easing.out(Easing.quad), i * 120),
        Animated.loop(timing(w.ripple, 1, i === 0 ? 1100 : 1700, linear)),
      ]),
      ...drops.map((d, i) => timing(d, 1, DROP_MS, Easing.bezier(0.3, 0, 0.6, 1), DROP_START + i * DROP_GAP)),
      timing(settle, 1, 600, Easing.out(Easing.quad), SETTLE_AT),
    ];
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [reduce, bgIn, drift, waves, drops, settle]);

  // 사라지기
  useEffect(() => {
    if (visible) return;
    timing(opacity, 0, 380, Easing.in(Easing.quad)).start(() => onHidden());
  }, [visible, opacity, onHidden]);

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, styles.root, { opacity }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* 오로라 배경: 서서히 나타나 좌우로 천천히 흐른다 */}
      <Animated.Image
        source={aurora}
        onLoad={() => setLoaded(true)}
        fadeDuration={0}
        resizeMode="cover"
        style={{
          position: 'absolute',
          top: 0,
          left: (W - auroraW) / 2,
          width: auroraW,
          height: H,
          opacity: bgIn,
          transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [pan * 0.5, -pan * 0.5] }) }],
        }}
      />

      {/* 출렁이는 파형 두 줄(동작 줄이기면 없음) */}
      {!reduce &&
        waves.map((w, i) => (
          <Animated.View
            key={i}
            style={[
              styles.wave,
              {
                width: W * 2,
                top: H / 2 - WAVE_H / 2,
                opacity: w.enter.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }),
                transform: [
                  // 왼쪽 밖에서 들어오고(처음 35%) → 크게 출렁 → 잦아듦 → 한 번 더 → 옅게 유지
                  { translateX: w.enter.interpolate({ inputRange: [0, 0.35, 1], outputRange: [-W * 2, 0, 0] }) },
                  {
                    scaleY: w.enter.interpolate({
                      inputRange: [0, 0.35, 0.55, 0.75, 1],
                      outputRange: [0.3, 1.4, 0.5, 0.9, 0.45],
                    }),
                  },
                ],
              },
            ]}
          >
            <Animated.Image
              source={waveImages[i]}
              fadeDuration={0}
              resizeMode="stretch"
              style={{
                width: W * 2,
                height: WAVE_H,
                // 첫 줄은 왼쪽으로, 둘째 줄은 오른쪽으로 흐른다(이미지 절반 = 주기의 배수라 끊김 없음)
                transform: [
                  {
                    translateX: w.ripple.interpolate({ inputRange: [0, 1], outputRange: i === 0 ? [0, -W] : [-W, 0] }),
                  },
                ],
              }}
            />
          </Animated.View>
        ))}

      {/* 로고: 글자 조각이 하나씩 떨어져 통통 튀며 자리 잡는다 */}
      <Animated.View
        style={{
          width: logoW,
          height: logoH,
          transform: [{ scale: settle.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.05, 1] }) }],
        }}
      >
        {drops.map((d, i) => {
          const left = CUTS[i] * scale;
          const width = (CUTS[i + 1] - CUTS[i]) * scale;
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                left,
                top: 0,
                width,
                height: logoH,
                overflow: 'hidden',
                transformOrigin: 'bottom',
                opacity: d.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }),
                transform: [
                  {
                    translateY: d.interpolate({
                      inputRange: [0, 0.6, 0.74, 0.88, 1],
                      outputRange: [-logoH * 9, 0, -logoH * 0.14, 0, 0],
                    }),
                  },
                  { scaleY: d.interpolate({ inputRange: [0, 0.6, 0.74, 0.88, 1], outputRange: [1, 0.82, 1.04, 0.96, 1] }) },
                ],
              }}
            >
              <Image
                source={logo}
                fadeDuration={0}
                resizeMode="contain"
                style={{ position: 'absolute', top: 0, left: -left, width: logoW, height: logoH, tintColor: '#FFFFFF' }}
              />
            </Animated.View>
          );
        })}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: BG, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', zIndex: 100, elevation: 100 },
  // 파형은 화면 폭의 2배. 안쪽 이미지를 왼쪽으로 화면 폭만큼 흘려도 화면에는 늘 이어진 물결이 보인다(바깥은 root 가 자른다)
  wave: { position: 'absolute', left: 0, height: WAVE_H },
});
