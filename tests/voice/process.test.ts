import { describe, expect, it } from 'vitest';
import { VOICE } from '../../src/config';
import { toAudioBuffer, type VoiceClip } from '../../src/voice/clip';
import { processVoice } from '../../src/voice/process';

const RATE = 48000;
const OPTS = VOICE.process;

const at = (sec: number, rate = RATE): number => Math.round(sec * rate);
const silence = (sec: number, rate = RATE): Float32Array => new Float32Array(at(sec, rate));
/** RMS가 정해진 사인파 (진폭 = RMS × √2) */
const tone = (sec: number, rms: number, hz = 440, rate = RATE): Float32Array =>
  silence(sec, rate).map((_, i) => rms * Math.SQRT2 * Math.sin((2 * Math.PI * hz * i) / rate));
const join = (...parts: Float32Array[]): Float32Array =>
  Float32Array.from(parts.flatMap((p) => Array.from(p)));

const rmsOf = (x: Float32Array): number => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const peakOf = (x: Float32Array): number => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
/** toEqual은 긴 배열에서 느리다 */
const same = (a: Float32Array, b: Float32Array): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);
/** 그 주파수 성분의 진폭 */
function amplitudeAt(x: Float32Array, hz: number): number {
  let re = 0;
  let im = 0;
  x.forEach((v, i) => {
    re += v * Math.cos((2 * Math.PI * hz * i) / RATE);
    im += v * Math.sin((2 * Math.PI * hz * i) / RATE);
  });
  return (2 * Math.hypot(re, im)) / x.length;
}

/** 보정하고, 모든 경우에 지켜야 할 것을 같이 확인한다 */
function run(channels: Float32Array[], rate = RATE): VoiceClip | null {
  const before = channels.map((c) => c.slice());
  const clip = processVoice(channels, rate, OPTS);
  expect(channels.every((c, i) => same(c, before[i]!))).toBe(true);
  if (clip) {
    expect(clip.samples.every(Number.isFinite)).toBe(true);
    expect(clip.samples[0]).toBe(0);
    expect(clip.samples[clip.samples.length - 1]).toBe(0);
    expect(peakOf(clip.samples)).toBeLessThanOrEqual(OPTS.peakMax);
  }
  return clip;
}

function must(channels: Float32Array[], rate = RATE): VoiceClip {
  const clip = run(channels, rate);
  if (!clip) throw new Error('무음으로 판정됨');
  return clip;
}

describe('앞뒤 자르기', () => {
  it.each([44100, 48000])('무음 1초 + 소리 0.5초 + 무음 1초 (%iHz)', (rate) => {
    const input = join(silence(1, rate), tone(0.5, 0.2, 440, rate), silence(1, rate));
    const { samples, sampleRate } = must([input], rate);
    expect(sampleRate).toBe(rate);
    expect(Math.abs(samples.length / rate - 0.75)).toBeLessThanOrEqual(0.04);
    // 소리의 에너지가 그대로 남았다: 배율을 나눈 합이 같다
    const energy = (x: Float32Array) => x.reduce((a, v) => a + v * v, 0);
    const gain = peakOf(samples) / peakOf(input);
    expect(energy(samples) / gain ** 2 / energy(input)).toBeCloseTo(1, 3);
  });

  it('소리가 처음부터 끝까지면 자르지 않는다', () => {
    expect(must([tone(0.5, 0.2)]).samples).toHaveLength(at(0.5));
  });

  it('약한 첫소리(본 소리의 10%)를 남긴다', () => {
    const { samples } = must([join(silence(1), tone(0.1, 0.02, 3000), tone(0.4, 0.2))]);
    expect(samples.length).toBeGreaterThanOrEqual(at(0.5 + OPTS.padBeforeMs / 1000 - 0.02));
  });

  it.each([0, 10, 19])('아주 약한 첫소리의 앞 40ms가 남는다 (시작 %ims)', (ms) => {
    const sounds = [tone(0.16, 0.015, 3000), tone(0.4, 0.4)];
    const input = join(silence(ms / 1000), ...sounds);
    const { samples } = must([input]);
    expect(samples).toHaveLength(input.length);
    const start = at(ms / 1000);
    const gain = peakOf(samples) / peakOf(input);
    const head = amplitudeAt(samples.slice(start, start + at(0.04)), 3000) / gain;
    expect(head).toBeGreaterThan(0.015 * Math.SQRT2 * 0.8);
    // 앞이 길게 비어 있어도 첫소리부터 들어 있다
    const late = must([join(silence(0.5 + ms / 1000), ...sounds)]);
    expect(late.samples.length).toBeGreaterThanOrEqual(at(0.56));
    expect(late.samples.length).toBeLessThan(at(0.56 + 0.15));
  });

  it('끝에 있는 20ms보다 짧은 소리를 남긴다', () => {
    const input = join(tone(0.1, 0.2), silence(0.5), tone(0.012, 0.2));
    expect(must([input]).samples).toHaveLength(input.length);
  });

  it.each([
    ['마지막 샘플 하나만 1', 48000, 48001, 1],
    ['0.9짜리 20ms 잡음', 43200, 44160, 0.9],
  ])('끝의 짧고 큰 잡음(%s)에 앞의 작은 소리가 잘리지 않는다', (_name, from, to, level) => {
    const voice = tone(0.5, 0.02 / Math.SQRT2, 200);
    const input = new Float32Array(48001);
    input.set(voice, 4800);
    input.fill(level, from, to);
    const { samples } = must([input]);
    // 여유 100ms가 원본의 맨 앞까지 닿아 위치가 그대로다
    expect(samples).toHaveLength(input.length);
    const kept = samples.slice(4800, 28800);
    const gain = peakOf(kept) / peakOf(voice);
    expect(gain).toBeGreaterThan(0);
    expect(kept.every((v, i) => Math.abs(v / gain - voice[i]!) < 1e-6)).toBe(true);
  });

  it('소리 사이의 쉼은 그대로 둔다', () => {
    const { samples } = must([join(tone(0.2, 0.2), silence(0.5), tone(0.2, 0.2))]);
    expect(samples).toHaveLength(at(0.9));
    expect(peakOf(samples.slice(at(0.21), at(0.69)))).toBe(0);
  });
});

describe('무음', () => {
  it.each([
    ['완전한 0', [silence(1)]],
    ['RMS 0.003 잡음', [tone(1, 0.003)]],
    ['길이 0', [new Float32Array(0)]],
    ['채널 0개', []],
    ['페이드하면 0만 남는 샘플 2개', [Float32Array.of(0.5, 0.5)]],
  ])('%s → null', (_name, channels) => {
    expect(run(channels)).toBeNull();
  });
});

describe('음량', () => {
  it('보통 소리는 목표 RMS로 맞춘다', () => {
    const { samples } = must([tone(1, 0.1)]);
    expect(rmsOf(samples.slice(at(0.1), at(0.9)))).toBeCloseTo(OPTS.targetRms, 2);
  });

  it('말 사이의 쉼은 말소리 RMS에 넣지 않는다', () => {
    const { samples } = must([join(tone(0.2, 0.1), silence(1), tone(0.2, 0.1))]);
    expect(rmsOf(samples.slice(at(0.05), at(0.15)))).toBeCloseTo(OPTS.targetRms, 2);
  });

  it('작은 소리는 키우되 maxGain까지만', () => {
    const quiet = must([tone(0.5, 0.03)]);
    expect(rmsOf(quiet.samples)).toBeGreaterThan(0.03);
    const tiny = must([tone(0.5, 0.01)]);
    expect(peakOf(tiny.samples) / peakOf(tone(0.5, 0.01))).toBeCloseTo(OPTS.maxGain, 3);
  });

  it('진폭 1.0으로 잘린 소리는 낮춘다', () => {
    const clipped = tone(0.5, 2).map((v) => Math.max(-1, Math.min(1, v)));
    expect(rmsOf(must([clipped]).samples)).toBeLessThan(rmsOf(clipped));
  });

  it('음수 쪽 진폭만 커도 상한을 지킨다', () => {
    const input = tone(0.5, 0.05);
    input[at(0.25)] = -1;
    expect(peakOf(must([input]).samples)).toBeCloseTo(OPTS.peakMax, 5);
  });

  it('페이드 둘보다 짧은 소리도 0이 되지 않는다', () => {
    expect(peakOf(must([tone(0.012, 0.2)]).samples)).toBeGreaterThan(0);
  });

  it('스테레오는 큰 쪽 채널을 쓴다', () => {
    const voice = join(silence(0.3), tone(0.5, 0.018), silence(0.3));
    const mono = must([voice]);
    expect(same(must([voice, silence(1.1)]).samples, mono.samples)).toBe(true);
    expect(same(must([silence(1.1), voice]).samples, mono.samples)).toBe(true);
  });
});

it('toAudioBuffer: 모노 버퍼에 그대로 담는다', () => {
  const samples = Float32Array.of(0, 0.5, 0);
  const copied: unknown[] = [];
  const buffer = { copyToChannel: (...args: unknown[]) => copied.push(args) };
  const created: unknown[] = [];
  const context = {
    createBuffer: (...args: unknown[]) => {
      created.push(args);
      return buffer as unknown as AudioBuffer;
    },
  };
  expect(toAudioBuffer(context, { sampleRate: RATE, samples })).toBe(buffer);
  expect(created).toEqual([[1, 3, RATE]]);
  expect(copied).toEqual([[samples, 0]]);
});
