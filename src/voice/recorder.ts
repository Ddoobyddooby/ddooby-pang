// 목소리 녹음기 (V3-01, PLAN v0.3 1·2번). 마이크는 이 파일만 다룬다.
// 브라우저 API는 인자로 받는다 (Node 테스트에서 가짜로 바꾼다). Phaser와 다른 게임 계층은 모른다.
// 녹음 데이터는 돌려주는 Blob에만 있다. 저장·전송·로그를 하지 않는다.

export type RecordError = 'unsupported' | 'denied' | 'no-device' | 'empty' | 'failed';

export type RecordOutcome =
  { kind: 'recorded'; blob: Blob } | { kind: 'cancelled' } | { kind: 'error'; error: RecordError };

export interface RecorderDeps {
  mediaDevices: Pick<MediaDevices, 'getUserMedia'> | undefined;
  Recorder: typeof MediaRecorder | undefined;
}

export interface Recording {
  stop(): void;
  cancel(): void;
  /** reject하지 않는다. 결과는 한 번만 */
  done: Promise<RecordOutcome>;
}

/** 지원하는 첫 후보. 없으면 undefined (브라우저 기본 형식으로 녹음) */
export function pickMimeType(
  candidates: readonly string[],
  isSupported: (type: string) => boolean,
): string | undefined {
  return candidates.find(isSupported);
}

function permissionError(e: unknown): RecordError {
  const name = (e as { name?: unknown } | null)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  return name === 'NotFoundError' ? 'no-device' : 'failed';
}

/** 권한을 요청하고 녹음을 시작한다. 상태는 호출마다 따로라 앞 녹음의 늦은 응답이 다음 녹음에 닿지 않는다 */
export function startRecording(
  deps: RecorderDeps,
  opts: { maxMs: number; mimeTypes: readonly string[]; onStart?: () => void },
): Recording {
  const { mediaDevices, Recorder } = deps;
  const chunks: Blob[] = [];
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopRequested = false;
  let settled = false;
  let resolveDone!: (outcome: RecordOutcome) => void;
  const done = new Promise<RecordOutcome>((resolve) => (resolveDone = resolve));

  const fail = (): void => finish({ kind: 'error', error: 'failed' });

  /** 타이머·recorder·마이크를 끈다. 여러 번 불러도 한 번만 한다 */
  const shutDown = (): void => {
    clearTimeout(timer);
    const tracks = stream?.getTracks() ?? [];
    stream = undefined;
    try {
      if (recorder && !stopRequested) {
        stopRequested = true;
        recorder.stop();
      }
    } finally {
      for (const track of tracks) {
        track.removeEventListener('ended', fail);
        track.stop();
      }
    }
  };

  function finish(outcome: RecordOutcome): void {
    if (settled) return;
    settled = true;
    try {
      shutDown();
    } catch {
      // 이미 멈춘 recorder. 마이크는 껐고 결과는 정해졌다
    }
    resolveDone(outcome);
  }

  const cancel = (): void => finish({ kind: 'cancelled' });

  const stop = (): void => {
    if (settled || stopRequested) return;
    if (!recorder) return cancel(); // 아직 권한을 기다리는 중
    try {
      shutDown(); // 결과는 마지막 조각 뒤에 오는 stop 이벤트에서 정한다
    } catch {
      fail();
    }
  };

  const run = async (): Promise<void> => {
    if (!mediaDevices || !Recorder) return finish({ kind: 'error', error: 'unsupported' });

    let granted: MediaStream;
    try {
      granted = await mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      return finish({ kind: 'error', error: permissionError(e) });
    }
    if (settled) {
      for (const track of granted.getTracks()) track.stop();
      return;
    }

    stream = granted;
    try {
      const mimeType = pickMimeType(opts.mimeTypes, (type) => Recorder.isTypeSupported(type));
      const created = new Recorder(granted, mimeType ? { mimeType } : undefined);
      created.addEventListener('dataavailable', (e) => chunks.push(e.data));
      created.addEventListener('error', fail);
      created.addEventListener('stop', () => {
        // 요청하지 않은 종료는 마이크가 끊긴 것이다 (트랙 ended보다 먼저 올 수 있다)
        if (!stopRequested) return fail();
        const blob = new Blob(chunks, { type: created.mimeType });
        finish(blob.size > 0 ? { kind: 'recorded', blob } : { kind: 'error', error: 'empty' });
      });
      for (const track of granted.getTracks()) track.addEventListener('ended', fail);
      created.start();
      recorder = created;
      timer = setTimeout(stop, opts.maxMs);
      opts.onStart?.();
    } catch {
      fail();
    }
  };
  void run();

  return { stop, cancel, done };
}

/** 녹음을 재생할 수 있는 버퍼로 바꾼다. 읽지 못하면 null */
export async function decodeVoice(
  context: Pick<BaseAudioContext, 'decodeAudioData'>,
  blob: Blob,
): Promise<AudioBuffer | null> {
  try {
    return await context.decodeAudioData(await blob.arrayBuffer());
  } catch {
    return null;
  }
}
