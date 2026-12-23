// 목소리 테스트의 가짜 장치·저장소 (V3-01 recorder, V3-03 CustomVoices, V3-05 화면 흐름이 같이 쓴다)

import { vi } from 'vitest';
import type { VoiceData, VoiceStore } from '../../src/storage/voiceStore';
import type { VoiceClip, VoiceSlot } from '../../src/voice/clip';
import type { RecorderDeps } from '../../src/voice/recorder';

export class FakeTrack extends EventTarget {
  readyState: MediaStreamTrackState = 'live';
  stop = vi.fn();
}

/** 숨김 상태와 남은 리스너 수를 볼 수 있는 가짜 document */
export class FakePage extends EventTarget {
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

export class FakeStream {
  constructor(readonly tracks: FakeTrack[] = [new FakeTrack(), new FakeTrack()]) {}
  getTracks(): FakeTrack[] {
    return this.tracks;
  }
}

/** 이벤트를 저절로 내지 않는 가짜 recorder. 테스트가 data / end / fail로 직접 일으킨다 */
export class FakeRecorder extends EventTarget {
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
export function fakeMicOn(page: FakePage) {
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

export const clip = (value: number): VoiceClip => ({
  sampleRate: 48000,
  samples: new Float32Array([value, value]),
});
/** 메모리 저장소. fail에 넣은 이름의 작업은 실패한다 */
export function fakeStore(initial: Partial<VoiceData> = {}) {
  const data: VoiceData = { enabled: true, clips: {}, broken: [], ...initial };
  const fail = new Set<keyof VoiceStore>();
  const write = async (name: keyof VoiceStore, run: () => void): Promise<boolean> => {
    await Promise.resolve();
    if (fail.has(name)) return false;
    run();
    return true;
  };
  const store = {
    load: vi.fn(async (): Promise<VoiceData | null> => {
      await Promise.resolve();
      return fail.has('load')
        ? null
        : { enabled: data.enabled, clips: { ...data.clips }, broken: [...data.broken] };
    }),
    save: vi.fn((slot: VoiceSlot, value: VoiceClip) =>
      write('save', () => (data.clips[slot] = value)),
    ),
    remove: vi.fn((slot: VoiceSlot) => write('remove', () => delete data.clips[slot])),
    removeAll: vi.fn(() => write('removeAll', () => (data.clips = {}))),
    setEnabled: vi.fn((enabled: boolean) => write('setEnabled', () => (data.enabled = enabled))),
  } satisfies VoiceStore;
  return { store, data, fail };
}

/** 재생 캐시를 흉내 낸다. playing = 지금 나오는 사용자 음성 */
export function fakeApply() {
  const playing: Partial<Record<VoiceSlot, VoiceClip>> = {};
  const refuse = new Map<VoiceSlot, 'false' | 'throw'>();
  const apply = vi.fn((slot: VoiceSlot, value: VoiceClip | null): boolean => {
    if (!value) {
      delete playing[slot];
      return true;
    }
    if (refuse.get(slot) === 'throw') throw new Error('apply');
    if (refuse.get(slot) === 'false') return false;
    playing[slot] = value;
    return true;
  });
  /** 소리를 넣은 호출 수 (지우기 제외) */
  const applied = (): number => apply.mock.calls.filter(([, value]) => value).length;
  return { apply, playing, refuse, applied };
}
