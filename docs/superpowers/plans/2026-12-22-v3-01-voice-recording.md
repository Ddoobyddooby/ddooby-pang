# V3-01 녹음 경로 구현 계획

> 실행: `claude-1` 탭이 Task 1 → 2 → 3 순서로 직접 구현한다. 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**목표:** 한 단계 녹음 → 미리 듣기 → 2연쇄 재생까지 메모리 안에서 이어지는 경로를 만들고, 실패해도 기본 음성으로 게임이 계속되게 한다.

**구조:** 마이크는 새 `src/voice/recorder.ts`만 다룬다. 브라우저 API를 인자로 받아 Node에서 가짜로 시험한다. 재생은 `Sfx`가 사용자 음성 키를 먼저 고르고 없거나 실패하면 기본 키로 돌아간다. 화면은 DEV `?voice` 창뿐이다.

**기술:** TypeScript, MediaRecorder, Web Audio, Phaser 3.90, Vitest (새 패키지 없음)

**기준 문서:** `SPEC.md` "v0.3 나만의 목소리"(A1·A3·A6), `docs/PLAN.md` "v0.3 나만의 목소리 구현안" 1·2·4번

## 공통 제약

- 녹음 상한 3초. 값은 `src/config.ts`의 `VOICE`에 둔다.
- 녹음 버튼을 누를 때만 권한을 요청한다. 정상 종료·취소·오류 어느 경로든 모든 트랙을 `stop()`한다.
- `src/voice/`는 Phaser와 다른 게임 계층을 import하지 않는다. `core`·`modes`·`replay`·`online`은 고치지 않는다.
- 녹음 데이터는 메모리에만 둔다. 네트워크·저장소·콘솔 로그에 내보내지 않는다.
- main push는 웹 배포로 이어진다. 새 화면은 `import.meta.env.DEV` 분기 안에서 동적 import하고 `dist/`에 들어가지 않아야 한다.
- 이번에 하지 않는 것: 무음 제거·음량 보정·화면 이탈 처리(V3-02), 저장(V3-03), 3~5연쇄·페이드·Combo 문구(V3-04), 메뉴 버튼·Android 권한(V3-05).

## 특히 볼 것

1. 권한 창이 떠 있는 동안 취소한 뒤 허용함 → 늦게 온 스트림을 바로 끄고 녹음하지 않는다. (Task 1)
2. 녹음 도중 마이크가 뽑히거나 recorder 오류가 남 → 트랙을 끄고 결과를 한 번만 돌려준다. (Task 1)
3. 녹음 데이터가 0바이트 → 성공이 아니라 `empty` 오류다. (Task 1)
4. 사용자 음성 재생이 예외를 던짐 → 같은 순간 기본 음성이 나오고 게임은 계속된다. (Task 2)
5. 다시 녹음하다 취소·실패함 → 먼저 적용한 음성이 그대로 남는다. (Task 3, 브라우저 확인)

---

### Task 1: 녹음기

**파일:** 생성 `src/voice/recorder.ts`, `tests/voice/recorder.test.ts` · 수정 `src/config.ts`, `eslint.config.js`

**만드는 것:**

```ts
// config.ts
export const VOICE = {
  maxMs: 3000,
  mimeTypes: ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'],
} as const;

// recorder.ts
export type RecordError = 'unsupported' | 'denied' | 'no-device' | 'empty' | 'failed';
export type RecordOutcome =
  | { kind: 'recorded'; blob: Blob }
  | { kind: 'cancelled' }
  | { kind: 'error'; error: RecordError };
export interface RecorderDeps {
  mediaDevices: Pick<MediaDevices, 'getUserMedia'> | undefined;
  Recorder: typeof MediaRecorder | undefined;
}
export interface Recording {
  stop(): void;
  cancel(): void;
  /** reject하지 않는다. 결과는 한 번만 */
  done: Promise<RecordOutcome>;
}
export function pickMimeType(
  candidates: readonly string[],
  isSupported: (type: string) => boolean,
): string | undefined;
export function startRecording(
  deps: RecorderDeps,
  opts: { maxMs: number; mimeTypes: readonly string[]; onStart?: () => void },
): Recording;
export function decodeVoice(
  context: Pick<BaseAudioContext, 'decodeAudioData'>,
  blob: Blob,
): Promise<AudioBuffer | null>;
```

동작 규칙:

- `pickMimeType`은 지원하는 첫 후보, 없으면 `undefined`(브라우저 기본 형식으로 녹음). mp4를 먼저 두는 이유는 Safari다. Chrome에서 mp4 녹음이 디코딩되는지는 Task 3에서 확인하고, 실기기는 V3-06에서 본다.
- 오류 대응: `NotAllowedError`·`SecurityError` → `denied`, `NotFoundError` → `no-device`, 그 밖 → `failed`. `mediaDevices`나 `Recorder`가 없으면 `unsupported`(HTTPS가 아닌 주소 포함).
- `onStart`는 `recorder.start()` 뒤 한 번 부르고, 상한 타이머도 그때 시작한다. 권한을 기다린 시간은 3초에 넣지 않는다.
- 권한을 기다리는 중의 `stop()`은 `cancel()`과 같다. `cancel()`은 `done`을 바로 끝낸다. 끝난 뒤의 `stop()`·`cancel()`은 아무 일도 하지 않는다.
- 종료 요청은 한 번만 한다. 성공·`empty`는 recorder의 `stop` 이벤트 뒤에 정한다 (마지막 조각이 `stop()` 뒤에 온다).
- `done`이 정해지기 전에는 취소가 우선이다. 중지 요청 뒤라도 `cancel()`하면 바로 `cancelled`이고 늦은 데이터는 버린다.
- 녹음 중 트랙이 `ended`가 되거나 `recorder.stop()`이 예외를 던지면 부분 녹음을 버리고 `failed`로 끝낸다.
- 녹음마다 상태를 따로 가진다. 앞 녹음의 늦은 권한 응답이 다음 녹음의 트랙·타이머를 건드리지 않는다.
- `decodeVoice`는 실패하면 `null`이다.
- `eslint.config.js`: `src/voice/**/*.ts`에서 `phaser`, `@capacitor/*`, `core·modes·data·storage·online·replay·view·scenes·config` import를 막는다 (`src/online/**` 블록과 같은 방식).

- [ ] **1-1.** `tests/voice/recorder.test.ts`를 쓴다. 가짜 `Recorder`는 이벤트를 직접 일으키고, 시간은 `vi.useFakeTimers()`로 돌린다.

| 테스트 | 기대 |
|---|---|
| 형식 선택: 첫 후보 지원 / 둘째만 지원 / 모두 미지원 | 첫 후보 / 둘째 / `undefined`이고 녹음은 시작됨 |
| `mediaDevices` 없음, `Recorder` 없음 | 각각 `{ kind: 'error', error: 'unsupported' }`, `getUserMedia` 호출 0회 |
| `NotAllowedError` / `NotFoundError` / 그 밖 | `denied` / `no-device` / `failed` |
| 녹음 뒤 `stop()` | `recorded`, 받은 조각이 모두 담긴 blob, 모든 트랙 `stop` 1회 |
| 2999ms / 3000ms | 녹음 중 / 자동 종료되어 `recorded` |
| 권한을 5초 뒤 허용 | 허용 뒤부터 3000ms 녹음 |
| 녹음 중 `cancel()` | `cancelled`, 트랙 정지, 타이머 0개 |
| 권한 대기 중 `cancel()` 뒤 허용 | `cancelled`, 늦은 스트림 트랙 정지, recorder 생성 0회 |
| recorder 생성자 예외 / `start()` 예외 / `error` 이벤트 | `failed`, 트랙 정지, 타이머 0개 |
| `error` 뒤 `stop` 이벤트, `stop()` 두 번 | 결과는 처음 하나, 예외 없음 |
| 데이터 0바이트 | `{ kind: 'error', error: 'empty' }`, 트랙 정지 |
| A 권한 대기 중 `stop()` → B 시작 → A 허용 / A 거부 | A는 바로 `cancelled`, `onStart` 0회, 미처리 예외 0건. A 트랙만 정지, B의 트랙·타이머 유지 |
| 허용 직후 같은 호출 스택에서 `cancel()` | `cancelled`, 트랙 정지, 녹음 시작 0회 |
| 수동 중지와 3000ms 타이머가 같은 시각 (양쪽 순서) | `recorder.stop` 1회, 트랙별 정지 1회, 타이머 0개 |
| `stop()` 뒤 마지막 조각과 `stop` 이벤트가 따로 도착 | 이벤트 전에는 미확정, 마지막 조각까지 순서대로 포함 |
| `stop()` 뒤 이벤트 전에 `cancel()` | 바로 `cancelled`, `recorder.stop` 추가 호출 없음, 늦은 데이터 무시 |
| 트랙 `ended` 뒤 일부 데이터와 `stop` 도착 / `recorder.stop()` 예외 | `failed`, 남은 트랙 정지, 타이머 0개 |
| `decodeVoice` 성공 / 디코딩 실패 | 버퍼 / `null` |

- [ ] **1-2.** `npx vitest run tests/voice` → 모듈이 없어 실패
- [ ] **1-3.** `VOICE`, `recorder.ts`, ESLint 규칙을 구현한다
- [ ] **1-4.** `npx vitest run tests/voice && npm run lint` → 통과
- [ ] **1-5.** 커밋 `[feat] V3-01 녹음기: 형식 선택·권한 오류·마이크 해제`

### Task 2: 사용자 음성 재생과 기본 음성 전환

**파일:** 수정 `src/view/Sfx.ts`, `tests/view/sfx.test.ts`

**만드는 것:**

```ts
export type VoiceName = 'voice1' | 'voice2' | 'voice3' | 'voice4';
export const customVoiceKey = (name: VoiceName): string => `custom-${name}`;
/** buffer를 캐시에 넣는다. null이면 지워서 기본 음성으로 돌아간다 */
export function setCustomVoice(
  cache: Phaser.Cache.BaseCache,
  name: VoiceName,
  buffer: AudioBuffer | null,
): void;
```

- `Sfx.play`의 시그니처와 `GameScene`은 그대로다. `custom-<name>`이 캐시에 있으면 그 키를, 아니면 `sfx-<name>`을 쓴다.
- 사용자 키 재생이 예외를 던지거나 `false`를 돌려주면 그 키를 캐시에서 지우고 기본 키를 한 번 재생한다.
- 대체 재생은 `play`를 다시 부르지 않고 같은 호출 안에서 한다 (`minGapMs`에 막히지 않게). 기본 키까지 실패해도 예외를 밖으로 던지지 않는다.
- 기본 파일이 없어도 사용자 음성은 나온다. 음소거와 `minGapMs`는 두 키에 똑같이 적용한다. 볼륨은 `SOUND.effects[name].volume`이다.

- [ ] **2-1.** `tests/view/sfx.test.ts`에 가짜 scene(`sound.play`, `Map` 기반 `cache.audio`, `time.now`)으로 추가한다.

| 테스트 | 기대 |
|---|---|
| 사용자 음성 없음 | `sfx-voice1` 1회 |
| `voice1`만 등록 | `voice1`은 `custom-voice1`만 1회, `voice2`는 `sfx-voice2` |
| 재생이 예외 / `false` | `custom-voice1` 뒤 `sfx-voice1`, 다음 재생부터 `sfx-voice1`만 |
| 다시 등록 / `null` 등록 | 새 버퍼로 교체 / `sfx-voice1` |
| 음소거 | 재생 0회 |
| 60ms 안에 두 번 | 재생 1회 |
| 기본 파일 없이 사용자 음성만 있음 | `custom-voice1` 1회 |
| 사용자 키 실패 → 기본 키 성공, 이어서 59ms / 60ms 뒤 재생 | 같은 호출에서 기본 키 1회 / 추가 0회 / 기본 키 1회. `voice2`의 사용자 음성은 유지 |
| 사용자 키 실패 뒤 기본 키 없음 / `false` / 예외 | 기본 키 호출 0회 / 1회 / 1회, 예외 전파 없음, 다음 `match`와 `voice2` 재생 가능 |

- [ ] **2-2.** `npx vitest run tests/view/sfx.test.ts` → 새 테스트 실패
- [ ] **2-3.** 구현한다. `setMuted`는 모듈 상태이므로 테스트 뒤 `false`로 되돌린다
- [ ] **2-4.** 같은 명령 → 통과
- [ ] **2-5.** 커밋 `[feat] V3-01 사용자 음성 재생과 기본 음성 전환`

### Task 3: DEV `?voice` 창과 전체 연결

**파일:** 생성 `src/dev/voicePreview.ts` · 수정 `src/main.ts`

**쓰는 것:** Task 1의 `startRecording`·`decodeVoice`·`VOICE`, Task 2의 `setCustomVoice`

**만드는 것:** `export function openVoicePreview(game: Phaser.Game): void`

- `main.ts`에서 `?nickname`과 같은 방식(DEV 분기, READY 뒤 동적 import)으로 연다. 창은 `src/dev/nicknamePreview.ts`처럼 게임 위의 HTML이다.
- 버튼: 녹음, 중지, 취소, 미리 듣기, 2연쇄에 적용, 기본으로 되돌리기, 닫기. 상태 한 줄에 진행 시간과 `RecordError`별 한국어 안내를 보여 준다.
- 권한 대기·녹음·디코딩 중에는 녹음 버튼을 잠근다. 닫기는 진행 중인 녹음을 취소하고, 닫힌 뒤 도착한 디코딩 결과는 버린다.
- 디코딩은 `game.sound`의 `context`를 쓴다. `context`가 없으면 권한을 요청하기 전에 `unsupported`로 안내한다. 미리 듣기와 적용은 같은 `AudioBuffer`를 쓴다.
- 새 녹음이 디코딩까지 성공했을 때만 미리 듣기 버퍼를 바꾼다. 적용 버튼을 눌러야 `setCustomVoice(game.cache.audio, 'voice1', buffer)`를 부른다.
- 배경 음악이 녹음에 섞이지 않게 녹음 시작 때 `Music.of(game).play(null, 0)`, 어떤 결과로 끝나든 `play(musicFor('Menu'))`로 되돌린다.

- [ ] **3-1.** 구현한다
- [ ] **3-2.** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` 통과. `grep -rl voicePreview dist`와 창 안내 문구 검색 결과가 0건
- [ ] **3-3.** 브라우저(390×844, `http://localhost:5174/?voice`, 가짜 마이크)로 확인하고 `.playwright-mcp/v3-01/`에 캡처한다. Chromium 실행 옵션은 `--use-fake-device-for-media-stream`, 허용은 `--use-fake-ui-for-media-stream`이다

| 확인 | 기대 |
|---|---|
| 허용 → 녹음 → 3초 | 자동 종료, 미리 듣기 재생, 트랙 `readyState`가 `ended`. 녹음된 형식(`blob.type`)과 디코딩 성공 여부 기록 |
| 적용 → 닫기 → 경쟁과 스토리 각각 2연쇄 (한 단계에 그룹이 여럿인 경우 포함) | 단계당 사용자 음성 1회, 콘솔 오류 0. 로그만 보지 말고 `game.sound.play`의 키와 반환값 `true`로 확인 |
| 기본으로 되돌리기 뒤 2연쇄 / 새로고침 | 기본 음성만 / 기본 음성으로 복귀 |
| 창만 열기 / 권한 대기 중 녹음 연타 | 권한 요청 0회 / 1회 |
| 디코딩을 늦추고 창 닫기 / 디코딩 실패 | 적용한 음성 유지, 마이크는 이미 해제 / 안내 표시 |
| 배경음악을 끈 채 녹음 | 끝난 뒤에도 꺼져 있음 |
| 3연쇄, 1연쇄 | 3연쇄는 기본 음성, 1연쇄는 음성 없음 |
| 다시 녹음하다 취소 | 적용한 음성 유지, 음악 복귀 |
| 권한 거부 | 안내 표시, 게임 정상, 기본 음성 |
| 네트워크·브라우저 저장소·콘솔 | 녹음 데이터 0건 |

- [ ] **3-4.** 커밋 `[feat] V3-01 DEV ?voice 녹음·미리 듣기·2연쇄 연결`

`[sfx]` DEV 로그는 어느 키를 재생했는지 보이도록 실제 키를 찍는다.

## 완료 기준

자동 테스트와 위 브라우저 확인이 통과하고, 배포본에 새 화면이 없으며, `codex-main`과 `claude-review`의 듀얼 검증이 모두 통과한다. 실제 휴대폰의 녹음·소리는 V3-06에서 확인한다.
