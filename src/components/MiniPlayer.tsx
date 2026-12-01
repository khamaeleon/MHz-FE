import { StyleSheet, View } from 'react-native';

import { useChannelsLive, useNowTick } from '../api/client';
import { getChannel } from '../data/channels';
import { usePlayerStore } from '../store/player';
import { LiveHeroCompact } from './LiveHero';

/**
 * 편성·마이 탭의 하단 미니 플레이어.
 * LIVE 탭 스크롤 고정 바(LiveHeroCompact)와 같은 디자인·배경(방송 썸네일·프로그램명·남은 시간·재생·다음·진행 바).
 * 재생한 적이 없으면 보이지 않는다.
 */
export function MiniPlayer() {
  const channel = usePlayerStore((s) => getChannel(s.currentId));
  const error = usePlayerStore((s) => s.error);
  const live = useChannelsLive();
  const tick = useNowTick();

  if (!channel) return null;

  return (
    <View style={styles.wrap}>
      <LiveHeroCompact channel={channel} live={live.get(channel.id)} tick={tick} subtitle={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 8 },
});
