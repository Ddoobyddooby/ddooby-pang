import { describe, expect, it } from 'vitest';
import { backAction } from '../../src/scenes/backAction';

describe('backAction', () => {
  it('게임 중 → 일시정지', () => {
    expect(backAction(['Game'])).toBe('pause');
  });

  it('일시정지 창(Game은 멈춰서 빠짐) → 계속', () => {
    expect(backAction(['Pause'])).toBe('resume');
    expect(backAction(['Game', 'Pause'])).toBe('resume');
  });

  it('지도 → 메뉴', () => {
    expect(backAction(['StageMap'])).toEqual({ go: 'Menu' });
  });

  it('주간 랭킹 → 메뉴', () => {
    expect(backAction(['Ranking'])).toEqual({ go: 'Menu' });
  });

  it('랭킹: 들어온 화면(지도·메뉴)으로, 모르면 메뉴', () => {
    expect(backAction(['Ranking'], { rankingFrom: 'StageMap' })).toEqual({ go: 'StageMap' });
    expect(backAction(['Ranking'], { rankingFrom: 'Menu' })).toEqual({ go: 'Menu' });
  });

  it('결과: 스토리는 지도, 경쟁은 메뉴', () => {
    expect(backAction(['Result'], { resultKind: 'story' })).toEqual({ go: 'StageMap' });
    expect(backAction(['Result'], { resultKind: 'timeattack' })).toEqual({ go: 'Menu' });
  });

  it('나만의 목소리 → 메뉴, 전체 삭제 확인 창이 떠 있으면 창만 닫는다', () => {
    expect(backAction(['Voice'])).toEqual({ go: 'Menu' });
    expect(backAction(['Voice'], { voiceConfirming: false })).toEqual({ go: 'Menu' });
    expect(backAction(['Voice'], { voiceConfirming: true })).toBe('closeConfirm');
  });

  it('메뉴 → 앱 종료', () => {
    expect(backAction(['Menu'])).toBe('exit');
  });

  it('불러오는 중(Boot)이나 빈 목록 → 아무것도 안 함', () => {
    expect(backAction(['Boot'])).toBe('none');
    expect(backAction([])).toBe('none');
  });
});
