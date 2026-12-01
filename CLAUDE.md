# 메가헤르츠(MHz) — Frontend

KBS·MBC·SBS와 EBS·CBS·TBS·TBN·종교·공영 등 국내 라디오(서울 기준 30개 채널)를 한 앱에서 듣는 React Native(Expo) 앱. 레퍼런스 앱은 modio(화면 구성·흐름만 참고, 이름·로고·디자인은 독자적으로).

- 기획서: https://claude.ai/artifact/X23WWAswXHuJ1cTNDRHcHt (화면 명세, API, DB, 로드맵, 미결 사항)
- 백엔드: https://github.com/khamaeleon/MHz-BE (Node.js API 서버 + PostgreSQL, Supabase 는 쓰지 않음)
- 사용자는 한국어로 소통한다. 답변·커밋 메시지·주석은 한국어.

## 작업 규칙

- 이미지 생성처럼 ChatGPT가 맡는 게 적절한 작업은 ChatGPT에 넘긴다. 기본은 내장 브라우저의 chatgpt.com(사용자 구독 계정, 추가 비용 없음)에서 생성 후 내려받는다. API(`/chatgpt-image`, `node scripts/chatgpt-image.mjs`)는 장당 요금이 나가므로 사용자가 원할 때만 쓴다. API 키는 사용자의 환경변수 `OPENAI_API_KEY`로만 쓰고, 파일·커밋에 절대 넣지 않는다.
- 오디오는 `src/player/engine.ts`(엔진 선택)를 통해서만 다룬다. 보이는 라디오 영상만 예외로 `useVisualRadio.ts` 가 expo-video 를 직접 쓴다(오디오는 controller 의 stop/resume 으로 멈추고 되살린다). 개발 빌드는 `engine.trackplayer.ts`(react-native-track-player), Expo Go는 `engine.expoaudio.ts`(expo-audio, 확인용). track-player 는 이 두 곳과 `service.ts`, `index.js`의 조건부 require 외에는 import 하지 않는다(Expo Go 에서 앱이 죽음).
- 파일명에 `.native` `.ios` `.android` `.web` 을 붙이지 않는다. Metro 가 플랫폼 전용 파일로 인식해 `import './x'` 가 엉뚱한 파일로 연결된다.
- 채널을 추가·수정하면 `src/data/channels.ts` 와 MHz-BE `db/seed.sql` 을 같이 맞춘다.
- iOS ATS 때문에 스트림은 https 주소만 쓴다(http 만 있는 지역국·공동체 라디오는 아직 넣지 않았다).
- 방송사 스트림 URL은 만료되므로 캐시하지 말고 재생할 때마다 `src/api/stream.ts`로 새로 받는다.
- 즐겨찾기·설정은 기기 저장(`src/store/prefs.ts`). MVP에는 로그인이 없다.

## 실행

```bash
bash scripts/bootstrap.sh   # 처음 한 번 (package.json 없을 때)
npx expo run:ios --device   # 개발 빌드 (백그라운드·잠금화면 포함)
npx expo run:android --device   # Android 개발 빌드 (또는 android/ 를 Android Studio 로 열어 Run)
npm run go                  # Expo Go 확인 모드 (백그라운드·잠금화면 없음)
```

## 현재 상태 (2026-11-26)

- 완료: LIVE 그리드(분류 칩: 전체/KBS/MBC/SBS/공영·교육/뉴스·교통/종교/기타), 미니/풀스크린 플레이어, 백그라운드 재생·잠금화면 제어, 즐겨찾기, 마이페이지 설정, 편성 탭 UI, 앱 아이콘·스플래시(2026-12-01 "M6Hz(엠식스헤르츠)" 안으로 교체: 막대 M 오른쪽 막대 위에 작은 흰 6 + Hz, 원본 `assets/design/icon-source-m6hz.webp`. 이전 MHz 원본은 `assets/design/icon-source.png`. 다시 만들 때 `python3 scripts/make-app-icons.py <원본> 16,16,28` → `npx expo prebuild` 로 ios·android 반영)
- 실기기 재생 검증 완료(3사 8개 채널). 11-26에 22개 채널을 추가했고, 스트림 응답은 확인했지만 실기기 재생은 아직 확인하지 않았다(특히 WBS는 HLS가 아닌 MP3).
- 주파수는 서울 기준으로 넣었다. 인터넷 전용 채널은 `frequency: null`, KBS 한민족방송은 AM.
- 보이는 라디오: 플레이어 화면의 "보이는 라디오" 버튼(KBS 1·2라디오·쿨FM·클래식FM, SBS 러브·파워FM, CBS 표준FM, iFM). `src/player/useVisualRadio.ts` 가 오디오 엔진을 멈추고 expo-video 로 영상을 재생하며, 끄거나 화면을 닫으면 오디오로 돌아간다. 영상은 화면이 떠 있을 때만(백그라운드·잠금화면 없음). 스트림 응답은 확인했지만 기기 재생은 아직 확인 전. expo-video 를 추가했으므로 개발 빌드를 다시 해야 한다.
- 편성표·선곡표 API 연결(2026-11-26): `src/api/client.ts`(주소는 `EXPO_PUBLIC_API_URL`, `.env.example` 참고). 편성 탭은 `GET /schedule`(어제~5일 뒤, 방송 중 표시·자동 스크롤, 방송 중 행을 누르면 재생), 플레이어는 `/channels/:id/now`(현재 프로그램·최근 곡, 1분마다 갱신)·"이어지는 편성"·"선곡표"(`/songs`). KBS·MBC·SBS(고릴라디오M 제외)만 데이터가 있다(`hasProgramData`). 시각은 기기 시간대와 무관하게 KST 로 표시.
- API 주소는 `https://mhz.api.adpilot.co.kr`(`.env`). AWS ALB(AdPilot 과 공용, 인증서 *.api.adpilot.co.kr)가 받는다. 2026-11-26 연결 완료(ALB → DailyNews 서버 nginx → 127.0.0.1:4100). 편성·선곡·LIVE 이미지 화면은 기기에서 확인 전.
- 웹(`npm run web`)은 index.js 가 react-native-track-player 를 불러와 번들이 깨진다(shaka-player 없음). 웹 미리보기가 필요하면 별도 처리 필요.
- LIVE 그리드 순서(2026-12-01): 채널을 눌러도 순서가 바뀌지 않는다(즐겨찾기 먼저 + 원래 순서, 재생 중 채널도 목록에 그대로 둠). 재생 중 카드는 파란 테두리 + 빨간 ON AIR 배지(`OnAirBadge`, 재생 중이면 점이 깜빡임) + 오른쪽 위 이퀄라이저.
- LIVE 탭(시안 A, 2026-11-26): 맨 위 큰 카드 `LiveHero`(재생 중 → 마지막에 들은 → 첫 채널, ON AIR·시간·진행 바·재생 버튼) + 분류 칩 + 2열 그리드 `ChannelCard`(위 16:10 방송 이미지, 아래 채널명·프로그램명, 진행 바). 방송 이미지에 글자가 들어 있는 경우가 많아 카드 이미지 위에 글자를 얹지 않는다. 데이터는 `GET /channels`(1분 갱신, `useChannelsLive`), 진행 바는 30초마다(`useNowTick`). 3사 외 채널은 채널 아트. 기기 화면 확인 전.
- 하단 영역(`BottomBar`)은 화면 위에 떠 있다. 미니 플레이어(편성·마이 탭)는 LIVE 고정 바와 같은 `LiveHeroCompact`(썸네일·프로그램명·남은 시간·재생·다음·진행 바)를 LIVE 와 같은 회색 배경 그대로 쓴다(2026-11-27 물방울 유리 배경 제거, `GlassSurface` 삭제). LIVE 탭에서는 숨긴다(상단 플레이어가 대신). 탭바 줄은 처음 디자인처럼 앱 배경색 + 반투명 캡슐. 빈 곳 터치는 `pointerEvents="box-none"`. 탭 화면 스크롤 맨 아래 여백은 `useBottomBarSpace()`.
- LIVE 상단 플레이어(`LiveHero`): 방송 이미지 아래에 재생 바(재생·이전·다음·플레이어 열기, 방송 시간·남은 시간, 진행 바)가 붙어 있고, 이미지 위에 ON AIR·보이는 라디오 배지·최근 곡. 카드가 스크롤로 사라지면 `LiveHeroCompact` + 분류 칩이 상단에 고정(페이드). 재생 전이면 마지막에 들은 채널을 일시정지 상태로 보여 준다. (2026-11-27 물방울 유리 판 디자인을 시도했다가 느낌이 살지 않아 롤백)
- 재생 설정(2026-12-01): 자동 재생은 시작 오디오 광고가 끝난 뒤 마지막 채널 재생. '셀룰러 데이터로 재생'이 꺼져 있으면 ① 재생 시작 시 controller 가 막고(사용자 조작이면 안내), ② 보이는 라디오도 `cellularAllowed()` 로 같은 확인, ③ `src/player/cellularGuard.ts`(앱 시작 시 `startCellularGuard()`)가 재생 중 셀룰러 전환·설정 끔을 감지해 라디오 일시정지 + 영상 끄기 + 안내. 시작 오디오 광고(약 0.6MB)는 예외로 둠.
- 마이 탭(2026-12-01): 공지사항(`app/notices.tsx`, GET /notices)·FAQ(`app/faq.tsx`, GET /faqs, 상단 도움말 아이콘도 여기로)·약관 및 정책(`app/policies.tsx`, 이용약관·개인정보처리방침·저작권 초안 — 출시 전 법률 검토·운영자 정보·웹 게시 URL 필요)·1:1 문의(앱 버전·기기 정보를 넣은 메일, `src/support.ts`). 고객센터 메일 `SUPPORT_EMAIL` 은 아직 임시값(support@example.com). 하위 화면 헤더는 `BackHeader`, 펼침 목록은 `Accordion`. 테마는 다크만.
- 편성 탭 상단 채널 아이콘: 72pt 둥근 사각형(모서리 18), `ChannelArt` 의 `tile` 모양(짧은 이름 + 아래 주파수, 인터넷 전용은 '인터넷'). 별도 이미지 아이콘은 만들지 않기로 함(2026-11-27).
- 광고(AdMob, 2026-11-27): LIVE 그리드는 채널 5개마다 네이티브 광고 칸(`AdSlot`), 편성 탭 목록은 1/3·2/3 지점에 320×50 배너(`AdBanner`, 편성이 짧으면 1개). 배너 바깥 높이는 고정(`AD_BANNER_HEIGHT`)이라 편성 목록의 `getItemLayout`·방송 중 자동 스크롤이 이를 반영한다.
  - 앱 ID·SKAdNetwork·추적 허용 문구는 app.json 플러그인, 단위 ID 는 `src/ads/config.ts`(받은 순서대로 1=네이티브, 2=배너로 연결 — 콘솔 형식과 다르면 여기만 바꾼다). 개발 중(`__DEV__`)에는 구글 테스트 광고만.
  - 시작 시 `initAds()`(ATT → UMP 동의 → SDK 초기화). `react-native-google-mobile-ads` 는 `src/ads/AdMobViews.tsx` 에서만 import 하고 `AdSlot.tsx` 가 Expo Go 가 아닐 때만 조건부 require 한다(Expo Go·광고 실패 시 플레이스홀더). 광고는 개발 빌드에서만 보인다.
  - Android 앱 ID 는 아직 없어서 app.json 에 구글 공식 **테스트** 앱 ID(`ca-app-pub-3940256099942544~3347511713`)를 넣어 두었다(없으면 Android 에서 앱이 시작하자마자 죽는다). Play 스토어 출시 전에 AdMob 에서 Android 앱을 만들어 실제 ID 로 바꾼다.
- Android(2026-11-30): `npx expo prebuild -p android` 로 android/ 생성(ios/ 처럼 gitignore). Android Studio 는 `~/Applications/Android Studio.app`, SDK `~/Library/Android/sdk`, JDK 17. expo-audio 플러그인은 `recordAudioAndroid: false`(녹음 안 함 → RECORD_AUDIO 권한 제거). 패키지명 `com.yourname.mhz` 는 임시값이라 스토어 출시 전에 정해야 한다(iOS 번들 ID 도 같음).
  - 빌드 오류 2개 해결(2026-12-01): ① react-native-track-player 4.1.2 Kotlin 컴파일 오류(`MusicModule.kt` 548·588줄 `Bundle?` → `?.let`) — `node_modules` 를 직접 고친 상태라 `npm install` 하면 사라진다. `npx patch-package react-native-track-player` + package.json `"postinstall": "patch-package"` 로 저장해야 함(권한 문제로 아직 못 함). ② gesture-handler 3.3 링크 오류(`worklets::getWorkletRuntimeFromHolder` undefined) — 원인은 react-native-worklets 0.13 prefab 패키지에 arm64-v8a 의 libworklets.so 만 들어가 다른 ABI 링크가 실패하는 것. `expo-build-properties` 의 `android.buildArchs: ["arm64-v8a"]` 로 arm64 만 빌드한다(요즘 휴대폰·Apple Silicon 에뮬레이터는 arm64). 32비트·x86 기기가 필요해지면 worklets 쪽 수정 필요.
- 시작 오디오 광고(oaple DSP, VAST 3.0, 2026-11-27): 앱 실행 시 1회 `AUDIO_AD_URL`(src/ads/config.ts) 호출 → 소리가 나기 시작하면 `Impression` 1회 → `MediaFile` mp3 를 expo-audio 로 VAST `Duration` 만큼 재생(재생 시작 시점부터 계산, 끝나기 0.8초 전 페이드아웃 후 정지. 파일이 더 짧으면 파일 끝에서 종료, Duration 이 없으면 파일 끝까지. Expo Go 에서도 동작). 2026-11-27 기준 광고 파일은 40.4초, Duration 은 30초. 해석은 `src/ads/vast.ts`, 재생은 `src/ads/audioAd.ts`. 자동 재생 라디오는 광고가 끝난 뒤 시작하고, 사용자가 채널을 누르면 `controller.start()` 가 `stopAudioAd()` 로 광고를 멈춘다. 광고 실패·10초 안에 재생 못 하면 건너뜀. 컴패니언 이미지·클릭 추적·quartile 이벤트는 아직 안 붙였다. 출시 전: 개발자 웹사이트에 app-ads.txt(`google.com, pub-9915958496688455, DIRECT, f08c47fec0942fa0`), App Store 개인정보 항목.
- 플레이어 상단 이미지는 지금 방송 중인 프로그램 이미지(16:9, `/channels/:id/now`). 없으면 채널 아트.
- RN 0.88 에는 `StyleSheet.absoluteFillObject` 가 없다(런타임 undefined). `StyleSheet.absoluteFill` 만 쓴다. 이것 때문에 LIVE 카드가 빈 화면이었다(2026-11-26 수정).
- 아이콘을 바꾼 뒤에는 `npx expo prebuild -p ios` 또는 개발 빌드를 다시 해야 기기에 반영된다(ios/ 는 생성 폴더).
- 다음: 추가 채널 실기기 재생 확인, 새 아이콘 실기기 확인, 지역국(지역 선택), 검색·프로그램 상세(P1)

## 채널 스트림 API (출처: https://blog.bsod.kr/137, https://github.com/BSofDeath/radio.bsod.kr)

- KBS: `https://cfpwwwapi.kbs.co.kr/api/v1/landing/live/channel_code/{21|22|23|24|25|26}` → JSON의 `channel_item[0].service_url`. 지역국은 `{지역코드}_{채널코드}` (예: 부산 1라디오 `10_21`)
- MBC: `https://sminiplay.imbc.com/aacplay.ashx?agent=webapp&channel={sfm|mfm|chm}` → 본문이 m3u8 URL
- SBS: `https://apis.sbs.co.kr/play-api/1.0/livestream/{lovepc/lovefm|powerpc/powerfm|sbsdmbpc/sbsdmb}?protocol=hls&ssl=Y` → 본문이 m3u8 URL
- CPBC: `https://apis.cpbc.co.kr/play-api/1.0/onair/channel/radio` → JSON의 `mediaurl` (http 로 오지만 https 로 바꿔 쓴다)
- 보이는 라디오: KBS 는 같은 API 응답에서 `media_type: 'bora'` 항목, SBS 는 `livestream/{visuallove/visuallove4|visualpower/visualpower4}`, CBS 표준FM `https://event-aac.cbs.co.kr/fm/_definst_/fm.stream/playlist.m3u8`, iFM `https://stream.ifm.kr/live/bora1/playlist.m3u8`
- 그 외(EBS·CBS·TBS·TBN·FEBC·BBS·WBS·국악·YTN·iFM·OBS·국방·아리랑): 고정 주소, `channels.ts` 의 `resolver: { type: 'url' }`
