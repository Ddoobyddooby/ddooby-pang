# V3-06 실기기 통합·회귀 검증 계획

> 실행: 사용자(휴대폰 조작, 다른 PC에서 APK 빌드) + claude-main(절차·기록·판정 정리). 실패가 나오면 claude-1·2가 이 PC에서 고친다. 결과 기록 뒤 codex-main·claude-review가 듀얼 검증한다.

**목표:** V3-01~05에서 합성음·가짜 마이크로만 본 것을 실제 휴대폰 세 환경에서 확인한다. 세 환경이 모두 통과해야 v0.3을 완료로 본다.

**기준 문서:** `SPEC.md` "v0.3 나만의 목소리" V3-A1~A7, `docs/TASKS.md` V3-06과 V3-01~05의 "미확인" 메모

**기준 커밋:** main `0b42fdd` (앱 코드는 `c1f1f30`과 같다. 그 뒤 커밋은 문서뿐). 웹은 GitHub Pages(https://ddoobyddooby.github.io/ddooby-pang/)가 이 커밋을 배포한 상태, APK는 같은 커밋으로 빌드한다. 시험 도중 앱 코드가 바뀌면 바뀐 커밋으로 처음부터 다시 본다.

## 결정 (2026-12-24 사용자)

- 1: 안 A (규칙을 넣지 않고 근거를 남긴다. iOS 앱을 만들면 그때 제외 규칙, SPEC 13절 백로그)
- 2: iPhone·갤럭시 둘 다 있음. **Android부터**: 갤럭시 Chrome → 같은 갤럭시에 APK → iPhone Safari

### 결정 전 검토 내용

1. **Android → iPhone 이전(`cross-platform-transfer`)에서 녹음 빼기.** Android 16 QPR2(API 36.1)부터 생긴 기능이다. 공식 문서를 확인한 결과:
   - 규칙 파일에 `<cross-platform-transfer platform="ios">`를 넣을 수 있지만, 그 안에 받을 iOS 앱의 bundle ID·team ID(`platform-specific-params`)가 **필수**이고 "그 iOS 앱으로만" 옮긴다고 되어 있다.
   - 우리는 iOS 앱이 없어서 적을 값이 없고, 옮겨 받을 앱도 없다. 규칙이 없을 때 iOS 이전이 어떻게 되는지는 문서에 없다.
   - **안 A (추천):** 규칙을 넣지 않는다. 받을 iOS 앱이 없으니 녹음이 옮겨질 곳이 없다는 근거와 문서 확인 결과를 DEVELOPMENT에 남긴다. iOS 앱을 만들게 되면 그때 제외 규칙을 넣는다(백로그).
   - 안 B: 가짜 값으로 규칙을 넣는다. 잘못된 값이 규칙 파일 전체를 망가뜨려 기존 백업 제외(V3-03)까지 깨질 위험이 있어 권하지 않는다.
   - 안 C: Android 16 QPR2 휴대폰과 iPhone으로 실제 이전해 본다. 공장 초기화된 iPhone이 필요해 현실적이지 않다.
2. **어떤 기기로 볼지.** 아래 기록표의 기기·OS 칸을 채울 기기를 알려 주세요 (iPhone 한 대, 갤럭시 한 대. APK는 갤럭시에 같이 깔아도 된다).

## 준비

### 다른 PC (APK 빌드)
1. `git pull` → `git log --oneline -1`이 기준 커밋인지 확인
2. `npm ci` → `npm run lint && npm run typecheck && npm test && npm run build` (결과와 테스트 수를 적는다. TASKS의 "동일 커밋으로 다시 실행")
3. `.env.local`이 있는 폴더에서 `npm run android:sync` → `cd android && JAVA_HOME=<JDK 21> ./gradlew assembleDebug` → `adb install -r app/build/outputs/apk/debug/app-debug.apk` (DEVELOPMENT 4절 V2-W4-01a와 같다)
4. 녹음 전송 확인용: 갤럭시는 USB 디버깅을 켜고 PC Chrome `chrome://inspect`로 웹·앱(WebView) 화면을 연결한다 (디버그 APK만 된다)

### iPhone
- 설정 → Safari → 고급 → 웹 속성(Web Inspector)을 켜면 Mac Safari의 "개발자용" 메뉴에서 iPhone 화면의 네트워크를 볼 수 있다 (이 PC가 Mac이라 가능)

### 공통
- 기존 저장값 확인용으로 시험 전 상태를 적어 둔다: 스토리 열린 스테이지·별, 경쟁 최고 점수, 닉네임, 테마
- 녹음은 실제 목소리로 한다. "이안팡!"처럼 짧게

## 환경별 확인 (세 환경 모두 같은 표)

| # | 확인 | 기대 | 기준 |
|---|---|---|---|
| 1 | 메뉴 → [나만의 목소리] | 권한 창이 뜨지 않는다 | A1 |
| 2 | 2연쇄 [녹음] → 권한 **거부** | "마이크 권한이 꺼져 있어요", 다른 버튼·게임 정상 | A6 |
| 3 | 브라우저(앱) 설정에서 권한 허용 → 다시 [녹음] → 말하기 | 진행 막대·"N / 3.0초", 3초에 멈춤. 상태바·주소창의 녹음 표시가 사라짐 | A1 |
| 4 | [미리 듣기] | 말 앞부분·끝부분이 잘리지 않음, 크기가 기본 음성과 비슷함, 잡음이 심하지 않음 | A2 |
| 5 | 말하지 않고 3초 | "소리가 들리지 않았어요", 저장 안 됨 | A2 |
| 6 | [다시 녹음] → [취소] / 녹음 중 [← 뒤로] / 녹음 중 홈 버튼으로 앱 전환 | 녹음 표시가 사라짐, 먼저 저장한 소리 유지, 메뉴 음악이 돌아옴 | A1·A2 |
| 7 | 2연쇄만 저장 → 바로 경쟁 한 판, 스토리 한 판 | 2연쇄에서 내 목소리 + "2-Combo!" 한 번, 3~5연쇄는 기본 음성·기존 문구 | A3·A7 |
| 8 | 연쇄가 빠르게 이어질 때 | 목소리가 겹쳐 시끄럽지 않음, 앞 소리가 짧게 줄고 새 소리 | A3 |
| 9 | 스피커로 효과음 끔 → 게임 / 목소리 화면 [들어 보기] | 게임은 소리 없이 "2-Combo!", 목소리 화면 미리 듣기는 들림. 배경 음악 설정은 그대로 | A3·A7 |
| 10 | 3·4·5연쇄도 저장 → 6연쇄 이상이 나올 때까지 플레이 | 6연쇄부터 소리 없이 "6-Combo!"… | A3·A7 |
| 11 | 웹: 게임을 연 채 비행기 모드(Wi-Fi도 끔) → 경쟁 한 판 / APK: 앱을 완전히 닫고 비행기 모드 → 다시 열어 경쟁 | 저장한 목소리가 그대로 나옴 (웹은 서비스 워커가 없어 인터넷 없이 새로 열면 게임 자체가 뜨지 않는다. 2026-12-24 갤럭시 시험에서 확인해 나눔) | A4 |
| 12 | [사용 켜짐] → 꺼짐 → 게임 / 다시 켜기 | 기본 음성·"이안팡!" / 내 목소리 | A5 |
| 13 | 한 단계 [삭제] → 다시 실행 | 그 단계만 기본 음성, 돌아오지 않음 | A5 |
| 14 | [전체 삭제] → [그만두기] / [지우기] → 다시 실행 | 그대로 / 모두 기본 음성, 돌아오지 않음 | A5 |
| 15 | 손가락으로 [취소]·[저장] 빠르게 두 번, [녹음] 누른 채 밖으로 빼서 떼기 | 지워지지 않음, 녹음 안 됨 | V3-05 리뷰 |
| 16 | 화면이 바뀐 직후 버튼 반응 (0.5초 막힘) | 답답한지 적는다 (답답하면 흐리게 보이기·시간 줄이기를 정한다) | V3-05 리뷰 |
| 17 | 녹음·저장하는 동안 원격 검사기 네트워크 탭 | 녹음이 담긴 요청이 없음 (stages JSON, Supabase 랭킹·로그 요청만) | A4 |
| 18 | 시험 전에 적어 둔 진행·최고 점수·닉네임·테마, 경쟁 한 판 뒤 주간 랭킹 | 그대로, 점수 제출·랭킹 정상 | A6 |
| 19 | 목소리 화면 아래 안내 문장 | 이 기기에만 저장·지우면 사라짐 안내가 보임 | A4 |

17은 원격 검사기를 연결할 수 없으면 "미확인"으로 적는다 (코드 리뷰에서는 전송 경로 없음 확인됨).

## APK만 추가로 볼 것

| # | 확인 | 기대 |
|---|---|---|
| A1 | 처음 [녹음] | Android 권한 창("녹음 허용?"). 거부 → 안내, "다시 묻지 않음" 뒤에도 안내 |
| A2 | 앱 설정에서 마이크 허용 → 앱으로 돌아와 [녹음] | 녹음됨 |
| A3 | 목소리 화면·확인 창에서 휴대폰 뒤로 가기 | 확인 창이면 창만 닫힘, 아니면 메뉴 |
| A4 | 백업 복원 (아래 명령) | 녹음은 돌아오지 않고 진행·닉네임(로그인)은 남음 |
| A5 | 기기 이전 시험 (아래 명령) | 같음 |

백업 복원 (공식 문서 "Test backup and restore", 패키지 `com.ddooby.pang`):
```sh
adb shell bmgr enable true
adb shell bmgr transport com.android.localtransport/.LocalTransport
adb shell settings put secure backup_local_transport_parameters 'is_encrypted=true'
adb shell bmgr backupnow com.ddooby.pang          # "Success" 확인
adb shell pm path com.ddooby.pang                 # 나온 APK 경로들을 adb pull
adb shell pm uninstall --user 0 com.ddooby.pang
adb install-multiple -t --user 0 <받은 apk들>
adb shell bmgr transport com.google.android.gms/.backup.BackupTransportService   # 원래대로
```

기기 이전 (D2D, Android 12 이상):
```sh
adb shell bmgr enable true
adb shell settings put secure backup_enable_d2d_test_mode 1
adb shell bmgr transport com.google.android.gms/.backup.migrate.service.D2dTransport
adb shell bmgr init com.google.android.gms/.backup.migrate.service.D2dTransport
adb shell bmgr backupnow com.ddooby.pang          # "Success" 확인
# 위와 같이 지우고 다시 설치한 뒤 앱 확인
adb shell bmgr init com.google.android.gms/.backup.migrate.service.D2dTransport
adb shell settings put secure backup_enable_d2d_test_mode 0
adb shell bmgr transport com.google.android.gms/.backup.BackupTransportService
```
백업 계정이 설정돼 있어야 한다 (설정 → Google → 백업). "Uninitialized backup account"가 나오면 `adb shell bmgr run` 뒤 다시.

## 기록

결과는 아래 형식으로 claude-main에게 알려 주면(대화에 붙여 넣기·사진) DEVELOPMENT 4절 "V3-06"에 정리한다.

```
환경: iPhone 15 / iOS 26.x / Safari     (APK는 기기 / Android 버전 / WebView 버전 / APK 커밋)
커밋: 0b42fdd
1 통과 / 2 통과 / … / 16 조금 답답함 / 17 미확인(검사기 연결 못 함)
실패: 번호, 무엇을 했고 무엇이 보였는지 (화면 캡처나 영상)
```

## 실패하면

1. 재현 조건(기기·순서)을 받아 claude-main이 원인을 찾는다. 원인이 불명확하면 codex-main에 실패 분석을 요청한다
2. 수정은 claude-1·2가 이 PC에서 하고, 통상 흐름대로 리뷰 → main 반영
3. 고친 커밋으로 그 항목과 관련 항목을 그 환경에서 다시 본다. 앱 코드가 바뀌었으므로 나머지 두 환경도 최소 1·3·7·11번은 다시 본다

## 듀얼 검증

세 환경 기록이 모이면 codex-main과 claude-review에 각각 요청한다: 기록이 A1~A7 [핵심] 기준과 음성 보호(전송 없음·백업 제외·삭제 후 미복원)를 빠짐없이 덮는지, 미확인 항목이 출시를 막는지, 기준 커밋에서 lint·typecheck·test·build. 둘 다 "반영 가능"이면 V3-06을 체크하고 v0.3 완료를 보고한다.
