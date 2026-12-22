// 나만의 목소리 저장소 (V3-03, PLAN v0.3 3번). 보정이 끝난 PCM과 사용 설정을 기기의 IndexedDB에만 둔다.
// 전역(window)을 만지지 않는다: BootScene이 indexedDB를 넘긴다. 진행 저장(progress.ts)과는 따로다.

import type { VoiceClip, VoiceSlot } from '../voice/clip';

const DB_NAME = 'ddooby-pang-voice';
const DB_VERSION = 1;
const VOICES = 'voices';
const SETTINGS = 'settings';
const ENABLED_KEY = 'enabled';
const CLIP_VERSION = 1;
/** 여는 시간과 트랜잭션 하나에 각각 둔다 */
const TIMEOUT_MS = 3000;
/** 첫 소리를 기다린 최대 2초 + 녹음 3초가 모두 남아도 들어간다 */
const MAX_SECONDS = 6;

export const VOICE_SLOTS: readonly VoiceSlot[] = ['voice1', 'voice2', 'voice3', 'voice4'];

export interface VoiceData {
  enabled: boolean;
  clips: Partial<Record<VoiceSlot, VoiceClip>>;
  /** 저장돼 있지만 읽을 수 없는 단계 (화면 안내용) */
  broken: VoiceSlot[];
}

export interface VoiceStore {
  /** 예외를 던지지 않는다. 비어 있으면 { enabled: true, clips: {}, broken: [] }, 읽지 못하면 null */
  load(): Promise<VoiceData | null>;
  /** 아래는 모두 트랜잭션이 끝났으면 true, 실패하면 false (예외 없음, 직전 저장 유지) */
  save(slot: VoiceSlot, clip: VoiceClip): Promise<boolean>;
  remove(slot: VoiceSlot): Promise<boolean>;
  removeAll(): Promise<boolean>;
  setEnabled(enabled: boolean): Promise<boolean>;
}

/** 저장된 값 하나를 검사한다. 형식이 다르면 null */
export function parseClip(raw: unknown): VoiceClip | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { version, sampleRate, samples } = raw as Record<string, unknown>;
  if (version !== CLIP_VERSION) return null;
  if (typeof sampleRate !== 'number' || !Number.isInteger(sampleRate)) return null;
  if (sampleRate < 8000 || sampleRate > 96000) return null;
  if (!(samples instanceof Float32Array)) return null;
  if (samples.length < 1 || samples.length > sampleRate * MAX_SECONDS) return null;
  // NaN도 이 비교에서 걸린다
  if (!samples.every((value) => Math.abs(value) <= 1)) return null;
  return { sampleRate, samples: samples as VoiceClip['samples'] };
}

export class IndexedDbVoiceStore implements VoiceStore {
  constructor(private readonly factory: IDBFactory | undefined) {}

  load(): Promise<VoiceData | null> {
    return this.run('readonly', (tx) => {
      const data: VoiceData = { enabled: true, clips: {}, broken: [] };
      const setting = tx.objectStore(SETTINGS).get(ENABLED_KEY);
      setting.onsuccess = () => {
        // 손상된 값은 꺼짐: 꺼 둔 목소리가 갑자기 나오지 않게
        data.enabled = setting.result === undefined || setting.result === true;
      };
      const voices = tx.objectStore(VOICES);
      for (const slot of VOICE_SLOTS) {
        const request = voices.get(slot);
        request.onsuccess = () => {
          if (request.result === undefined) return;
          const clip = parseClip(request.result);
          if (clip) data.clips[slot] = clip;
          else data.broken.push(slot);
        };
        request.onerror = (event) => {
          event.preventDefault(); // 이 단계만 못 읽는다. 막지 않으면 트랜잭션이 중단돼 나머지도 잃는다
          data.broken.push(slot);
        };
      }
      return data;
    });
  }

  async save(slot: VoiceSlot, clip: VoiceClip): Promise<boolean> {
    // slice: subarray면 잘라 낸 앞뒤 소리까지 원본 버퍼째 저장된다
    const value = {
      version: CLIP_VERSION,
      sampleRate: clip.sampleRate,
      samples: clip.samples.slice(),
    };
    if (!parseClip(value)) return false;
    return this.write((tx) => tx.objectStore(VOICES).put(value, slot));
  }

  remove(slot: VoiceSlot): Promise<boolean> {
    return this.write((tx) => tx.objectStore(VOICES).delete(slot));
  }

  removeAll(): Promise<boolean> {
    return this.write((tx) => {
      for (const slot of VOICE_SLOTS) tx.objectStore(VOICES).delete(slot);
    });
  }

  setEnabled(enabled: boolean): Promise<boolean> {
    return this.write((tx) => tx.objectStore(SETTINGS).put(enabled, ENABLED_KEY));
  }

  private async write(work: (tx: IDBTransaction) => unknown): Promise<boolean> {
    const done = await this.run('readwrite', (tx) => {
      work(tx);
      return true;
    });
    return done ?? false;
  }

  /** work가 돌려준 값을 트랜잭션이 complete된 뒤에 준다. 중단·예외는 null */
  private async run<T>(
    mode: IDBTransactionMode,
    work: (tx: IDBTransaction) => T,
  ): Promise<T | null> {
    const db = await this.open();
    if (!db) return null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<T | null>((resolve) => {
        const tx = db.transaction([VOICES, SETTINGS], mode);
        tx.onabort = () => resolve(null); // 요청 오류와 용량 부족도 여기로 온다
        timer = setTimeout(() => {
          try {
            tx.abort(); // 결과는 abort 이벤트가 정한다. 바로 실패로 하면 늦은 complete와 어긋난다
          } catch {
            // 이미 커밋 중이다. complete나 abort를 계속 기다린다
          }
        }, TIMEOUT_MS);
        try {
          const result = work(tx);
          tx.oncomplete = () => resolve(result);
        } catch {
          tx.abort();
        }
      });
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      db.close();
    }
  }

  private open(): Promise<IDBDatabase | null> {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (db: IDBDatabase | null): void => {
        if (settled) {
          db?.close(); // 실패로 정한 뒤 늦게 열린 연결
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(db);
      };
      const timer = setTimeout(() => finish(null), TIMEOUT_MS);
      try {
        const request = this.factory?.open(DB_NAME, DB_VERSION);
        if (!request) return finish(null);
        request.onupgradeneeded = () => {
          request.result.createObjectStore(VOICES);
          request.result.createObjectStore(SETTINGS);
        };
        request.onsuccess = () => finish(request.result);
        request.onerror = () => finish(null);
        request.onblocked = () => finish(null);
      } catch {
        finish(null);
      }
    });
  }
}
