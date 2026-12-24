import { describe, expect, it } from 'vitest';
import { FX, VOICE_SCREEN } from '../../src/config';
import type { SlotStatus } from '../../src/scenes/voiceEditor';
import {
  menuVoiceLabel,
  noticeText,
  progressText,
  slotLevel,
  slotPhrase,
  slotStatusText,
  slotTitle,
} from '../../src/scenes/voiceText';
import type { VoiceSlot } from '../../src/voice/clip';

const slots = (
  value: Partial<Record<VoiceSlot, SlotStatus>> = {},
): Record<VoiceSlot, SlotStatus> => ({
  voice1: 'default',
  voice2: 'default',
  voice3: 'default',
  voice4: 'default',
  ...value,
});

describe('voiceText', () => {
  it('단계 이름과 기본 문구가 FX.praise와 같다', () => {
    const all: VoiceSlot[] = ['voice1', 'voice2', 'voice3', 'voice4'];
    expect(all.map(slotLevel)).toEqual([2, 3, 4, 5]);
    expect(all.map(slotTitle)).toEqual(['2연쇄', '3연쇄', '4연쇄', '5연쇄']);
    expect(all.map(slotPhrase)).toEqual([FX.praise[2], FX.praise[3], FX.praise[4], FX.praise[5]]);
  });

  it('상태 글자: 꺼져 있으면 저장한 것도 꺼짐으로', () => {
    expect(slotStatusText('default', true)).toBe('기본 음성');
    expect(slotStatusText('custom', true)).toBe('내 목소리');
    expect(slotStatusText('broken', true)).toBe('읽을 수 없어요');
    expect(slotStatusText('saved', false)).toBe('꺼짐 저장됨');
    expect(slotStatusText('saved', true)).toContain('저장됨');
  });

  it('진행 시간은 상한에서 멈춘다', () => {
    expect(progressText(1234, 3000)).toBe('1.2 / 3.0초');
    expect(progressText(3500, 3000)).toBe('3.0 / 3.0초');
    expect(progressText(-5, 3000)).toBe('0.0 / 3.0초');
  });

  it('안내 문구가 모두 있고 가운뎃점을 쓰지 않는다 (Jua에 없음)', () => {
    const keys = [
      'unsupported',
      'noAudio',
      'denied',
      'no-device',
      'failed',
      'silent',
      'decodeFailed',
      'saveFailed',
      'writeFailed',
    ] as const;
    for (const key of keys) {
      expect(noticeText(key).length).toBeGreaterThan(0);
      expect(noticeText(key)).not.toContain('·');
    }
  });

  it('전체 삭제 확인 문구에 개수가 없다 (1개만 저장해도 같은 문구, V3-06 리뷰 S3)', () => {
    expect(VOICE_SCREEN.text.confirm).toBe('저장한 목소리를 모두 지울까요?\n되돌릴 수 없어요');
  });

  it('메뉴 글자: 못 읽음 빈칸 / 꺼짐 / N개 사용 중 / 녹음 없음 (codex 01·12)', () => {
    expect(
      menuVoiceLabel({ ready: false, enabled: true, slots: slots({ voice1: 'custom' }) }),
    ).toBe('');
    expect(menuVoiceLabel({ ready: true, enabled: false, slots: slots({ voice1: 'saved' }) })).toBe(
      '꺼짐',
    );
    expect(
      menuVoiceLabel({
        ready: true,
        enabled: true,
        slots: slots({ voice1: 'custom', voice3: 'custom', voice4: 'broken' }),
      }),
    ).toBe('2개 사용 중');
    expect(menuVoiceLabel({ ready: true, enabled: true, slots: slots() })).toBe('녹음 없음');
  });

  it('저장은 남았는데 쓰이는 단계가 없으면 "0개 사용 중" (녹음 없음과 구별, 리뷰 S3)', () => {
    const only = (s: SlotStatus) =>
      menuVoiceLabel({ ready: true, enabled: true, slots: slots({ voice2: s }) });
    expect(only('saved')).toBe('0개 사용 중');
    expect(only('broken')).toBe('0개 사용 중');
  });
});
