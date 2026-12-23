// 나만의 목소리 화면 (V3-05, SPEC v0.3 V3-A1~A7): 2~5연쇄 목소리를 녹음 → 미리 듣기 → 저장, 단계별 삭제·전체 삭제·끄기.
// 흐름은 voiceEditor.ts(Phaser 없음)가 맡고, 여기서는 받은 EditorView를 그리고 버튼을 잇기만 한다.
// 녹음은 [녹음]을 누를 때만 권한을 요청한다. 녹음 데이터는 이 기기 밖으로 보내지 않는다.

import Phaser from 'phaser';
import { DECOR, GAME, SOUND, THEME, VOICE, VOICE_SCREEN } from '../config';
import { VOICE_SLOTS } from '../storage/voiceStore';
import { Music } from '../view/Music';
import { hasCustomVoice } from '../view/Sfx';
import { addButton, type PressLock } from '../view/ui/Button';
import { drawCreamPanel } from '../view/ui/Panel';
import { addSceneBackground } from '../view/theme/sceneBackground';
import { toAudioBuffer, type VoiceClip, type VoiceSlot } from '../voice/clip';
import { decodeVoice } from '../voice/recorder';
import { getCustomVoices } from './customVoices';
import { musicFor } from './musicRules';
import { VoiceEditor, type EditorView, type VoiceEditorDeps } from './voiceEditor';
import { noticeText, progressText, slotPhrase, slotStatusText, slotTitle } from './voiceText';

const S = VOICE_SCREEN;
const T = S.text;

/** Web Audio로 한 소리씩 낸다. 효과음 끄기와 상관없이 난다 (직접 누른 미리 듣기, 결정 3) */
function webAudioPlayer(context: AudioContext): NonNullable<VoiceEditorDeps['player']> {
  let current: { source: AudioBufferSourceNode; done: () => void } | null = null;
  const stop = (): void => {
    const playing = current;
    current = null;
    if (!playing) return;
    playing.source.onended = null;
    try {
      playing.source.stop();
    } catch {
      // 이미 끝났다
    }
    playing.done();
  };
  return {
    play(clip: VoiceClip): Promise<void> {
      stop();
      return new Promise<void>((resolve) => {
        try {
          void context.resume().catch(() => undefined); // 화면에 들어온 뒤 첫 소리일 수 있다
          const source = context.createBufferSource();
          source.buffer = toAudioBuffer(context, clip);
          const gain = context.createGain();
          gain.gain.value = SOUND.effects.voice1.volume; // 게임과 같은 크기 (voice1~4는 같은 값)
          source.connect(gain).connect(context.destination);
          const entry = { source, done: resolve };
          source.onended = () => {
            if (current === entry) current = null;
            resolve();
          };
          current = entry;
          source.start();
        } catch {
          current = null;
          resolve();
        }
      });
    },
    stop,
  };
}

export class VoiceScene extends Phaser.Scene {
  private editor: VoiceEditor | null = null;
  /** 바뀔 때마다 지우고 다시 그리는 부분 */
  private body!: Phaser.GameObjects.Container;
  private progress: { text: Phaser.GameObjects.Text; bar: Phaser.GameObjects.Rectangle } | null =
    null;
  private ticker: Phaser.Time.TimerEvent | null = null;
  private leaving: PressLock = { pressed: false };

  constructor() {
    super('Voice');
  }

  /** Android 뒤로 가기: 확인 창이 떠 있으면 창만 닫는다 (backAction.ts) */
  get confirming(): boolean {
    return this.editor?.view.confirming ?? false;
  }

  closeConfirm(): void {
    this.editor?.dismissConfirm();
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setScroll(-(width - GAME.width) / 2, 0); // 넓은 화면에서 가운데 맞춤
    this.leaving = { pressed: false };
    this.progress = null;
    addSceneBackground(this, width, height, { storybookArt: false, hills: false });
    this.add
      .text(GAME.width / 2, S.title.y, T.title, {
        fontFamily: THEME.font,
        fontSize: `${S.title.fontSize}px`,
        color: THEME.title.fill,
        stroke: THEME.title.stroke,
        strokeThickness: S.title.strokeThickness,
      })
      .setOrigin(0.5);
    addButton(
      this,
      S.top.back.x,
      S.top.y,
      { label: T.back, width: S.top.back.width, height: S.top.height, fontSize: S.top.fontSize },
      () => this.scene.start('Menu'),
      this.leaving,
    );
    this.body = this.add.container(0, 0);

    const voices = getCustomVoices(this.registry);
    if (!voices) {
      this.scene.start('Menu');
      return;
    }
    const { game } = this;
    const sound = game.sound as Partial<Phaser.Sound.WebAudioSoundManager>;
    const context = sound.context; // Web Audio가 아니면(HTML5 Audio·소리 없음) 없다
    const music = Music.of(game);
    this.editor = new VoiceEditor(
      {
        voices,
        recorder: {
          mediaDevices: navigator.mediaDevices,
          Recorder: window.MediaRecorder,
          page: document,
        },
        decode: async (blob) => {
          const decoded = context ? await decodeVoice(context, blob) : null;
          if (!decoded) return null;
          const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) =>
            decoded.getChannelData(i),
          );
          return { channels, sampleRate: decoded.sampleRate };
        },
        isApplied: (slot) => hasCustomVoice(game.cache.audio, slot),
        player: context ? webAudioPlayer(context) : null,
        music: {
          quiet: () => music.play(null, 0), // 녹음에 배경 음악이 섞이지 않게
          restore: () => music.play(musicFor('Menu')),
        },
        now: () => performance.now(),
      },
      (view) => this.render(view),
    );
    this.render(this.editor.view);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.editor?.dispose(); // 녹음 취소·마이크 해제, 미리 듣기 멈춤, 음악 복귀
      this.editor = null;
      this.ticker?.remove();
      this.ticker = null;
    });
    if (import.meta.env.DEV) {
      // 브라우저 확인용: 화면 상태만 본다 (소리 값은 담지 않는다)
      (window as unknown as { __voiceScreen?: unknown }).__voiceScreen = {
        view: () => {
          const view = this.editor?.view;
          return view && { ...view, phase: { kind: view.phase.kind, slot: slotOf(view) } };
        },
      };
    }
  }

  private render(view: EditorView): void {
    // 이 장면이 살아 있는 동안만 (생성 중 첫 알림도 여기로 온다)
    if (!this.body?.active) return;
    this.body.removeAll(true);
    this.progress = null;
    this.ticker?.remove();
    this.ticker = null;
    // 버튼을 누를 때마다 그리기 전에 다시 눌리지 않게, 그린 뒤에는 새 잠금
    const lock: PressLock = { pressed: false };
    const press =
      (run: () => void): (() => void) =>
      () => {
        lock.pressed = false; // 반복해서 누를 수 있는 버튼 (같은 동작을 거르는 것은 VoiceEditor가 한다)
        run();
      };
    const editor = this.editor;
    if (!editor) return;
    const idle = view.phase.kind === 'list' && !view.busy && view.store === 'ready';

    if (view.store === 'ready') {
      this.button(
        S.top.toggle.x,
        S.top.y,
        { label: view.enabled ? T.toggleOn : T.toggleOff, width: S.top.toggle.width },
        idle,
        press(() => void editor.setEnabled(!view.enabled)),
        lock,
      );
    }
    this.renderNotice(
      view,
      press(() => void editor.retryLoad()),
      lock,
    );

    VOICE_SLOTS.forEach((slot, i) => this.renderCard(view, slot, i, idle, press, lock));

    const c = S.card;
    const cardsBottom = c.top + VOICE_SLOTS.length * c.height + (VOICE_SLOTS.length - 1) * c.gap;
    const hasAny = Object.values(view.slots).some((s) => s !== 'default');
    const removeY = cardsBottom + S.removeAll.gap;
    this.button(
      GAME.width / 2,
      removeY,
      { label: T.removeAll, width: S.removeAll.width, height: S.removeAll.height },
      idle && hasAny,
      press(() => editor.askRemoveAll()),
      lock,
    );
    this.body.add(
      this.add
        .text(GAME.width / 2, removeY + S.removeAll.height / 2 + S.privacy.gap, T.privacy, {
          fontFamily: THEME.font,
          fontSize: `${S.privacy.fontSize}px`,
          color: THEME.info.text,
          align: 'center',
          lineSpacing: S.privacy.lineSpacing,
          wordWrap: { width: S.privacy.wrap, useAdvancedWrap: true },
        })
        .setOrigin(0.5, 0),
    );

    if (view.confirming) this.renderConfirm(editor, press, lock);
  }

  private renderNotice(view: EditorView, retry: () => void, lock: PressLock): void {
    const n = S.notice;
    const failed = view.store === 'failed';
    const text =
      view.store === 'loading'
        ? T.storeLoading
        : failed
          ? T.storeFailed
          : view.notice
            ? noticeText(view.notice)
            : view.busy
              ? T.busy
              : '';
    const warn = failed || (view.store === 'ready' && view.notice !== null);
    // 못 읽었으면 오른쪽에 [다시 시도], 글자는 그 왼쪽 칸 가운데
    const textRight = failed ? n.retry.x - n.retry.width / 2 - n.retry.gap : GAME.width - n.side;
    this.body.add(
      this.add
        .text((n.side + textRight) / 2, n.y, text, {
          fontFamily: THEME.font,
          fontSize: `${n.fontSize}px`,
          color: warn ? n.color : n.info,
          align: 'center',
          wordWrap: { width: textRight - n.side, useAdvancedWrap: true },
        })
        .setOrigin(0.5),
    );
    if (failed) {
      this.button(
        n.retry.x,
        n.y,
        {
          label: T.retry,
          width: n.retry.width,
          height: n.retry.height,
          fontSize: n.retry.fontSize,
        },
        true,
        retry,
        lock,
      );
    }
  }

  private renderCard(
    view: EditorView,
    slot: VoiceSlot,
    index: number,
    idle: boolean,
    press: (run: () => void) => () => void,
    lock: PressLock,
  ): void {
    const editor = this.editor!;
    const c = S.card;
    const top = c.top + index * (c.height + c.gap);
    const left = GAME.width / 2 - c.width / 2;
    const phase = view.phase;
    const active = phase.kind !== 'list' && phase.slot === slot;
    const panel = drawCreamPanel(this, GAME.width / 2, top, top + c.height, {
      width: c.width,
      alpha: c.alpha,
    });
    if (active)
      panel
        .lineStyle(DECOR.frame.border, c.activeStroke, 1)
        .strokeRoundedRect(left, top, c.width, c.height, DECOR.frame.radius);
    this.body.add(panel);
    const rowY = top + c.rowY;
    this.body.add(
      this.add
        .text(left + c.pad, rowY, `${slotTitle(slot)}  ${slotPhrase(slot)}`, {
          fontFamily: THEME.font,
          fontSize: `${c.titleFontSize}px`,
          color: THEME.title.fill,
        })
        .setOrigin(0, 0.5),
    );
    const status = view.slots[slot];
    const statusText = active
      ? phase.kind === 'waiting'
        ? T.waiting
        : phase.kind === 'recording'
          ? progressText(performance.now() - phase.startedAt, VOICE.maxMs)
          : phase.kind === 'processing'
            ? T.processing
            : phase.kind === 'saving'
              ? T.saving
              : ''
      : view.store === 'ready'
        ? slotStatusText(status, view.enabled)
        : '';
    const statusLabel = this.add
      .text(left + c.width - c.pad, rowY, statusText, {
        fontFamily: THEME.font,
        fontSize: `${c.statusFontSize}px`,
        color: active ? c.statusColor.custom : c.statusColor[status],
      })
      .setOrigin(1, 0.5);
    this.body.add(statusLabel);

    const buttonY = top + c.buttonY;
    if (active && phase.kind === 'recording') {
      const barWidth = c.width - c.pad * 2;
      this.body.add(
        this.add
          .rectangle(left + c.pad, top + c.bar.y, barWidth, c.bar.height, c.bar.track)
          .setOrigin(0, 0.5),
      );
      const bar = this.add
        .rectangle(left + c.pad, top + c.bar.y, 0, c.bar.height, c.bar.fill)
        .setOrigin(0, 0.5);
      this.body.add(bar);
      this.progress = { text: statusLabel, bar };
      const startedAt = phase.startedAt;
      const tick = (): void => {
        if (!this.progress) return;
        const elapsed = performance.now() - startedAt;
        this.progress.text.setText(progressText(elapsed, VOICE.maxMs));
        this.progress.bar.width = barWidth * Math.min(1, elapsed / VOICE.maxMs);
      };
      tick();
      this.ticker = this.time.addEvent({ delay: S.tickMs, loop: true, callback: tick });
    }

    const row = (
      buttons: { label: string; enabled: boolean; run: () => void }[],
      spec: { width: number; gap: number; fontSize: number },
    ): void => {
      const total = buttons.length * spec.width + (buttons.length - 1) * spec.gap;
      buttons.forEach((b, i) => {
        const x = GAME.width / 2 - total / 2 + spec.width / 2 + i * (spec.width + spec.gap);
        this.button(
          x,
          buttonY,
          { label: b.label, width: spec.width, height: c.buttons.height, fontSize: spec.fontSize },
          b.enabled,
          press(b.run),
          lock,
        );
      });
    };

    if (!active) {
      const saved = status !== 'default';
      row(
        [
          {
            label: T.record,
            enabled: idle && view.canRecord,
            run: () => editor.record(slot),
          },
          {
            label: T.play,
            enabled: view.phase.kind === 'list' && view.canPlay && saved && status !== 'broken',
            run: () => editor.playSaved(slot),
          },
          { label: T.remove, enabled: idle && saved, run: () => void editor.remove(slot) },
        ],
        c.buttons.three,
      );
      return;
    }
    if (phase.kind === 'waiting') {
      row([{ label: T.cancel, enabled: true, run: () => editor.cancel() }], c.buttons.three);
    } else if (phase.kind === 'recording') {
      row(
        [
          { label: T.stop, enabled: true, run: () => editor.stop() },
          { label: T.cancel, enabled: true, run: () => editor.cancel() },
        ],
        c.buttons.three,
      );
    } else if (phase.kind === 'take' || phase.kind === 'saving') {
      const ready = phase.kind === 'take';
      row(
        [
          { label: T.preview, enabled: ready && view.canPlay, run: () => editor.preview() },
          { label: T.again, enabled: ready, run: () => editor.record(slot) },
          { label: T.save, enabled: ready, run: () => void editor.save() },
          { label: T.cancel, enabled: ready, run: () => editor.cancel() },
        ],
        c.buttons.four,
      );
    }
  }

  private renderConfirm(
    editor: VoiceEditor,
    press: (run: () => void) => () => void,
    lock: PressLock,
  ): void {
    const f = S.confirm;
    const { width, height } = this.scale;
    const cx = GAME.width / 2;
    const cy = height / 2;
    const root = this.add.container(0, 0).setDepth(f.depth);
    this.body.add(root);
    // 막: 화면 전체를 덮어 아래 버튼이 눌리지 않게. 누르면 창만 닫힌다
    const dim = this.add
      .rectangle(cx, cy, width, height, f.dim.color, f.dim.alpha)
      .setInteractive();
    dim.on('pointerup', () => editor.dismissConfirm());
    root.add(dim);
    const message = this.add
      .text(cx, 0, T.confirm, {
        fontFamily: THEME.font,
        fontSize: `${f.fontSize}px`,
        color: THEME.title.fill,
        align: 'center',
        wordWrap: { width: f.wrap, useAdvancedWrap: true },
      })
      .setOrigin(0.5, 0);
    const bodyH = message.height + f.button.gap + f.button.height;
    const top = cy - bodyH / 2 - f.pad;
    const bottom = cy + bodyH / 2 + f.pad;
    root.add(drawCreamPanel(this, cx, top, bottom, { width: f.width, alpha: 0.97 }));
    // 판 위를 눌러도 막이 닫히지 않게
    root.add(
      this.add.rectangle(cx, (top + bottom) / 2, f.width, bottom - top, 0, 0).setInteractive(),
    );
    message.setY(top + f.pad);
    root.add(message);
    const by = bottom - f.pad - f.button.height / 2;
    const spec = { width: f.button.width, height: f.button.height, fontSize: f.button.fontSize };
    const dx = f.button.width / 2 + f.button.gap / 2;
    root.add(
      addButton(
        this,
        cx - dx,
        by,
        { ...spec, label: T.confirmYes },
        press(() => void editor.confirmRemoveAll()),
        lock,
      ),
    );
    root.add(
      addButton(
        this,
        cx + dx,
        by,
        { ...spec, label: T.confirmNo },
        press(() => editor.dismissConfirm()),
        lock,
      ),
    );
  }

  /** 기존 웨이퍼 버튼. 막힌 버튼은 흐리게 하고 입력을 받지 않는다 */
  private button(
    x: number,
    y: number,
    spec: { label: string; width: number; height?: number; fontSize?: number },
    enabled: boolean,
    onPress: () => void,
    lock: PressLock,
  ): void {
    const button = addButton(
      this,
      x,
      y,
      {
        label: spec.label,
        width: spec.width,
        height: spec.height ?? S.top.height,
        fontSize: spec.fontSize ?? S.top.fontSize,
      },
      onPress,
      lock,
    );
    if (!enabled) button.setAlpha(S.disabledAlpha).disableInteractive();
    this.body.add(button);
  }
}

function slotOf(view: EditorView): VoiceSlot | null {
  return view.phase.kind === 'list' ? null : view.phase.slot;
}
