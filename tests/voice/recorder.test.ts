import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE } from '../../src/config';
import {
  decodeVoice,
  pickMimeType,
  startRecording,
  type RecorderDeps,
  type RecordOutcome,
  type Recording,
} from '../../src/voice/recorder';

class FakeTrack extends EventTarget {
  stop = vi.fn();
}

class FakeStream {
  constructor(readonly tracks: FakeTrack[] = [new FakeTrack(), new FakeTrack()]) {}
  getTracks(): FakeTrack[] {
    return this.tracks;
  }
}

/** 이벤트를 저절로 내지 않는 가짜 recorder. 테스트가 data / end / fail로 직접 일으킨다 */
class FakeRecorder extends EventTarget {
  static all: FakeRecorder[] = [];
  static supported: readonly string[] = VOICE.mimeTypes;
  static failOn: 'constructor' | 'start' | 'stop' | null = null;
  static isTypeSupported(type: string): boolean {
    return FakeRecorder.supported.includes(type);
  }

  state: RecordingState = 'inactive';
  readonly mimeType: string;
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
    this.mimeType = options?.mimeType ?? 'audio/default';
    FakeRecorder.all.push(this);
  }

  data(text: string): void {
    this.dispatchEvent(Object.assign(new Event('dataavailable'), { data: new Blob([text]) }));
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
  } as unknown as RecorderDeps;
  return { asks, getUserMedia, deps };
}

const flush = () => vi.advanceTimersByTimeAsync(0);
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

/** 권한 허용까지 끝나 녹음 중인 상태 */
async function beginRecording() {
  const s = begin();
  const stream = new FakeStream();
  s.mic.asks[0]!.allow(stream);
  await flush();
  return { ...s, stream, recorder: FakeRecorder.all[0]! };
}

function expectReleased(stream: FakeStream): void {
  for (const track of stream.tracks) expect(track.stop).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
}

const textOf = (outcome: RecordOutcome | null): Promise<string> => {
  if (outcome?.kind !== 'recorded') throw new Error(`녹음되지 않음: ${JSON.stringify(outcome)}`);
  return outcome.blob.text();
};

const unhandled = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  FakeRecorder.all = [];
  FakeRecorder.supported = VOICE.mimeTypes;
  FakeRecorder.failOn = null;
  unhandled.mockClear();
  process.on('unhandledRejection', unhandled);
});

afterEach(() => {
  vi.useRealTimers();
  process.off('unhandledRejection', unhandled);
});

describe('형식 선택', () => {
  it('지원하는 첫 후보, 없으면 undefined', () => {
    const [first, second] = VOICE.mimeTypes;
    expect(pickMimeType(VOICE.mimeTypes, () => true)).toBe(first);
    expect(pickMimeType(VOICE.mimeTypes, (t) => t === second)).toBe(second);
    expect(pickMimeType(VOICE.mimeTypes, () => false)).toBeUndefined();
  });

  it('고른 형식으로 녹음하고 결과에도 남긴다', async () => {
    const { recording, recorder, box } = await beginRecording();
    expect(recorder.options).toEqual({ mimeType: VOICE.mimeTypes[0] });
    recording.stop();
    recorder.data('a');
    recorder.end();
    await flush();
    expect(box.outcome).toMatchObject({ blob: { type: VOICE.mimeTypes[0] } });
  });

  it('모두 미지원이면 브라우저 기본 형식으로 시작한다', async () => {
    FakeRecorder.supported = [];
    const { recorder, onStart } = await beginRecording();
    expect(recorder.options?.mimeType).toBeUndefined();
    expect(recorder.start).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledTimes(1);
  });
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
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('ab');
    expectReleased(stream);
  });

  it('마지막 조각과 stop 이벤트가 따로 와도 순서대로 담는다', async () => {
    const { recording, recorder, box } = await beginRecording();
    recorder.data('a');
    recording.stop();
    await flush();
    expect(box.outcome).toBeNull();
    recorder.data('b');
    await flush();
    expect(box.outcome).toBeNull();
    recorder.end();
    await flush();
    expect(await textOf(box.outcome)).toBe('ab');
  });

  it('3000ms에 자동 종료', async () => {
    const { recorder, stream, box } = await beginRecording();
    await vi.advanceTimersByTimeAsync(2999);
    expect(recorder.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    recorder.data('a');
    recorder.end();
    await flush();
    expect(box.outcome?.kind).toBe('recorded');
    expectReleased(stream);
  });

  it('권한을 기다린 시간은 상한에 넣지 않는다', async () => {
    const { mic, onStart } = begin();
    await vi.advanceTimersByTimeAsync(5000);
    expect(onStart).not.toHaveBeenCalled();
    mic.asks[0]!.allow(new FakeStream());
    await flush();
    expect(onStart).toHaveBeenCalledTimes(1);
    const recorder = FakeRecorder.all[0]!;
    await vi.advanceTimersByTimeAsync(2999);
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
    recorder.data('a');
    recorder.end();
    await flush();
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expect(box.outcome?.kind).toBe('recorded');
    expectReleased(stream);
  });

  it('데이터 0바이트 → empty', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recording.stop();
    recorder.data('');
    recorder.end();
    await flush();
    expect(box.outcome).toEqual({ kind: 'error', error: 'empty' });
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
    expect(await recording.done).toEqual({ kind: 'cancelled' });
    expectReleased(stream);
  });

  it('stop() 뒤 이벤트 전에 cancel() → 바로 끝나고 늦은 데이터는 버린다', async () => {
    const { recording, recorder, stream, box } = await beginRecording();
    recording.stop();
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
    await flush();
    expect(box.outcome).toEqual({ kind: 'error', error: 'failed' });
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
