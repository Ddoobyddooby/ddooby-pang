// GameScene: 보드 표시 + 입력 + resolve + 애니메이션 재생 + 모드(타임어택 또는 스토리) + HUD.
// 시작 데이터: { mode: 'timeattack', run? } | { mode: 'story', stageId } (없으면 타임어택).
// 경쟁에 서버 run이 있으면 그 seed로 보드를 만들고 스왑을 기록해, 끝나면 점수를 제출한다 (PLAN2 6.4).
// 매 프레임 mode.tick, 스왑 전에 mode.canInput, 재생이 끝난 뒤 mode.isOver면 결과 화면('Result')으로 간다.
// 경쟁 모드는 그 전에 "타임 업!"과 남은 특수 블록 자동 발동(마지막 팡, PLAN 6.14)을 보여 준다.
// 화면 배치는 screenLayout(this.scale.height). 폭이 720보다 넓은 화면은 카메라로 가운데에 맞춘다.
//
// URL 옵션 (개발용)
//   ?seed=1234  같은 시작 보드 재현 (패널 구석에 seed가 표시된다). 랭킹 대상이 아니다
//   ?demo       힌트 수를 자동으로 둔다 (시간이 끝나면 마지막 팡 뒤 결과 화면으로)
//   ?time=15    (개발 모드) 제한 시간을 15초로 줄인다 (없으면 stages/timeattack.json의 timeLimit). 랭킹 대상이 아니다
//   ?specials   (개발 모드) 시작 보드에 특수 블록 5종을 하나씩 놓는다
//   ?specials=combo (개발 모드) 무지개 블록 옆에 줄·폭탄·슈퍼를 하나씩 놓는다 (조합 확인, PLAN 6.18)
//   ?obstacles  (개발 모드) 장애물 시험 스테이지 (PLAN2 5.4). 결과는 저장하지 않는다
//   ?attemptlog (개발 모드) 스토리 플레이 로그(stage_attempts)를 보낸다. 없으면 DEV에서는 안 보낸다 (PLAN2 6.7)

import Phaser from 'phaser';
import { FX, GAME, HINT, HUD, MAP, MISSION_CARD, TIMEATTACK, VIEW } from '../config';
import { createInitialState, resolveFinale, resolveSwap } from '../core/engine';
import { findHint } from '../core/moves';
import { boardObstacles, diffObstacles } from '../view/obstacleState';
import type { GameState, Pos, SpecialKind } from '../core/types';
import { BoardView, type BoardViewHooks } from '../view/BoardView';
import { Hud } from '../view/Hud';
import { gameTitle } from '../view/gameTitle';
import { MissionCard } from '../view/MissionCard';
import { Music } from '../view/Music';
import { Sfx, hasAnyCustomVoice, voiceFor } from '../view/Sfx';
import { StoryPanel } from '../view/StoryPanel';
import { TimePanel } from '../view/TimePanel';
import { FxDirector } from '../view/fx/FxDirector';
import type { RemovedCell } from '../view/fx/matchInfo';
import { HintTimer } from '../view/hintTimer';
import { BoardInput } from '../view/input';
import { createLayout, screenLayout, type Layout, type ScreenLayout } from '../view/layout';
import { missionCardLines } from '../view/missionCardLines';
import { addRoundButton, drawPauseIcon } from '../view/ui/RoundButton';
import { MoveLog } from '../view/moveLog';
import { applyModeResult } from '../storage/progress';
import { commitSave, getSave } from './saveRegistry';
import { shouldLogAttempt, stageAttemptOf } from './attemptLog';
import { syncStars } from './storyStarsSync';
import { logStageAttempt } from '../online';
import { musicFor } from './musicRules';
import { canPause } from './pauseRules';
import { CORE_VERSION } from '../replay/coreVersion';
import { getRunClient, type RunInfo } from './runClient';
import type { RankInfo } from './rankStatus';
import type { GameData, PauseData } from './sceneData';
import { hasRankBlockingOption } from './timeAttackStart';
import { getDevStage, getStages } from './stageRegistry';
import type { StageDef } from '../data/stageSchema';
import type { GameMode, ModeResult } from '../modes/GameMode';
import { StoryMode } from '../modes/StoryMode';
import { TimeAttackMode } from '../modes/TimeAttackMode';
import { addSceneBackground } from '../view/theme/sceneBackground';
import { drawBoardFrame } from '../view/theme/BoardFrame';
import { getActiveThemeId } from '../view/theme/themes';

/** 개발 모드 키 → 발동 연출 미리보기 */
const SPECIAL_PREVIEW_KEYS: Record<string, SpecialKind> = {
  q: 'lineH',
  w: 'lineV',
  e: 'bomb',
  r: 'super',
  t: 'color',
};

/** ?specials: 특수 블록을 놓을 칸 */
const SPECIAL_SAMPLES: [Pos, SpecialKind][] = [
  [{ r: 1, c: 1 }, 'lineH'],
  [{ r: 1, c: 6 }, 'lineV'],
  [{ r: 6, c: 1 }, 'bomb'],
  [{ r: 6, c: 6 }, 'super'],
  [{ r: 3, c: 3 }, 'color'],
];

/** ?specials=combo: 무지개 블록과 그 오른쪽 특수 블록 세 쌍 (PLAN 6.18) */
const COMBO_SAMPLES: [Pos, SpecialKind][] = [
  [{ r: 1, c: 1 }, 'color'],
  [{ r: 1, c: 2 }, 'lineH'],
  [{ r: 4, c: 4 }, 'color'],
  [{ r: 4, c: 5 }, 'bomb'],
  [{ r: 6, c: 1 }, 'color'],
  [{ r: 6, c: 2 }, 'super'],
];

export class GameScene extends Phaser.Scene {
  private startData: GameData = { mode: 'timeattack' };
  private state!: GameState;
  private view!: BoardView;
  private fx!: FxDirector;
  private sfx!: Sfx;
  private boardInput!: BoardInput;
  private hud!: Hud;
  private mode!: GameMode;
  /** 모드별 패널과 모드 객체 (둘 중 하나만 있다) */
  private timePanel?: TimePanel;
  private storyPanel?: StoryPanel;
  private storyMode?: StoryMode;
  private busy = false;
  private moves = 0;
  private seed = 0;
  private timeLimitMs = 0;
  /** 결과 화면으로 넘어갔는지 (한 번만) */
  private finished = false;
  /** 경쟁 모드 마지막 팡(PLAN 6.14)을 재생하는 중. 끝나면 finish */
  private finale = false;
  /** 무입력 힌트: 타이머(순수)와 지금 깜빡이는 중인지 */
  private hintTimer!: HintTimer;
  private hinting = false;
  private demo = false;
  /** 스토리 시작 미션 카드 (떠 있는 동안만) */
  private missionCard?: MissionCard;
  /** DEV ?obstacles 시험 스테이지: 결과를 저장하지 않는다 */
  private devStage = false;
  /** 랭킹에 올릴 서버 run (없으면 로컬 판) */
  private run: RunInfo | null = null;
  /** 이 판에서 처리한 스왑 기록 (run이 있을 때 제출) */
  private moveLog = new MoveLog();

  constructor() {
    super('Game');
  }

  init(data?: GameData): void {
    this.startData =
      data?.mode === 'story' || data?.mode === 'timeattack' ? data : { mode: 'timeattack' };
  }

  create(): void {
    const params = new URLSearchParams(window.location.search);
    const stages = getStages(this.registry);
    const devStage = this.startData.mode === 'story' ? getDevStage(this.registry) : undefined;
    this.devStage = devStage !== undefined;
    const stage = devStage
      ? devStage
      : this.startData.mode === 'story'
        ? stages.story[this.startData.stageId - 1]
        : undefined;
    if (this.startData.mode === 'story' && !stage) {
      throw new Error(`스테이지 ${this.startData.stageId}가 없다`);
    }
    // 보드 모양과 seed는 스테이지(스토리) 또는 timeattack.json(타임어택)에서 온다
    const setting = stage ?? stages.timeattack;
    // 경쟁의 서버 run: 보드·시간을 바꾸는 옵션(?seed·DEV ?time·?specials)이 있으면 랭킹 대상이 아니다
    this.run =
      !stage &&
      this.startData.mode === 'timeattack' &&
      !hasRankBlockingOption(window.location.search, import.meta.env.DEV)
        ? (this.startData.run ?? null)
        : null;
    this.moveLog = new MoveLog();
    this.seed =
      this.run?.seed ?? (Number(params.get('seed')) || setting.seed || Date.now() % 1_000_000);
    this.storyMode = undefined;
    this.timePanel = undefined;
    this.storyPanel = undefined;
    this.moves = 0;
    this.busy = false;
    this.finished = false;
    this.finale = false;
    this.missionCard = undefined; // 카드 중에 [다시하기]로 끝났으면 남아 있다
    if (stage) {
      this.storyMode = new StoryMode(stage); // 스토리는 시간 제한이 없다
      this.mode = this.storyMode;
    } else {
      const time = Number(params.get('time'));
      // DEV의 ?time=N(초)이 JSON 값보다 먼저다
      this.timeLimitMs =
        import.meta.env.DEV && time > 0 ? time * 1000 : stages.timeattack.timeLimit * 1000;
      this.mode = new TimeAttackMode({
        bestScore: getSave(this.registry).timeattack.bestScore,
        timeLimitMs: this.timeLimitMs,
      });
    }

    this.state = createInitialState({
      rows: setting.rows,
      cols: setting.cols,
      colors: setting.colors,
      seed: this.seed,
      layers: stage?.layers,
    });
    if (import.meta.env.DEV && params.has('specials')) {
      this.placeSpecialSamples(
        params.get('specials') === 'combo' ? COMBO_SAMPLES : SPECIAL_SAMPLES,
      );
    }
    const { width, height } = this.scale;
    this.cameras.main.setScroll(-(width - GAME.width) / 2, 0); // 넓은 화면에서 가운데 맞춤
    const screen = screenLayout(height);
    const layout = createLayout(setting.rows, setting.cols, screen.board);
    addSceneBackground(this, width, height, { storybookArt: true, hills: true });
    drawBoardFrame(this, layout);
    const hooks: BoardViewHooks = {}; // FxDirector가 BoardView를 필요로 해서 알림 연결은 나중에 채운다
    this.view = new BoardView(this, this.state.board, layout, hooks);
    const fx = new FxDirector(this, layout, this.view);
    this.fx = fx;
    // 소리는 여기서 함께 부른다: FxDirector는 그림만, 어디서 무슨 소리가 나는지는 이 씬에서 한눈에
    this.sfx = new Sfx(this);
    hooks.onMatch = (level, removed) => this.playChain(level, removed);
    hooks.onActivate = (special, at, cleared) => {
      fx.playActivate(special, at, cleared);
      this.sfx.play('special');
    };
    // 같은 색 블록이 특수 블록으로 바뀔 때 반짝 소리 한 번 (PLAN 6.18)
    hooks.onTransform = () => this.sfx.play('star');
    hooks.onScore = (delta, level, at) => fx.playScore(delta, level, at);

    this.hud = new Hud(this, gameTitle(this.startData), screen);
    if (import.meta.env.DEV) this.hud.setSeed(this.seed);
    if (stage && this.storyMode) {
      this.storyPanel = new StoryPanel(this, screen, this.storyMode.goalProgress());
    } else {
      this.timePanel = new TimePanel(this, screen);
    }
    this.updateHud();

    this.boardInput = new BoardInput(
      this,
      layout,
      (a, b) => void this.trySwap(a, b),
      (pos) => {
        this.clearHint();
        this.view.setSelected(pos);
      },
    );

    // DEV ?hint=N(ms): 힌트 대기 시간을 바꾼다 (확인용)
    const hintMs = Number(params.get('hint'));
    this.hinting = false;
    this.hintTimer = new HintTimer(import.meta.env.DEV && hintMs > 0 ? hintMs : HINT.idleMs);
    // 터치·드래그 시작만으로도 힌트를 끄고 다시 잰다 (보드 밖 터치 포함)
    this.input.on('pointerdown', () => this.clearHint());
    // 스토리는 미션 카드부터 (PLAN 6.10). 카드가 사라진 뒤에 보드 입력과 힌트 대기가 시작된다
    if (stage) this.showMissionCard(stage, layout, screen);

    // 오른쪽 위 ❚❚ (메뉴·지도의 스피커 버튼과 같은 모양·자리, 높이는 타이틀 줄)
    addRoundButton(this, GAME.width - MAP.back.x, VIEW.screen.titleY, drawPauseIcon, () => {
      this.sfx.play('button');
      this.requestPause();
    });
    // 모드 곡. [다시하기]로 같은 모드를 다시 시작하면 곡은 이어진다. 아직 안 읽혔으면 다 읽힌 순간부터
    const music = Music.of(this.game);
    const track = musicFor('Game', this.startData, getActiveThemeId());
    music.play(track);
    if (track) music.load(this, [track]);
    // 일시정지에서 돌아오면 힌트를 처음부터 재고, 멈추기 전 누르고 있던 상태를 버린다. 음악은 원래 볼륨으로
    const onResume = () => {
      this.clearHint();
      this.boardInput.cancelPress();
      music.duck(false);
    };
    // 화면이 가려지면(다른 탭, 앱 백그라운드) 게임 중일 때 일시정지 창을 띄운다
    const onVisibility = () => {
      if (document.hidden) this.requestPause();
    };
    this.events.on('resume', onResume);
    document.addEventListener('visibilitychange', onVisibility);
    // scene.events와 document 리스너는 씬이 끝나도 남으므로 직접 뗀다 (다시하기·나가기 반복 시 중복 방지)
    this.events.once('shutdown', () => {
      this.events.off('resume', onResume);
      document.removeEventListener('visibilitychange', onVisibility);
    });

    this.demo = params.has('demo');
    if (this.demo) this.time.delayedCall(800, () => void this.demoLoop());
    if (import.meta.env.DEV) {
      this.exposeDebug();
      // 키 1~6: 그 연쇄 단계의 소리·연출 미리보기, Q W E R T: 특수 블록 발동 연출 미리보기
      this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
        const n = Number(e.key);
        if (n >= 1 && n <= 6) fx.preview(n, { customVoice: this.playChainSound(n) });
        const special = SPECIAL_PREVIEW_KEYS[e.key.toLowerCase()];
        if (special) fx.previewSpecial(special);
      });
    }
  }

  /** 연쇄 한 단계의 소리와 연출. match 이벤트는 단계마다 하나라서 그룹이 여럿이어도 목소리는 한 번 */
  private playChain(level: number, removed: readonly RemovedCell[]): void {
    this.fx.playMatch(level, removed, { customVoice: this.playChainSound(level) });
  }

  /**
   * match 소리와 칭찬 목소리를 내고, 문구를 "N-Combo!"로 할지 돌려준다 (V3-A7).
   * 녹음 재생이 실패하면 기본 음성·기존 문구가 되므로 소리를 먼저 낸다
   */
  private playChainSound(level: number): boolean {
    this.sfx.play('match', { level });
    const anyCustom = hasAnyCustomVoice(this.cache.audio);
    const voice = voiceFor(level, { anyCustom });
    const customVoice = voice !== null && this.sfx.playVoice(voice);
    return level > FX.maxLevel ? anyCustom : customVoice;
  }

  /** 카드가 떠 있는 동안 보드를 막는다. 아무 데나 누르면 머묾을 건너뛰고, 그 터치는 블록 입력으로 쓰지 않는다
   * (막힌 채로 눌렸으니 BoardInput이 시작점을 잡지 않는다). ❚❚ 같은 버튼 위를 누르면 건너뛰지 않는다 */
  private showMissionCard(stage: StageDef, layout: Layout, screen: ScreenLayout): void {
    this.setBusy(true);
    const { panel } = screen;
    const onDown = (_pointer: Phaser.Input.Pointer, over: readonly unknown[]) => {
      if (over.length === 0) this.missionCard?.skip();
    };
    this.missionCard = new MissionCard(
      this,
      missionCardLines(stage, HUD.story.maxGoalLines),
      { x: layout.x + layout.width / 2, y: layout.y + layout.height / 2 },
      { x: panel.x + panel.w / 2, y: panel.y + panel.h / 2 },
      () => {
        this.missionCard = undefined;
        this.input.off('pointerdown', onDown);
        this.setBusy(false);
        this.clearHint();
      },
    );
    this.input.on('pointerdown', onDown);
    this.sfx.play(MISSION_CARD.sound);
  }

  /**
   * 개발용: 시작 보드의 몇 칸을 같은 색의 특수 블록으로 바꾼다 (무지개는 색 없음).
   * 색이 같거나 없어지기만 하므로 시작 매치 0은 유지되고, 무지개 블록이 있어 가능한 수도 있다
   */
  private placeSpecialSamples(samples: readonly [Pos, SpecialKind][]): void {
    const { board } = this.state;
    const cells = board.cells.slice();
    for (const [{ r, c }, special] of samples) {
      const i = r * board.cols + c;
      const block = cells[i]!;
      cells[i] = { id: block.id, color: special === 'color' ? null : block.color, special };
    }
    this.state = { ...this.state, board: { ...board, cells } };
  }

  override update(_time: number, delta: number): void {
    if (this.finished) return;
    this.mode.tick(delta);
    this.updateHud();
    // 시간이 0이 되면 입력을 막는다 (재생 중이면 setBusy가 이미 막고 있고, 끝난 뒤 trySwap이 결과로 보낸다)
    if (!this.mode.canInput()) this.boardInput.enabled = false;
    this.updateHint(delta);
    if (this.mode.isOver() && !this.busy) this.end();
  }

  /** 입력할 수 있는 상태로 idleMs가 지나면 가능한 수를 깜빡인다. 그렇지 않게 되면 끈다 */
  private updateHint(delta: number): void {
    const ready = !this.busy && !this.finished && !this.demo && this.mode.canInput();
    const show = this.hintTimer.tick(delta, ready);
    if (show && !this.hinting) {
      this.hinting = true; // 수가 없어도 다시 찾지 않는다 (셔플은 재생 중에 일어나 타이머가 처음부터)
      const hint = findHint(this.state.board);
      if (hint) this.view.showHint(hint.a, hint.b);
    } else if (!show && this.hinting) {
      this.clearHint();
    }
  }

  /** Pause 씬을 위에 띄우고 이 씬(트윈·타이머·update)을 멈춘다. 연쇄 재생 중에도 그 자리에서 멈춘다.
   * ❚❚ 버튼, 화면 가림, Android 뒤로 가기(backButton.ts)가 부른다. 게임이 끝났으면 무시 */
  requestPause(): void {
    if (!canPause({ finished: this.finished, paused: this.scene.isPaused() })) return;
    this.clearHint();
    Music.of(this.game).duck(true);
    this.scene.launch('Pause', { from: this.startData } satisfies PauseData);
    this.scene.pause();
  }

  /** 힌트를 끄고 타이머를 처음부터 */
  private clearHint(): void {
    this.hintTimer.reset();
    if (!this.hinting) return;
    this.hinting = false;
    this.view.hideHint();
  }

  /** 재생이 끝난 상태에서 끝났으면(시간·이동·미션) 결과를 저장하고 결과 화면으로 */
  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const result = this.mode.result();
    const rank = this.submitRun(result.score);
    // 결과 화면이 열린 스테이지를 보고 버튼을 정하므로 registry 갱신(commitSave)이 Result 시작보다 먼저다
    const stageCount = getStages(this.registry).story.length;
    if (!this.devStage) {
      const save = applyModeResult(getSave(this.registry), result, stageCount);
      commitSave(this.registry, save);
      if (result.kind === 'story' && this.storyMode) {
        this.logAttempt(
          result,
          this.storyMode.movesLeft(),
          save.story.attempts[result.stageId] ?? 1,
        );
        // 클리어로 별이 늘 수 있다: 저장한 직후 최고 별 전체를 올린다 (기다리지 않고, 실패는 다음 기회에)
        if (result.cleared) {
          void syncStars(save.story.bestStars, {
            devStage: this.devStage,
            demo: this.demo,
            dev: import.meta.env.DEV,
            search: window.location.search,
          });
        }
      }
    }
    this.scene.start('Result', { result, rank });
  }

  /** 스토리 한 판 기록을 보낸다 (stage_attempts, PLAN2 6.7). 기다리지 않고, 실패는 버린다 */
  private logAttempt(
    result: Extract<ModeResult, { kind: 'story' }>,
    movesLeft: number,
    attemptNo: number,
  ): void {
    const send = shouldLogAttempt({
      devStage: this.devStage,
      demo: this.demo,
      dev: import.meta.env.DEV,
      search: window.location.search,
    });
    if (!send) return;
    const attempt = stageAttemptOf(result, movesLeft, attemptNo);
    void Promise.resolve()
      .then(() => logStageAttempt(attempt))
      .catch(() => undefined);
  }

  /** 서버 run이 있으면 점수 제출을 시작한다 (기다리지 않고 Promise를 결과 화면에 넘긴다) */
  private submitRun(score: number): RankInfo {
    if (this.run) {
      const { runId } = this.run;
      const payload = {
        moves: this.moveLog.entries(),
        clientScore: score,
        version: CORE_VERSION,
      };
      const outcome = Promise.resolve()
        .then(() => getRunClient().submitScore(runId, payload))
        .catch(() => ({ kind: 'failed' as const }));
      return { kind: 'submitting', outcome };
    }
    return this.startData.mode === 'timeattack' && this.startData.unranked
      ? { kind: 'unranked' }
      : { kind: 'none' };
  }

  private async trySwap(a: Pos, b: Pos): Promise<void> {
    if (this.busy || this.finished || !this.mode.canInput()) return;
    this.clearHint(); // 재생 전에 원래 크기로 (트윈 대상이 사라질 수 있다)
    this.setBusy(true);
    // 처리하는 스왑은 유효·무효 모두 기록한다. t는 스왑 시작 때의 게임 시간
    if (this.mode instanceof TimeAttackMode) {
      this.moveLog.record(a, b, this.timeLimitMs, this.mode.timeLeftMs());
    }

    const result = resolveSwap(this.state, a, b);
    this.sfx.play(result.valid ? 'swap' : 'bad');
    if (!result.valid) {
      for (const pos of [a, b]) if (this.view.isLocked(pos)) this.view.shakeLocked(pos);
    }
    await this.view.play(result.steps);
    this.state = result.state;
    if (result.valid) {
      this.moves++;
      this.mode.onResolve(result);
      this.updateHud();
    }
    if (import.meta.env.DEV) this.checkViewMatchesBoard();

    this.setBusy(false);
    if (this.mode.isOver()) this.end();
  }

  /** 끝났을 때: 경쟁은 마지막 팡을 보여 준 뒤, 스토리는 바로 결과로 */
  private end(): void {
    if (this.finished || this.finale) return;
    if (this.mode instanceof TimeAttackMode) void this.playFinale();
    else this.finish();
  }

  /**
   * 경쟁 모드 마지막 팡 (SPEC 3.3, PLAN 6.14): "타임 업!" → 남은 특수 블록을 하나씩 자동 발동 → 점수 반영
   * → endHoldMs 쉼 (PLAN 6.15) → 결과.
   * 그동안 입력은 막히고 일시정지는 된다 (기다림은 씬 시계라 같이 멈춘다)
   */
  private async playFinale(): Promise<void> {
    this.finale = true;
    this.clearHint();
    this.setBusy(true);
    const { bannerMs, text, endHoldMs } = TIMEATTACK.finale;
    const wait = (ms: number) => new Promise<void>((resolve) => this.time.delayedCall(ms, resolve));
    this.fx.showBanner(text, bannerMs);
    await wait(bannerMs);
    const result = resolveFinale(this.state);
    if (result.valid) {
      await this.view.play(result.steps);
      this.state = result.state;
      this.mode.onResolve(result);
      this.updateHud();
      if (import.meta.env.DEV) this.checkViewMatchesBoard();
    }
    await wait(endHoldMs);
    this.finish();
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.boardInput.enabled = !busy && this.mode.canInput(); // 애니메이션 중·시간 종료 후 입력 차단
  }

  private updateHud(): void {
    if (this.storyMode && this.storyPanel) {
      this.storyPanel.setProgress(this.storyMode.goalProgress(), this.storyMode.score());
      this.storyPanel.setMoves(this.storyMode.movesLeft());
    } else if (this.mode instanceof TimeAttackMode && this.timePanel) {
      this.timePanel.setScore(this.mode.score());
      this.timePanel.setTime(this.mode.timeLeftMs(), this.timeLimitMs);
    }
  }

  private async demoLoop(): Promise<void> {
    if (!this.scene.isActive()) return;
    const hint = findHint(this.state.board);
    if (hint) await this.trySwap(hint.a, hint.b);
    this.time.delayedCall(600, () => void this.demoLoop());
  }

  /** 개발 모드: 스프라이트의 실제 위치가 core 보드와 같은지 매 턴 확인 (PLAN 10절). 얼음벽 칸은 블록 없음 */
  private checkViewMatchesBoard(): void {
    const actual = this.view.spriteCells();
    const { board } = this.state;
    const blockCount = board.cells.filter((block) => block !== null).length;
    const wrong: string[] = [];
    board.cells.forEach((block, i) => {
      const key = `${Math.floor(i / board.cols)},${i % board.cols}`;
      if (actual.get(key) !== block?.id)
        wrong.push(`${key}: view=${actual.get(key)} board=${block?.id}`);
    });
    wrong.push(...diffObstacles(this.view.obstacleCells(), boardObstacles(board)));
    if (wrong.length > 0 || actual.size !== blockCount) {
      console.error('[game] view ≠ board', {
        seed: this.seed,
        moves: this.moves,
        wrong,
        sprites: actual.size,
      });
    }
  }

  private exposeDebug(): void {
    (window as unknown as { __ddooby?: unknown }).__ddooby = {
      state: () => this.state,
      busy: () => this.busy,
      moves: () => this.moves,
      score: () => this.mode.score(),
      paused: () => this.scene.isPaused(),
      timeLeft: () => (this.mode instanceof TimeAttackMode ? this.mode.timeLeftMs() : null),
      /** 지금 깜빡이는 힌트 두 칸 (없으면 null) */
      hint: () => (this.hinting ? findHint(this.state.board) : null),
      seed: this.seed,
      /** 미션 카드 단계 (없으면 null) */
      missionCard: () => this.missionCard?.state ?? null,
    };
  }
}
