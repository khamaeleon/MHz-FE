import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Text, View } from 'react-native';

import { adsAvailable } from '../ads/config';
import { radius } from '../theme';
import { themedStyles, useColors } from '../useTheme';

/**
 * 실제 광고 화면(AdMob). 네이티브 모듈을 쓰므로 Expo Go 에서는 불러오지 않는다(require 를 조건 안에).
 * 불러오지 못하면 아래 플레이스홀더만 보인다.
 */
const AdMob: typeof import('../ads/AdMobViews') | null = (() => {
  if (!adsAvailable) return null;
  try {
    return require('../ads/AdMobViews');
  } catch (e) {
    console.warn('[MHz] 광고 모듈을 불러오지 못해 광고 자리만 표시합니다.', e);
    return null;
  }
})();

/** 다른 탭에서 LIVE 탭으로 돌아올 때 광고 칸들이 새 광고를 받게 한다 (Expo Go 에서는 아무 일도 안 함) */
export function refreshLiveAds() {
  AdMob?.refreshNativeAds();
}

/**
 * LIVE 그리드 안의 광고 칸 (위치는 app/(tabs)/index.tsx 의 adPositions). AdMob 네이티브 광고(src/ads/AdMobViews).
 * Expo Go 이거나 광고를 못 받으면 같은 크기의 플레이스홀더를 보여 그리드가 어긋나지 않게 한다.
 * LIVE 목록이 갱신될 때 광고 뷰까지 다시 그리지 않게 memo.
 */
export const AdSlot = memo(function AdSlot({ slot }: { slot: number }) {
  const placeholder = <AdSlotPlaceholder slot={slot} />;
  return AdMob ? <AdMob.NativeGridAd slot={slot} fallback={placeholder} /> : placeholder;
});

function AdSlotPlaceholder({ slot }: { slot: number }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.card} accessibilityLabel="광고" testID={`ad-slot-${slot}`}>
      <View style={styles.thumb}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>AD</Text>
        </View>
        <Ionicons name="megaphone-outline" size={22} color={colors.textSecondary} />
        <Text style={styles.placeholder}>광고 영역</Text>
      </View>
      <Text style={styles.name} numberOfLines={1}>
        스폰서
      </Text>
      <Text style={styles.sub} numberOfLines={1}>
        광고가 여기에 표시돼요
      </Text>
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  card: { flex: 1 },
  thumb: {
    // 3:2 — 광고 칸 미디어 뷰가 AdMob 권장 최소 120×120 을 넘게(2열 폭 약 184 → 높이 약 123). 채널 카드·광고 칸·광고 대체 칸이 같은 비율
    aspectRatio: 3 / 2,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: colors.adBadge,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: { color: colors.textSecondary, fontSize: 10, fontWeight: '700' },
  placeholder: { color: colors.textSecondary, fontSize: 12 },
  name: { color: colors.textSecondary, fontSize: 14, fontWeight: '700', marginTop: 8 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
}));

/** 가로형 광고 배너 높이 (목록의 getItemLayout 계산에 쓴다) */
export const AD_BANNER_HEIGHT = 84;

/**
 * 편성표 같은 세로 목록 사이의 가로형 광고. AdMob 표준 배너(320×50).
 * 바깥 높이를 AD_BANNER_HEIGHT 로 고정해 목록 스크롤 위치 계산이 어긋나지 않게 한다.
 * Expo Go 이거나 광고를 못 받으면 플레이스홀더를 보인다.
 */
export function AdBanner({ slot }: { slot: number }) {
  const bannerStyles = useBannerStyles();
  const placeholder = <AdBannerPlaceholder />;
  return (
    <View style={bannerStyles.outer} accessibilityLabel="광고" testID={`ad-banner-${slot}`}>
      {AdMob ? <AdMob.ScheduleBannerAd fallback={placeholder} /> : placeholder}
    </View>
  );
}

function AdBannerPlaceholder() {
  const colors = useColors();
  const bannerStyles = useBannerStyles();
  const styles = useStyles();
  return (
    <View style={bannerStyles.box}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>AD</Text>
      </View>
      <Ionicons name="megaphone-outline" size={20} color={colors.textSecondary} />
      <View style={{ flex: 1 }}>
        <Text style={bannerStyles.title}>광고 영역</Text>
        <Text style={bannerStyles.sub}>광고가 여기에 표시돼요</Text>
      </View>
    </View>
  );
}

const useBannerStyles = themedStyles((colors) => ({
  outer: { height: AD_BANNER_HEIGHT, paddingHorizontal: 16, paddingVertical: 8 },
  box: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 44,
    paddingRight: 16,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  title: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
}));
