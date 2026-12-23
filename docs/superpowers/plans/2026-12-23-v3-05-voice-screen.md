# V3-05 설정 화면 통합 계획

> 실행: `claude-1` 탭, Task 1 → 2 → 3 → 4. 테스트를 먼저 쓴다. 구현 지시 전에 codex-main에 테스트 전략을 받아 이 계획에 반영한다.

**목표:** 메인 메뉴 → "나만의 목소리" 화면에서 2·3·4·5연쇄 목소리를 하나씩 녹음 → 미리 듣기 → 다시 녹음·취소·저장하고, 저장하면 바로 게임에 적용된다. 사용 끄기, 단계별 삭제, 전체 삭제(확인 후)도 이 화면에서 한다. Android 앱에서도 마이크 권한을 받아 녹음한다.

**구조:** 녹음 흐름(녹음 → 보정 → 미리 듣기 → 저장)은 Phaser 없는 `src/scenes/voiceEditor.ts`가 맡고, 브라우저·저장소·음악은 인자로 받는다. `src/scenes/VoiceScene.ts`는 그 상태를 그리고 버튼을 연결만 한다. 녹음(`src/voice/recorder.ts`)·보정(`process.ts`)·저장(`customVoices.ts`)·재생 판정(`Sfx.ts`)은 V3-01~04 것을 그대로 쓴다.

**기준 문서:** `SPEC.md` "v0.3 나만의 목소리" V3-A1~A7, `docs/PLAN.md` "v0.3 나만의 목소리 구현안" 1~4번, V3-03 리뷰의 `ready` 조건(`docs/TASKS.md` V3-05 줄)

## 결정 (2026-12-23 사용자: 세 가지 모두 추천안)

1. **메뉴 버튼 자리.** 지금 메뉴는 스토리·경쟁·테마·랭킹 네 버튼이 세로로 있고, 기준 높이(1280)에서 랭킹 아래 남은 자리가 105px뿐이라 다섯 번째 버튼이 들어가지 않는다.
   - **안 A (추천):** 테마 줄을 둘로 나눠 [테마] [나만의 목소리]를 나란히 둔다 (각 폭 300). 목소리 버튼 아래 작은 글자에 "2개 사용 중"·"꺼짐"처럼 상태를 보여 준다. 랭킹은 그대로.
   - 안 B: 메뉴 오른쪽 위 스피커·음악 버튼 옆에 동그란 마이크 버튼. 자리는 쉽지만 아이가 찾기 어렵다.
2. **화면 그림.** 
   - **안 A (추천):** 랭킹·테마 고르기 창과 같은 기존 버튼·크림색 패널로 만든다. 새 그림이 없어 바로 구현할 수 있다.
   - 안 B: codex-design에 시안을 먼저 받고 골라서 만든다. 하루 이상 늦어진다.
3. **미리 듣기와 효과음 끄기.** 스피커 버튼으로 효과음을 꺼 두었어도 이 화면의 [미리 듣기]·[들어 보기]는 소리가 난다 (직접 누른 것이니까). **추천.** 아니면 꺼 두었을 때 "효과음이 꺼져 있어요" 안내만 띄운다.

결정: 1 안 A, 2 안 A, 3 추천(효과음을 꺼도 미리 듣기는 들림).

## 공통 제약

- 녹음은 [녹음]을 누를 때만 권한을 요청한다. 화면에 들어오는 것만으로 마이크를 켜지 않는다 (A1).
- 녹음을 서버·분석 로그·콘솔에 보내지 않는다. `src/online/`을 import하지 않는다. DEV 로그에도 소리 값을 찍지 않는다.
- 녹음·보정·저장 규칙은 바꾸지 않는다: `src/voice/`, `src/storage/`, `src/scenes/customVoices.ts`, `src/view/Sfx.ts`는 고치지 않는다. 필요하면 먼저 메인에 알린다.
- 저장소를 아직 읽지 못했으면(`ready === false`) 켜짐·내 목소리로 표시하지 않고, 저장·삭제·끄기 버튼을 막는다. 대신 "목소리를 불러오는 중이에요" / 실패하면 "저장한 목소리를 읽지 못했어요 [다시 시도]" (V3-03 리뷰).
- 화면에 보이는 상태는 `CustomVoices`(`ready`·`enabled`·`clip()`·`broken`)와 재생 캐시(`hasCustomVoice`)에서만 읽는다. 화면이 따로 상태를 들고 있다가 어긋나지 않게 작업이 끝날 때마다 다시 읽는다.
- 화면 글자와 좌표·크기·시간은 `src/config.ts`에 둔다 (`VOICE_SCREEN`). 문구 함수는 `menuText.ts`처럼 순수 함수로 둔다.
- 녹음 중·미리 듣기 중에는 배경 음악을 멈추고, 끝나면 메뉴 곡으로 돌아온다 (DEV `?voice` 창과 같은 방식).

## 특히 볼 것

1. 녹음 → 저장 → 바로 경쟁 한 판: 그 단계에서 내 목소리와 "N-Combo!". 다시 실행하지 않는다. (Task 1·4)
2. 다시 녹음하다 [취소]·화면 나가기·Android 뒤로 가기·앱 전환 → 마이크가 꺼지고 먼저 저장한 목소리가 그대로 남는다. (Task 1·2·4)
3. 저장 실패(용량 부족 등) → 안내가 나오고 먼저 저장한 목소리가 계속 들린다. 녹음한 것은 남아 있어 다시 [저장]할 수 있다. (Task 1)
4. 권한 거부·마이크 없음·HTTP 주소·Web Audio 없음 → 무엇이 문제인지 안내하고, 다른 단계 삭제·끄기와 게임은 된다. (Task 1·4)
5. 저장 상태를 아직 못 읽음 → 켜짐으로 보이지 않고 버튼이 막힌다. (Task 1·2)
6. 전체 삭제 → 확인 창에서 [지우기]를 눌러야만 지워진다. 다시 실행해도 돌아오지 않는다. (Task 2·4)
7. 녹음 중 다른 버튼(다른 단계의 녹음, 삭제, 끄기, 뒤로)을 눌러도 녹음이 두 개 생기거나 저장이 엉키지 않는다. (Task 1)

---

### Task 1: 녹음 흐름 (Phaser 없음)

**파일:** 생성 `src/scenes/voiceEditor.ts`, `src/scenes/voiceText.ts`, `tests/scenes/voiceEditor.test.ts`, `tests/scenes/voiceText.test.ts`

```ts
/** default: 녹음 없음 / saved: 저장됐지만 꺼져 있어 안 쓰임 / custom: 지금 게임에서 쓰임 / broken: 저장됐지만 쓸 수 없음 */
export type SlotStatus = 'default' | 'saved' | 'custom' | 'broken';

export type EditorPhase =
  | { kind: 'list' }                                   // 네 단계 목록
  | { kind: 'waiting'; slot: VoiceSlot }               // 권한·마이크 켜는 중
  | { kind: 'recording'; slot: VoiceSlot; startedAt: number }
  | { kind: 'processing'; slot: VoiceSlot }            // 디코딩·보정
  | { kind: 'take'; slot: VoiceSlot; clip: VoiceClip } // 새 녹음 미리 듣기·저장 전
  | { kind: 'saving'; slot: VoiceSlot; clip: VoiceClip };

export interface EditorView {
  phase: EditorPhase;
  /** ready가 false면 'loading' 또는 'failed', 아니면 'ready' */
  store: 'loading' | 'failed' | 'ready';
  enabled: boolean;
  slots: Record<VoiceSlot, SlotStatus>;
  /** 안내 문구 키 (없으면 null). 글자는 voiceText.ts가 정한다 */
  notice: VoiceNotice | null;
  canRecord: boolean; // 녹음 가능한 환경인지 (mediaDevices·MediaRecorder·AudioContext)
}

export interface VoiceEditorDeps {
  voices: Pick<CustomVoices, 'ready' | 'enabled' | 'broken' | 'clip' | 'load' | 'save' | 'remove' | 'removeAll' | 'setEnabled'>;
  /** startRecording에 넘길 브라우저 API. 없으면 녹음 불가 */
  recorder: RecorderDeps;
  /** Blob → 채널·샘플레이트. 실패하면 null (decodeVoice + getChannelData) */
  decode(blob: Blob): Promise<{ channels: Float32Array[]; sampleRate: number } | null>;
  /** 그 단계가 지금 재생 캐시에 들어 있는지 (= hasCustomVoice). 화면의 '사용 중'은 이것으로만 정한다 */
  isApplied(slot: VoiceSlot): boolean;
  /** 미리 듣기. 앞 소리는 멈추고 새로 낸다. 끝나거나 실패하거나 stop되면 resolve (reject 없음) */
  player: { play(clip: VoiceClip): Promise<void>; stop(): void };
  /** 녹음·미리 듣기 동안 배경 음악을 멈추고 되돌린다 */
  music: { quiet(): void; restore(): void };
  now(): number;
}

export class VoiceEditor {
  constructor(deps: VoiceEditorDeps, onChange: (view: EditorView) => void);
  get view(): EditorView;
  record(slot: VoiceSlot): void;   // list·take에서만. 다른 단계 녹음 중이면 무시
  stop(): void;                    // recording에서만
  cancel(): void;                  // waiting·recording·processing·take → list, 저장값 그대로
  preview(): void;                 // take: 새 녹음 / list에서는 playSaved(slot)
  playSaved(slot: VoiceSlot): void;
  save(): Promise<void>;           // take → saving → list(성공) / take(실패, 녹음 유지)
  remove(slot: VoiceSlot): Promise<void>;
  removeAll(): Promise<void>;      // 확인은 화면이 받는다. 여기서는 바로 지운다
  setEnabled(on: boolean): Promise<void>;
  retryLoad(): Promise<void>;
  /** 화면을 떠날 때. 녹음 취소, 미리 듣기 멈춤, 음악 복귀. 그 뒤 호출은 모두 무시 */
  dispose(): void;
}
```

- 녹음은 `startRecording(deps.recorder, { ...VOICE, onStart })` 하나만 쓴다. 녹음 결과는 `decode` → `processVoice(…, VOICE.process)` → `take`. `processVoice`가 `null`이면 `list` + 안내 `silent`("소리가 들리지 않았어요. 조금 더 크게 말해 주세요").
- 오류 안내: `RecordError`(`unsupported`·`denied`·`no-device`·`failed`) → 안내 키 하나씩. 디코딩 실패 → `decodeFailed`. 저장 실패 → `saveFailed`. 삭제·끄기 실패 → `writeFailed`. 저장소 못 읽음 → `store: 'failed'`.
- `cancel`·`dispose`·앞 녹음보다 늦게 온 결과: 녹음은 `Recording.cancel()`, 늦게 끝난 디코딩·보정 결과는 버린다 (호출마다 번호를 매겨 지난 번호의 결과를 무시).
- 저장은 `voices.save`가 `true`를 준 뒤에만 `list`로 간다. `false`면 `take`로 돌아가 녹음을 유지하고 안내 `saveFailed`. 저장 중에는 다른 쓰기·녹음을 막는다.
- `ready`가 `false`면 `save`·`remove`·`removeAll`·`setEnabled`·`record`를 하지 않고 `store`를 다시 알려 준다. `record`도 막는 이유: 저장할 수 없는 녹음을 만들지 않게.
- 끈 상태(`enabled === false`)에서도 녹음·저장은 된다. 저장한 소리는 켤 때 적용된다 (V3-03 규칙). 목록에는 "꺼짐 · 저장됨"처럼 보인다.
- `slots`: `broken`에 있으면 `broken`(clip이 있어도), `isApplied(slot)`이면 `custom`, `clip(slot)`이 있으면 `saved`, 아니면 `default`. 저장 성공 뒤에도 적용이 실패할 수 있고(V3-03), 게임에서 재생에 실패하면 캐시만 지워지므로(V3-04) 저장 여부와 사용 여부를 따로 본다. 메뉴 버튼의 "N개 사용 중"도 `custom` 개수다.
- `music.quiet()`은 `waiting`에 들어갈 때와 미리 듣기 시작 때. `music.restore()`는 녹음이 어떻게든 끝났을 때(`take`·`list`·오류), 미리 듣기가 끝나거나 실패하거나 멈췄을 때, `dispose` 때. 조용한 구간 하나에 되돌리기는 한 번이다: 미리 듣기를 빠르게 바꿔 누르면 앞 재생의 늦은 종료가 음악을 켜지 않고, 아무것도 안 할 때 `dispose`하면 0회.
- 쓰기(저장·삭제·전체 삭제·끄기)는 한 번에 하나다. 진행 중에는 다른 쓰기·녹음·같은 버튼 재탭을 받지 않는다 (사용자 동작당 쓰기 1회). `retryLoad`도 진행 중이면 다시 부르지 않는다.
- 쓰기 도중 화면을 떠나도 된다. 쓰기는 `CustomVoices` 줄에서 끝까지 가고, 떠난 화면에는 알리지 않는다. 다시 들어오면 최종 상태를 읽어 그린다.
- `voiceText.ts`: 단계 이름("2연쇄"), 기본 문구 짝("이안팡!" 등, `FX.praise`에서), 상태 글자, 안내 문구, 진행 시간("1.2 / 3.0초"), 메뉴 버튼 아래 글자("2개 사용 중" / "꺼짐" / "녹음 없음" / 못 읽으면 빈칸), A4 저장 안내 문장.

- [ ] **1-1.** 가짜 `voices`(작업마다 성공·실패·지연을 고를 수 있게), 가짜 recorder(V3-01 테스트의 가짜 `MediaRecorder` 재사용), 가짜 시간으로 테스트한다.

| 테스트 | 기대 |
|---|---|
| 처음 열기: `ready` false → 읽기 성공 / 실패 | `loading` → `ready` / `failed`, 그동안 쓰기·녹음 0회 |
| `failed`에서 `retryLoad` 성공 | `ready`, 저장 상태 표시 |
| `record` → 첫 소리 → 3초 | `waiting` → `recording` → `processing` → `take`, `music.quiet` 1회 |
| `recording`에서 `stop` | 3초 전에 끝나고 `take` |
| `take`에서 `save` 성공 | `voices.save` 1회, `list`, 그 단계 `custom`, 안내 없음 |
| `save` 실패 | `take` 유지(같은 clip), 안내 `saveFailed`, 먼저 있던 clip 그대로 |
| `take`에서 `cancel` / 다시 `record` | `list`, 저장 0회 / 새 녹음, 앞 take 버림 |
| `waiting`·`recording`·`processing`에서 `cancel`·`dispose` | 녹음 취소, 늦은 결과 무시, `list`(dispose는 이후 호출 무시), 음악 복귀 1회 |
| 무음 녹음 | `list` + `silent`, 저장 0회 |
| `denied`·`no-device`·`unsupported`·`failed`·디코딩 실패 | 각 안내, `list`, 다른 버튼 동작 |
| 녹음 불가 환경 (`mediaDevices` 없음 등) | `canRecord` false, 삭제·끄기·들어 보기는 됨 |
| 녹음 중 다른 단계 `record`, `remove`, `setEnabled` | 무시 (녹음 하나, 쓰기 0회) |
| `remove` 성공 / 실패 | 그 단계 `default` / 그대로 + `writeFailed` |
| `removeAll` 성공 / 실패 | 네 단계 `default`, `enabled` 유지 / 그대로 + `writeFailed` |
| `setEnabled(false)` 성공 / 실패 | `enabled` false, 녹음 표시는 유지 / 그대로 + `writeFailed` |
| 끈 상태에서 녹음 → 저장 | 저장됨, `enabled` false 유지 |
| `broken` 단계 | `broken`으로 표시, 다시 녹음·저장하면 `custom` |
| `playSaved` / `preview` | 저장된 clip / 새 take를 `player.play`, 앞 소리 `stop` |
| 문구 함수 | 단계·상태·안내·진행 시간·메뉴 글자, 2~5연쇄 기본 문구가 `FX.praise`와 같음 |
| 아래는 codex 테스트 전략(`.codex-out/V3-05-test-plan.md`) 번호 | |
| 01·02: 읽기 지연·실패 중 모든 화면에 켜짐·내 목소리 없음, 메뉴 글자 빈칸 / `retryLoad` 연타 | 쓰기 0회 / 읽기 1회, 끝난 뒤 다시 조회, 실패 반복 뒤 성공하면 꺼짐·저장 상태 복원, `dispose` 뒤 갱신 0회 |
| 03·07: A 녹음 취소 → B 녹음 중 A의 늦은 권한·녹음·디코딩 결과(성공·무음·실패) | B만 남음, A 결과로 화면·안내·음악이 바뀌지 않음 |
| 05: 3초 직전 [중지] 연타와 자동 종료가 겹침 | `take` 1개, 디코딩 1회 |
| 09: 기존 A 위에 B 저장 실패 → 다시 [저장] 성공 / 실패 뒤 [취소] | 다시 녹음 없이 B 저장·적용, 미리 듣기와 저장한 샘플 같음 / A 유지 |
| 10: 저장·삭제·전체 삭제·끄기가 늦는 동안 재탭·다른 쓰기·녹음·뒤로 | 쓰기 1회, 줄에 쌓이지 않음, 다시 들어오면 최종 상태 |
| 11: 저장 `true`인데 적용 실패 / 게임에서 재생 실패로 캐시만 지워짐 / 손상과 정상 단계가 섞임 | `broken` 또는 `saved`로 보이고 사용 수에서 빠짐, 정상 단계는 `custom`, 다시 저장해 적용되면 `custom`. 실제 `CustomVoices` + 가짜 캐시로 화면 상태와 `hasCustomVoice`를 따로 대조 |
| 12: 끈 채 저장 → 켜기 / 마지막 사용 단계 삭제 | `saved` → `custom` / 사용 0개, 메뉴 "녹음 없음" |
| 13: 전체 삭제 창에서 배경 터치·[그만두기]·뒤로·[지우기] 연타 | 창 밖 입력 막힘, 앞의 셋은 쓰기 0회, [지우기]만 `removeAll` 1회, 손상 단계도 지워짐, `enabled` 유지 |
| 14: 미리 듣기 빠른 교체 / 미리 듣기 중 녹음 시작 / 재생 실패 / 자연 종료 | 소리 하나만, 녹음 시작 전 멈춤, 구간마다 음악 복귀 1회 |
| 15: `MediaRecorder`만 없음 / Web Audio도 없음 | 녹음 막힘·권한 요청 0회, 저장음 듣기 됨 / 듣기도 막히고 안내, 삭제·끄기는 됨 |

- [ ] **1-2.** 실패 확인 → 구현 → 통과. 커밋 `[feat] V3-05 목소리 녹음 흐름`

### Task 2: 나만의 목소리 화면

**파일:** 생성 `src/scenes/VoiceScene.ts` · 수정 `src/config.ts`(`VOICE_SCREEN`), `src/main.ts`(씬 등록)

화면 (폭 720 기준, 위에서 아래로):

| 영역 | 내용 |
|---|---|
| 위 | ← 뒤로(메뉴), 제목 "나만의 목소리", 사용 [켜짐/꺼짐] 토글 (`ready`일 때만) |
| 안내 줄 | 오류·결과 안내 (`notice`), 없으면 빈칸 |
| 단계 카드 4장 | "2연쇄 · 이안팡!" / 상태(기본 음성·내 목소리·읽을 수 없어요) / [녹음] [들어 보기] [삭제] (들어 보기·삭제는 저장된 것이 있을 때만) |
| 녹음 패널 (그 카드 자리에 펼침) | `waiting`: "마이크를 켜고 있어요" [취소] / `recording`: 진행 막대 + "1.2 / 3.0초" [중지] [취소] / `processing`: "다듬는 중" / `take`: [미리 듣기] [다시 녹음] [저장] [취소] |
| 아래 | [전체 삭제] → 확인 창 "저장한 목소리 네 개를 모두 지울까요? 되돌릴 수 없어요" [지우기] [그만두기] |
| 맨 아래 | A4 안내: "녹음은 이 기기의 이 브라우저(앱)에만 저장돼요. 인터넷으로 보내지 않아요. 사이트 데이터를 지우거나 앱을 지우면 사라져요." |

- 버튼·패널은 기존 `addButton`·`drawCreamPanel`을 쓴다. 터치 대상은 44px(게임 좌표 약 82) 이상.
- 미리 듣기 player: `game.sound`의 `context`로 `toAudioBuffer` → `AudioBufferSourceNode` + `GainNode`(`SOUND.effects.voiceN.volume`, 게임과 같은 크기). `context.resume()`을 먼저 부른다. 효과음 끄기와 상관없이 난다 (결정 3).
- 음악: `quiet` = `Music.of(game).play(null, 0)`, `restore` = `play(musicFor('Menu'))`.
- 씬 `shutdown`에서 `editor.dispose()`. 앱 전환은 `recorder.ts`가 이미 `visibilitychange`로 녹음을 취소한다.
- 화면은 `onChange`로 받은 `EditorView`만 그린다. 버튼 활성·비활성도 `view`에서 정한다.

- [ ] **2-1.** 구현한다. 커밋 `[feat] V3-05 나만의 목소리 화면`

### Task 3: 메뉴·뒤로 가기·Android 권한·DEV 창 정리

**파일:** 수정 `src/scenes/MenuScene.ts`, `src/config.ts`(`MENU`), `src/scenes/backAction.ts`, `src/scenes/bootRoute.ts`, `src/main.ts`, `android/app/src/main/AndroidManifest.xml`, `CLAUDE.md`·`AGENTS.md`(명령어 절의 `?voice` 설명) · 삭제 `src/dev/voicePreview.ts` · 테스트 `tests/scenes/backAction.test.ts`, `tests/scenes/bootRoute.test.ts`, `tests/scenes/menuText.test.ts`(있으면)

- 메뉴: 테마 줄을 [테마] [나만의 목소리] 두 버튼으로 (결정 1). 같은 `PressLock`. 목소리 버튼 아래 글자는 `voiceText`의 메뉴 글자. 1280 높이와 390×844 둘 다 버튼이 화면 안에 들어오고 겹치지 않는다.
- 뒤로 가기: `backAction`에 `Voice` → 메뉴. 확인 창이 떠 있으면 창만 닫는다.
- DEV `?voice`: 개발용 창 대신 새 화면으로 바로 간다 (`bootRoute`). `src/dev/voicePreview.ts`와 `main.ts`의 분기는 지운다.
- Android: `<uses-permission android:name="android.permission.RECORD_AUDIO" />`와 `MODIFY_AUDIO_SETTINGS`를 넣는다. Capacitor의 `BridgeWebChromeClient`가 `getUserMedia` 때 `RECORD_AUDIO` 런타임 권한을 묻는다 (`node_modules/@capacitor/android/.../BridgeWebChromeClient.java:109`, 구현 전에 다시 확인). 거부하면 웹과 같은 `denied` 안내.

- [ ] **3-1.** `backAction`·`bootRoute`·메뉴 글자 테스트를 먼저 쓴다 → 구현 → 통과. 커밋 `[feat] V3-05 메뉴 버튼과 Android 마이크 권한`

### Task 4: 확인

- [ ] **4-1.** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` 통과
- [ ] **4-2.** 브라우저 (ego lite, 390×844, 5174). 가짜 마이크(합성음)는 V3-01·02에서 쓴 방식으로 넣는다. 녹음 전송 요청 0건, 콘솔 오류 0.

| 확인 | 기대 |
|---|---|
| 메뉴 | [테마] [나만의 목소리]가 나란히, 1280 높이에서도 랭킹과 겹치지 않음. 화면에 들어와도 권한 창 없음 |
| 2연쇄 녹음 → 3초 자동 종료 → 미리 듣기 → 저장 → 뒤로 → 경쟁 | 2연쇄에서 내 목소리 + "2-Combo!", 메뉴 버튼 아래 "1개 사용 중" |
| 다시 녹음 → [취소] / 녹음 중 ← 뒤로 / 녹음 중 다른 탭 | 마이크 꺼짐(탭 녹음 표시 사라짐), 먼저 저장한 소리 유지, 음악 복귀 |
| 권한 거부 / 마이크 없음 | 안내, 다른 버튼과 게임 정상 |
| 무음 녹음 | 재시도 안내, 저장 안 됨 |
| 저장 용량 부족(CDP) | 안내, 먼저 소리 유지, [저장] 다시 가능 |
| 끄기 → 경쟁 / 켜기 | 기본 음성·기존 문구 / 내 목소리 복귀 |
| 한 단계 삭제 / 전체 삭제 → [그만두기] / [지우기] → 새로고침 | 그 단계만 기본 / 그대로 / 모두 기본, 돌아오지 않음 |
| IndexedDB를 막고 시작 | "읽지 못했어요", 켜짐으로 안 보이고 버튼 막힘, 게임 정상 |
| 효과음 끔 상태에서 미리 듣기 | 소리 남 (결정 3) |
| `?voice` | 새 화면으로 바로 |
| 2연쇄만 저장, 다시 실행하지 않고 경쟁 한 판 → 스토리 한 판 (codex 16) | 두 모드 모두 2연쇄에서 한 번씩 |
| 녹음·실패·저장 동안 네트워크·콘솔 (codex 16) | 녹음 Blob·PCM이 담긴 요청·로그 0건, 진행 저장·랭킹 경로 정상 |
| 메뉴에서 [테마]와 [나만의 목소리]를 거의 동시에 (codex 19) | 화면 이동 한 번 |
| 효과음 끔에서 새 녹음 미리 듣기와 저장음 들어 보기 (codex 18) | 둘 다 들림, 게임 효과음 설정은 그대로 |

캡처: 메뉴, 목록(1개 저장), 녹음 중, take, 전체 삭제 확인 창, 못 읽음 상태.

이 PC에는 JDK 21이 없어 APK 권한 창은 확인하지 못한다. V3-06에서 확인한다.

## 테스트 전략 반영

codex-main 제안 20항목(`.codex-out/V3-05-test-plan.md`, 높음 17)을 위 표에 넣었다. 설계를 바꾼 것은 세 가지다: 저장 여부와 사용 여부를 따로 보는 `saved` 상태와 `isApplied`, 미리 듣기 끝을 알리는 `player.play`의 Promise와 음악 복귀 시점, 쓰기 한 번에 하나·도중 이탈 허용.

넣지 않거나 미룬 것:
- 04·05·08의 녹음기 내부 경계(숨김 시점, 빈 조각, 이벤트 누락)는 V3-01·02의 `tests/voice/recorder.test.ts`가 이미 다룬다. 이 태스크에서는 그 결과가 화면 흐름에 맞게 이어지는지만 본다 (05의 중지 연타만 넣음).
- 17(Android 권한 창 실제 동작)과 16·18의 실제 청취·오프라인 재실행은 V3-06.

## 리뷰

- **듀얼 검증** (codex-main + claude-review): 마이크 권한·해제, 저장·삭제, 핵심 수용 기준 A1~A7을 모두 다루므로 `CLAUDE.md` 기준에 해당한다. 특히 화면 상태와 실제 재생값(`hasCustomVoice`)의 일치, `ready` false 처리, 녹음 중 경합, 전체 삭제 확인.

## 넣지 않은 것

- 녹음 파형 그림, 녹음 길이 직접 자르기 (v0.3 수용 기준에 없음)
- 단계별 문구 직접 입력 (SPEC 제외)
- iOS 앱 권한 (iOS 빌드 없음)
