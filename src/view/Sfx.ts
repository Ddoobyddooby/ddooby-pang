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

/** 효과음 끔 */
let muted = false;

export class Sfx {
  /** 이름별 마지막 재생 시각 (minGapMs 안의 중복을 건너뛴다) */
  private readonly lastAt = new Map<SfxName, number>();

  constructor(private readonly scene: Phaser.Scene) {}

  play(name: SfxName, opts: { level?: number } = {}): void {
    const { cache, time } = this.scene;
    if (muted) return;
    // 목소리가 아닌 이름의 custom 키는 만들어지지 않으므로 늘 기본 키로 간다
    const customKey = customVoiceKey(name as VoiceName);
    const hasCustom = hasCustomVoice(cache.audio, name as VoiceName);
    if (!hasCustom && !cache.audio.exists(sfxKey(name))) return;
    const now = time.now;
    if (now - (this.lastAt.get(name) ?? -Infinity) < SOUND.minGapMs) return;
    this.lastAt.set(name, now);

    const rate = name === 'match' ? sfxRate(opts.level ?? 1) : 1;
    const config = { volume: SOUND.effects[name].volume, rate };
    if (hasCustom) {
      if (this.tryPlay(customKey, config)) return;
      cache.audio.remove(customKey); // 재생하지 못하는 녹음. 다음부터 기본 음성만 쓴다
    }
    this.tryPlay(sfxKey(name), config);
  }

  /** 재생했으면 true. 파일이 없거나 실패해도 예외를 내지 않는다 (소리 때문에 게임이 멈추지 않게) */
  private tryPlay(key: string, config: { volume: number; rate: number }): boolean {
    const { sound, cache } = this.scene;
    if (!cache.audio.exists(key)) return false;
    try {
      if (!sound.play(key, config)) return false;
    } catch {
      return false;
    }
    if (import.meta.env.DEV) console.debug(`[sfx] ${key} rate=${config.rate}`);
    return true;
  }

  setMuted(value: boolean): void {
    muted = value;
  }
}
