// 저장한 목소리와 재생 캐시를 맞춘다 (V3-03, PLAN v0.3 3번).
// 저장이 끝난 뒤에만 메모리와 캐시를 바꾼다: 실패하면 먼저 있던 목소리가 그대로 나온다.

import type Phaser from 'phaser';
import { VOICE_SLOTS, type VoiceData, type VoiceStore } from '../storage/voiceStore';
import type { VoiceClip, VoiceSlot } from '../voice/clip';

const copy = ({ sampleRate, samples }: VoiceClip): VoiceClip => ({
  sampleRate,
  samples: samples.slice(),
});

export class CustomVoices {
  /** 저장소와 같은 내용. 아직 읽지 못했으면 null */
  private data: VoiceData | null = null;
  /** 마지막으로 부른 작업. 모든 작업은 이 뒤에 하나씩 이어진다 */
  private tail: Promise<unknown> = Promise.resolve();

  /** apply: 재생 캐시를 바꾼다. null이면 기본 음성. 실패하면 false */
  constructor(
    private readonly store: VoiceStore,
    private readonly apply: (slot: VoiceSlot, clip: VoiceClip | null) => boolean,
  ) {}

  async load(): Promise<void> {
    await this.enqueue(() => Promise.resolve(true));
  }

  /** 저장된 상태를 읽었는지. false면 저장·삭제·끄기를 할 수 없다 */
  get ready(): boolean {
    return this.data !== null;
  }

  get enabled(): boolean {
    return this.data?.enabled ?? true;
  }

  get broken(): readonly VoiceSlot[] {
    return this.data?.broken ?? [];
  }

  clip(slot: VoiceSlot): VoiceClip | null {
    const clip = this.data?.clips[slot];
    return clip ? copy(clip) : null;
  }

  save(slot: VoiceSlot, clip: VoiceClip): Promise<boolean> {
    const saved = copy(clip); // 차례를 기다리는 동안 부른 쪽이 배열을 바꿔도 된다
    return this.enqueue(async (data) => {
      if (!(await this.store.save(slot, saved))) return false;
      data.clips[slot] = saved;
      this.setBroken(data, slot, false);
      this.refresh(data, slot);
      return true;
    });
  }

  remove(slot: VoiceSlot): Promise<boolean> {
    return this.enqueue(async (data) => {
      if (!(await this.store.remove(slot))) return false;
      this.forget(data, slot);
      return true;
    });
  }

  removeAll(): Promise<boolean> {
    return this.enqueue(async (data) => {
      if (!(await this.store.removeAll())) return false;
      for (const slot of VOICE_SLOTS) this.forget(data, slot);
      return true;
    });
  }

  setEnabled(enabled: boolean): Promise<boolean> {
    return this.enqueue(async (data) => {
      if (!(await this.store.setEnabled(enabled))) return false;
      data.enabled = enabled;
      for (const slot of VOICE_SLOTS) this.refresh(data, slot);
      return true;
    });
  }

  /** 앞 작업이 끝난 뒤 실행한다. 저장된 상태를 못 읽었으면 먼저 다시 읽고, 그래도 안 되면 false */
  private enqueue(job: (data: VoiceData) => Promise<boolean>): Promise<boolean> {
    const run = this.tail
      .then(async () => {
        const data = this.data ?? (await this.readStore());
        return data ? await job(data) : false;
      })
      .catch(() => false);
    this.tail = run;
    return run;
  }

  private async readStore(): Promise<VoiceData | null> {
    const data = await this.store.load();
    this.data = data;
    if (data) for (const slot of VOICE_SLOTS) if (data.clips[slot]) this.refresh(data, slot);
    return data;
  }

  private forget(data: VoiceData, slot: VoiceSlot): void {
    delete data.clips[slot];
    this.setBroken(data, slot, false);
    this.refresh(data, slot);
  }

  /** 한 단계의 재생 캐시를 지금 상태에 맞춘다. 적용하지 못한 소리는 기본 음성으로 두고 broken에 넣는다 */
  private refresh(data: VoiceData, slot: VoiceSlot): void {
    const clip = data.enabled ? data.clips[slot] : undefined;
    if (clip) {
      const applied = this.tryApply(slot, clip);
      this.setBroken(data, slot, !applied);
      if (applied) return;
    }
    this.tryApply(slot, null);
  }

  private tryApply(slot: VoiceSlot, clip: VoiceClip | null): boolean {
    try {
      return this.apply(slot, clip);
    } catch {
      return false;
    }
  }

  private setBroken(data: VoiceData, slot: VoiceSlot, broken: boolean): void {
    data.broken = data.broken.filter((other) => other !== slot);
    if (broken) data.broken.push(slot);
  }
}

const VOICES_KEY = 'customVoices';

export function putCustomVoices(registry: Phaser.Data.DataManager, voices: CustomVoices): void {
  registry.set(VOICES_KEY, voices);
}

export function getCustomVoices(registry: Phaser.Data.DataManager): CustomVoices | undefined {
  return registry.get(VOICES_KEY) as CustomVoices | undefined;
}
