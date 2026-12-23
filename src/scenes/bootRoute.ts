// Boot가 끝난 뒤 어느 화면으로 갈지 (스토리 화면 설계 1절). 순수 함수라 테스트한다.

import { previewResult } from './resultText';
import type { GameData, ResultData } from './sceneData';

export type BootRoute =
  | { scene: 'Menu' }
  | { scene: 'Ranking' }
  | { scene: 'Voice' }
  | { scene: 'Game'; data: GameData }
  | { scene: 'Result'; data: ResultData };

/** 지금까지 쓰던 개발 주소: 메뉴를 건너뛰고 타임어택 게임으로 바로 간다 */
const TIMEATTACK_KEYS = ['demo', 'seed', 'time', 'specials'];

/**
 * 기본은 메뉴.
 * DEV `?fakeranking=<상태>` → 주간 랭킹 화면 (가짜 응답, dev/fakeRanking.ts), DEV `?voice` → 나만의 목소리 화면, DEV `?result=N` → 결과 화면 미리보기, DEV `?stage=N` → 스토리 N번 게임,
 * DEV `?obstacles` → 장애물 시험 스테이지 (스토리 게임, GameScene이 스테이지를 바꾼다),
 * `?demo` `?seed` `?time` `?specials` → 타임어택 게임 (GameScene이 각 옵션을 읽는다)
 */
export function bootRoute(search: string, dev: boolean): BootRoute {
  const params = new URLSearchParams(search);
  if (dev) {
    const preview = previewResult(search);
    if (params.has('fakeranking')) return { scene: 'Ranking' };
    if (params.has('voice')) return { scene: 'Voice' };
    if (preview) return { scene: 'Result', data: { result: preview } };
    if (params.has('obstacles')) return { scene: 'Game', data: { mode: 'story', stageId: 1 } };
    const stageId = Number(params.get('stage'));
    if (Number.isInteger(stageId) && stageId >= 1) {
      return { scene: 'Game', data: { mode: 'story', stageId } };
    }
  }
  if (TIMEATTACK_KEYS.some((key) => params.has(key))) {
    return { scene: 'Game', data: { mode: 'timeattack' } };
  }
  return { scene: 'Menu' };
}

/** DEV `?unlock=N`: 저장 데이터의 열린 스테이지를 N으로 바꾼다 (지도 확인용). 아니면 null */
export function devUnlock(search: string, dev: boolean): number | null {
  if (!dev) return null;
  const n = Number(new URLSearchParams(search).get('unlock'));
  return Number.isInteger(n) && n >= 1 ? n : null;
}
