// 나만의 목소리 화면의 녹음 흐름 (V3-05): 녹음 → 보정 → 미리 듣기 → 저장, 단계별 삭제·전체 삭제·끄기.
// Phaser 없이 브라우저 API·저장소·재생·음악을 인자로 받는다 (Node에서 가짜로 시험한다). VoiceScene은 view를 그리기만 한다.
// 녹음 데이터는 메모리와 voices.save에만 간다. 로그·네트워크에 내보내지 않는다.

import { VOICE } from '../config';
import { VOICE_SLOTS } from '../storage/voiceStore';
import type { VoiceClip, VoiceSlot } from '../voice/clip';
import { processVoice } from '../voice/process';
import {
  startRecording,
  type RecordError,
  type RecorderDeps,
  type Recording,
} from '../voice/recorder';
import type { CustomVoices } from './customVoices';

/** default: 녹음 없음 / saved: 저장됐지만 안 쓰임(꺼짐·적용 실패) / custom: 지금 게임에서 쓰임 / broken: 저장됐지만 쓸 수 없음 */
export type SlotStatus = 'default' | 'saved' | 'custom' | 'broken';

export type EditorPhase =
  | { kind: 'list' }
  | { kind: 'waiting'; slot: VoiceSlot }
  | { kind: 'recording'; slot: VoiceSlot; startedAt: number }
  | { kind: 'processing'; slot: VoiceSlot }
  | { kind: 'take'; slot: VoiceSlot; clip: VoiceClip }
  | { kind: 'saving'; slot: VoiceSlot; clip: VoiceClip };

/** 안내 문구 키. 글자는 config.ts의 VOICE_SCREEN.text.notice */
export type VoiceNotice =
  RecordError | 'noAudio' | 'silent' | 'decodeFailed' | 'saveFailed' | 'writeFailed';

export interface EditorView {
  phase: EditorPhase;
  store: 'loading' | 'failed' | 'ready';
  /** 저장 상태를 읽기 전에는 false (켜짐으로 보이지 않게) */
  enabled: boolean;
  slots: Record<VoiceSlot, SlotStatus>;
  notice: VoiceNotice | null;
  /** mediaDevices·MediaRecorder·Web Audio가 모두 있는지 */
  canRecord: boolean;
  /** Web Audio가 있어 미리 듣기·들어 보기를 할 수 있는지 */
  canPlay: boolean;
  /** 저장·삭제·끄기 중 (다른 쓰기·녹음을 받지 않는다) */
  busy: boolean;
  /** 전체 삭제 확인 창이 떠 있다 */
  confirming: boolean;
}

type Voices = Pick<
  CustomVoices,
  'ready' | 'enabled' | 'broken' | 'clip' | 'load' | 'save' | 'remove' | 'removeAll' | 'setEnabled'
>;

export interface VoiceEditorDeps {
  voices: Voices;
  recorder: RecorderDeps;
  /** Blob → 채널·샘플레이트. 실패하면 null */
  decode(blob: Blob): Promise<{ channels: Float32Array[]; sampleRate: number } | null>;
  /** 그 단계가 지금 재생 캐시에 들어 있는지 (= hasCustomVoice). '사용 중'은 이것으로만 정한다 */
  isApplied(slot: VoiceSlot): boolean;
  /** 미리 듣기. Web Audio가 없으면 null. play는 끝·실패·stop에 resolve한다 (reject 없음) */
  player: { play(clip: VoiceClip): Promise<void>; stop(): void } | null;
  /** 녹음·미리 듣기 동안 배경 음악을 멈추고 되돌린다 */
  music: { quiet(): void; restore(): void };
  now(): number;
}

/** 단계별 상태. 저장 여부(clip)와 사용 여부(isApplied)를 따로 본다. 메뉴도 같이 쓴다 */
export function slotStatuses(
  voices: Pick<Voices, 'ready' | 'broken' | 'clip'>,
  isApplied: (slot: VoiceSlot) => boolean,
): Record<VoiceSlot, SlotStatus> {
  const status = (slot: VoiceSlot): SlotStatus => {
    if (!voices.ready) return 'default';
    if (voices.broken.includes(slot)) return 'broken';
    if (isApplied(slot)) return 'custom';
    return voices.clip(slot) ? 'saved' : 'default';
  };
  return Object.fromEntries(VOICE_SLOTS.map((slot) => [slot, status(slot)])) as Record<
    VoiceSlot,
    SlotStatus
  >;
}

/** 화면 버튼 배치가 바뀌는 때를 가린다: 단계, 그 단계의 칸, 전체 삭제 확인 창.
 * 이 값이 바뀌어 버튼을 새로 그리면 VOICE_SCREEN.rearmMs 동안 시작한 누르기는 받지 않는다 */
export function screenKey(view: EditorView): string {
  const slot = view.phase.kind === 'list' ? '' : view.phase.slot;
  return `${view.phase.kind}:${slot}:${view.confirming ? 'confirm' : ''}`;
}

export class VoiceEditor {
  private phase: EditorPhase = { kind: 'list' };
  private notice: VoiceNotice | null = null;
  private loading: Promise<void> | null = null;
  private busy = false;
  private confirming = false;
  private disposed = false;
  /** 녹음 차례 번호. 취소·다시 녹음·dispose 때 올려서 지난 녹음의 늦은 결과를 버린다 */
  private take = 0;
  private recording: Recording | null = null;
  /** 미리 듣기 차례 번호. 앞 재생의 늦은 끝이 음악을 켜지 않게 한다 */
  private previewSeq = 0;
  /** 배경 음악을 멈춰 둔 구간인지 (구간마다 되돌리기 한 번) */
  private quieted = false;
  readonly canPlay: boolean;
  readonly canRecord: boolean;

  constructor(
    private readonly deps: VoiceEditorDeps,
    private readonly onChange: (view: EditorView) => void,
  ) {
    const { mediaDevices, Recorder } = deps.recorder;
    this.canPlay = deps.player !== null;
    this.canRecord = this.canPlay && Boolean(mediaDevices) && Boolean(Recorder);
    if (!this.canRecord) this.notice = this.canPlay ? 'unsupported' : 'noAudio';
    void this.retryLoad();
  }

  get view(): EditorView {
    const { voices, isApplied } = this.deps;
    const ready = voices.ready;
    return {
      phase: this.phase,
      store: ready ? 'ready' : this.loading ? 'loading' : 'failed',
      enabled: ready && voices.enabled,
      slots: slotStatuses(voices, isApplied),
      notice: this.notice,
      canRecord: this.canRecord,
      canPlay: this.canPlay,
      busy: this.busy,
      confirming: this.confirming,
    };
  }

  /** 저장 상태를 다시 읽는다. 읽는 중이면 그 결과를 기다린다 */
  retryLoad(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.loading) return this.loading;
    this.loading = this.deps.voices
      .load()
      .catch(() => undefined)
      .then(() => {
        this.loading = null;
        this.emit();
      });
    this.emit();
    return this.loading;
  }

  record(slot: VoiceSlot): void {
    if (
      this.confirming ||
      !this.canWrite() ||
      (this.phase.kind !== 'list' && this.phase.kind !== 'take')
    )
      return;
    if (!this.canRecord) return this.show(this.canPlay ? 'unsupported' : 'noAudio');
    this.stopPreview(); // 녹음에 섞이지 않게
    const take = ++this.take;
    this.phase = { kind: 'waiting', slot };
    this.notice = null;
    this.quiet();
    const recording = startRecording(this.deps.recorder, {
      ...VOICE,
      onStart: () => {
        if (take !== this.take || this.phase.kind !== 'waiting') return;
        this.phase = { kind: 'recording', slot, startedAt: this.deps.now() };
        this.emit();
      },
    });
    this.recording = recording;
    this.emit();
    void recording.done.then(async (outcome) => {
      if (take !== this.take) return; // 취소했거나 다음 녹음이 시작됐다
      this.recording = null;
      this.restore(); // 마이크는 꺼졌다
      if (outcome.kind !== 'recorded') {
        this.toList(outcome.kind === 'error' ? outcome.error : null);
        return;
      }
      this.phase = { kind: 'processing', slot };
      this.emit();
      const decoded = await this.deps.decode(outcome.blob).catch(() => null);
      if (take !== this.take) return;
      if (!decoded) return this.toList('decodeFailed');
      const clip = processVoice(decoded.channels, decoded.sampleRate, VOICE.process);
      if (!clip) return this.toList('silent');
      this.phase = { kind: 'take', slot, clip };
      this.emit();
    });
  }

  stop(): void {
    if (this.phase.kind === 'recording') this.recording?.stop();
  }

  /** 녹음하던 것을 버리고 목록으로. 저장한 목소리는 그대로 */
  cancel(): void {
    const { kind } = this.phase;
    if (this.disposed || kind === 'list' || kind === 'saving') return;
    this.dropRecording();
    if (kind === 'take') this.stopPreview();
    this.toList(null);
  }

  /** take: 새 녹음 / list: 할 일 없음 (저장음은 playSaved) */
  preview(): void {
    if (this.phase.kind === 'take') this.startPreview(this.phase.clip);
  }

  playSaved(slot: VoiceSlot): void {
    if (this.disposed || this.confirming || this.phase.kind !== 'list') return;
    const clip = this.deps.voices.clip(slot);
    if (clip) this.startPreview(clip);
  }

  async save(): Promise<void> {
    const phase = this.phase;
    if (!this.canWrite() || phase.kind !== 'take') return;
    this.stopPreview();
    this.restore();
    this.phase = { kind: 'saving', slot: phase.slot, clip: phase.clip };
    const ok = await this.write(() => this.deps.voices.save(phase.slot, phase.clip));
    if (this.disposed) return;
    if (ok) this.toList(null);
    else {
      this.phase = phase; // 다시 녹음하지 않고 다시 [저장]할 수 있게
      this.show('saveFailed');
    }
  }

  remove(slot: VoiceSlot): Promise<void> {
    return this.listWrite(() => this.deps.voices.remove(slot), true);
  }

  /** 바로 지운다. 화면은 askRemoveAll → confirmRemoveAll로 확인을 받는다 */
  removeAll(): Promise<void> {
    return this.listWrite(() => this.deps.voices.removeAll(), true);
  }

  /** 전체 삭제 확인 창을 연다 (목록에서, 쓰기가 없을 때) */
  askRemoveAll(): void {
    if (!this.canWrite() || this.phase.kind !== 'list') return;
    this.confirming = true;
    this.emit();
  }

  /** [그만두기]·배경·뒤로: 창만 닫는다 */
  dismissConfirm(): void {
    if (!this.confirming) return;
    this.confirming = false;
    this.emit();
  }

  /** [지우기]: 창이 떠 있을 때 한 번만 지운다 */
  confirmRemoveAll(): Promise<void> {
    if (!this.confirming) return Promise.resolve();
    this.confirming = false;
    return this.removeAll();
  }

  setEnabled(on: boolean): Promise<void> {
    return this.listWrite(() => this.deps.voices.setEnabled(on));
  }

  /** 화면을 떠날 때. 녹음 취소, 미리 듣기 멈춤, 음악 복귀. 그 뒤 호출은 모두 무시 */
  dispose(): void {
    if (this.disposed) return;
    this.dropRecording();
    this.stopPreview();
    this.restore();
    this.disposed = true;
  }

  /** 저장소를 읽었고 다른 쓰기가 없을 때. 못 읽었으면 지금 상태만 다시 알린다 */
  private canWrite(): boolean {
    if (this.disposed || this.busy) return false;
    if (this.deps.voices.ready) return true;
    this.emit();
    return false;
  }

  /** @param silence 삭제처럼 듣던 소리가 사라지는 쓰기: 미리 듣기를 멈추고 음악을 되돌린 뒤 쓴다 */
  private async listWrite(run: () => Promise<boolean>, silence = false): Promise<void> {
    if (!this.canWrite() || this.phase.kind !== 'list') return;
    if (silence) {
      this.stopPreview();
      this.restore();
    }
    if (!(await this.write(run))) this.show('writeFailed');
    else this.show(null);
  }

  /** 쓰기는 한 번에 하나. 화면을 떠나도 끝까지 가고, 떠난 화면에는 알리지 않는다 */
  private async write(run: () => Promise<boolean>): Promise<boolean> {
    this.busy = true;
    this.notice = null;
    this.emit();
    const ok = await run().catch(() => false);
    this.busy = false;
    return ok;
  }

  private dropRecording(): void {
    this.take++;
    this.recording?.cancel();
    this.recording = null;
    this.restore();
  }

  private startPreview(clip: VoiceClip): void {
    const { player } = this.deps;
    if (this.disposed || !player) return;
    this.stopPreview();
    const seq = ++this.previewSeq;
    this.quiet();
    void player.play(clip).then(() => {
      if (seq === this.previewSeq && !this.disposed) this.restore();
    });
  }

  /** 재생 중인 미리 듣기를 멈춘다. 그 재생의 끝은 무시한다 (음악은 부른 쪽이 정한다) */
  private stopPreview(): void {
    this.previewSeq++;
    this.deps.player?.stop();
  }

  private quiet(): void {
    if (this.quieted) return;
    this.quieted = true;
    this.deps.music.quiet();
  }

  private restore(): void {
    if (!this.quieted) return;
    this.quieted = false;
    this.deps.music.restore();
  }

  private toList(notice: VoiceNotice | null): void {
    this.phase = { kind: 'list' };
    this.show(notice);
  }

  private show(notice: VoiceNotice | null): void {
    this.notice = notice;
    this.emit();
  }

  private emit(): void {
    if (!this.disposed) this.onChange(this.view);
  }
}
