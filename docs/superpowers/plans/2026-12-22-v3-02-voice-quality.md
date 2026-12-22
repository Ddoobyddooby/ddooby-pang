# V3-02 녹음과 음질 보정 계획

> 실행: `claude-1` 탭, Task 1 → 2 → 3. 테스트를 먼저 쓴다. `claude-2`가 V3-03을 동시에 진행한다.

**목표:** 앞뒤 무음을 줄이고 음량을 맞춘 목소리를 만들고, 말 앞부분이 빠지거나 녹음이 끝나지 않는 경우를 없앤다.

**구조:** `src/voice/process.ts`가 디코딩한 소리를 순수 계산으로 보정해 `VoiceClip`(모노 PCM)을 만든다. 미리 듣기·적용·저장(V3-03)은 모두 이 `VoiceClip`을 쓴다. 녹음기의 시간·이탈 처리는 `recorder.ts`에 넣는다.

**기준 문서:** `SPEC.md` V3-A1·A2, `docs/PLAN.md` "v0.3 나만의 목소리 구현안" 2번

## 공통 제약

- 녹음 상한 3초. 값은 `config.ts`의 `VOICE`에만 둔다. 이 태스크만 `config.ts`를 고친다.
- `src/voice/`는 Phaser와 다른 게임 계층을 import하지 않는다. 녹음 데이터를 저장·전송·로그하지 않는다.
- 새 패키지는 넣지 않는다. 화면은 계속 DEV `?voice` 창뿐이다.
- V3-03이 고치는 `src/storage/`, `src/scenes/`, `android/`는 건드리지 않는다.
- `src/voice/clip.ts`는 두 탭이 같은 내용으로 만든다. 아래 코드를 한 글자도 바꾸지 않는다 (나중에 rebase하는 쪽에서 충돌이 나지 않게).

```ts
// 한 단계 목소리의 공통 형식 (V3-02 보정 결과 = V3-03 저장 내용). 보정이 끝난 모노 PCM이다.

export type VoiceSlot = 'voice1' | 'voice2' | 'voice3' | 'voice4';

export interface VoiceClip {
  sampleRate: number;
  samples: Float32Array<ArrayBuffer>;
}

/** Web Audio가 재생할 수 있는 버퍼로 바꾼다 */
export function toAudioBuffer(
  context: Pick<BaseAudioContext, 'createBuffer'>,
  clip: VoiceClip,
): AudioBuffer {
  const buffer = context.createBuffer(1, clip.samples.length, clip.sampleRate);
  buffer.copyToChannel(clip.samples, 0);
  return buffer;
}
```

## 특히 볼 것

1. 작은 목소리 → 무음으로 버리지 않고 키운다. (Task 1)
2. "사랑해"의 ㅅ처럼 약한 첫소리 → 무음으로 잘리지 않는다. (Task 1)
3. 이미 찌그러질 만큼 큰 소리 → 더 키우지 않고 상한 아래로 낮춘다. (Task 1)
4. 페이지를 연 뒤 첫 녹음 → "녹음 중"이 보인 뒤에 한 말이 모두 들어간다. (Task 2)
5. 녹음 중 다른 앱으로 전환 → 마이크가 꺼지고 돌아와서 다시 녹음할 수 있다. (Task 2)

---

### Task 1: 보정

**파일:** 생성 `src/voice/clip.ts`(위 코드), `src/voice/process.ts`, `tests/voice/process.test.ts` · 수정 `src/config.ts`

```ts
// config.ts VOICE에 추가
process: {
  windowMs: 20,
  silentRms: 0.005,  // 가장 큰 구간도 이보다 작으면 무음
  trimRatio: 0.03,   // 가장 큰 구간의 3%보다 작은 앞뒤를 자른다
  padBeforeMs: 100,
  padAfterMs: 150,
  fadeMs: 10,
  targetRms: 0,      // 1-1에서 잰 값으로 바꾼다
  peakMax: 0.9,
  maxGain: 8,
},

// process.ts
export interface ProcessOptions { /* 위 process와 같은 이름의 number 9개 */ }
/** 보정한 목소리. 무음이면 null. 입력은 바꾸지 않는다 */
export function processVoice(
  channels: readonly Float32Array[],
  sampleRate: number,
  opts: ProcessOptions,
): VoiceClip | null;
```

순서: RMS가 가장 큰 채널 하나를 모노로 (평균하면 한쪽만 들어온 소리가 작아진다) → `windowMs`마다 RMS → 무음 판정 → 기준을 넘는 첫 구간과 마지막 구간에 여유를 붙여 자르기(원본 범위 안) → 음량 → 양 끝 `fadeMs` 페이드. 음량 배율은 `min(targetRms / 말소리 RMS, peakMax / 최대 진폭, maxGain)`이고, 말소리 RMS는 자르기 기준을 넘은 구간만으로 잰다. 중간의 쉼은 자르지 않는다. 자르기 기준은 가장 큰 구간이 아니라 `referenceRank`(5)번째로 큰 구간의 RMS로 잡는다. 버튼 누르는 소리처럼 짧고 큰 잡음 때문에 작은 말소리가 잘리지 않게 한다. 그 값이 `silentRms`보다 작으면(소리가 0.1초보다 짧음) 가장 큰 구간을 쓴다. 무음 판정은 그대로 가장 큰 구간으로 한다. 마지막 구간은 남은 샘플 수로 RMS를 재고, 페이드는 각각 길이의 절반을 넘지 않는다. 결과가 모두 0이면 `null`이다.

- [ ] **1-1.** 기준 음량 재기: 브라우저에서 `public/audio/voice/voice1~4.ogg`를 `decodeAudioData`로 읽어 위 정의의 말소리 RMS를 잰다. 네 값의 중앙값을 소수 둘째 자리로 `targetRms`에 넣고, 네 값을 보고한다. 기존 목소리와 같은 볼륨(0.7)으로 재생하므로 이렇게 맞추면 크기가 비슷하다.
- [ ] **1-2.** 테스트를 쓴다. 입력은 사인파와 0으로 만든 합성 소리다.

| 테스트 | 기대 |
|---|---|
| 무음 1초 + 소리 0.5초 + 무음 1초 | 길이 0.75초 ± 0.04초, 소리 구간 전체 포함 |
| 소리가 처음부터 끝까지 | 자르지 않음, 범위 밖 접근 없음 |
| 약한 첫소리(본 소리의 10%) 0.1초 + 본 소리 | 약한 첫소리가 남음 |
| 본 소리 RMS 0.4 앞에 다른 주파수의 RMS 0.015 첫소리 160ms, 시작점을 0·10·19ms 옮김 | 앞 40ms에 첫소리 주파수가 남음 |
| 끝에 20ms보다 짧은 소리 / 페이드 둘보다 짧은 소리 / 음수 쪽 진폭만 큰 소리 | 끝소리 남음 / 전부 0이 아님 / 절댓값 ≤ 0.9 |
| 진폭 0.02의 200Hz 소리 0.5초 + 마지막 샘플 하나만 1 / 끝에 0.9짜리 20ms 잡음 | 둘 다 앞의 0.5초가 모두 남음, 최대 진폭 ≤ 0.9 |
| 소리 - 쉼 0.5초 - 소리 | 가운데 쉼이 그대로 |
| 완전한 0, RMS 0.003 잡음, 길이 0, 채널 0개 | `null` |
| RMS 0.03 작은 소리 | 배율 ≤ 8, 말소리 RMS가 입력보다 커짐, 최대 진폭 ≤ 0.9 |
| 진폭 1.0으로 잘린 소리 | 최대 진폭 ≤ 0.9 |
| 스테레오(한쪽만 RMS 0.018) | 같은 소리의 모노 입력과 결과가 같음 |
| 44100Hz, 48000Hz | `sampleRate` 유지, 같은 시간 길이 |
| 모든 경우 | 입력 배열 불변, `NaN`·무한대 없음, 첫 샘플과 끝 샘플은 0 |

- [ ] **1-3.** 실패 확인 → 구현 → 통과. 커밋 `[feat] V3-02 무음 제거와 음량 보정`

### Task 2: 첫 녹음과 끝나지 않는 녹음

**파일:** 수정 `src/voice/recorder.ts`, `tests/voice/recorder.test.ts`, `src/config.ts`

```ts
// RecorderDeps에 추가
page: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
// startRecording opts에 추가. VOICE.eventTimeoutMs = 2000
eventTimeoutMs: number;
```

- [ ] **2-1.** 원인 확인: 새 페이지의 첫 녹음에서 권한 허용, `recorder.start()`, 첫 데이터 도착 시각과 디코딩 길이를 5번 잰다. 마이크가 켜지는 지연이 맞는지 수치로 보고한다. **아래 방식으로 풀리지 않는 다른 원인이면 구현 전에 `claude-main`에 알린다.**
- [ ] **2-2.** 규칙을 구현한다. 기존 테스트 중 "`onStart`는 `start()` 직후"를 전제한 것은 새 규칙으로 고친다.
  - `recorder.start(100)`으로 조각을 받고, 비어 있지 않은 첫 조각이 오면 `onStart`와 3초 타이머를 시작한다. 그 전에 받은 조각도 결과에 넣는다.
  - 시작 뒤 `eventTimeoutMs` 안에 첫 조각이 없으면 `failed`다. 중지 요청 뒤 `eventTimeoutMs` 안에 `stop` 이벤트가 없어도 `failed`다.
  - 첫 조각 전의 `stop()`은 `cancelled`다.
  - 중지 요청이나 3초 상한 뒤 `VOICE.tailMs`(100)를 더 받고 recorder와 트랙을 끈다. Chrome은 덜 찬 마지막 묶음(최대 60ms)을 버린다 (구현 중 측정). `eventTimeoutMs`는 recorder를 끈 때부터 센다. 더 받는 동안의 `stop()`은 무시하고, 취소·화면 숨김·트랙 `ended`는 바로 끝낸다.
  - 중지할 때 트랙 `readyState`가 이미 `ended`면 부분 녹음을 버리고 `failed`다.
  - 스트림을 받은 뒤에는 첫 조각 전이라도 `visibilitychange`로 `page.hidden`이 되면 `cancelled`다. 권한을 기다리는 동안에는 이 이벤트로 끝내지 않고(권한 창이 화면을 가릴 수 있다), 허용됐을 때 `page.hidden`이면 스트림을 끄고 `cancelled`로 끝낸다.
  - 첫 조각이 오면 대기 타이머를 지운다. 뒤의 조각은 3초 상한이나 종료 대기 기한을 늘리지 않는다. 끝난 뒤의 늦은 조각은 `onStart`나 타이머를 만들지 않는다.
  - 끝나면 어느 경로든 리스너와 타이머가 남지 않는다.

| 테스트 | 기대 |
|---|---|
| `start` 뒤 200ms에 첫 조각 | 그때 `onStart` 1회, 첫 조각부터 3000ms 뒤 종료, 첫 조각 포함 |
| 빈 조각만 옴 / 1999ms / 2000ms | `onStart` 0회 / 미확정 / `failed` |
| 중지 뒤 `stop` 이벤트 없음 1999ms / 2000ms | 미확정 / `failed`, 늦은 이벤트 무시 |
| 첫 조각 전 `stop()` | `cancelled`, 트랙 정지 |
| 중지 / 3초 상한 뒤 99ms / 100ms | recorder와 트랙 켜져 있음 / 둘 다 꺼짐, `stop` 이벤트 뒤 `recorded` |
| 더 받는 100ms 동안 `stop()` / 취소 / 숨김 / 트랙 `ended` | 기한 그대로 / `cancelled` / `cancelled` / `failed`, 뒤의 셋은 트랙 바로 정지 |
| 트랙이 `ended`인데 이벤트 전 중지 / 3초 상한 | 둘 다 `failed` |
| `start` 뒤 첫 조각 전 숨김 / 녹음 중 숨김, 이어서 늦은 조각과 `stop` | `cancelled`, 트랙 정지, `onStart` 추가 0회, 타이머 0개 |
| 첫 조각 1999ms, 다음 조각 2001ms | 정상 녹음, 첫 조각부터 3000ms에 종료 |
| `onStart` 안에서 `stop()`, 1999ms 뒤 마지막 조각만 옴 | 상한 타이머 없음, 2000ms에 `failed` |
| 권한 대기 중 숨김 → 다시 보임 → 허용 | 정상 녹음 |
| 권한 대기 중 숨김 → 숨긴 채 허용 | `cancelled`, 트랙 정지, recorder 생성 0회 |
| 성공·취소·실패·무응답 각각 | 타이머 0개, `page` 리스너 0개 |

- [ ] **2-3.** 통과 확인. 커밋 `[fix] V3-02 첫 녹음 앞부분·끝나지 않는 녹음·화면 이탈 처리`

### Task 3: `?voice` 창 연결과 확인

**파일:** 수정 `src/dev/voicePreview.ts`

- 디코딩 → `processVoice` → `toAudioBuffer` 순서로 만든 버퍼 하나를 미리 듣기와 적용에 같이 쓴다. 미리 듣기 볼륨은 게임과 같은 `SOUND.effects.voice1.volume`이다.
- `null`이면 "소리가 들리지 않았어요. 조금 더 크게 말해 주세요"로 안내하고 먼저 만든 버퍼를 유지한다.
- 완료 문구에 보정 전후 길이를 보여 준다.

- [ ] **3-1.** 구현한다. 커밋 `[feat] V3-02 ?voice 창에 보정 연결`
- [ ] **3-2.** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` 통과, `dist/`에 창 문구 0건
- [ ] **3-3.** 브라우저(390×844, 5174, 가짜 마이크)

| 확인 | 기대 |
|---|---|
| 새 페이지 첫 녹음 5번. 시간마다 주파수가 달라지는 합성음을 넣고 첫 조각 도착, 표시가 그려진 시각, 디코딩된 위치를 대조 | 표시 직후와 종료 직전의 소리가 모두 들어 있음. 전체 길이만으로 통과시키지 않음 |
| 합성 WAV를 가짜 마이크로 (`--use-file-for-fake-audio-capture`): 무음 + 소리 + 무음 | 앞뒤가 줄고 소리는 남음 |
| 무음 WAV | 안내 표시, 먼저 만든 버퍼 유지 |
| 녹음 중 다른 탭으로 전환 | 취소, 트랙 `ended`, 돌아와서 다시 녹음 가능 |
| 적용 뒤 경쟁·스토리 2연쇄 | 단계당 `custom-voice1` 1회, 반환값 `true`, 콘솔 오류 0 |

사람 목소리는 녹음하지 않는다. 브라우저 자체의 잡음 제거·자동 음량은 기본값을 그대로 쓰고, 실제 목소리의 음질은 사용자와 V3-06이 확인한다.

넣지 않은 제안: RMS 0.012의 20ms 소리를 말로 인정하기 (한 음절보다 훨씬 짧아 말소리로 보지 않는다. 결과는 미리 듣기로 확인할 수 있다).
