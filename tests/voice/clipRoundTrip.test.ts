// V3-02 보정 결과를 V3-03 저장소가 그대로 받아들이는지 본다. 한쪽 형식이나 한도가 바뀌면 여기서 드러난다.
import { describe, expect, it } from 'vitest';
import { VOICE } from '../../src/config';
import { parseClip } from '../../src/storage/voiceStore';
import { processVoice } from '../../src/voice/process';

/** 앞뒤에 무음을 둔 사인파 */
function recording(rate: number, silenceSec: number, toneSec: number, amplitude: number) {
  const pad = Math.round(silenceSec * rate);
  const samples = new Float32Array(pad * 2 + Math.round(toneSec * rate));
  for (let i = pad; i < samples.length - pad; i++)
    samples[i] = amplitude * Math.sin((2 * Math.PI * 440 * (i - pad)) / rate);
  return samples;
}

describe('보정 결과 저장 왕복', () => {
  it.each([
    ['44100Hz, 앞뒤 무음', 44100, 0.5, 1, 0.3],
    ['48000Hz, 앞뒤 무음', 48000, 0.5, 1, 0.3],
    ['44100Hz, 무음 없는 5초', 44100, 0, 5, 0.3],
    ['48000Hz, 무음 없는 5초', 48000, 0, 5, 0.3],
    ['48000Hz, 최대 진폭', 48000, 0, 1, 1],
  ])('%s', (_name, rate, silenceSec, toneSec, amplitude) => {
    const input = recording(rate, silenceSec, toneSec, amplitude);
    const clip = processVoice([input], rate, VOICE.process)!;
    expect(clip).not.toBeNull();
    if (silenceSec === 0) expect(clip.samples.length).toBe(input.length);
    else expect(clip.samples.length).toBeLessThan(input.length);

    // IndexedDB는 값을 structured clone으로 복사해 저장한다
    const stored = parseClip(structuredClone({ version: 1, ...clip }));
    expect(stored).not.toBeNull();
    expect(stored!.sampleRate).toBe(rate);
    expect(stored!.samples.length).toBe(clip.samples.length);
    expect(stored!.samples.every((v, i) => v === clip.samples[i])).toBe(true);
  });
});
