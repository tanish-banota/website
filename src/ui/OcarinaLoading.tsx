import { useCallback, useEffect, useRef, useState } from 'react';
import { advanceMelody, melody, type NoteKey } from '../townEntry';
import { playOcarina, pauseOcarina } from '../ocarinaAudio';
import { songSuccessFile, startSongSuccess } from '../songSuccess';

function NoteArrow({ note }: { note: NoteKey }) {
  const rotation = note === 'ArrowUp' ? -90 : note === 'ArrowLeft' ? 180 : 0;
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M6 12h12m-6-6 6 6-6 6" transform={`rotate(${rotation} 12 12)`} />
  </svg>;
}
const touchNotes: NoteKey[] = ['ArrowLeft', 'ArrowUp', 'ArrowRight'];
export function OcarinaLoading({ ready, failed, muted, onMute, onEnter, onRetry, leaving }: {
  ready: boolean; failed: boolean; muted: boolean; onMute: () => void;
  onEnter: () => void; onRetry: () => void; leaving: boolean;
}) {
  const [progress, setProgress] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [success, setSuccess] = useState<'idle' | 'playing' | 'complete'>('idle');
  const successPlayback = useRef<ReturnType<typeof startSongSuccess> | null>(null);
  const progressRef = useRef(0);
  const root = useRef<HTMLElement>(null);
  const play = useCallback((key: NoteKey) => {
    if (leaving || progressRef.current === melody.length) return;
    if (!muted) void playOcarina(key);
    const previous = progressRef.current;
    const next = advanceMelody(previous, key);
    setWrong(next === 0);
    progressRef.current = next;
    setProgress(next);
    if (next === melody.length && previous < melody.length) {
      setSuccess('playing');
      const audio = new Audio();
      audio.preload = 'none';
      audio.src = `${import.meta.env.BASE_URL}${songSuccessFile}`;
      successPlayback.current = startSongSuccess(audio, muted, () => {
        successPlayback.current = null;
        setSuccess('complete');
        onEnter();
      });
    }
  }, [muted, onEnter, leaving]);

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    return () => { pauseOcarina(); successPlayback.current?.cancel(); };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (leaving || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,a,[contenteditable],button:not(.ocarina-note):not(.ocarina-key):not(.ocarina-mute)')) return;
      if (!melody.includes(event.key as NoteKey)) return;
      event.preventDefault();
      if (event.repeat) return;
      // Arrow keys resume the instrument after using its controls. Keep normal
      // button focus for Tab/Space/Enter until the visitor chooses to play.
      root.current?.focus({ preventScroll: true });
      play(event.key as NoteKey);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', pauseOcarina);
    const onVisibility = () => { if (document.hidden) pauseOcarina(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', pauseOcarina);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [play, leaving]);
  useEffect(() => { if (muted || leaving) pauseOcarina(); }, [muted, leaving]);
  useEffect(() => { successPlayback.current?.setMuted(muted); }, [muted]);
  useEffect(() => { if (leaving) successPlayback.current?.cancel(); }, [leaving]);

  const enter = () => {
    successPlayback.current?.cancel();
    successPlayback.current = null;
    onEnter();
  };

  const status = failed ? 'The town could not load. Try again or view the portfolio.'
    : success === 'playing' ? 'You played the Song of Time!'
      : success === 'complete' && !ready ? 'Preparing the town…'
      : ready ? 'The town is ready. Enter whenever you like.' : 'Preparing the town…';
  return <main id={leaving ? undefined : 'main-content'} tabIndex={-1} ref={root} inert={leaving} aria-hidden={leaving} className={`ocarina-loading ${leaving ? 'departing' : ''}`} aria-labelledby="ocarina-title">
    <div className="ocarina-heading">
      <p className="eyebrow">A moment before the adventure</p>
      <h1 id="ocarina-title">Song of Time</h1>
      <p>Play a melody while the town loads.</p>
    </div>
    <img className="ocarina-art" src={`${import.meta.env.BASE_URL}images/ocarina-of-time.png`} alt="The blue Ocarina of Time" width="350" height="300" />
    <fieldset className={`ocarina-staff ${wrong ? 'missed' : ''}`} aria-label="Song of Time: right, up, left, right, up, left">
      <span className="staff-clef" aria-hidden="true">♪</span>
      {melody.map((note, index) =>
        // biome-ignore lint/suspicious/noArrayIndexKey: Fixed six musical slots never reorder.
        <button key={index} type="button"
        className={`ocarina-note ${index < progress ? 'complete' : index === progress ? 'next' : ''}`}
        aria-label={`Note ${index + 1}: ${note.slice(5)}${index < progress ? ', completed' : index === progress ? ', next' : ''}`}
        aria-current={index === progress ? 'step' : undefined} onClick={() => play(note)}><NoteArrow note={note} /></button>)}
    </fieldset>
    <p className="ocarina-help">{success !== 'idle' ? 'Song complete · All six notes played' : wrong ? 'Try again from the first note.' : <>
      <span className="ocarina-keyboard-help">Use ← ↑ → to play · Follow the highlighted note</span>
      <span className="ocarina-touch-help">Tap the controls below · Follow the highlighted note</span>
    </>}</p>
    <fieldset className="ocarina-touch-keys" aria-label="Play ocarina notes">
      {touchNotes.map((note) => <button key={note} type="button" className="ocarina-key" aria-label={`Play ${note.slice(5).toLowerCase()} note`}
        disabled={success !== 'idle' || leaving} onClick={() => play(note)}><NoteArrow note={note} /></button>)}
    </fieldset>
    <div className="ocarina-entry">
      <p role="status" aria-live="polite">{status}</p>
      {failed ? <button type="button" onClick={onRetry}>Try again</button>
        : <button type="button" disabled={!ready || leaving} onClick={enter}>Enter town</button>}
    </div>
    {failed && <button type="button" className="ocarina-reload" onClick={() => window.location.reload()}>Reload page</button>}
    <button type="button" className="ocarina-mute" aria-label={muted ? 'Unmute ocarina' : 'Mute ocarina'} aria-pressed={muted} onClick={onMute}>♪ &nbsp; Sound {muted ? 'off' : 'on'}</button>
    <p className="ocarina-footnote">You can enter as soon as the town is ready.</p>
  </main>;
}
