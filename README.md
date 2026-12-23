# 메가헤르츠 (MHz) — Frontend

KBS·MBC·SBS 라디오 8개 채널을 한 앱에서 듣는 React Native(Expo) 앱입니다. 백엔드(API)는 [MHz-BE](https://github.com/khamaeleon/MHz-BE)에 있어요.

## 처음 설정 (맥에서 한 번만)

준비물: Node.js, Xcode(시뮬레이터 포함). 아이폰 실기기로 테스트하려면 Xcode에 Apple ID 로그인.

```bash
git clone https://github.com/khamaeleon/MHz-FE.git
cd MHz-FE
bash scripts/bootstrap.sh     # 현재 Expo SDK에 맞춰 package.json 생성 + 라이브러리 설치
npx expo run:ios              # 시뮬레이터 실행 (첫 빌드는 몇 분 걸려요)
npx expo run:ios --device     # 연결된 아이폰에서 실행
```

`bootstrap.sh`가 만든 `package.json`, `package-lock.json`은 커밋해 두세요. 그 다음부터는 `npm install`만 하면 됩니다.

### Expo Go 앱으로 빠르게 확인

```bash
npm run go        # = npx expo start --go, 휴대폰의 Expo Go 앱으로 QR 스캔
```

Expo Go에서는 실제 재생 엔진(react-native-track-player)을 쓸 수 없어서 **확인 모드(expo-audio)**로 재생돼요. 화면·채널 재생·즐겨찾기는 확인할 수 있지만 **백그라운드 재생, 잠금화면·이어폰 버튼은 동작하지 않아요.** 이 기능은 개발 빌드(`npx expo run:ios`)에서 확인하세요.

이미 bootstrap을 실행했다면 한 번만 추가 설치하세요: `npx expo install expo-audio && npm pkg set scripts.go="expo start --go"`

## 1단계 재생 검증 체크리스트

- [ ] 8개 채널 각각 카드를 눌러 재생되는지 (KBS 4, MBC 2, SBS 2)
- [ ] 화면을 끄고 30분 이상 끊김 없이 재생되는지 (실기기)
- [ ] 잠금화면·제어센터에 채널명과 재생/이전/다음 버튼이 나오는지
- [ ] 이어폰을 빼면 멈추는지
- [ ] 앱을 다시 열면 마지막 채널이 자동 재생되는지

재생이 안 되는 채널이 있으면 Metro 터미널에 뜨는 오류 문구와 함께 알려주세요. 방송사 API 응답 형식이 블로그와 다를 수 있어서 `src/api/stream.ts`만 고치면 됩니다.

## 폴더 구조

```
index.js                 # 앱 시작 + 백그라운드 재생 서비스 등록
app/
  _layout.tsx            # 스플래시, 플레이어 초기화, 자동 재생
  (tabs)/_layout.tsx     # 탭 3개 + 미니 플레이어
  (tabs)/index.tsx       # LIVE (모든 채널)
  (tabs)/schedule.tsx    # 편성 (UI만, 데이터는 백엔드 연결 후)
  (tabs)/my.tsx          # 마이페이지 (설정)
  player.tsx             # 풀스크린 플레이어
  favorites.tsx          # 즐겨찾기 목록
src/
  data/channels.ts       # 채널 목록 (주파수, 색, 방송사 API 정보)
  api/stream.ts          # 방송사별 스트림 URL 받아오기 (KBS/MBC/SBS)
  player/engine.ts       # react-native-track-player 감싸기 (라이브러리 교체 시 이 파일만)
  player/controller.ts   # 재생·일시정지·채널 이동·오류 시 1회 재시도
  player/service.ts      # 잠금화면·이어폰 버튼 처리
  store/prefs.ts         # 즐겨찾기·최근 채널·설정 (기기에 저장)
  store/player.ts        # 현재 채널, 로딩, 오류
  components/            # 채널 카드, 미니 플레이어, 탭바, 로고 등
  theme.ts               # 색·글자 크기
assets/                  # MHz 아이콘, 스플래시
scripts/bootstrap.sh     # 처음 설정용
```

## 출시 전에 바꿀 것

- `app.json`의 `bundleIdentifier`(iOS `com.m6media.mhz`), `package`(Android `com.m6media.megahertz`)
- `app/(tabs)/my.tsx`의 `SUPPORT_EMAIL`

## 아직 없는 것 (기획서 P1)

편성표·선곡표·현재 프로그램명(백엔드 필요), 검색, 프로그램 상세, 큰 글씨 모드, 차량 연결, EBS FM.

## 뮤직·유튜브뮤직 프리롤

라디오·뮤직·팟캐스트·유튜브뮤직 프리롤은 어드민의 광고 하위 메뉴에서 각각 설정합니다.
뮤직·팟캐스트·라이브는 공통 재생 컨트롤러에서 채널별 지면을 선택합니다.
유튜브는 공식 플레이어를 열기 전에 별도 오디오 광고 화면을 표시하며 건너뛰기·뒤로가기로 중단할 수 있습니다.
광고가 없거나 실패하면 선택한 콘텐츠로 넘어가며, 화면을 나가면 해당 화면의 광고 요청·재생을 정리합니다.
광고 간격은 앱 전체의 마지막 프리롤 종료부터 다음 탭의 `min_interval_sec`로 계산합니다.
설정은 앱 실행 시 `/config`의 `audio_ads`, `music_audio_ads`, `asmr_audio_ads`, `youtube_audio_ads`에서 읽습니다.

어드민 채널 관리에서 저장한 정렬을 라디오·팟캐스트(뮤직 포함)·유튜브 목록에 반영합니다.
라디오는 `/channels`의 응답 순서, 팟캐스트(뮤직 포함)는 `/podcasts`의 응답 순서를 사용합니다.
팟캐스트 목록은 앱 실행 중 1분마다 갱신하며, 라이브 방송 목록은 뮤직·즐겨찾기에서만 요청합니다.
