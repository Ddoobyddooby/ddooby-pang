import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE } from '../../src/config';
import { CustomVoices } from '../../src/scenes/customVoices';
import {
  VoiceEditor,
  screenKey,
  type EditorView,
  type VoiceEditorDeps,
} from '../../src/scenes/voiceEditor';
import type { VoiceData, VoiceStore } from '../../src/storage/voiceStore';
import type { VoiceClip, VoiceSlot } from '../../src/voice/clip';
import type { RecorderDeps } from '../../src/voice/recorder';
import {
  FakePage,
  FakeRecorder,
  FakeStream,
  clip,
  fakeApply,
  fakeMicOn,
  fakeStore,
} from '../helpers/voiceFakes';

const A = clip(0.25);
const RATE = 8000;
/** 보정을 지나는 말소리 (0.4초, 진폭 0.3) */
const speech = (): Float32Array =>
  Float32Array.from({ length: RATE * 0.4 }, (_, i) => 0.3 * Math.sin(i / 3));
const silence = (): Float32Array => new Float32Array(RATE * 0.4);

const flush = () => vi.advanceTimersByTimeAsync(0);

/** 테스트가 끝을 정하는 Promise */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

/** store의 한 작업을 release를 부를 때까지 붙잡는다 */
function hold(store: VoiceStore, name: keyof VoiceStore) {
  const mock = store[name] as unknown as ReturnType<typeof vi.fn>;
  const original = mock.getMockImplementation() as (...args: unknown[]) => Promise<unknown>;
  const gate = deferred<void>();
  mock.mockImplementationOnce(async (...args: unknown[]) => {
    await gate.promise;
    return original(...args);
  });
  return gate.resolve;
}

let page = new FakePage();

beforeEach(() => {
  vi.useFakeTimers();
  page = new FakePage();
  FakeRecorder.all = [];
  FakeRecorder.failOn = null;
});

afterEach(() => {
  vi.useRealTimers();
});

interface SetupOptions {
  initial?: Partial<VoiceData>;
  /** 처음 읽기를 실패시킨다 */
  loadFails?: boolean;
  noPlayer?: boolean;
  noRecorder?: boolean;
  noMic?: boolean;
}

/** 실제 CustomVoices + 메모리 저장소 + 가짜 재생 캐시(playing) */
function setup(opts: SetupOptions = {}) {
  const s = fakeStore(opts.initial);
  if (opts.loadFails) s.fail.add('load');
  const a = fakeApply();
  const voices = new CustomVoices(s.store, a.apply);
  const mic = fakeMicOn(page);
  const recorder = {
    ...mic.deps,
    ...(opts.noRecorder ? { Recorder: undefined } : {}),
    ...(opts.noMic ? { mediaDevices: undefined } : {}),
  } as RecorderDeps;
  let decoded: Float32Array | null = speech();
  const decode = vi.fn(async () => (decoded ? { channels: [decoded], sampleRate: RATE } : null));
  let ending: (() => void) | null = null;
  const played: VoiceClip[] = [];
  const player = {
    play: vi.fn((value: VoiceClip) => {
      played.push(value);
      return new Promise<void>((resolve) => (ending = resolve));
    }),
    stop: vi.fn(() => {
      ending?.();
      ending = null;
    }),
  };
  const music = { quiet: vi.fn(), restore: vi.fn() };
  const deps: VoiceEditorDeps = {
    voices,
    recorder,
    decode,
    isApplied: (slot: VoiceSlot) => slot in a.playing,
    player: opts.noPlayer ? null : player,
    music,
    now: () => Date.now(),
  };
  const views: EditorView[] = [];
  const editor = new VoiceEditor(deps, (v) => views.push(v));
  return {
    ...s,
    ...a,
    voices,
    mic,
    decode,
    setDecoded: (value: Float32Array | null) => (decoded = value),
    player,
    played,
    /** 지금 미리 듣기가 저절로 끝난다 */
    endPreview: () => {
      ending?.();
      ending = null;
    },
    music,
    editor,
    views,
    view: () => editor.view,
    /** 실제 쓰기 호출 수 */
    writes: () =>
      s.store.save.mock.calls.length +
      s.store.remove.mock.calls.length +
      s.store.removeAll.mock.calls.length +
      s.store.setEnabled.mock.calls.length,
  };
}

type Setup = ReturnType<typeof setup>;

/** 권한 허용 → 첫 조각까지 (recording 상태) */
async function allowAndSpeak(t: Setup, ask = t.mic.asks.length - 1) {
  const stream = new FakeStream();
  t.mic.asks[ask]!.allow(stream);
  await flush();
  const recorder = FakeRecorder.all.at(-1)!;
  recorder.data('0');
  await flush();
  return { stream, recorder };
}

/** 3초 상한 → 끝소리 여유 → stop 이벤트 → 디코딩·보정 */
async function finishRecording(recorder: FakeRecorder) {
  await vi.advanceTimersByTimeAsync(VOICE.maxMs + VOICE.tailMs);
  recorder.end();
  await flush();
}

/** 녹음해서 take까지 */
async function recordTake(t: Setup, slot: VoiceSlot = 'voice1') {
  t.editor.record(slot);
  const { recorder } = await allowAndSpeak(t);
  await finishRecording(recorder);
  expect(t.view().phase.kind).toBe('take');
}

async function opened(opts: SetupOptions = {}) {
  const t = setup(opts);
  await flush();
  return t;
}

describe('VoiceEditor 저장소 읽기', () => {
  it('처음 열면 loading → 읽으면 ready (그동안 쓰기·녹음 0회)', async () => {
    const t = setup({ initial: { clips: { voice1: A } } });
    expect(t.view().store).toBe('loading');
    expect(t.view().enabled).toBe(false);
    expect(t.view().slots.voice1).toBe('default');
    t.editor.record('voice1');
    void t.editor.setEnabled(false);
    void t.editor.removeAll();
    await flush();
    expect(t.view().store).toBe('ready');
    expect(t.view().slots.voice1).toBe('custom');
    expect(t.mic.getUserMedia).not.toHaveBeenCalled();
    expect(t.writes()).toBe(0);
  });

  it('읽기 실패 → failed, 켜짐·내 목소리 없음, 쓰기·녹음 0회 (codex 01)', async () => {
    const t = await opened({ loadFails: true, initial: { clips: { voice1: A } } });
    expect(t.view().store).toBe('failed');
    expect(t.view().enabled).toBe(false);
    expect(Object.values(t.view().slots)).toEqual(['default', 'default', 'default', 'default']);
    t.editor.record('voice1');
    await t.editor.remove('voice1');
    await t.editor.removeAll();
    await t.editor.setEnabled(true);
    expect(t.mic.getUserMedia).not.toHaveBeenCalled();
    expect(t.writes()).toBe(0);
  });

  it('retryLoad 연타는 읽기 1회, 성공하면 꺼짐·저장 상태가 돌아온다 (codex 02)', async () => {
    const t = await opened({ loadFails: true, initial: { enabled: false, clips: { voice2: A } } });
    t.fail.delete('load');
    t.store.load.mockClear();
    const first = t.editor.retryLoad();
    void t.editor.retryLoad();
    void t.editor.retryLoad();
    expect(t.view().store).toBe('loading');
    await first;
    expect(t.store.load).toHaveBeenCalledTimes(1);
    expect(t.view().store).toBe('ready');
    expect(t.view().enabled).toBe(false);
    expect(t.view().slots.voice2).toBe('saved');
  });

  it('실패가 반복되면 failed로 남는다', async () => {
    const t = await opened({ loadFails: true });
    await t.editor.retryLoad();
    expect(t.view().store).toBe('failed');
  });

  it('읽는 중에 dispose하면 그 뒤 화면 갱신 0회', async () => {
    const t = setup();
    const count = t.views.length;
    t.editor.dispose();
    await flush();
    expect(t.views.length).toBe(count);
  });
});

describe('VoiceEditor 녹음', () => {
  it('record → 첫 소리 → 3초 → take, 음악 멈춤 1회·복귀 1회', async () => {
    const t = await opened();
    t.editor.record('voice1');
    expect(t.view().phase).toEqual({ kind: 'waiting', slot: 'voice1' });
    expect(t.music.quiet).toHaveBeenCalledTimes(1);
    const { recorder, stream } = await allowAndSpeak(t);
    expect(t.view().phase.kind).toBe('recording');
    await finishRecording(recorder);
    const phase = t.view().phase;
    expect(phase.kind).toBe('take');
    expect(phase.kind === 'take' && phase.clip.samples.length).toBeGreaterThan(0);
    for (const track of stream.tracks) expect(track.stop).toHaveBeenCalled();
    expect(t.music.quiet).toHaveBeenCalledTimes(1);
    expect(t.music.restore).toHaveBeenCalledTimes(1);
    expect(t.decode).toHaveBeenCalledTimes(1);
  });

  it('recording에서 stop → 3초 전에 끝나고 take', async () => {
    const t = await opened();
    t.editor.record('voice1');
    const { recorder } = await allowAndSpeak(t);
    t.editor.stop();
    await vi.advanceTimersByTimeAsync(VOICE.tailMs);
    recorder.end();
    await flush();
    expect(t.view().phase.kind).toBe('take');
  });

  it('3초 직전 중지 연타와 자동 종료가 겹쳐도 take 1개, 디코딩 1회 (codex 05)', async () => {
    const t = await opened();
    t.editor.record('voice1');
    const { recorder } = await allowAndSpeak(t);
    await vi.advanceTimersByTimeAsync(VOICE.maxMs - 1);
    t.editor.stop();
    t.editor.stop();
    await vi.advanceTimersByTimeAsync(VOICE.tailMs + 5);
    t.editor.stop();
    recorder.end();
    await flush();
    expect(t.view().phase.kind).toBe('take');
    expect(t.decode).toHaveBeenCalledTimes(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
  });

  it('stop은 recording에서만 듣는다 (waiting에서는 아무 일도 없다)', async () => {
    const t = await opened();
    t.editor.record('voice1');
    t.editor.stop();
    expect(t.view().phase.kind).toBe('waiting');
  });

  it('무음 녹음 → list + silent, 저장 0회', async () => {
    const t = await opened();
    t.setDecoded(silence());
    t.editor.record('voice1');
    const { recorder } = await allowAndSpeak(t);
    await finishRecording(recorder);
    expect(t.view().phase.kind).toBe('list');
    expect(t.view().notice).toBe('silent');
    expect(t.writes()).toBe(0);
  });

  it('디코딩 실패 → list + decodeFailed', async () => {
    const t = await opened();
    t.setDecoded(null);
    t.editor.record('voice1');
    const { recorder } = await allowAndSpeak(t);
    await finishRecording(recorder);
    expect(t.view().notice).toBe('decodeFailed');
    expect(t.view().phase.kind).toBe('list');
  });

  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'no-device'],
    ['AbortError', 'failed'],
  ])('권한 %s → %s 안내, list, 다른 버튼은 된다', async (name, notice) => {
    const t = await opened({ initial: { clips: { voice2: A } } });
    t.editor.record('voice1');
    t.mic.asks[0]!.deny(new DOMException('', name));
    await flush();
    expect(t.view().phase.kind).toBe('list');
    expect(t.view().notice).toBe(notice);
    expect(t.music.restore).toHaveBeenCalledTimes(1);
    await t.editor.remove('voice2');
    expect(t.view().slots.voice2).toBe('default');
    expect(t.view().notice).toBeNull();
  });

  it('녹음 중 마이크 끊김(첫 조각 시간 초과) → failed 안내', async () => {
    const t = await opened();
    t.editor.record('voice1');
    t.mic.asks[0]!.allow(new FakeStream());
    await vi.advanceTimersByTimeAsync(VOICE.eventTimeoutMs);
    expect(t.view().notice).toBe('failed');
    expect(t.view().phase.kind).toBe('list');
  });

  it('다음 정상 시도에서 앞 안내가 지워진다', async () => {
    const t = await opened();
    t.editor.record('voice1');
    t.mic.asks[0]!.deny(new DOMException('', 'NotAllowedError'));
    await flush();
    t.editor.record('voice1');
    expect(t.view().notice).toBeNull();
  });

  it('MediaRecorder만 없음 → canRecord false, 권한 요청 0회, 저장음 듣기·삭제·끄기는 된다 (codex 15)', async () => {
    const t = await opened({ noRecorder: true, initial: { clips: { voice1: A } } });
    expect(t.view().canRecord).toBe(false);
    expect(t.view().canPlay).toBe(true);
    expect(t.view().notice).toBe('unsupported');
    t.editor.record('voice1');
    expect(t.mic.getUserMedia).not.toHaveBeenCalled();
    t.editor.playSaved('voice1');
    expect(t.player.play).toHaveBeenCalledTimes(1);
    await t.editor.setEnabled(false);
    expect(t.view().enabled).toBe(false);
    await t.editor.remove('voice1');
    expect(t.view().slots.voice1).toBe('default');
  });

  it('mediaDevices 없음(HTTP) → canRecord false', async () => {
    const t = await opened({ noMic: true });
    expect(t.view().canRecord).toBe(false);
    t.editor.record('voice1');
    expect(t.view().phase.kind).toBe('list');
  });

  it('Web Audio도 없음 → 녹음·듣기 막힘, noAudio 안내, 삭제·끄기는 된다 (codex 15)', async () => {
    const t = await opened({ noPlayer: true, initial: { clips: { voice1: A } } });
    expect(t.view().canRecord).toBe(false);
    expect(t.view().canPlay).toBe(false);
    expect(t.view().notice).toBe('noAudio');
    t.editor.playSaved('voice1');
    t.editor.record('voice1');
    expect(t.mic.getUserMedia).not.toHaveBeenCalled();
    await t.editor.removeAll();
    expect(t.view().slots.voice1).toBe('default');
  });
});

describe('VoiceEditor 취소와 늦은 결과', () => {
  it.each(['waiting', 'recording', 'processing'] as const)(
    '%s에서 cancel → 녹음 취소, list, 음악 복귀 1회, 늦은 결과 무시',
    async (at) => {
      const t = await opened();
      const slow = deferred<{ channels: Float32Array[]; sampleRate: number } | null>();
      t.decode.mockImplementationOnce(() => slow.promise);
      t.editor.record('voice1');
      let recorder: FakeRecorder | undefined;
      if (at !== 'waiting') ({ recorder } = await allowAndSpeak(t));
      if (at === 'processing') {
        await finishRecording(recorder!);
        expect(t.view().phase.kind).toBe('processing');
      }
      t.editor.cancel();
      expect(t.view().phase.kind).toBe('list');
      if (at === 'waiting') {
        // 취소한 뒤 권한이 늦게 허용됐다: 마이크는 바로 꺼진다
        const late = new FakeStream();
        t.mic.asks[0]!.allow(late);
        await flush();
        for (const track of late.tracks) expect(track.stop).toHaveBeenCalled();
      }
      slow.resolve({ channels: [speech()], sampleRate: RATE });
      await vi.runAllTimersAsync();
      expect(t.view().phase.kind).toBe('list');
      expect(t.view().notice).toBeNull();
      expect(t.music.restore).toHaveBeenCalledTimes(1);
      expect(t.writes()).toBe(0);
    },
  );

  it('dispose 뒤에는 늦은 결과도 사용자 호출도 무시한다', async () => {
    const t = await opened();
    t.editor.record('voice1');
    const { recorder, stream } = await allowAndSpeak(t);
    const count = t.views.length;
    t.editor.dispose();
    t.editor.dispose();
    for (const track of stream.tracks) expect(track.stop).toHaveBeenCalled();
    recorder.end();
    await vi.runAllTimersAsync();
    t.editor.record('voice2');
    void t.editor.removeAll();
    t.editor.playSaved('voice1');
    await flush();
    expect(t.views.length).toBe(count);
    expect(t.mic.getUserMedia).toHaveBeenCalledTimes(1);
    expect(t.writes()).toBe(0);
    expect(t.music.restore).toHaveBeenCalledTimes(1);
  });

  it('아무것도 안 할 때 dispose하면 음악 복귀 0회 (codex 14)', async () => {
    const t = await opened();
    t.editor.dispose();
    expect(t.music.restore).not.toHaveBeenCalled();
  });

  it.each(['성공', '무음', '실패'] as const)(
    'A 녹음 취소 → B 녹음 중 A의 늦은 디코딩 %s → B만 남는다 (codex 03·07)',
    async (kind) => {
      const t = await opened();
      const slow = deferred<{ channels: Float32Array[]; sampleRate: number } | null>();
      t.decode.mockImplementationOnce(() => slow.promise);
      t.editor.record('voice1');
      const a = await allowAndSpeak(t);
      await finishRecording(a.recorder);
      t.editor.cancel();
      await recordTake(t, 'voice2');
      const restores = t.music.restore.mock.calls.length;
      slow.resolve(
        kind === '실패'
          ? null
          : { channels: [kind === '무음' ? silence() : speech()], sampleRate: RATE },
      );
      await flush();
      const phase = t.view().phase;
      expect(phase.kind === 'take' && phase.slot).toBe('voice2');
      expect(t.view().notice).toBeNull();
      expect(t.music.restore).toHaveBeenCalledTimes(restores);
      await t.editor.save();
      expect(t.store.save).toHaveBeenCalledTimes(1);
      expect(t.store.save.mock.calls[0]![0]).toBe('voice2');
    },
  );

  it('A 권한 대기 취소 → B 녹음 중 A가 늦게 허용·거부돼도 B를 방해하지 않는다 (codex 03)', async () => {
    const t = await opened();
    t.editor.record('voice1');
    t.editor.cancel();
    t.editor.record('voice2');
    await allowAndSpeak(t, 1);
    t.mic.asks[0]!.deny(new DOMException('', 'NotAllowedError'));
    await flush();
    expect(t.view().phase).toMatchObject({ kind: 'recording', slot: 'voice2' });
    expect(t.view().notice).toBeNull();
  });

  it('take에서 cancel → list, 저장 0회 / 다시 record → 앞 take 버림', async () => {
    const t = await opened();
    await recordTake(t);
    t.editor.cancel();
    expect(t.view().phase.kind).toBe('list');
    await recordTake(t, 'voice1');
    t.editor.record('voice1');
    expect(t.view().phase.kind).toBe('waiting');
    expect(t.writes()).toBe(0);
  });

  it('녹음 중 다른 단계 record, remove, setEnabled, removeAll, playSaved는 무시 (codex 06)', async () => {
    const t = await opened({ initial: { clips: { voice3: A } } });
    t.editor.record('voice1');
    await allowAndSpeak(t);
    t.editor.record('voice2');
    t.editor.record('voice1');
    await t.editor.remove('voice3');
    await t.editor.setEnabled(false);
    await t.editor.removeAll();
    t.editor.playSaved('voice3');
    expect(t.mic.getUserMedia).toHaveBeenCalledTimes(1);
    expect(t.view().phase).toMatchObject({ kind: 'recording', slot: 'voice1' });
    expect(t.writes()).toBe(0);
    expect(t.player.play).not.toHaveBeenCalled();
  });
});

describe('VoiceEditor 저장', () => {
  it('take에서 save 성공 → voices.save 1회, list, custom, 안내 없음', async () => {
    const t = await opened();
    await recordTake(t);
    await t.editor.save();
    expect(t.store.save).toHaveBeenCalledTimes(1);
    expect(t.view().phase.kind).toBe('list');
    expect(t.view().slots.voice1).toBe('custom');
    expect(t.view().notice).toBeNull();
  });

  it('save 실패 → take 유지(같은 clip), saveFailed, 먼저 있던 목소리 그대로 → 다시 save 성공 (codex 09)', async () => {
    const t = await opened({ initial: { clips: { voice1: A } } });
    await recordTake(t);
    const before = t.view().phase;
    t.editor.preview();
    const previewed = t.played.at(-1)!;
    t.fail.add('save');
    await t.editor.save();
    const after = t.view().phase;
    expect(after.kind).toBe('take');
    expect(after.kind === 'take' && before.kind === 'take' && after.clip).toBe(
      before.kind === 'take' && before.clip,
    );
    expect(t.view().notice).toBe('saveFailed');
    expect(t.voices.clip('voice1')).toEqual(A);
    expect(t.playing.voice1).toEqual(A);
    t.fail.delete('save');
    await t.editor.save();
    expect(t.view().slots.voice1).toBe('custom');
    expect(t.playing.voice1).toEqual(previewed);
    expect(t.data.clips.voice1).toEqual(previewed);
  });

  it('save 실패 뒤 cancel → 먼저 있던 목소리 유지 (codex 09)', async () => {
    const t = await opened({ initial: { clips: { voice1: A } } });
    await recordTake(t);
    t.fail.add('save');
    await t.editor.save();
    t.editor.cancel();
    expect(t.view().phase.kind).toBe('list');
    expect(t.playing.voice1).toEqual(A);
  });

  it('끈 상태에서 녹음 → 저장: 저장됨, enabled false 유지 → 켜면 custom (codex 12)', async () => {
    const t = await opened({ initial: { enabled: false } });
    await recordTake(t);
    await t.editor.save();
    expect(t.view().enabled).toBe(false);
    expect(t.view().slots.voice1).toBe('saved');
    await t.editor.setEnabled(true);
    expect(t.view().slots.voice1).toBe('custom');
  });

  it('broken 단계 → broken, 다시 녹음·저장하면 custom', async () => {
    const t = setup({ initial: { clips: { voice2: A } } });
    t.refuse.set('voice2', 'false'); // 읽을 때 적용하지 못한 녹음
    await flush();
    expect(t.view().slots.voice2).toBe('broken');
    t.refuse.delete('voice2');
    await recordTake(t, 'voice2');
    await t.editor.save();
    expect(t.view().slots.voice2).toBe('custom');
  });
});

describe('VoiceEditor 삭제·끄기', () => {
  it('remove 성공 / 실패', async () => {
    const t = await opened({ initial: { clips: { voice1: A, voice2: A } } });
    await t.editor.remove('voice1');
    expect(t.view().slots.voice1).toBe('default');
    t.fail.add('remove');
    await t.editor.remove('voice2');
    expect(t.view().slots.voice2).toBe('custom');
    expect(t.view().notice).toBe('writeFailed');
  });

  it('removeAll 성공: 손상 단계까지 모두 default, enabled 유지 / 실패: 그대로 + writeFailed (codex 13)', async () => {
    const t = await opened({
      initial: { enabled: false, clips: { voice1: A, voice4: A }, broken: ['voice4'] },
    });
    t.fail.add('removeAll');
    await t.editor.removeAll();
    expect(t.view().slots).toMatchObject({ voice1: 'saved', voice4: 'broken' });
    expect(t.view().notice).toBe('writeFailed');
    t.fail.delete('removeAll');
    await t.editor.removeAll();
    expect(Object.values(t.view().slots)).toEqual(['default', 'default', 'default', 'default']);
    expect(t.view().enabled).toBe(false);
    expect(t.store.removeAll).toHaveBeenCalledTimes(2);
  });

  it('setEnabled(false) 성공 → 녹음 표시는 저장됨으로 남는다 / 실패 → 그대로 + writeFailed', async () => {
    const t = await opened({ initial: { clips: { voice1: A } } });
    await t.editor.setEnabled(false);
    expect(t.view().enabled).toBe(false);
    expect(t.view().slots.voice1).toBe('saved');
    t.fail.add('setEnabled');
    await t.editor.setEnabled(true);
    expect(t.view().enabled).toBe(false);
    expect(t.view().notice).toBe('writeFailed');
  });

  it('마지막 사용 단계를 지우면 사용 0개 (codex 12)', async () => {
    const t = await opened({ initial: { clips: { voice1: A } } });
    await t.editor.remove('voice1');
    expect(Object.values(t.view().slots).filter((s) => s === 'custom')).toHaveLength(0);
  });

  it.each([
    ['save', (t: Setup) => t.editor.save()],
    ['remove', (t: Setup) => t.editor.remove('voice2')],
    ['removeAll', (t: Setup) => t.editor.removeAll()],
    ['setEnabled', (t: Setup) => t.editor.setEnabled(false)],
  ] as const)(
    '%s가 늦는 동안 재탭·다른 쓰기·녹음은 받지 않는다, 떠나도 끝까지 간다 (codex 10)',
    async (name, run) => {
      const t = await opened({ initial: { clips: { voice2: A } } });
      if (name === 'save') await recordTake(t);
      const release = hold(t.store, name);
      void run(t);
      await flush();
      expect(t.view().busy).toBe(true);
      void run(t);
      void t.editor.remove('voice2');
      void t.editor.removeAll();
      void t.editor.setEnabled(true);
      void t.editor.save();
      t.editor.record('voice3');
      expect(t.mic.getUserMedia).toHaveBeenCalledTimes(name === 'save' ? 1 : 0);
      const count = t.views.length;
      t.editor.dispose(); // 쓰기 도중 화면을 떠난다
      release();
      await vi.runAllTimersAsync();
      expect(t.writes()).toBe(1);
      expect(t.views.length).toBe(count); // 떠난 화면에는 알리지 않는다
      // 다시 들어오면 최종 상태
      const again = new VoiceEditor(
        {
          voices: t.voices,
          recorder: t.mic.deps,
          decode: t.decode,
          isApplied: (slot) => slot in t.playing,
          player: t.player,
          music: t.music,
          now: () => 0,
        },
        () => undefined,
      );
      await flush();
      const expected = {
        save: { voice1: 'custom', voice2: 'custom' },
        remove: { voice2: 'default' },
        removeAll: { voice2: 'default' },
        setEnabled: { voice2: 'saved' },
      }[name];
      expect(again.view.slots).toMatchObject(expected);
    },
  );
});

describe('VoiceEditor 전체 삭제 확인 (codex 13)', () => {
  it('[그만두기]·뒤로는 창만 닫고 쓰기 0회, [지우기] 연타는 removeAll 1회', async () => {
    const t = await opened({ initial: { clips: { voice1: A, voice2: A }, broken: [] } });
    t.editor.askRemoveAll();
    expect(t.view().confirming).toBe(true);
    t.editor.record('voice1'); // 창 아래 입력은 막힌다
    t.editor.playSaved('voice1');
    expect(t.mic.getUserMedia).not.toHaveBeenCalled();
    expect(t.player.play).not.toHaveBeenCalled();
    t.editor.dismissConfirm();
    expect(t.view().confirming).toBe(false);
    expect(t.writes()).toBe(0);
    t.editor.askRemoveAll();
    void t.editor.confirmRemoveAll();
    void t.editor.confirmRemoveAll();
    await flush();
    expect(t.store.removeAll).toHaveBeenCalledTimes(1);
    expect(Object.values(t.view().slots)).toEqual(['default', 'default', 'default', 'default']);
    expect(t.view().confirming).toBe(false);
  });

  it('창이 없으면 confirmRemoveAll은 아무것도 지우지 않는다, 녹음 중에는 창이 열리지 않는다', async () => {
    const t = await opened({ initial: { clips: { voice1: A } } });
    await t.editor.confirmRemoveAll();
    t.editor.record('voice2');
    t.editor.askRemoveAll();
    expect(t.view().confirming).toBe(false);
    expect(t.writes()).toBe(0);
  });

  it('저장 상태를 못 읽었으면 창이 열리지 않는다', async () => {
    const t = await opened({ loadFails: true });
    t.editor.askRemoveAll();
    expect(t.view().confirming).toBe(false);
  });
});

describe('VoiceEditor 사용 중 판정 (실제 CustomVoices + 가짜 캐시, codex 11)', () => {
  it('저장은 true인데 적용 실패 → broken, 사용 수에서 빠진다. 정상 단계는 custom', async () => {
    const t = await opened({ initial: { clips: { voice2: A } } });
    t.refuse.set('voice1', 'false');
    await recordTake(t, 'voice1');
    await t.editor.save();
    expect(t.store.save).toHaveBeenCalledTimes(1);
    expect('voice1' in t.playing).toBe(false);
    expect(t.view().slots).toMatchObject({ voice1: 'broken', voice2: 'custom' });
    t.refuse.delete('voice1');
    await recordTake(t, 'voice1');
    await t.editor.save();
    expect(t.view().slots.voice1).toBe('custom');
    expect('voice1' in t.playing).toBe(true);
  });

  it('게임에서 재생 실패로 캐시만 지워진 단계 → saved (사용 중으로 보이지 않는다)', async () => {
    const t = await opened({ initial: { clips: { voice1: A, voice3: A } } });
    delete t.playing.voice1; // Sfx.playVoice가 재생하지 못한 녹음을 캐시에서 지운다
    expect(t.view().slots).toMatchObject({ voice1: 'saved', voice3: 'custom' });
  });
});

describe('VoiceEditor 미리 듣기 (codex 14)', () => {
  it('playSaved / preview는 저장된 clip / 새 take를 재생하고 앞 소리를 멈춘다', async () => {
    const t = await opened({ initial: { clips: { voice2: A } } });
    t.editor.playSaved('voice2');
    expect(t.played.at(-1)).toEqual(A);
    t.editor.playSaved('voice2');
    expect(t.player.stop).toHaveBeenCalled();
    expect(t.player.play).toHaveBeenCalledTimes(2);
    expect(t.music.quiet).toHaveBeenCalledTimes(1);
    expect(t.music.restore).not.toHaveBeenCalled(); // 앞 재생의 끝은 음악을 켜지 않는다
    t.endPreview();
    await flush();
    expect(t.music.restore).toHaveBeenCalledTimes(1);
    await recordTake(t, 'voice1');
    t.editor.preview();
    const phase = t.view().phase;
    expect(t.played.at(-1)).toBe(phase.kind === 'take' && phase.clip);
  });

  it('미리 듣기 중 녹음 시작 → 재생을 먼저 멈추고 음악 복귀는 녹음이 끝날 때 1회', async () => {
    const t = await opened({ initial: { clips: { voice2: A } } });
    t.editor.playSaved('voice2');
    t.editor.record('voice1');
    expect(t.player.stop).toHaveBeenCalled();
    await flush();
    expect(t.music.restore).not.toHaveBeenCalled();
    const { recorder } = await allowAndSpeak(t);
    await finishRecording(recorder);
    expect(t.music.quiet).toHaveBeenCalledTimes(1);
    expect(t.music.restore).toHaveBeenCalledTimes(1);
  });

  it('재생이 바로 실패해도 그 구간 음악 복귀 1회', async () => {
    const t = await opened({ initial: { clips: { voice2: A } } });
    t.player.play.mockImplementationOnce(() => Promise.resolve());
    t.editor.playSaved('voice2');
    await flush();
    expect(t.music.restore).toHaveBeenCalledTimes(1);
  });

  it('미리 듣기 중 save → 재생 멈춤과 음악 복귀 1회', async () => {
    const t = await opened();
    await recordTake(t);
    t.editor.preview();
    await t.editor.save();
    expect(t.music.restore).toHaveBeenCalledTimes(2); // 녹음 끝 + 미리 듣기 구간
    expect(t.music.quiet).toHaveBeenCalledTimes(2);
  });

  it('미리 듣기 중 remove / 전체 삭제 → 재생 멈춤, 음악 복귀 1회 (claude-review S3)', async () => {
    const t = await opened({ initial: { clips: { voice1: A, voice2: A } } });
    t.editor.playSaved('voice2');
    await t.editor.remove('voice2');
    expect(t.player.stop).toHaveBeenCalled();
    expect(t.music.restore).toHaveBeenCalledTimes(1);
    t.editor.playSaved('voice1');
    t.editor.askRemoveAll();
    await t.editor.confirmRemoveAll();
    expect(t.player.stop).toHaveBeenCalledTimes(4); // playSaved마다 1회 + 삭제마다 1회
    expect(t.music.quiet).toHaveBeenCalledTimes(2);
    expect(t.music.restore).toHaveBeenCalledTimes(2);
    t.endPreview();
    await flush();
    expect(t.music.restore).toHaveBeenCalledTimes(2);
  });

  it('미리 듣기 중 dispose → 멈춤, 음악 복귀 1회', async () => {
    const t = await opened({ initial: { clips: { voice2: A } } });
    t.editor.playSaved('voice2');
    t.editor.dispose();
    await flush();
    expect(t.player.stop).toHaveBeenCalled();
    expect(t.music.restore).toHaveBeenCalledTimes(1);
  });
});

describe('screenKey (버튼을 새로 그려 다시 받기까지 기다릴 때, 리뷰 B)', () => {
  it('단계·대상 칸·확인 창이 바뀔 때만 달라진다', async () => {
    const t = await opened({ initial: { clips: { voice2: A } } });
    const list = screenKey(t.view());
    await t.editor.setEnabled(false); // 글자·막힘만 바뀐다
    expect(screenKey(t.view())).toBe(list);
    t.editor.askRemoveAll();
    expect(screenKey(t.view())).not.toBe(list);
    t.editor.dismissConfirm();
    expect(screenKey(t.view())).toBe(list);
    await recordTake(t, 'voice1');
    const take1 = screenKey(t.view());
    expect(take1).not.toBe(list);
    t.editor.cancel();
    await recordTake(t, 'voice3');
    expect(screenKey(t.view())).not.toBe(take1);
  });
});
