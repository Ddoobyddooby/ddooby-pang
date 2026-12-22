import { afterEach, describe, expect, it, vi } from 'vitest';
import { IndexedDbVoiceStore, parseClip } from '../../src/storage/voiceStore';
import type { VoiceClip } from '../../src/voice/clip';

const clip = (value = 0.5, length = 4): VoiceClip => ({
  sampleRate: 48000,
  samples: new Float32Array(length).fill(value),
});
const raw = (over: Record<string, unknown> = {}): unknown => ({ version: 1, ...clip(), ...over });

interface FakeRequest {
  result?: unknown;
  onsuccess?: () => void;
  onerror?: (e: { preventDefault(): void; stopPropagation(): void }) => void;
  onblocked?: () => void;
  onupgradeneeded?: () => void;
}

interface FakeOptions {
  /** success: 바로 열림, manual: 테스트가 직접 이벤트를 부른다 */
  open?: 'success' | 'throw' | 'error' | 'manual';
  /** 요청은 성공하지만 트랜잭션이 중단된다 (용량 부족) */
  abortAtCommit?: boolean;
  /** 이 순번(0부터)의 요청에서 예외 */
  throwAt?: number;
  /** 이 키를 읽는 요청만 error 이벤트 */
  errorKey?: string;
  /** 첫 트랜잭션이 complete도 abort도 스스로 내지 않는다. committing이면 abort()도 예외를 던진다 */
  hang?: 'waiting' | 'committing';
}

/** 이벤트 순서만 흉내 내는 최소한의 IDBFactory. 실제 읽고 쓰기는 브라우저에서 확인한다 */
function fakeDb(options: FakeOptions = {}) {
  const data: Record<string, Map<string, unknown>> = { voices: new Map(), settings: new Map() };
  const abort = vi.fn();
  const close = vi.fn();
  const openRequest: FakeRequest = {};
  let calls = 0;
  let hang = options.hang;
  const hung: { complete?: () => void } = {};

  const transaction = () => {
    const staged: (() => void)[] = [];
    let aborted = false;
    const hanging = hang;
    hang = undefined;
    const tx = {
      oncomplete: undefined as (() => void) | undefined,
      onabort: undefined as (() => void) | undefined,
      abort: () => {
        abort();
        if (hanging === 'committing') throw new Error('InvalidStateError');
        aborted = true;
        queueMicrotask(() => tx.onabort?.());
      },
      objectStore: (name: string) => {
        const map = data[name]!;
        const request = (key: string, run: () => unknown): FakeRequest => {
          if (calls++ === options.throwAt) throw new Error('request');
          const req: FakeRequest = {};
          queueMicrotask(() => {
            if (aborted) return;
            if (key === options.errorKey) {
              let prevented = false;
              req.onerror?.({
                preventDefault: () => (prevented = true),
                stopPropagation: () => undefined,
              });
              if (!prevented) tx.abort();
              return;
            }
            req.result = run();
            req.onsuccess?.();
          });
          return req;
        };
        return {
          get: (key: string) => request(key, () => map.get(key)),
          put: (value: unknown, key: string) =>
            request(key, () => staged.push(() => map.set(key, value))),
          delete: (key: string) => request(key, () => staged.push(() => map.delete(key))),
        };
      },
    };
    const commit = (): void => {
      if (aborted) return;
      if (options.abortAtCommit) {
        tx.onabort?.();
        return;
      }
      for (const write of staged) write();
      tx.oncomplete?.();
    };
    if (hanging) hung.complete = commit;
    else setTimeout(commit, 0);
    return tx;
  };

  const factory = {
    open: () => {
      if (options.open === 'throw') throw new Error('open');
      openRequest.result = { transaction, close };
      queueMicrotask(() => {
        if (options.open === 'error')
          openRequest.onerror?.({
            preventDefault: () => undefined,
            stopPropagation: () => undefined,
          });
        else if (options.open !== 'manual') openRequest.onsuccess?.();
      });
      return openRequest;
    },
  } as unknown as IDBFactory;
  return { factory, data, abort, close, openRequest, hung };
}

afterEach(() => vi.useRealTimers());

describe('parseClip', () => {
  it('정상 값은 소리와 sampleRate를 그대로 준다', () => {
    expect(parseClip(raw())).toEqual(clip());
  });

  it('경계값: 8000·96000Hz, 6초, 절댓값 1은 받는다', () => {
    expect(parseClip(raw({ sampleRate: 8000, samples: new Float32Array(48000) }))).not.toBeNull();
    expect(parseClip(raw({ sampleRate: 96000 }))).not.toBeNull();
    expect(parseClip(raw({ samples: new Float32Array([1, -1]) }))).not.toBeNull();
  });

  it.each([
    ['null', null],
    ['문자열', 'voice'],
    ['version 없음', { ...clip() }],
    ['version 2', raw({ version: 2 })],
    ['sampleRate 7999', raw({ sampleRate: 7999 })],
    ['sampleRate 96001', raw({ sampleRate: 96001 })],
    ['sampleRate 소수', raw({ sampleRate: 44100.5 })],
    ['sampleRate 문자열', raw({ sampleRate: '48000' })],
    ['samples 일반 배열', raw({ samples: [0.1, 0.2] })],
    ['길이 0', raw({ samples: new Float32Array(0) })],
    ['6초 초과', raw({ sampleRate: 8000, samples: new Float32Array(48001) })],
    ['NaN', raw({ samples: new Float32Array([0, NaN]) })],
    ['무한대', raw({ samples: new Float32Array([0, Infinity]) })],
    ['절댓값 1 초과', raw({ samples: new Float32Array([0, -1.01]) })],
  ])('%s → null', (_name, value) => {
    expect(parseClip(value)).toBeNull();
  });
});

describe('IndexedDbVoiceStore', () => {
  /** 네 가지 쓰기를 모두 부른다 */
  const writes = async (store: IndexedDbVoiceStore): Promise<boolean[]> => [
    await store.save('voice1', clip()),
    await store.remove('voice1'),
    await store.removeAll(),
    await store.setEnabled(false),
  ];
  const ALL_FAILED = [false, false, false, false];

  it('factory가 없으면 load는 null, 쓰기는 false', async () => {
    const store = new IndexedDbVoiceStore(undefined);
    expect(await store.load()).toBeNull();
    expect(await writes(store)).toEqual(ALL_FAILED);
  });

  it.each(['throw', 'error'] as const)('open %s → null·false', async (open) => {
    const store = new IndexedDbVoiceStore(fakeDb({ open }).factory);
    expect(await store.load()).toBeNull();
    expect(await writes(store)).toEqual(ALL_FAILED);
  });

  it('open blocked → 실패, 늦게 열린 연결은 닫는다', async () => {
    const db = fakeDb({ open: 'manual' });
    const saved = new IndexedDbVoiceStore(db.factory).save('voice1', clip());
    db.openRequest.onblocked?.();
    expect(await saved).toBe(false);
    db.openRequest.onsuccess?.();
    expect(db.close).toHaveBeenCalledTimes(1);
  });

  it('open 무응답 → 3초에 실패, 늦게 열린 연결은 닫는다', async () => {
    vi.useFakeTimers();
    const db = fakeDb({ open: 'manual' });
    const done = vi.fn();
    void new IndexedDbVoiceStore(db.factory).load().then(done);
    await vi.advanceTimersByTimeAsync(2999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledWith(null);
    db.openRequest.onsuccess?.();
    expect(db.close).toHaveBeenCalledTimes(1);
  });

  it('비어 있으면 기본값, 연결은 닫는다', async () => {
    const db = fakeDb();
    const store = new IndexedDbVoiceStore(db.factory);
    expect(await store.load()).toEqual({ enabled: true, clips: {}, broken: [] });
    expect(db.close).toHaveBeenCalledTimes(1);
  });

  it('complete면 true이고 다시 읽힌다', async () => {
    const store = new IndexedDbVoiceStore(fakeDb().factory);
    expect(await store.save('voice1', clip(0.1))).toBe(true);
    expect(await store.save('voice3', clip(0.3))).toBe(true);
    expect(await store.setEnabled(false)).toBe(true);
    expect(await store.load()).toEqual({
      enabled: false,
      clips: { voice1: clip(0.1), voice3: clip(0.3) },
      broken: [],
    });
    expect(await store.remove('voice1')).toBe(true);
    expect((await store.load())?.clips).toEqual({ voice3: clip(0.3) });
    expect(await store.removeAll()).toBe(true);
    expect(await store.load()).toEqual({ enabled: false, clips: {}, broken: [] });
  });

  it('요청 success 뒤 트랜잭션이 abort되면 false', async () => {
    const db = fakeDb({ abortAtCommit: true });
    db.data.voices!.set('voice1', raw());
    expect(await writes(new IndexedDbVoiceStore(db.factory))).toEqual(ALL_FAILED);
    expect(db.data.voices!.get('voice1')).toEqual(raw());
  });

  it('전체 삭제·읽기 도중 예외 → abort, false·null', async () => {
    const removing = fakeDb({ throwAt: 2 });
    removing.data.voices!.set('voice1', raw());
    expect(await new IndexedDbVoiceStore(removing.factory).removeAll()).toBe(false);
    expect(removing.abort).toHaveBeenCalledTimes(1);
    expect(removing.data.voices!.size).toBe(1);

    const reading = fakeDb({ throwAt: 2 });
    expect(await new IndexedDbVoiceStore(reading.factory).load()).toBeNull();
    expect(reading.abort).toHaveBeenCalledTimes(1);
  });

  it('손상된 단계만 broken이고 저장된 값은 지우지 않는다', async () => {
    const db = fakeDb();
    db.data.voices!.set('voice1', raw());
    db.data.voices!.set('voice2', { version: 1, sampleRate: 1 });
    expect(await new IndexedDbVoiceStore(db.factory).load()).toEqual({
      enabled: true,
      clips: { voice1: clip() },
      broken: ['voice2'],
    });
    expect(db.data.voices!.size).toBe(2);
  });

  it('한 단계만 읽기 요청이 실패해도 나머지는 나온다', async () => {
    const db = fakeDb({ errorKey: 'voice2' });
    db.data.voices!.set('voice1', raw());
    db.data.voices!.set('voice2', raw());
    expect(await new IndexedDbVoiceStore(db.factory).load()).toEqual({
      enabled: true,
      clips: { voice1: clip() },
      broken: ['voice2'],
    });
  });

  it('사용 설정을 읽지 못하면 null (꺼 둔 목소리가 나오지 않게)', async () => {
    const db = fakeDb({ errorKey: 'enabled' });
    db.data.voices!.set('voice1', raw());
    expect(await new IndexedDbVoiceStore(db.factory).load()).toBeNull();
  });

  it.each([
    ['없음', undefined, true],
    ['true', true, true],
    ['false', false, false],
    ["문자열 'false'", 'false', false],
    ['null', null, false],
  ])('사용 설정 %s → enabled %s', async (_name, stored, enabled) => {
    const db = fakeDb();
    if (stored !== undefined) db.data.settings!.set('enabled', stored);
    expect((await new IndexedDbVoiceStore(db.factory).load())?.enabled).toBe(enabled);
  });

  it('끝나지 않는 트랜잭션은 3초에 중단하고, abort 이벤트 뒤 false. 다음 작업은 처리한다', async () => {
    vi.useFakeTimers();
    const db = fakeDb({ hang: 'waiting' });
    const store = new IndexedDbVoiceStore(db.factory);
    const done = vi.fn();
    void store.save('voice1', clip()).then(done);
    await vi.advanceTimersByTimeAsync(2999);
    expect(db.abort).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(db.abort).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(false);
    expect(db.data.voices!.size).toBe(0);
    expect(db.close).toHaveBeenCalledTimes(1);

    const next = store.save('voice1', clip());
    await vi.advanceTimersByTimeAsync(0);
    expect(await next).toBe(true);
  });

  it('이미 커밋 중이라 abort가 예외를 던지면 complete를 기다려 true', async () => {
    vi.useFakeTimers();
    const db = fakeDb({ hang: 'committing' });
    const done = vi.fn();
    void new IndexedDbVoiceStore(db.factory).save('voice1', clip()).then(done);
    await vi.advanceTimersByTimeAsync(5000);
    expect(db.abort).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
    db.hung.complete!();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(true);
  });

  it('정상으로 끝나면 타이머가 남지 않는다', async () => {
    vi.useFakeTimers();
    const store = new IndexedDbVoiceStore(fakeDb().factory);
    const saved = store.save('voice1', clip());
    await vi.advanceTimersByTimeAsync(0);
    expect(await saved).toBe(true);
    const loaded = store.load();
    await vi.advanceTimersByTimeAsync(0);
    expect(await loaded).not.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('형식이 틀린 소리는 저장하지 않는다', async () => {
    const db = fakeDb();
    expect(await new IndexedDbVoiceStore(db.factory).save('voice1', clip(2))).toBe(false);
    expect(db.data.voices!.size).toBe(0);
  });

  it('잘라 낸 구간만 저장한다', async () => {
    const db = fakeDb();
    const samples = new Float32Array(1000).fill(0.2).subarray(100, 110);
    await new IndexedDbVoiceStore(db.factory).save('voice1', { sampleRate: 48000, samples });
    const stored = db.data.voices!.get('voice1') as VoiceClip;
    expect(stored.samples.buffer.byteLength).toBe(10 * Float32Array.BYTES_PER_ELEMENT);
  });
});
