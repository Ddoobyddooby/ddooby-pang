// 한 단계 목소리의 공통 형식 (V3-02 보정 결과 = V3-03 저장 내용). 보정이 끝난 모노 PCM이다.

export type VoiceSlot = 'voice1' | 'voice2' | 'voice3' | 'voice4';

export interface VoiceClip {
  sampleRate: number;
  samples: Float32Array<ArrayBuffer>;
}

/** Web Audio가 재생할 수 있는 버퍼로 바꾼다 */
export function toAudioBuffer(
  context: Pick<BaseAudioContext, 'createBuffer'>,
  clip: VoiceClip,
): AudioBuffer {
  const buffer = context.createBuffer(1, clip.samples.length, clip.sampleRate);
  buffer.copyToChannel(clip.samples, 0);
  return buffer;
}
