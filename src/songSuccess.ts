// Unmodified OoT track 43 from ENLS's library; provenance in README.md.
export const songSuccessFile = 'audio/song-of-time-success.ogg';
export const songSuccessDurationMs = 10_913;
export const songSuccessDeadlineMs = songSuccessDurationMs + 4_000;

// Separate from the arrow-note synthesizer. The caller starts this from the
// completing gesture, never from an effect (including StrictMode replays).
export function startSongSuccess(audio: HTMLAudioElement, muted: boolean, onComplete: () => void) {
  let cancelled = false;
  let finished = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
  const started = performance.now();
  audio.muted = muted;
  audio.loop = false;

  const release = () => {
    audio.removeEventListener('ended', finish);
    audio.removeEventListener('error', fallback);
    clearTimeout(deadline);
    clearTimeout(fallbackTimer);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  };
  function finish() {
    if (cancelled || finished) return;
    finished = true;
    release();
    onComplete();
  }
  function fallback() {
    if (cancelled || finished || fallbackTimer !== undefined) return;
    audio.pause();
    // An unavailable recording still gets the full visual success duration.
    fallbackTimer = setTimeout(finish, Math.max(0, songSuccessDurationMs - (performance.now() - started)));
  }
  const deadline = setTimeout(finish, songSuccessDeadlineMs);
  audio.addEventListener('ended', finish);
  audio.addEventListener('error', fallback);
  try { void audio.play().catch(fallback); } catch { fallback(); }

  return {
    setMuted(value: boolean) { audio.muted = value; },
    cancel() {
      if (cancelled || finished) return;
      cancelled = true;
      release();
    },
  };
}
