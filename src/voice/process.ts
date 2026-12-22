// 녹음한 목소리 보정 (V3-02, PLAN v0.3 2번): 앞뒤 무음 제거 → 음량 → 양 끝 페이드. 순수 계산이라 Node에서 시험한다.

import type { VoiceClip } from './clip';

/** 값과 설명은 config.ts의 VOICE.process */
export interface ProcessOptions {
  windowMs: number;
  silentRms: number;
  referenceRank: number;
  trimRatio: number;
  padBeforeMs: number;
  padAfterMs: number;
  fadeMs: number;
  targetRms: number;
  peakMax: number;
  maxGain: number;
}

const energyOf = (x: Float32Array): number => x.reduce((sum, v) => sum + v * v, 0);

/** 보정한 목소리. 무음이면 null. 입력은 바꾸지 않는다 */
export function processVoice(
  channels: readonly Float32Array[],
  sampleRate: number,
  opts: ProcessOptions,
): VoiceClip | null {
  const toSamples = (ms: number): number => Math.round((ms / 1000) * sampleRate);

  // 채널을 평균하면 한쪽만 들어온 소리가 작아진다. 가장 큰 채널 하나만 쓴다
  const [first, ...rest] = channels;
  if (!first) return null;
  const mono = rest.reduce((best, c) => (energyOf(c) > energyOf(best) ? c : best), first);

  const size = toSamples(opts.windowMs);
  const windows: { start: number; end: number; energy: number; rms: number }[] = [];
  for (let start = 0; start < mono.length; start += size) {
    const part = mono.subarray(start, start + size);
    const energy = energyOf(part);
    windows.push({
      start,
      end: start + part.length,
      energy,
      rms: Math.sqrt(energy / part.length),
    });
  }
  const loudest = windows.reduce((max, w) => Math.max(max, w.rms), 0);
  if (loudest === 0 || loudest < opts.silentRms) return null;

  // 소리가 referenceRank개 구간보다 짧으면 그 순위의 값은 무음이다. 그때는 가장 큰 구간을 쓴다
  const ranked = windows.map((w) => w.rms).sort((a, b) => b - a)[opts.referenceRank - 1] ?? 0;
  const reference = ranked < opts.silentRms ? loudest : ranked;
  const speech = windows.filter((w) => w.rms >= reference * opts.trimRatio);
  const from = Math.max(0, speech[0]!.start - toSamples(opts.padBeforeMs));
  const to = Math.min(mono.length, speech[speech.length - 1]!.end + toSamples(opts.padAfterMs));
  const samples = new Float32Array(mono.subarray(from, to));

  const speechLength = speech.reduce((sum, w) => sum + w.end - w.start, 0);
  const speechRms = Math.sqrt(speech.reduce((sum, w) => sum + w.energy, 0) / speechLength);
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const gain = Math.min(opts.targetRms / speechRms, opts.peakMax / peak, opts.maxGain);

  const last = samples.length - 1;
  const fade = Math.min(toSamples(opts.fadeMs), Math.floor(samples.length / 2));
  for (let i = 0; i <= last; i++) {
    const edge = Math.min(i, last - i);
    samples[i] = samples[i]! * gain * (edge < fade ? edge / fade : 1);
  }
  samples[0] = 0;
  samples[last] = 0;
  return samples.some((v) => v !== 0) ? { sampleRate, samples } : null;
}
