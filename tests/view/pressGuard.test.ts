import { describe, expect, it } from 'vitest';
import { acceptPress } from '../../src/view/ui/pressGuard';

const up = (id: number, downTime: number, wasCanceled = false) => ({ id, downTime, wasCanceled });

describe('acceptPress (버튼 오입력 막기, V3-05 리뷰)', () => {
  it('같은 버튼에서 시작한 같은 포인터가 정상으로 떼면 받는다', () => {
    expect(acceptPress({ id: 1, downTime: 100 }, up(1, 100))).toBe(true);
  });

  it('그 버튼에서 누르기가 시작되지 않았으면 받지 않는다 (다른 곳에서 끌고 와서 떼기)', () => {
    expect(acceptPress(null, up(1, 100))).toBe(false);
  });

  it('지난 누르기 기록은 쓰지 않는다 (밖에서 뗀 뒤 다른 곳에서 새로 시작)', () => {
    expect(acceptPress({ id: 1, downTime: 100 }, up(1, 900))).toBe(false);
  });

  it('다른 포인터(손가락)면 받지 않는다', () => {
    expect(acceptPress({ id: 1, downTime: 100 }, up(2, 100))).toBe(false);
  });

  it('touchcancel로 끝난 누르기는 받지 않는다', () => {
    expect(acceptPress({ id: 1, downTime: 100 }, up(1, 100, true))).toBe(false);
  });

  it('버튼을 새로 그린 직후(armedAt 전)에 시작한 누르기는 받지 않는다, 그 뒤는 받는다', () => {
    expect(acceptPress({ id: 1, downTime: 499 }, up(1, 499), 500)).toBe(false);
    expect(acceptPress({ id: 1, downTime: 500 }, up(1, 500), 500)).toBe(true);
  });
});
