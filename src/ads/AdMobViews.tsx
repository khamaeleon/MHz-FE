import { useEffect, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import {
  BannerAd,
  BannerAdSize,
  NativeAd,
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  TestIds,
} from 'react-native-google-mobile-ads';

import { radius } from '../theme';
import { themedStyles } from '../useTheme';
import { getAdUnits, loadAdSettingsWithin } from './adSettings';
import { useTestAds } from './config';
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
    // 서버 광고 단위 설정도 기다린다(최대 1.5초, 못 받으면 기본값)
    void Promise.all([initAds(), loadAdSettingsWithin(1500)]).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

/**
 * LIVE 그리드 네이티브 광고를 칸 번호(slot)별로 앱 전체에서 받아 두고 다시 쓴다.
 * 목록은 화면 밖으로 멀리 나간 칸을 지웠다가 다시 만들기 때문에, 칸 화면이 광고를 직접 들고 있으면
 * 스크롤할 때마다 새로 요청해서 요청 수만 늘고 노출 비율이 떨어진다.
 * - 새 광고는 앱 실행 직후와, 다른 탭에서 LIVE 탭으로 돌아올 때(refreshNativeAds)만 받는다.
 * - 새 광고를 받는 동안은 이전 광고를 그대로 보여 주고, 못 받으면(no-fill 등) 이전 광고를 계속 쓴다.
 * - 구글 권장대로 받은 지 1시간이 지난 광고는 쓰지 않는다. 못 받은 칸은 같은 세대 안에서 1분 뒤에야 다시 요청한다.
 */
const AD_MAX_AGE_MS = 60 * 60_000;
const RETRY_AFTER_MS = 60_000;

type SlotEntry = {
  ad: NativeAd | null;
  at: number;
  /** 어느 새로고침 세대에 받은(또는 실패한) 결과인지 */
  gen: number;
  loading: Promise<NativeAd | null> | null;
};
const slotAds = new Map<number, SlotEntry>();
let generation = 0;
const listeners = new Set<() => void>();

const isFresh = (e: SlotEntry | undefined): e is SlotEntry & { ad: NativeAd } =>
  !!e?.ad && Date.now() - e.at < AD_MAX_AGE_MS;

/** 탭 전환 애니메이션·첫 그리기가 끝날 때까지 기다리는 시간, 칸끼리 요청 간격 */
const REFRESH_DELAY_MS = 600;
const REFRESH_STAGGER_MS = 400;
let refreshTimers: ReturnType<typeof setTimeout>[] = [];

/**
 * LIVE 탭에 다시 들어올 때 호출: 화면에 있는 광고 칸들이 새 광고를 받는다.
 * 바로 돌아오며 탭 전환을 막지 않게, 전환이 끝난 뒤 칸마다 시간 간격을 두고 비동기로 요청한다.
 * 받는 동안은 이전 광고가 그대로 보인다.
 */
export function refreshNativeAds() {
  refreshTimers.forEach(clearTimeout);
  generation += 1;
  refreshTimers = [...listeners].map((fn, i) => setTimeout(fn, REFRESH_DELAY_MS + i * REFRESH_STAGGER_MS));
}

function loadSlotAd(slot: number): Promise<NativeAd | null> {
  const e = slotAds.get(slot);
  if (e?.loading) return e.loading;
  if (e && e.gen === generation) {
    if (isFresh(e)) return Promise.resolve(e.ad);
    if (!e.ad && Date.now() - e.at < RETRY_AFTER_MS) return Promise.resolve(null);
  }
  const gen = generation;
  const previous = isFresh(e) ? e : null;
  const unitId = useTestAds ? TestIds.NATIVE : getAdUnits().liveNative;
  const loading = NativeAd.createForAdRequest(unitId)
    .then((ad) => {
      slotAds.set(slot, { ad, at: Date.now(), gen, loading: null });
      // 이전 광고는 칸이 새 광고로 바꿔 그린 뒤에 정리한다
      if (e?.ad) {
        const old = e.ad;
        setTimeout(() => old.destroy(), 2_000);
      }
      return ad as NativeAd | null;
    })
    .catch(() => {
      // 새 광고를 못 받으면 아직 유효한 이전 광고를 계속 쓴다
      slotAds.set(slot, previous ? { ...previous, gen, loading: null } : { ad: null, at: Date.now(), gen, loading: null });
      return previous?.ad ?? null;
    });
  slotAds.set(slot, { ad: e?.ad ?? null, at: e?.at ?? 0, gen: e?.gen ?? -1, loading });
  return loading;
}

function useSlotAd(slot: number, ready: boolean): NativeAd | null {
  const [ad, setAd] = useState<NativeAd | null>(() => {
    const e = slotAds.get(slot);
    return isFresh(e) ? e.ad : null;
  });
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const load = () => void loadSlotAd(slot).then((next) => alive && setAd(next));
    load();
    listeners.add(load);
    return () => {
      alive = false; // 칸이 지워져도 광고는 캐시에 남겨 다음에 다시 쓴다
      listeners.delete(load);
    };
  }, [slot, ready]);
  return ad;
}

/** LIVE 그리드 칸: 네이티브 광고 (위 16:10 미디어, 아래 제목·광고주) */
export function NativeGridAd({ slot, fallback }: { slot: number; fallback: ReactNode }) {
  const styles = useStyles();
  const ready = useAdsReady();
  const native = useSlotAd(slot, ready);

  if (!native) return <>{fallback}</>;

  return (
    <NativeAdView nativeAd={native} style={styles.card}>
      <View style={styles.thumb}>
        {/* 크기를 직접 준다: absoluteFill 로만 두면 Android 에서 미디어 뷰 크기가 0 으로 잡혀 이미지가 안 붙었다
            (라이브러리는 크기가 0보다 커야 이미지를 붙인다). 라이브러리가 넣는 aspectRatio 는 덮어쓴다 */}
        <NativeMediaView resizeMode="cover" style={styles.media} />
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
  const styles = useStyles();
  const ready = useAdsReady();
  const [failed, setFailed] = useState(false);

  if (!ready || failed) return <>{fallback}</>;
  return (
    <View style={styles.bannerWrap}>
      <BannerAd
        unitId={useTestAds ? TestIds.BANNER : getAdUnits().scheduleBanner}
        size={BannerAdSize.BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  card: { flex: 1 },
  thumb: {
    // 3:2 — 광고 칸 미디어 뷰가 AdMob 권장 최소 120×120 을 넘게(2열 폭 약 184 → 높이 약 123). 채널 카드·광고 칸·광고 대체 칸이 같은 비율
    aspectRatio: 3 / 2,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  media: { width: '100%', height: '100%', aspectRatio: undefined },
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
}));
