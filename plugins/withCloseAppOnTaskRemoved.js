/**
 * Android: 최근 앱 목록에서 앱을 밀어 닫으면 어떤 상황에서도 앱(재생·알림 플레이어·프로세스)을 끝낸다.
 *
 * 1차는 track-player 의 onTaskRemoved(appKilledPlaybackBehavior: StopPlaybackAndRemoveNotification,
 * scripts/fix-track-player.mjs 5·6번)가 처리한다. 이 플러그인은 그 서비스가 신호를 못 받거나 실행 중이 아닐 때를 위한
 * 안전장치로, MainActivity 가 '끝나면서'(isFinishing) 없어질 때 재생 서비스를 멈추고 알림을 지운 뒤 프로세스를 끝낸다.
 *
 * - 뒤로 버튼: LIVE 탭(첫 화면)이 JS 에서 받아 '한 번 더 누르면 종료' 안내를 띄우고, 2초 안에 한 번 더 누르면
 *   BackHandler.exitApp() 을 부른다 → invokeDefaultOnBackPressed 를 finish() 로 바꿔 두었으므로 onDestroy(isFinishing)
 *   에서 재생 서비스·알림·프로세스까지 정리한다. (다른 화면의 뒤로 가기는 내비게이션이 처리해서 여기까지 오지 않는다)
 * - 화면 회전 등 설정 변경으로 다시 만들어지는 경우(isChangingConfigurations)는 건드리지 않는다.
 * MainActivity.kt 는 prebuild 가 만드는 파일이라 직접 고치지 않고 이 플러그인으로 넣는다(app.json plugins).
 */
const { withMainActivity } = require('expo/config-plugins');

const MARK = '// MHz: close app on task removed';

const ON_DESTROY = `
  ${MARK}
  override fun onDestroy() {
    val closing = isFinishing && !isChangingConfigurations
    super.onDestroy()
    if (!closing) return
    try {
      stopService(android.content.Intent(this, com.doublesymmetry.trackplayer.service.MusicService::class.java))
    } catch (_: Exception) {}
    try {
      (getSystemService(android.content.Context.NOTIFICATION_SERVICE) as android.app.NotificationManager).cancelAll()
    } catch (_: Exception) {}
    android.os.Process.killProcess(android.os.Process.myPid())
  }
`;

module.exports = function withCloseAppOnTaskRemoved(config) {
  return withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (cfg.modResults.language !== 'kt' || src.includes(MARK)) return cfg;
    // 뒤로 버튼 기본 동작(= JS 가 exitApp 을 부를 때만 온다) → 앱 종료
    const start = src.indexOf('override fun invokeDefaultOnBackPressed()');
    if (start >= 0) {
      let i = src.indexOf('{', start) + 1;
      for (let depth = 1; depth > 0; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') depth--;
      }
      src =
        src.slice(0, start) +
        'override fun invokeDefaultOnBackPressed() {\n' +
        '      // MHz: LIVE 탭에서 뒤로 버튼을 두 번 누르면(JS BackHandler.exitApp) 온다 → 끝내면 onDestroy 가 재생·알림·프로세스 정리\n' +
        '      finish()\n' +
        '  }' +
        src.slice(i);
    }
    // 클래스 본문 끝(마지막 닫는 괄호) 앞에 넣는다
    const end = src.lastIndexOf('}');
    src = src.slice(0, end) + ON_DESTROY + src.slice(end);
    cfg.modResults.contents = src;
    return cfg;
  });
};
