// DEV 전용 ?voice: 한 단계 녹음 → 미리 듣기 → 2연쇄 적용을 시험하는 창 (V3-01, 보정 V3-02).
// 녹음은 메모리에만 있다. 새로고침하면 기본 음성으로 돌아간다. 정식 화면은 V3-05에서 만든다.

import type Phaser from 'phaser';
import { SOUND, VOICE } from '../config';
import { musicFor } from '../scenes/musicRules';
import { Music } from '../view/Music';
import { setCustomVoice } from '../view/Sfx';
import { toAudioBuffer } from '../voice/clip';
import { processVoice } from '../voice/process';
import { decodeVoice, startRecording, type RecordError, type Recording } from '../voice/recorder';

const ERROR_TEXT: Record<RecordError, string> = {
  unsupported: '이 브라우저나 주소에서는 녹음할 수 없어요 (HTTPS 또는 localhost 필요)',
  denied: '마이크 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요',
  'no-device': '마이크를 찾지 못했어요',
  failed: '녹음하지 못했어요. 다시 시도해 주세요',
};

/** 게임이 창 위의 입력을 듣지 않게 끊는다 (NicknamePrompt와 같은 이유) */
const BLOCKED_EVENTS = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'touchstart',
  'touchend',
  'click',
];

const seconds = (ms: number): string => (ms / 1000).toFixed(1);

export function openVoicePreview(game: Phaser.Game): void {
  // Web Audio가 아니면(HTML5 Audio·소리 없음) context가 없다
  const context = (game.sound as Partial<Phaser.Sound.WebAudioSoundManager>).context;
  let phase: 'idle' | 'waiting' | 'recording' | 'decoding' = 'idle';
  let recording: Recording | null = null;
  let buffer: AudioBuffer | null = null;
  let preview: AudioBufferSourceNode | null = null;
  let closed = false;

  const root = document.createElement('div');
  root.setAttribute('data-voice-preview', '');
  root.style.cssText =
    'position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:rgba(59,43,58,0.55);touch-action:none;font-family:sans-serif;';
  for (const type of BLOCKED_EVENTS) root.addEventListener(type, (e) => e.stopPropagation());
  const panel = document.createElement('div');
  panel.style.cssText =
    'box-sizing:border-box;width:min(340px,90vw);padding:20px;border-radius:16px;background:#fff;color:#5a3a1a;display:grid;gap:10px;';
  const title = document.createElement('strong');
  title.textContent = '2연쇄 목소리 시험 (DEV)';
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  status.style.cssText = 'min-height:3em;word-break:keep-all;';
  status.textContent = `녹음을 누르면 최대 ${seconds(VOICE.maxMs)}초 녹음해요`;
  panel.append(title, status);
  root.append(panel);

  const addButton = (label: string, onClick: () => void): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = 'min-height:44px;font-size:16px;';
    button.addEventListener('click', onClick);
    panel.append(button);
    return button;
  };

  const setPhase = (next: typeof phase, text?: string): void => {
    phase = next;
    if (text !== undefined) status.textContent = text;
    const idle = phase === 'idle';
    recordButton.disabled = !idle;
    stopButton.disabled = phase !== 'recording';
    cancelButton.disabled = phase !== 'recording' && phase !== 'waiting';
    previewButton.disabled = applyButton.disabled = !idle || !buffer;
    resetButton.disabled = !idle;
  };

  const stopPreview = (): void => {
    preview?.stop();
    preview = null;
  };

  const record = async (): Promise<void> => {
    if (phase !== 'idle') return;
    if (!context) return setPhase('idle', ERROR_TEXT.unsupported);
    stopPreview();
    setPhase('waiting', '마이크를 켜고 있어요. 잠시만 기다려 주세요');
    Music.of(game).play(null, 0); // 배경 음악이 녹음에 섞이지 않게
    let ticker: number | undefined;
    recording = startRecording(
      { mediaDevices: navigator.mediaDevices, Recorder: window.MediaRecorder, page: document },
      {
        ...VOICE,
        onStart: () => {
          const startedAt = performance.now();
          const tick = (): void => {
            const elapsed = Math.min(performance.now() - startedAt, VOICE.maxMs);
            status.textContent = `녹음 중 ${seconds(elapsed)} / ${seconds(VOICE.maxMs)}초`;
          };
          setPhase('recording');
          tick();
          ticker = window.setInterval(tick, 100);
        },
      },
    );
    const outcome = await recording.done;
    window.clearInterval(ticker);
    recording = null;
    Music.of(game).play(musicFor('Menu'));
    if (closed) return;
    if (outcome.kind === 'cancelled') return setPhase('idle', '녹음을 취소했어요');
    if (outcome.kind === 'error') return setPhase('idle', ERROR_TEXT[outcome.error]);

    setPhase('decoding', '녹음을 읽고 있어요');
    const decoded = await decodeVoice(context, outcome.blob);
    if (closed) return;
    if (!decoded) return setPhase('idle', '녹음을 읽지 못했어요. 다시 녹음해 주세요');
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) =>
      decoded.getChannelData(i),
    );
    const clip = processVoice(channels, decoded.sampleRate, VOICE.process);
    if (!clip) return setPhase('idle', '소리가 들리지 않았어요. 조금 더 크게 말해 주세요');
    buffer = toAudioBuffer(context, clip);
    const [before, after] = [decoded, buffer].map((b) => seconds(b.duration * 1000));
    setPhase('idle', `녹음 완료 ${before}초 → 보정 ${after}초 (${outcome.blob.type})`);
  };

  const playPreview = (): void => {
    if (!context || !buffer) return;
    stopPreview();
    void context.resume(); // 창이 입력을 끊어 Phaser의 소리 잠금 해제가 돌지 않는다
    preview = context.createBufferSource();
    preview.buffer = buffer;
    const volume = context.createGain();
    volume.gain.value = SOUND.effects.voice1.volume; // 게임에서 들리는 크기와 같게
    preview.connect(volume).connect(context.destination);
    preview.start();
  };

  const apply = (): void => {
    if (!buffer) return;
    setCustomVoice(game.cache.audio, 'voice1', buffer);
    status.textContent = '2연쇄에 적용했어요. 창을 닫고 플레이해 보세요';
  };

  const reset = (): void => {
    setCustomVoice(game.cache.audio, 'voice1', null);
    status.textContent = '기본 음성으로 되돌렸어요';
  };

  const close = (): void => {
    closed = true;
    recording?.cancel();
    stopPreview();
    root.remove();
  };

  const recordButton = addButton('녹음', () => void record());
  const stopButton = addButton('중지', () => recording?.stop());
  const cancelButton = addButton('취소', () => recording?.cancel());
  const previewButton = addButton('미리 듣기', playPreview);
  const applyButton = addButton('2연쇄에 적용', apply);
  const resetButton = addButton('기본으로 되돌리기', reset);
  addButton('닫기', close);
  setPhase('idle');
  document.body.append(root);
}
