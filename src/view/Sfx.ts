// 효과음 재생 (PLAN 6.5, 칭찬 목소리 6.9). 씬·버튼은 이름만 부른다: sfx.play('match', { level }).
// 효과음 끄기는 게임 하나에 하나인 모듈 변수 (모든 씬이 같이 따른다). 게임 전체 sound.mute는 쓰지 않는다:
// 배경 음악(Music.ts)은 따로 켜고 끈다 (W4-13). 저장값(settings.muted)이 단일 진실 원천이고, Boot와 스피커 버튼이 setMuted로 반영한다.
// 기다리게 하지 않는다. 파일이 없거나 로드에 실패했으면 조용히 넘어간다.

import type Phaser from 'phaser';
import { FX, SOUND } from '../config';

export type SfxName = keyof typeof SOUND.effects;

/** 캐시 키 (BootScene이 이 키로 미리 읽는다) */
export const sfxKey = (name: SfxName): string => `sfx-${name}`;

export type VoiceName = 'voice1' | 'voice2' | 'voice3' | 'voice4';

/** 사용자 음성의 캐시 키 (V3-01). 있으면 기본 음성(sfx-*)보다 먼저 쓴다 */
export const customVoiceKey = (name: VoiceName): string => `custom-${name}`;

/** buffer를 캐시에 넣는다. null이면 지워서 기본 음성으로 돌아간다 */
export function setCustomVoice(
  cache: Phaser.Cache.BaseCache,
  name: VoiceName,
  buffer: AudioBuffer | null,
): void {
  if (buffer) cache.add(customVoiceKey(name), buffer);
  else cache.remove(customVoiceKey(name));
}

const VOICE_NAMES: readonly VoiceName[] = ['voice1', 'voice2', 'voice3', 'voice4'];

/** 이 목소리 자리에 사용자 음성이 재생 캐시에 들어 있는지. 소리와 문구가 같이 쓴다 (V3-04) */
export function hasCustomVoice(cache: Phaser.Cache.BaseCache, name: VoiceName): boolean {
  return cache.exists(customVoiceKey(name));
}

/** voice1~4 중 하나라도 사용자 음성이 있는지 (6연쇄 이상의 소리·문구용) */
export function hasAnyCustomVoice(cache: Phaser.Cache.BaseCache): boolean {
  return VOICE_NAMES.some((name) => hasCustomVoice(cache, name));
}

/** match 소리의 연쇄 단계(1부터) → 재생 속도. 단계가 오를수록 음이 높아지고 상한에서 멈춘다 */
export function sfxRate(level: number): number {
  const rates = SOUND.matchRateByLevel;
  const i = Math.min(Math.max(1, Math.round(level)), rates.length) - 1;
  return rates[i] ?? 1;
}

/**
 * 연쇄 단계(1부터) → 칭찬 목소리 (PLAN 6.9). 1단계는 null.
 * 6단계 이상은 사용자 음성이 하나라도 있으면 null, 없으면 5단계 목소리 (V3-A3)
 */
export function voiceFor(level: number, opts: { anyCustom?: boolean } = {}): VoiceName | null {
  if (level > FX.maxLevel) return opts.anyCustom ? null : (SOUND.voiceByLevel[FX.maxLevel] ?? null);
  return SOUND.voiceByLevel[level] ?? null;
}

const isVoice = (name: SfxName): name is VoiceName =>
  (VOICE_NAMES as readonly SfxName[]).includes(name);

/** 효과음 끔 */
let muted = false;

export class Sfx {
  /** 이름별 마지막 재생 시각 (minGapMs 안의 중복을 건너뛴다) */
  private readonly lastAt = new Map<SfxName, number>();
  /** 지금 나는 칭찬 목소리 (줄이는 중인 것은 빠진다) */
  private voice: Phaser.Sound.BaseSound | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  play(name: SfxName, opts: { level?: number } = {}): void {
    if (isVoice(name)) {
      this.playVoice(name);
      return;
    }
    const { cache, sound } = this.scene;
    const key = sfxKey(name);
    if (muted || !cache.audio.exists(key) || this.tooSoon(name)) return;
    const rate = name === 'match' ? sfxRate(opts.level ?? 1) : 1;
    try {
      if (sound.play(key, { volume: SOUND.effects[name].volume, rate })) logPlay(key, rate);
    } catch {
      // 소리 때문에 게임이 멈추지 않게 한다
    }
  }

  /**
   * 칭찬 목소리를 낸다 (V3-04). 사용자 음성이 있으면 그것, 재생에 실패하면 지우고 기본 음성.
   * 앞 목소리가 아직 나는 중이면 voiceFadeMs 동안 줄여 멈추고 새 목소리를 바로 시작한다.
   * 반환: 이 단계가 사용자 음성으로 처리됐는지 (문구 판정용). 효과음을 꺼도 같은 값을 준다.
   */
  playVoice(name: VoiceName): boolean {
    const cache = this.scene.cache.audio;
    const custom = hasCustomVoice(cache, name);
    if (muted || (!custom && !cache.exists(sfxKey(name))) || this.tooSoon(name)) return custom;
    this.fadeOutVoice();
    const { volume } = SOUND.effects[name];
    if (custom) {
      if (this.startVoice(customVoiceKey(name), volume)) return true;
      cache.remove(customVoiceKey(name)); // 재생하지 못하는 녹음. 다음부터 기본 음성만 쓴다
    }
    this.startVoice(sfxKey(name), volume);
    return false;
  }

  /**
   * 연쇄 한 단계(1부터)의 match 소리와 칭찬 목소리를 내고, 문구를 "N-Combo!"로 할지 돌려준다 (V3-A7).
   * 녹음 재생이 실패하면 기본 음성·기존 문구가 되므로 문구보다 소리를 먼저 낸다
   */
  playChain(level: number): boolean {
    this.play('match', { level });
    const anyCustom = hasAnyCustomVoice(this.scene.cache.audio);
    const voice = voiceFor(level, { anyCustom });
    const customVoice = voice !== null && this.playVoice(voice);
    return level > FX.maxLevel ? anyCustom : customVoice;
  }

  /** 같은 소리를 minGapMs 안에 다시 불렀으면 true. 아니면 지금 시각을 적어 둔다 */
  private tooSoon(name: SfxName): boolean {
    const { now } = this.scene.time;
    if (now - (this.lastAt.get(name) ?? -Infinity) < SOUND.minGapMs) return true;
    this.lastAt.set(name, now);
    return false;
  }

  /** 목소리는 도중에 줄일 수 있게 소리 객체를 들고 있는다. 재생했으면 true, 실패해도 예외를 내지 않는다 */
  private startVoice(key: string, volume: number): boolean {
    if (!this.scene.cache.audio.exists(key)) return false;
    let sound: Phaser.Sound.BaseSound | undefined;
    try {
      sound = this.scene.sound.add(key);
      if (!sound.play({ volume, rate: 1 })) {
        sound.destroy();
        return false;
      }
    } catch {
      sound?.destroy();
      return false;
    }
    const started = sound;
    this.voice = started;
    started.once('complete', () => {
      started.destroy();
      if (this.voice === started) this.voice = null;
    });
    logPlay(key, 1);
    return true;
  }

  /**
   * 나는 중인 목소리를 줄여 멈춘다. 다 줄었거나, 먼저 끝났거나, 씬이 멈추거나 끝나면 치운다.
   * 일시정지는 트윈만 멈추고 소리는 계속 나므로, 줄다 만 목소리가 새 목소리와 겹치지 않게 바로 끊는다
   */
  private fadeOutVoice(): void {
    const sound = this.voice;
    if (!sound) return;
    this.voice = null;
    const { tweens, events } = this.scene;
    let ended = false;
    const end = (): void => {
      if (ended) return;
      ended = true;
      tween.remove(); // 치운 소리의 볼륨을 트윈이 건드리지 않게
      events.off('pause', end);
      events.off('shutdown', end);
      sound.stop();
      sound.destroy();
    };
    const tween = tweens.add({
      targets: sound,
      volume: 0,
      duration: SOUND.voiceFadeMs,
      onComplete: end,
    });
    sound.removeAllListeners('complete');
    sound.once('complete', end);
    events.once('pause', end);
    events.once('shutdown', end);
  }

  setMuted(value: boolean): void {
    muted = value;
  }
}

/** DEV 확인용. 키 이름만 찍는다 */
function logPlay(key: string, rate: number): void {
  if (import.meta.env.DEV) console.debug(`[sfx] ${key} rate=${rate}`);
}
