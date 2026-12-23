// 나만의 목소리 화면의 미리 듣기 재생 (Phaser 없음). 효과음 끄기와 상관없이 난다 (직접 누른 미리 듣기, 결정 3).
// play는 끝·실패·멈춤 어느 때나 resolve한다. 음악 복귀는 부른 쪽(VoiceEditor)이 차례 번호로 정한다.

import { SOUND } from '../config';
import { toAudioBuffer, type VoiceClip } from '../voice/clip';
import type { VoiceEditorDeps } from './voiceEditor';

type Context = Pick<
  AudioContext,
  'state' | 'resume' | 'createBufferSource' | 'createGain' | 'createBuffer' | 'destination'
>;

export function webAudioPlayer(context: Context): NonNullable<VoiceEditorDeps['player']> {
  /** 지금 요청. 재개를 기다리는 동안은 source가 없다 */
  let current: { source: AudioBufferSourceNode | null; done: () => void } | null = null;

  const stop = (): void => {
    const playing = current;
    current = null;
    if (!playing) return;
    if (playing.source) {
      playing.source.onended = null;
      try {
        playing.source.stop();
      } catch {
        // 이미 끝났다
      }
    }
    playing.done();
  };

  /** 이 요청이 아직 지금 요청이면 끝낸다 */
  const finish = (entry: NonNullable<typeof current>): void => {
    if (current !== entry) return;
    current = null;
    entry.done();
  };

  const start = (entry: NonNullable<typeof current>, clip: VoiceClip): void => {
    if (current !== entry) return; // 기다리는 동안 멈춤·교체·화면 이탈
    if (context.state !== 'running') return finish(entry); // 재개해도 소리를 낼 수 없다
    try {
      const source = context.createBufferSource();
      source.buffer = toAudioBuffer(context, clip);
      const gain = context.createGain();
      gain.gain.value = SOUND.effects.voice1.volume; // 게임과 같은 크기 (voice1~4는 같은 값)
      source.connect(gain).connect(context.destination);
      source.onended = () => finish(entry);
      entry.source = source;
      source.start();
    } catch {
      finish(entry);
    }
  };

  return {
    play(clip: VoiceClip): Promise<void> {
      stop();
      return new Promise<void>((resolve) => {
        const entry = { source: null, done: resolve };
        current = entry;
        if (context.state === 'running') return start(entry, clip);
        // 화면에 들어온 뒤 첫 소리일 수 있다. 거절되면 재생하지 않고 끝낸다
        context.resume().then(
          () => start(entry, clip),
          () => finish(entry),
        );
      });
    },
    stop,
  };
}
