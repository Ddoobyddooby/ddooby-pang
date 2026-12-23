// 버튼 누르기 판정 (Phaser 없음). 그 버튼에서 시작한 같은 누르기를 정상으로 뗐을 때만 받는다.
// - 다른 곳에서 시작해 끌고 와서 떼기, touchcancel(시스템이 가로챈 터치)는 받지 않는다
// - 버튼을 새로 그린 직후(armedAt 전)에 시작한 누르기는 받지 않는다: 두 번 누르기가 같은 자리에 새로 생긴 다른 버튼을 누르지 않게

/** 버튼 위에서 누르기가 시작된 때 (Phaser Pointer의 id, downTime = DOM event.timeStamp) */
export interface PressStart {
  id: number;
  downTime: number;
}

/** 뗄 때의 포인터 */
export interface PressEnd {
  id: number;
  /** 이 누르기가 시작된 때. 시작 기록과 같아야 같은 누르기다 */
  downTime: number;
  wasCanceled: boolean;
}

/** @param armedAt 이 시각(performance.now 기준) 전에 시작한 누르기는 받지 않는다 */
export function acceptPress(start: PressStart | null, end: PressEnd, armedAt = 0): boolean {
  return (
    start !== null &&
    start.id === end.id &&
    start.downTime === end.downTime &&
    !end.wasCanceled &&
    end.downTime >= armedAt
  );
}
