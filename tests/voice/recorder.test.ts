import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE } from '../../src/config';
import {
  decodeVoice,
  startRecording,
  type RecorderDeps,
  type RecordOutcome,
  type Recording,
} from '../../src/voice/recorder';

class FakeTrack extends EventTarget {
  readyState: MediaStreamTrackState = 'live';
  stop = vi.fn();
}

/** 숨김 상태와 남은 리스너 수를 볼 수 있는 가짜 document */
class FakePage extends EventTarget {
  hidden = false;
  readonly listeners = new Set<unknown>();
  override addEventListener(...args: Parameters<EventTarget['addEventListener']>): void {
    this.listeners.add(args[1]);
    super.addEventListener(...args);
  }
  override removeEventListener(...args: Parameters<EventTarget['removeEventListener']>): void {
    this.listeners.delete(args[1]);
    super.removeEventListener(...args);
  }
  show(visible: boolean): void {
    this.hidden = !visible;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}
let page = new FakePage();

class FakeStream {
  constructor(readonly tracks: FakeTrack[] = [new FakeTrack(), new FakeTrack()]) {}
  getTracks(): FakeTrack[] {
    return this.tracks;
  }
}

/** 이벤트를 저절로 내지 않는 가짜 recorder. 테스트가 data / end / fail로 직접 일으킨다 */
class FakeRecorder extends EventTarget {
  static all: FakeRecorder[] = [];
  static failOn: 'constructor' | 'start' | 'stop' | null = null;

  state: RecordingState = 'inactive';
  mimeType = 'audio/default';
  start = vi.fn(() => {
    if (FakeRecorder.failOn === 'start') throw new Error('start');
    this.state = 'recording';
  });
  stop = vi.fn(() => {
    if (FakeRecorder.failOn === 'stop') throw new Error('stop');
    this.state = 'inactive';
  });

  constructor(
    readonly stream: FakeStream,
    readonly options?: MediaRecorderOptions,
  ) {
    super();
    if (FakeRecorder.failOn === 'constructor') throw new Error('constructor');
    FakeRecorder.all.push(this);
  }

  data(text: string, type = ''): void {
    const data = new Blob([text], { type });
    this.dispatchEvent(Object.assign(new Event('dataavailable'), { data }));
  }
  end(): void {
    this.state = 'inactive';
    this.dispatchEvent(new Event('stop'));
  }
  fail(): void {
    this.dispatchEvent(new Event('error'));
  }
}

/** 권한 응답을 테스트가 정하는 getUserMedia */
function fakeMic() {
  const asks: { allow: (s: FakeStream) => void; deny: (e: unknown) => void }[] = [];
  const getUserMedia = vi.fn(
    () => new Promise<FakeStream>((resolve, reject) => asks.push({ allow: resolve, deny: reject })),
  );
  const deps = {
    mediaDevices: { getUserMedia },
    Recorder: FakeRecorder,
    page,
  } as unknown as RecorderDeps;
  return { asks, getUserMedia, deps };
}

const flush = () => vi.advanceTimersByTimeAsync(0);
/** 중지 요청 뒤 더 받는 시간을 보낸다. 이때 recorder와 마이크가 꺼진다 */
const passTail = () => vi.advanceTimersByTimeAsync(VOICE.tailMs);
const domError = (name: string) => new DOMException('', name);

/** 끝났는지 기다리지 않고 볼 수 있게 결과를 담아 둔다 */
function watch(recording: Recording): { outcome: RecordOutcome | null } {
  const box: { outcome: RecordOutcome | null } = { outcome: null };
  void recording.done.then((o) => (box.outcome = o));
  return box;
}

function begin(mic = fakeMic()) {
  const onStart = vi.fn();
  const recording = startRecording(mic.deps, { ...VOICE, onStart });
  return { mic, onStart, recording, box: watch(recording) };
}

/** 권한을 받았지만 첫 조각은 아직인 상태 */
async function beginWaiting() {
  const s = begin();
  const stream = new FakeStream();
  s.mic.asks[0]!.allow(stream);
  await flush();
  return { ...s, stream, recorder: FakeRecorder.all[0]! };
}

/** 첫 조각 '0'까지 받아 녹음 중인 상태 */
async function beginRecording() {
  const s = await beginWaiting();
  s.recorder.data('0');
  return s;
}

function expectTracksStopped(stream: FakeStream): void {
  for (const track of stream.tracks) expect(track.stop).toHaveBeenCalledTimes(1);
}

/** 마이크·타이머·리스너가 하나도 남지 않았다 */
function expectReleased(stream: FakeStream): void {
  expectTracksStopped(stream);
  expect(vi.getTimerCount()).toBe(0);
  expect(page.listeners.size).toBe(0);
}

const FAILED: RecordOutcome = { kind: 'error', error: 'failed' };
const CANCELLED: RecordOutcome = { kind: 'cancelled' };

const textOf = (outcome: RecordOutcome | null): Promise<string> => {
  if (outcome?.kind !== 'recorded') throw new Error(`녹음되지 않음: ${JSON.stringify(outcome)}`);
  return outcome.blob.text();
};

const unhandled = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  page = new FakePage();
  FakeRecorder.all = [];
  FakeRecorder.failOn = null;
  unhandled.mockClear();
  process.on('unhandledRejection', unhandled);
});

afterEach(() => {
  vi.useRealTimers();
  process.off('unhandledRejection', unhandled);
});

it('형식을 넘기지 않고, blob의 형식은 recorder.mimeType이다', async () => {
  const { recording, recorder, onStart, box } = await beginRecording();
  expect(recorder.options).toBeUndefined();
  expect(onStart).toHaveBeenCalledTimes(1);
  recording.stop();
  await passTail();
  recorder.data('a');
  recorder.end();
  await flush();
  expect(box.outcome).toMatchObject({ blob: { type: recorder.mimeType } });
});

it('stop 뒤 recorder.mimeType이 비어도 조각의 형식을 남긴다', async () => {
  const { recording, recorder, box } = await beginRecording();
  recording.stop();
  await passTail();
  recorder.mimeType = '';
  recorder.data('a', 'audio/webm');
  recorder.end();
  await flush();
  expect(box.outcome).toMatchObject({ kind: 'recorded', blob: { type: 'audio/webm' } });
});

describe('시작하지 못하는 경우', () => {
  it.each(['mediaDevices', 'Recorder'] as const)('%s 없음 → unsupported', async (missing) => {
    const mic = fakeMic();
    const deps = { ...mic.deps, [missing]: undefined };
    const outcome = await startRecording(deps, VOICE).done;
    expect(outcome).toEqual({ kind: 'error', error: 'unsupported' });
    expect(mic.getUserMedia).not.toHaveBeenCalled();
  });

  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'no-device'],
    ['NotReadableError', 'failed'],
  ])('%s → %s', async (name, error) => {
    const { mic, box, onStart } = begin();
    mic.asks[0]!.deny(domError(name));
    await flush();
    expect(box.outcome).toEqual({ kind: 'error', error });
    expect(onStart).not.toHaveBeenCalled();
  });

  it.each(['constructor', 'start'] as const)('recorder %s 예외 → failed', async (failOn) => {
    FakeRecorder.failOn = failOn;
    const { mic, box, onStart } = begin();
    const stream = new FakeStream();
    mic.asks[0]!.allow(stream);
    await flush();
    expect(box.outcome).toEqual({ kind: 'error', error: 'failed' });
    expect(onStart).not.toHaveBeenCalled();
    expectReleased(stream);
  });
});

describe('종료', () => {
  it('stop() → 받은 조각을 모두 담고 마이크를 끈다', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recorder.data('a');
    recorder.data('b');
    recording.stop();
    await passTail();
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('0ab');
    expectReleased(stream);
  });

  it('마지막 조각과 stop 이벤트가 따로 와도 순서대로 담는다', async () => {
    const { recording, recorder, box } = await beginRecording();
    recorder.data('a');
    recording.stop();
    await passTail();
    expect(box.outcome).toBeNull();
    recorder.data('b');
    await flush();
    expect(box.outcome).toBeNull();
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('0ab');
  });

  it('3000ms에 자동 종료', async () => {
    const { recorder, stream, box } = await beginRecording();
    await vi.advanceTimersByTimeAsync(3099);
    expect(recorder.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    recorder.data('a');
    recorder.end();
    await flush();
    expect(box.outcome?.kind).toBe('recorded');
    expectReleased(stream);
  });

  it.each(['수동 중지', '3000ms 상한'])('%s: 마지막 이벤트 전에 마이크를 끈다', async (how) => {
    const { recording, recorder, stream, box } = await beginRecording();
    if (how === '수동 중지') recording.stop();
    else await vi.advanceTimersByTimeAsync(3000);
    await passTail();
    expectTracksStopped(stream);
    expect(vi.getTimerCount()).toBe(1); // stop 이벤트를 기다리는 기한
    expect(box.outcome).toBeNull();
    recorder.data('a');
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('0a');
    expectReleased(stream);
  });

  it('권한을 기다린 시간은 상한에 넣지 않는다', async () => {
    const { mic, onStart } = begin();
    await vi.advanceTimersByTimeAsync(5000);
    expect(onStart).not.toHaveBeenCalled();
    mic.asks[0]!.allow(new FakeStream());
    await flush();
    const recorder = FakeRecorder.all[0]!;
    recorder.data('0');
    expect(onStart).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3099);
    expect(recorder.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
  });

  it.each(['수동 먼저', '타이머 먼저'])('수동 중지와 상한이 같은 시각 (%s)', async (order) => {
    const { recording, recorder, stream, box } = await beginRecording();
    if (order === '수동 먼저') {
      await vi.advanceTimersByTimeAsync(2999);
      vi.setSystemTime(Date.now() + 1);
      recording.stop();
      await vi.advanceTimersByTimeAsync(1);
    } else {
      await vi.advanceTimersByTimeAsync(3000);
      recording.stop();
    }
    await passTail();
    recorder.data('a');
    recorder.end();
    await flush();
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expect(box.outcome?.kind).toBe('recorded');
    expectReleased(stream);
  });
});

describe('취소', () => {
  it('녹음 중 cancel()', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recorder.data('a');
    recording.cancel();
    expectReleased(stream);
    recorder.end();
    await flush();
    expect(box.outcome).toEqual({ kind: 'cancelled' });
  });

  it('권한 대기 중 cancel() → 늦게 온 스트림을 바로 끈다', async () => {
    const { mic, recording, onStart, box } = begin();
    recording.cancel();
    await flush();
    expect(box.outcome).toEqual({ kind: 'cancelled' });
    const stream = new FakeStream();
    mic.asks[0]!.allow(stream);
    await flush();
    expectReleased(stream);
    expect(FakeRecorder.all).toHaveLength(0);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('허용 직후 같은 호출 스택에서 cancel()', async () => {
    const { mic, recording, onStart, box } = begin();
    const stream = new FakeStream();
    mic.asks[0]!.allow(stream);
    recording.cancel();
    await flush();
    expect(box.outcome).toEqual({ kind: 'cancelled' });
    expectReleased(stream);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('onStart 안에서 cancel()해도 타이머가 남지 않는다', async () => {
    const mic = fakeMic();
    const recording = startRecording(mic.deps, { ...VOICE, onStart: () => recording.cancel() });
    const stream = new FakeStream();
    mic.asks[0]!.allow(stream);
    await flush();
    FakeRecorder.all[0]!.data('0');
    expect(await recording.done).toEqual(CANCELLED);
    expectReleased(stream);
  });

  it('stop() 뒤 이벤트 전에 cancel() → 바로 끝나고 늦은 데이터는 버린다', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recording.stop();
    await passTail();
    recording.cancel();
    await flush();
    expect(box.outcome).toEqual({ kind: 'cancelled' });
    recorder.data('a');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual({ kind: 'cancelled' });
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expectReleased(stream);
  });

  it.each(['허용', '거부'])('A 대기 중 stop() → B 시작 → A %s: B는 그대로', async (answer) => {
    const mic = fakeMic();
    const a = begin(mic);
    a.recording.stop();
    await flush();
    expect(a.box.outcome).toEqual({ kind: 'cancelled' });

    const b = begin(mic);
    const streamB = new FakeStream();
    mic.asks[1]!.allow(streamB);
    await flush();
    FakeRecorder.all[0]!.data('0');
    const streamA = new FakeStream();
    if (answer === '허용') mic.asks[0]!.allow(streamA);
    else mic.asks[0]!.deny(domError('NotAllowedError'));
    await flush();

    if (answer === '허용')
      for (const track of streamA.tracks) expect(track.stop).toHaveBeenCalledTimes(1);
    expect(a.onStart).not.toHaveBeenCalled();
    expect(b.onStart).toHaveBeenCalledTimes(1);
    expect(b.box.outcome).toBeNull();
    for (const track of streamB.tracks) expect(track.stop).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(1);

    // 미처리 예외는 진짜 매크로태스크 뒤에 알려진다
    vi.useRealTimers();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandled).not.toHaveBeenCalled();
    b.recording.cancel();
  });
});

describe('녹음 중 오류', () => {
  it('error 뒤 stop 이벤트가 와도, 다시 stop()·cancel()해도 결과는 처음 하나', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recorder.data('a');
    recorder.fail();
    recorder.end();
    recording.stop();
    recording.stop();
    recording.cancel();
    await flush();
    expect(box.outcome).toEqual({ kind: 'error', error: 'failed' });
    expectReleased(stream);
  });

  it('트랙이 끊기면 부분 녹음을 버린다', async () => {
    const { recorder, stream, box } = await beginRecording();
    stream.tracks[0]!.dispatchEvent(new Event('ended'));
    recorder.data('a');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual({ kind: 'error', error: 'failed' });
    expectReleased(stream);
  });

  it('요청하지 않은 stop 이벤트가 트랙 ended보다 먼저 와도 failed', async () => {
    const { recorder, stream, box } = await beginRecording();
    recorder.data('a');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual({ kind: 'error', error: 'failed' });
    expectReleased(stream);
  });

  it('recorder.stop() 예외 → failed', async () => {
    const { recording, stream, box } = await beginRecording();
    FakeRecorder.failOn = 'stop';
    recording.stop();
    await passTail();
    expect(box.outcome).toEqual({ kind: 'error', error: 'failed' });
    expectReleased(stream);
  });
});

describe('첫 조각', () => {
  it('첫 조각이 온 때부터 3000ms를 녹음하고, 첫 조각도 담는다', async () => {
    const { recorder, onStart, stream, box } = await beginWaiting();
    await vi.advanceTimersByTimeAsync(200);
    expect(onStart).not.toHaveBeenCalled();
    recorder.data('0');
    expect(onStart).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3099);
    recorder.data('1');
    expect(recorder.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    recorder.end();
    await flush();
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(await textOf(box.outcome)).toBe('01');
    expectReleased(stream);
  });

  it('빈 조각은 시작으로 보지 않는다. 2000ms에 failed', async () => {
    const { recorder, onStart, stream, box } = await beginWaiting();
    recorder.data('');
    await vi.advanceTimersByTimeAsync(1999);
    recorder.data('');
    await flush();
    expect(box.outcome).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(box.outcome).toEqual(FAILED);
    recorder.data('늦음');
    expect(onStart).not.toHaveBeenCalled();
    expectReleased(stream);
  });

  it('1999ms에 와도 정상이고, 다음 조각은 상한을 늘리지 않는다', async () => {
    const { recorder, stream, box } = await beginWaiting();
    await vi.advanceTimersByTimeAsync(1999);
    recorder.data('0');
    await vi.advanceTimersByTimeAsync(2);
    recorder.data('1');
    await vi.advanceTimersByTimeAsync(3097);
    expect(recorder.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('01');
    expectReleased(stream);
  });

  it('그 전에 stop() → cancelled', async () => {
    const { recording, recorder, onStart, stream, box } = await beginWaiting();
    recording.stop();
    recorder.data('0');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual(CANCELLED);
    expect(onStart).not.toHaveBeenCalled();
    expectReleased(stream);
  });
});

describe('끝나지 않는 녹음', () => {
  it('중지 뒤 stop 이벤트가 없으면 2000ms에 failed, 늦은 이벤트는 무시', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recording.stop();
    await passTail();
    await vi.advanceTimersByTimeAsync(1999);
    expect(box.outcome).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(box.outcome).toEqual(FAILED);
    recorder.data('1');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual(FAILED);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expectReleased(stream);
  });

  it('onStart 안에서 stop(): 상한 타이머가 없고, 마지막 조각은 기한을 늘리지 않는다', async () => {
    const mic = fakeMic();
    const recording = startRecording(mic.deps, { ...VOICE, onStart: () => recording.stop() });
    const box = watch(recording);
    const stream = new FakeStream();
    mic.asks[0]!.allow(stream);
    await flush();
    const recorder = FakeRecorder.all[0]!;
    recorder.data('0');
    expect(vi.getTimerCount()).toBe(1);
    await passTail();
    await vi.advanceTimersByTimeAsync(1999);
    recorder.data('1');
    await flush();
    expect(box.outcome).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(box.outcome).toEqual(FAILED);
    expectReleased(stream);
  });

  it.each(['수동 중지', '3000ms 상한'])('이벤트 없이 끊긴 트랙은 %s에서 failed', async (how) => {
    const { recording, recorder, stream, box } = await beginRecording();
    stream.tracks[0]!.readyState = 'ended';
    if (how === '수동 중지') recording.stop();
    else await vi.advanceTimersByTimeAsync(3000);
    recorder.data('1');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual(FAILED);
    expectReleased(stream);
  });
});

describe('끝소리를 더 받는 100ms', () => {
  it.each(['수동 중지', '3000ms 상한'])('%s 뒤 99ms까지 켜져 있고 100ms에 꺼진다', async (how) => {
    const { recording, recorder, stream, box } = await beginRecording();
    if (how === '수동 중지') recording.stop();
    else await vi.advanceTimersByTimeAsync(3000);
    await vi.advanceTimersByTimeAsync(50);
    recording.stop(); // 다시 눌러도 기한은 그대로
    await vi.advanceTimersByTimeAsync(49);
    recorder.data('1');
    expect(recorder.stop).not.toHaveBeenCalled();
    for (const track of stream.tracks) expect(track.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expectTracksStopped(stream);
    expect(box.outcome).toBeNull();
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('01');
    expectReleased(stream);
  });

  it.each<[string, (s: Awaited<ReturnType<typeof beginRecording>>) => void, RecordOutcome]>([
    ['취소', (s) => s.recording.cancel(), CANCELLED],
    ['숨김', () => page.show(false), CANCELLED],
    ['트랙 ended', (s) => s.stream.tracks[0]!.dispatchEvent(new Event('ended')), FAILED],
  ])('%s은 바로 끝낸다', async (_name, act, outcome) => {
    const s = await beginRecording();
    s.recording.stop();
    await vi.advanceTimersByTimeAsync(50);
    act(s);
    expectReleased(s.stream);
    s.recorder.data('늦음');
    s.recorder.end();
    await flush();
    expect(s.box.outcome).toEqual(outcome);
  });

  it('그동안 이벤트 없이 끊긴 트랙도 failed', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recording.stop();
    stream.tracks[0]!.readyState = 'ended';
    await passTail();
    recorder.end();
    await flush();
    expect(box.outcome).toEqual(FAILED);
    expectReleased(stream);
  });
});

describe('화면 이탈', () => {
  it.each([
    ['첫 조각 전', beginWaiting, 0],
    ['녹음 중', beginRecording, 1],
  ])('%s 숨김 → cancelled', async (_when, prepare, starts) => {
    const { recorder, onStart, stream, box } = await prepare();
    page.show(false);
    recorder.data('늦음');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual(CANCELLED);
    expect(onStart).toHaveBeenCalledTimes(starts);
    expectReleased(stream);
  });

  it('보이는 상태의 visibilitychange로는 끝내지 않는다', async () => {
    const { recording, box } = await beginRecording();
    page.show(true);
    await flush();
    expect(box.outcome).toBeNull();
    recording.cancel();
  });

  it('권한 대기 중 숨겼다가 돌아와 허용 → 정상 녹음', async () => {
    const { mic, recording, onStart, box } = begin();
    page.show(false);
    page.show(true);
    const stream = new FakeStream();
    mic.asks[0]!.allow(stream);
    await flush();
    const recorder = FakeRecorder.all[0]!;
    recorder.data('0');
    expect(onStart).toHaveBeenCalledTimes(1);
    recording.stop();
    await passTail();
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('0');
    expectReleased(stream);
  });

  it('숨긴 채 허용 → 녹음하지 않고 cancelled', async () => {
    const { mic, onStart, box } = begin();
    page.show(false);
    await flush();
    expect(box.outcome).toBeNull();
    const stream = new FakeStream();
    mic.asks[0]!.allow(stream);
    await flush();
    expect(box.outcome).toEqual(CANCELLED);
    expect(FakeRecorder.all).toHaveLength(0);
    expect(onStart).not.toHaveBeenCalled();
    expectReleased(stream);
  });
});

describe('decodeVoice', () => {
  it('성공하면 버퍼, 실패하면 null', async () => {
    const buffer = {} as AudioBuffer;
    const blob = new Blob(['a']);
    expect(await decodeVoice({ decodeAudioData: () => Promise.resolve(buffer) }, blob)).toBe(
      buffer,
    );
    expect(
      await decodeVoice({ decodeAudioData: () => Promise.reject(new Error('decode')) }, blob),
    ).toBeNull();
  });
});
