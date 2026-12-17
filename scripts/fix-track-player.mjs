#!/usr/bin/env node
/**
 * react-native-track-player 4.1.2 의 Android 코드(MusicModule.kt)를 RN 0.88 에서 동작하게 고친다.
 * node_modules 를 직접 고치므로 `npm install` 뒤에는 다시 돌려야 한다(여러 번 돌려도 안전).
 *
 *   node scripts/fix-track-player.mjs
 *
 * 1) 새 아키텍처(TurboModule 호환 계층)는 @ReactMethod 가 값을 돌려주면 "동기 메서드"로 보고 모듈 전체를 거부한다.
 *    `fun play(promise: Promise) = scope.launch { … }` 처럼 Job 을 돌려주는 메서드가 37개 있어서
 *    TrackPlayerModule 이 로드되지 않았고, 앱은 확인용 expo-audio 엔진으로 넘어가 백그라운드 재생이 안 됐다(2026-12-01).
 *    → `fun play(promise: Promise) { scope.launch { … } }` 로 바꾼다.
 * 2) Kotlin 컴파일 오류: Arguments.fromBundle(Bundle?) → `?.let { Arguments.fromBundle(it) }`
 * 3) MusicService.kt 가 이벤트를 보낼 때 reactNativeHost 를 직접 써서 새 아키텍처에서 앱이 죽는다
 *    ("You should not use ReactNativeHost directly") → HeadlessJsTaskService 의 reactContext 로 바꾼다.
 * 4) 알림 미디어 플레이어를 사용자가 밀어서 지우면(일시정지 상태에서만 가능 — 재생 중엔 Android 가 막는다)
 *    정지 버튼을 누른 것과 같은 RemoteStop 을 JS 로 보낸다 → controller.stop() 이 재생을 완전히 끈다.
 *    채널을 바꿀 때 reset 으로 알림이 잠깐 사라지는 경우와 구분하려고 PAUSED 상태일 때만 보낸다.
 * 5) 최근 앱에서 밀어 닫을 때(StopPlaybackAndRemoveNotification) 미디어 세션을 정리하지 않고 exitProcess 해서
 *    갤럭시(One UI)에 알림 미디어 플레이어가 남았다 → 종료 전에 player.destroy()(세션 해제) + 알림 전부 삭제.
 * 6) MusicService.onStartCommand 가 START_STICKY 라 앱을 닫아 프로세스가 죽은 뒤 시스템이 서비스를(=앱 프로세스를)
 *    다시 살릴 수 있다 → START_NOT_STICKY. 앱을 닫으면 재생을 끝내는 게 이 앱의 정책이라 되살릴 이유가 없다.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(
  new URL(
    '../node_modules/react-native-track-player/android/src/main/java/com/doublesymmetry/trackplayer/module/MusicModule.kt',
    import.meta.url,
  ),
);

let src;
try {
  src = readFileSync(file, 'utf8');
} catch {
  console.log('[fix-track-player] MusicModule.kt 가 없어요 — 건너뜀');
  process.exit(0);
}

// 1) `) = scope.launch {` → `) { scope.launch {` + 블록 끝에 ` }`
const re = /\)\s*=\s*scope\.launch \{/g;
let out = '';
let last = 0;
let fixedLaunch = 0;
for (let m; (m = re.exec(src)); ) {
  out += src.slice(last, m.index) + ') { scope.launch {';
  let j = m.index + m[0].length;
  for (let depth = 1; depth > 0; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') depth--;
  }
  out += src.slice(m.index + m[0].length, j) + ' }';
  last = j;
  re.lastIndex = j;
  fixedLaunch++;
}
src = out + src.slice(last);

// 2) Bundle? → ?.let
let fixedBundle = 0;
src = src.replace(/Arguments\.fromBundle\(\s*(musicService\.tracks\[[^\]]+\]\.originalItem)\s*\)/g, (_m, expr) => {
  fixedBundle++;
  return `${expr}?.let { Arguments.fromBundle(it) }`;
});

writeFileSync(file, src);
console.log(`[fix-track-player] scope.launch ${fixedLaunch}곳, fromBundle ${fixedBundle}곳 고침`);

// 3) MusicService.kt: reactNativeHost.reactInstanceManager.currentReactContext → reactContext
const serviceFile = file.replace('module/MusicModule.kt', 'service/MusicService.kt');
try {
  const svc = readFileSync(serviceFile, 'utf8');
  let fixed = svc.replaceAll('reactNativeHost.reactInstanceManager.currentReactContext', 'reactContext');
  // 4) 알림을 밀어서 지우면 정지
  const marker = 'Notification has been stopped';
  const at = fixed.indexOf(marker);
  // 6) 닫힌 뒤 서비스가 다시 살아나지 않게
  fixed = fixed.replace(
    'startAndStopEmptyNotificationToAvoidANR()\n        return START_STICKY',
    'startAndStopEmptyNotificationToAvoidANR()\n        return START_NOT_STICKY // MHz: 앱을 닫으면 다시 살리지 않는다',
  );
  // 5) 앱을 밀어 닫을 때 세션 해제·알림 삭제 후 종료
  const exitCall = '                stopSelf()\n                exitProcess(0)';
  if (fixed.includes(exitCall) && !fixed.includes('MHz: 세션 해제')) {
    fixed = fixed.replace(
      exitCall,
      '                // MHz: 세션 해제 + 알림 전부 삭제 후 종료 (안 하면 갤럭시에 플레이어가 남는다)\n' +
        '                try { player.destroy() } catch (_: Exception) {}\n' +
        '                (getSystemService(android.content.Context.NOTIFICATION_SERVICE) as android.app.NotificationManager).cancelAll()\n' +
        exitCall,
    );
  }
  if (at >= 0 && !fixed.includes('MHz: 알림을 밀어서 지움')) {
    const elseAt = fixed.indexOf('else -> {}', at);
    fixed =
      fixed.slice(0, elseAt) +
      'is NotificationState.CANCELLED -> {\n' +
      '                        // MHz: 알림을 밀어서 지움 → 정지 (일시정지 상태일 때만 지울 수 있다)\n' +
      '                        if (player.playerState == AudioPlayerState.PAUSED) emit(MusicEvents.BUTTON_STOP)\n' +
      '                    }\n' +
      '                    ' +
      fixed.slice(elseAt);
  }
  writeFileSync(serviceFile, fixed);
  console.log(`[fix-track-player] MusicService reactContext ${svc === fixed ? '이미 고침' : '고침'}`);
} catch {
  console.log('[fix-track-player] MusicService.kt 가 없어요 — 건너뜀');
}
