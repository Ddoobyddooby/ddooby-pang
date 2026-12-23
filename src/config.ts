// 게임 수치는 전부 여기서 관리한다 (SPEC 5절, PLAN 4.8). 플레이 테스트 후 조정.

export const GAME = {
  width: 720,
  height: 1280,
} as const;

export const BOARD = {
  /** 한 번의 resolve에서 허용하는 최대 연쇄 수. 넘으면 버그로 보고 assert (3색은 정상으로도 56까지, PLAN 4.3) */
  maxCascade: 200,
  /** 초기 생성·셔플 재시도 상한 */
  maxGenerateAttempts: 100,
} as const;

export const SCORE = {
  perBlock: 10,
  match4: 120,
  match5: 200,
  match6Base: 300,
  match6Extra: 50,
  bySpecial: 20,
  /** 장애물 1겹(잠금 해제 1회, 얼음 1겹, 젤리 1겹)당. 연쇄 배율 적용 (PLAN2 5.2, V2-W2-02~04에서 쓴다) */
  obstacle: 50,
  cascadeStep: 0.5,
  /** 스토리 클리어 후 남은 이동 1회당 */
  movesLeftBonus: 300,
} as const;

/** 타임어택 모드 (PLAN 5절). W3-04에서 timeLimitMs를 timeattack.json으로 옮긴다 */
export const TIMEATTACK = {
  timeLimitMs: 60000,
  /** 남은 시간이 이 아래면 HUD 시간 강조 (W2-11) */
  warnMs: 10000,
  /** 시간 0 뒤 마지막 팡 (SPEC 3.3, PLAN 6.14): 자동 발동 라운드 상한, 글자를 띄우고 기다리는 시간 (ms) */
  finale: { maxRounds: 20, bannerMs: 800, text: '타임 업!', endHoldMs: 1000 },
} as const;

export const SPECIAL = {
  /** 'perpendicular': 가로 4매치 → 세로줄 제거 (캔디크러시). 'parallel': 같은 방향 */
  lineDirection: 'perpendicular' as 'perpendicular' | 'parallel',
  /** 새 특수 블록 칸이 같은 턴의 발동 범위에 걸리면. 'keep': 남김 (캔디크러시). 'explode': 바로 발동 */
  newSpecialInBlast: 'keep' as 'keep' | 'explode',
} as const;

/** 애니메이션 시간 (ms) */
/** 무입력 힌트 (W4-03). 입력할 수 있는 상태로 idleMs가 지나면 가능한 수의 두 블록이 말랑하게 커졌다 작아지기를 반복한다 */
export const HINT = {
  idleMs: 5000,
  /** 커지는 배율 (몸통 이미지 기준, 위치는 그대로) */
  scale: 1.25,
  /** 커지는 시간 = 작아지는 시간 (ms) */
  pulseMs: 260,
  /** 한 번 커졌다 작아진 뒤 쉬는 시간 (ms) */
  restMs: 500,
} as const;

export const ANIM = {
  swap: 120,
  remove: 150,
  fallPerCell: 60,
  refillPerCell: 60,
  shuffle: 300,
  /** 착지 눌림 (ms) */
  squish: 160,
  /** 스왑 때 커지는 배율 */
  swapPop: 1.1,
  /** remove 안에서 `><` 표정 유지 시간 (ms) */
  squintHold: 80,
  /** 연쇄 발동 차례 사이 간격 (ms). 휘말린 특수 블록은 이만큼 뒤에 터진다 (PLAN 6.13) */
  chainStep: 110,
  /** 컬러 + 특수 블록 조합: 같은 색 블록이 특수 블록으로 바뀌는 연출 길이 (ms). 발동은 이 뒤에 시작한다 (PLAN 6.18) */
  transform: 400,
} as const;

/** 장애물 그림 크기(칸 대비 비율)와 연출 시간 (PLAN2 5.5). 그림 자체는 view/theme/obstacleArt.ts */
export const OBSTACLE = {
  /** 장애물 텍스처 한 변 (px). 칸보다 크게 구워 줄여 쓴다 */
  texSize: 128,
  /** 칸 대비 크기: 얼음 덩어리, 젤리 바닥, 자물쇠 */
  size: { frost: 0.98, jelly: 0.92, lock: 0.86 },
  /** 자물쇠가 블록 중심에서 내려앉는 정도 (칸 대비) */
  lockDy: 0.04,
  /** 잠긴 블록을 밀었을 때(무효 입력) 작게 흔들림 */
  lockShake: { dx: 0.07, ms: 55, repeat: 2 },
  /** 잠금 해제: 위로 튕기며 돌고 사라짐. 블록은 살짝 통통 */
  lockRelease: { ms: 480, rise: 0.8, fall: 0.9, spin: 160, blockPop: 1.15, popMs: 200 },
  /** 얼음 피해: 한 번 부풀며 금이 늘고 조각이 튄다. 깨질 때는 조각이 더 많고 얼음이 줄며 사라진다 */
  frostHit: { pulse: 1.08, ms: 140, shards: 5 },
  frostBreak: { ms: 230, shards: 10 },
  /** 얼음·잠금 조각: 크기(칸 대비), 퍼지는 거리(칸 대비), 시간 */
  shard: { size: 0.2, dist: 0.7, ms: 460 },
  /** 젤리 피해: 퐁 줄었다 돌아오며 옅어지고, 0겹이면 줄어들며 사라진다 */
  jellyHit: { dip: 0.8, ms: 170 },
  jellyGone: { ms: 240 },
  /** 장애물 피해 연출은 같은 step의 블록 제거가 `><` 표정으로 터지기 시작할 때에 맞춘다 (ms 더하기) */
  hitOffset: 60,
  /** 고정 칸 아래에서 나타나는 리필 블록: 이 크기에서 1로 커지며 내려간다 */
  spawn: { startScale: 0.25, growMs: 200 },
} as const;

/** 화면 배치와 블록 모양 (설계: 2026-10-30-screen-layout-design.md) */
export const VIEW = {
  /** 기준 높이 1280 기준의 구역 배치 (px). 더 긴 화면의 늘어난 높이는 screenLayout이 나눈다 */
  screen: {
    baseHeight: 1280,
    titleY: 90,
    boardX: 20,
    boardY: 170,
    boardSize: 680,
    /** 정보 패널: 보드 판(DECOR.frame.pad 포함)과 같은 폭 */
    panelY: 870,
    panelH: 170,
    /** 바닥 장식 높이 (화면 맨 아래에 붙는다) */
    decorH: 220,
    /** 늘어난 높이 중 타이틀~보드 사이에 주는 비율 (나머지는 패널~장식 사이) */
    topShare: 0.3,
  },
  /** 칸 대비 블록 크기 */
  blockScale: 0.95,
  boardBackground: 0xfff8ec,
  /** 칸 체크무늬 (A안 그림책): 한 칸 걸러 칠하는 색, 칸 경계선 색·투명도 */
  cellAlt: 0xfcebd2,
  cellLine: { color: 0xf0d6b4, alpha: 0.7 },
  /** 칸 크기 대비 이만큼 끌면 스와이프로 본다 */
  swipeThreshold: 0.3,
  /** 탭으로 고른 칸의 표시 (탭-탭 입력) */
  select: {
    /** 고른 블록이 커지는 배율 */
    scale: 1.12,
    /** 커지고 돌아오는 시간 (ms) */
    ms: 140,
    /** 칸 뒤 둥근 테두리: 칸 대비 크기, 모서리 반지름(칸 대비), 선 두께(px) */
    size: 0.96,
    radius: 0.28,
    lineWidth: 5,
    fill: 0xfff3d6,
    fillAlpha: 0.9,
    stroke: 0xff7fa8,
  },
} as const;

/** 달콤 디저트 테마 색·글꼴 (스펙 2절) */
export const THEME = {
  font: 'Jua',
  /** 실제 하늘은 index.html의 CSS 그라데이션. 값을 바꿀 땐 둘 다 */
  sky: { top: 0xbfe4ff, bottom: 0xffd9ea },
  cloud: 0xffffff,
  star: 0xffe27a,
  wafer: { fill: 0xf3d29b, stroke: 0xd9a866, grain: 0xe8bf80, inner: 0xfff8ec },
  /** index = Color */
  blocks: [
    { fill: 0xff7b88, stroke: 0xe45a6b },
    { fill: 0xffdb5e, stroke: 0xe8b622 },
    { fill: 0x6be0a4, stroke: 0x34b877 },
    { fill: 0x78b6ff, stroke: 0x3f88e6 },
    { fill: 0xbc8af2, stroke: 0x8f55d6 },
    { fill: 0xffab69, stroke: 0xee8031 },
  ],
  face: { ink: 0x3b2b3a, cheek: 0xff7fa8 },
  title: { fill: '#ff6b9a', stroke: '#ffffff' },
  /** 정보 패널 글자·막대 색 */
  info: {
    text: '#8a7aa8',
    score: '#e45a6b',
    warn: '#ff4d5e',
    bar: { bg: 0xffffff, fill: 0xff9cc0, warn: 0xff5a6a },
  },
  /** 바닥 장식 (언덕 두 겹, 막대사탕, 컵케이크) */
  hills: {
    back: 0xffe3ef,
    front: 0xfff3d9,
    stick: 0xe9c48a,
    candy: [0xff7b88, 0xbc8af2],
    cupWrap: 0xe9c48a,
    cupFrosting: 0xffb3d0,
    cherry: 0xff7b88,
  },
  /** 점수 팝업 1단계 색: 2단계 분홍과 구별되고 크림 보드 위에서 또렷한 따뜻한 갈색 (W4-14, 분홍·갈색·민트·주황 비교) */
  popupBase: '#a8692e',
  /** 칭찬 문구 색 (단계 2~5) */
  praiseColors: { 2: '#ff6b9a', 3: '#ff9a3c', 4: '#4d96ff', 5: '#b37cf0' },
} as const;

/** 연쇄 단계별 이펙트 (단계 = match 이벤트의 cascade + 1) */
export const FX = {
  maxLevel: 5,
  /** 키 = 연쇄 단계 */
  praise: { 2: '이안팡!', 3: '이서팡!', 4: '보라팡!!', 5: '사랑해!!!' } as Record<
    2 | 3 | 4 | 5,
    string
  >,
  /** 사용자 음성이 적용된 2~5단계와 6단계 이상의 문구 틀 (V3-A7). {n} = 연쇄 단계 */
  comboPraise: '{n}-Combo!',
  praiseScale: { 2: 1, 3: 1.2, 4: 1.4, 5: 1.6 },
  /** 마지막 팡 "타임 업!" 글자 크기 (praiseStyle.fontSize 대비) */
  bannerScale: 1.3,
  /** index = 단계 - 1 */
  particlesPerBlock: [1, 2, 3, 3, 4],
  maxParticles: 60,
  starsFromLevel: 2,
  shakeFromLevel: 3,
  shake: {
    3: { duration: 150, intensity: 0.004 },
    4: { duration: 220, intensity: 0.008 },
    5: { duration: 260, intensity: 0.01 },
  },
  happyFromLevel: 3,
  happyMs: 600,
  /** 파티클 크기 (이미터 scale: 텍스처 대비 배율, 시작 → 끝) */
  heartScale: { start: 0.525, end: 0.15 },
  starScale: { start: 0.45, end: 0.15 },
  /** 칭찬 문구 모양과 움직임 (ms, px). 문구·색·크기 배율은 위의 praise / praiseScale / THEME에 있다 */
  praiseStyle: {
    fontSize: 72,
    strokeThickness: 12,
    /** 보드 높이 대비 문구 y 위치 */
    yRatio: 0.3,
    popScale: 1.25,
    popMs: 150,
    settleMs: 100,
    holdMs: 500,
    riseMs: 400,
    rise: 30,
  },
  /** 점수 팝업 (W4-01). 칭찬 문구보다 작게. 크기 px, 시간 ms */
  scorePopup: {
    fontSize: 46,
    strokeThickness: 8,
    /** 글자 크기 배율. index = 단계 - 1 (마지막 값이 상한) */
    scaleByLevel: [1, 1.08, 1.16, 1.24, 1.32],
    popScale: 1.3,
    popMs: 120,
    /** 다 커진 뒤 읽을 시간 */
    holdMs: 250,
    riseMs: 650,
    rise: 56,
    /** 같은 칸에 팝업이 떠 있으면 하나당 이만큼 위에 띄운다 */
    stackDy: 30,
  },
  /** 특수 블록 발동 연출 (W2-07). 크기는 칸 대비 배율, 시간은 ms */
  special: {
    /** 빛줄기 두께 (칸 대비), 시작 → 끝 */
    beamWidth: { start: 0.9, end: 0.1 },
    beamMs: 320,
    beamColor: 0xffffff,
    beamAlpha: 0.85,
    /** 원이 퍼지는 시간과 색. 반지름은 specialFx.ts의 종류별 값 */
    ringMs: 340,
    ringColor: 0xfff3b0,
    ringAlpha: 0.7,
    /** 종류별 화면 흔들림. 줄(lineH / lineV)은 빛줄기로 충분해서 흔들지 않는다 */
    shake: {
      bomb: { duration: 120, intensity: 0.004 },
      color: { duration: 160, intensity: 0.006 },
      super: { duration: 200, intensity: 0.008 },
    },
    /** 무지개 발동 때 반짝임을 띄우는 칸 수 상한, 칸마다 별 개수 */
    maxSparkles: 24,
    starsPerSparkle: 2,
    /** 연쇄로 휘말린 특수 블록: 하얗게 번쩍이고(whiteMs) 부풀었다가(scale, ANIM.chainStep 동안) 자기 차례에 터진다 (PLAN 6.13) */
    chainFlash: { scale: 1.3, whiteMs: 70 },
    /** 특수 블록으로 바뀔 때: 하얗게 번쩍이고(whiteMs) scale배까지 부풀었다 돌아오며(ANIM.transform 동안) 표시가 붙는다 (PLAN 6.18) */
    transformFlash: { scale: 1.25, whiteMs: 120 },
  },
} as const;

/** 배경 장식 (구름·별)과 웨이퍼 보드판 모양 */
export const DECOR = {
  /** x = 화면 좌표, y = 위에서 (fromBottom이 있으면 아래에서) 떨어진 거리, scale = 크기 배율, drift = 좌우 이동 거리(px), ms = 왕복 시간 */
  clouds: [
    { x: 130, y: 90, scale: 1.0, drift: 60, ms: 24000 },
    { x: 560, y: 150, scale: 0.8, drift: 50, ms: 32000 },
    { x: 300, fromBottom: 280, scale: 1.2, drift: 70, ms: 38000 },
    { x: 620, fromBottom: 340, scale: 0.9, drift: 55, ms: 28000 },
  ] as readonly {
    x: number;
    y?: number;
    fromBottom?: number;
    scale: number;
    drift: number;
    ms: number;
  }[],
  cloudAlpha: 0.9,
  stars: [
    { x: 80, y: 250 },
    { x: 650, y: 60 },
    { x: 400, fromBottom: 230 },
    { x: 60, fromBottom: 300 },
    { x: 670, fromBottom: 310 },
    { x: 220, y: 40 },
  ] as readonly { x: number; y?: number; fromBottom?: number }[],
  starRadius: 10,
  twinkleMs: 1400,
  twinkleAlpha: { min: 0.3, max: 1 },
  /** 보드판: 칸 영역보다 사방으로 이만큼 크다 */
  /** 웨이퍼 격자: 대각선 간격(px), 선 두께, 투명도 (A안 그림책) */
  frame: {
    pad: 18,
    radius: 18,
    border: 4,
    lattice: 9,
    latticeWidth: 2,
    latticeAlpha: 0.75,
    /** 보드 바깥 물결(가리비): 혹 깊이, 혹 하나의 목표 폭(px), 모서리 둥글기 (W4-24) */
    wave: { depth: 9, bump: 44, corner: 28 },
  },
  /**
   * 게임 화면 그림책 배경 (A안, public/backgrounds/CREDITS.md). band = 원본(1086x1448)에서 장식이 없는
   * 가운데 띠의 y 범위. 화면이 원본보다 길면 이 띠만 세로로 늘려 위 구름·아래 언덕이 잘리지 않는다
   */
  storybook: { url: 'backgrounds/storybook.jpg', band: { top: 540, bottom: 780 } },
  /**
   * 블록 몸통 그림 (W4-23, public/blocks/CREDITS.md). 순서: 색 0~5, 마지막이 무지개(컬러 블록).
   * 못 읽은 그림은 textures.ts가 코드 도형으로 대신 그린다.
   * 그림마다 모양의 실제 크기가 달라(마름모·삼각형이 작다) scale로 키워 칸을 고르게 채운다 (시안 좌표 100칸 기준).
   * 얼굴은 모양의 무게중심 쪽으로 faceDy만큼 내리고 faceScale로 줄인다
   */
  blockArt: [
    { url: 'blocks/block-0.png', scale: 1, faceDy: 0, faceScale: 0.9 },
    { url: 'blocks/block-1.png', scale: 0.96, faceDy: 0, faceScale: 0.9 },
    { url: 'blocks/block-2.png', scale: 1.1, faceDy: 0, faceScale: 0.85 },
    { url: 'blocks/block-3.png', scale: 1.08, faceDy: 9, faceScale: 0.8 },
    { url: 'blocks/block-4.png', scale: 1, faceDy: 0, faceScale: 0.9 },
    { url: 'blocks/block-5.png', scale: 1.04, faceDy: 4, faceScale: 0.72 },
    { url: 'blocks/block-6.png', scale: 1, faceDy: 0, faceScale: 0.9 },
  ],
  /**
   * 게임 화면 제목 리본 (W4-24, public/decor/CREDITS.md). width = 화면에 보이는 폭(px, 일시정지 버튼과 안 겹치게),
   * plateY = 명판 가운데의 그림 높이 대비 위치(0~1). 제목 글자는 명판 가운데에 코드로 쓰고 크기만 줄인다
   */
  ribbon: { url: 'decor/title-ribbon.png', width: 480, plateY: 0.54, fontSize: 44, stroke: 8 },
} as const;

/** HUD 배치와 글자 크기 (px). 정보 패널 안쪽 위치는 패널 왼쪽 위 기준 */
export const HUD = {
  title: { fontSize: 56, strokeThickness: 10 },
  panel: {
    padX: 36,
    /** 오른쪽 열 폭. 스토리는 남은 이동 배지, 타임어택은 비워 둔다 (일시정지 W4-04) */
    rightReserve: 170,
    // 세로 위치: 안쪽 바탕은 DECOR.frame.pad부터 시작한다 (tests/view/panelFit.test.ts가 안에 드는지 확인)
    label: { y: 20, fontSize: 24 },
    score: { y: 36, fontSize: 56 },
    time: { y: 110, fontSize: 24 },
    bar: { y: 130, height: 18, border: 3 },
    /** 마지막 10초에 1초마다 통통 튀는 시간 글자 */
    pulse: { scale: 1.25, ms: 140 },
    seed: { fontSize: 18, inset: 22 },
  },
  /** 스토리 패널 (설계 5절). 위치는 패널 왼쪽 위 기준 (px), 시간은 ms */
  story: {
    /** 남은 이동이 이 이하면 빨강 + 이동할 때마다 통통 */
    movesWarn: 5,
    /** 미션 줄(최대 2) + 점수 줄: 글자 크기, 줄 간격, 줄 묶음의 세로 가운데 */
    goalFontSize: 30,
    scoreFontSize: 24,
    lineGap: 42,
    centerY: 85,
    /** 수집 색 블록 그림 크기와 글자와의 간격 */
    icon: { size: 40, gap: 12 },
    /** 달성 체크 (코드로 그린다): 크기, 선 두께, 색, 한 번 통통 */
    check: { size: 22, width: 7, color: 0x34b877, pulseScale: 1.5, pulseMs: 160 },
    /** 남은 이동 배지: 반지름, 테두리, 숫자·"이동" 글자 */
    badge: {
      radius: 58,
      border: 4,
      countFontSize: 52,
      countDy: -10,
      labelFontSize: 22,
      labelDy: 30,
    },
    maxGoalLines: 2,
  },
} as const;

/** 결과 화면 (W2-12, 스토리는 W3-11 설계 4절). dy = 화면 가운데 기준 세로 위치(px), 시간은 ms */
export const RESULT = {
  text: {
    timeattack: '끝!',
    clear: '클리어!',
    fail: '아쉬워요',
    scoreLabel: '점수',
    best: '최고 점수',
    newBest: '최고 기록!',
    bonus: '남은 이동 보너스',
    allClear: '모든 스테이지 클리어!',
  },
  /** 버튼 글자 (resultView의 버튼 id → 글자) */
  buttons: {
    next: '다음 스테이지',
    retry: '다시하기',
    ranking: '랭킹 보기',
    map: '지도',
    menu: '메뉴',
  },
  panel: { width: 580, alpha: 0.92, padTop: 44, padBottom: 44 },
  /**
   * 줄 쌓기 (W4-14): 있는 줄만 위에서부터 gap 간격으로 쌓고 묶음 전체를 화면 가운데에 둔다 (resultLayout).
   * h = 줄 높이(px). 점수 이름표와 점수는 한 덩어리라 scoreGap만 띄운다
   */
  layout: {
    gap: 26,
    scoreGap: 6,
    beforeButtons: 44,
    h: {
      title: 104,
      stars: 84,
      scoreLabel: 40,
      score: 104,
      line: 40,
      badge: 64,
      rank: 36,
      allClear: 44,
    },
  },
  title: { fontSize: 96, strokeThickness: 12 },
  /** 스토리 별 3칸: 받은 만큼 하나씩 차오른다 */
  stars: {
    r: 42,
    gap: 104,
    empty: 0xffffff,
    delay: 300,
    interval: 250,
    popScale: 1.3,
    popMs: 220,
  },
  scoreLabel: { fontSize: 40 },
  score: { fontSize: 108, strokeThickness: 10 },
  /** 경쟁: 최고 점수 줄과 새 기록 배지 / 스토리: 보너스 줄과 전체 클리어 줄 */
  line: { fontSize: 36 },
  badge: {
    fontSize: 40,
    padX: 28,
    height: 64,
    /** 통통 튀는 크기와 한 번 커졌다 돌아오는 시간 */
    bounceScale: 1.12,
    bounceMs: 420,
  },
  allClear: { fontSize: 40 },
  /** 경쟁: 랭킹 등록 상태 줄 (V2-W3-03). 판 폭 안에서 줄바꿈 */
  rank: { fontSize: 28, wrapWidth: 520 },
  button: { step: 116, width: 340, height: 96, fontSize: 44 },
} as const;

/** 경쟁 시작 (V2-W3-03, PLAN2 6.4): 서버 run을 받는 동안의 "준비 중…" 덮개 */
export const RUN = {
  /**
   * startRun을 기다리는 최대 시간(안전망). src/online/runs.ts가 2.5초(START_RUN_TIMEOUT_MS)에 먼저 null을 돌려주므로
   * 그보다 조금 길게 둔다. 넘으면 랭킹 없이 바로 시작
   */
  startTimeoutMs: 3000,
  dim: { color: 0x4a3a5c, alpha: 0.45 },
  fontSize: 48,
  pillWidth: 380,
  pillHeight: 112,
  /** 씬의 다른 그림보다 위 */
  overlayDepth: 1000,
} as const;

/** 일시정지 창 (PLAN 6.6). dy = 화면 가운데 기준 세로 위치(px). 판·버튼 모양은 결과 화면과 같다 */
export const PAUSE = {
  /** 게임 위를 덮는 반투명 막 (아래 입력도 삼킨다) */
  dim: { color: 0x4a3a5c, alpha: 0.45 },
  panel: { width: 580, alpha: 0.96, padTop: 80, padBottom: 44 },
  title: { text: '잠깐 쉬어요', dy: -230, fontSize: 80, strokeThickness: 12 },
  /** 버튼 글자 (pauseButtons의 id → 글자) */
  buttons: { resume: '계속', retry: '다시하기', map: '지도', menu: '메뉴' },
  button: { dy: -80, step: 116, width: 340, height: 96, fontSize: 44 },
  /** 판 안 맨 아래 줄 가운데: ♪·스피커 (W4-14). dy = 마지막 버튼 가운데에서 이 줄 가운데까지, gap = 두 원 중심 사이 */
  sound: { dy: 120, gap: 100 },
} as const;

/**
 * 스토리 시작 미션 카드 (PLAN 6.10). 보드 가운데에 통통 나타남 → 머묾 → 작아지며 정보 패널로 날아감.
 * 시간 ms, 크기 px. 누르면 머묾을 건너뛴다
 */
export const MISSION_CARD = {
  appearMs: 420,
  holdMs: 2000,
  flyMs: 520,
  /** 나타날 때 이 크기에서 1로 (Back.easeOut이라 살짝 넘쳤다가 돌아온다) */
  startScale: 0.3,
  /** 날아가 패널 가운데에 닿을 때 크기와 투명도 */
  endScale: 0.2,
  endAlpha: 0,
  panel: { width: 540, alpha: 0.96, padTop: 40, padBottom: 40 },
  title: { fontSize: 64, strokeThickness: 10, h: 84 },
  /** 미션 줄: 수집은 블록 그림 + 글자, 줄 묶음은 가로 가운데 */
  goal: { fontSize: 48, h: 72, icon: { size: 60, gap: 14 } },
  moves: { fontSize: 34, h: 48 },
  /** 제목 아래, 이동 줄 위 여백 */
  gap: 12,
  /** 나타날 때 효과음 (새 파일 없이 기존 것) */
  sound: 'star',
} as const;

/** 공통 웨이퍼 버튼 (view/ui/Button.ts). 크기·글자는 쓰는 곳에서 정한다 */
export const UI = {
  button: {
    textColor: '#8a5a24',
    subColor: '#8a7aa8',
    /** 큰 글자와 작은 글자 사이 (px) */
    subGap: 6,
    /** 누르면 이만큼 줄었다가 돌아온 뒤 다음 화면으로 간다 */
    pressScale: 0.88,
    pressMs: 90,
  },
} as const;

/** 메뉴 (스토리 화면 설계 2절). dy = 화면 가운데 기준 세로 위치(px) */
export const MENU = {
  title: { text: 'Ddooby-Pang', dy: -330, fontSize: 88, strokeThickness: 12 },
  /** 타이틀 아래 말랑 친구들: Color 0~4, 번갈아 통통 튄다 */
  friends: {
    dy: -195,
    size: 84,
    gap: 104,
    colors: [0, 1, 2, 3, 4],
    jump: 18,
    ms: 360,
    stagger: 180,
  },
  story: { text: '스토리', dy: 0 },
  timeattack: { text: '경쟁 60초', dy: 190 },
  /** [테마] [나만의 목소리] 한 줄 (V3-05). 두 버튼이 가운데에서 dx씩 떨어져 놓인다 */
  themeRow: {
    dy: 345,
    dx: 160,
    button: { width: 300, height: 110, fontSize: 38, subFontSize: 26 },
    theme: '테마',
    voice: '나만의 목소리',
  },
  /** 주간 랭킹 (V2-W3-04): 테마 버튼 아래. 기존 addButton 스타일 */
  ranking: { text: '랭킹', dy: 480, width: 340, height: 110, fontSize: 44 },
  button: { width: 440, height: 150, fontSize: 56, subFontSize: 28 },
} as const;

/**
 * 주간 랭킹 화면 (V2-W3-04, PLAN2 6.5). 좌표는 폭 720 기준, 시간은 ms.
 * 390×844에서 줄 약 44px = 게임 좌표 약 82. 10자 닉네임 + #0000 + 6자리 점수가 한 줄에 들어간다
 */
export const RANKING = {
  title: { y: 84, fontSize: 64, strokeThickness: 10 },
  /** 탭 [주간 점수] [스토리 별] (V2-W5-02): 두 개가 가운데에서 dx씩 떨어져 놓인다 */
  tabs: {
    y: 178,
    dx: 176,
    width: 340,
    height: 82,
    fontSize: 38,
    radius: 41,
    activeFill: 0xfff3a8,
    activeStroke: 0xe8b622,
    inactiveFill: 0xffffff,
    inactiveAlpha: 0.7,
    inactiveStroke: 0xb9a9d6,
    activeText: '#8a5a24',
    inactiveText: '#8a7aa8',
  },
  /** 주 기간 / 스토리 탭의 "스테이지 1~30 별 합계" 줄 */
  week: { y: 252, fontSize: 30 },
  /** 스토리 별 랭킹 대상 (서버 story_stars와 같은 범위): 스테이지 번호와 별 개수 */
  story: { stageMin: 1, stageMax: 30, starMin: 1, starMax: 3 },
  /** 요청이 이 시간을 넘길 때만 "불러오는 중…"을 보인다 */
  loadingMs: 300,
  /** 목록: top = 목록 칸 맨 위 y, bottom = 칸 맨 아래에서 화면 아래까지 남기는 거리(하단 고정 줄과 버튼 자리) */
  list: { top: 290, bottomReserve: 270, x: 36, width: 648, rowH: 84, rowGap: 8, gapH: 52, pad: 8 },
  row: {
    radius: 22,
    /** 순위는 오른쪽 정렬(이 x), 닉네임은 왼쪽 정렬(이 x), 점수는 오른쪽 정렬(이 x) */
    rankRight: 112,
    nameLeft: 128,
    scoreRight: 668,
    fontSize: 32,
    tagFontSize: 24,
    tagGap: 8,
    fill: 0xffffff,
    fillAlpha: 0.85,
    me: { fill: 0xfff3a8, stroke: 0xe8b622 },
  },
  /** 글자 색 */
  color: {
    rank: '#8a7aa8',
    name: '#8a5a24',
    tag: '#8a7aa8',
    score: '#e45a6b',
    /** 1~3위 순위 숫자: 금·은·동 */
    medal: { 1: '#d99a00', 2: '#8f9bb0', 3: '#c9783a' },
  },
  gapDot: { r: 5, spacing: 22, color: 0xb9a9d6 },
  /** 안내 문구 (연결 불가·오류·빈 주·불러오는 중) */
  message: { fontSize: 38, wrapWidth: 560 },
  /** 하단 고정 줄 */
  footer: {
    height: 96,
    bottomY: 204,
    fontSize: 34,
    subFontSize: 28,
    textWrap: 380,
    button: { width: 220, height: 72, fontSize: 32 },
  },
  /** 아래 버튼 두 개 (터치 영역 44px 이상 = 게임 좌표 약 82) */
  button: { bottomY: 100, width: 300, height: 88, fontSize: 40, dx: 170 },
} as const;

/** 저장 (PLAN 7.2) */
export const SAVE = {
  /** localStorage 키 하나에 JSON 통째로 저장 */
  key: 'ddooby-pang/save',
} as const;

/** 스테이지 지도 (스토리 화면 설계 3절, A안). 좌표는 폭 720 기준, 시간은 ms */
export const MAP = {
  title: { text: '스토리', y: 110, fontSize: 64, strokeThickness: 10 },
  /** 제목 아래 오른쪽 [별 랭킹] 버튼 (V2-W5-02): 누르면 랭킹 화면의 스토리 별 탭 */
  rankButton: { text: '별 랭킹', x: 596, y: 202, width: 200, height: 64, fontSize: 30 },
  /** 왼쪽 위 [←] 동그란 버튼 */
  back: { x: 70, y: 110, r: 38, arrow: 0x8a5a24 },
  /** 지도 세계 좌표(PLAN 6.12): 맨 위 노드 y = top, 1번 노드 y = 세계 높이 - bottomPad (바닥 언덕 위) */
  top: 250,
  bottomPad: 240,
  /**
   * 노드 사이 최소 세로 간격 (기준 화면 1280에 10개일 때 87.8보다 조금 작게: 10개는 늘 한 화면). 화면에 다 들어가면 화면을 고르게 나누고(지금처럼),
   * 넘치면 이 간격으로 길게 늘어나 위로 스크롤한다
   */
  gap: 86,
  /** 손가락을 이만큼(px, 720 기준) 넘게 움직이면 끌기(스크롤), 아니면 누르기 */
  dragThreshold: 12,
  /** 방금 열린 스테이지로 부드럽게 옮겨 가는 시간(ms)과 그 전 잠깐 멈춤 */
  scrollTo: { ms: 700, delayMs: 250 },
  /** 1번부터 노드 x (시안의 구불구불한 길). 10개를 넘으면 처음부터 반복 (10번 470 → 11번 200) */
  xs: [200, 470, 570, 300, 180, 450, 570, 300, 180, 470],
  node: {
    r: 38,
    border: 6,
    fontSize: 40,
    done: 0xff8fb3,
    current: 0xff5d93,
    locked: 0xcfc6dc,
    lockInk: 0x8f84a0,
    /** 지금 할 곳: 크게 + 숨 쉬듯 커졌다 작아짐 */
    currentScale: 1.2,
    breatheScale: 1.3,
    breatheMs: 900,
  },
  /** 완료 노드 아래 별 3칸 */
  stars: { dy: 58, r: 11, gap: 24, empty: 0xffffff },
  /** 흰 점선 사탕 길 */
  path: { dot: 7, spacing: 30, color: 0xffffff, alpha: 0.9 },
  /** 잠긴 노드를 누르면 좌우로 흔들림 */
  shake: { dx: 10, ms: 60, repeat: 2 },
  /** 방금 열린 스테이지: 한 번 크게 튀어나옴 */
  pop: { from: 0.3, peak: 1.7, ms: 520 },
} as const;

/**
 * 효과음 (PLAN 6.5, 7.4). 파일은 public/audio/<file>.<형식>, 출처는 public/audio/CREDITS.md. volume 0~1.
 * 같은 이름을 formats 순서로 모두 넘기고 브라우저가 재생할 수 있는 첫 번째를 고른다 (iOS Safari는 ogg를 못 읽을 수 있다)
 */
export const SOUND = {
  effects: {
    swap: { file: 'swap', volume: 0.45 },
    bad: { file: 'bad', volume: 0.35 },
    match: { file: 'match', volume: 0.5 },
    special: { file: 'special', volume: 0.45 },
    clear: { file: 'clear', volume: 0.45 },
    fail: { file: 'fail', volume: 0.4 },
    button: { file: 'button', volume: 0.5 },
    star: { file: 'star', volume: 0.5 },
    // 경쟁 결과 (PLAN 6.15). 결과 화면에 들어갈 때 줄어드는 경쟁 곡 위로 들리게 둔다.
    // newbest는 원본이 조용해서(RMS 약 -19dB, clear는 -12dB) 크게, 박수는 곡을 덮지 않게 그 아래
    newbest: { file: 'newbest', volume: 0.9 },
    applause: { file: 'applause', volume: 0.7 },
    nobest: { file: 'nobest', volume: 0.55 },
    // 칭찬 목소리 (PLAN 6.9). 경쟁 곡(가장 큰 곡) 위로 또렷이 들리게 다른 효과음보다 크게 둔다
    voice1: { file: 'voice/voice1', volume: 0.7 },
    voice2: { file: 'voice/voice2', volume: 0.7 },
    voice3: { file: 'voice/voice3', volume: 0.7 },
    voice4: { file: 'voice/voice4', volume: 0.7 },
  },
  formats: ['ogg', 'm4a'],
  /** match 소리의 연쇄 단계별 재생 속도(음 높이). index = 단계 - 1, 마지막 값이 상한. 1.0595 ≈ 반음 */
  matchRateByLevel: [1, 1.12, 1.26, 1.33, 1.5],
  /** 연쇄 단계 → 칭찬 목소리 (PLAN 6.9). 1단계는 없음, 6단계 이상은 Sfx.voiceFor가 정한다 (V3-04) */
  voiceByLevel: { 2: 'voice1', 3: 'voice2', 4: 'voice3', 5: 'voice4' } as Partial<
    Record<number, 'voice1' | 'voice2' | 'voice3' | 'voice4'>
  >,
  /** 같은 소리를 이 시간(ms) 안에 다시 부르면 건너뛴다 (한 번에 여러 특수 발동 등) */
  minGapMs: 60,
  /** 빠른 연쇄에서 앞 칭찬 목소리를 줄여 멈추는 시간 (ms) */
  voiceFadeMs: 80,
} as const;

/** 나만의 목소리 녹음 (V3-01) */
export const VOICE = {
  /** 녹음 상한 (ms). 권한과 첫 소리를 기다린 시간은 넣지 않는다 */
  maxMs: 3000,
  /** 중지 요청이나 상한 뒤 더 받는 시간. Chrome은 덜 찬 마지막 묶음(최대 60ms)을 버린다 */
  tailMs: 100,
  /** 첫 소리나 녹음기의 종료 알림이 이 시간 안에 오지 않으면 실패로 끝낸다 */
  eventTimeoutMs: 2000,
  /** 무음 제거와 음량 보정 (V3-02, voice/process.ts) */
  process: {
    /** 음량을 재는 구간 길이 */
    windowMs: 20,
    /** 가장 큰 구간의 RMS도 이보다 작으면 무음 */
    silentRms: 0.005,
    /** 자르기 기준으로 삼는 구간의 순위(큰 순서). 버튼 소리처럼 짧고 큰 잡음이 기준을 올리지 않게 한다 */
    referenceRank: 5,
    /** 기준 구간의 이 비율보다 작은 앞뒤를 자른다 */
    trimRatio: 0.03,
    /** 자른 자리 앞뒤에 남기는 여유 */
    padBeforeMs: 100,
    padAfterMs: 150,
    /** 양 끝의 툭 소리를 막는 페이드 */
    fadeMs: 10,
    /** 말소리 목표 RMS. 기본 음성 voice1~4를 같은 방법으로 잰 중앙값 (0.161 / 0.200 / 0.187 / 0.177) */
    targetRms: 0.18,
    /** 보정한 뒤의 최대 진폭 */
    peakMax: 0.9,
    /** 최대 증폭 배율 (작은 잡음을 지나치게 키우지 않게) */
    maxGain: 8,
  },
} as const;

/**
 * 나만의 목소리 화면 (V3-05). 좌표는 폭 720 기준, 위에서부터 (가장 낮은 높이 1280에 다 들어간다).
 * 버튼 높이 82 이상 = 390×844에서 44px 이상. 글자는 Jua에 있는 글자만 쓴다 (가운뎃점 없음)
 */
export const VOICE_SCREEN = {
  title: { y: 80, fontSize: 56, strokeThickness: 9 },
  /** 왼쪽 [뒤로], 오른쪽 사용 켜짐/꺼짐 */
  top: {
    y: 172,
    height: 88,
    fontSize: 34,
    back: { x: 110, width: 180 },
    toggle: { x: 570, width: 240 },
  },
  notice: {
    y: 268,
    fontSize: 28,
    color: '#c2410c',
    info: '#8a7aa8',
    retry: { x: 580, width: 220, height: 82, fontSize: 30, gap: 16 },
    /** 글자 칸의 좌우 여백 */
    side: 40,
  },
  card: {
    top: 316,
    height: 168,
    gap: 14,
    width: 660,
    alpha: 0.95,
    /** 위 줄(제목·상태)과 아래 줄(버튼)의 카드 맨 위 기준 y */
    rowY: 42,
    buttonY: 118,
    pad: 30,
    titleFontSize: 38,
    statusFontSize: 28,
    statusColor: { default: '#8a7aa8', saved: '#8a7aa8', custom: '#e2557f', broken: '#c2410c' },
    /** 버튼 가운데 x와 폭 (폭 720 기준). 목록의 [삭제]는 왼쪽 끝 좁은 칸에 두어
     * 녹음 중·take 버튼([중지]·[취소]·[다시 녹음]·[저장])과 겹치지 않게 한다 (두 번 누르기가 [삭제]를 누르지 않게, V3-05 리뷰).
     * 겹치는 것은 take [미리 듣기]뿐이다 (눌러도 단계가 바뀌지 않는다) */
    buttons: {
      height: 88,
      /** [삭제] 54~182, [녹음] 202~428, [들어 보기] 440~666 */
      list: {
        remove: { x: 118, width: 128 },
        record: { x: 315, width: 226 },
        play: { x: 553, width: 226 },
        fontSize: 34,
      },
      /** 권한을 기다리는 동안 [취소] 262~458 */
      waiting: { cancel: { x: 360, width: 196 }, fontSize: 34 },
      /** [중지] 262~458, [취소] 470~666 */
      recording: { stop: { x: 360, width: 196 }, cancel: { x: 568, width: 196 }, fontSize: 34 },
      /** [미리 듣기] 45~195, [다시 녹음] 205~355, [저장] 365~515, [취소] 525~675 */
      take: {
        preview: { x: 120, width: 150 },
        again: { x: 280, width: 150 },
        save: { x: 440, width: 150 },
        cancel: { x: 600, width: 150 },
        fontSize: 28,
      },
    },
    /** 녹음 진행 막대 (위 줄 아래) */
    bar: { y: 70, height: 10, fill: 0xff6b9a, track: 0xeadff5 },
    activeStroke: 0xff6b9a,
  },
  removeAll: { gap: 56, width: 300, height: 88, fontSize: 34 },
  privacy: { gap: 22, fontSize: 24, wrap: 640, lineSpacing: 6 },
  /** 막는 버튼의 투명도 */
  disabledAlpha: 0.4,
  /** 진행 시간을 고치는 간격 (ms) */
  tickMs: 100,
  /** 단계·확인 창이 바뀌어 버튼을 새로 그린 뒤 이 시간(ms) 동안 시작한 누르기는 받지 않는다 (두 번 누르기 막기) */
  rearmMs: 500,
  confirm: {
    depth: 100,
    dim: { color: 0x3b2b3a, alpha: 0.55 },
    width: 600,
    pad: 40,
    fontSize: 34,
    wrap: 520,
    button: { width: 240, height: 92, fontSize: 36, gap: 30 },
  },
  text: {
    title: '나만의 목소리',
    back: '← 뒤로',
    toggleOn: '사용 켜짐',
    toggleOff: '사용 꺼짐',
    record: '녹음',
    play: '들어 보기',
    remove: '삭제',
    stop: '중지',
    cancel: '취소',
    preview: '미리 듣기',
    again: '다시 녹음',
    save: '저장',
    removeAll: '전체 삭제',
    retry: '다시 시도',
    waiting: '마이크를 켜고 있어요',
    processing: '다듬는 중',
    saving: '저장하는 중',
    busy: '바꾸는 중',
    storeLoading: '목소리를 불러오는 중이에요',
    storeFailed: '저장한 목소리를 읽지 못했어요',
    confirm: '저장한 목소리 네 개를 모두 지울까요? 되돌릴 수 없어요',
    confirmYes: '지우기',
    confirmNo: '그만두기',
    privacy:
      '녹음은 이 기기의 이 브라우저(앱)에만 저장돼요. 인터넷으로 보내지 않아요. 사이트 데이터를 지우거나 앱을 지우면 사라져요.',
    status: {
      default: '기본 음성',
      custom: '내 목소리',
      savedUnused: '저장됨 (지금은 기본 음성)',
      savedOff: '꺼짐 저장됨',
      broken: '읽을 수 없어요',
    },
    notice: {
      unsupported: '이 브라우저나 주소에서는 녹음할 수 없어요 (HTTPS 필요)',
      noAudio: '이 기기에서는 녹음과 미리 듣기를 할 수 없어요',
      denied: '마이크 권한이 꺼져 있어요. 설정에서 허용해 주세요',
      'no-device': '마이크를 찾지 못했어요',
      failed: '녹음하지 못했어요. 다시 해 주세요',
      silent: '소리가 들리지 않았어요. 조금 더 크게 말해 주세요',
      decodeFailed: '녹음을 읽지 못했어요. 다시 녹음해 주세요',
      saveFailed: '저장하지 못했어요. 먼저 저장한 목소리가 그대로 나와요',
      writeFailed: '바꾸지 못했어요. 다시 해 주세요',
    },
    menu: { usedSuffix: '개 사용 중', off: '꺼짐', none: '녹음 없음' },
  },
} as const;

/**
 * 배경 음악 (PLAN 6.7). 파일은 public/audio/music/<이름>.<형식> (SOUND.formats와 같은 대체), 출처는 public/audio/CREDITS.md.
 * volume 0~1, 시간 ms
 */
export const MUSIC = {
  tracks: [
    'menu',
    'story-storybook',
    'timeattack-storybook',
    'story-space',
    'timeattack-space',
    'story-ocean',
    'story-candy',
    'timeattack-candy',
    'timeattack-ocean',
  ],
  /** 게임 곡: 테마 × 모드 (PLAN 6.8). 곡이 빠진 칸은 기본 테마(storybook)의 같은 모드 곡을 쓴다 */
  gameTracks: {
    storybook: { story: 'story-storybook', timeattack: 'timeattack-storybook' },
    candy: { story: 'story-candy', timeattack: 'timeattack-candy' },
    space: { story: 'story-space', timeattack: 'timeattack-space' },
    ocean: { story: 'story-ocean', timeattack: 'timeattack-ocean' },
  } as Record<'storybook' | 'candy' | 'space' | 'ocean', { story?: string; timeattack?: string }>,
  volume: 0.35,
  /** 곡을 바꿀 때 페이드 (나가는 곡은 줄이며 끝내고 들어오는 곡은 0에서 올린다) */
  fadeMs: 600,
  /** 결과 화면에 들어갈 때 게임 곡을 줄여 끝내는 시간 */
  resultFadeMs: 900,
  /** 일시정지 중 볼륨 배율 */
  pauseDuck: 0.35,
  /** ♪ 버튼은 스피커 버튼 왼쪽에 이만큼 떨어져 놓인다 (원 중심 사이, px) */
  buttonGap: 92,
} as const;
