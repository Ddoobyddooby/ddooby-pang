# 개발 가이드

> VSCode에서 프로젝트를 열고, 서버를 띄우고, 작업 결과를 확인하는 방법.
> 태스크가 끝날 때마다 아래 **작업별 확인 방법**에 항목을 추가한다.

---

## 1. 처음 한 번

1. Node.js 20.19 이상 설치 (`node -v`로 확인)
2. repo 받기
   ```bash
   gh repo clone Ddoobyddooby/ddooby-pang
   cd ddooby-pang
   ```
3. VSCode로 열기: `code .`
   - `code` 명령이 없으면 VSCode에서 `Cmd+Shift+P`(Windows는 `Ctrl+Shift+P`) → "Shell Command: Install 'code' command in PATH"
4. 의존성 설치: VSCode 터미널(`` Ctrl+` ``)에서 `npm install`
5. 추천 확장 설치: 처음 열면 오른쪽 아래에 "추천 확장을 설치할까요?" 알림이 뜬다 → 설치
   - ESLint, Prettier, Vitest (목록은 `.vscode/extensions.json`)
   - 설치하면 저장할 때 자동 포맷되고, 규칙 위반은 빨간 밑줄로 보인다
6. (v0.2, 온라인 기능을 쓸 때) `.env.example`을 `.env.local`로 복사하고 `VITE_SUPABASE_URL`·`VITE_SUPABASE_PUBLISHABLE_KEY`를 넣는다. 값은 Supabase 대시보드 → Project Settings → API Keys의 **publishable key**만 쓴다 (secret·service_role 키 금지). `.env.local`은 커밋하지 않는다. 없으면 게임은 그대로 돌아가고 닉네임·주간 랭킹만 꺼진다
7. (v0.2, 서버 함수를 검사할 때만) Deno 설치: macOS `brew install deno`, Windows `winget install DenoLand.Deno`. `npm run functions:check`·`npm run poc:deno`에 필요하다. 게임 개발·테스트에는 없어도 된다

> 이 문서의 단축키와 경로는 macOS 기준이다. Windows에서는 `Cmd` → `Ctrl`, `Cmd+Option+I` → `F12`(또는 `Ctrl+Shift+I`)로 읽는다. `JAVA_HOME="/Applications/Android Studio.app/..."` 경로는 Windows에서 Android Studio 설치 폴더의 `jbr`로 바꾼다 (정확한 경로는 PC마다 다르므로 확인 필요).

## 2. 매일 쓰는 명령

VSCode 터미널에서 실행한다. 터미널은 `+` 버튼으로 여러 개 열 수 있다 (서버용 1개, 테스트용 1개 권장).

| 명령 | 용도 |
|---|---|
| `npm run dev` | 개발 서버. 코드를 저장하면 브라우저가 자동 갱신된다. 끄려면 `Ctrl+C` |
| `npm test` | 테스트 한 번 실행 |
| `npm run test:watch` | 파일을 저장할 때마다 테스트 자동 재실행. 끄려면 `q` |
| `npm run typecheck` | 타입 에러만 확인 |
| `npm run lint` | ESLint 규칙 검사 (core 의존성 규칙 포함) |
| `npm run format` | Prettier로 코드 정리 (md 문서는 제외) |
| `npm run fonts:subset` | Jua 글꼴을 상용 한글 2,350자 + 영문·기호만 남긴 WOFF2로 다시 만든다 (원본: `assets/fonts-src/`) |
| `npm run build` | 타입체크 + 배포용 빌드 (`dist/`) |
| `npm run android:sync` | 웹 빌드 후 `android/` 앱에 복사 (`cap sync`). 웹 코드를 고친 뒤 Android Studio에서 ▶ 하기 전에 실행 |
| `npm run icons` | `assets/app-icon/`의 원본 그림으로 Android 앱 아이콘(mipmap-*)을 다시 만든다 |
| `npm run stages:sim` | 스토리 스테이지마다 자동 플레이를 300판씩 돌려 클리어율·점수·별 비율·장애물 요약 표를 찍는다. `SIM_GAMES=1000`(판 수), `SIM_STAGES=11-20`(일부만), `SIM_BOT=first|greedy|both`(봇, 기본 both: 첫 힌트 봇과 미션 의식 탐욕 봇)를 앞에 붙일 수 있다. `story.json`을 고친 뒤 난이도를 잴 때 |
| `npm run poc:deno` | 랜덤 로그 1000개와 실제 게임 기록 6판을 Node와 Deno(배포 번들 `supabase/functions/_shared/replay.js`)로 다시 계산해 점수·판정·해시가 같은지 비교. Deno 필요 (`brew install deno`). 결과 `scripts/server-poc/RESULT.md` |
| `npm run supabase:check` | Supabase 권한(RLS) 시험. 익명 사용자 둘과 비로그인으로 점수 표 쓰기·남의 기록 읽기가 막히는지 표로 보여 준다. `.env.local`과 대시보드 Anonymous Sign-ins가 필요. `-- .env.local --nickname`은 닉네임, `--scores`는 점수 제출 시험(약 70초), `--ranking`은 주간 랭킹 시험(약 60초)을 더한다 |
| `npm run server:shared` | 닉네임 규칙(`src/online/nicknameRules.ts`·`bannedWords.ts`)을 서버 함수용 한 파일(`supabase/functions/_shared/nicknameRules.js`)로 다시 묶는다. 금칙어·규칙을 고친 뒤 꼭 실행하고 같이 커밋 (`:check`는 커밋본과 같은지만 본다, CI도 실행) |
| `npm run functions:check` | Edge Function `set-nickname`·`start-run`·`submit-score` 타입 검사 (`deno check`). Deno 필요 |

## 3. 게임 화면 확인하기

1. `npm run dev` 실행 → 터미널에 주소가 뜬다
   ```
   ➜  Local:   http://localhost:5173/
   ➜  Network: http://192.168.x.x:5173/
   ➜  VPN : http://100.x.x.x:5173/
   ```
2. **PC 브라우저**: `Local` 주소를 연다 (`Cmd` + 클릭)
3. **휴대폰 크기로 보기**: Chrome 개발자도구(`Cmd+Option+I`) → 기기 툴바(`Cmd+Shift+M`) → iPhone 등 선택
4. **실제 휴대폰으로 보기**: PC와 같은 Wi-Fi에 연결한 뒤 휴대폰 브라우저로 `Network` 주소를 연다
   - 밖에서는 Tailscale로: PC와 휴대폰을 같은 Tailscale에 연결하고 `http://<PC 이름>.<tailnet>.ts.net:5173/` 또는 `100.x.x.x:5173`을 연다. `.ts.net` 주소는 `vite.config.ts`의 `allowedHosts`에 넣어 두어서 열린다
5. 에러가 나면 개발자도구의 **Console** 탭을 확인한다
6. **배포된 주소 (아이폰 등)**: https://ddoobyddooby.github.io/ddooby-pang/ — main에 push하면 1~2분 뒤 자동으로 새로 배포된다. 진행 상황은 GitHub 저장소 → Actions 탭

**URL 옵션 (개발용)**

| 주소 | 동작 |
|---|---|
| `http://localhost:5173/` | 매번 다른 보드 (개발 모드에서는 아래 패널 구석에 seed가 표시된다) |
| `http://localhost:5173/?seed=1001` | 항상 같은 시작 보드. 버그를 봤으면 seed를 적어두고 이 주소로 재현 |
| `http://localhost:5173/?demo` | 힌트 수를 자동으로 둔다 (`?seed=42&demo`처럼 같이 써도 된다) |
| `?time=15` | (개발 모드) 제한 시간을 15초로. 마지막 10초 강조·결과 화면을 빨리 볼 때 |
| `?specials` | (개발 모드) 시작 보드에 특수 블록 5종을 하나씩 놓는다 |
| `?specials=combo` | (개발 모드) 무지개 블록 옆에 ↔·폭탄·슈퍼를 하나씩 놓는다 (W4-25 조합 확인) |
| `?theme=<id>` | (개발 모드) 테마를 그 판만 바꾼다(저장 안 함). `storybook`·`candy`·`space`·`ocean` (V2-W2-07) |
| `?obstacles` | (개발 모드) 장애물 시험 스테이지(잠금·얼음 1~3겹·젤리 1~2겹, 젤리 미션)를 연다. 결과는 저장 안 함. `&demo`면 자동 플레이 (V2-W2-01) |
| `?result=12450&best=9000` | (개발 모드) 게임 없이 결과 화면만 띄운다 (`best` 생략 시 0) |
| `?result=3200&stage=2&stars=2&bonus=900` | (개발 모드) 스토리 결과 미리보기. `stars=0`이면 실패 화면. [다음 스테이지]까지 보려면 `&unlock=3`도 붙인다 |
| `?stage=3` | (개발 모드) 메뉴를 건너뛰고 스토리 3번 스테이지로 |
| `?unlock=5` | (개발 모드) 스테이지 5까지 열고 **저장까지 한다** (새로고침해도 유지). 되돌리기: `?unlock=1` |
| `?hint=1000` | (개발 모드) 힌트가 뜨기까지 기다리는 시간을 1초로 (기본 5초) |
| `?voice` | (개발 모드) 메뉴를 건너뛰고 나만의 목소리 화면으로 바로 (V3-05. V3-01의 시험 창은 없어졌다) |
| `?icon` | (개발 모드) 게임 대신 앱 아이콘 원본 그림 3장을 만들어 받는 페이지 (`assets/app-icon/README.md`) |

주소 옵션이 없으면 메뉴부터 시작한다. `?demo`, `?seed`, `?time`, `?specials`는 메뉴를 건너뛰고 바로 경쟁 모드로 간다. 스테이지 지도에서 **U 키**(개발 모드)를 누르면 다음 스테이지가 하나 열린다.

개발 모드(`npm run dev`)에서는 매 턴 화면과 게임 상태가 같은지 검사한다. Console에 `[game] view ≠ board`가 찍히면 버그이니 seed와 함께 기록해두자.

## 4. 작업별 확인 방법

### W1-01 프로젝트 세팅
- `npm run dev` → 브라우저에 어두운 배경과 가운데 "ddooby-pang" 글자가 보이면 정상
- 창 크기를 바꿔도 세로 화면 비율(720x1280)을 유지하며 가운데 정렬된다

### W1-02 Vitest
- `npm test` → 아래처럼 나오면 정상
  ```
  Test Files  1 passed (1)
       Tests  1 passed (1)
  ```
- 테스트 파일 위치: `tests/**/*.test.ts`
- 테스트가 실패하는 걸 직접 보고 싶으면 `tests/sample.test.ts`의 `toBe(63)`을 `toBe(64)`로 바꿔 저장해본다 (확인 후 되돌리기)

### W1-03 ESLint + Prettier
- `npm run lint` → 아무 출력 없이 끝나면 정상
- core 규칙 직접 확인: `src/core/test.ts` 파일을 만들고 아래를 넣어본다 → VSCode에 빨간 밑줄, `npm run lint`에 에러 3개. 확인 후 파일 삭제
  ```ts
  import Phaser from 'phaser';
  export const a = [Phaser, Math.random(), window];
  ```
- 같은 코드를 `src/main.ts`에 쓰면 에러가 안 난다 (core만 막는 규칙)
- 코드 파일을 저장할 때 따옴표·들여쓰기가 자동 정리되면 Prettier 확장이 잘 붙은 것

### W1-04 폴더 구조 + config
- VSCode 탐색기에서 `src/` 아래 `core / modes / scenes / view / data / storage` 폴더가 보이면 정상 (빈 폴더는 `.gitkeep`으로 git에 올라가 있다)
- `npm run dev` → W1-01과 같은 화면이 그대로 나와야 한다 (BootScene을 `src/scenes/`로 옮기기만 했다)
- 수치 바꿔보기: `src/config.ts`의 `GAME.backgroundColor`를 `'#004400'`로 바꾸고 저장 → 브라우저 배경이 초록으로 바뀐다 (확인 후 되돌리기)

### W1-05 core 타입
- `npm test` → `tests/core/types.test.ts` 5개 통과
- `npm run typecheck` → 통과. **타입 테스트는 typecheck가 실제 검사를 한다** (런타임엔 타입이 없으니까)
- 직접 확인: `src/core/types.ts`에서 `Color`의 `| 5`를 지우고 `npm run typecheck` → 에러. 되돌리기
- VSCode에서 `GameEvent` 위에 마우스를 올리면 이벤트 종류가 다 보인다

### W1-06 RNG
- `npm test` → `tests/core/rng.test.ts` 6개 통과 (같은 seed → 같은 수열, 원본 mulberry32와 일치, 분포 균등)
- 한 파일만 돌리기: `npx vitest run rng`
- VSCode 왼쪽 **테스트(플라스크 아이콘)** 탭에서 테스트별로 ▶ 실행할 수도 있다 (Vitest 확장)

### W1-07 보드 테스트 헬퍼
- `npm test` → `tests/helpers/board.test.ts` 7개 통과
- 표기법은 `tests/helpers/board.ts` 맨 위 주석에 있다. 앞으로 core 테스트는 전부 이 표기로 보드를 적는다
  ```
  R Y G      R=빨강 Y=노랑 G=초록 B=파랑 P=보라 O=주황
  B* C .     * 폭탄  C 컬러  . 빈칸  - | 라인  + 슈퍼
  ```

### W1-08 보드 생성
- `npm test` → `tests/core/board.test.ts` 통과. 색 3~6종 × seed 200개씩 만든 보드에 시작 매치가 없는지 검사한다
- 테스트가 진짜 잡는지 보기: `src/core/board.ts`의 `if (!banned.has(k as Color))`를 지워 저장 → `npm run test:watch`에서 실패가 뜨고, 실패 메시지에 문제의 보드가 그림으로 찍힌다. 되돌리기

### W1-09 매치 판정
- `npm test` → `tests/core/matcher.test.ts` 16개 통과
- 테스트 파일에서 보드 그림과 기대 결과를 나란히 보면 규칙이 한눈에 보인다: 3I, 4I, 5I, L, T, +, 6+, 떨어진 같은 색, 평행한 두 줄, 컬러 블록 제외
- 직접 실험: 테스트 하나를 복사해서 보드 그림만 바꿔보고 `npm run test:watch`로 결과를 확인해보자

### W1-10 낙하 / 리필
- `npm test` → `tests/core/gravity.test.ts` 9개 통과
- 테스트의 "전 / 후" 보드 그림을 보면 블록이 어떻게 내려가는지 보인다. `fall` 이벤트의 `from → to`, `refill` 이벤트의 `dropFrom`이 나중에 애니메이션(W1-16)의 입력이 된다

### W1-11 가능한 수 / 셔플
- `npm test` → `tests/core/moves.test.ts` 11개 통과
- `NO_MOVE` 보드(테스트 파일 맨 위)를 보고 정말 둘 수가 없는지 직접 찾아보자. 그 보드를 셔플하면 수가 생긴다
- 변경 사항: `shuffle` 이벤트가 `{ id, to }` 대신 `{ block, to }`를 담도록 바꿨다 (PLAN 4.2도 수정). 셔플이 실패해 보드를 새로 만들면 색과 id가 바뀌기 때문

### W1-12 처리 루프 (resolveSwap)
- `npm test` → `tests/core/engine.test.ts` 9개 통과
- 테스트의 `CASCADE` 보드를 종이에 그려서 따라가 보자: (3,0)↔(3,1) 스왑 → 세로 RRR 제거 → P가 3칸 떨어져 맨 아랫줄 PPP → 연쇄
- 결과의 `steps`가 애니메이션 대본이다. `[swap]` → `[match, remove]` → `[fall, refill]` → (연쇄 반복) → `[shuffle]`(필요할 때만)
- 아직 화면에는 연결되지 않았다 (W1-18에서 연결)

### W1-13 seed 1~1000 초기 보드
- `npm test` → `tests/core/initialBoard.test.ts` 통과 (색 5종·6종 × seed 1000개)
- SPEC 10절 수용 기준 2개(시작 보드 매치 0 + 수 ≥ 1, 같은 seed → 같은 보드)를 이 테스트가 확인한다
- `tests/core/__snapshots__/initialBoard.test.ts.snap`을 열면 seed 1001의 시작 보드가 그림으로 저장돼 있다
- 보드 생성 코드를 일부러 바꿔서 스냅샷이 다르게 나오면 테스트가 실패한다. **의도한 변경이면** `npx vitest run -u`로 스냅샷을 갱신한다 (기존 스테이지의 시작 보드가 바뀐다는 뜻이니 신중하게)

### W1-14 퍼즈 테스트
- `npm test` → `tests/core/fuzz.test.ts` 5개 통과 (8x8 색 3~6종 각 1000수 + 5x5 1000수, 1초 안쪽)
- 매 수마다 확인하는 것: 예외 없음, 빈칸 0, 매치 0, 가능한 수 ≥ 1, id 중복 없음, **이벤트만 재생해도 최종 보드와 같음**
- 실패하면 메시지에 `seed`, `turn`, 그때의 보드 그림이 나온다 → 그 seed로 바로 재현 가능
- 직접 확인: `src/core/gravity.ts`에서 `moves.push(...)` 앞에 `if (c !== 0)`을 붙여 저장 → 퍼즈 테스트가 `refill: 0,0가 비어 있지 않다`로 실패. 되돌리기
- **여기까지가 1주차 core 완료**. 다음 W1-15~18에서 화면(view)을 붙이면 브라우저에서 실제로 플레이할 수 있다

### W1-15 블록 그리기
- `npm run dev` → 8x8 보드(seed 1001)에 색과 모양이 다른 블록 6종이 보이고, 아래에 특수 블록 표시 5종(가로줄, 세로줄, 폭탄, 슈퍼, 컬러)이 보이면 정상
  - 빨강 원 · 노랑 둥근 사각형 · 초록 다이아몬드 · 파랑 삼각형 · 보라 육각형 · 주황 별
- `npm test` → `tests/view/layout.test.ts` 4개 통과 (칸 ↔ 화면 좌표 변환)
- 색 바꿔보기: `src/config.ts`의 `VIEW.blockColors` 첫 값을 `0x000000`으로 → 빨강 원이 검정이 된다. 되돌리기

### W1-16 이벤트 재생 (BoardView)
- `npm run dev` → "ddooby-pang (demo)" 화면에서 힌트 수를 자동으로 두며 스왑 → 사라짐 → 낙하 → 리필 → 연쇄가 1초 간격으로 반복된다 (W1-18 전까지 임시 데모)
- 개발자도구 Console에 `[demo] turn N ok`가 계속 찍히면 정상. 스프라이트의 실제 위치와 core 보드를 매 턴 대조한 결과다. `view ≠ board`가 찍히면 버그
- 애니메이션 속도 바꿔보기: `src/config.ts`의 `ANIM.fallPerCell`을 `300`으로 → 낙하가 느려져서 동작이 잘 보인다. 되돌리기
- `npm test` → `tests/view/eventTracker.test.ts` 3개 + 퍼즈 테스트가 view의 `EventTracker`도 검사한다

### W1-17 스와이프 입력
- `npm run dev` → "블록을 밀어보세요" 화면. 블록을 마우스로 눌러 옆으로 끌면 위 글자가 `swap (3,3) → (3,4)`처럼 바뀐다 (아직 블록은 안 움직인다. W1-18에서 연결)
- 확인할 것: 조금만 끌면(칸의 30% 미만) 반응 없음 / 대각선으로 끌면 더 많이 움직인 방향 / 보드 끝에서 바깥으로 밀면 반응 없음 / 한 번 누르면 스왑은 한 번만
- 휴대폰으로도 확인: `npm run dev`의 `Network` 주소를 휴대폰에서 열고 손가락으로 밀어보기 (터치도 같은 코드로 처리된다)
- `npm test` → `tests/view/input.test.ts` 5개 통과

### W1-18 GameScene (1주차 완료)
- `npm run dev` → 블록을 밀어서 같은 색 3개를 맞추면 터지고, 위에서 블록이 떨어지고, 연쇄가 일어난다. 화면 위에 `seed · 이동 수 · 연쇄 xN`이 보인다
- 확인할 것:
  - 매치가 안 되는 방향으로 밀면 블록이 바뀌었다가 **되돌아오고** 이동 수가 늘지 않는다
  - 애니메이션 중에 다른 블록을 밀어도 **무시**된다
  - 수가 없어지면 블록이 섞인다 (자주 일어나진 않는다)
  - Console에 빨간 에러(`view ≠ board`)가 없다
- `?seed=1001`로 열면 매번 같은 보드, `?demo`로 열면 자동 플레이
- **1주차 완료 기준**: 브라우저에서 3매치·연쇄가 돈다 + `npm test` 전부 통과 → 둘 다 충족

### D-02 테마·이펙트 설정값
- `npm test` → `tests/view/fxLevels.test.ts` 8개 통과
- `npm run dev` → 보드판 바탕이 어두운 남색에서 밝은 크림색으로 바뀌었다. 나머지 테마 값은 D-03부터 화면에 쓰인다
- **칭찬 문구 바꾸기**: `src/config.ts`의 `FX.praise`에서 `3: '이서팡!'`을 원하는 말로 고치고 저장하면 된다. 문구 색은 `THEME.praiseColors`, 크기는 `FX.praiseScale`

### D-03 Jua 글꼴
- `npm run dev` → 타이틀과 표시줄이 둥근 Jua 글꼴로 보이면 정상
- Console에 `document.fonts.check('48px Jua')` 입력 → `true`
- 글꼴 파일은 `public/fonts/Jua-subset.woff2` (343KB, 라이선스 `OFL.txt`). 원본 2.1MB에서 상용 한글 2,350자 + 영문·기호만 남겼다. 인터넷이 없어도 앱 안의 파일을 쓴다. 글꼴을 못 불러와도 2초 뒤에는 기본 글꼴로 게임이 시작된다
- 개발자도구 Network 탭에서 `Jua-subset.woff2`가 약 343KB로 받아지는지 확인
- 2,350자에 없는 글자(드문 한글, 일부 기호)는 기본 글꼴로 보인다. 원본 Jua에도 `·` `…` `×`는 없다

### D-04 배경 + 웨이퍼 보드판
- `npm run dev` → 하늘색에서 분홍으로 넘어가는 하늘, 천천히 좌우로 움직이는 구름, 깜빡이는 작은 별, 베이지색 웨이퍼 보드판
- 블록이 위에서 떨어질 때 보드판 밖(하늘)으로 비치지 않는다
- 구름·별 위치와 보드판 두께는 `src/config.ts`의 `DECOR`에서 바꾼다
- 하늘 그라데이션은 웹페이지 배경(`index.html`) 하나로 그리고 게임 화면은 투명하다. 창 크기를 바꿔도 하늘이 한 장으로 이어진다. **하늘 색을 바꿀 땐 `index.html`과 `THEME.sky` 둘 다**

### D-10 HUD
- 분홍 Jua 타이틀(흰 테두리)과 그 아래 흰 알약 모양 표시줄(`seed · 이동 · 연쇄`)
- 이동이 늘거나 연쇄가 나서 글자가 길어지면 알약 폭도 같이 늘어난다
- 위치·크기는 `src/config.ts`의 `HUD`

### D-05 말랑 친구들 블록
- `npm run dev` (예: `?seed=1234`) → 블록마다 눈·볼터치·입이 있고, 색마다 모양이 다르다
- 블록 그림은 게임 시작 때 한 번 텍스처로 구워 두고 재사용한다. 표정을 바꿀 땐 텍스처만 갈아끼운다
- 블록 크기는 `src/config.ts`의 `VIEW.blockScale`

### D-06 말랑 움직임
- `?demo` → 블록이 떨어져 착지할 때 납작했다 길쭉해졌다 돌아오고, 스왑할 때 살짝 커지고, 터지기 직전 눈이 `><`가 된다
- 움직임은 크기만 바꾸고 위치는 안 바꾼다. Console에 `view ≠ board`가 없어야 한다

### D-07 ~ D-09 연쇄 이펙트
- `?demo` → 블록이 터질 때 그 블록 색의 하트 조각이 튄다. 연쇄 2단계부터 노란 별이 섞이고 칭찬 문구가 뜬다
  - 2 `이안팡!` → 3 `이서팡!` (화면 흔들림 + 블록들이 `^^`) → 4 `보라팡!!` → 5 이상 `사랑해!!!`
- 연쇄가 끝나면 문구가 사라지고 모든 블록이 평소 표정으로 돌아온다
- 이펙트는 애니메이션 진행을 기다리게 하지 않는다. 입력 잠금 시간이 이전과 같다
- 문구 바꾸기: `src/config.ts`의 `FX.praise` / 문구 모양·속도: `src/view/fx/FxDirector.ts` 맨 위 `PRAISE`

### D-11 이펙트 미리보기 (개발 모드 전용)
- `npm run dev` 화면을 클릭한 뒤 키보드 **1~5**를 누르면 그 연쇄 단계의 연출이 보드 가운데 행에서 터진다. 문구를 바꾼 뒤 바로 확인할 때 쓴다
- `npm run build` 결과물에서는 키가 반응하지 않는다

### D-12 블록·조각 크기, 칭찬 문구 설정값
- `npm run dev` → `?demo`: 블록이 칸을 꽉 채우되 옆 블록과 붙거나 겹치지 않는다
- 키보드 **2~5**: 하트·별 조각이 예전보다 큼직하게 터진다
- 칭찬 문구 크기·시간은 `src/config.ts`의 `FX.praiseStyle`에서 바꾼다 (예: `fontSize`를 90으로 바꾸고 키 5)

### W2-01 특수 블록 결정
- `npm test` → `tests/core/specials.test.ts` 12개 통과. 화면은 아직 바뀌지 않는다 (엔진 연결은 W2-05)
- 테스트 표에서 보드 그림 → 결과를 보면 규칙이 보인다: 3I 없음, 4I 가로 → `lineV`, 4I 세로 → `lineH`, 5L·5T·5+ → `bomb`, 5I → `color`, 6개 이상 → `super`
- 라인 방향 바꿔보기: `src/config.ts`의 `SPECIAL.lineDirection`을 `'parallel'`로 바꾸면 4I 가로 → `lineH`가 된다 (테스트는 기본값 기준이라 4I 두 줄이 실패한다. 되돌리기)

### W2-02 특수 블록 생성 위치
- `npm test` → `tests/core/specials.test.ts`의 `specialPosition` 10개 통과. 화면은 아직 그대로 (엔진 연결은 W2-05)
- 테스트 표에서 모양별 "중앙" 칸을 볼 수 있다: 4I는 가운데 두 칸 중 왼쪽(위), +·T는 교차점 쪽, L은 동점이라 위쪽 칸

### W2-03 특수 블록 발동 범위
- `npm test` → `tests/core/specials.test.ts`의 `blastArea` 10개 통과. 화면은 아직 그대로 (엔진 연결은 W2-05)
- 테스트의 `x` 그림이 곧 범위다: 라인 한 줄, 폭탄 3x3, 슈퍼 5x5 + 십자, 모서리·가장자리에서 잘리는 모양, 컬러는 대상 색 전체

### W2-04 연쇄 발동
- `npm test` → `tests/core/specials.test.ts`의 `chainActivate` 8개 통과. 화면은 아직 그대로 (엔진 연결은 W2-05)
- "줄 → 줄 → 폭탄" 테스트에서 `activated` 순서와 `x` 그림으로 연쇄가 퍼지는 모양을 볼 수 있다
- 휘말린 컬러 블록은 보드에서 가장 많은 색을 지운다 (PLAN 4.5). 바꾸고 싶으면 `src/core/specials.ts`의 `mostCommonColor`

### W2-05 엔진에 특수 블록 연결
- `npm test` → `tests/core/engine.test.ts`의 "특수 블록" 7개 + 퍼즈 테스트(특수 블록 생성·발동 수 확인, `'explode'` 모드 1000회) 통과
- 화면: `npm run dev`에서 4개를 맞추면 줄무늬 블록, L/T 5개는 폭탄, 일자 5개는 무지개, 6개 이상은 슈퍼 블록이 그 자리에 생긴다. 특수 블록이 섞인 매치를 만들면 범위가 한꺼번에 사라진다 (발동 연출은 W2-07)
- B 방식 해보기: `src/config.ts`의 `SPECIAL.newSpecialInBlast`를 `'explode'`로 바꾸면, 특수 블록이 섞인 매치에서 새 특수 블록이 생기자마자 같이 터진다

### W2-06 무지개 블록 스왑
- `npm test` → `tests/core/engine.test.ts`의 "컬러 블록 스왑" 4개 통과. 퍼즈 테스트도 무지개 블록 스왑을 포함해 다시 1000수씩 돈다
- 화면: 일자 5개로 무지개 블록을 만든 뒤 아무 이웃과 바꾸면, 매치가 없어도 그 이웃과 같은 색 블록이 보드에서 전부 사라진다
  - 이웃이 줄무늬·폭탄이면 그 색이 사라지면서 이웃 특수 블록도 터진다
  - 무지개끼리 바꾸면 보드 전체가 사라진다
- `?demo`가 무지개 블록 힌트에서 더 이상 멈추지 않는다

### W2-07 특수 블록 표시 + 발동 연출
- `npm run dev` → `http://localhost:5173/?specials`: 시작 보드에 특수 블록 5종이 하나씩 놓인다 (개발 모드 전용)
  - 블록 오른쪽 위 흰 배지: ↔ 가로줄, ↕ 세로줄, 검은 폭탄, ★ 슈퍼. 무지개 블록은 몸통이 무지개
- 화면을 클릭한 뒤 키보드 **Q W E R T**: 보드 가운데에서 가로줄 / 세로줄 / 폭탄 / 슈퍼 / 무지개 발동 연출만 재생한다 (블록은 그대로)
  - 가로·세로줄: 줄을 가로지르는 흰 빛줄기, 폭탄: 3x3 크기 노란 원, 슈퍼: 십자 빛줄기 + 5x5 원 + 흔들림, 무지개: 섬광 + 보드 곳곳에 별
- 실제 발동: `?specials`에서 특수 블록이 섞이게 맞추거나 무지개 블록을 아무 이웃과 바꿔 본다. `?specials&demo`로 자동 플레이해도 된다. Console에 `view ≠ board`가 없어야 한다
- 연출 길이·색·두께는 `src/config.ts`의 `FX.special`
- `npm test` → `tests/view/specialFx.test.ts` 5개 통과

### W2-08 점수 계산
- `npm test` → `tests/core/scoring.test.ts`(점수표 각 줄)와 `engine.test.ts`의 "resolveSwap: 점수"가 통과한다
- `npm run dev` → `?demo&seed=7`을 열고 개발자도구 Console에서 `__ddooby.score()`를 몇 번 실행하면 점수가 늘어난다. 같은 seed면 같은 턴에서 같은 점수가 나온다 (10턴 = 1275점)
- 화면에 점수가 보이는 건 W2-11(HUD)부터

### W2-09 게임 모드 인터페이스
- `npm test` → `tests/modes/gameMode.test.ts` 통과 (타입 검사라 `npm run typecheck`에서도 확인된다)
- `src/modes/` 파일에 `Math.random()` 한 줄을 넣고 `npm run lint` → 에러가 난다. 확인 후 지운다

### W2-10 타임어택 모드
- `npm test` → `tests/modes/timeAttackMode.test.ts` 8개 통과 (60초 시작, 시간 줄기, 0에서 멈춤, 점수 누적, 최고 기록 판정)
- 제한 시간은 `src/config.ts`의 `TIMEATTACK.timeLimitMs`. 화면 연결은 W2-11부터

### W2-13 탭-탭 입력
- `npm run dev` → 블록 하나 탭: 살짝 커지고 분홍 테두리가 생긴다 → 같은 블록 다시 탭: 해제
- 옆 블록 탭: 교환 (매치가 안 되면 되돌아가고 테두리도 사라짐) → 먼 블록 탭: 선택이 그 블록으로 옮겨감
- 선택한 채로 다른 블록을 스와이프하면 스와이프가 먼저, 테두리는 사라진다. 블록이 터지는 중에 탭하면 무시된다
- 크기·색은 `src/config.ts`의 `VIEW.select`

### W2-12 결과 화면
- `npm run dev` → `?result=12450&best=9000`: "끝!", 점수 12,450, "최고 점수 12,450", "최고 기록!" 배지가 통통 튄다
- `?result=500&best=9000`: 배지 없이 "최고 점수 9,000" (`best`를 빼면 0)
- [다시하기]를 누르면 버튼이 말랑하게 눌렸다가 새 게임이 시작된다
- `?result=` 미리보기는 개발 모드에서만 된다. 실제로는 60초가 끝나면 이 화면으로 온다 (W2-11 연결 후)

### W2-11 아래 정보 패널 + 화면 배치 + 타이머
- 휴대폰(또는 개발자도구 390×844)에서 보드 바로 아래 웨이퍼 패널(점수, 남은 시간, 솜사탕 막대)과 맨 아래 디저트 언덕이 보인다. 빈 하늘이 남지 않는다
- 블록을 맞추면 점수가 콤마와 함께 오르고, 시간 막대가 줄어든다
- `?time=15`: 마지막 10초에 시간 글자·막대가 빨갛게 바뀌고 1초마다 통통 튄다 → 0이 되면 터지던 연쇄를 끝까지 보여준 뒤 결과 화면 → [다시하기]
- PC 넓은 창에서도 보드가 가운데이고 탭·스와이프가 맞는 칸에 들어간다
- 창 크기를 도중에 바꾸면 배치가 다시 맞춰지지 않는다 (새로고침하면 맞음)

### W3-01 스테이지 데이터 검증
- `npm test` → `tests/data/stageSchema.test.ts` 통과 (정상 스테이지, 필드별 잘못된 값, 에러 메시지에 위치)
- 스테이지 JSON을 잘못 쓰면(예: `colors: 3`) `story[0].colors: …`처럼 어느 스테이지 어느 칸이 틀렸는지 알려준다. 화면에 띄우는 건 W3-02부터

### W3-07 저장 (최고 점수)
- `npm run dev` → `?time=5`로 한 판 → 결과 화면의 최고 점수 확인 → 새로고침 후 다시 한 판 → 이전 최고 점수가 남아 있고, 더 높을 때만 "최고 기록!"
- 개발자도구 Application 탭 > Local Storage > `ddooby-pang/save`에 저장 내용이 보인다. 이 키를 지우면 기록이 초기화된다
- 시크릿 모드에서는 저장이 안 될 수 있다. 그래도 게임은 멈추지 않는다

### W3-05 스토리 모드 규칙
- `npm test` → `tests/modes/storyMode.test.ts` 통과 (실패한 교환은 이동을 안 깎음, 마지막 이동에서 달성해도 클리어, 이동 0이면 실패, 특수 블록으로 지운 것도 수집에 포함)
- 화면 연결은 W3-08~W3-12부터

### W3-06 남은 이동 보너스 + 별
- `npm test` → `tests/modes/storyScore.test.ts` 통과 (별 기준과 같은 점수면 포함, 클리어하면 최소 별 1개, 실패면 0개)
- 보너스 금액은 `src/config.ts`의 `SCORE.movesLeftBonus` (남은 이동 1회당 300)

### W3-02 스테이지 파일 읽기
- `npm run dev` → 평소처럼 게임이 시작된다 (스테이지·경쟁 설정을 시작할 때 읽는다)
- `public/stages/story.json`의 `"target": 2000`을 `0`으로 바꾸고 새로고침 → 게임이 시작되지 않고 빨간 글씨로 "데이터를 불러오지 못했어요 / stages/story.json: story[0].goals[0].target: 1 이상의 정수여야 한다"가 뜬다. 되돌리면 정상

### A안 그림책 게임 화면
- **텍스처 조각(frame)**: 그림 하나를 `texture.add(이름, 0, x, y, w, h)`로 위·가운데 띠·아래 세 조각으로 나눠 쓴다. 띠만 `setDisplaySize`로 늘리면 화면 비율이 달라도 구름·언덕이 찌그러지지 않는다 (`src/view/theme/StorybookBackground.ts`)
- **배치를 순수 함수로**: `storybookSlices(화면 폭, 높이, 원본, 띠)`가 조각 위치만 계산해서, 긴 화면·짧은 화면을 Phaser 없이 테스트한다 (`tests/view/storybookBackground.test.ts`)
- **못 읽어도 멈추지 않기**: 배경 파일을 못 읽으면 `addStorybookBackground`가 false를 돌려주고, 씬은 예전 코드 배경(`Background`, `addHills`)을 그린다 (`src/scenes/GameScene.ts`)
- **캔버스 clip**: 웨이퍼 격자는 둥근 사각형 경로로 `ctx.clip()`을 걸고 대각선을 그어 모양 밖으로 나가지 않게 한다. 블록의 음영·종이 결도 같은 방법으로 모양 안에만 칠한다 (`src/view/theme/BoardFrame.ts`, `src/view/theme/textures.ts`)
- **고정 수열 난수**: 종이 결의 점 위치는 `seed * 16807 % 2147483647` 수열이라 매번 같은 텍스처가 나온다

### W4-24 물결 웨이퍼 테두리, 제목 리본
- **캔버스 경로로 물결 그리기**: 변마다 `quadraticCurveTo`(2차 곡선) 혹을 이어 붙인다. 곡선의 꼭대기는 기준선과 제어점의 중간이라 제어점을 `depth * 2`만큼 밀어야 혹이 `depth`만큼 나온다. 모서리는 제어점을 꼭짓점에 둔 곡선으로 둥글린다. 윤곽을 명령 목록으로 돌려주는 순수 함수(`scallopOutline`)와 캔버스에 그리는 쪽(`BoardFrame.wavePath`)을 나눠서 Phaser 없이 테스트한다 (`src/view/theme/scallop.ts`, `src/view/theme/BoardFrame.ts`, `tests/view/scallop.test.ts`)
- **한 번 굽고 재사용**: 크기·종류(물결/둥근 사각)마다 캔버스 텍스처 키를 달리해 한 번만 굽는다. 같은 `clip()`으로 격자를 모양 안에서만 보이게 한다
- **9-slice 없이 그림 배치·폴백**: 리본은 늘리지 않고 한 장을 `setScale(폭 / 원본 폭)`으로 맞춘다. 명판 가운데가 그림 정중앙이 아니라서 `setOrigin(0.5, plateY)`로 명판 가운데를 제목 줄(`titleY`)에 맞춘다. 읽기 실패한 그림은 `textures.exists`가 거짓이라 제목만 그린다 (`src/view/Hud.ts`, `DECOR.ribbon`)
- **값은 config에**: 물결 깊이·폭·모서리, 리본 폭·위치·글자 크기는 `DECOR.frame.wave`, `DECOR.ribbon`. 보드 판 두께(`pad`)를 늘리면 패널 위치가 같이 변하므로 `layout.test.ts`도 `DECOR.frame.pad`로 계산한다

### W4-25 컬러 블록 + 특수 블록 조합
- **이벤트를 하나 더해 core와 view 잇기**: core가 `transform` 이벤트(어느 칸의 블록이 어떤 특수 블록이 됐는지)를 `activate`들보다 먼저 낸다. 블록 id는 그대로라 view는 그 id의 스프라이트에 표시만 붙이면 된다. `BoardView.playEvent`는 `switch`의 모든 경우에서 Promise를 돌려줘야 해서, 새 종류를 빠뜨리면 "끝에 return이 없다" 컴파일 오류로 드러난다. `EventTracker`는 그 칸의 id가 맞는지만 확인한다 (`src/core/types.ts`, `src/view/BoardView.ts`, `src/view/eventTracker.ts`)
- **결정적 변환**: 줄 블록으로 바꿀 때 가로·세로를 무작위로 고르지 않고 칸 위치 `(r + c) % 2`로 정한다. RNG를 쓰지 않아 같은 seed·같은 입력이면 늘 같은 판이 되고 테스트로 정확한 값을 적을 수 있다 (`src/core/engine.ts`의 `colorSwapBurst`)
- **시작 칸마다 다른 차례**: `chainActivate`가 차례 숫자 하나 대신 칸별 차례 배열도 받는다. 큐에서 "차례가 가장 이른 것"을 꺼내므로 바뀐 블록은 1, 2, 3 … 차례로, 휘말린 블록은 터뜨린 블록 + 1로 터진다. 시작 칸 차례가 모두 같으면 보통 BFS와 같은 순서라 예전 결과가 그대로다 (예전 엔진과 스왑 8만 개를 비교해 확인) (`src/core/specials.ts`)
- **차례 재생에 앞 연출 끼우기**: 변신이 있는 step은 모든 발동·제거 시각에 변신 시간(`ANIM.transform`)을 더한다. 시간표가 순수 함수라 표 테스트로 확인한다 (`src/view/fx/chainTimeline.ts`의 `transformDelay`, `tests/view/chainTimeline.test.ts`)

### W3-03 스토리 스테이지 1~10
- `public/stages/story.json`에 10개가 들어 있다 (표: `docs/superpowers/specs/2026-10-30-story-stages-design.md`). 화면에서 고르는 건 W3-09부터
- 난이도를 바꾸고 싶으면 이 파일의 숫자만 고치면 된다. 잘못 쓰면 W3-02의 에러 화면이 알려준다
- `npm test` → `tests/data/stories.test.ts`가 실제 파일을 검사한다

### W3-04 경쟁 모드 설정 파일
- `public/stages/timeattack.json`의 `timeLimit`을 `30`으로 바꾸고 새로고침 → 패널에 "남은 시간 0:30". 되돌리기
- 개발용 `?time=15`는 이 파일보다 우선한다

### W3-08 메뉴
- `npm run dev` → 첫 화면이 메뉴. 타이틀 아래 친구들이 번갈아 통통 튀고, 버튼 안에 진행 상황(`스테이지 1 / 10 ★ 0`, `처음 도전!` 또는 `최고 12,450점`)
- [스토리] → 지도, [경쟁 60초] → 게임. `?demo`, `?seed=7`은 예전처럼 바로 게임

### W3-09 스테이지 지도
- 메뉴 [스토리] → 아래 1번부터 위 10번까지 사탕 길. 지금 할 스테이지가 크게 숨쉬고, 잠긴 곳은 자물쇠(누르면 흔들림). [←] → 메뉴
- `?unlock=3` → 1·2번 완료(아래에 별), 3번이 지금 할 곳. 지도에서 U 키 → 다음 스테이지가 튀어나오며 열린다
- 별까지 넣어 보려면 개발자도구 Console에서 `localStorage.setItem('ddooby-pang/save', JSON.stringify({version:1, story:{unlocked:3, bestStars:{1:3,2:2}, bestScore:{}}, timeattack:{bestScore:12450}}))` 후 새로고침
- 처음 상태로: `localStorage.removeItem('ddooby-pang/save')` 또는 `?unlock=1`

### W3-11 결과 화면 (스토리)
- `?unlock=3&result=3200&stage=2&stars=2&bonus=900`: "클리어!", 별 2개가 하나씩 차오름, `남은 이동 보너스 +900`, [다음 스테이지] [다시하기] [지도]
- `?result=800&stage=4&stars=0`: "아쉬워요", 빈 별, [다시하기] [지도]
- `?unlock=11&result=9000&stage=10&stars=3&bonus=300`: `모든 스테이지 클리어!`
- `?result=12450&best=9000`: 경쟁 결과, [다시하기] [메뉴]

### W3-10 스토리 HUD
- 메뉴 [스토리] → 1번: 패널 왼쪽 `점수 0 / 2,000`, 오른쪽 동그란 배지에 남은 이동 `25`. 블록을 맞추면 점수가 오르고 이동이 준다 (실패한 교환은 안 줄어든다)
- `?stage=6`: 색 그림 + `0 / 15` 두 줄과 `점수 N` 줄. `?stage=7`: 점수 미션 + 수집 미션
- 남은 이동이 5 이하가 되면 배지 숫자가 빨갛게, 이동할 때마다 통통. 미션을 채우면 그 줄에 초록 체크가 한 번 통통
- [경쟁 60초]의 패널은 예전 그대로 (점수, 남은 시간 막대)

### W3-12 해금 + 저장
- 1번 클리어 → 결과 화면 [다음 스테이지]가 보인다 → [지도]로 가면 2번이 튀어나오며 열린다 → 새로고침해도 그대로
- 빠른 확인: `?stage=1&demo` (스토리에서도 자동 플레이). 개발자도구 Local Storage `ddooby-pang/save`에 `unlocked`, `bestStars`, `bestScore`가 쌓인다
- 같은 스테이지를 다시 해서 별이 적게 나와도 최고 별은 줄지 않는다

### W3-13 Android 앱 시험 빌드
1. 터미널에서 `npm run android:sync` (웹 빌드 + `android/`에 복사)
2. Android Studio → Open → 프로젝트의 **`android/`** 폴더 (프로젝트 최상위가 아님)
3. 오른쪽 아래 Gradle sync가 끝날 때까지 기다린다 (처음엔 1분쯤)
4. 위쪽 기기 목록에서 `Pixel_3a_API_34` 선택 → ▶ Run
5. 에뮬레이터에 메뉴가 뜨면 경쟁 60초 한 판, 스토리 1번을 해 본다
- 에뮬레이터를 막 켠 직후 앱이 한 번 꺼질 수 있다 (에뮬레이터 부팅 마무리 중 글꼴 서비스가 재시작되는 것). 다시 ▶ 하면 된다
- 터미널로만 APK 만들기: `cd android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk` (약 5MB). 시스템 java가 17이면 꼭 Android Studio 내장 Java 21을 지정한다
- Logcat에 `Error injecting safe area CSS`가 몇 번 보이는 건 Capacitor가 넣는 스크립트의 경고라 무시해도 된다 (W4-07에서 Android 15 이상으로 다시 확인)

### W4-01 점수 팝업 + 특수 발동 흔들림
1. `npm run dev` → `http://localhost:5173/?seed=3&demo`
2. 블록이 터진 자리에 `+점수`가 톡 튀어 올랐다가 위로 떠오르며 사라진다. 연쇄 단계가 오를수록 칭찬 문구와 같은 색(분홍 → 주황 → 파랑 → 보라)으로 바뀌고 조금씩 커진다
3. 숫자 키 1~5: 가운데에 그 단계의 연출 + 점수 팝업 미리보기. 빨리 연타하면 팝업이 겹치지 않게 위로 쌓인다
4. `?specials`: 특수 블록을 터뜨리거나 E(폭탄)·R(무지개)·T(슈퍼)를 눌러 흔들림 세기를 비교한다. Q·W(줄 지우기)는 빛줄기만 나오고 흔들리지 않는다
5. 맨 왼쪽·오른쪽 열에서 맞춰도 팝업이 보드 밖으로 잘리지 않는다
- 연쇄 3단계 이상이면 연쇄 흔들림이 먼저 걸려 특수 흔들림은 겹치지 않는다 (의도한 동작)

### W4-02 효과음 + 음소거
1. `npm run dev` → 메뉴에서 아무 곳이나 한 번 탭 (브라우저는 첫 탭 전까지 소리를 막는다)
2. 어디서 무슨 소리가 나는지
   - 메뉴·결과 버튼, 지도 노드·[←]: "딸깍" (button)
   - 블록을 바꿔 매치될 때: "뽁" (swap) / 매치가 안 돼 되돌아갈 때: 낮은 "툭" (bad)
   - 블록이 터질 때: 유리 "띵". 연쇄될수록 도→레→미→파→솔로 높아진다 (match)
   - 특수 블록 발동: 올라가는 "슈웅" (special)
   - 결과 화면: 클리어·경쟁 끝은 짧은 팡파르(clear), 스토리 실패는 내려가는 소리(fail), 별이 찰 때마다 "띵"(star)
3. 메뉴·지도 오른쪽 위 스피커 → X로 바뀌고 소리가 꺼진다. 새로고침해도 유지. 다시 누르면 켜지며 "딸깍"
- 거슬리는 소리는 `src/config.ts`의 `SOUND.effects` 볼륨을 낮추거나, `public/audio/CREDITS.md`의 원본 팩(다운로드 폴더의 Kenney zip)에서 다른 파일로 바꾼다
- `?result=...`처럼 주소로 결과 화면에 바로 들어가면 탭 전이라 clear 소리가 안 들린다 (정상)

### W4-03 힌트
1. `npm run dev` → `http://localhost:5173/?seed=7` (또는 메뉴 → 경쟁/스토리)
2. 아무것도 누르지 않고 5초 기다리면, 바꾸면 매치되는 두 블록이 말랑하게 커졌다 작아지기를 반복한다
3. 화면 아무 곳이나 터치하거나 블록을 누르면 바로 멈춘다. 다시 5초 가만히 있으면 또 나온다
4. 힌트대로 바꾸면, 블록이 다 떨어진 뒤 5초 지나 새 힌트가 나온다
5. 경쟁 시간이 끝났거나 스토리 마지막 이동 뒤, `?demo` 자동 플레이 중에는 나오지 않는다
- 빨리 보려면 `?seed=7&hint=1000`
- 혹시 손대지 않았는데 이동 수가 늘어나는 걸 보면 seed와 상황을 알려 주세요 (확인 중 한 번 보였고 재현되지 않았다)

### W4-04 일시정지
1. `npm run dev` → 메뉴 → 경쟁 60초
2. 오른쪽 위 ❚❚ → 게임이 어두워지고 `잠깐 쉬어요` 창. 남은 시간이 멈춘다
3. [계속]: 그 자리에서 이어진다. 블록이 떨어지는 중에 눌러도 멈췄다 이어진다
4. [다시하기]: 처음부터. [메뉴]: 메뉴로. 둘 다 최고 점수에 기록되지 않는다
5. 스토리에서는 세 번째 버튼이 [지도]
6. 창의 스피커로 소리를 끄면 메뉴에서도 꺼져 있다
7. 게임 중 다른 탭으로 갔다 오거나(휴대폰은 홈으로 나갔다 오기) 하면 일시정지 창이 떠 있다

### W4-07 Android 앱 설정 (세로 고정, 아이콘, 뒤로 가기)
1. `npm run android:sync`
2. Android Studio → Open → `android/` → Gradle sync가 끝날 때까지 기다린다
3. 위쪽 기기 목록에서 **`Pixel_7_API_36`**(Android 16) 선택 → ▶ Run (Android 14 확인은 `Pixel_3a_API_34`)
4. 홈 → 앱 서랍: 분홍 원 안에 빨강 말랑이 아이콘 `Ddooby-Pang`. 누르면 하늘색 시작 화면 → 메뉴
5. 에뮬레이터 옆 회전 버튼을 눌러도 게임은 세로 그대로
6. 뒤로 가기(에뮬레이터 ◁ 또는 아래에서 옆으로 쓸기)
   - 게임 중 → 일시정지 창, 한 번 더 → 계속
   - 지도 → 메뉴, 결과 → 메뉴 (스토리 결과는 지도)
   - 메뉴 → 앱 종료
7. 위 상태바, 아래 제스처 바에 버튼이나 글자가 가리지 않는다 (바 뒤는 흰색/연회색으로 보인다. 색 맞추기는 다음 폴리싱 후보)
- 아이콘 바꾸기: `npm run dev` → `?icon` 페이지에서 그림 3장 받기 → `assets/app-icon/`에 덮어쓰기 → `npm run icons`
- 새로 받은 폴더나 worktree에서 터미널로 빌드하면 `SDK location not found`가 날 수 있다. Android Studio로 `android/`를 한 번 열면 `android/local.properties`가 생겨 해결된다 (git에 올리지 않는 파일)
- Logcat의 `Error injecting safe area CSS`는 Capacitor 내부 타이밍 경고라 그대로 둔다 (화면에는 영향 없음)

### W4-08 앱 전용 저장소 (Preferences)
1. `npm run android:sync` → Android Studio에서 `android/` 열기 → `Pixel_7_API_36` → ▶
2. 경쟁 한 판으로 최고 점수를 내거나 스토리 1번을 클리어하고, 메뉴 오른쪽 위 스피커로 음소거
3. 최근 앱 화면에서 앱을 위로 밀어 완전히 끄기 (또는 터미널 `adb shell am force-stop com.ddooby.pang`) → 다시 실행
4. 최고 점수·별·열린 스테이지·음소거가 그대로다
- 예전 버전 앱으로 하던 기록은 이 버전을 덮어 설치해도 처음 실행 때 옮겨 와서 이어진다
- 저장된 내용 직접 보기: `adb shell run-as com.ddooby.pang cat shared_prefs/CapacitorStorage.xml`
- 웹(`npm run dev`)은 지금까지처럼 브라우저 localStorage에 저장한다

### W4-12 아이폰용 웹 배포
1. 아이폰 Safari로 https://ddoobyddooby.github.io/ddooby-pang/ 열기
2. 메뉴가 뜨면 아무 곳이나 한 번 탭 → 버튼·블록 효과음이 나는지 (옆면 무음 스위치가 켜져 있으면 안 들린다)
3. 아래 공유 버튼(□↑) → **홈 화면에 추가** → 이름 `Ddooby-Pang` → 추가
4. 홈 화면의 분홍 말랑이 아이콘으로 실행 → 주소창 없이 전체 화면
5. 경쟁 한 판 → 앱을 완전히 끄고 다시 열어 최고 점수가 남아 있는지
- 홈 화면 앱과 Safari 탭은 기록이 따로다 (홈 화면 앱은 처음부터 시작)
- Android 휴대폰 Chrome에서도 같은 주소 → 메뉴(⋮) → 홈 화면에 추가 로 쓸 수 있다
- 배포가 실패하면 GitHub → Actions 탭에서 빨간 X를 눌러 어느 단계(lint·test·build)에서 멈췄는지 본다

### W4-13 배경 음악
1. https://ddoobyddooby.github.io/ddooby-pang/ (또는 `npm run dev`) → 아무 곳이나 한 번 탭하면 피아노 메뉴 곡
2. [스토리]로 지도에 가도 곡이 끊기지 않고 이어진다. 1번을 누르면 스토리 곡으로 바뀐다
3. ❚❚ → 음악이 작아진다. [계속] → 원래대로. [다시하기] → 곡이 이어진다
4. 판이 끝나면 음악이 줄어들며 꺼지고 클리어·실패 소리만 난다. 메뉴로 가면 메뉴 곡
5. 경쟁 60초는 레트로 신스 곡
6. 오른쪽 위 ♪(음악)와 스피커(효과음)는 따로 켜고 끈다. 새로고침해도 유지
7. 곡이 한 바퀴 돌 때(메뉴 17초, 스토리 41초, 경쟁 45초) 툭 끊기지 않는지, 특히 아이폰에서
8. Android 앱: 홈으로 나갔다 오면 음악이 멈춰 있다가 이어지는지 (일시정지 창이 떠 있다)
- 소리 크기는 `src/config.ts`의 `MUSIC.volume`(0.35)과 `pauseDuck`
- 곡 출처와 변환 방법: `public/audio/CREDITS.md`. ogg를 만들려면 `brew install vorbis-tools`의 `oggenc`가 필요하다 (macOS `afconvert`는 m4a만 만든다)

### W4-14 다듬기 묶음
1. `npm run dev` 또는 https://ddoobyddooby.github.io/ddooby-pang/
2. 게임에서 ❚❚ → 창 안 아래쪽에 ♪·스피커가 나란히. 좁은 폰에서도 겹치지 않는다
3. 블록 3개를 맞추면 첫 팝업 `+30`이 갈색. 연쇄 2단계부터 분홍·주황·파랑·보라
4. `?specials`에서 폭탄이 슈퍼를 터뜨리는 등 발동이 이어질 때 더 센 흔들림이 보인다
5. 결과 화면(경쟁·스토리 클리어·실패)의 위아래 간격이 고르고, "최고 점수"와 "최고 기록!" 배지가 붙지 않는다. 빨리 보기: `?result=1200&best=900`, `?result=3200&stage=2&stars=2&bonus=900`, `?result=800&stage=2&stars=0`
6. 5초 가만히 있으면 힌트 블록이 전보다 크게 말랑거린다
7. Android 앱: 위 상태바 뒤가 하늘색, 아래 바 뒤가 땅 크림색으로 화면과 이어지고 시계·배터리 아이콘이 잘 보인다

### W4-15 칭찬 목소리
1. `npm run dev` 또는 https://ddoobyddooby.github.io/ddooby-pang/ (화면을 한 번 눌러야 소리가 난다)
2. `?demo`로 자동 플레이를 켜 두면 연쇄 2·3·4단계가 자주 난다. 칭찬 문구 `이안팡!`·`이서팡!`·`보라팡!!`이 뜰 때 각각의 목소리가 한 번씩 나온다. 개발 서버에서는 브라우저 콘솔(상세 로그 켜기)에 `[sfx] voice1` 같은 줄이 찍힌다
3. 5단계 `사랑해!!!`는 드물다. 직접 할 때는 `?specials`로 특수 블록을 터뜨려 긴 연쇄를 노린다. 6단계부터는 문구만 뜨고 목소리는 없다
4. 배경 음악이 나오는 경쟁 모드에서도 목소리가 묻히지 않는지 들어 본다. 너무 크거나 작으면 `src/config.ts`의 `SOUND.effects.voice1~4.volume`(지금 0.7)을 바꾼다
5. 스피커 버튼으로 효과음을 끄면 목소리도 안 난다. ♪(음악)만 끄면 목소리는 그대로 나온다

### W4-16 미션 안내 카드
1. `npm run dev` → 메뉴 → 스토리 → 아무 스테이지. 빨리 보기: `?stage=1`(점수), `?stage=6`(수집 두 개), `?stage=7`(점수 + 수집), `?stage=9`(보라·주황)
2. 보드 가운데에 크림 판이 통통 나타난다: `스테이지 N` / 미션 줄(수집은 블록 그림 + `10개 모으기!`, 점수는 `점수 2,000 넘기기!`) / 작게 `이동 18번`. 반짝 소리가 한 번
3. 2초쯤 뒤 판이 작아지며 아래 정보 패널로 날아가 사라진다. 그 뒤부터 블록을 밀 수 있다
4. 카드가 있을 때 아무 데나 누르면 바로 날아간다. 그 터치로 블록이 바뀌지 않는다 (블록 위에서 밀어도 그대로)
5. 카드 중 ❚❚ → 카드가 그 자리에 멈춘 채 일시정지 창. [계속]하면 이어서 날아간다. [다시하기]면 카드가 처음부터 다시
6. 카드가 사라지고 5초 가만히 있으면 힌트 (카드가 떠 있던 시간은 안 센다)
7. 경쟁 60초에는 카드가 없다

### W4-17 게임 화면 제목
1. `npm run dev` → 스토리 아무 스테이지: 화면 맨 위 제목이 `스테이지 N` (미션 카드 첫 줄과 같다). 빨리 보기 `?stage=10`
2. 메뉴 → 경쟁 60초: 제목이 `경쟁 60초`
3. 좁은 화면(브라우저 개발자 도구 360×640)에서도 제목이 오른쪽 위 ❚❚ 버튼에 닿지 않는다

### W4-18 스크롤 지도
1. `npm run dev` → 스토리. 스테이지가 10개 이하면 지금처럼 한 화면 (스크롤 없음)
2. 스테이지가 11개 이상이면(W4-19부터 20개) 지도가 위로 길다. 손가락으로 위아래로 끌면 노드·길·바닥 언덕이 움직이고, 하늘·구름·제목·[←]·♪·스피커는 그대로
3. 맨 아래(1번)·맨 위(마지막)에서 더 끌어도 넘어가지 않는다
4. 노드를 누르고 조금 끌다가 놓으면 게임이 시작되지 않는다(스크롤만). 살짝 누르면 시작, 잠긴 노드는 흔들림
5. `?unlock=15`로 들어가 스토리를 누르면 15번이 화면 가운데 근처에 보인다 (위 끝에 가까우면 끝에서 멈춤)
6. 스테이지를 깨고 지도로 돌아오면 방금 깬 곳에서 새로 열린 곳으로 지도가 부드럽게 옮겨 간 뒤 노드가 튀어나온다 (개발 서버: 지도에서 U 키)

### W4-19 스테이지 11~20
1. `npm run dev` → 메뉴의 스토리 버튼 아래 글자가 `스테이지 N / 20`
2. `?unlock=20` → 스토리: 지도에 20개, 20번이 지금 할 곳. `?stage=11` … `?stage=20`으로 바로 해 볼 수 있다 (미션 카드에 미션이 보인다)
3. `?result=3000&stage=20&stars=2&bonus=600` → 결과 화면에 "모든 스테이지 클리어!"
4. 난이도 재기: `SIM_GAMES=1000 npm run stages:sim` → 스테이지별 클리어율 표 (v0.1 당시 PLAN 6.12 표와 같은 값이었다. V2-W4-01 이후는 PLAN2 6.6 결과 표). `story.json` 숫자를 바꾸고 다시 돌려 비교한다

### W4-20 연쇄 발동 차례 재생
1. `npm run dev` → `?seed=4&specials` 로 시작. 왼쪽 위 ↔ 블록 바로 오른쪽 칸(2행 3열)을 아래로 끌어 바꾼다
2. 가로줄이 먼저 지나가고, 그 줄 끝의 ↕ 블록이 하얗게 번쩍·부풀었다가 세로줄을 쏜다 → 그 아래 ☆(슈퍼)가 번쩍인 뒤 터짐 → 같은 줄의 폭탄이 번쩍인 뒤 터짐. 차례마다 0.11초 간격, 특수 효과음도 차례마다
3. 특수 블록 하나만 터지는 경우(예: `?seed=2&specials`에서 폭탄 옆 줄 맞추기)는 예전처럼 한 번에 터진다
4. 큰 연쇄 중에 ❚❚ → 멈춘 그대로 → [계속]이면 이어서 끝까지. 경쟁에서 연쇄 중 시간이 끝나도 재생을 마친 뒤 결과 화면
5. 개발 서버 콘솔에 `[game] view ≠ board`가 나오지 않는다

### W4-21 경쟁 모드 마지막 팡
1. `npm run dev` → `?time=5&specials` (경쟁, 특수 블록 5종을 깔고 5초). 아무것도 안 하고 기다린다
2. 시간이 0이 되면 보드 가운데에 "타임 업!"이 톡 뜨고, 0.8초 뒤 남은 특수 블록이 왼쪽 위(행 우선)부터 하나씩 저절로 터진다. 휘말린 블록·새로 생긴 매치도 보통 연쇄처럼 터지고 점수 팝업·칭찬 문구가 나온다
3. 다 터지면 아래 패널 점수가 한 번에 올라가고 결과 화면. 이 점수가 최고 점수에도 들어간다 (`?seed=4&specials&time=5`면 1,280점)
4. 특수 블록이 없는 판(`?time=3`)은 "타임 업!"만 잠깐 보이고 결과 화면
5. 마지막 팡 도중 ❚❚ → 그 자리에서 멈춤, [계속] → 이어서 끝까지. 보드는 눌러도 반응하지 않는다
6. `?demo&specials&time=5`도 같은 흐름으로 끝난다. 스토리 모드는 예전처럼 이동이 끝나면 바로 결과

### W4-22 경쟁 결과 전 쉼, 기록 소리
1. `npm run dev` → `?time=3` (경쟁 3초). 아무것도 안 하고 기다린다 → "타임 업!" 뒤 판이 1초쯤 그대로 보이다가 결과 화면
2. 첫 판(저장 기록 없음)에서 한 번이라도 맞춰 점수를 내고 끝내면 "최고 기록!" 배지와 함께 짧은 축하 곡과 박수가 같이 나온다
3. 바로 [다시하기] → 이번엔 아무것도 안 하고 0점으로 끝낸다 → 최고 점수를 못 깼으니 아쉬움 곡
4. `?seed=4&specials&time=5`: 마지막 팡이 다 터지고 점수가 오른 뒤 1초 쉬었다가 결과 화면
5. 쉬는 1초 사이에 ❚❚ → 결과로 넘어가지 않고 멈춰 있다 → [계속] → 남은 만큼 기다렸다가 결과
6. 미리보기로 소리만 듣기: `?result=500&best=100`(축하 곡 + 박수), `?result=100&best=500`(아쉬움 곡). 스토리 `?result=1200&stage=1&stars=2`는 예전 클리어 소리, `&stars=0`은 실패 소리
7. 스피커 버튼으로 효과음을 끄면 결과 소리도 안 난다

### A안 그림책 게임 화면
1. `npm run dev` → `?stage=1`: 하늘색→분홍 종이 질감 배경, 위 구석 구름·별, 아래 언덕·막대사탕·컵케이크·과자 집이 보인다. 예전의 코드로 그린 구름·별·언덕은 겹쳐 나오지 않는다
2. 보드: 칸이 한 칸 걸러 진한 크림색이고 가는 경계선이 있다. 웨이퍼 테두리와 아래 정보 패널 테두리에 대각선 격자가 있다
3. 블록: 위는 살짝 밝고 아래는 살짝 어두우며, 가까이 보면 종이 결 같은 작은 점이 있다. 표정, 특수 블록 배지(`?specials`), 스왑·낙하·이펙트는 예전과 같다
4. 브라우저 개발자 도구에서 기기 크기를 바꿔 본다. 휴대폰(360×640, 390×844)은 구름과 바닥 장식이 모두 보이고 가운데 분홍 띠만 늘어난다. 태블릿(768×1024)도 잘리지 않는다. 가로로 넓은 PC 화면은 폭에 맞추느라 위쪽 하늘이 잘리고 바닥 장식이 크게 보인다 (의도)
5. 메뉴·지도·결과 화면 배경은 예전 그대로다 (블록 질감만 같이 바뀐다)

### W4-23 블록 몸통 그림
1. `npm run dev` → `?seed=4&time=600`: 블록이 도톰한 펠트 그림(빨강 원, 노랑 둥근 사각형, 초록 마름모, 파랑 삼각형, 보라 육각형, 주황 별)이다. 모양마다 칸을 비슷하게 채우고(마름모·삼각형이 작아 보이지 않는다), 얼굴은 모양 가운데(삼각형은 조금 아래)에 있다
2. 블록을 맞춰 터뜨린다: 끌 때 squint(><), 터질 때 happy(^^) 표정이 몸통 위에 그대로 나온다
3. `?specials`: 무지개 원(컬러 블록)과 오른쪽 위 배지 4종(↔ ↕ 폭탄 별)이 보인다
4. 개발자 도구에서 390×844, 360×640으로 바꿔 본다. 칸이 작아도 색과 모양이 구분된다
5. 그림을 못 읽을 때: 개발자 도구 Network에서 `blocks/` 요청을 막고(Request blocking에 `*/blocks/*`) 새로 고침 → 예전 코드 도형 블록으로 게임이 그대로 돈다. 콘솔에는 `[boot] 파일 로드 실패, 없이 진행 block-art-N` 경고만 나온다
6. 스토리 미션 카드·패널의 색 블록 아이콘, 메뉴의 블록도 새 그림으로 바뀐다. 앱 아이콘(`?icon`)은 예전 도형 그대로

### W4-24 물결 웨이퍼 테두리, 제목 리본
1. `npm run dev` → `?seed=4&time=600`: 보드 바깥 테두리가 둥근 물결(가리비)이고, 칸 쪽 안쪽 가장자리는 곧다. 대각선 격자·색은 그대로. 칸·블록이 테두리에 가려지지 않는다
2. 맨 위 제목 `경쟁 60초`가 크림 구름 명판 가운데에 있고 분홍 리본·매듭이 달려 있다. 오른쪽 위 ❚❚ 버튼과 보드 위쪽에 닿지 않는다
3. `?stage=9`: 같은 리본 위에 `스테이지 9`. 시작 안내 카드가 리본에 가려지지 않는다
4. 기기 크기를 390×844, 390×900, 360×640으로 바꿔 본다. 리본 위치와 물결이 같다
5. 리본이 안 읽힐 때: 개발자 도구 Network에서 `decor/` 요청을 막고 새로고침 → 예전처럼 제목 글자만 나온다 (콘솔에 "파일 로드 실패, 없이 진행 title-ribbon" 경고만)
6. 아래 정보 패널 테두리는 예전 둥근 사각형 그대로다

### W4-25 컬러 블록 + 특수 블록 조합
1. `npm run dev` → `?seed=4&specials=combo`. 무지개 블록 세 개가 각각 ↔(2행), 폭탄(5행), 슈퍼(7행) 블록 왼쪽에 있다
2. 2행 무지개를 오른쪽 ↔ 블록과 바꾼다 → 같은 색(보라) 블록이 모두 하얗게 번쩍·부풀며 ↔ 또는 ↕ 표시가 붙는다(칸마다 번갈아). 반짝 소리 한 번
3. 약 0.4초 뒤 왼쪽 위부터 한 줄씩(행 우선) 0.11초 간격으로 차례로 터진다. 휘말린 다른 특수 블록도 이어서 터진다
4. 새로 고침 → 5행 무지개를 폭탄과 바꾸면 초록 블록이 모두 폭탄, 7행 무지개를 슈퍼와 바꾸면 빨강 블록이 모두 슈퍼가 되어 하나씩 터진다
5. 무지개를 일반 블록과 바꾸면 예전처럼 그 색만 한 번에 사라지고, 무지개끼리 바꾸면 보드 전체가 사라진다
6. 개발 서버 콘솔에 `[game] view ≠ board`나 빨간 오류가 없다

### W4-26 마지막 스테이지 별 표시
1. `npm run dev` → `?unlock=20`으로 지도를 열고 20번 노드를 눌러 클리어한다 (또는 개발자 도구 Application → Local Storage의 `ddooby-pang/save`에서 `story.bestStars`에 `"20": 3`을 넣고 새로고침)
2. 지도에서 20번 노드가 초록(완료)이고 아래에 별이 보인다. 숨쉬는 "지금 할 곳" 노드는 없다
3. 지도는 맨 위(20번 근처)에서 시작한다. 스테이지를 중간까지만 깬 저장(`?unlock=5`)은 5번이 숨쉬며 예전과 같다
4. 별 없이 20번만 열린 저장(`?unlock=20`)은 20번이 숨쉬는 "지금 할 곳"이다

### W4-27 스토리 30스테이지, 한 판 1.5배
1. `npm run dev` → 메뉴의 스토리 버튼 아래 글자가 `스테이지 N / 30`
2. `?unlock=30` → 스토리: 지도를 위로 끝까지 끌면 맨 위가 30번. 노드가 겹치지 않고 길이 이어진다
3. 예전 저장 이어가기: 개발자 도구 콘솔에서 `localStorage.setItem('ddooby-pang/save', JSON.stringify({version:1, story:{unlocked:20, bestStars:Object.fromEntries(Array.from({length:20},(_,i)=>[i+1,2])), bestScore:{}}, timeattack:{bestScore:0}, settings:{muted:false, music:true}}))` 후 주소 옵션 없이 새로고침 → 스토리 지도에서 21번이 열려 있다(지금 할 곳). 메뉴 글자는 `스테이지 21 / 30`
4. `?stage=21` → 미션 카드에 미션 두 개, 패널 이동 수가 예전보다 길다(1~20번도 27~38)
5. 난이도 재기: `SIM_GAMES=1000 npm run stages:sim` → v0.1 당시 PLAN 6.19 결과 표와 같은 값이었다 (V2-W4-01 이후는 PLAN2 6.6 결과 표)

### V2-W1-01 특수 블록 조합 core (V2-W1-04에서 원복, 지금은 확인할 것 없음)
1. `npm test` → `tests/core/combo.test.ts` 38개 포함 전체 통과
2. `npm run dev` → `http://localhost:5173/?specials=pairs`. 각 행의 왼쪽 특수 블록을 오른쪽으로 바꾼다. 조합 하나마다 새로고침
   - 1행: 크로스(줄 + 줄), 빅 크로스(줄 + 폭탄)
   - 3행: 메가 폭발(폭탄 + 폭탄), 슈퍼 콤보(슈퍼 + 특수)
   - 5행: 줄줄이 팡(무지개 + 줄), 폭탄 비(무지개 + 폭탄)
   - 7행: 슈퍼 콤보(무지개 + 슈퍼), 올 클리어(무지개 + 무지개)
3. 색이 다른 특수 블록 둘도 바뀌면서 터지고 이동이 1 줄어든다. 쌍이 가까워 이웃 쌍까지 연쇄로 터질 수 있다 (연출은 V2-W1-02)
4. 개발자 도구 콘솔에 `view ≠ board` 오류가 없다

### V2-W1-02 특수 블록 조합 연출 (V2-W1-04에서 원복, 지금은 확인할 것 없음)
1. `npm run dev` → `http://localhost:5173/?specials=pairs`. 조합마다 새로고침하고 각 행 왼쪽 블록을 오른쪽으로 끈다
2. 두 블록이 한 칸으로 모이고 → 천천히 커지고 → 큰 이름(크로스!, 메가 폭발! …)이 뜬 **뒤에야** 블록이 터진다. 터질 때 별·원·흔들림과 조합 소리(`combo`)가 난다
3. 폭탄 + 폭탄(3행 왼쪽)은 쾅 소리가 두 번
4. 무지개 조합(5·7행)은 오른쪽 블록을 왼쪽 무지개로도 끌어 본다. 모이는 곳과 폭발 원이 무지개 칸이고, 블록이 변신한 뒤에 터진다
5. 소리 크기와 느낌을 들어 본다 (합성음, `public/audio/combo.*`, `SOUND.effects.combo` 볼륨 0.55)

### V2-W2-07 테마 선택
1. `npm run dev` → 메뉴의 **테마** 버튼 → 카드 4개(그림책·사탕·우주·바다)가 뜬다
2. 하나를 고르면 메뉴 배경·블록이 바로 바뀐다. 새로고침해도 유지된다 (저장 `settings.theme`)
3. 스토리 지도·게임·결과 화면도 고른 테마다. 그림책은 v0.1처럼 게임 화면에서만 그림 배경
4. 카드를 누르고 바로 바깥을 눌러도 누른 카드 테마가 한 번만 적용되고 창이 닫힌다. 테마 버튼 뒤 바로 스토리를 눌러도 화면이 넘어가지 않는다
5. `?theme=candy`·`space`·`ocean`·`storybook`으로 저장 없이 그 판만 확인. 같은 `?seed=`로 테마만 바꿔도 점수가 같다

### V2-W2-01 장애물 층·layout 파서
1. `npm test` → 장애물 파서·시작 보드·셔플 테스트 포함 전체 통과
2. `npm run dev` → `http://localhost:5173/?obstacles`. 미션 카드에 "젤리 모두 없애기!"(임시 문구). 3·4번째 줄의 빈칸 3개가 얼음벽 자리 (그림은 V2-W2-05)
3. `&demo`를 붙여 여러 수를 둬도 얼음벽 칸은 빈 채로 남고, 블록이 그 위에서 멈춘다. 콘솔 오류 없음
4. 잠금 칸 블록을 밀면 움직이지 않고 "삑" 소리 (잠금이 풀리는 규칙은 V2-W2-02)

### V2-W2-02 잠금
1. `npm test` → `tests/core/lock.test.ts` 포함 전체 통과
2. `npm run dev` → `?obstacles&demo`. 콘솔에 `view ≠ board`가 없고, 콘솔에서 `__ddooby.state().board.layers.filter(l=>l?.lock).length`가 수를 둘수록 줄어든다 (잠금 그림은 V2-W2-05)
3. 잠긴 블록은 떨어지지 않고, 그 아래 칸은 잠긴 블록 바로 밑에서 새 블록이 채워진다 (지금은 위에서 떨어지는 연출, 바른 연출은 V2-W2-05)

### V2-W2-03 얼음벽
1. `npm test` → `tests/core/frost.test.ts` 포함 전체 통과
2. `npm run dev` → `?obstacles&demo`. 콘솔에서 `__ddooby.state().board.layers`의 `frost` 값이 수마다 1씩 줄고, 0이 되면 그 칸(`cells[i]`)에 블록이 채워진다. 남은 얼음 칸만 비어 있다 (얼음 그림은 V2-W2-05)
3. 규칙: 바로 옆(상하좌우) 블록이 **매치로** 터지거나 얼음 칸이 특수 범위에 들면 1겹. 한 번에 최대 1겹. 특수 효과로 지워진 블록의 옆, 잠금만 풀린 옆은 피해 없음

### V2-W2-04 젤리·장애물 미션
1. `npm test` → `tests/core/jelly.test.ts`, `tests/modes/obstacleGoals.test.ts` 포함 전체 통과
2. `npm run dev` → `?obstacles&demo&seed=397`. 패널의 "젤리 N / 20"이 오르고, 젤리를 다 지우면 클리어 결과 화면(저장 안 함)
3. seed 없이 `?obstacles&demo`로 열면 봇이 30수 안에 못 끝내 "아쉬워요"가 나온다 (실패 판정 확인)
4. 미션 문구: "젤리 모두 없애기!", "자물쇠 N개 풀기!", "얼음 N개 깨기!", "젤리 N칸 지우기!"

### V2-W2-05 장애물 그림·연출
1. `npm run dev` → `?obstacles`. 잠금(블록 위 자물쇠), 얼음(겹수만큼 금), 젤리(2겹 진하게·1겹 옅게), 미션 카드·패널의 젤리 아이콘이 보인다
2. `?obstacles&demo&seed=397`. 자물쇠가 튕겨 나가고, 얼음 조각이 튀며 깨지고, 젤리가 퐁 줄어든다. 자물쇠·얼음은 그것을 맞힌 매치·특수 블록이 터지는 순간에 반응한다. 15수 무렵 클리어
3. 잠금·얼음 바로 아래 칸은 위에서 떨어지지 않고 그 자리에서 작게 나타나 커진다
4. 잠긴 블록을 밀면 살짝 흔들리고 이동 수는 그대로. 빠르게 여러 번 밀어도 제자리로 돌아온다
5. `&theme=candy|space|ocean`으로 테마별 젤리 색 (사탕 민트, 바다 주황). 콘솔에 `view ≠ board`가 없다

### V2-W2-09 우주·바다 블록 모양
1. `npm run dev` → `?theme=space&seed=1`. 블록이 빨강 혜성·노랑 별·초록 UFO·파랑 고리 행성·보라 달로 보이고 얼굴이 몸통 안에 있다
2. `?theme=space&stage=8`(6색 판): 주황 태양까지 6종이 모양만으로도 구분된다
3. `?theme=ocean&stage=8`: 게·조개·불가사리·거북·물고기·해파리. `?theme=ocean&obstacles`에서 잠금·얼음·젤리가 겹쳐도 종류가 보인다
4. `?theme=space&specials`, `?theme=ocean&specials`: 줄·폭탄·무지개 배지가 읽힌다. 무지개 블록은 예전 그림 그대로
5. 메뉴에서 그림책·사탕을 고르면 예전과 같다

### V2-W3-01 Supabase 스키마·권한
1. 처음 한 번: 프로젝트 폴더에 `.env.local`을 만들고 `VITE_SUPABASE_URL`·`VITE_SUPABASE_PUBLISHABLE_KEY`를 넣는다 (`.env.example` 참고, secret 키는 넣지 않는다). 대시보드에서 Anonymous Sign-ins를 켠다
2. 별도 터미널에서 `supabase login` → `supabase link --project-ref <20자 ID>` (DB 비밀번호 입력). 이 PC의 main 폴더는 이미 연결되어 있다
3. `supabase migration list --remote`: 로컬과 원격에 `20261106150000`이 둘 다 보인다
4. `npm run supabase:check`: 33개 항목이 모두 PASS
5. 대시보드 Table Editor에서 4개 표(`profiles`·`runs`·`weekly_scores`·`stage_attempts`)에 RLS 켜짐 표시가 있다

### V2-W3-02 익명 로그인·닉네임
1. `npm run dev` → 메뉴가 바로 뜬다 (계정 만들기를 기다리지 않는다). Supabase 대시보드 Authentication → Users에 익명 사용자가 하나 생긴다 (`.env.local` 키가 없으면 온라인 기능이 꺼지고 아무것도 생기지 않는다)
2. `?time=5&ranking` → 경쟁 모드 → 결과 화면 뒤에 "랭킹에 쓸 이름을 정해 주세요" 창과 "한 번 정하면 바꿀 수 없어요" 안내가 뜬다 (닉네임이 아직 없는 브라우저일 때)
3. `시`("두 글자 이상 써 주세요"), `이안!`("한글·영문·숫자만 쓸 수 있어요"), `시발놈`("쓸 수 없는 말이 들어 있어요")을 넣으면 입력칸 아래에 이유가 나온다. 정상 이름을 넣으면 "이름#0427 으로 정했어요" 후 닫힌다. 다음 판부터는 창이 안 뜬다
4. 새 시크릿 창에서 [나중에] → "이름을 정하기 전까지 기록이 랭킹에 보이지 않아요". 다음 경쟁 결과 때 다시 묻는다
5. 개발자 도구 Network를 Offline으로 → 경쟁 한 판: 창이 안 뜨고 게임·결과 화면은 정상
6. `?ranking` 없이(배포본과 같음) 경쟁 결과: 창이 뜨지 않는다
7. 서버: `npm run supabase:check -- .env.local --nickname` → 44개 모두 PASS (금칙어·짧음 400, 같은 이름 다른 태그, 두 번째 설정 409, 토큰 없음 401, 허용 안 된 출처 차단)

### V2-W5-02 스토리 별 랭킹
1. `npm run dev` → 메뉴 [랭킹]: 위쪽 탭 [주간 점수] [스토리 별]. 메뉴에서 들어오면 주간 점수 탭, 스토리 지도의 [별 랭킹]으로 들어오면 스토리 별 탭이 먼저 열린다. [돌아가기](안드로이드 뒤로 가기 포함)는 들어온 화면으로 간다
2. 서버 없이 화면만: `?fakeranking=list`에서 [스토리 별] → 줄마다 `★ N`, 같은 별은 같은 순위, 아래에 "내 순위 57위 ★ 34". `nonick`은 [이름 정하기], `norecord`·`empty`는 "내 별 ★ N"(기기에 저장된 별 합계), `error`·`offline`·`slow`도 탭마다 확인
3. 실제 서버: 개발 서버는 별을 올리지 않는다. `?starsync`를 붙이고 스토리를 클리어하면 저장 직후 `sync_story_stars` 요청이 한 번 나가고, [별 랭킹]에 내 별 합계가 보인다. **`?unlock`과 같이 쓰지 않는다** (가짜 별이 실제 랭킹에 올라간다). 배포된 게임은 `?starsync` 없이 부팅·클리어·스토리 별 탭에서 올린다
4. 이름(닉네임)을 정해야 공개 목록에 보인다. 이름이 없으면 "★ N 이름을 정하면 랭킹에 보여요"
5. 와이파이를 끄고 스토리를 깨도 저장·결과 화면은 그대로다. 다시 연결한 뒤 앱을 다시 열거나, 한 판을 더 깨거나, 스토리 별 탭을 열면 그동안 얻은 별이 올라간다
6. 서버 권한 시험: `npm run supabase:check -- .env.local --stars` → 92개 모두 PASS. `--stars-ranking`은 `시험S…` 계정 4명이 공개 목록에 남으므로 운영 DB에서는 돌리지 않는다 (`supabase/README.md`)

### V2-W4-04 테마별 배경음악
1. `npm run dev` → 메뉴: 테마와 상관없이 메뉴 곡(Happy Clappy Loop). 스토리 지도로 가도 끊기지 않고 이어진다
2. 메뉴에서 테마를 고르고 스토리·경쟁에 각각 들어가면 아래 곡이 나온다. 개발자 도구 콘솔 `__music.state().current`로 이름 확인

| 테마 | 스토리 | 경쟁 60초 |
|---|---|---|
| 그림책 | `story-storybook` Cozy Puzzle In-Game 3 | `timeattack-storybook` Children's March Theme |
| 사탕 | `story-candy` Good Morning | `timeattack-candy` Fun Bass Loop |
| 우주 | `story-space` Iridescent Deep (차분한 루프) | `timeattack-space` Interstellar Fleet 1 (루프) |
| 바다 | `story-ocean` Aurora | `timeattack-ocean` Jungle Jumpin' Loop |

3. 곡이 끝나 처음으로 돌아가는 순간을 귀로 들어 본다 (특히 사탕 두 곡·그림책 스토리). 아이폰 Safari에서도 나오는지 본다 (`.m4a`)
4. 출처·라이선스: `public/audio/CREDITS.md` (배포본 `audio/CREDITS.md`). 바다 경쟁 곡만 CC-BY 4.0

### V2-W4-01c 스토리 11~30 별 기준 완화
1. `npm run dev` → `?stage=11`로 한 판을 클리어한다. 결과 화면 별이 예전(별 2개 11,300·3개 14,600점)보다 쉽게 찬다: 지금은 별 2개 10,000·3개 12,100점 (값은 `public/stages/story.json` 11번 `stars`)
2. `?stage=21`~`30`도 같은 방식. 클리어 자체(이동 수·미션·장애물)는 예전과 같다
3. 측정: `SIM_GAMES=1000 SIM_STAGES=11-30 npm run stages:sim` → "탐욕" 열의 클리어 판 50%·80% 지점이 별 2·3 값과 같다 (결과 표 `docs/PLAN.md` 6.6)

### V2-W4-01a Android 실기기 확인·내비게이션 바 겹침
1. 휴대폰: 설정 → 휴대전화 정보 → 소프트웨어 정보 → 빌드 번호 7번 → 개발자 옵션 → USB 디버깅 켜기 → Mac에 USB 연결 → "이 컴퓨터에서 항상 허용"
2. 연결 확인: `~/Library/Android/sdk/platform-tools/adb devices -l` (PATH에 `~/Library/Android/sdk/platform-tools`를 넣으면 `adb`만으로)
3. 빌드·설치 (`.env.local`이 있는 폴더에서 해야 온라인 기능이 켜진다): `npm run android:sync` → `cd android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleDebug` → `adb install -r app/build/outputs/apk/debug/app-debug.apk`
4. 주간 랭킹 화면: 맨 아래 [새로고침]·[돌아가기]가 내비게이션 바(|||·○·<) 위에 있다. 메뉴·지도·스테이지·일시정지 창도 바와 겹치지 않는다
5. 캡처: `adb exec-out screencap -p > 파일.png`. 화면 좌표 = 캡처 픽셀 좌표라 `adb shell input tap X Y`로 누를 수 있다
6. 앱 WebView 안 값 보기: Chrome 주소창 `chrome://inspect` → 기기의 `https://localhost` → inspect (디버그 APK만 된다)

### V2-W4-02 스토리 플레이 기록 (stage_attempts)
1. `npm run dev` → `?attemptlog&stage=1`로 한 판을 끝까지(클리어 또는 이동 다 쓰기) 한다. 개발 서버에서는 `?attemptlog`가 있어야 기록을 보낸다
2. Supabase 대시보드 Table Editor → `stage_attempts`에 방금 판 행이 생긴다 (`stage_id`·`result`·`moves_left`·`score`·`stars`·`attempt_no`, `user_id`·`created_at`은 서버가 채움)
3. 같은 스테이지를 한 번 더 끝까지 하면 `attempt_no`가 1 오른다. 중간에 지도로 나가면 오르지 않는다
4. 와이파이를 끄고 스토리를 끝까지 해도 결과 화면이 정상이다 (그 판 기록은 버린다)
5. `?demo`나 `?obstacles` 같은 시험 판은 보내지 않는다. 배포된 게임은 `?attemptlog` 없이 항상 보낸다

### V2-W4-01 스토리 1~30 재조정
1. `npm run dev` → 스토리 지도. 1~10번은 장애물 없이 예전보다 이동이 조금 적다
2. `?stage=11`: 미션 카드에 "자물쇠 N개 풀기"가 처음 나온다. `?stage=16`은 얼음, `?stage=21`은 젤리("젤리 모두 없애기")가 처음 나온다. `?stage=26`·`?stage=30`은 세 가지가 섞이고 얼음 3겹이 있다
3. 모든 판의 미션 카드·아래 패널에 미션이 2개 이하로 전부 보인다
4. 같은 점수를 내도 별 2·3개가 예전보다 어렵다 (이미 받은 별은 줄지 않는다)
5. 측정: `SIM_GAMES=1000 npm run stages:sim` (약 4분). 결과 표는 `docs/PLAN.md` 6.6. 1~10번은 "첫" 열, 11~30번은 "탐욕" 열이 기준

### V2-W3-04 주간 랭킹
1. `npm run dev` → 메뉴 "주간 랭킹": 제목 아래 이번 주 기간("11월 2일(월) ~ 11월 8일(일)"), 목록은 점수 순, 1~3위 숫자는 금·은·동. 같은 점수는 같은 순위(1, 2, 2, 4)
2. 기록이 없으면 하단 "이번 주 기록이 없어요". 경쟁 한 판 뒤 이름을 [나중에]로 미루면 하단 "N점 이름을 정하면 랭킹에 보여요" + [이름 정하기] (목록에는 안 보인다)
3. [이름 정하기] → 결과 화면과 같은 입력 창 → 저장하면 목록에 내 줄이 연한 노랑으로 보이고 하단에 "내 순위 N위"
4. 51위 이후면 50위 다음에 `⋯`, 그 뒤 내 위아래 5명. 가짜 응답으로 보기: DEV `?fakeranking=list`(60명·내가 57위), `empty`, `error`·`offline`(첫 요청 실패 → [다시 시도]하면 목록), `slow`, `nonick`, `norecord`
5. Network Offline → 랭킹 "인터넷에 연결되면 랭킹을 볼 수 있어요"(요청 없음) → Online 후 [다시 시도] → 목록. 오프라인에서도 스토리·경쟁은 끝까지 되고 로컬 최고 점수가 바뀐다
6. 경쟁 결과의 "랭킹 보기"로도 들어간다. [돌아가기]·Android 뒤로 가기는 메뉴로
7. 서버: `npm run supabase:check -- .env.local --ranking` → 44개 모두 PASS (닉네임 없는 점수 목록 제외, 비로그인은 TOP만, 서버 주 = 기기 주, 먼 과거 주는 빈 목록)

### V2-W3-03 경쟁 점수 서버 검증
1. 메뉴 → 경쟁: "준비 중…"이 잠깐 보인 뒤 시작한다 (서버가 seed를 준다). 60초를 끝까지 하면 결과 화면이 "랭킹에 올리는 중…" → "이번 주 최고 N점"
2. 닉네임이 없는 브라우저면 그 뒤에 이름 입력 창이 뜬다 (제출이 성공했을 때만). 정하면 다음 판부터 안 뜬다
3. 다시하기로 더 낮은 점수를 내면 "이번 주 최고"는 그대로
4. 개발자 도구 Network Offline → 경쟁: 기다림 없이 시작, 결과에 등록 줄 없음, 로컬 최고 점수는 갱신. 스토리도 끝까지 된다
5. `?seed=1`·`?time=5`·`?specials` 판은 랭킹 대상이 아니라 등록 줄이 없다. 가짜 서버 응답은 DEV `?fakerun=ok|rejected|outdated|failed|null|slow`
6. 서버: `npm run supabase:check -- .env.local --scores` → 48개 모두 PASS (약 70초. 조작 점수·재사용 run·너무 빠른 제출·버전 불일치 거부, 낮은 점수는 최고 점수 유지, 클라이언트 직접 쓰기 차단)
7. 서버 함수는 개발 주소로 `http://localhost:5173`만 허용한다. 다른 포트로 띄우면 시작이 실패해 "이번 판은 랭킹에 안 올라가요"가 뜬다

### V2-W2-08 랭킹 서버 PoC (core 공유·시간 판정)
1. `deno --version`으로 Deno가 있는지 확인 (없으면 `brew install deno`)
2. `npm run poc:deno`. 마지막에 "1000/1000 일치", 늦은 move 100판 거부, 브라우저 기록 6/6 일치·판정 통과가 나온다
3. `npx vitest run tests/replay`(V2-W3-03에서 `tests/poc`를 옮김): 리플레이와 서버 판정 테스트(시각 0~60초, 간격 200ms, 58초·30분, 재제출, 잘못된 형식)
4. 결정 내용은 `docs/PLAN.md` 5.8절, 실측·비교표는 `scripts/server-poc/RESULT.md`

### V3-01 나만의 목소리: 녹음 경로
1. `npm run dev` → PC Chrome에서 `http://localhost:5173/?voice`. 창이 열리기만 해서는 마이크 권한을 묻지 않는다
2. [녹음] → 마이크 허용 → 말하기. 3초에 저절로 끝나고 "녹음 완료 N초"가 나온다. 끝나면 브라우저 탭의 녹음 표시가 사라진다
3. [미리 듣기] → [2연쇄에 적용] → [닫기] → 경쟁이나 스토리에서 2연쇄를 만들면 내 목소리가 나온다. 화면 글자는 아직 "이안팡!"이다 (V3-04에서 "2-Combo!"로)
4. 다시 [녹음] 뒤 [취소]: 먼저 적용한 목소리가 그대로 남는다. [기본으로 되돌리기]나 새로고침을 하면 기본 음성으로 돌아온다 (이 창은 저장하지 않는다)
5. 주소창의 사이트 설정에서 마이크를 차단하고 [녹음]: 안내 문구가 나오고 게임은 그대로 된다
6. 휴대폰에서 `http://` 주소로 열면 마이크를 쓸 수 없다 (HTTPS 필요). 배포된 게임에는 이 창이 없다

### V3-02 나만의 목소리: 녹음과 음질 보정
1. `npm run dev` → PC Chrome에서 `http://localhost:5173/?voice`. 새로 연 페이지에서 바로 [녹음]을 누르고 "녹음 중"이 보이면 말한다. [미리 듣기]에서 첫소리와 끝소리가 잘리지 않아야 한다
2. 완료 문구 "녹음 완료 N초 → 보정 N초"에서 앞뒤 빈 시간이 줄었는지 본다. 보정 전 길이는 3초보다 조금 길 수 있다 (끝소리를 0.1초 더 받는다)
3. 작게 말한 것과 크게 말한 것을 번갈아 들어 크기가 비슷한지, 적용한 뒤 게임에서 기본 음성과도 비슷한지 비교한다
4. 말하지 않고 3초를 기다린다: "소리가 들리지 않았어요" 안내가 나오고 먼저 녹음한 소리는 남는다. 주변 소음이 크면 녹음으로 처리될 수 있다
5. 녹음 중 다른 탭으로 갔다 온다: 녹음이 취소되고 다시 녹음할 수 있다

### V3-03 나만의 목소리: 기기 저장과 복원
저장 화면은 V3-05에서 만든다. 지금은 개발자 도구 콘솔의 `__voices`로 확인한다 (개발 모드에만 있다).
1. `npm run dev` → `http://localhost:5173` → 콘솔에서 시험음을 저장한다. `true`가 나온다
   ```js
   const s = Float32Array.from({ length: 16000 }, (_, i) => 0.4 * Math.sin(i * 0.17));
   await __voices.save('voice1', { sampleRate: 16000, samples: s });
   ```
2. `http://localhost:5173/?seed=88&demo`를 열고 화면을 한 번 누른다: 2연쇄에서 삐 소리, 3~5연쇄는 기본 음성
3. `await __voices.setEnabled(false)` → 새로고침해도 기본 음성. `true`로 바꾸면 삐 소리가 돌아온다
4. `await __voices.removeAll()` → 새로고침해도 기본 음성. 확인이 끝나면 이것으로 시험음을 지운다

### V3-04 나만의 목소리: 연쇄 효과음·문구
DEV 키 1~6은 그 연쇄 단계의 소리와 문구를 바로 낸다 (블록은 그대로). 저장은 콘솔의 `__voices`로 한다 (개발 모드에만 있다).
1. `npm run dev` → `http://localhost:5173/?seed=4931&time=600&hint=999999` → 키 1~6: 기본 음성과 이안팡!·이서팡!·보라팡!!·사랑해!!!, 키 6도 "사랑해" 목소리와 "사랑해!!!"
2. 콘솔에서 시험음을 2연쇄 자리에 저장한다 (voice1에 녹음이 있으면 덮어쓴다)
   ```js
   const a = Float32Array.from({ length: 28800 }, (_, i) => 0.25 * Math.sin(2 * Math.PI * 440 * i / 48000));
   await __voices.save('voice1', { sampleRate: 48000, samples: a });
   ```
3. 키 2 → 삐 소리 + "2-Combo!", 키 3 → 기본 음성 + "이서팡!", 키 6 → 목소리 없이 "6-Combo!"
4. 키 2, 3을 빠르게 이어 누른다: 앞 소리가 짧게 줄고 새 소리가 바로 시작한다. 키 2 → 3 뒤 바로 ❚❚를 눌러도 앞 소리가 남지 않는다
5. 스피커 버튼으로 효과음을 끄고 키 2: 소리 없이 "2-Combo!" (문구는 켰을 때와 같다)
6. `?seed=4931&demo` → 첫 수에서 9연쇄. "2-Combo!" 뒤 3~5연쇄는 기존 문구, 6연쇄부터 "6-Combo!"~"9-Combo!"가 소리 없이 나온다
7. `await __voices.removeAll()` → 다시 기본 음성과 기존 문구, 6연쇄 이상은 "사랑해!!!". 확인이 끝나면 이것으로 시험음을 지운다

### V3-05 나만의 목소리: 설정 화면
V3-01·02 절의 `?voice` 시험 창은 이 화면으로 바뀌었다. 녹음 확인은 이 절대로 한다.
1. `npm run dev` → `http://localhost:5173` → 메뉴 [나만의 목소리] (개발 모드는 `?voice`로 바로). 들어가기만 해서는 마이크 권한 창이 뜨지 않는다
2. 2연쇄 [녹음] → 권한 허용 → "이안팡!"처럼 말한다. 진행 막대와 "1.2 / 3.0초"가 오르고 3초에 저절로 멈춘다 ([중지]로 먼저 멈춰도 된다)
3. [미리 듣기]로 다듬은 소리를 듣고 [저장] → 카드가 "내 목소리", 메뉴 버튼 아래 "1개 사용 중"
4. [← 뒤로] → 경쟁 60초에서 2연쇄를 만들면 내 목소리 + "2-Combo!". 스토리도 같다. 3~5연쇄는 기본 음성·기존 문구
5. [다시 녹음] 뒤 [취소], 녹음 중 [← 뒤로]·다른 탭으로 전환: 브라우저 탭의 녹음 표시가 사라지고 먼저 저장한 소리가 남는다
6. [사용 켜짐]을 눌러 꺼짐 → 게임에서 기본 음성·"이안팡!". 다시 켜면 내 목소리
7. [삭제](카드 왼쪽 끝 작은 버튼)는 그 단계만, [전체 삭제]는 확인 창에서 [지우기]를 눌러야만 지워진다. 새로고침해도 돌아오지 않는다
8. [취소]나 [저장]을 빠르게 두 번 눌러도 저장한 목소리가 지워지지 않는다. 화면이 바뀐 직후 0.5초는 버튼이 눌리지 않는다 (일부러 막은 것)
9. [녹음]을 누른 채 손가락을 버튼 밖으로 빼서 떼면 녹음이 시작되지 않는다. 확인 창에서 [그만두기]를 누른 채 [지우기]로 옮겨 떼도 지워지지 않는다
10. 주소창 사이트 설정에서 마이크를 차단하고 [녹음]: "마이크 권한이 꺼져 있어요" 안내. 스피커로 효과음을 꺼도 [미리 듣기]·[들어 보기]는 들린다
11. 휴대폰에서 `http://` 주소로 열면 녹음할 수 없다 (HTTPS 필요). Android 앱은 처음 [녹음]을 누를 때 마이크 권한을 묻는다 (V3-06에서 확인)

### V3-06 실기기 통합·회귀 검증
절차와 항목 번호는 [V3-06 계획](superpowers/plans/2026-12-23-v3-06-device-check.md) "환경별 확인" 표. 앱 코드는 `c1f1f30`.

- 같은 커밋 검사 (2026-12-24, 이 Mac, `cd3cd05`): lint·typecheck 통과, test 92개 파일 1374개 통과, build 통과
- **갤럭시 Chrome** (2026-12-24): Galaxy A16 5G SM-A166L / Android 17 (API 37, One UI 9) / Chrome 159.0.8154.112 / GitHub Pages(`c1f1f30` 배포)
  - 1~17·19 통과 (사용자 조작). 16 0.5초 막힘 "괜찮다"
  - 17 녹음 미전송: USB로 휴대폰 Chrome DevTools에 붙어 게임 탭의 요청만 기록(본문 제외). 데이터를 보낸 요청은 익명 로그인 39B, `stage_attempts` 87B, `sync_story_stars` 21B, `start-run`·`submit-score`·`set-nickname`뿐이고 오디오 형식·큰 본문 0건
  - 11 오프라인: 게임을 연 채 비행기 모드로 경쟁 한 판, 그동안 요청 0건(오프라인이면 서버 요청을 보내지 않는다 `src/online/index.ts`)으로 실제 오프라인 확인. 웹은 서비스 워커가 없어 인터넷 없이 새로 열면 게임이 뜨지 않는다 (원래 그렇다. 재실행 후 오프라인은 APK에서 본다)
  - 18 미확인: 이 Chrome에는 이전 데이터가 없었다(처음 열 때 새 익명 계정). 경쟁 점수 제출·닉네임 설정은 정상. 기존 저장값은 APK(2026-11-16 설치본 위에 업데이트)와 iPhone에서 본다
- **Android APK** (2026-12-24~25): 같은 갤럭시 / WebView 159.0.8154.107 / 이 Mac에서 `cd3cd05`로 빌드한 디버그 APK(Android Studio 내장 JDK 21.0.10). APK에 `RECORD_AUDIO`·`MODIFY_AUDIO_SETTINGS`·`uses-feature microphone required=false`, 백업 규칙(IndexedDB 제외) 들어 있음(`aapt2 dump`)
  - 18 통과: 2026-11-16 설치본 위에 `adb install -r` → 스토리 25/30 ★64, 경쟁 최고 11,475, 테마 바다 그대로, 기존 로그인으로 세션 갱신·별 동기화·주간 랭킹 조회
  - 1·A1·A2·A3 통과 (adb로 조작): 화면에 들어가도 권한 창 없음 / [녹음] → Android 권한 창, 거부 → 안내, 두 번 거부 뒤(`USER_FIXED`) 창 없이 안내 / 허용 뒤 녹음 → take → 저장 → "내 목소리", 녹음 끝나면 마이크 꺼짐, 저장 중 요청 0건 / 휴대폰 뒤로 가기: 목소리 화면 → 메뉴, 전체 삭제 확인 창 → 창만 닫힘. 5(무음 안내)도 실기기에서 나옴
  - A4 백업 복원 통과: 22:44에 2연쇄 녹음을 저장해 둔 상태에서 22:45 LocalTransport `bmgr backupnow` → 지우고 다시 설치 → 진행·로그인 돌아옴, 녹음 0개. 백업 목록에 `IndexedDB` 0건, `Local Storage`·`Cookies`·`shared_prefs` 포함. 휴대폰은 앱을 멈춘 상태(force-stop)면 "Backup is not allowed"가 나온다 (한 번 켠 뒤 다시)
  - A5 기기 이전 (1차): 사용자가 직접 녹음해 저장한 `voice1`이 있는 상태에서 D2D 백업 성공, 백업 목록에 `IndexedDB` 없음, `Local Storage`·`Cookies` 있음(`shared_prefs`는 로그를 걸러 보지 못함). 복원은 이 기기에서 "Can't restore from D2d Transport"(-1000)로 실행되지 않아 새 계정으로 시작됨 → 시험 전에 만든 앱 데이터 복사본(`run-as` tar)으로 되돌림. 녹음이 이전 데이터에 들어가지 않는 것은 백업 내용으로 판단
  - 4 음질 "괜찮음", 6(녹음 중 홈 버튼 → 마이크 표시 사라짐·녹음 취소)·7(경쟁 2연쇄 내 목소리 + "2-Combo!") 통과 (사용자 조작)
  - 11 통과: 앱 강제 종료 → 비행기 모드(Wi-Fi 꺼짐, 외부 ping 실패) → 앱 새로 시작(프로세스 시작 시각으로 확인) → 메뉴·진행 정상, "1개 사용 중"(저장한 목소리를 인터넷 없이 읽음). 사용자가 처음 본 11은 최근 앱에서 닫아도 프로세스가 남아 있어 새로 시작이 아니었다 (삼성)
  - 17: 23:04까지 게임 화면 요청 기록(녹음 저장 2회 포함)에 오디오·큰 본문 0건. 그 뒤로는 기록이 붙지 않아 7의 요청은 보지 못함
  - 시험 뒤 휴대폰 백업 설정 원래대로 (Backup Manager 꺼짐, GMS 전송, D2D 시험 모드 0)
- **iPhone Safari** (2026-12-25): iPhone 14 Pro / iOS 27.2.1 / Safari 탭(평소 플레이하던 곳) / GitHub Pages(`c1f1f30` 배포)
  - 1~16·18·19 통과 (사용자 조작·보고), 17 미확인 (원격 검사기를 연결하지 않음. 2026-12-25 사용자 확인). 18 기존 진행·닉네임 그대로. 11은 게임을 연 채 비행기 모드로 한 판(웹은 인터넷 없이 새로 열 수 없다)
  - 문구: 1개만 저장해도 전체 삭제 확인 창이 "저장한 목소리 네 개를 모두 지울까요?" (나중에 정리)
  - 확인 중 주의: 확인용으로 `indexedDB.open('ddooby-pang-voice')`를 버전 없이 부르면 빈 DB(버전 1, 저장 칸 없음)가 생겨 앱이 저장 칸을 만들지 못한다. 열기 전에 `indexedDB.databases()`로 있는지 보고, 열 때는 버전 1로 열어 `onupgradeneeded`면 중단한다

## 5. 문제 해결

| 증상 | 해결 |
|---|---|
| `Port 5173 is in use` | 다른 터미널에서 서버가 이미 떠 있다. 그 터미널에서 `Ctrl+C`, 또는 Vite가 제안하는 다른 포트를 쓴다 |
| `vite: command not found` 등 | `npm install`을 안 했거나 실패했다. 다시 실행 |
| 휴대폰에서 `Network` 주소가 안 열림 | 같은 Wi-Fi인지 확인. macOS 방화벽이 Node 연결을 막고 있는지 확인 |
| 화면이 갱신 안 됨 | 브라우저 강력 새로고침 `Cmd+Shift+R` |
| `npm install`이 `SELF_SIGNED_CERT_IN_CHAIN` | 회사·보안 프로그램이 HTTPS를 검사하는 네트워크. Node가 OS 인증서 저장소를 쓰게 한다: Windows PowerShell `[Environment]::SetEnvironmentVariable('NODE_OPTIONS','--use-system-ca','User')` 후 VSCode 재시작 (`strict-ssl false`로 검사를 끄지 않는다) |
| `git push`가 403 (`Permission ... denied`) | 등록된 토큰에 쓰기 권한이 없다. `gh auth status`에서 확인. Classic 토큰은 `repo` scope, Fine-grained 토큰은 이 저장소 + Contents: Read and write로 다시 만들고 `gh auth login` → `gh auth setup-git` |
| 아이폰(Safari·홈 화면 앱)에서만 소리가 안 난다 | ① 옆면 무음 스위치를 끈다 ② 화면을 한 번 탭했는지 (첫 터치 전엔 소리가 막힘) ③ 그래도 안 나면 그 소리의 `.m4a`가 `public/audio/`에 있는지 확인. iOS Safari는 `.ogg`(Ogg Vorbis)를 못 읽을 수 있어 m4a로 대신 재생한다 (PLAN 7.4, 10절). 없으면 `afconvert -f m4af -d aac 이름.ogg 이름.m4a` |
| `git push`가 `refusing to allow an OAuth App to create or update workflow` | `.github/workflows/` 파일을 올리려면 토큰에 `workflow` 권한이 필요하다. `gh auth refresh -h github.com -s workflow` → 브라우저에서 코드 입력 → 다시 push |
| Windows에서 받은 뒤 파일이 전부 "수정됨" 또는 prettier 경고가 많다 | `core.autocrlf=true`로 CRLF가 풀린 것. 저장소는 `.gitattributes`로 LF 고정이라 내용 변경은 없다. 할 일이 없을 때 `git rm --cached -r -q . && git reset --hard -q`로 다시 받으면 LF로 풀린다 (커밋 안 한 변경이 없을 때만) |

## 6. Study for App

> 태스크마다 같이 공부하면 좋은 개념. **이 프로젝트의 어느 파일에서 쓰이는지**를 같이 적었으니 코드를 열어놓고 읽으면 좋다.

### W1-01 프로젝트 세팅
- **Vite**: 개발 서버 + 번들러. 저장하면 바로 반영되는 HMR, `npm run build`가 만드는 `dist/`의 정체 → `vite.config.ts`
- **TypeScript strict 옵션**: `strict`, `noUncheckedIndexedAccess`(배열 `a[i]`가 `undefined`일 수 있다고 봄)가 왜 버그를 줄이는지 → `tsconfig.json`
- **Phaser 게임 설정과 Scene**: `new Phaser.Game(config)`, Scene의 `preload / create / update` 생명주기, `Scale.FIT`으로 여러 화면 크기 대응 → `src/main.ts`
- 참고: [Vite 가이드](https://vite.dev/guide/), [TS tsconfig 레퍼런스](https://www.typescriptlang.org/tsconfig/), [Phaser 3 Scenes](https://docs.phaser.io/phaser/concepts/scenes)

### W1-02 Vitest
- **단위 테스트의 구조**: `describe`(묶음) / `it`(한 가지 동작) / `expect(...).toBe(...)`(기대값) → `tests/sample.test.ts`
- **왜 게임 로직부터 테스트하나**: 매치·낙하·연쇄는 눈으로 확인하기 어렵고, 고치다가 다른 곳이 깨지기 쉽다. 테스트가 안전망이 된다
- **watch 모드**: `npm run test:watch`를 띄워두고 코드를 고치면 바로 결과가 보인다 (TDD의 빨강 → 초록 흐름)
- 참고: [Vitest 시작하기](https://vitest.dev/guide/)

### W1-03 ESLint + Prettier
- **린터와 포매터의 차이**: ESLint는 "잘못될 수 있는 코드"를 잡고, Prettier는 "모양"만 맞춘다. 둘이 충돌하지 않게 `eslint-config-prettier`로 겹치는 규칙을 끈다 → `eslint.config.js`
- **Flat config**: ESLint 9부터의 설정 방식. 배열 순서대로 덮어쓰고, `files`로 특정 폴더에만 규칙을 건다
- **린트로 아키텍처 지키기**: `no-restricted-imports`로 `src/core`가 Phaser·view를 못 가져오게 막았다. "규칙을 문서에만 쓰지 말고 도구로 강제한다"는 생각이 핵심
- 참고: [ESLint 설정](https://eslint.org/docs/latest/use/configure/configuration-files), [typescript-eslint](https://typescript-eslint.io/getting-started/), [Prettier 왜 쓰나](https://prettier.io/docs/why-prettier)

### W1-04 폴더 구조 + config
- **계층형 구조와 의존 방향**: `scenes → view/modes → core`. 아래 계층은 위 계층을 모른다. 그래서 core만 떼어 테스트하거나, 나중에 Phaser 대신 다른 렌더러를 붙일 수 있다 → `README.md`의 아키텍처 그림
- **설정값 분리 (매직 넘버 제거)**: 점수 `120`이 코드 곳곳에 박혀 있으면 조정할 때 다 찾아야 한다. `SCORE.match4`처럼 이름을 붙여 한 곳에 모은다 → `src/config.ts`
- **`as const`**: 객체를 읽기 전용 + 리터럴 타입으로 만든다. `GAME.width`가 `number`가 아니라 `720` 타입이 되고, 실수로 값을 바꾸는 코드를 컴파일러가 막는다
- **ES 모듈 `import / export`**: 파일 하나가 모듈 하나. `export class BootScene` → `import { BootScene } from './scenes/BootScene'` → `src/main.ts`
- 참고: [TS const assertions](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-4.html#const-assertions), [MDN 모듈](https://developer.mozilla.org/ko/docs/Web/JavaScript/Guide/Modules)

### W1-05 core 타입
- **유니온 타입과 판별 유니온(discriminated union)**: `GameEvent`는 `type` 필드 값으로 종류를 구분한다. `if (e.type === 'fall')` 안에서는 TS가 `e.moves`가 있다는 걸 안다. 이벤트 기반 설계의 핵심 도구 → `src/core/types.ts`
- **`readonly`와 불변 데이터**: 보드를 직접 고치지 않고 매번 새 보드를 만든다. `readonly`를 붙이면 실수로 고치는 코드를 컴파일러가 막는다. 버그 추적과 되돌리기(undo)가 쉬워진다
- **2차원 보드를 1차원 배열로**: `cells[r * cols + c]`. 복사·비교가 단순해진다
- **`interface` vs `type`**: 객체 모양은 `interface`, 유니온·조합은 `type`으로 쓰는 게 일반적
- **타입 테스트**: `expectTypeOf`로 "타입이 내가 의도한 모양인지"를 테스트한다 → `tests/core/types.test.ts`
- 참고: [TS 핸드북: Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions), [Vitest 타입 테스트](https://vitest.dev/guide/testing-types)

### W1-06 RNG
- **의사난수(PRNG)와 seed**: 컴퓨터의 "랜덤"은 공식으로 만든 수열이다. 시작값(seed)이 같으면 수열도 같다. 덕분에 "seed 1001에서 버그"처럼 버그를 재현할 수 있다 → `src/core/rng.ts`
- **왜 `Math.random`을 금지했나**: seed를 지정할 수 없어서 테스트가 매번 다른 보드로 돌고, 실패를 재현할 수 없다
- **순수 함수로 만든 RNG**: 내부에 상태를 숨기지 않고 `next(state) → [값, 새 상태]`로 상태를 밖으로 꺼냈다. 상태가 `GameState`에 들어가니 게임 전체가 결정적이 된다
- **비트 연산**: `| 0`(32비트 정수로 자르기), `>>>`(부호 없는 오른쪽 시프트), `Math.imul`(32비트 곱셈). mulberry32가 짧은 코드로 빠른 이유
- **`[0,1)` → 정수**: `Math.floor(v * n)`으로 0~n-1. 블록 색을 고를 때 쓴다
- **기준 구현(oracle)으로 테스트**: 결과값을 손으로 적는 대신, 검증된 원본 구현과 비교한다 → `tests/core/rng.test.ts`
- 참고: [MDN 비트 연산자](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Operators#비트_시프트_연산자), [PRNG (위키백과)](https://ko.wikipedia.org/wiki/유사난수_생성기)

### W1-07 보드 테스트 헬퍼
- **테스트를 읽기 쉽게 만드는 DSL**: `{ id: 1, color: 0 }` 64개를 손으로 쓰는 대신 `R G B` 문자열로 보드를 그린다. 테스트가 "그림"이 되어 무엇을 검사하는지 한눈에 보인다 → `tests/helpers/board.ts`
- **왕복(round-trip) 테스트**: `printBoard(parseBoard(text)) === text`. 변환 함수 쌍을 검증하는 간단하고 강력한 방법
- **실패 메시지도 기능이다**: 잘못된 표기에 "1행의 칸 수가 다르다"처럼 위치를 알려주면 테스트를 고치는 시간이 줄어든다
- **문자열 처리**: `trim`, `split(/\s+/)`(공백 여러 개로 자르기), `padEnd`(폭 맞추기), `flat`(2차원 → 1차원)
- 참고: [MDN String](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/String), [MDN 정규식](https://developer.mozilla.org/ko/docs/Web/JavaScript/Guide/Regular_expressions)

### W1-08 보드 생성
- **불변 업데이트 패턴**: `cells.slice()`로 복사 → 한 칸만 바꿈 → `{ ...board, cells }`로 새 객체. 원본은 그대로라 "바뀌기 전 보드"를 언제든 다시 볼 수 있다 → `setBlock`, `swapBlocks`
- **제약을 지키며 채우는 생성 (greedy)**: 칸을 순서대로 채우면서 "왼쪽 2칸 또는 위 2칸과 같은 색"만 피하면 매치가 절대 생기지 않는다. 다시 뽑는 방식보다 빠르고 항상 끝난다 → `createBoard`
- **맨해튼 거리**: `|Δr| + |Δc| === 1`이면 상하좌우로 붙어 있다 → `isAdjacent`
- **파라미터화 테스트**: `it.each([3,4,5,6])`로 같은 테스트를 여러 입력에 돌린다. 실패 메시지에 seed와 보드 그림을 넣어서 바로 재현할 수 있게 했다
- **뮤테이션 테스트(개념)**: 코드를 일부러 망가뜨렸을 때 테스트가 실패하는지 본다. 통과만 하는 테스트는 아무것도 지켜주지 않을 수 있다
- 참고: [MDN 전개 구문](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Operators/Spread_syntax), [Vitest test.each](https://vitest.dev/api/#test-each)

### W1-09 매치 판정
- **run 스캔**: 한 줄을 왼쪽부터 보며 "같은 색이 몇 개 이어지나"를 센다. 색이 바뀌는 순간 길이가 3 이상이면 run으로 기록 → `collectRuns`
- **Union-Find (Disjoint Set)**: "같은 집합인가?"를 빠르게 답하는 자료구조. run의 칸들을 한 집합으로 묶으면, 가로 run과 세로 run이 칸을 공유할 때 자동으로 하나로 합쳐진다. L / T / + 모양이 이렇게 하나의 그룹이 된다 → `createUnionFind`
  - 경로 압축: `find`할 때 부모를 할아버지로 당겨서 트리를 납작하게 만든다
- **`Map` / `Set`**: 루트별 run 모으기(`Map<number, Run[]>`), 중복 없는 칸 모으기(`Set<number>`)
- **결정적 출력**: `Map` 순서에 기대지 않고 그룹을 왼쪽 위 칸 기준으로 정렬한다. 테스트와 리플레이가 항상 같은 결과를 내게 하려면 "순서"도 정해야 한다
- **테스트도 틀릴 수 있다**: 이번에 6+ 테스트 보드의 채움 칸에 `Y Y Y`를 넣어서 테스트가 먼저 틀렸다. 실패하면 코드와 테스트 중 어느 쪽이 틀렸는지 먼저 판단한다
- 참고: [Union-Find (위키백과)](https://ko.wikipedia.org/wiki/서로소_집합_자료_구조), [MDN Map](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/Map)

### W1-10 낙하 / 리필
- **투 포인터로 압축하기**: 열을 아래에서 위로 읽는 포인터(`r`)와 "다음에 내려앉을 자리" 포인터(`write`)를 따로 둔다. 블록을 만날 때마다 `write`로 옮기고 한 칸 올린다. 배열에서 빈칸을 한 번에 제거하는 고전 기법 → `applyGravity`
- **상태 변화 = 이벤트**: core는 "R이 (0,0)에서 (3,0)으로 이동"을 이벤트로 남긴다. view는 이걸 보고 트윈만 만든다. 화면은 상태를 계산하지 않는다
- **`Extract<유니온, 조건>`**: `GameEvent` 중 `type: 'fall'`인 것만 뽑는 유틸리티 타입 → `FallEvent`
- **리필이 매치를 피하지 않는 이유**: 새로 떨어진 블록이 우연히 맞으면 연쇄가 일어난다. 그게 매치-3의 재미
- 이번에도 테스트 기대값을 잘못 써서 한 번 고쳤다. **기대값은 손으로 계산해서 적는다** (코드를 돌려 나온 값을 그대로 붙이면 버그도 같이 굳는다)
- 참고: [TS 유틸리티 타입](https://www.typescriptlang.org/docs/handbook/utility-types.html#extracttype-union)

### W1-11 가능한 수 / 셔플
- **전수 탐색(brute force)도 충분할 때가 있다**: 8x8이면 인접한 쌍이 112개뿐이다. 영리한 알고리즘보다 "다 해보기"가 단순하고 버그가 적다. 대신 스왑한 두 칸을 지나는 줄만 검사해서 빠르게 했다 → `hasMatchThrough`
- **Fisher-Yates 셔플**: 뒤에서부터 `i`번째와 `0..i` 중 랜덤 하나를 바꾼다. 모든 순서가 같은 확률로 나오는 표준 셔플. `sort(() => Math.random() - 0.5)`는 편향이 있어서 쓰면 안 된다 → `shuffle`
- **재시도 + 상한 + 대비책**: "조건을 만족할 때까지 다시"는 무한 루프가 될 수 있다. 상한(100회)을 두고, 넘으면 확실히 끝나는 대비책(새로 생성)을 둔다
- **기준 구현과 비교하는 테스트**: 빠른 `hasAnyMove`를 느리지만 확실한 전수 탐색과 랜덤 보드 300개로 비교했다
- **"불가능한 입력" 만들기**: 수 없는 보드는 `(c + 2r) % 4` 같은 규칙적인 패턴으로 만들었다. 이번에도 "3색 3개씩이면 못 푼다"는 내 가정이 틀려서 테스트가 먼저 실패했다
- 참고: [Fisher-Yates (위키백과)](https://ko.wikipedia.org/wiki/피셔-예이츠_셔플)

### W1-12 처리 루프 (resolveSwap)
- **게임 루프를 함수 하나로**: 입력(상태 + 스왑) → 출력(새 상태 + 단계별 이벤트). 화면과 시간에 상관없이 "결과"를 한 번에 계산하고, 화면은 그걸 천천히 재생한다. Redux의 reducer와 같은 생각이다 → `src/core/engine.ts`
- **오케스트레이션**: engine은 직접 계산을 거의 안 한다. matcher, gravity, moves를 순서대로 부르고 이벤트를 모은다. 각 모듈을 따로 테스트했기 때문에 engine 테스트는 "흐름"에만 집중할 수 있다
- **불변 조건(invariant)과 assert**: "resolve가 끝나면 빈칸 0, 매치 0, 수 ≥ 1"을 매번 검사하고 어기면 바로 에러. 버그가 화면에서 이상하게 보이기 전에 원인 근처에서 멈추게 한다 → `assertInvariants`
- **무한 루프 방지 상한**: 연쇄가 50번을 넘으면 에러. 테스트에서는 색을 1개로 만들어 일부러 무한 연쇄를 일으켜 상한이 동작하는지 확인했다
- **상태를 "덮어쓰지 않는" 루프**: `board = ...`로 지역 변수만 갈아끼우고, 들어온 `state`는 그대로 둔다. 그래서 매치 없는 스왑은 원래 `state` 객체를 그대로 돌려줄 수 있다
- 참고: [Redux: reducer 개념](https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers), [Invariant (위키백과)](https://en.wikipedia.org/wiki/Invariant_(mathematics)#Invariants_in_computer_science)

### W1-13 seed 1~1000 초기 보드
- **수용 기준을 테스트로 옮기기**: SPEC의 "seed 1~1000에서 매치 0, 수 ≥ 1"을 그대로 코드로 적었다. 문서의 약속이 자동으로 지켜지는지 매번 확인된다 → `tests/core/initialBoard.test.ts`
- **스냅샷 테스트**: 결과를 파일에 저장해두고 다음 실행 결과와 비교한다. "값이 맞는지"보다 "**바뀌었는지**"를 잡는 용도. 여기서는 스테이지 1의 시작 보드가 몰래 바뀌는 걸 막는다
- **결정성(determinism)의 가치**: 같은 seed → 같은 보드. 조카가 "3번 스테이지 시작하자마자 이상해"라고 하면 seed로 똑같은 보드를 다시 만들어볼 수 있다
- **`describe.each`**: 테스트 묶음 전체를 여러 설정(색 5종, 6종)으로 반복한다
- 참고: [Vitest 스냅샷](https://vitest.dev/guide/snapshot.html)

### W1-14 퍼즈 테스트
- **퍼즈(fuzz) 테스트**: 사람이 생각하지 못한 입력을 대량으로 넣어서 깨지는지 본다. 예제 테스트가 "이 경우는 된다"를 보여준다면, 퍼즈는 "어떤 경우에도 이 규칙은 지켜진다"를 확인한다
- **속성 기반 테스트(property-based testing)**: 정답 값 대신 **항상 참이어야 하는 속성**(빈칸 0, 매치 0, id 중복 없음)을 검사한다. 정답을 몰라도 테스트할 수 있다
- **재현 가능한 랜덤**: 퍼즈도 seed RNG로 돌린다. 실패하면 seed와 턴 번호로 똑같이 다시 돌릴 수 있다. `Math.random`으로 퍼즈를 돌리면 "가끔 실패하는 테스트"가 되어 원인을 못 찾는다
- **계약(contract) 테스트**: `replay`는 view가 할 일을 흉내 낸다. "이벤트만 따라가도 최종 보드가 된다"는 core와 view 사이의 약속을 테스트로 고정했다. 화면을 만들기 전에 화면 버그의 한 종류를 미리 없앤 셈이다
- **`switch`와 완전성**: 이벤트 종류마다 `case`를 두고, 아무것도 안 하는 종류도 명시했다. 새 이벤트를 추가하면 어디를 고쳐야 하는지 보인다
- 참고: [Fuzzing (위키백과)](https://ko.wikipedia.org/wiki/퍼징), [fast-check: 속성 기반 테스트 소개](https://fast-check.dev/docs/introduction/)

### W1-15 블록 그리기
- **좌표계 두 개**: 게임 로직은 (행, 열), 화면은 (x, y) 픽셀. 변환을 `layout.ts` 한 곳에 모아 순수 함수로 만들었더니 Phaser 없이 테스트할 수 있었다 → `src/view/layout.ts`
- **Phaser Graphics로 도형 그리기**: `fillStyle` → `fillCircle / fillRoundedRect / fillPoints`. 이미지 파일 없이 코드로 그린다. 나중에 에셋으로 바꿔도 `BlockSprite`만 고치면 된다 → `src/view/BlockSprite.ts`
- **Container**: 도형 + 하이라이트 + 특수 표시를 묶어 하나처럼 움직이고 크기를 바꾼다. 트윈(W1-16)에서 이 묶음을 통째로 움직인다
- **극좌표로 다각형 만들기**: 꼭짓점 = `(cos θ · r, sin θ · r)`. 삼각형·육각형·별이 같은 공식으로 나온다 → `regularPolygon`, `star`
- **접근성(색각 이상)**: 색만으로 구분하면 일부 사람은 빨강·초록을 헷갈린다. 모양을 같이 바꾸면 누구나 구분할 수 있다
- 참고: [Phaser Graphics](https://docs.phaser.io/phaser/concepts/gameobjects/graphics), [Phaser Container](https://docs.phaser.io/phaser/concepts/gameobjects/container)

### W1-16 이벤트 재생 (BoardView)
- **트윈(tween)**: "x를 0.1초 동안 100에서 200으로"처럼 값을 시간에 따라 바꾸는 애니메이션. `ease`(Quad.easeIn: 점점 빨라짐, Back: 살짝 튕김)로 느낌이 달라진다 → `src/view/BoardView.ts`
- **Promise와 async/await로 애니메이션 순서 잡기**: 트윈을 Promise로 감싸면(`tween.ts`) "step 하나 끝날 때까지 기다렸다가 다음 step"을 `for … await`로 쓸 수 있다. 동시에 재생할 것은 `Promise.all`
- **`Map<id, sprite>`**: core가 "id 7번이 (2,3)으로"라고 하면 view는 id로 스프라이트를 찾아 움직인다. id가 있어야 화면과 로직을 연결할 수 있다 (W1-05에서 `Block.id`를 둔 이유)
- **마스크**: 리필 블록은 보드 위에서 출발한다. 보드 영역만 보이게 잘라서 HUD 위로 블록이 비치지 않게 했다
- **테스트 가능한 부분을 떼어내기**: Phaser는 테스트에서 돌리기 어렵다. 위치 추적(`EventTracker`)만 순수 코드로 분리해 퍼즈 테스트 5000수로 검증하고, Phaser 쪽은 얇게 유지했다
- **런타임 디버그 체크**: 데모가 매 턴 "스프라이트 실제 위치 = core 보드"를 확인한다. 테스트로 못 잡는 화면 쪽 버그를 개발 중에 바로 알 수 있다
- 참고: [Phaser Tweens](https://docs.phaser.io/phaser/concepts/tweens), [easings.net (ease 그래프)](https://easings.net/ko), [MDN async/await](https://developer.mozilla.org/ko/docs/Learn/JavaScript/Asynchronous/Promises)

### W1-17 스와이프 입력
- **포인터 이벤트 3종**: `pointerdown`(누름) → `pointermove`(끄는 중) → `pointerup`(뗌). Phaser는 마우스와 터치를 "포인터" 하나로 합쳐서 준다 → `src/view/input.ts`
- **입력 판정을 순수 함수로**: "누른 칸 + 끈 거리 → 상대 칸"을 `swipeTarget`으로 떼어내 테스트했다. Phaser 이벤트 연결(`SwipeInput`)은 이 함수를 부르기만 한다
- **문턱값(threshold)과 데드존**: 손가락은 누를 때 조금씩 흔들린다. 칸의 30%를 넘어야 스와이프로 인정해서 실수 입력을 막는다. 값은 `VIEW.swipeThreshold`
- **입력과 규칙의 분리**: 입력은 "(3,3)과 (3,4)를 바꾸고 싶다"만 전한다. 그게 유효한지는 core가 판단한다. 그래서 W2-13에서 탭-탭 입력을 추가해도 core는 그대로다
- **이벤트 리스너 정리**: 씬이 끝날 때(`shutdown`) `off`로 리스너를 떼야 씬을 다시 시작할 때 입력이 두 번 들어오지 않는다
- 참고: [Phaser Input](https://docs.phaser.io/phaser/concepts/input), [MDN Pointer events](https://developer.mozilla.org/ko/docs/Web/API/Pointer_events)

### W1-18 GameScene
- **게임 루프의 전체 흐름**: 입력(`SwipeInput`) → 규칙(`resolveSwap`, core) → 재생(`BoardView.play`) → 상태 교체. Scene은 이 셋을 잇는 접착제 역할만 한다 → `src/scenes/GameScene.ts`
- **busy 플래그 (입력 잠금)**: 애니메이션이 끝나기 전에 다음 입력을 받으면 화면과 상태가 어긋난다. `await play()` 동안 입력을 끄고, 끝나면 켠다. 작은 상태 머신(대기 ↔ 재생 중)이다
- **화면은 상태를 따라간다**: Scene은 `result.state`로 상태를 통째로 바꾼다. 블록 위치를 화면에서 계산하지 않는다
- **Scene 생명주기와 전환**: `BootScene.create()` → `this.scene.start('Game')`. 나중에 메뉴·결과 화면도 같은 방식으로 이어진다
- **개발 전용 코드**: `import.meta.env.DEV`일 때만 디버그 체크와 `window.__ddooby` 훅이 켜진다. 배포 빌드에서는 빠진다. 브라우저 Console에서 `__ddooby.state()`로 현재 보드를 볼 수 있다
- **URL 파라미터로 디버그 옵션**: `URLSearchParams`로 `?seed`, `?demo`를 읽는다. 코드를 안 고치고 상황을 재현할 수 있다
- 참고: [Phaser Scene 전환](https://docs.phaser.io/phaser/concepts/scenes#starting-a-scene), [Vite 환경 변수](https://vite.dev/guide/env-and-mode), [MDN URLSearchParams](https://developer.mozilla.org/ko/docs/Web/API/URLSearchParams)

### D-02 테마·이펙트 설정값
- **연출 세기 계산을 순수 함수로 분리**: "연쇄 3단계면 조각 몇 개, 문구는 뭐, 흔들림은 얼마"를 Phaser 없이 계산한다. 화면 없이 테스트할 수 있고, 연출 코드는 이 결과만 따른다 → `src/view/fx/fxLevels.ts`
- **값 고정(clamp)과 상한**: 범위 밖 입력(연쇄 0단계, 9단계)을 1~5로 맞추고, 조각 수는 `min(블록당 개수 × 제거 수, 60)`으로 제한한다. 긴 연쇄에서 휴대폰이 버벅이지 않게 하는 안전장치 → `clampLevel`, `particleCount`
- **0부터 세기 vs 1부터 보여주기**: core는 연쇄를 0부터 세고(`cascade`), 화면은 1단계부터 보여준다. 변환을 `cascadeToLevel` 한 곳에 둬서 "+1"이 여기저기 흩어지지 않게 했다
- **`noUncheckedIndexedAccess`**: 배열 `a[i]`를 `T | undefined`로 본다. 범위를 보장해도 TS는 모르니 `?? 1` 같은 기본값을 둔다 → `fxLevel`의 `particlesPerBlock`
- 참고: [TS noUncheckedIndexedAccess](https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess)

### D-03 Jua 글꼴
- **웹 글꼴 미리 불러오기**: `index.html`의 `@font-face`로 글꼴 파일을 등록하고, `document.fonts.load()`로 다 받을 때까지 기다린 뒤 게임을 시작한다. 안 그러면 Phaser가 기본 글꼴로 글자를 먼저 그려버린다 → `index.html`, `src/scenes/BootScene.ts`
- **`Promise.race`로 시간 제한**: "글꼴 로딩"과 "2초 타이머" 중 먼저 끝나는 쪽을 기다린다. 실패(reject)도 잡아서 게임은 무조건 시작된다. 느린 휴대폰·오프라인 대비 → `BootScene.loadFont`
- **`public/` 폴더**: 빌드할 때 그대로 복사되는 정적 파일 자리. `vite.config.ts`의 `base: './'` 덕분에 상대 경로로 불러와서 Capacitor 앱 안에서도 동작한다
- **글꼴 라이선스(OFL)**: 무료로 쓰고 앱에 넣을 수 있지만 라이선스 파일을 같이 둬야 한다
- 참고: [MDN @font-face](https://developer.mozilla.org/ko/docs/Web/CSS/@font-face), [MDN Promise.race](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/Promise/race)

### D-04 배경 + 웨이퍼 보드판
- **그라데이션과 둥근 사각형**: `fillGradientStyle`로 위·아래 색을 정해 하늘을 칠하고, `fillRoundedRect` / `strokeRoundedRect`로 보드판 테두리를 그린다 → `src/view/theme/Background.ts`, `BoardFrame.ts`
- **반복 트윈**: `yoyo: true` + `repeat: -1`이면 왕복을 끝없이 반복한다. `delay`를 다르게 주면 구름·별이 제각각 움직여 자연스럽다
- **깊이(depth)와 그리는 순서**: 배경은 `depth -100`으로 맨 뒤. 보드판은 블록보다 먼저 만들어서 그 아래에 깔린다 → `GameScene.create`
- **장식 수치도 config로**: 구름 좌표, 별 개수, 보드판 두께를 `DECOR`에 모았다. 코드를 몰라도 숫자만 바꿔 실험할 수 있다
- 참고: [Phaser Graphics](https://docs.phaser.io/phaser/concepts/gameobjects/graphics), [Phaser Tween 반복](https://docs.phaser.io/phaser/concepts/tweens)

### D-10 HUD
- **외곽선 글자**: Text 스타일의 `stroke` / `strokeThickness`로 흰 테두리를 둘러 어떤 배경에서도 읽히게 한다 → `src/view/Hud.ts`
- **내용에 맞춰 다시 그리기**: 글자를 바꾼 뒤 `text.width`를 읽고, 알약 Graphics를 `clear()` 후 그 폭으로 다시 그린다 → `Hud.setInfo`
- **화면 조각을 작은 클래스로**: GameScene은 `hud.setInfo('…')`만 부르고, 어떻게 그릴지는 `Hud`가 안다. 모드 화면을 만들 때 HUD만 갈아끼우기 쉽다
- **글꼴 서브셋(subset)**: 쓸 글자만 남겨 용량을 줄인다. 한글 상용 2,350자는 옛 한글 인코딩(EUC-KR) 범위와 같아서 그 범위를 돌며 글자를 만든다 → `scripts/subset-font.mjs`
- **WOFF2**: 웹용으로 압축한 글꼴 형식. 같은 글꼴도 TTF보다 훨씬 작다 (2.1MB → 343KB)
- **원본과 결과물 분리**: `public/`은 앱에 그대로 실리므로 원본은 `assets/fonts-src/`에 두고, 만든 결과물만 `public/`에 둔다. `npm run fonts:subset`으로 언제든 다시 만들 수 있다
- **투명한 캔버스**: Phaser `transparent: true`면 캔버스 뒤의 HTML 배경이 비친다. 같은 그라데이션을 두 곳(캔버스, 페이지)에서 그리면 기준 높이가 달라 이음새가 생기므로 한 곳에서만 그린다 → `src/main.ts`, `index.html`

### D-05 말랑 친구들 블록
- **텍스처를 한 번 구워 재사용**: 블록 그림 27장(색 7 × 표정 3 + 특수 4 + 파티클 2)을 시작할 때 canvas에 그려 텍스처로 등록한다. 블록 64개가 매 프레임 도형을 다시 그리지 않아서 휴대폰에서 가볍다 → `src/view/theme/textures.ts`
- **표정 = 텍스처 교체**: `setTexture('block-0-happy')`처럼 이미지만 바꾼다 → `src/view/BlockSprite.ts`
- **큰 그림을 줄여 쓰기**: 160px로 그려 `setDisplaySize`로 칸 크기에 맞춘다. 고해상도 화면에서도 선명하다
- **이름 충돌 조심**: Phaser 오브젝트에는 이미 `body`(물리 몸체) 같은 속성이 있다. 내 필드 이름이 겹치면 이상하게 동작하니 `faceImage`처럼 구체적으로 짓는다

### D-06 말랑 움직임
- **크기만 트윈하기**: 착지 눌림·스왑 팝은 `scaleX/scaleY`만 바꾼다. 위치를 건드리면 "화면 위치 = 게임 상태" 디버그 체크가 깨진다 → `BlockSprite.squish`, `pop`
- **트윈 이어 붙이기**: 납작 → 길쭉 → 원래를 `onComplete`로 연결, 왕복은 `yoyo`
- **`killTweensOf`**: 사라지는 블록에 남아 있는 트윈을 먼저 멈춰야 파괴된 오브젝트를 건드리는 오류가 안 난다 → `BoardView.removeSprite`

### D-07 ~ D-09 연쇄 이펙트
- **알림(hook)으로 분리**: BoardView는 "연쇄 N단계 매치가 났다"만 알리고, 어떤 연출을 할지는 FxDirector가 정한다. 2주차 특수 블록 연출도 FxDirector에만 더하면 된다 → `BoardViewHooks`, `src/view/fx/FxDirector.ts`
- **서로를 필요로 하는 두 객체 만들기**: BoardView는 FxDirector에 알려야 하고, FxDirector는 BoardView의 표정을 바꿔야 한다. 빈 `hooks` 객체를 먼저 만들어 넘기고 나중에 채운다 → `GameScene.create`
- **파티클 이미터 재사용**: 이미터를 한 번 만들고 `explode(개수, x, y)`로 그때그때 터뜨린다. 흰 하트에 `setParticleTint`로 블록 색을 입힌다
- **타이머 하나만 두기**: 웃는 표정 타이머가 여러 개면 서로 엇갈려 표정이 안 풀린다. 새 연쇄가 오면 기존 타이머를 취소하고 다시 건다 → `FxDirector.beHappy`
- **카메라 흔들림**: `cameras.main.shake`는 화면(카메라)만 흔들고 오브젝트 위치는 그대로다
- 참고: [Phaser Particles](https://docs.phaser.io/phaser/concepts/gameobjects/particles), [Phaser Camera shake](https://docs.phaser.io/api-documentation/class/cameras-scene2d-effects-shake)

### D-11 이펙트 미리보기
- **개발 전용 코드**: `import.meta.env.DEV` 안의 코드는 배포 빌드에서 통째로 빠진다
- **키보드 입력**: `this.input.keyboard.on('keydown', …)`로 숫자 키를 받는다
- **연출과 상태 분리 덕분에 가능한 기능**: 블록을 실제로 지우지 않고 "지운 것처럼" 연출만 재생할 수 있다

### D-12 블록·조각 크기, 칭찬 문구 설정값
- **하드코딩 상수를 config로**: 화면 곳곳의 숫자를 한곳(`src/config.ts`의 `FX.praiseStyle`)에 모으면 찾기·바꾸기가 쉽다 (`src/view/fx/FxDirector.ts`)
- **파티클 scale `{ start, end }`**: 텍스처는 그대로 두고 emitter가 조각을 키웠다 줄이며 그린다 (`FX.heartScale`, `FX.starScale`)
- **크기 배율은 곱해진다**: 블록 크기 = 칸 × `VIEW.blockScale`, 스왑할 때는 여기에 `ANIM.swapPop`이 또 곱해진다. 두 값을 같이 봐야 이웃과 겹치지 않는다 (`src/view/BlockSprite.ts`)

### W2-01 특수 블록 결정
- **우선순위 있는 규칙 = 위에서부터 `if` → `return`**: 6개 이상이면서 5I를 품은 그룹도 `super`가 된다. 순서가 곧 규칙이라 PLAN 4.5 표와 코드 순서를 똑같이 맞췄다 (`src/core/specials.ts`)
- **판정에 필요한 정보는 미리 계산해 둔다**: `maxRunH`, `maxRunV`, `hasIntersection`은 매치 판정(W1-09) 때 이미 구해 둬서, 결정 함수는 숫자 비교만 한다
- **기본값 매개변수로 설정 주입**: `decideSpecial(group, lineDirection = SPECIAL.lineDirection)`. 평소엔 config를 쓰고, 테스트에서는 다른 값을 넘겨 config를 건드리지 않고 두 방식을 다 검사한다
- **표 기반 테스트**: `it.each([[이름, 보드, 기대값], …])`로 규칙 표를 그대로 테스트로 옮겼다. `%s`로 테스트 이름에 행 이름이 찍힌다 (`tests/core/specials.test.ts`)
- 참고: [MDN 기본값 매개변수](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Functions/Default_parameters)

### W2-02 특수 블록 생성 위치
- **문서 먼저**: SPEC의 "그룹 중앙"이 어느 칸인지 정해져 있지 않아서, 코드보다 PLAN 4.5에 정의(무게중심에 가장 가까운 그룹 칸, 동점이면 왼쪽 위)를 먼저 적었다
- **무게중심(centroid)**: 칸 좌표의 평균. L 모양처럼 평균점이 그룹 밖일 수 있어서 "가장 가까운 그룹 칸"을 고른다 (`src/core/specials.ts`)
- **부동소수점 동점 함정**: `0.36 + 0.16`과 `0.16 + 0.36`이 컴퓨터에서 똑같다는 보장이 없다. 평균으로 나누는 대신 양쪽에 칸 수 n을 곱해 정수끼리 비교했다
- **`reduce`로 최솟값 찾기**: `cells.reduce((best, p) => (dist(p) < dist(best) ? p : best))`. `<`(같으면 유지)라서 동점이면 앞 칸이 남는다 → 결정적
- **`find` + `some`**: 스왑한 두 칸 중 그룹에 들어 있는 칸 찾기
- 참고: [MDN Array.reduce](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce), [0.1 + 0.2 ≠ 0.3](https://0.30000000000000004.com/)

### W2-03 특수 블록 발동 범위
- **범위 = 조건(predicate)**: 칸마다 "범위 안인가?"를 묻는 함수 하나로 모양을 표현한다. 폭탄은 `|Δr| ≤ 1 && |Δc| ≤ 1`(체비쇼프 거리 1), 슈퍼는 그 5x5에 `Δr = 0 || Δc = 0`을 더한 것 (`src/core/specials.ts`)
- **전체를 훑으면 잘림·정렬·중복이 공짜**: 보드 칸을 행 우선으로 한 번 돌며 조건에 맞는 칸만 모으니, 보드 밖 좌표가 생기지 않고 결과도 항상 정렬돼 있다. 8x8 = 64칸이라 성능 걱정이 없다
- **`switch` 완전성 검사**: `SpecialKind`의 5가지를 모두 `case`로 다루면 TypeScript가 빠진 경우가 없다는 걸 안다 (하나 지우면 반환 타입 에러)
- **그림으로 비교하는 테스트**: 칸 목록을 `x`/`.` 그림 문자열로 바꿔 비교하면 실패 메시지가 보드 모양 그대로 나온다 (`tests/core/specials.test.ts`의 `mask`)
- 참고: [체비쇼프 거리](https://ko.wikipedia.org/wiki/체비쇼프_거리)

### W2-04 연쇄 발동
- **BFS (너비 우선 탐색)**: 큐에 발동할 특수 블록을 넣고 앞에서부터 꺼내 처리한다. 처리하다 새로 만난 특수 블록은 큐 뒤에 붙는다. 배열 + 인덱스(`for (k = 0; k < queue.length; k++)`)로 큐를 흉내 내면 `shift()` 비용도 없다 (`src/core/specials.ts`)
- **방문 표시(`seen`)로 무한 루프 막기**: 두 줄 블록이 서로를 범위에 넣어도, 이미 본 칸은 다시 큐에 넣지 않으니 한 번씩만 발동한다. 그래프 탐색의 기본
- **`Extract<유니온, 조건>`**: `GameEvent` 중 `type: 'activate'`인 모양만 뽑아 타입으로 쓴다. 이벤트 모양이 바뀌면 여기도 같이 따라간다
- **결정적 순서**: 시작 칸은 넘겨받은 순서, 범위 칸은 행 우선. 같은 보드 → 같은 `activate` 순서라 리플레이·테스트가 흔들리지 않는다
- 참고: [너비 우선 탐색 (위키백과)](https://ko.wikipedia.org/wiki/너비_우선_탐색), [TypeScript Extract](https://www.typescriptlang.org/docs/handbook/utility-types.html#extracttype-union)

### W2-05 엔진에 특수 블록 연결
- **작은 함수를 조립하는 오케스트레이터**: `resolveSwap`은 `decideSpecial` → `specialPosition` → `chainActivate`를 차례로 부르기만 한다. 각 부품은 W2-01~04에서 따로 테스트했으니, 여기서는 "조립 순서"만 검증하면 된다 (`src/core/engine.ts`)
- **순서가 규칙을 만든다**: 폭발로 지울 칸을 다 정한 *다음에* 새 특수 블록을 놓으니, 'keep' 규칙은 코드 한 줄 없이 저절로 지켜진다. 'explode'만 추가 처리가 필요하다
- **설정 스위치 + 기본값 매개변수**: `resolveSwap(state, a, b, newSpecialInBlast = SPECIAL.newSpecialInBlast)`. 게임은 config를 따르고, 테스트는 두 값을 직접 넘겨 둘 다 검사한다
- **퍼즈 테스트가 찾은 것**: 3색 보드에서 연쇄가 56번까지 이어져 "무한 연쇄" 안전장치(50)에 걸렸다. 버그인지 보려고 색 수별 연쇄 길이를 측정해 보니 끝나는 연쇄였다 → 상한을 200으로. 안전장치가 울리면 먼저 "진짜 버그인가, 기준이 틀렸나"를 데이터로 가린다
- **이벤트 계약**: 같은 step 안에서 `remove` 다음에 `create`가 와야 view(`EventTracker`)가 "빈칸에만 놓는다"는 검사를 통과한다. 퍼즈 테스트의 `replay`가 이 계약을 매 턴 확인한다
- **`Error`의 `cause`**: 잡은 에러를 감싸 다시 던질 때 `new Error(msg, { cause: e })`로 원인을 붙이면 원래 스택이 사라지지 않는다 (`tests/core/fuzz.test.ts`)
- 참고: [MDN Error cause](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/Error/cause)

### W2-06 무지개 블록 스왑
- **특수 경로를 기존 루프에 합류시키기**: 무지개 스왑은 "매치 대신 발동으로 시작"하는 것만 다르다. 첫 바퀴만 `burst` 분기로 지울 칸을 정하고, 제거·낙하·연쇄는 일반 루프를 그대로 탄다. 경로를 따로 복사하지 않아서 버그가 날 곳이 하나다 (`src/core/engine.ts`의 `colorSwapBurst`)
- **이미 처리한 것 알려주기**: 무지개 블록은 자기 범위에 자기 자신이 들어 있어서, 그대로 연쇄에 넘기면 한 번 더 발동한다. `chainActivate`에 `activated`(이미 발동한 칸)를 넘겨 막았다. BFS에서 시작 노드를 "방문함"으로 미리 표시하는 것과 같다 (`src/core/specials.ts`)
- **`null`이 뜻을 갖는 값**: 무지개 블록의 색은 `null`이라, 무지개끼리 바꾸면 대상 색이 `null` → `blastArea`의 "보드 전체" 규칙으로 자연스럽게 이어진다. 따로 `if`를 두지 않았다
- **임시 우회는 표시하고 꼭 지운다**: W2-05에서 퍼즈 테스트에 남긴 `shortcut:` 주석 두 개를 이번에 지우고 원래 검사(1000수)로 되돌렸다. `grep -rn shortcut src tests`로 남은 게 없는지 확인한다

### W2-07 특수 블록 표시 + 발동 연출
- **"무엇을" 과 "어떻게 그리나" 나누기**: 종류별로 빛줄기·원·흔들림·반짝임 중 무엇을 쓸지는 Phaser 없는 순수 함수(`src/view/fx/specialFx.ts`)가 정하고 테스트한다. 실제 그리기는 `FxDirector`가 한다. `fxLevels.ts`와 같은 패턴
- **알림(hooks)으로만 연결**: `BoardView`는 `activate` 이벤트를 만나면 `onActivate`를 부르기만 하고, 어떤 연출이 나오는지 모른다. 연출은 기다리지 않으니 입력 잠금 시간도 그대로다 (`src/view/BoardView.ts`, `src/scenes/GameScene.ts`)
- **한 번 쓰고 버리는 도형 + 트윈**: 빛줄기(`rectangle`)와 원(`circle`)을 만들고 `tweens.add`로 가늘어지거나 퍼지며 투명해지게 한 뒤 `onComplete`에서 `destroy()`. 한 턴에 몇 개뿐이라 이미터를 미리 만들 필요가 없다
- **트윈 속성 이름을 계산하기**: `[row ? 'scaleY' : 'scaleX']: end`처럼 계산된 키로 가로·세로 빛줄기를 한 코드로 처리했다
- **모양이 여럿이면 배지**: 블록 모양이 6가지라 줄무늬는 삼각형·별 밖으로 삐져나온다. 모양과 무관한 자리(오른쪽 위)에 배지를 붙이면 모든 블록에서 똑같이 읽힌다 (`src/view/theme/textures.ts`의 `drawSpecial`)
- **개발용 장면 만들기**: `?specials`처럼 확인하고 싶은 상태를 바로 만드는 URL 옵션이 있으면, 4개를 맞춰 특수 블록을 만들 때까지 기다리지 않아도 된다. `import.meta.env.DEV` 안에 두어 배포 빌드에는 빠진다

### W2-08 점수 계산
- **규칙을 작은 순수 함수로**: `groupBase`(그룹 크기 → 점수), `cascadeMultiplier`(연쇄 배율), `stepScore`(한 단계 합계). 숫자는 전부 `config.SCORE`에서 읽어서 밸런스 조정은 config만 고치면 된다 (`src/core/scoring.ts`, `src/config.ts`)
- **결과는 이벤트로 넘긴다**: core는 누적 점수를 들고 있지 않고, 단계마다 `score` 이벤트(점수·위치)와 턴 합계 `scoreDelta`만 돌려준다. 더하는 건 바깥(지금은 `GameScene`, 나중엔 mode) 몫이다 (`src/core/engine.ts`, `src/scenes/GameScene.ts`, PLAN 4.8)
- **같은 블록을 두 번 세지 않기**: 맞춘 줄의 블록은 그룹 점수로, 특수 효과로 추가로 지워진 블록만 20점씩. `remove` 이벤트의 `bySpecial` 표시로 구분한다
- **퍼즈 테스트의 불변식**: 무작위로 많은 판을 돌리며 "매치가 있는 단계마다 score 1개, 합계 = `scoreDelta`, 점수 > 0"을 확인한다. 예시 테스트가 놓치는 경우를 잡는다 (`tests/core/fuzz.test.ts`)

### W2-09 게임 모드 인터페이스
- **인터페이스로 모드 나누기**: 씬은 `GameMode`만 알고, 타임어택·스토리 규칙은 각 클래스가 가진다. `implements GameMode`를 붙이면 빠진 메서드를 TypeScript가 잡아 준다 (`src/modes/GameMode.ts`)
- **판별 유니온(discriminated union)**: `ModeResult`의 `kind`로 분기하면 그 안에서 타입이 좁혀진다(`kind === 'story'`면 `stars`가 있다). `expectTypeOf`로 타입 자체를 테스트한다 (`tests/modes/gameMode.test.ts`)
- **규칙을 도구로 강제**: `src/modes`도 core처럼 Phaser·DOM·`Math.random`을 못 쓰게 ESLint가 막는다 (`eslint.config.js`)

### W2-10 타임어택 모드
- **시간을 밖에서 받기**: `tick(dtMs)`로 흐른 시간을 넘겨받아서 `Date.now()` 없이도 테스트가 항상 같은 결과를 낸다 (`src/modes/TimeAttackMode.ts`)
- **이상한 입력 막기**: 0 이하, `NaN`, `Infinity` 같은 값은 무시하고 남은 시간은 0 아래로 안 내려간다. 프레임이 튀어도 타이머가 깨지지 않는다
- **"끝"과 "입력 막기"는 다르다**: 시간이 0이 되면 입력만 막고, 이미 시작된 연쇄 점수는 그 뒤에 들어와도 더한다 (PLAN 5절)

### W2-11 아래 정보 패널 + 화면 배치 + 타이머
- **화면 크기에 맞추기**: `Phaser.Scale.EXPAND`는 기준(720×1280)보다 긴 화면이면 게임 높이를 늘린다. 늘어난 만큼을 어디에 줄지는 순수 함수 `screenLayout(height)`가 계산해서 테스트할 수 있다 (`src/main.ts`, `src/view/layout.ts`, `config.VIEW.screen`)
- **바뀔 때만 다시 그리기**: HUD는 매 프레임 불리지만 점수·초·막대 길이가 실제로 바뀔 때만 글자를 바꾸고 다시 그린다. 휴대폰에서 아끼는 방법 (`src/view/Hud.ts`, 포맷은 `src/view/format.ts`)
- **씬의 `update(time, delta)`**: 매 프레임 흐른 시간(`delta`, ms)을 모드의 `tick`에 넘긴다. 게임 규칙(모드)은 시간을 받기만 하고 시계를 직접 보지 않는다 (`src/scenes/GameScene.ts`)
- **카메라와 월드 좌표**: 넓은 창에서는 카메라를 밀어서 보드를 가운데 맞추므로, 입력은 화면 좌표가 아니라 `pointer.worldX/worldY`로 칸을 찾는다 (`src/view/input.ts`)
- **그려서 한 번 굽기 (복습)**: 언덕·막대사탕·컵케이크를 canvas에 한 번 그려 텍스처로 쓴다 (`src/view/theme/Hills.ts`)

### W2-12 결과 화면
- **씬끼리 데이터 넘기기**: `scene.start('Result', { result })` → 받는 쪽 `init(data)`에서 꺼낸다. `init`은 `create`보다 먼저, 씬을 다시 시작할 때마다 불려서 초기화 자리로 쓴다 (`src/scenes/ResultScene.ts`)
- **버튼 만들기**: 배경 그림과 글자를 `Container`로 묶고 `setInteractive`. 눌림 트윈이 끝난 뒤(`onComplete`) 다음 화면으로 가서 누른 느낌이 끝까지 보인다. 두 번 눌러도 한 번만 시작되게 막는다
- **화면 크기 기준 배치**: 위치를 `this.scale.width/height`의 가운데 + config의 `dy`로 정해서 화면 비율이 바뀌어도 가운데에 온다. 콤마 넣기(`formatScore`)처럼 계산만 하는 부분은 Phaser 없는 함수로 빼서 테스트한다 (`src/scenes/resultText.ts`, `config.RESULT`)

### W2-13 탭-탭 입력
- **선택 규칙을 순수 함수로**: `tapSelect(선택, 탭한 칸)` → 선택·해제·교환을 Phaser 없이 테스트한다 (`src/view/input.ts`, `tests/view/input.test.ts`)
- **입력 상태 기계**: 누름을 기억 → 움직임이 기준을 넘으면 스와이프, 못 넘고 떼면 탭 (`BoardInput`의 down / move / up)
- **연출끼리 겹치지 않게**: 컨테이너 크기는 말랑·팝 연출이, 몸통 이미지 크기는 선택 확대가 맡는다. 한 값을 두 연출이 동시에 바꾸면 서로 덮어쓴다 (`src/view/BlockSprite.ts`)

### W3-01 스테이지 데이터 검증
- **외부 데이터는 믿지 않는다**: JSON은 사람이 손으로 쓰니 틀릴 수 있다. `unknown`으로 받아 칸마다 확인한 뒤에야 `StageDef` 타입으로 넘긴다 (`src/data/stageSchema.ts`의 `parseStory`)
- **위치가 담긴 에러**: "잘못됐다"가 아니라 `story[3].goals[0].count: 1 이상의 정수여야 한다`처럼 고칠 곳을 알려준다 (`StageError`)
- **이름 ↔ 숫자 매핑**: JSON에는 읽기 쉬운 `"red"`, 게임 안에서는 숫자 `0`. 경계(검증)에서 한 번만 바꾼다 (`COLOR_NAMES`, `colorFromName`)

### W3-07 저장 (최고 점수)
- **순수 규칙과 부수효과 나누기**: "더 큰 점수만 남긴다" 같은 규칙(`recordTimeAttack`, `recordStory`)은 순수 함수, 실제 저장은 어댑터(`LocalStorageAdapter`)가 맡는다. 테스트에서는 가짜 저장소를 넣는다 (`src/storage/progress.ts`)
- **깨진 저장 데이터 다루기**: 없음·깨진 JSON·버전 다름은 기본값으로, 일부 칸만 틀리면 그 칸만 기본값으로 채운다. `version`은 나중에 형식이 바뀔 때 옮기기 위한 표시 (`parseSave`)
- **전역은 한 곳에서만**: `window.localStorage`는 `BootScene`에서만 만지고, 씬끼리는 Phaser registry로 저장 데이터를 나눠 쓴다 (`src/scenes/BootScene.ts`, `src/scenes/saveRegistry.ts`)

### W3-05 스토리 모드 규칙
- **상태 하나로 판정**: `'playing' | 'cleared' | 'failed'` 한 값에서 끝났는지·입력 가능한지·결과를 모두 끌어낸다. 값이 여러 개면 서로 어긋날 수 있다 (`src/modes/StoryMode.ts`)
- **타입만 가져오기**: modes는 data의 값은 못 쓰고 `import type { StageDef }`로 타입만 가져온다. 실행 코드 의존이 생기지 않는다. ESLint의 `allowTypeImports`로 지킨다 (`eslint.config.js`)
- **실제 엔진 결과로 테스트**: 가짜 결과만 쓰지 않고 `resolveSwap` 결과를 넣어서 모드와 엔진이 정말 맞물리는지 본다 (`tests/modes/storyMode.test.ts`)

### W3-06 남은 이동 보너스 + 별
- **경계값 테스트**: 별 기준이 3000이면 2999·3000·3001을 다 확인한다. 버그는 경계에서 잘 난다 (`tests/modes/storyScore.test.ts`)
- **계산을 순수 함수로**: `movesLeftBonus`, `starsFor`를 모드 밖으로 빼서 표처럼 테스트한다 (`src/modes/storyScore.ts`)
- **결과에 근거 담기**: 결과에 최종 점수뿐 아니라 그중 보너스 금액(`bonus`)도 넣어서 결과 화면이 "남은 이동 보너스 +900"을 보여줄 수 있다

### W3-02 스테이지 파일 읽기
- **에러를 감싸서 다시 던지기**: 네트워크 실패, 404, 깨진 JSON, 검증 실패를 모두 `stages/story.json: 이유` 형태로 바꾼다. 원래 에러는 `cause`에 남겨서 추적할 수 있다 (`src/data/stageLoader.ts`)
- **의존성 주입으로 테스트**: `loadStages(fetchFn)`처럼 `fetch`를 인자로 받으면 테스트에서 가짜 fetch로 404·깨진 응답을 마음대로 만든다 (`tests/data/stageLoader.test.ts`)

### W4-12 아이폰용 웹 배포
- **GitHub Actions + Pages**: 워크플로는 `on`(언제), `jobs`(무엇을), `permissions`(토큰 권한)로 이루어진다. build job이 `dist/`를 artifact로 올리고 deploy job이 `github-pages` 환경에 배포한다. 저장소 설정의 Pages를 "workflow" 방식으로 켜야 이 artifact가 사이트가 된다. lint·test가 실패하면 배포하지 않는다. `concurrency`로 배포가 겹치지 않게 한다 (`.github/workflows/pages.yml`)
- **workflow 권한**: `.github/workflows/` 파일을 push하려면 로그인 토큰에 `workflow` 권한이 있어야 한다. 남의 코드가 몰래 자동화를 바꾸지 못하게 하려는 것 (`gh auth refresh -s workflow`)
- **web manifest와 홈 화면에 추가**: `manifest.webmanifest`(이름, 아이콘, `display: standalone`, `orientation`)는 Android Chrome이 읽고, iOS Safari는 `apple-touch-icon`과 `apple-mobile-web-app-*` meta를 읽는다. `start_url`·`scope`를 `./`로 두면 하위 경로(`/ddooby-pang/`)에서도 맞다 (vite `base: './'`와 같은 이유) (`index.html`, `public/manifest.webmanifest`, `public/icons/`)
- **오디오 형식 대체**: 브라우저마다 읽는 형식이 다르다(iOS Safari는 Ogg Vorbis를 못 읽을 수 있다). 같은 소리를 ogg·m4a 두 개로 두고 로더에 URL 배열을 넘기면 Phaser가 `canPlayType`으로 재생할 수 있는 첫 형식을 고른다. 배열 순서가 우선순위 (`src/config.ts` `SOUND.formats`, `src/scenes/BootScene.ts`, `public/audio/CREDITS.md`)

### W4-13 배경 음악
- **끊김 없는 반복(loop)**: `loop: true`는 디코드한 소리를 끝에서 처음으로 바로 이어 튼다. 파일 앞뒤에 무음이 있으면 그대로 틈이 된다. mp3는 인코더가 앞에 무음을 넣어서 잘라 냈다. AAC(m4a)도 앞에 무음(priming)을 넣지만 파일에 길이를 적어 두어 디코더가 잘라 낸다 (`public/audio/CREDITS.md`)
- **씬과 상관없는 페이드**: 씬 트윈은 씬이 끝나면 같이 사라진다. 곡을 바꾸는 도중 씬이 바뀌어도 끊기지 않게 `game.events`의 `step`에서 볼륨을 직접 조금씩 바꾼다. 음악 객체는 게임에 하나(`Music.of(game)`)라 씬이 바뀌어도 남는다 (`src/view/Music.ts`)
- **규칙은 순수 함수로**: "이 화면에선 어떤 곡?"(`musicFor`), "지금 곡 → 다음 곡이면 유지·바꾸기·멈추기?"(`musicTransition`)를 Phaser 없이 테스트한다 (`src/scenes/musicRules.ts`, `src/view/Music.ts`)
- **지연 로드**: 첫 화면에 필요한 메뉴 곡만 Boot에서 기다리고, 나머지는 메뉴가 뜬 뒤 씬 로더로 읽는다(`load.audio` → `load.start()`). `filecomplete` 이벤트에서 "그 곡이 아직 필요하면" 튼다
- **설정 추가와 옛 저장값**: `settings.music`을 `defaultSave`에 넣고 `parseSave`는 boolean일 때만 덮어쓴다. 옛 저장값에는 없으니 자동으로 켜짐. 데이터 모양이 늘기만 해서 `version`은 1 그대로 (`src/storage/progress.ts`)
- **효과음과 음악 분리**: Phaser `sound.mute`는 모든 소리를 끈다. 그래서 효과음은 `Sfx`가 재생을 건너뛰는 방식으로, 음악은 `Music.setEnabled`로 따로 끈다

### W4-14 다듬기 묶음
- **"센 쪽이 이긴다" 판단**: Phaser 카메라는 흔들리는 중에 온 새 요청을 무시한다. 그래서 지금 흔들림(세기·끝나는 시각)을 우리가 들고 있다가, 끝났거나 새 것이 더 세면 `force`로 덮어쓴다. 시각(`now`)을 인자로 받는 순수 함수라 표로 테스트하기 쉽다 (`src/view/fx/shake.ts`, `tests/view/shake.test.ts`)
- **내용에 맞춘 레이아웃**: 고정 좌표 대신 "있는 줄만 위에서부터 쌓고, 묶음 전체를 가운데에". 별·보너스·배지가 있든 없든 간격이 일정하다. 계산을 순수 함수로 빼서 간격을 테스트로 확인한다 (`src/scenes/resultText.ts`의 `resultLayout`, `config.RESULT.layout`)
- **색 고르기**: 이미 뜻이 있는 색(칭찬 단계 색, 블록 색)과 겹치지 않는 색을 고르고 스크린샷으로 비교한다. `THEME.popupBase`처럼 이름을 붙여 한 곳에서 바꾼다
- **Android 창 배경과 실행 순서**: 바 뒤에 보이는 것은 decorView 배경이다. Capacitor SystemBars가 시작할 때와 화면 설정이 바뀔 때 테마 색으로 다시 칠하므로, 그보다 나중에(같은 메인 큐에 `post`, `onConfigurationChanged`의 `super` 다음) 우리 그라데이션을 칠해야 이긴다. 테마의 `windowBackground`를 drawable로 바꾸면 플러그인이 그것을 색으로 읽어 검정이 된다 (`android/app/src/main/java/.../MainActivity.java`, `res/drawable/app_background.xml`)
- **실패하면 시작하지 않기**: 데이터가 틀린 채로 게임이 돌면 원인을 찾기 어렵다. Boot에서 한 번 읽고, 틀리면 화면에 바로 보여준다 (`src/scenes/BootScene.ts`, `src/scenes/stageRegistry.ts`)

### W4-15 칭찬 목소리
- **표로 정하는 규칙**: "몇 단계에 어떤 목소리"를 `if`문 대신 `config.SOUND.voiceByLevel` 표에 두고, 순수 함수 `voiceFor(level)`가 표에서 찾아 없으면 `null`을 준다. 표만 고치면 규칙이 바뀌고, `it.each` 표 테스트로 1~7단계를 한 번에 확인한다 (`src/view/Sfx.ts`, `tests/view/sfx.test.ts`)
- **타입으로 짝 맞추기**: `voiceByLevel`의 값 타입을 `'voice1' | … | 'voice4'`로 적어 두면, `SfxName`(효과음 이름들)에 없는 이름을 넣었을 때 `voiceFor`의 반환에서 타입 오류가 난다
- **이벤트 하나 = 소리 하나**: core는 연쇄 한 단계마다 `match` 이벤트를 하나만 낸다(그룹이 여럿이어도 `groups` 배열 하나). 그래서 `hooks.onMatch`에서 부르면 목소리가 단계마다 정확히 한 번이다 (`src/core/engine.ts`, `src/scenes/GameScene.ts`)
- **소리 크기 맞추기**: 파일을 다시 만들지 않고 재생 볼륨으로 맞춘다. 녹음은 효과음보다 훨씬 크게 들어 있어서(가장 큰 0.1초 구간 RMS 약 0.3, match 소리 약 0.06) 숫자로 먼저 비교하고 귀로 마무리한다
- **녹음을 게임 소리로**: 앞뒤 빈 소리 자르기 → 끝 페이드아웃 → 무손실 WAV 보관 → 형식별 인코딩(`oggenc`, `afconvert`). 원본·편집본을 저장소에 같이 두어 다시 만들 수 있게 한다 (`assets/voice-src/`, `public/audio/CREDITS.md`)

### W4-16 미션 안내 카드
- **단계가 있는 연출 = 작은 상태 기계**: `appear → hold → fly → done`. `skip()`은 지금 단계를 보고 할 일을 정한다(나타나는 중·머무는 중이면 바로 날아가기, 날아가는 중이면 무시). 단계가 이름으로 있으면 확인 코드(`__ddooby.missionCard()`)도 쉬워진다 (`src/view/MissionCard.ts`)
- **씬 시계를 쓰면 일시정지가 공짜**: 트윈과 `time.delayedCall`은 씬에 속해서 `scene.pause()`면 같이 멈추고 `resume`이면 이어진다. `setTimeout`을 쓰면 일시정지 중에도 흘러 버린다
- **입력 막기를 한 곳에서**: 이미 있던 `setBusy`(재생 중 입력 막기)를 카드에도 쓴다. 보드 입력이 막히고, 힌트 타이머도 "준비 안 됨"이라 0에 머문다. 새 플래그를 늘리지 않는다 (`src/scenes/GameScene.ts`)
- **누른 곳이 버튼인지**: 씬의 `pointerdown`은 두 번째 인자로 그 아래 대화형 객체 목록(`currentlyOver`)을 준다. 비어 있을 때만 카드를 넘겨서 ❚❚를 누르면 넘기지 않고 일시정지만 한다
- **문구는 순수 함수로**: 스테이지 → 제목 / 미션 줄 / 이동 줄. 숫자 쉼표, 두 줄 조합을 표 테스트로 확인한다. 색 이름 대신 블록 그림(color)만 넘겨 글자를 못 읽어도 알게 한다 (`src/view/missionCardLines.ts`, `tests/view/missionCardLines.test.ts`)

### W4-17 게임 화면 제목
- **같은 말은 한 곳에서**: 화면 제목, 미션 카드 첫 줄, 메뉴 버튼 글자가 같은 말이다. `gameTitle`이 스토리 문구를 만들고 경쟁은 메뉴의 `MENU.timeattack.text`를 읽어서, 하나를 바꾸면 다 같이 바뀐다. 테스트도 "카드 첫 줄 = 화면 제목"을 확인한다 (`src/view/gameTitle.ts`, `tests/view/gameTitle.test.ts`)
- **의존 방향 지키며 타입 맞추기**: `GameData`는 scenes에 있어 view가 가져오면 방향이 거꾸로다. view에 같은 모양의 `TitleMode`를 적어 두면, TypeScript는 모양만 보므로(구조적 타입) GameScene이 `GameData`를 그대로 넘길 수 있다

### W4-18 스크롤 지도
- **세계 좌표와 화면 좌표**: 노드 위치는 길 전체 기준(세계 좌표)으로 한 번 정하고, 화면에는 "세계 y + 묶음의 y"로 보인다. 스크롤은 묶음 y 하나만 바꾸는 일 (`src/view/mapLayout.ts`의 `contentY`)
- **움직이는 것만 묶기**: 카메라를 움직이면 제목·버튼까지 같이 움직여서 따로 고정해야 한다. 대신 노드·길·언덕만 `Container`에 넣고 그 y를 옮겼다. 묶음 안 노드도 눌림 판정이 묶음 위치를 따라간다 (`src/scenes/StageMapScene.ts`)
- **끌기와 누르기 구분**: 누른 뒤 12px(문턱)을 넘게 움직이면 끌기로 바꾸고, 그 손을 놓을 때 노드의 `pointerup`은 무시한다. 손가락 떨림 정도로는 누르기가 유지된다 (`isDrag`, `MAP.dragThreshold`)
- **범위 막기와 처음 위치를 순수 함수로**: `clampScroll`(0 ~ 최대), `scrollToCenter`(그 노드를 가운데로, 끝이면 끝에서), `mapFocus`(어느 노드에서 시작해 어디로 옮길지)를 표 테스트로 확인한다 (`tests/view/mapLayout.test.ts`)
- **"지금처럼"을 지키는 max**: 간격 = max(고정 간격, 화면을 나눈 값). 짧은 지도는 화면을 꽉 채우고, 긴 지도만 고정 간격으로 늘어난다. 기준 화면에서 10개 간격(87.8)보다 고정값(86)을 조금 작게 두어 10개는 늘 한 화면이다

### W4-19 스테이지 11~20
- **측정으로 숫자 정하기**: 감으로 "적당히 어렵게"를 정하지 않고, 봇으로 1000판씩 돌려 클리어율이 11 → 20으로 고르게 내려가도록 미션 숫자를 한 칸씩 고쳤다. 한 숫자(빨강 12 → 13)가 클리어율을 10%p 넘게 바꾸기도 해서, 두 미션의 숫자를 따로(12 + 13) 두어 중간값을 만든다 (PLAN 6.12 결과 표)
- **같은 seed로 비교하기**: 모든 스테이지가 seed 1~1000을 같이 써서, 숫자 하나를 바꿨을 때 차이가 운이 아니라 그 숫자 때문임을 알 수 있다 (`scripts/sim/stageSim.ts`)
- **순수한 core 덕분에 빠른 측정**: 게임 규칙(core)과 모드(StoryMode)가 Phaser 없이 돌아서, 브라우저 없이 2만 판(20스테이지 × 1000)을 12초쯤에 돌린다. 계층을 나눈 덕을 보는 곳
- **도구도 테스트한다**: 같은 seed면 같은 결과, 분위수 계산을 표 테스트로 확인한다 (`tests/sim/stageSim.test.ts`). 측정 자체는 테스트가 아니라서 `npm test`에 넣지 않고 따로 설정(`scripts/sim/sim.config.ts`)으로 돌린다
- **데이터 계약 테스트 넓히기**: "11~13은 5색 미션 하나, 14~17 두 미션, 18~20 6색 두 미션, 이동 18~25, 별은 오름차순"을 테스트로 적어 두면 나중에 숫자를 고쳐도 방향을 잃지 않는다 (`tests/data/stories.test.ts`)

### W4-20 연쇄 발동 차례 재생
- **규칙과 연출 나누기**: core는 원래 휘말린 특수 블록을 다 터뜨리고 있었다. 화면이 한 단계의 이벤트를 한꺼번에(`Promise.all`) 재생해서 안 보였을 뿐. 그래서 규칙은 그대로 두고 core 이벤트에 "몇 번째 차례인지(`depth`)"만 실어 주고, 언제 보여 줄지는 view가 정한다 (`src/core/specials.ts`의 `chainActivate`, `src/core/types.ts`)
- **BFS 깊이**: 큐에 칸과 함께 깊이를 넣고, 어떤 발동 범위에서 새로 찾은 특수 블록은 "그 발동의 깊이 + 1". BFS는 가까운 것부터 꺼내므로 처음 찾은 깊이가 가장 짧은 경로다
- **시간표를 순수 함수로**: "어느 블록이 몇 ms 뒤 지워지는지"를 Phaser 없이 계산해 표 테스트로 확인한다. 매치 칸은 0, 휘말린 특수 블록은 자기 차례, 나머지는 그 칸을 덮은 가장 이른 차례 (`src/view/fx/chainTimeline.ts`, `tests/view/chainTimeline.test.ts`)
- **씬 시계로 기다리기**: 지연은 `setTimeout`이 아니라 `scene.time.delayedCall`. 일시정지(`scene.pause`)하면 트윈과 함께 멈췄다가 이어지고, 다시하기로 씬이 끝나면 같이 사라진다 (`BoardView.later`, `removeSprite`)
- **틴트로 번쩍이기**: `setTintFill(0xffffff)`은 그림을 흰색으로 칠하고 `clearTint()`가 되돌린다. 텍스처를 새로 굽지 않아도 된다 (`BlockSprite.flash`)

### W4-21 경쟁 모드 마지막 팡
- **반복 코드를 함수로 빼고 같은지 증명하기**: 스왑의 연쇄 루프를 "무엇이 첫 단계를 일으켰나(`Trigger`: 매치 / 컬러 스왑 / 특수 블록 하나)"를 받는 `runCascades`로 빼서 `resolveSwap`과 `resolveFinale`이 같이 쓴다. 뺀 뒤 예전 엔진 파일을 잠깐 복사해 두고 스왑 10만 개의 결과를 `toEqual`로 비교해 한 글자도 안 바뀐 것을 확인했다 (`src/core/engine.ts`)
- **구별되는 유니온(discriminated union)**: `kind` 필드 하나로 `Trigger`가 어느 모양인지 TypeScript가 좁혀 준다. `first.kind === 'burst'`이면 `first.partner`를 쓸 수 있다
- **멈추는 조건 두 개**: "특수 블록이 남지 않음"과 "라운드 상한(`TIMEATTACK.finale.maxRounds`)". 상한이 없으면 터질 때마다 새 특수 블록이 생기는 판에서 끝나지 않을 수 있다
- **이벤트를 새로 만들지 않기**: 마지막 팡의 첫 단계도 `match`(빈 그룹) + `activate` + `remove` + `score`라서 BoardView·효과음·칭찬 문구가 그대로 재생한다. 새 타입이 없으니 view를 고칠 일이 없다
- **async 흐름과 씬 시계**: `playFinale`은 글자 → `await` 씬 시계 대기 → `await view.play` → 점수 → 결과 순서로 읽힌다. 기다림을 `scene.time.delayedCall`로 만들어 일시정지하면 같이 멈춘다. `finale` 플래그로 `update`가 매 프레임 다시 부르지 않게 막는다 (`src/scenes/GameScene.ts`의 `end`, `playFinale`)

### W4-22 경쟁 결과 전 쉼, 기록 소리
- **기다림을 작은 함수로**: `wait(ms)`가 `scene.time.delayedCall`을 Promise로 감싸서 `await wait(bannerMs)`, `await wait(endHoldMs)`처럼 읽힌다. 씬 시계라 일시정지하면 같이 멈추고, 다시하기로 씬이 끝나면 같이 사라진다 (`src/scenes/GameScene.ts`의 `playFinale`)
- **어떤 소리를 낼지도 순수 함수로**: `resultSounds(result)`가 결과 → 소리 이름 목록을 돌려주고, 씬은 받은 대로 재생만 한다. 경계값(최고와 같은 점수, 첫 판 0점)을 `it.each` 표로 확인한다 (`src/scenes/resultText.ts`, `tests/scenes/resultText.test.ts`)
- **소리 크기 맞추기**: 파일마다 원래 크기가 다르다. RMS(평균 크기, dB)를 재서 조용한 축하 곡은 볼륨을 올리고, 박수는 곡을 덮지 않게 조금 낮췄다. 파일은 그대로 두고 `SOUND.effects`의 `volume`으로만 맞춘다 (`src/config.ts`)
- **파일 존재 테스트**: `SOUND.effects`의 모든 파일이 `.ogg`·`.m4a` 둘 다 `public/audio/`에 있는지 `existsSync`로 확인한다. 하나를 빠뜨리면 `npm test`가 잡는다 (`tests/view/sfx.test.ts`)

### W3-03 스토리 스테이지 1~10
- **데이터로 게임 조정하기**: 난이도 숫자가 코드가 아니라 JSON에 있어서 코드를 몰라도 바꿀 수 있다 (`public/stages/story.json`)
- **계약 테스트**: 실제 파일을 읽어 검증을 통과하는지, 10개인지, 색 수가 뒤로 갈수록 줄지 않는지 확인한다. 누가 파일을 잘못 고치면 `npm test`가 잡는다. Vite의 `?raw` import로 파일 내용을 문자열로 읽는다 (`tests/data/stories.test.ts`)
- **숫자 정하기 (시뮬레이션)**: 별·목표 숫자는 자동 플레이 300판의 분포로 정했다. 감보다 측정 (설계 문서 3절)

### W3-04 경쟁 모드 설정 파일
- **기본값과 설정 파일**: 실제 값은 `timeattack.json`, `config.TIMEATTACK`은 파일이 없을 때나 테스트에서 쓰는 기본값으로 남는다. 개발용 URL 옵션 > 설정 파일 > 기본값 순서로 우선한다 (`src/scenes/GameScene.ts`)

### W3-08 메뉴
- **어디로 갈지 정하는 것도 순수 함수로**: 주소(`?stage=3` 등)를 보고 첫 화면을 고르는 `bootRoute`, 메뉴 문구를 만드는 `storyLabel`은 Phaser 없이 테스트한다 (`src/scenes/bootRoute.ts`, `src/scenes/menuText.ts`)
- **공통 컴포넌트**: 결과 화면의 버튼을 `addButton`으로 빼서 메뉴·지도·결과가 같이 쓴다. 한 화면 버튼끼리 `PressLock`을 나눠서 두 버튼을 동시에 눌러도 한 번만 이동한다 (`src/view/ui/Button.ts`)
- **씬 사이 데이터 타입**: `GameData`, `ResultData`를 한 파일에 모아 두면 보내는 쪽·받는 쪽이 같은 모양을 쓴다 (`src/scenes/sceneData.ts`)

### W3-09 스테이지 지도
- **곡선 길 그리기**: 노드 점들로 `Spline` 곡선을 만들고 `getSpacedPoints`로 같은 간격의 점을 찍어 점선 길을 그린다 (`src/scenes/StageMapScene.ts`)
- **트윈 조합**: 숨쉬기는 `yoyo + repeat`, 튀어나오기는 `tweens.chain`(여러 단계를 차례로), 흔들림은 `isTweening`으로 겹치지 않게
- **씬이 끝나도 남겨야 하는 값**: "직전에 본 열린 스테이지 수"를 game registry에 두어 지도에 다시 왔을 때 비교한다. 씬 안 변수는 `scene.start` 때 사라진다
- **배치·상태 계산 분리**: `mapNodes`(노드 위치), `nodeStates`(완료/지금/잠김)를 테스트한다 (`src/view/mapLayout.ts`)

### W3-11 결과 화면 (스토리)
- **화면 내용 결정 함수**: 결과를 받아 제목·별·보너스 줄·버튼 조합을 돌려주는 `resultView`를 표처럼 테스트한다. 씬은 받은 대로 그리기만 한다 (`src/scenes/resultText.ts`)
- **Phaser 함정 하나**: `tweens.chain`의 맨 바깥 `delay`는 무시된다. 첫 단계 트윈 안에 넣어야 한다 (`src/scenes/ResultScene.ts`)

### W3-10 스토리 HUD
- **모드별 화면을 클래스로 나누기**: 패널 테두리는 `Hud`, 안쪽은 `TimePanel`(경쟁)과 `StoryPanel`(스토리). 씬은 모드에 맞는 패널 하나만 만든다 (`src/view/Hud.ts`, `src/view/TimePanel.ts`, `src/view/StoryPanel.ts`)
- **문구는 순수 함수로**: 미션 진행 → `빨강 12 / 25` 같은 줄 계산을 `goalLine`, `storyLines`로 빼서 테스트 (`src/view/storyLines.ts`)
- **씬 시작 데이터로 분기**: `init(data)`에서 `mode`를 보고 `TimeAttackMode` 또는 `StoryMode`를 만든다. 나머지 게임 진행은 `GameMode` 인터페이스 하나로 같다 (`src/scenes/GameScene.ts`)

### W3-12 해금 + 저장
- **결과 → 저장 규칙도 순수 함수로**: `applyModeResult(save, result, stageCount)`가 모드에 따라 최고 점수·해금·별을 갱신한 새 저장 데이터를 돌려준다. 10번을 깨도 11번이 열리지 않게 상한도 여기서 (`src/storage/progress.ts`)
- **순서가 중요한 곳**: 저장 데이터(registry)를 먼저 갱신한 뒤 결과 화면으로 간다. 결과 화면이 그 값을 보고 [다음 스테이지]를 보일지 정하기 때문이다. 실제 저장소 쓰기는 기다리지 않는다 (`GameScene.finish`)

### W3-13 Android 앱 시험 빌드
- **Capacitor는 껍데기**: 웹 빌드(`dist/`)를 Android 앱 안의 WebView에 담는다. `MainActivity`(BridgeActivity)가 WebView를 띄우고 `https://localhost`로 앱 안 파일을 보여 준다. 그래서 `fetch('/stages/story.json')`도 그대로 동작한다 (`capacitor.config.ts`, `android/app/src/main/java/com/ddooby/pang/MainActivity.java`)
- **sync = 복사 + 설정 갱신**: `cap sync`가 `dist/`를 `android/app/src/main/assets/public`에 복사하고 플러그인 Gradle 설정을 갱신한다. 복사본은 산출물이라 커밋하지 않는다 (`package.json`의 `android:sync`, `android/.gitignore`)
- **Gradle·JDK·SDK**: Gradle(+ Android Gradle Plugin)이 빌드 도구, JDK는 그걸 돌리는 Java(여기선 21), SDK는 Android API와 빌드 도구. `compileSdk`(컴파일 기준 API 36) / `targetSdk`(동작을 맞추는 API 36) / `minSdk`(설치 가능한 최저 API 24) (`android/variables.gradle`, `android/gradle/wrapper/gradle-wrapper.properties`)
- **앱 ID와 서명은 바꾸면 다른 앱**: 디버그 APK는 `~/.android/debug.keystore`로 자동 서명된다. 스토어 배포용은 따로 만든 release 키로 서명해야 하고, 앱 ID(`com.ddooby.pang`)나 서명 키가 바뀌면 기존 앱 위에 업데이트로 설치되지 않는다 (PLAN 7.3)

### W4-01 점수 팝업 + 특수 발동 흔들림
- **트윈은 대상을 지우지 않는다**: 떠오르며 사라진 글자도 화면에 남아 쌓인다. 마지막 단계의 `onComplete`에서 `destroy()`한다 (`src/view/fx/FxDirector.ts` `playScore`)
- **clamp(가두기)**: 글자 폭의 절반을 알아야 해서, 만든 뒤 `text.width × 커지는 배율`로 [보드 왼쪽 + 반폭, 오른쪽 − 반폭] 안에 x를 가둔다. 계산은 순수 함수로 빼서 테스트 (`src/view/fx/scorePopup.ts`)
- **이벤트에 위치 담기**: core의 `score` 이벤트가 `at`(팝업 위치)을 함께 주므로 view는 계산 없이 그 칸에 띄우기만 한다 (`src/core/engine.ts`, `BoardViewHooks.onScore`)
- **흔들림 겹침 규칙**: `camera.shake(시간, 세기, force=false)`는 이미 흔들리는 중이면 새 요청을 무시한다. 그래서 호출 순서(연쇄 match → 특수 activate)가 곧 우선순위다. 종류별 세기는 `FX.special.shake` (`src/view/fx/specialFx.ts`)
- **칸별 카운터**: 같은 칸에 팝업이 떠 있는 수를 `Map`으로 세어 그만큼 위로 띄우고, 사라질 때 줄인다 (`FxDirector`)

### W4-02 효과음 + 음소거
- **오디오 로드·캐시**: `this.load.audio(key, url)`로 읽으면 디코드되어 `cache.audio`에 남는다. 씬이 바뀌어도 게임 전체에서 쓴다. 실패한 파일은 캐시에 없으니 `cache.audio.exists(key)`로 확인하고 넘어간다 (`src/scenes/BootScene.ts`, `src/view/Sfx.ts`)
- **오디오 잠금 해제**: 브라우저는 사용자가 한 번 누르기 전까지 소리를 막는다(AudioContext가 suspended). Phaser가 첫 터치에서 풀어 준다
- **음 높이 = 재생 속도**: `rate` 1.5면 1.5배 빠르고 완전5도 높다. 반음 하나는 2^(1/12) ≈ 1.0595배. 연쇄 단계별 값은 `SOUND.matchRateByLevel` (`sfxRate`)
- **저장 데이터에 필드 추가하기**: 새 필드를 `defaultSave`에 넣고, `parseSave`가 "있고 타입이 맞을 때만" 읽게 하면 옛 저장값도 기본값으로 채워져 `version`을 올리지 않아도 된다 (`src/storage/progress.ts` `settings.muted`, `setMuted`)
- **예약 반영되는 값**: WebAudio 볼륨은 다음 처리 주기에 바뀌어서 `sound.mute`를 바로 다시 읽으면 옛값이 나온다. 판단에 쓰는 음소거 상태는 따로 들고 있는다 (`Sfx.ts`)
- **CC0 에셋**: 출처 표시 의무는 없지만 어디서 왔는지 `public/audio/CREDITS.md`에 남겨 두면 나중에 바꾸기 쉽다

### W4-03 힌트
- **무입력 타이머를 상태 기계로**: 매 프레임 "지금 입력할 수 있나(ready)"를 넘기고, ready가 아니면 잰 시간을 0으로 버린다. 이 하나로 재생 중·게임 끝·자동 플레이를 다 처리하고, 입력 이벤트는 `reset()`만 부른다. Phaser 없이 테스트한다 (`src/view/hintTimer.ts`, `GameScene.updateHint`)
- **무한 반복 트윈 끄기**: `repeat: -1` 트윈은 스스로 끝나지 않는다. `killTweensOf(대상)`으로 멈춘 뒤 크기를 직접 원래 값으로 돌려놓는다. 멈춘 그 크기로 남기 때문이다 (`BlockSprite.setHint`)
- **사라졌을 수 있는 대상**: 힌트를 끄는 사이 블록이 터졌을 수 있으니 id로 다시 찾고 없으면 건너뛴다 (`sprites.get(id)?.`, `BoardView.hideHint`)
- **위치는 안 건드린다**: 크기만 바꾸므로 DEV 화면 ↔ 게임 상태 위치 대조가 깨지지 않는다

### W4-04 일시정지
- **씬 위에 씬 띄우기**: `scene.launch('Pause')`는 다른 씬을 끄지 않고 하나 더 띄운다. `scene.pause()`는 그 씬의 update·트윈·타이머·입력을 멈추고 그리기는 계속한다(멈춘 화면이 보인다). `resume`은 멈춘 자리부터 이어간다. 그래서 연쇄 재생 중에도 멈췄다 이어진다 (`GameScene.requestPause`, `src/scenes/PauseScene.ts`)
- **그리는 순서와 입력 삼키기**: 씬은 `main.ts`의 배열 순서대로 그려지므로 Pause를 Game 뒤에 둔다. 덮개에 `setInteractive`를 걸면 위 씬이 입력을 먼저 받아 아래 게임에 닿지 않는다
- **리스너는 직접 뗀다**: `document`와 `scene.events`에 단 리스너는 씬이 끝나도 자동으로 사라지지 않는다. 다시하기를 반복하면 쌓이므로 `events.once('shutdown')`에서 같은 함수 참조로 뗀다 (`visibilitychange`)
- **화면이 가려질 때**: `document.visibilitychange` + `document.hidden`. Phaser도 같은 이벤트로 게임 루프를 재우고 깨우므로, 우리는 돌아왔을 때 바로 이어지지 않게 창만 띄운다
- **공통 컴포넌트로 묶기**: 동그란 아이콘 버튼이 세 곳(스피커, ❚❚, [←])이 되어 `RoundButton`으로 묶고 아이콘 그리는 함수만 넘긴다. 크림 판도 `drawCreamPanel`로 결과·일시정지가 같이 쓴다 (`src/view/ui/RoundButton.ts`, `src/view/ui/Panel.ts`)

### W4-07 Android 앱 설정
- **적응형 아이콘**: Android 8 이상은 앞면(투명 + 그림)과 뒷면(단색) 두 장을 108dp 캔버스에 겹치고, 런처가 원·둥근 사각형 등으로 잘라 가운데 72dp만 보여 준다. 그래서 중요한 그림은 가운데에 둔다. `mipmap-anydpi-v26/ic_launcher.xml`이 두 장을 묶고, 옛 기기는 `mipmap-*dpi/ic_launcher.png` 한 장짜리를 쓴다 (`assets/app-icon/`, `src/dev/appIcon.ts`, `android/app/src/main/res/mipmap-*`)
- **같은 그림 재사용**: 아이콘을 따로 그리지 않고 게임 블록을 그리는 함수(`drawBlockOnCanvas`, `src/view/textures.ts`)로 1024px 캔버스에 그린다. DEV 전용 `?icon` 페이지는 배포 빌드에서 tree-shake로 빠진다
- **screenOrientation**: Activity 단위 설정. 시스템 회전 설정과 상관없이 세로로 고정한다 (Android 16은 600dp 이상 큰 화면에서 이 값을 무시할 수 있다) (`android/app/src/main/AndroidManifest.xml`)
- **뒤로 가기 버튼**: `@capacitor/app`의 `App.addListener('backButton')`을 등록하면 WebView 기본 동작(뒤로·종료)이 꺼지고 앱이 정한다. 웹에서는 `Capacitor.isNativePlatform()`으로 건너뛴다. "지금 무엇을 할지"는 순수 함수 `backAction`으로 판단해 테스트하고, 실행(씬 호출)은 `backButton.ts`가 한다. 일시정지는 ❚❚와 같은 `GameScene.requestPause`, 계속은 [계속]과 같은 `PauseScene.resumeGame` 경로를 탄다 (`src/scenes/backAction.ts`, `src/scenes/backButton.ts`, `tests/scenes/backAction.test.ts`)
- **edge-to-edge와 안전 영역**: targetSdk 35 이상 앱은 Android 15부터 화면이 상태바·내비바 밑까지 그려지는 게 강제된다. Capacitor 8 SystemBars는 페이지가 뜬 뒤 `index.html`의 viewport에 `viewport-fit=cover`가 있는지 읽는다(우리는 있다). 있고 **기기의 WebView가 140 이상**이면 바 밑까지 그리게 두고 inset을 CSS `env(safe-area-inset-*)`로 넘긴다. 그러면 `index.html`의 `#game` padding이 노치·홈 바를 피한다. WebView가 140 미만이면(에뮬레이터 API 34는 113, API 36은 133) 바 크기만큼 native padding을 줘서 막는다. 어느 쪽이든 게임은 바와 겹치지 않는다 (`node_modules/@capacitor/android/.../SystemBars.java`의 `shouldPassthroughInsets`, `index.html`)
- **시작 화면(Android 12+)**: 테마의 `windowSplashScreenBackground`(배경색) + 앱 아이콘이 자동으로 뜨고, 끝나면 `postSplashScreenTheme`로 바뀐다. 예전 splash.png 11장은 지웠다 (`android/app/src/main/res/values/styles.xml`, `values/splash.xml`)
- **줄바꿈 정규화**: `.gitattributes`의 `*.bat text eol=crlf`는 git 안에는 LF로, 작업 폴더에는 CRLF로 둔다. Windows에서 `gradlew.bat`가 깨지지 않게 한다 (`git ls-files --eol`로 확인)

### W4-08 앱 전용 저장소
- **SharedPreferences와 WebView localStorage**: localStorage는 WebView(Chromium) 데이터 폴더에 있어서 저장 공간이 모자라거나 WebView 데이터가 초기화되면 날아갈 수 있다. `@capacitor/preferences`는 Android `SharedPreferences`(앱 전용 XML `shared_prefs/CapacitorStorage.xml`)라 앱을 지울 때까지 남는다. 같은 키(`ddooby-pang/save`)를 쓰고, Preferences가 비어 있을 때만 localStorage 값을 한 번 옮긴다
- **플랫폼에 따라 구현 고르기**: 저장 규칙(`SaveStorage` 인터페이스)은 하나, 구현은 둘. `Capacitor.isNativePlatform()`이 참이면 Preferences, 아니면 localStorage. 다른 씬은 어느 쪽인지 모른다 (`src/scenes/BootScene.ts`)
- **비동기 저장 순서 보장**: `pending = pending.then(write)` 사슬로 앞 쓰기가 끝난 뒤 다음 쓰기를 시작한다. 각 쓰기에 `catch`를 달아 한 번 실패해도 사슬이 끊기지 않는다. 그래서 결과 저장 직후 음소거를 눌러도 나중 값이 남는다
- **의존성 주입으로 테스트**: storage는 Capacitor를 import하지 않고 `PreferencesLike`·`KeyValueStore` 모양만 받는다. 진짜는 BootScene이 넣고, 테스트는 Map으로 만든 가짜와 늦게 끝나는 가짜를 넣어 순서와 실패를 재현한다 (`src/storage/progress.ts`, `tests/storage/preferencesStorage.test.ts`)

### W4-23 블록 몸통 그림
- **이미지 로드 → 캔버스 합성 → 텍스처**: BootScene `preload`가 PNG 7장을 `this.load.image`로 읽어 두면, `ensureTextures`가 `scene.textures.get(key).getSourceImage()`로 원본 `<img>`를 꺼내 캔버스 텍스처에 `drawImage`로 몸통을 그리고 그 위에 얼굴을 코드로 그린다. 블록 21장(7색 × 3표정)은 시작할 때 한 번만 구워 스프라이트가 공유한다 (`src/scenes/BootScene.ts`, `src/view/theme/textures.ts`)
- **폴백**: 로드에 실패한 파일은 Phaser 텍스처 목록에 생기지 않는다. 그래서 `textures.exists(key)`가 거짓이면 예전 코드 도형으로 굽는다. 그림책 배경(`StorybookBackground.ts`)과 같은 방식이다
- **그림마다 다른 실제 크기 맞추기**: 같은 512px 캔버스여도 마름모·삼각형은 차지하는 면적이 작다. 알파(투명도)로 모양 범위를 재 보고 색마다 몸통 배율·얼굴 위치를 그림 경로 옆(`DECOR.blockArt`, `src/config.ts`)에 둔다. 숫자를 코드 곳곳에 흩지 않고 한 곳에서 고친다. 폴백 분기는 가짜 scene·캔버스로 테스트한다 (`tests/view/blockArt.test.ts`)
- **이미지 줄여 넣기**: 원본(512px)은 `assets/block-src/`에 두고, 게임에는 `sips -Z 256`으로 줄인 사본만 `public/blocks/`에 넣는다. 텍스처가 160px이라 그보다 조금 큰 크기면 충분하고 내려받는 양이 준다 (`public/blocks/CREDITS.md`)

### W4-26 마지막 스테이지 별 표시
- **저장 값의 한계를 읽는 쪽에서 메우기**: `unlocked`는 스테이지 수를 넘지 않게 막혀 있어서, 마지막을 깨도 "20번이 열렸다"와 "20번을 깼다"가 같은 값이다. 저장 형식을 바꾸는 대신 이미 저장되는 `bestStars`를 함께 보면 구분된다 (`nodeStates`의 세 번째 인자, `src/view/mapLayout.ts`)
- **기본값 인자로 호출 쪽 유지**: `bestStars = {}`를 기본값으로 두어 기존 호출·테스트가 그대로 돈다. 상태 판정은 "아래 번호이거나 별이 있으면 완료 → 열린 번호면 지금 할 곳 → 아니면 잠김" 순서
- **모든 곳이 한 값을 어떻게 읽는지 확인하기**: 지도 처음 위치(`mapFocus`)는 `unlocked`를 count로 잘라 마지막 노드를 가운데 두므로 그대로 둬도 된다. 숨쉬기·튀어나오기는 'current'일 때만 도니 전부 깼을 땐 저절로 꺼진다 (`src/scenes/StageMapScene.ts`)
- **표 테스트로 경계 고정**: 마지막을 깬 저장 / 중간까지 깬 저장 / 별 없이 열린 마지막을 따로 확인한다 (`tests/view/mapLayout.test.ts`)

### W4-27 스토리 30스테이지, 한 판 1.5배
- **시뮬로 난이도 맞추기 (자동 탐색)**: 이동을 1.5배로 늘린 뒤 목표 점수·모을 개수에 같은 배율 k를 곱하고, 1000판 클리어율이 목표(1~20은 예전 클리어율, 21~30은 정한 곡선)에 가장 가까운 k를 이분 탐색으로 찾았다. 클리어율은 k가 커질수록 줄어드는(단조) 값이라 이분 탐색이 통한다. 별 2·3 기준은 "별 ≥2·≥3 비율이 예전과 같아지는 100 단위 점수"로 골랐다. 탐색 스크립트는 일회용이라 커밋하지 않고, 결과 숫자만 `story.json`에 넣었다 (PLAN 6.19 결과 표, `scripts/sim/stageSim.ts`)
- **저장 마이그레이션 없이 이어가기**: 저장 형식(version 1)은 그대로 두고, 읽은 뒤 스테이지 수를 알게 되는 BootScene에서 `continueUnlock`으로 "별이 있는 가장 높은 번호 + 1"까지 연다. 이미 있는 값(`bestStars`)에서 다시 계산할 수 있는 상태는 형식을 바꾸지 않고 읽을 때 맞추면 된다. 바뀔 게 없으면 같은 객체를 돌려줘서 쓸데없이 저장하지 않는다 (`src/storage/progress.ts`, `src/scenes/BootScene.ts`, `tests/storage/progress.test.ts`)

### V2-W1-01 특수 블록 조합 core
- **이벤트를 독립 step으로 나누는 이유**: `BoardView.play`는 한 step 안의 이벤트를 `Promise.all`로 동시에 시작한다. 조합 준비 연출(모이기·이름 팝업)이 제거보다 먼저 끝나야 하므로 `combo` 이벤트를 혼자 있는 step으로 두었다. core는 시간을 모르고 "순서"만 정한다 (`src/core/engine.ts`, `src/view/BoardView.ts`)
- **판별 유니언에 새 종류 추가하기**: `GameEvent`·`Trigger`에 `combo`를 넣으면 TypeScript가 `switch`에서 빠진 분기를 오류로 알려 준다(TS2366). 새 이벤트를 받는 곳을 놓치지 않는 장치다 (`src/core/types.ts`, `src/view/BoardView.ts`)
- **`satisfies Record<ComboKind, …>`**: 설정 객체가 8가지 조합 키를 모두 갖는지 컴파일 때 검사하면서 값의 구체 타입은 유지한다 (`src/config.ts`의 `COMBO`)
- **BFS 연쇄 발동**: `chainActivate`의 `activated`(이미 터진 칸, 다시 안 터짐)와 `depth`(차례) 인자로 조합한 두 블록은 빼고 범위 안 특수 블록만 차례 1부터 퍼뜨린다 (`src/core/specials.ts`)
- **규칙이 바뀌면 "가능한 수"도 같이**: 특수 블록 둘 스왑이 유효해졌으니 `isValidSwap`도 그 쌍을 가능한 수로 센다. 안 그러면 조합만 남은 보드를 "수 없음"으로 보고 셔플해 버린다 (`src/core/moves.ts`)

### V2-W1-02 특수 블록 조합 연출
- **연출 시간표를 순수 함수로**: 언제 무엇을 터뜨릴지(`comboPrepMs`, `comboBlast`, `comboCenter`)를 Phaser 없이 계산하면 가상 시계 테스트가 쉽다 (`src/view/fx/comboTimeline.ts`)
- **await로 step 순서 지키기**: `runSteps`가 step마다 기다리므로 조합 준비 Promise가 끝나기 전엔 다음 step(제거)이 시작되지 않는다 (`src/view/BoardView.ts`)
- **가짜 scene으로 실제 경로 테스트**: 트윈·delayedCall을 가상 시계로 흘려 `BoardView.play`를 그대로 돌리고, "일부러 기다리지 않게" 바꿨을 때 테스트가 실패하는지 확인했다 (mutation 확인) (`tests/view/boardViewCombo.test.ts`)
- **훅으로 역할 나누기**: 보드 연출은 view, 소리는 scene이 `BoardViewHooks.onComboName`·`onComboBlast`로 받는다
- **트윈을 Promise로**: `tween.ts`로 감싸 `await` 가능한 연출을 만든다
- **소리 합성**: 무료 소리가 없을 때 짧은 효과음을 스크립트로 만든다 (`scripts/make-combo-sound.py` → ogg + m4a)

### V2-W2-07 테마 선택
- **설정 기본값 정규화**: 저장에 `theme`이 없거나 모르는 값이면 `storybook`. 저장 버전을 올리지 않고 필드를 늘리는 방법 (`src/storage/progress.ts`, `src/data/themeIds.ts`)
- **의존 방향 지키기**: 저장 코드가 view를 import하지 않도록 테마 ID 목록만 `data`로 뺐다 (`src/data/themeIds.ts` ↔ `src/view/theme/themes.ts`)
- **텍스처 키에 테마 ID 넣기**: 같은 블록이라도 테마마다 다른 키로 구워 캐시가 섞이지 않게 한다. 그림 로드 실패 시 도형 폴백 (`src/view/theme/textures.ts`)
- **그림 순서 ↔ 게임 색 번호 매핑**: 그림 파일은 빨·주·노·초·파·보, 게임 색 번호는 빨·노·초·파·보·주라 목록에서 맞춰 준다 (`themes.ts`)
- **입력 상태 기계**: 고르기 창 `open → picking → closed`로 먼저 온 입력 하나만 받는다. 늦게 끝난 트윈 콜백이 닫힌 창을 다시 건드리지 않게 (`src/view/themePickerGate.ts`, `ThemePicker.ts`). 메뉴 버튼은 잠금 하나를 공유 (`MenuScene.ts`)

### V2-W2-01 장애물 층·layout 파서
- **1차원 배열에 층 겹치기**: `cells`와 같은 index의 `layers` 배열로 칸마다 장애물을 둔다. 없으면 v0.1과 똑같이 동작 (`src/core/types.ts`, `board.ts`)
- **문자 그리드 파싱과 위치 있는 오류**: `layout` 문자열을 칸으로 풀고 `story[0].layout[1][2]`처럼 어디가 틀렸는지 알려 준다. 목표 개수 상한도 데이터로 검증 (`src/data/stageSchema.ts`)
- **결정성 유지**: 분기를 넣어도 장애물이 없을 때는 RNG 호출 순서가 그대로여야 같은 seed가 같은 보드를 만든다 (`board.ts`, `gravity.ts`, `moves.ts`)
- **고정 칸으로 나뉜 구간 처리**: 얼음벽이 있는 열은 구간마다 떨어뜨리고 채운다 (`src/core/gravity.ts`)
- **입구에서 막기**: 힌트(`isValidSwap`)와 실제 스왑(`resolveSwap`)이 같은 조건(`isMovable`)을 써야 어긋나지 않는다 (`moves.ts`, `engine.ts`)
- **DEV 전용 코드를 배포에서 빼기**: `import.meta.env.DEV` 분기 안의 동적 `import()`는 배포 번들에 들어가지 않는다 (`BootScene.ts`, `src/dev/obstacleStage.ts`)

### V2-W2-02 잠금
- **고정 칸으로 나눈 열 구간과 생성 지점**: 잠긴 블록·얼음벽 아래 구간은 위에서 블록을 받을 수 없어 구간 맨 위가 새 블록 생성 지점(`spawnTop`) (`src/core/gravity.ts`)
- **제거하지 않는 피해를 이벤트로**: 잠금 해제는 블록을 지우지 않고 칸 상태만 바꾸므로 `remove`가 아니라 `obstacle` 이벤트로 알린다 (`src/core/engine.ts`, `types.ts`)
- **RNG 소비 순서 지키기**: 구간 처리를 넣어도 리필이 RNG를 쓰는 칸 순서를 그대로 두어 장애물 없는 판은 v0.1과 결과가 같다 (`gravity.ts` refill)
- **특수 생성 칸 다시 고르기**: 생성 칸이 잠겼으면 잠기지 않은 칸 중에서 고른다 (`src/core/specials.ts` `unlockedSpecialPosition`)

### V2-W2-03 얼음벽
- **이웃 칸 탐색**: 상하좌우 오프셋으로 매치로 지워진 블록 옆의 얼음을 찾는다 (`src/core/engine.ts`)
- **Set으로 step당 한 번**: 여러 이유로 같은 칸이 걸려도 한 번만 깎는다
- **층의 불변 갱신**: `layers.slice()`로 복사해 바꾼다 (core 상태 불변 규칙)
- **고정 칸이 사라지면 구간 병합**: 얼음이 깨진 칸은 같은 resolve의 낙하에서 더는 고정 칸이 아니다 (`gravity.ts`)

### V2-W2-04 젤리·장애물 미션
- **칸에 붙는 층과 블록 상태 구분**: 젤리는 칸에 붙어 블록이 떨어져도 그 자리에 남는다. 블록이 "제거"될 때만 깎이고 잠금 해제는 제거가 아니다 (`src/core/engine.ts` `runCascades`)
- **누적으로 미션 진행 세기**: 매 수의 `clearedObstacles`를 더해 "자물쇠 N개 풀기" 같은 미션을 판정. 젤리 미션은 처음 젤리 칸 수가 목표 (`src/modes/StoryMode.ts`)
- **문구를 순수 함수로**: 미션 카드·패널 글자를 Phaser 없이 테스트 (`src/view/storyLines.ts`, `missionCardLines.ts`)
- **봇 측정의 한계**: 첫 힌트만 두는 봇은 구석 젤리를 잘 못 지운다. 젤리 스테이지의 시뮬 클리어율은 낮게 나올 수 있다 (`scripts/sim/`)

### V2-W2-05 장애물 그림·연출
- **캔버스로 텍스처 굽기**: 자물쇠·얼음·젤리를 코드로 그려 텍스처로 만든다. 그림을 바꿀 때 이 파일만 고친다 (`src/view/theme/obstacleArt.ts`)
- **칸 위치를 키로 하는 오버레이**: 젤리·얼음은 블록 아래, 자물쇠는 위 (`src/view/ObstacleView.ts`)
- **원인별 연출 시각**: 장애물마다 그것을 맞힌 매치 제거·특수 발동 시각을 찾아 그때 반응 (`src/view/obstacleState.ts` `obstacleDelay`)
- **트윈 재입력**: 진행 중인 흔들림을 끊고 고정 좌표(칸 중심)로 되돌린 뒤 다시 흔들어야 누적해 밀리지 않는다 (`BoardView.ts` `shakeLocked`)
- **순수 함수로 view↔board 대조**: 장애물 종류·겹수 비교 (`diffObstacles`)

### V2-W2-09 우주·바다 블록 모양
- **색 + 모양 이중 부호화**: 작은 화면에서는 색만으로 구분하기 어렵다. 색마다 다른 실루엣을 주면 한눈에 구분되고 색약에도 유리하다 (`public/themes/space|ocean/block-0~5.png`)
- **그림마다 배치 값**: 모양이 달라 얼굴 크기·위치를 블록별로 둔다. 치우친 모양은 `faceDx`로 가로 이동, 없는 테마는 `?? 0`으로 예전 결과 유지 (`src/view/theme/themes.ts`, `textures.ts`)
- **파일 순서 ↔ 게임 색 번호 매핑**: 그림 파일은 빨·주·노·초·파·보, 게임 색은 빨·노·초·파·보·주라 `byColor`가 순서를 바꿔 잇는다 (`themes.ts`)

### V2-W3-01 Supabase 스키마·권한
- **RLS(행 단위 보안)**: 정책이 "어느 행을 볼·쓸 수 있는지"를 정한다. `auth.uid()`로 로그인한 사용자를 알아낸다 (`supabase/migrations/20261106150000_v2_w3_01_schema_rls.sql`)
- **GRANT + RLS 두 겹**: 테이블 권한을 모두 걷고 필요한 것만 준 뒤 RLS로 행을 거른다. 하나를 실수해도 다른 하나가 막는다
- **익명 로그인도 authenticated 역할**: 익명 사용자도 로그인 사용자로 취급되므로 정책을 그 기준으로 짠다
- **클라이언트는 공개 키만**: publishable key는 브라우저에 공개돼도 되고, 보안은 RLS·서버 검증이 맡는다. 점수 쓰기는 서버 함수(service role)만
- **마이그레이션으로 스키마 관리**: SQL 파일을 저장소에 두고 `supabase db push --remote`로 올린다. CLI 3은 기본 대상이 로컬이라 `--remote`가 필요하다
- **열 단위 권한**: `stage_attempts`는 `id`·`created_at`을 클라이언트가 못 정하게 열만 골라 INSERT를 준다

### V2-W3-02 익명 로그인·닉네임
- **익명 로그인**: 가입 화면 없이 `signInAnonymously()`로 계정을 만들고 세션을 브라우저에 둔다. 실패·오프라인이면 조용히 넘어가고 `online` 이벤트 때 다시 시도한다. 게임은 기다리지 않는다 (`src/online/account.ts` `createAccount`, `BootScene`의 `void ensureAccount()`)
- **의존성 주입으로 네트워크 테스트**: supabase-js를 직접 부르지 않고 `OnlineBackend` 인터페이스를 받아, 테스트는 가짜 백엔드로 세션 있음·오프라인·실패 후 재시도를 재현한다 (`src/online/client.ts`, `tests/online/account.test.ts`)
- **클라이언트·서버가 같은 규칙 파일**: `nicknameRules.ts`는 import를 금칙어 목록 하나로 제한하고, rolldown으로 묶어 Deno 함수가 같은 코드를 쓴다. 커밋본과 다시 묶은 결과가 다르면 CI가 실패한다 (`scripts/server-shared/build.ts`)
- **금칙어: 포함 + 예외 자리 덮기**: 숫자를 빼고(`시1발`→`시발`) 포함 검사를 하되, 그 자리가 `시발점`·`해보지` 같은 예외 말 안에 덮여 있을 때만 봐준다. 예외 말을 지우는 방식은 `개새끼고양이`에서 구멍이 생긴다. 사칭은 접두 일치 (`src/online/nicknameRules.ts` `containsBannedWord`, `bannedWords.ts`)
- **Edge Function과 권한**: 함수가 사용자 토큰을 `auth.getUser`로 확인한 뒤 service role로 `profiles`를 쓴다. `UPDATE … WHERE nickname IS NULL`로 한 번만 정하게 하고, `(nickname, tag)` unique 충돌이면 태그를 다시 뽑는다 (`supabase/functions/set-nickname/handler.ts`)
- **CORS는 인증이 아니다**: 허용 출처만 브라우저 응답을 읽게 할 뿐, 토큰 검사는 따로 한다
- **캔버스 위 HTML 입력**: Phaser에는 글자 입력이 없어 `<input>`을 덮는다. 한글 조합 중 Enter(`isComposing`)는 제출하지 않는다. 씬이 끝나면 DOM·리스너·타이머를 지운다 (`src/view/NicknamePrompt.ts`, `nicknamePromptState.ts` `shouldSubmitOnEnter`)
- **배포 게이트**: 아직 점수 제출이 없어 창이 랭킹 등록으로 오해될 수 있으므로 `import.meta.env.DEV && ?ranking`일 때만 연결. 빌드에서 이 분기는 통째로 빠진다 (`ResultScene.askNickname`)

### V3-01 나만의 목소리: 녹음 경로
- **마이크 권한과 해제**: `getUserMedia`가 준 스트림은 트랙마다 `stop()`해야 마이크가 꺼진다. 종료·취소·오류가 모두 한 정리 함수를 거치게 해서 빠뜨리는 경로를 없앤다 (`src/voice/recorder.ts` `shutDown`)
- **늦게 온 응답 버리기**: 권한 창이 떠 있는 동안 취소할 수 있다. 상태를 녹음마다 따로 두고, 이미 끝난 녹음에 온 스트림은 바로 끈다 (`startRecording`)
- **이벤트 순서**: `MediaRecorder.stop()` 뒤에 마지막 조각이 오고 그다음 `stop` 이벤트가 온다. 성공 여부는 그 뒤에 정한다
- **형식을 고정하지 않기**: 브라우저마다 녹음 형식이 다르다. 녹음한 브라우저가 다시 읽을 수 있으면 되므로 기본 형식을 쓰고, 재 보니 짧아지는 mp4 고정은 버렸다
- **재생 실패 때 기본값으로**: 사용자 음성 재생이 실패하면 같은 호출 안에서 기본 음성을 낸다 (`src/view/Sfx.ts` `play`)
- **가짜 장치로 테스트하기**: 브라우저 API를 인자로 받아 Node에서 가짜 recorder와 가짜 시간으로 경합 순서를 재현한다 (`tests/voice/recorder.test.ts`)

### V3-02 나만의 목소리: 녹음과 음질 보정
- **RMS와 최대 진폭**: RMS는 들리는 크기, 최대 진폭은 찌그러짐의 한계다. 목표 RMS까지 키우되 최대 진폭 0.9와 8배를 넘지 않는다 (`src/voice/process.ts`)
- **순위로 기준 잡기**: 가장 큰 구간을 기준으로 하면 "탁" 하는 잡음 하나가 기준을 올려 작은 말소리가 잘린다. 다섯 번째로 큰 구간을 쓰면 짧은 잡음에 흔들리지 않는다 (`referenceRank`)
- **재 보고 고치기**: 녹음이 짧은 이유를 추측하지 않고 첫 데이터 도착 시각과 디코딩 길이를 쟀다. 시작은 첫 데이터부터 세고, 끝은 0.1초 더 받는다 (`src/voice/recorder.ts`)
- **타이머는 하나만**: 첫 소리 기한 → 3초 상한 → 끝소리 여유 → 종료 기한이 타이머 하나를 이어 쓴다. 남은 타이머가 다음 단계에 끼어들지 않는다
- **Page Visibility API**: 다른 탭이나 앱으로 가면 `visibilitychange`로 알고 마이크를 끈다

### V3-03 나만의 목소리: 기기 저장과 복원
- **IndexedDB 트랜잭션**: 요청의 `success`는 아직 저장된 것이 아니다. 용량이 부족하면 그 뒤에 `abort`가 온다. `complete`만 성공으로 본다 (`src/storage/voiceStore.ts`)
- **시간 초과는 중단으로**: 3초가 지났다고 실패로 정하면 늦게 저장된 것과 어긋난다. `abort()`를 부르고 이벤트로 결과를 정한다 (`run`)
- **Promise 꼬리 잇기**: 모든 작업을 앞 작업 뒤에 이어 부른 순서대로 처리한다. 저장 직후 삭제해도 순서가 바뀌지 않는다 (`src/scenes/customVoices.ts` `enqueue`)
- **"비어 있음"과 "못 읽음"은 다르다**: 못 읽었는데 기본값으로 보면 꺼 둔 목소리가 나온다. 못 읽으면 `null`로 두고 다음에 다시 읽는다
- **subarray와 slice**: `subarray`는 원본 버퍼를 함께 쓰므로 그대로 저장하면 잘라 낸 소리까지 저장된다. `slice`로 복사한다

### V3-04 나만의 목소리: 연쇄 효과음·문구
- **판정 하나로 소리와 글자 맞추기**: "이 단계에 내 목소리가 있나"를 재생 캐시의 키 하나로 정하고 소리·문구가 같이 쓴다. 저장소 상태를 따로 읽으면 둘이 어긋날 수 있다 (`src/view/Sfx.ts` `hasCustomVoice`)
- **소리를 먼저 내고 결과로 문구 고르기**: 녹음 재생이 실패하면 그 자리에서 기본 음성으로 바뀐다. 소리를 낸 결과로 문구를 정해야 글자도 기존 문구가 된다 (`Sfx.playChain`, `src/scenes/GameScene.ts` `playChain`)
- **sound.play와 sound.add**: `play`는 한 번 내고 알아서 치우는 소리라 도중에 손댈 수 없다. 줄여 멈추려면 `add`로 만든 객체를 들고 있다가 `complete`·`stop`·`destroy`로 수명을 직접 관리한다 (`startVoice`)
- **트윈으로 볼륨 줄이기와 정리**: 씬을 멈추면(`scene.pause`) 트윈은 멈추지만 소리는 계속 난다. 줄이는 중에 `pause`·`shutdown`이 오면 바로 치우고, 정리 함수는 한 번만 돌게 막는다 (`fadeOutVoice`)
- **상한 있는 연출 단계와 상한 없는 연쇄 수**: 파티클·흔들림은 5단계에서 멈추고 문구 숫자("6-Combo!")는 계속 오른다. 두 값을 나눠 넘긴다 (`src/view/fx/fxLevels.ts` `cascadeToLevel`, `chainLevel`, `fxLevel`)
- **가짜 씬으로 Phaser 의존 코드 시험하기**: `cache`·`sound.add`·`tweens`·`events`를 흉내 낸 객체로 경합 순서를 재현한다 (`tests/view/sfx.test.ts`)

### V3-05 나만의 목소리: 설정 화면
- **화면 상태를 순수 클래스로 나누기**: 녹음·저장 흐름은 Phaser 없는 `VoiceEditor`가 맡고, 브라우저·저장소·재생·음악은 인자로 받는다. 씬은 받은 `view`를 그리기만 한다 (`src/scenes/voiceEditor.ts`, `src/scenes/VoiceScene.ts`)
- **늦게 온 비동기 결과 버리기, 쓰기는 한 번에 하나**: 녹음·미리 듣기마다 차례 번호를 올리고 지난 번호의 결과는 무시한다. 저장·삭제 중에는 다른 쓰기를 받지 않는다 (`voiceEditor.ts`)
- **"저장됨"과 "지금 쓰임"을 따로 보기**: 저장소에 clip이 있어도 적용에 실패하거나 재생 실패로 캐시에서 빠질 수 있다. 화면·메뉴의 "사용 중"은 재생 캐시(`hasCustomVoice`)로만 센다 (`slotStatuses`, `src/view/Sfx.ts`)
- **조용한 구간마다 음악을 한 번만 되돌리기**: 녹음·미리 듣기 동안 배경 음악을 멈추고, 재생 끝을 Promise로 받아 구간마다 한 번 되돌린다 (`quiet`/`restore`)
- **AudioContext 상태와 resume 실패**: `suspended`면 `resume()`을 기다리고, 거절되거나 여전히 `running`이 아니면 재생하지 않고 바로 끝낸다. 그러지 않으면 `onended`가 오지 않아 음악이 멈춘 채 남는다 (`src/scenes/webAudioPlayer.ts`)
- **버튼 판정**: `pointerdown`·`pointerup` 짝을 같은 포인터 id와 `downTime`으로 맞추고, `touchcancel`(`wasCanceled`)은 버린다. 다른 곳에서 끌어와 떼면 눌리지 않는다 (`src/view/ui/pressGuard.ts`, `Button.ts` `onTap`)
- **다시 그린 직후 입력 막기(재무장)와 위험한 버튼 자리**: 화면이 바뀌면 같은 자리에 다른 버튼이 생겨 두 번째 탭이 그것을 누른다. 바뀐 뒤 `rearmMs` 동안 시작한 누르기를 받지 않고, [삭제]는 다른 단계 버튼과 겹치지 않는 곳에 둔다 (`screenKey`, `src/config.ts` `VOICE_SCREEN`)
- **Android WebView 마이크 권한**: Manifest의 `RECORD_AUDIO`와, `getUserMedia` 때 런타임 권한을 묻는 Capacitor `BridgeWebChromeClient.onPermissionRequest`. 마이크는 선택 기능이라 `uses-feature ... required="false"` (`android/app/src/main/AndroidManifest.xml`)
- **공용 가짜 장치**: 가짜 MediaRecorder·저장소를 한 파일에 모아 여러 테스트가 같이 쓴다 (`tests/helpers/voiceFakes.ts`)

### V2-W5-02 스토리 별 랭킹
- **쓰기는 함수로만 (security definer)**: 표에는 SELECT 권한만 주고, 쓰기는 `auth.uid()`만 쓰는 DB 함수가 한다. 사용자 ID를 인자로 받지 않으니 남의 행을 쓸 길이 없다. `search_path = ''`와 PUBLIC 실행 권한 회수가 짝이다 (`supabase/migrations/20261116120000_v2_w5_02_story_stars.sql`)
- **멱등한 동기화**: 매번 전체 별을 보내고 서버가 `on conflict ... where 기존 < 새 값`으로 높은 값만 남긴다. 실패·중복·순서 뒤바뀜을 따로 처리하지 않아도 결과가 같다
- **먼저 전부 검사, 그다음 쓰기**: 입력이 하나라도 어긋나면 예외로 전체를 되돌린다 (부분 성공 없음)
- **공동 순위와 나열 순번**: `rank()`는 별만으로(공동 순위), `row_number()`는 별·도달 시각·ID로(TOP 50·내 주변 자르기). 둘을 섞으면 동점이 깨진다 (`story_ranking`)
- **시간 제한은 호출 시점부터**: 줄 세운 작업은 대기 시간도 제한에 넣어야 "최대 5초"가 지켜진다. `Promise.race`식 제한은 작업을 멈추지 못하므로, 만료된 작업이 뒤늦게 요청을 보내지 않게 단계마다 만료를 확인한다 (`src/online/storyStars.ts`)
- **응답의 주인 확인**: 요청한 계정과 응답을 받을 때의 계정이 다르면 버린다. 캐시도 계정별로 둔다
- **주입형 클라이언트**: scenes는 인터페이스만 알고 `main.ts`가 online 구현을 꽂는다. 의존 방향을 지키고 테스트·가짜 응답(`?fakeranking`)을 쉽게 한다 (`src/scenes/rankingClient.ts`, `storyStarsSync.ts`)
- **탭별 요청 token**: 탭을 바꾸거나 새로고침할 때마다 번호를 올려, 늦게 온 옛 응답을 그리지 않는다 (`src/scenes/RankingScene.ts`)
- **독립 리뷰가 잡은 것**: 경합(대기 시간, 늦은 요청, 계정 교체)은 "정상 경로 테스트"로는 안 보인다. 가짜 시간으로 순서를 뒤집어 재현한다 (`tests/online/storyStars.test.ts` "Codex 리뷰 R1~R4 재검증")

### V2-W4-04 테마별 배경음악
- **표로 고르기 + 기본값 대체**: 테마 × 모드 곡을 `config.MUSIC.gameTracks` 표에 두고, 칸이 비면 기본 테마 곡을 쓴다. 테마를 더해도 코드는 그대로 (`src/scenes/musicRules.ts` `gameTrack`)
- **데이터와 파일의 일치를 테스트로**: 설정이 가리키는 곡마다 `.ogg`·`.m4a`가 실제로 있고, 안 쓰는 파일이 남지 않았는지 fs로 확인한다 (`tests/view/music.test.ts`)
- **필요한 것만 미리 읽기**: 첫 화면은 메뉴 곡만 기다리고, 지금 테마의 게임 곡 두 개만 뒤에서 읽는다. 8곡을 다 읽으면 모바일 데이터와 시작 시간이 늘어난다 (`MenuScene`, `StageMapScene`)
- **함께 올려야 하는 커밋**: 파일 이름이 바뀌는 변경은 파일과 코드를 같은 push로 올린다. 하나만 먼저 배포되면 그 사이 곡을 못 찾는다
- **오디오 루프 이음새**: 인코더가 넣는 앞 무음(AAC priming)은 메타데이터로 잘리지만, 원본 자체의 무음·첫 박 어택은 반복할 때 "톡" 소리가 될 수 있다. 길이를 원본과 샘플 단위로 비교해 확인 (`afinfo`, `decodeAudioData`)
- **라이선스 종류**: CC0는 표시 의무가 없고, CC-BY는 곡명·작가·출처·라이선스·변경 사실을 남겨야 한다. 다중 라이선스 곡은 쓸 라이선스를 골라 적는다 (`public/audio/CREDITS.md`)
- **큰 파일 push**: HTTP push가 400(RPC failed)이면 `git -c http.postBuffer=524288000 push`로 그 명령에만 버퍼를 늘린다

### V2-W4-01c 스토리 11~30 별 기준 완화
- **측정 봇과 사람의 차이 보정**: 11~30번 기준 봇(탐욕 봇)은 아이보다 강하다. 같은 분위수(95%)를 써도 사람에게는 더 어렵기 때문에, 봇이 강한 구간은 분위수를 더 낮게(50%·80%) 잡는다 (`public/stages/story.json`, `scripts/sim/stageSim.ts` `clearP50`·`clearP80`)
- **데이터만 바꾸는 변경**: 별 값은 core 규칙·seed 결과와 무관한 데이터라 클리어율 시뮬이 바뀌지 않는지(전후 같은 값)로 회귀를 확인한다

### V2-W4-01a Android 실기기 확인·내비게이션 바 겹침
- **edge-to-edge와 두 경로**: Android 15+(targetSdk 35 이상)는 앱이 바 밑까지 그려진다. Capacitor 8 SystemBars는 WebView 140 이상이면 바 크기를 CSS `env(safe-area-inset-*)`로 넘기고, 미만이면 앱 자체를 줄여(native padding) 그린다. 에뮬레이터(WebView 113·133)는 뒤쪽 경로라 실기기(148)에서 처음 드러났다
- **`clientHeight`는 padding을 포함한다**: Phaser Scale은 부모 크기로 캔버스를 만든다. 부모에 padding을 주면 캔버스가 그만큼 밀린다. 부모 요소 자체를 안전 영역 안에 두는(`position: fixed` + `top/bottom: env(...)`) 쪽이 맞다 (`index.html` `#game`)
- **CDP로 원격 측정**: `adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>` → `http://localhost:9333/json`의 WebSocket으로 `Runtime.evaluate`. 화면 안의 실제 값(inset, 요소 크기)을 숫자로 확인한다
- **디버그 APK vs 릴리스**: 디버그는 개발용 서명이라 USB로 바로 설치·디버깅되지만 스토어에는 못 올린다. 스토어용은 직접 만든 키로 서명한 릴리스 빌드

### V2-W4-02 스토리 플레이 기록 (stage_attempts)
- **보내고 잊기(fire-and-forget)**: 기록 전송을 기다리지 않고, 실패해도 버린다. 참고용 자료라 게임 진행이 우선이다 (`src/online/attempts.ts`, `GameScene.finish`)
- **시간 제한 래퍼**: `within(ms, fallback, work)`로 느린 네트워크도 5초 뒤에 포기한다 (`src/online/runs.ts`)
- **서버 기본값 열**: `user_id`(`auth.uid()`)·`id`·`created_at`은 보내지 않고 DB가 채운다. 열 단위 INSERT 권한으로 클라이언트가 못 정하게 막았다 (V2-W3-01)
- **저장 형식 확장의 하위 호환**: 옛 저장값에 없는 `story.attempts`는 `parseSave`가 `{}`로 채운다. version을 올리지 않고 읽는 쪽에서 기본값을 준다 (`src/storage/progress.ts`)
- **자료 오염 막기**: 개발 중 플레이·자동 플레이·시험 스테이지는 보내지 않는다 (`src/scenes/attemptLog.ts` `shouldLogAttempt`)

### V2-W4-01 스토리 1~30 재조정
- **시뮬레이션으로 난이도 맞추기**: 봇을 seed 1~1000으로 돌려 클리어율·점수 분포를 재고 데이터(이동·미션 양)를 고친다. 봇은 사람과 다르므로 절대값이 아니라 "판끼리의 상대 난이도"를 맞추는 도구다 (`scripts/sim/stageSim.ts`)
- **봇의 편향**: 왼쪽 위부터 첫 수를 두는 봇은 아래쪽 장애물을 거의 못 깬다. 측정 도구의 편향이 데이터 설계를 왜곡하지 않게 미션을 보는 봇을 따로 둔다 (`scripts/sim/greedyBot.ts`)
- **정보 누출 막기**: 탐욕 봇이 `resolveSwap` 결과 전체를 보면 앞으로 떨어질 블록(seed RNG)을 아는 셈이다. 첫 `refill` 이벤트 전까지만 세서 사람이 볼 수 있는 정보로 제한한다 (`seenBeforeRefill`)
- **분위수로 별 기준 정하기**: 클리어 판 점수의 70%·95% 지점(quantile)을 별 2·3 기준으로 쓴다
- **데이터 테스트로 설계 규칙 지키기**: 장애물 첫 등장 순서, 구간별 색 수, 이동 범위, 미션 수 ≤ 화면 줄 수를 테스트로 막는다 (`tests/data/storyStages.test.ts`)
- **화면 확인이 잡는 버그**: 미션 3개가 2줄 화면에 잘린 문제는 테스트·시뮬이 아니라 브라우저 확인에서 나왔다

### V2-W3-04 주간 랭킹
- **창 함수(window function)**: `row_number()`로 나열 순번, `rank()`로 공동 순위를 한 번에 계산한다. 같은 점수의 나열은 `updated_at`(먼저 도달) 순 (`supabase/migrations/20261108120000_v2_w3_04_weekly_ranking.sql`)
- **한 번의 호출로 여러 묶음**: TOP 50·내 위아래 5명·내 상태·주 키를 `section` 열로 나눠 한 결과에 담는다. 클라이언트는 `seq`로 합치고 중복을 없앤다 (`src/view/rankingRows.ts` `mergeRows`)
- **시간은 서버가 정한다**: 이번 주를 `now() at time zone 'Asia/Seoul'`의 ISO 주로 DB가 계산하고, 빈 주에도 메타 행으로 알려 준다. 기기 시계가 틀려도 주가 맞다 (리뷰에서 빈 주만 기기 시각을 쓰던 구멍을 찾아 고침)
- **security invoker 함수와 노출 범위**: 호출자 권한으로 읽고 user_id는 내보내지 않는다. 내 줄은 `auth.uid()`와 비교한 `is_me`로만 구분
- **늦은 응답 버리기**: 요청마다 token을 올리고 응답 때 비교해, [새로고침]을 연달아 누르거나 화면을 떠난 뒤 온 옛 응답을 무시한다 (`src/scenes/RankingScene.ts`)
- **의존 방향을 지키는 타입 검사**: view는 online을 import하지 않아 타입이 두 곳에 있다. scenes에서 서로 대입 가능한지 컴파일 때 확인해 어긋나면 빌드가 실패한다 (`src/scenes/rankingClient.ts`)
- **상태를 먼저 고르고 그리기**: 응답 → `selectView`(offline·error·empty·list)를 순수 함수로 정한 뒤 화면은 그 상태만 그린다

### V2-W3-03 경쟁 점수 서버 검증
- **서버가 seed를 정한다**: `start-run`이 seed와 run을 발급하고, 제출 때는 run에 저장된 seed로 다시 돌린다. 클라이언트 seed를 믿지 않는다 (`supabase/functions/start-run/handler.ts`)
- **같은 코드를 두 곳에서**: 리플레이·판정을 `src/replay/`에 두고 rolldown으로 묶어 서버 함수가 그대로 쓴다. 묶은 코드의 sha256 앞 12자가 `CORE_VERSION`이 되어, 규칙이 바뀌면 버전이 달라져 옛 클라이언트를 거부한다 (`scripts/server-shared/build.ts`, `src/replay/coreVersion.ts`)
- **입력 기록**: 실제로 처리한 스왑만 `{from, to, t}`로 남긴다. t는 일시정지를 뺀 게임 시간 (`src/view/moveLog.ts`, `GameScene.trySwap`)
- **멱등과 한 번만 쓰기**: 제출 내용의 해시를 `where submission_hash is null`로 한 번만 저장하고, 같은 해시면 저장된 결과를 돌려준다. 주간 최고 기록 함수는 "이 run이 지금 최고 기록인가"로 답해 몇 번 불러도 같다 (리뷰에서 동시 재제출로 응답이 갈리는 문제를 찾아 고침) (`submit-score/handler.ts`, `supabase/migrations/20261107120000_v2_w3_03_weekly_best.sql`)
- **저장하지 않는 거부**: 58초 미만 제출은 시각 때문의 거부라 저장하지 않는다. 저장하면 같은 내용의 정상 재시도까지 막힌다 (`src/replay/judge.ts` `shouldStore`)
- **upsert 조건부 갱신**: `on conflict … do update … where excluded.best_score > best_score`로 더 높을 때만 바꾼다. 행 잠금 뒤 비교해 동시 제출에도 최고만 남는다
- **ISO 주차와 시간대**: KST 날짜의 ISO 8601 주차(목요일이 속한 해). 연말에 해가 바뀔 수 있다 (`src/replay/weekKey.ts`)
- **기다리지 않는 온라인**: run 발급은 최대 2.5초만 기다리고, 제출은 결과 화면과 병렬로 진행한다. 실패해도 로컬 기록은 남는다 (`src/scenes/startTimeAttack.ts`, `ResultScene`)

### V2-W2-08 랭킹 서버 PoC (core 공유·시간 판정)
- **리플레이 검증**: 서버는 클라이언트 점수를 믿지 않고 seed + 수 기록으로 게임을 다시 돌려 점수를 계산한다. 순수 core라 가능하다 (`scripts/server-poc/replay.ts`)
- **같은 코드를 두 런타임에서**: Node(Vitest)와 Deno에서 같은 결과인지 대조. Deno는 확장자 없는 import를 기본으로 못 읽어 번들(rolldown)로 한 파일을 만든다 (`scripts/server-poc/deno/compare.ts`)
- **번들 해시를 버전으로**: 점수에 쓰이는 코드만 남은 번들의 sha256 → 규칙이 바뀔 때만 버전이 바뀐다 (PLAN 5.8)
- **점수로 못 막는 조작은 규칙으로**: 시각을 모두 0으로 바꿔도 점수는 같다. 그래서 시각 범위·간격·좌표를 따로 검사한다 (`scripts/server-poc/validate.ts` `validateMoves`)
- **멱등 재제출**: 제출 내용을 정규화 JSON sha256으로 저장해 같은 내용이면 이전 결과 반환, 다르면 거부. 형식 검사를 해시보다 먼저 해야 잘못된 입력에서 예외가 안 난다 (`judgeSubmission`)
- **게임 시간 vs 벽시계**: 일시정지는 게임 시간만 멈춘다. 그래서 서버 벽시계는 하한(58초)만 엄격하고 상한은 넉넉하게(30분) 둔다
