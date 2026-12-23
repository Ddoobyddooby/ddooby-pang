import { describe, expect, it } from 'vitest';
import { CustomVoices } from '../../src/scenes/customVoices';
import type { VoiceData } from '../../src/storage/voiceStore';
import { clip, fakeApply, fakeStore } from '../helpers/voiceFakes';

const A = clip(0.25);
const B = clip(0.5);
const C = clip(0.75);

async function loaded(initial: Partial<VoiceData> = {}) {
  const s = fakeStore(initial);
  const a = fakeApply();
  const voices = new CustomVoices(s.store, a.apply);
  await voices.load();
  return { ...s, ...a, voices };
}

describe('CustomVoices', () => {
  it('저장된 두 단계만 적용한다', async () => {
    const { voices, playing, applied } = await loaded({ clips: { voice1: A, voice3: B } });
    expect(voices.ready).toBe(true);
    expect(playing).toEqual({ voice1: A, voice3: B });
    expect(applied()).toBe(2);
  });

  it('저장에 성공하면 새 목소리로 바꾼다', async () => {
    const { voices, playing, data } = await loaded({ clips: { voice1: A } });
    expect(await voices.save('voice1', B)).toBe(true);
    expect(playing.voice1).toEqual(B);
    expect(voices.clip('voice1')).toEqual(B);
    expect(data.clips.voice1).toEqual(B);
  });

  it('저장에 실패하면 먼저 있던 목소리가 남고 캐시를 건드리지 않는다', async () => {
    const { voices, playing, apply, fail } = await loaded({ clips: { voice1: A } });
    fail.add('save');
    apply.mockClear();
    expect(await voices.save('voice1', B)).toBe(false);
    expect(apply).not.toHaveBeenCalled();
    expect(playing.voice1).toEqual(A);
    expect(voices.clip('voice1')).toEqual(A);
  });

  it('불러오기가 늦어도 그사이 저장한 목소리가 이긴다', async () => {
    const { store } = fakeStore({ clips: { voice1: A } });
    const { apply, playing } = fakeApply();
    let release!: (data: VoiceData) => void;
    store.load.mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
    const voices = new CustomVoices(store, apply);
    void voices.load();
    const saved = voices.save('voice1', B);
    release({ enabled: true, clips: { voice1: A }, broken: [] });
    expect(await saved).toBe(true);
    expect(playing.voice1).toEqual(B);
    await voices.load(); // 다시 불러도 덮지 않는다
    expect(playing.voice1).toEqual(B);
  });

  it('저장·삭제는 부른 순서대로 처리한다', async () => {
    const { voices, playing, data } = await loaded();
    void voices.save('voice1', A);
    await voices.remove('voice1');
    expect(playing).toEqual({});
    expect(data.clips).toEqual({});

    void voices.remove('voice1');
    await voices.save('voice1', B);
    expect(playing.voice1).toEqual(B);
    expect(data.clips.voice1).toEqual(B);
  });

  it('앞 작업이 실패하거나 예외가 나도 다음 작업을 처리한다', async () => {
    const { voices, store, playing } = await loaded();
    store.save.mockResolvedValueOnce(false);
    store.remove.mockRejectedValueOnce(new Error('store'));
    const results = [
      voices.save('voice1', A),
      voices.remove('voice1'),
      voices.save('voice2', B),
    ] as const;
    expect(await Promise.all(results)).toEqual([false, false, true]);
    expect(playing).toEqual({ voice2: B });
  });

  it('끄면 녹음은 남고, 다시 실행해도 꺼져 있으며, 켜면 돌아온다', async () => {
    const first = await loaded({ clips: { voice1: A, voice2: B } });
    expect(await first.voices.setEnabled(false)).toBe(true);
    expect(first.playing).toEqual({});

    const second = fakeApply();
    const voices = new CustomVoices(first.store, second.apply);
    await voices.load();
    expect(voices.enabled).toBe(false);
    expect(second.applied()).toBe(0);
    expect(voices.clip('voice1')).toEqual(A);

    expect(await voices.setEnabled(true)).toBe(true);
    expect(second.playing).toEqual({ voice1: A, voice2: B });
  });

  it('꺼진 동안 저장하면 저장만 한다', async () => {
    const { voices, data, applied } = await loaded({ enabled: false });
    expect(await voices.save('voice1', A)).toBe(true);
    expect(data.clips.voice1).toEqual(A);
    expect(voices.clip('voice1')).toEqual(A);
    expect(applied()).toBe(0);
  });

  it('삭제는 한 단계, 전체 삭제는 네 단계를 기본 음성으로 되돌린다', async () => {
    const clips = { voice1: A, voice2: A, voice3: A, voice4: A };
    const { voices, playing } = await loaded({ clips });
    expect(await voices.remove('voice2')).toBe(true);
    expect(Object.keys(playing)).toEqual(['voice1', 'voice3', 'voice4']);
    expect(voices.clip('voice2')).toBeNull();
    expect(await voices.removeAll()).toBe(true);
    expect(playing).toEqual({});
    expect(voices.clip('voice1')).toBeNull();
    expect(voices.enabled).toBe(true);
  });

  it('삭제에 실패하면 그대로다', async () => {
    const { voices, playing, fail } = await loaded({ clips: { voice1: A, voice2: B } });
    fail.add('remove').add('removeAll');
    expect(await voices.remove('voice1')).toBe(false);
    expect(await voices.removeAll()).toBe(false);
    expect(playing).toEqual({ voice1: A, voice2: B });
    expect(voices.clip('voice1')).toEqual(A);
  });

  it.each([true, false])('사용 설정 저장에 실패하면 enabled=%s 그대로', async (enabled) => {
    const { voices, playing, fail } = await loaded({ enabled, clips: { voice1: A } });
    fail.add('setEnabled');
    expect(await voices.setEnabled(!enabled)).toBe(false);
    expect(voices.enabled).toBe(enabled);
    expect(playing).toEqual(enabled ? { voice1: A } : {});
  });

  it('처음에 읽지 못했으면 저장 전에 다시 읽어 꺼진 설정을 지킨다', async () => {
    const { store, data } = fakeStore({ enabled: false, clips: { voice1: A } });
    const { apply, applied } = fakeApply();
    store.load.mockResolvedValueOnce(null);
    const voices = new CustomVoices(store, apply);
    await voices.load();
    expect(voices.ready).toBe(false);
    expect(await voices.save('voice2', B)).toBe(true);
    expect(voices.ready).toBe(true);
    expect(voices.enabled).toBe(false);
    expect(data.clips).toEqual({ voice1: A, voice2: B });
    expect(applied()).toBe(0);
  });

  it('첫 load가 실패해도 다시 load하면 복원하고, 읽은 뒤에는 저장소를 다시 읽지 않는다', async () => {
    const { store } = fakeStore({ clips: { voice1: A } });
    const { apply, playing, applied } = fakeApply();
    store.load.mockResolvedValueOnce(null);
    const voices = new CustomVoices(store, apply);
    await voices.load();
    expect(playing).toEqual({});
    await voices.load();
    expect(voices.ready).toBe(true);
    expect(playing).toEqual({ voice1: A });
    expect(store.load).toHaveBeenCalledTimes(2);
    await voices.load();
    expect(store.load).toHaveBeenCalledTimes(2);
    expect(applied()).toBe(1);
  });

  it('계속 읽지 못하면 모든 쓰기가 false이고 저장소에 쓰지 않는다', async () => {
    const { store, fail } = fakeStore({ clips: { voice1: A } });
    const { apply } = fakeApply();
    fail.add('load');
    const voices = new CustomVoices(store, apply);
    await voices.load();
    expect(await voices.save('voice1', B)).toBe(false);
    expect(await voices.remove('voice1')).toBe(false);
    expect(await voices.removeAll()).toBe(false);
    expect(await voices.setEnabled(false)).toBe(false);
    expect(voices.ready).toBe(false);
    expect(voices.clip('voice1')).toBeNull();
    expect(apply).not.toHaveBeenCalled();
    for (const name of ['save', 'remove', 'removeAll', 'setEnabled'] as const)
      expect(store[name]).not.toHaveBeenCalled();
  });

  it.each(['false', 'throw'] as const)(
    '저장은 됐는데 적용이 %s면 그 단계만 기본 음성',
    async (how) => {
      const { voices, playing, refuse, data } = await loaded({ clips: { voice1: A, voice2: A } });
      refuse.set('voice1', how);
      expect(await voices.save('voice1', B)).toBe(true);
      expect(data.clips.voice1).toEqual(B);
      expect(playing).toEqual({ voice2: A });
      expect(voices.broken).toEqual(['voice1']);
      refuse.clear();
      expect(await voices.save('voice1', C)).toBe(true);
      expect(voices.broken).toEqual([]);
      expect(playing).toEqual({ voice1: C, voice2: A });
    },
  );

  it.each([
    [false, ['voice2']],
    [true, ['voice1', 'voice2']],
  ])('기다리지 않고 이어 불러도 순서대로 (전체 삭제 실패=%s)', async (failRemoveAll, slots) => {
    const { voices, fail, playing, apply } = await loaded();
    if (failRemoveAll) fail.add('removeAll');
    void voices.save('voice1', A);
    const off = voices.setEnabled(false).then(() => apply.mockClear());
    void voices.removeAll();
    const saved = voices.save('voice2', B).then(() => {
      expect(apply.mock.calls.filter(([, value]) => value)).toEqual([]);
    });
    const on = voices.setEnabled(true);
    await Promise.all([off, saved, on]);
    expect(Object.keys(playing)).toEqual(slots);
  });

  it('넣은 배열이나 돌려준 배열을 바꿔도 저장·메모리 값은 그대로', async () => {
    const { voices, data } = await loaded();
    const input = clip(0.25);
    const saved = voices.save('voice1', input);
    input.samples.fill(0);
    await saved;
    expect(data.clips.voice1).toEqual(A);
    voices.clip('voice1')!.samples.fill(0);
    expect(voices.clip('voice1')).toEqual(A);
  });

  it('손상된 단계는 적용하지 않고, 새로 저장하거나 삭제하면 broken에서 빠진다', async () => {
    const { voices, playing } = await loaded({
      clips: { voice1: A },
      broken: ['voice2', 'voice3'],
    });
    expect(playing).toEqual({ voice1: A });
    expect(voices.broken).toEqual(['voice2', 'voice3']);
    await voices.save('voice2', B);
    expect(voices.broken).toEqual(['voice3']);
    await voices.remove('voice3');
    expect(voices.broken).toEqual([]);
  });
});
