import { existsSync } from 'node:fs';
import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SOUND } from '../../src/config';
import {
  Sfx,
  customVoiceKey,
  hasAnyCustomVoice,
  hasCustomVoice,
  setCustomVoice,
  sfxKey,
  sfxRate,
  voiceFor,
  type VoiceName,
} from '../../src/view/Sfx';

describe('sfxRate', () => {
  it('단계 1은 원래 높이', () => {
    expect(sfxRate(1)).toBe(1);
  });

  it('단계가 오를수록 음이 높아진다', () => {
    const rates = [1, 2, 3, 4, 5].map(sfxRate);
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeGreaterThan(rates[i - 1]!);
  });

  it('상한에서 멈추고, 0 이하는 단계 1로 본다', () => {
    const last = SOUND.matchRateByLevel[SOUND.matchRateByLevel.length - 1];
    expect(sfxRate(9)).toBe(last);
    expect(sfxRate(0)).toBe(1);
    expect(sfxRate(-3)).toBe(1);
  });
});

describe('voiceFor', () => {
  it.each([
    [1, null],
    [2, 'voice1'],
    [3, 'voice2'],
    [4, 'voice3'],
    [5, 'voice4'],
    [6, 'voice4'],
    [10, 'voice4'],
    [0, null],
  ])('단계 %i → %s', (level, voice) => {
    expect(voiceFor(level)).toBe(voice);
  });

  it('사용자 음성이 하나라도 있으면 6단계 이상은 목소리 없음, 2~5단계는 그대로', () => {
    const voices = [1, 2, 3, 4, 5, 6, 10].map((level) => voiceFor(level, { anyCustom: true }));
    expect(voices).toEqual([null, 'voice1', 'voice2', 'voice3', 'voice4', null, null]);
  });

  it('목소리는 모두 효과음 목록에 있다', () => {
    for (const voice of Object.values(SOUND.voiceByLevel))
      expect(SOUND.effects).toHaveProperty(voice!);
  });
});

describe('hasCustomVoice / hasAnyCustomVoice', () => {
  const cacheWith = (...names: VoiceName[]) => {
    const keys = new Set(names.map(customVoiceKey));
    return { exists: (key: string) => keys.has(key) } as unknown as Phaser.Cache.BaseCache;
  };

  it('그 자리의 키가 있을 때만 true', () => {
    expect(hasCustomVoice(cacheWith('voice1'), 'voice1')).toBe(true);
    expect(hasCustomVoice(cacheWith(), 'voice1')).toBe(false);
    expect(hasCustomVoice(cacheWith('voice2'), 'voice1')).toBe(false);
  });

  it('네 자리 중 하나라도 있으면 true', () => {
    expect(hasAnyCustomVoice(cacheWith())).toBe(false);
    for (const name of ['voice1', 'voice2', 'voice3', 'voice4'] as const)
      expect(hasAnyCustomVoice(cacheWith(name))).toBe(true);
    expect(hasAnyCustomVoice(cacheWith('voice1', 'voice2', 'voice3', 'voice4'))).toBe(true);
  });
});

describe('SOUND', () => {
  it('볼륨은 0~1, 파일은 확장자 없는 이름, 키는 이름마다 다르다', () => {
    const entries = Object.entries(SOUND.effects);
    for (const [, { file, volume }] of entries) {
      expect(volume).toBeGreaterThan(0);
      expect(volume).toBeLessThanOrEqual(1);
      expect(file).toMatch(/^([a-z]+\/)?[a-z0-9]+$/);
    }
    const keys = entries.map(([name]) => sfxKey(name as keyof typeof SOUND.effects));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('형식은 ogg 먼저, iOS용 m4a 다음', () => {
    expect(SOUND.formats).toEqual(['ogg', 'm4a']);
  });

  it('효과음 파일이 형식마다 public/audio에 있다', () => {
    for (const { file } of Object.values(SOUND.effects)) {
      for (const ext of SOUND.formats) {
        expect(existsSync(`public/audio/${file}.${ext}`), `${file}.${ext}`).toBe(true);
      }
    }
  });
});

describe('사용자 음성', () => {
  /** 키별 재생 결과를 정할 수 있는 가짜 씬. 기본 음성은 모두 읽힌 상태로 시작한다 */
  function setup() {
    const entries = new Map<string, unknown>();
    const cache = {
      add: (key: string, data: unknown) => entries.set(key, data),
      get: (key: string) => entries.get(key),
      exists: (key: string) => entries.has(key),
      remove: (key: string) => entries.delete(key),
    } as unknown as Phaser.Cache.BaseCache;
    for (const name of ['match', 'voice1', 'voice2'] as const) cache.add(sfxKey(name), {});
    const results = new Map<string, false | Error>();
    const play = vi.fn<(key: string, config?: unknown) => boolean>((key) => {
      const result = results.get(key);
      if (result instanceof Error) throw result;
      return result ?? true;
    });
    const time = { now: 1000 };
    const sfx = new Sfx({ sound: { play }, cache: { audio: cache }, time } as never);
    /** 그동안 재생을 시도한 키를 돌려주고 비운다 */
    const played = (): string[] => {
      const keys = play.mock.calls.map(([key]) => key);
      play.mockClear();
      return keys;
    };
    return { cache, results, play, time, sfx, played };
  }
  const buffer = (): AudioBuffer => ({}) as AudioBuffer;

  afterEach(() => setup().sfx.setMuted(false)); // 음소거는 모듈 상태

  it('없으면 기본 음성', () => {
    const { sfx, played } = setup();
    sfx.play('voice1');
    expect(played()).toEqual(['sfx-voice1']);
  });

  it('등록한 단계만 사용자 음성, 볼륨은 기본 음성과 같다', () => {
    const { cache, play, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer());
    sfx.play('voice1');
    expect(play).toHaveBeenCalledWith('custom-voice1', {
      volume: SOUND.effects.voice1.volume,
      rate: 1,
    });
    sfx.play('voice2');
    expect(played()).toEqual(['custom-voice1', 'sfx-voice2']);
  });

  it.each([new Error('play'), false as const])('재생 실패(%s) → 기본 음성으로 전환', (failure) => {
    const { cache, results, time, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer());
    results.set('custom-voice1', failure);
    sfx.play('voice1');
    expect(played()).toEqual(['custom-voice1', 'sfx-voice1']);
    time.now += SOUND.minGapMs;
    sfx.play('voice1');
    expect(played()).toEqual(['sfx-voice1']);
  });

  it('다시 등록하면 새 버퍼, null이면 기본 음성', () => {
    const { cache, sfx, played } = setup();
    const next = buffer();
    setCustomVoice(cache, 'voice1', buffer());
    setCustomVoice(cache, 'voice1', next);
    expect(cache.get(customVoiceKey('voice1'))).toBe(next);
    setCustomVoice(cache, 'voice1', null);
    sfx.play('voice1');
    expect(played()).toEqual(['sfx-voice1']);
  });

  it('음소거와 minGapMs는 똑같이 적용한다', () => {
    const { cache, time, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer());
    sfx.setMuted(true);
    sfx.play('voice1');
    expect(played()).toEqual([]);
    sfx.setMuted(false);
    sfx.play('voice1');
    time.now += SOUND.minGapMs - 1;
    sfx.play('voice1');
    expect(played()).toEqual(['custom-voice1']);
  });

  it('기본 파일이 없어도 사용자 음성은 나온다', () => {
    const { cache, sfx, played } = setup();
    cache.remove('sfx-voice1');
    setCustomVoice(cache, 'voice1', buffer());
    sfx.play('voice1');
    expect(played()).toEqual(['custom-voice1']);
  });

  it('대체 재생도 minGapMs를 한 번만 쓰고, 다른 단계의 사용자 음성은 남는다', () => {
    const { cache, results, time, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer());
    setCustomVoice(cache, 'voice2', buffer());
    results.set('custom-voice1', new Error('play'));
    sfx.play('voice1');
    expect(played()).toEqual(['custom-voice1', 'sfx-voice1']);
    time.now += SOUND.minGapMs - 1;
    sfx.play('voice1');
    expect(played()).toEqual([]);
    time.now += 1;
    sfx.play('voice1');
    sfx.play('voice2');
    expect(played()).toEqual(['sfx-voice1', 'custom-voice2']);
  });

  it.each([
    ['없음', null, 0],
    ['false', false as const, 1],
    ['예외', new Error('play'), 1],
  ])('기본 음성까지 실패(%s)해도 게임은 계속된다', (_label, failure, calls) => {
    const { cache, results, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer());
    results.set('custom-voice1', new Error('play'));
    if (failure === null) cache.remove('sfx-voice1');
    else results.set('sfx-voice1', failure);
    expect(() => sfx.play('voice1')).not.toThrow();
    expect(played().filter((key) => key === 'sfx-voice1')).toHaveLength(calls);
    sfx.play('match');
    sfx.play('voice2');
    expect(played()).toEqual(['sfx-match', 'sfx-voice2']);
  });
});
