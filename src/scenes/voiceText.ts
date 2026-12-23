// 나만의 목소리 화면의 글자 (V3-05). 순수 함수라 테스트한다.
// Jua에 가운뎃점(·)이 없어서 띄어쓰기로 구분한다 (menuText.ts와 같다).

import { FX, SOUND, VOICE_SCREEN } from '../config';
import type { VoiceSlot } from '../voice/clip';
import type { SlotStatus, VoiceNotice } from './voiceEditor';

/** voice1 → 2 (연쇄 단계) */
export function slotLevel(slot: VoiceSlot): 2 | 3 | 4 | 5 {
  const level = Object.entries(SOUND.voiceByLevel).find(([, name]) => name === slot)?.[0];
  return Number(level) as 2 | 3 | 4 | 5;
}

/** "2연쇄" */
export function slotTitle(slot: VoiceSlot): string {
  return `${slotLevel(slot)}연쇄`;
}

/** 기본 음성의 문구 ("이안팡!") */
export function slotPhrase(slot: VoiceSlot): string {
  return FX.praise[slotLevel(slot)];
}

/** 카드의 상태 글자. 꺼져 있으면 저장한 것도 쓰이지 않는다 */
export function slotStatusText(status: SlotStatus, enabled: boolean): string {
  const t = VOICE_SCREEN.text.status;
  if (status === 'broken') return t.broken;
  if (status === 'custom') return t.custom;
  if (status === 'saved') return enabled ? t.savedUnused : t.savedOff;
  return t.default;
}

export function noticeText(notice: VoiceNotice): string {
  return VOICE_SCREEN.text.notice[notice];
}

const seconds = (ms: number): string => (Math.max(0, ms) / 1000).toFixed(1);

/** "1.2 / 3.0초". 상한을 넘지 않는다 */
export function progressText(elapsedMs: number, maxMs: number): string {
  return `${seconds(Math.min(elapsedMs, maxMs))} / ${seconds(maxMs)}초`;
}

/** 메뉴 버튼 아래 글자. 저장 상태를 아직 못 읽었으면 빈칸 (켜짐으로 보이지 않게) */
export function menuVoiceLabel(state: {
  ready: boolean;
  enabled: boolean;
  slots: Record<VoiceSlot, SlotStatus>;
}): string {
  if (!state.ready) return '';
  if (!state.enabled) return VOICE_SCREEN.text.menu.off;
  const statuses = Object.values(state.slots);
  // 저장한 것이 하나도 없을 때만 "녹음 없음". 저장은 남았는데 쓰이지 않으면(손상·재생 실패) "0개 사용 중"
  if (statuses.every((s) => s === 'default')) return VOICE_SCREEN.text.menu.none;
  const used = statuses.filter((s) => s === 'custom').length;
  return `${used}${VOICE_SCREEN.text.menu.usedSuffix}`;
}
