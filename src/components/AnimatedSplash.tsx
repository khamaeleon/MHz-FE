import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet } from 'react-native';

/**
 * 움직이는 스플래시. 기본(네이티브) 스플래시와 같은 자리·같은 크기로 로고를 그린 뒤
 * 네이티브 스플래시를 내리고(onShown) 로고 뒤로 전파처럼 고리가 퍼진다 → 이어서 보이므로 바뀌는 티가 나지 않는다.
 * visible 이 false 가 되면 서서히 사라지고 onHidden 을 부른다. '동작 줄이기' 설정이면 고리 없이 로고만.
 *
 * 로고 크기는 app.json expo-splash-screen 의 imageWidth 와 같아야 한다(iOS 220, Android 170).
 * Android 12+ 는 스플래시 아이콘을 지름 192dp 원으로 잘라 보여 주므로, 로고 전체가 원 안에 들어가게 Android 만 작게 둔다.
 */

const BG = '#0E0E12';
const BLUE = 'rgb(57,88,255)';
/** splash-icon.png 원본 크기(px) */
const SRC_W = 1002;
const SRC_H = 376;
/** app.json expo-splash-screen imageWidth (android.imageWidth) */
const LOGO_W = Platform.OS === 'android' ? 170 : 220;
const LOGO_H = (SRC_H * LOGO_W) / SRC_W;
const RINGS = 3;
const RING_MS = 2400;
const RING_SIZE = 200;

const logo = require('../../assets/splash-icon.png');

type Props = {
  visible: boolean;
  /** 로고를 그렸을 때 한 번 (여기서 네이티브 스플래시를 내린다) */
  onShown: () => void;
  /** 사라지는 애니메이션이 끝났을 때 */
  onHidden: () => void;
};

export function AnimatedSplash({ visible, onShown, onHidden }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;
  const rings = useRef(Array.from({ length: RINGS }, () => new Animated.Value(0))).current;
  const [loaded, setLoaded] = useState(false);
  const shownRef = useRef(false);

  // 로고 이미지가 그려지면(또는 늦어도 0.8초 뒤) 네이티브 스플래시를 내린다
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

  // 전파 고리
  useEffect(() => {
    let cancelled = false;
    let anim: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce) return;
        anim = Animated.stagger(
          RING_MS / RINGS,
          rings.map((v) =>
            Animated.loop(
              Animated.timing(v, { toValue: 1, duration: RING_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            ),
          ),
        );
        anim.start();
      });
    return () => {
      cancelled = true;
      anim?.stop();
    };
  }, [rings]);

  // 사라지기
  useEffect(() => {
    if (visible) return;
    Animated.timing(opacity, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(
      () => onHidden(),
    );
  }, [visible, opacity, onHidden]);

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, styles.root, { opacity }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {rings.map((v, i) => (
        <Animated.View
          key={i}
          style={[
            styles.ring,
            {
              opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.45, 0] }),
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 2.6] }) }],
            },
          ]}
        />
      ))}
      <Image
        source={logo}
        style={{ width: LOGO_W, height: LOGO_H }}
        resizeMode="contain"
        onLoad={() => setLoaded(true)}
        fadeDuration={0}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: BG, alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 100 },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2,
    borderColor: BLUE,
  },
});
