import { describe, expect, it, vi } from 'vitest';
import { webAudioPlayer } from '../../src/scenes/webAudioPlayer';
import { clip } from '../helpers/voiceFakes';

const flush = () => new Promise<void>((r) => setTimeout(r, 0));

class FakeSource {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  started = 0;
  stopped = 0;
  connect<T>(node: T): T {
    return node;
  }
  start(): void {
    this.started++;
  }
  stop(): void {
    this.stopped++;
  }
}

/** state·resume을 시험에서 정하는 AudioContext */
function fakeContext(state: AudioContextState, resume: () => Promise<void>) {
  const sources: FakeSource[] = [];
  const context = {
    state,
    destination: {},
    resume: vi.fn(resume),
    createBufferSource: () => {
      const s = new FakeSource();
      sources.push(s);
      return s;
    },
    createGain: () => ({ gain: { value: 0 }, connect: <T>(node: T) => node }),
    createBuffer: (_c: number, length: number) => ({
      length,
      copyToChannel: () => undefined,
    }),
  };
  return { context: context as unknown as AudioContext, sources, raw: context };
}

describe('webAudioPlayer (codex S2)', () => {
  it('running이면 바로 재생하고 끝나면 resolve', async () => {
    const f = fakeContext('running', () => Promise.resolve());
    let done = false;
    void webAudioPlayer(f.context)
      .play(clip(0.1))
      .then(() => (done = true));
    expect(f.sources).toHaveLength(1);
    expect(f.sources[0]!.started).toBe(1);
    f.sources[0]!.onended?.();
    await flush();
    expect(done).toBe(true);
  });

  it('resume이 거절되면 재생하지 않고 바로 resolve', async () => {
    const f = fakeContext('suspended', () => Promise.reject(new Error('no')));
    let done = false;
    void webAudioPlayer(f.context)
      .play(clip(0.1))
      .then(() => (done = true));
    await flush();
    expect(done).toBe(true);
    expect(f.sources.every((s) => s.started === 0)).toBe(true);
  });

  it('resume 뒤에도 running이 아니면 재생하지 않고 resolve', async () => {
    const f = fakeContext('suspended', () => Promise.resolve());
    let done = false;
    void webAudioPlayer(f.context)
      .play(clip(0.1))
      .then(() => (done = true));
    await flush();
    expect(done).toBe(true);
    expect(f.sources.every((s) => s.started === 0)).toBe(true);
  });

  it('재개를 기다리는 동안 stop·교체되면 지난 요청은 소리를 내지 않는다', async () => {
    let wake!: () => void;
    const f = fakeContext('suspended', () => new Promise<void>((r) => (wake = r)));
    const player = webAudioPlayer(f.context);
    let first = false;
    void player.play(clip(0.1)).then(() => (first = true));
    player.stop();
    await flush();
    expect(first).toBe(true); // 멈춘 요청은 끝난 것으로 알린다 (음악은 부른 쪽이 정한다)
    void player.play(clip(0.2));
    f.raw.state = 'running';
    wake();
    await flush();
    // 두 번째 요청 하나만 소리를 낸다
    expect(f.sources.filter((s) => s.started > 0)).toHaveLength(1);
  });
});
