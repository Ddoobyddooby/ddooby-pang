# V3-03 기기 저장과 복원 계획

> 실행: `claude-2` 탭, Task 1 → 2 → 3. 테스트를 먼저 쓴다. `claude-1`이 V3-02를 동시에 진행한다.

**목표:** 네 단계 목소리와 사용 설정을 기기에 저장하고, 다시 실행해도 오프라인에서 그대로 재생되게 한다. 실패하면 직전 상태를 지킨다.

**구조:** `src/storage/voiceStore.ts`가 IndexedDB를 읽고 쓴다. `src/scenes/customVoices.ts`가 저장이 끝난 뒤에만 재생 캐시를 바꾼다. 게임 진행 저장(`progress.ts`)은 그대로 둔다.

**기준 문서:** `SPEC.md` V3-A2(저장 실패)·A4·A5·A6, `docs/PLAN.md` "v0.3 나만의 목소리 구현안" 3번

## 공통 제약

- 저장 내용은 보정이 끝난 `VoiceClip`이다. 녹음을 서버·분석 로그·콘솔에 보내지 않는다. `src/online/`을 import하지 않는다.
- 저장이 늦거나 실패해도 게임 시작을 막지 않는다. 기존 진행 저장의 키와 형식은 바꾸지 않는다.
- 새 패키지는 넣지 않는다. `src/storage/`는 `window`를 만지지 않고 `BootScene`이 `indexedDB`를 넘긴다 (접근만으로 예외가 날 수 있으니 `localStorage`처럼 감싼다).
- V3-02가 고치는 `src/config.ts`, `src/voice/recorder.ts`, `src/dev/voicePreview.ts`는 건드리지 않는다. DB 이름 같은 저장 상수는 `voiceStore.ts`에 둔다.
- `src/voice/clip.ts`는 [V3-02 계획](2026-12-22-v3-02-voice-quality.md) "공통 제약"의 코드를 한 글자도 바꾸지 않고 만든다.

## 특히 볼 것

1. 다시 녹음한 것을 저장하다 용량이 부족함 → 먼저 저장한 목소리가 남고 계속 들린다. (Task 1·2)
2. 저장 직후 삭제를 누름 → 누른 순서대로 처리되어 삭제된 상태로 끝난다. (Task 2)
3. 앱을 켜자마자 저장함 → 늦게 끝난 불러오기가 새 목소리를 덮지 않는다. (Task 2)
4. 네 개 중 하나만 손상됨 → 나머지 셋은 그대로 나온다. (Task 1)
5. 시크릿 모드처럼 IndexedDB가 없거나 열리지 않음 → 기본 음성으로 게임이 된다. (Task 1·2)

---

### Task 1: 저장소

**파일:** 생성 `src/voice/clip.ts`, `src/storage/voiceStore.ts`, `tests/storage/voiceStore.test.ts`

```ts
export interface VoiceData {
  enabled: boolean;
  clips: Partial<Record<VoiceSlot, VoiceClip>>;
  /** 저장돼 있지만 읽을 수 없는 단계 (화면 안내용) */
  broken: VoiceSlot[];
}
export interface VoiceStore {
  /** 예외를 던지지 않는다. 비어 있으면 { enabled: true, clips: {}, broken: [] }, 읽지 못하면 null */
  load(): Promise<VoiceData | null>;
  /** 아래는 모두 트랜잭션이 끝났으면 true, 실패하면 false (예외 없음, 직전 저장 유지) */
  save(slot: VoiceSlot, clip: VoiceClip): Promise<boolean>;
  remove(slot: VoiceSlot): Promise<boolean>;
  removeAll(): Promise<boolean>;
  setEnabled(enabled: boolean): Promise<boolean>;
}
/** 저장된 값 하나를 검사한다. 형식이 다르면 null */
export function parseClip(raw: unknown): VoiceClip | null;
export class IndexedDbVoiceStore implements VoiceStore {
  constructor(factory: IDBFactory | undefined);
}
```

- DB `ddooby-pang-voice` 버전 1, 저장소 `voices`(키 = `VoiceSlot`, 값 = `{ version: 1, sampleRate, samples }`)와 `settings`(키 `enabled`).
- 성공은 요청의 `success`가 아니라 트랜잭션의 `complete`로 정한다. `abort`·`error`는 실패다.
- `open`이 `blocked`이거나 3초 안에 끝나지 않으면 실패로 본다. 늦게 열린 연결은 닫는다.
- 트랜잭션도 3초 안에 끝나지 않으면 `abort()`를 부르고, 결과는 그 뒤에 오는 `abort`나 `complete` 이벤트로 정한다. 시간만 보고 실패로 정하지 않는다 (늦게 저장되면 저장소와 재생이 어긋난다).
- `enabled`는 값이 없거나 `true`일 때만 켜짐이다. 손상된 값은 꺼짐으로 읽는다.
- 요청 도중 예외가 나면 트랜잭션을 `abort`한다. 일부만 지워지거나 일부만 읽힌 결과를 내보내지 않는다.
- `removeAll`은 한 트랜잭션에서 네 단계를 지우고 `enabled`는 유지한다.
- `parseClip`: `version` 1, `sampleRate` 8000~96000 정수, `samples`는 `Float32Array`, 길이 1 ~ `sampleRate × 6` (V3-02에서 첫 소리를 기다린 최대 2초와 녹음 3초가 모두 남는 경우까지), 모든 값이 유한하고 절댓값 1 이하. 저장 전에도 같은 검사를 한다.
- 저장할 때 `samples.slice()`로 복사해 잘라 낸 앞뒤 소리가 원본 배열과 함께 저장되지 않게 한다.
- 손상된 값은 지우지 않고 `broken`으로 알린다.

- [ ] **1-1.** `parseClip` 테스트: 정상 1건과 위 조건을 하나씩 어긴 값, `null`, 문자열. 저장소 테스트: `factory` 없음, `open` 예외·`error`·`blocked`·무응답 → `load`는 `null`, 쓰기는 `false`. 전체 삭제·읽기 도중 예외 → `abort` 호출, `false`·`null`. 큰 배열의 `subarray` 저장 → 저장된 버퍼 크기가 그 구간과 같음. 최소한의 가짜 `IDBFactory`로 `complete`면 `true`, 요청 `success` 뒤 `abort`면 `false`를 확인한다. 실제 읽고 쓰기는 Task 3의 브라우저에서 본다.
- [ ] **1-2.** 실패 확인 → 구현 → 통과. 커밋 `[feat] V3-03 목소리 저장소 (IndexedDB)`

### Task 2: 저장과 재생 연결

**파일:** 생성 `src/scenes/customVoices.ts`, `tests/scenes/customVoices.test.ts` · 수정 `src/scenes/BootScene.ts`

```ts
export class CustomVoices {
  /** apply: 재생 캐시를 바꾼다. null이면 기본 음성. 실패하면 false */
  constructor(store: VoiceStore, apply: (slot: VoiceSlot, clip: VoiceClip | null) => boolean);
  load(): Promise<void>;
  /** 저장된 상태를 읽었는지. false면 저장·삭제·끄기를 할 수 없다 */
  get ready(): boolean;
  get enabled(): boolean;
  get broken(): readonly VoiceSlot[];
  clip(slot: VoiceSlot): VoiceClip | null;
  save(slot: VoiceSlot, clip: VoiceClip): Promise<boolean>;
  remove(slot: VoiceSlot): Promise<boolean>;
  removeAll(): Promise<boolean>;
  setEnabled(enabled: boolean): Promise<boolean>;
}
export function putCustomVoices(registry: Phaser.Data.DataManager, voices: CustomVoices): void;
export function getCustomVoices(registry: Phaser.Data.DataManager): CustomVoices | undefined;
```

- `load`를 포함한 모든 작업은 부른 순서대로 하나씩 처리한다.
- `load`가 `null`이면 아무것도 적용하지 않는다. 다음 작업 때 먼저 다시 읽고, 그래도 `null`이면 그 작업은 `false`다 (꺼 둔 목소리가 갑자기 나오지 않게).
- `save`는 부른 순간의 소리를 복사해 두고, `clip()`은 복사본을 준다.
- 저장은 됐는데 `apply`가 실패하거나 예외를 던지면 `save`는 `true`다. 그 단계는 `apply(slot, null)`로 옛 소리를 지우고 `broken`에 넣는다. 다른 단계와 다음 작업은 계속한다.
- 저장소가 `true`를 준 뒤에만 메모리 상태와 재생 캐시를 바꾼다. `false`면 둘 다 그대로다.
- 사용을 끄면 네 단계 모두 `apply(slot, null)`이고 녹음은 남는다. 꺼진 동안 저장하면 저장만 하고 적용하지 않는다. 다시 켜면 남아 있는 녹음을 적용한다.
- 저장에 성공하거나 삭제하면 그 단계를 `broken`에서 뺀다.
- `BootScene`: `apply`는 `game.sound`의 `context`로 `toAudioBuffer`를 만들어 `setCustomVoice`를 부른다. `context`가 없거나 예외가 나면 `false`다. `null`(지우기)은 `context` 없이도 된다. `void voices.load()`로 부르고 시작 화면은 기다리지 않는다.
- `MenuScene`에 들어올 때마다 기다리지 않고 `load()`를 다시 부른다. 이미 읽었으면 아무 일도 하지 않고, 시작 때 실패했으면 다시 읽는다.
- DEV에서만 `window.__voices`로 `CustomVoices`를 연다 (`Music`의 `__music`과 같은 방식).

- [ ] **2-1.** 가짜 저장소로 테스트한다.

| 테스트 | 기대 |
|---|---|
| 두 단계만 저장된 상태로 `load` | 두 단계만 적용 |
| `save` 성공 / 실패 | 새 목소리 적용 / 먼저 있던 목소리 유지, `apply` 추가 호출 0회 |
| `load`가 늦는 동안 `save` | 최종은 새 목소리 |
| `save` 직후 `remove`, `remove` 직후 `save` | 부른 순서대로 마지막 상태 |
| 앞 작업이 실패 | 다음 작업은 계속 처리 |
| 끄기 → 다시 만들고 `load` / 켜기 | 적용 0개, `clip`은 남음 / 남은 녹음 적용 |
| 끈 상태에서 `save` | 저장됨, 적용 안 됨 |
| `remove` / `removeAll` 성공, 실패 | 한 단계 / 네 단계 기본값, 실패면 그대로 |
| 끄기·켜기 저장 실패 | `enabled`와 적용 상태 그대로 |
| 첫 `load`가 `null`, 저장된 상태는 꺼짐 + A → `save(B)` | 다시 읽은 뒤 저장, 꺼진 상태라 적용 0개 |
| `load`가 계속 `null` | `ready`는 `false`, 모든 쓰기 `false`, 적용 0개 |
| A 재생 중 B 저장 성공, `apply(B)`만 `false` / 예외 | `true`, 그 단계는 기본 음성이고 `broken`, 다른 단계 유지 |
| A 저장 → 끄기 → 전체 삭제 → B 저장(다른 단계) → 켜기를 기다리지 않고 호출 | 꺼진 동안 적용 0개, 최종 B만. 전체 삭제만 실패하면 A와 B |
| `save` 직후 입력 배열 변경, `clip()` 결과 변경 | 저장·메모리 값 불변 |
| `broken` 단계 | 적용 안 됨, 나머지는 적용, 새로 저장하면 `broken`에서 빠짐 |

- [ ] **2-2.** 실패 확인 → 구현 → 통과. 커밋 `[feat] V3-03 저장한 목소리 불러오기와 적용`

### Task 3: Android 백업 제외와 확인

**파일:** 생성 `android/app/src/main/res/xml/backup_rules.xml`, `android/app/src/main/res/xml/data_extraction_rules.xml` · 수정 `android/app/src/main/AndroidManifest.xml`

- `application`에 `android:fullBackupContent="@xml/backup_rules"`와 `android:dataExtractionRules="@xml/data_extraction_rules"`를 넣는다. `allowBackup="true"`는 유지한다.
- 두 파일 모두 `<exclude domain="root" path="app_webview/Default/IndexedDB" />` 하나만 둔다. `data_extraction_rules.xml`은 `cloud-backup`과 `device-transfer` 양쪽에 넣는다. 문법은 구현 전에 Android 공식 문서로 확인한다.
- 진행 저장(SharedPreferences)과 로그인 정보(WebView localStorage)는 지금처럼 백업된다.

- [ ] **3-1.** 구현한다. 커밋 `[feat] V3-03 Android 백업에서 녹음 제외`
- [ ] **3-2.** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` 통과
- [ ] **3-3.** 브라우저(390×844, 5175). 합성음(사인파) `VoiceClip`을 `window.__voices`로 저장해 확인한다

| 확인 | 기대 |
|---|---|
| `voice1`·`voice3`만 저장 → 새로고침 → 경쟁·스토리 | 2·4연쇄는 사용자 음성, 3연쇄는 기본 음성 |
| 새로고침 뒤 Offline으로 플레이 | 같음 |
| 교체 → 새로고침 / 하나 삭제 → 새로고침 / 전체 삭제 → 새로고침 | 새 소리 / 그 단계만 기본 / 모두 기본 |
| 끄기 → 새로고침 → 켜기 | 기본 음성 유지 / 저장한 소리 복귀 |
| 한 단계의 값을 개발자 도구로 망가뜨림 | 그 단계만 기본, `broken`에 표시, 콘솔 오류 0 |
| CDP로 저장 용량을 줄여 저장 실패 | `false`, 먼저 있던 소리 유지 |
| `indexedDB`를 막은 상태로 시작 | 메뉴와 게임 정상, 기본 음성 |
| 저장 전후 진행 저장값(`localStorage`)과 네트워크 | 저장값 같음, 녹음을 보내는 요청 0건 |

이 PC에는 JDK 21이 없어 APK 빌드와 실제 백업 제외는 확인하지 못한다. 폴더 경로를 포함해 V3-06에서 확인한다.

## 두 태스크 합치기

- main에는 V3-02를 먼저 반영하고, V3-03을 그 위로 rebase한다. rebase 전에 두 브랜치의 `src/voice/clip.ts`가 같은지 `git rev-parse <브랜치>:src/voice/clip.ts`로 대조한다.
- rebase한 뒤 `claude-2`가 `tests/voice/clipRoundTrip.test.ts`를 넣는다. 44100Hz와 48000Hz 합성음, 무음 없는 5초 소리를 `processVoice` → `parseClip`에 통과시켜 거절되지 않고 샘플·길이·`sampleRate`가 같은지 본다. 커밋 `[test] V3-03 보정 결과 저장 왕복`.
- 넣지 않은 제안: `?voice` 창의 직접 적용과 늦은 복원의 경합. 개발용 임시 창이고 V3-05에서 `CustomVoices`를 쓰는 정식 화면으로 바뀐다.
