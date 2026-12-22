// 목소리 녹음기 (V3-01, PLAN v0.3 1·2번). 마이크는 이 파일만 다룬다.
// 브라우저 API는 인자로 받는다 (Node 테스트에서 가짜로 바꾼다). Phaser와 다른 게임 계층은 모른다.
// 녹음 데이터는 돌려주는 Blob에만 있다. 저장·전송·로그를 하지 않는다.

export type RecordError = 'unsupported' | 'denied' | 'no-device' | 'failed';

export type RecordOutcome =
  { kind: 'recorded'; blob: Blob } | { kind: 'cancelled' } | { kind: 'error'; error: RecordError };

export interface RecorderDeps {
  mediaDevices: Pick<MediaDevices, 'getUserMedia'> | undefined;
  Recorder: typeof MediaRecorder | undefined;
  page: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
}

export interface Recording {
  stop(): void;
  cancel(): void;
  /** reject하지 않는다. 결과는 한 번만 */
  done: Promise<RecordOutcome>;
}

function permissionError(e: unknown): RecordError {
  const name = (e as { name?: unknown } | null)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  return name === 'NotFoundError' ? 'no-device' : 'failed';
}

/** 조각을 받는 간격. 첫 조각으로 마이크가 실제로 켜진 때를 안다 */
const CHUNK_MS = 100;

/** 권한을 요청하고 녹음을 시작한다. 상태는 호출마다 따로라 앞 녹음의 늦은 응답이 다음 녹음에 닿지 않는다 */
export function startRecording(
  deps: RecorderDeps,
  opts: {
    maxMs: number;
    /** 중지 요청이나 상한 뒤 끝소리를 더 받는 시간 */
    tailMs: number;
    /** 첫 조각, 그리고 중지 뒤 stop 이벤트를 기다리는 기한 */
    eventTimeoutMs: number;
    /** 첫 소리가 들어왔을 때 한 번. 이때부터 maxMs를 센다 */
    onStart?: () => void;
  },
): Recording {
  const { mediaDevices, Recorder, page } = deps;
  const chunks: Blob[] = [];
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  /** 첫 조각 기한 → 녹음 상한 → 끝소리 여유 → stop 이벤트 기한. 언제나 하나만 돈다 */
  let timer: ReturnType<typeof setTimeout> | undefined;
  let started = false;
  /** 중지를 요청했다. tailMs 뒤에 recorder를 멈춘다 */
  let ending = false;
  /** recorder.stop()을 불렀다 */
  let stopRequested = false;
  let settled = false;
  let resolveDone!: (outcome: RecordOutcome) => void;
  const done = new Promise<RecordOutcome>((resolve) => (resolveDone = resolve));

  const fail = (): void => finish({ kind: 'error', error: 'failed' });

  const setTimer = (run: () => void, ms: number): void => {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };

  /** 다른 앱·탭으로 나가면 취소한다 */
  const onVisibility = (): void => {
    if (page.hidden) cancel();
  };

  /** 타이머·recorder·마이크를 끈다. 여러 번 불러도 한 번만 한다 */
  const shutDown = (): void => {
    clearTimeout(timer);
    page.removeEventListener('visibilitychange', onVisibility);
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

  /** 끊긴 마이크의 ended 이벤트는 늦을 수 있어 직접 본다 */
  const micLost = (): boolean =>
    stream?.getTracks().some((track) => track.readyState === 'ended') ?? false;

  const stop = (): void => {
    if (settled || ending) return;
    if (!started) return cancel(); // 아직 권한이나 첫 소리를 기다리는 중
    if (micLost()) return fail(); // 부분 녹음은 버린다
    ending = true;
    setTimer(halt, opts.tailMs);
  };

  const halt = (): void => {
    if (micLost()) return fail();
    try {
      shutDown(); // 결과는 마지막 조각 뒤에 오는 stop 이벤트에서 정한다
      if (!settled) setTimer(fail, opts.eventTimeoutMs);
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
    if (page.hidden) return cancel(); // 권한 창이 화면을 가릴 수 있어 기다리는 동안의 숨김은 보지 않는다
    try {
      const created = new Recorder(granted); // 형식은 브라우저 기본값 (Chrome에서 mp4로 고정하면 짧아진다)
      created.addEventListener('dataavailable', (e) => {
        chunks.push(e.data);
        if (started || settled || e.data.size === 0) return;
        started = true;
        setTimer(stop, opts.maxMs);
        opts.onStart?.();
      });
      created.addEventListener('error', fail);
      created.addEventListener('stop', () => {
        // 요청하지 않은 종료는 마이크가 끊긴 것이다 (트랙 ended보다 먼저 올 수 있다)
        if (!stopRequested) return fail();
        // 형식을 지정하지 않으면 stop 뒤 mimeType이 빈 문자열로 돌아갈 수 있다. 조각의 형식을 먼저 쓴다
        const type = chunks.find((chunk) => chunk.type)?.type ?? created.mimeType;
        finish({ kind: 'recorded', blob: new Blob(chunks, { type }) });
      });
      for (const track of granted.getTracks()) track.addEventListener('ended', fail);
      created.start(CHUNK_MS);
      recorder = created;
      page.addEventListener('visibilitychange', onVisibility);
      setTimer(fail, opts.eventTimeoutMs);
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
