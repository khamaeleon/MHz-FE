import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  BannerAd,
  BannerAdSize,
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  TestIds,
  useNativeAd,
} from 'react-native-google-mobile-ads';

import { colors, radius } from '../theme';
import { AD_UNITS, useTestAds } from './config';
import { initAds } from './init';

/**
 * 실제 AdMob 광고 화면. react-native-google-mobile-ads 를 바로 import 하므로
 * 이 파일은 Expo Go 가 아닐 때만 불러온다(src/components/AdSlot.tsx 의 조건부 require).
 * 광고를 못 받으면(no-fill·오류) fallback(플레이스홀더)을 그려 자리 크기를 유지한다.
 */

/** SDK 초기화(추적 허용·동의 포함)가 끝난 뒤에 광고를 요청한다 */
function useAdsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void initAds().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

/** LIVE 그리드 칸: 네이티브 광고 (위 16:10 미디어, 아래 제목·광고주) */
export function NativeGridAd({ fallback }: { fallback: ReactNode }) {
  const ready = useAdsReady();
  const ad = useNativeAd({
    adUnitId: ready ? (useTestAds ? TestIds.NATIVE : AD_UNITS.liveNative) : null,
  });

  if (ad.status !== 'loaded' || !ad.nativeAd) return <>{fallback}</>;
  const native = ad.nativeAd;

  return (
    <NativeAdView nativeAd={native} style={styles.card}>
      <View style={styles.thumb}>
        <NativeMediaView resizeMode="cover" style={StyleSheet.absoluteFill} />
        <View style={styles.badge}>
          <Text style={styles.badgeText}>AD</Text>
        </View>
      </View>
      <NativeAsset assetType={NativeAssetType.HEADLINE}>
        <Text style={styles.name} numberOfLines={1}>
          {native.headline}
        </Text>
      </NativeAsset>
      {native.advertiser ? (
        <NativeAsset assetType={NativeAssetType.ADVERTISER}>
          <Text style={styles.sub} numberOfLines={1}>
            {native.advertiser}
          </Text>
        </NativeAsset>
      ) : (
        <NativeAsset assetType={NativeAssetType.BODY}>
          <Text style={styles.sub} numberOfLines={1}>
            {native.body}
          </Text>
        </NativeAsset>
      )}
    </NativeAdView>
  );
}

/** 편성 탭 목록 배너: 표준 320×50, 바깥 높이는 AdBanner 가 고정 */
export function ScheduleBannerAd({ fallback }: { fallback: ReactNode }) {
  const ready = useAdsReady();
  const [failed, setFailed] = useState(false);

  if (!ready || failed) return <>{fallback}</>;
  return (
    <View style={styles.bannerWrap}>
      <BannerAd
        unitId={useTestAds ? TestIds.BANNER : AD_UNITS.scheduleBanner}
        size={BannerAdSize.BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1 },
  thumb: {
    aspectRatio: 16 / 10,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  name: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 8 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  bannerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
