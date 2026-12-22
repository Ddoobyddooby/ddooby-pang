import { EventEmitter } from 'node:events';
import { existsSync } from 'node:fs';
import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SOUND } from '../../src/config';
import { fxLevel } from '../../src/view/fx/fxLevels';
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

/** sound.add가 주는 가짜 소리. 끝까지 났으면 emit('complete')으로 알린다 */
class FakeSound extends EventEmitter {
  volume = 1;
  readonly stop = vi.fn();
  readonly destroy = vi.fn(() => this.removeAllListeners());

  constructor(
    readonly key: string,
    readonly play: (config: { volume: number; rate: number }) => boolean,
  ) {
    super();
  }
}

interface FakeTween {
  targets: FakeSound;
  volume: number;
  duration: number;
  onComplete: () => void;
  remove: ReturnType<typeof vi.fn>;
}

/** 키별 재생 결과를 정할 수 있는 가짜 씬. 기본 음성은 모두 읽힌 상태로 시작한다 */
function setup() {
  const entries = new Map<string, unknown>();
  const cache = {
    add: (key: string, data: unknown) => entries.set(key, data),
    get: (key: string) => entries.get(key),
    exists: (key: string) => entries.has(key),
    remove: (key: string) => entries.delete(key),
  } as unknown as Phaser.Cache.BaseCache;
  for (const name of ['match', 'special', 'voice1', 'voice2', 'voice3', 'voice4'] as const)
    cache.add(sfxKey(name), {});
  const results = new Map<string, false | Error>();
  /** 재생 시도 (목소리는 sound.add → play, 나머지는 sound.play) */
  const play = vi.fn<(key: string, config?: unknown) => boolean>((key) => {
    const result = results.get(key);
    if (result instanceof Error) throw result;
    return result ?? true;
  });
  const direct = vi.fn((key: string, config?: unknown) => play(key, config));
  const sounds: FakeSound[] = [];
  const add = (key: string): FakeSound => {
    const sound: FakeSound = new FakeSound(key, (config) => {
      sound.volume = config.volume;
      return play(key, config);
    });
    sounds.push(sound);
    return sound;
  };
  const tweens: FakeTween[] = [];
  const addTween = (config: Omit<FakeTween, 'remove'>): FakeTween => {
    const tween = { ...config, remove: vi.fn() };
    tweens.push(tween);
    return tween;
  };
  const events = new EventEmitter();
  const time = { now: 1000 };
  const sfx = new Sfx({
    sound: { play: direct, add },
    cache: { audio: cache },
    tweens: { add: addTween },
    events,
    time,
  } as never);
  /** 그동안 재생을 시도한 키를 돌려주고 비운다 */
  const played = (): string[] => {
    const keys = play.mock.calls.map(([key]) => key);
    play.mockClear();
    return keys;
  };
  return { cache, results, play, direct, sounds, tweens, events, time, sfx, played };
}

describe('사용자 음성', () => {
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

describe('playVoice', () => {
  const buffer = {} as AudioBuffer;

  afterEach(() => setup().sfx.setMuted(false));

  it('사용자 음성이 있으면 그것만 내고 true', () => {
    const { cache, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer);
    expect(sfx.playVoice('voice1')).toBe(true);
    expect(played()).toEqual(['custom-voice1']);
  });

  it('없으면 기본 음성만 내고 false', () => {
    const { sfx, played } = setup();
    expect(sfx.playVoice('voice1')).toBe(false);
    expect(played()).toEqual(['sfx-voice1']);
  });

  it.each([new Error('play'), false as const])(
    '재생 실패(%s) → 녹음을 지우고 기본 음성, false',
    (failure) => {
      const { cache, results, sounds, time, sfx, played } = setup();
      setCustomVoice(cache, 'voice1', buffer);
      results.set('custom-voice1', failure);
      expect(sfx.playVoice('voice1')).toBe(false);
      expect(played()).toEqual(['custom-voice1', 'sfx-voice1']);
      expect(hasCustomVoice(cache, 'voice1')).toBe(false);
      expect(sounds[0]!.destroy).toHaveBeenCalledOnce(); // 실패한 소리 객체를 남기지 않는다
      time.now += SOUND.minGapMs;
      expect(sfx.playVoice('voice1')).toBe(false);
      expect(played()).toEqual(['sfx-voice1']);
    },
  );

  it('효과음을 꺼도 판정은 같고 재생은 없다', () => {
    const { cache, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer);
    sfx.setMuted(true);
    expect(sfx.playVoice('voice1')).toBe(true);
    expect(sfx.playVoice('voice2')).toBe(false);
    expect(played()).toEqual([]);
  });

  it('사용자 음성과 기본 파일이 모두 없으면 조용히 false', () => {
    const { cache, sfx, played } = setup();
    cache.remove('sfx-voice1');
    expect(sfx.playVoice('voice1')).toBe(false);
    expect(played()).toEqual([]);
  });

  it('앞 목소리는 voiceFadeMs 동안 줄여 멈추고 새 목소리는 바로 시작한다', () => {
    const { sounds, tweens, sfx, played } = setup();
    sfx.playVoice('voice1');
    sfx.playVoice('voice2');
    expect(played()).toEqual(['sfx-voice1', 'sfx-voice2']);
    expect(tweens).toHaveLength(1);
    expect(tweens[0]).toMatchObject({ volume: 0, duration: SOUND.voiceFadeMs });
    expect(tweens[0]!.targets).toBe(sounds[0]);
    expect(sounds[0]!.stop).not.toHaveBeenCalled();
    tweens[0]!.onComplete();
    expect(sounds[0]!.stop).toHaveBeenCalledOnce();
    expect(sounds[0]!.destroy).toHaveBeenCalledOnce();
    expect(sounds[1]!.stop).not.toHaveBeenCalled();
  });

  it('줄이는 중에 또 부르면 방금 것만 새로 줄인다', () => {
    const { sounds, tweens, sfx } = setup();
    sfx.playVoice('voice1');
    sfx.playVoice('voice2');
    sfx.playVoice('voice3');
    expect(tweens.map((t) => t.targets)).toEqual([sounds[0], sounds[1]]);
  });

  it('끝까지 난 목소리는 치우고, 다음 목소리 때 줄이지 않는다', () => {
    const { sounds, tweens, sfx } = setup();
    sfx.playVoice('voice1');
    sounds[0]!.emit('complete');
    expect(sounds[0]!.destroy).toHaveBeenCalledOnce();
    sfx.playVoice('voice2');
    expect(tweens).toHaveLength(0);
  });

  it('줄이는 중에 먼저 끝나면 트윈을 떼고 치운다 (치운 소리의 볼륨을 건드리지 않게)', () => {
    const { sounds, tweens, events, sfx } = setup();
    sfx.playVoice('voice1');
    sfx.playVoice('voice2');
    sounds[0]!.emit('complete');
    expect(tweens[0]!.remove).toHaveBeenCalledOnce();
    expect(sounds[0]!.destroy).toHaveBeenCalledOnce();
    expect(events.listenerCount('shutdown')).toBe(0);
  });

  it('씬이 끝나면 줄이던 목소리는 바로 치우고, 나는 중인 목소리는 끝까지 둔다', () => {
    const { sounds, events, sfx } = setup();
    sfx.playVoice('voice1');
    sfx.playVoice('voice2');
    events.emit('shutdown');
    expect(sounds[0]!.stop).toHaveBeenCalledOnce();
    expect(sounds[0]!.destroy).toHaveBeenCalledOnce();
    expect(sounds[1]!.stop).not.toHaveBeenCalled();
    expect(sounds[1]!.destroy).not.toHaveBeenCalled();
  });

  /** voice1을 줄이는 중에 voice2가 나는 상태 */
  function fading() {
    const fake = setup();
    fake.sfx.playVoice('voice1');
    fake.sfx.playVoice('voice2');
    const [old, current] = fake.sounds;
    const listeners = () =>
      ['pause', 'shutdown'].reduce((sum, name) => sum + fake.events.listenerCount(name), 0);
    return { ...fake, old: old!, current: current!, tween: fake.tweens[0]!, listeners };
  }

  it.each(['resume', 'shutdown'])(
    '줄이는 중에 일시정지하면 앞 목소리만 바로 치우고, 이어서 %s가 와도 한 번뿐',
    (next) => {
      const { events, old, current, tween, listeners } = fading();
      events.emit('pause');
      expect(old.stop).toHaveBeenCalledOnce();
      expect(old.destroy).toHaveBeenCalledOnce();
      expect(tween.remove).toHaveBeenCalledOnce();
      expect(listeners()).toBe(0);
      events.emit(next);
      tween.onComplete(); // 늦게 불려도 다시 치우지 않는다
      expect(old.stop).toHaveBeenCalledOnce();
      expect(old.destroy).toHaveBeenCalledOnce();
      expect(current.stop).not.toHaveBeenCalled();
      expect(current.destroy).not.toHaveBeenCalled();
    },
  );

  it('줄이던 목소리가 먼저 끝난 뒤 일시정지해도 다시 치우지 않는다', () => {
    const { events, old, current, tween, listeners } = fading();
    old.emit('complete');
    events.emit('pause');
    expect(old.destroy).toHaveBeenCalledOnce();
    expect(tween.remove).toHaveBeenCalledOnce();
    expect(listeners()).toBe(0);
    expect(current.stop).not.toHaveBeenCalled();
  });

  it('줄이는 중이 아니면 일시정지해도 나는 목소리를 끝까지 둔다', () => {
    const { events, sounds, sfx } = setup();
    sfx.playVoice('voice1');
    events.emit('pause');
    expect(sounds[0]!.stop).not.toHaveBeenCalled();
  });

  it('같은 이름을 minGapMs 안에 다시 부르면 한 번만 내고 판정은 같다', () => {
    const { cache, tweens, time, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer);
    expect(sfx.playVoice('voice1')).toBe(true);
    time.now += SOUND.minGapMs - 1;
    expect(sfx.playVoice('voice1')).toBe(true);
    expect(played()).toEqual(['custom-voice1']);
    expect(tweens).toHaveLength(0);
  });

  it('다른 효과음은 sound.play로 내고 목소리를 줄이지 않는다', () => {
    const { direct, sounds, tweens, sfx } = setup();
    sfx.playVoice('voice1');
    sfx.play('match', { level: 2 });
    sfx.play('special');
    expect(direct.mock.calls).toEqual([
      ['sfx-match', { volume: SOUND.effects.match.volume, rate: sfxRate(2) }],
      ['sfx-special', { volume: SOUND.effects.special.volume, rate: 1 }],
    ]);
    expect(sounds).toHaveLength(1);
    expect(tweens).toHaveLength(0);
  });

  it('2~5단계를 이어 내도 단계마다 키는 하나', () => {
    const { cache, sfx, played } = setup();
    setCustomVoice(cache, 'voice1', buffer);
    setCustomVoice(cache, 'voice3', buffer);
    const custom = [2, 3, 4, 5].map((level) => sfx.playVoice(voiceFor(level)!));
    expect(custom).toEqual([true, false, true, false]);
    expect(played()).toEqual(['custom-voice1', 'sfx-voice2', 'custom-voice3', 'sfx-voice4']);
  });
});

describe('playChain: 소리 결과가 문구까지 이어진다', () => {
  afterEach(() => setup().sfx.setMuted(false));

  it.each<[string, VoiceName[], boolean, number, string[], string]>([
    ['voice4만, 실패', ['voice4'], false, 5, ['sfx-voice4'], '사랑해!!!'],
    ['voice4만, 실패', ['voice4'], false, 6, ['sfx-voice4'], '사랑해!!!'],
    ['voice1·4, 실패', ['voice1', 'voice4'], false, 5, ['sfx-voice4'], '사랑해!!!'],
    ['voice1·4, 실패', ['voice1', 'voice4'], false, 6, [], '6-Combo!'],
    ['voice4만, 효과음 끔', ['voice4'], true, 5, [], '5-Combo!'],
    ['voice4만, 효과음 끔', ['voice4'], true, 6, [], '6-Combo!'],
  ])('%s %s (끔 %s) %i연쇄', (_label, saved, mute, level, voices, praise) => {
    const { cache, results, play, time, sfx } = setup();
    for (const name of saved) setCustomVoice(cache, name, {} as AudioBuffer);
    results.set('custom-voice4', false);
    sfx.setMuted(mute);
    // 실제 연쇄처럼 5단계부터 차례로. 마지막 단계에서 난 소리와 문구를 본다
    let customVoice = false;
    for (let lv = 5; lv <= level; lv++) {
      play.mockClear();
      time.now += SOUND.minGapMs;
      customVoice = sfx.playChain(lv);
    }
    const heard = play.mock.calls
      .map(([key]) => key)
      .filter((key) => key !== 'sfx-match' && !results.has(key));
    expect(heard).toEqual(voices);
    expect(fxLevel(level, { customVoice }).praise).toBe(praise);
  });
});
