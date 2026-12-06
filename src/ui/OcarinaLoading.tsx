import { useCallback, useEffect, useRef, useState } from 'react';
import { advanceMelody, melody, type NoteKey } from '../townEntry';
import { playOcarina, pauseOcarina } from '../ocarinaAudio';

const arrows = { ArrowRight: '→', ArrowUp: '↑', ArrowLeft: '←' };
export function OcarinaLoading({ ready, failed, muted, onMute, onEnter, onRetry, leaving }: {
  ready: boolean; failed: boolean; muted: boolean; onMute: () => void;
  onEnter: () => void; onRetry: () => void; leaving: boolean;
}) {
  const [progress, setProgress] = useState(0);
  const [wrong, setWrong] = useState(false);
  const progressRef = useRef(0);
  const root = useRef<HTMLElement>(null);
  const play = useCallback((key: NoteKey) => {
    if (leaving) return;
    if (!muted) void playOcarina(key);
    const previous = progressRef.current;
    const next = advanceMelody(previous, key);
    setWrong(next === 0);
    progressRef.current = next;
    setProgress(next);
    if (next === melody.length && previous < melody.length) onEnter();
  }, [muted, onEnter, leaving]);

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    return pauseOcarina;
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,a,[contenteditable],button:not(.ocarina-note)')) return;
      if (!melody.includes(event.key as NoteKey)) return;
      event.preventDefault();
      if (!event.repeat) play(event.key as NoteKey);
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
  }, [play]);
  useEffect(() => { if (muted || leaving) pauseOcarina(); }, [muted, leaving]);

  const status = failed ? 'The town could not load. Try again or view the portfolio.'
    : progress === melody.length && !ready ? 'Melody complete — preparing the town…'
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
        aria-current={index === progress ? 'step' : undefined} onClick={() => play(note)}>{arrows[note]}</button>)}
    </fieldset>
    <p className="ocarina-help">{wrong ? 'Try again from the first note.' : 'Use ← ↑ → to play · Follow the highlighted note'}</p>
    <div className="ocarina-entry">
      <p role="status" aria-live="polite">{status}</p>
      {failed ? <button type="button" onClick={onRetry}>Try again</button>
        : <button type="button" disabled={!ready || leaving} onClick={onEnter}>Enter town</button>}
    </div>
    {failed && <button type="button" className="ocarina-reload" onClick={() => window.location.reload()}>Reload page</button>}
    <button type="button" className="ocarina-mute" aria-label={muted ? 'Unmute ocarina' : 'Mute ocarina'} aria-pressed={muted} onClick={onMute}>♪ &nbsp; Sound {muted ? 'off' : 'on'}</button>
    <p className="ocarina-footnote">You can enter as soon as the town is ready.</p>
  </main>;
}
