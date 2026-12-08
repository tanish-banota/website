import { lazy, Suspense, useCallback, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { portfolio } from './data/portfolio';
import { Portfolio } from './ui/Portfolio';
import { WorldErrorBoundary } from './WorldErrorBoundary';
import { OcarinaLoading } from './ui/OcarinaLoading';
import { initialEntry, townEntry } from './townEntry';
import type { WorldSession } from './world/worldSession';

const WorldExperience = lazy(() => import('./world/WorldExperience'));
type View = 'portfolio' | 'world';

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function ViewSwitch({ isWorld, onPortfolio, onExplore }: { isWorld: boolean; onPortfolio: () => void; onExplore: () => void }) {
  return <div className="view-switch">
    <button type="button" aria-pressed={!isWorld} onClick={onPortfolio}>View portfolio</button>
    <button type="button" aria-pressed={isWorld} onClick={onExplore}>Explore town</button>
  </div>;
}

export default function App() {
  // Prefer desktop controls on hybrid laptops, even when touch is primary.
  const [touchInput, setTouchInput] = useState(() => window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches);
  const keyboardUsed = useRef(false);
  useLayoutEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)');
    const fine = window.matchMedia('(any-pointer: fine)');
    const updateInput = () => setTouchInput(coarse.matches && !fine.matches && !keyboardUsed.current);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      keyboardUsed.current = true;
      setTouchInput(false);
    };
    updateInput();
    coarse.addEventListener('change', updateInput);
    fine.addEventListener('change', updateInput);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      coarse.removeEventListener('change', updateInput);
      fine.removeEventListener('change', updateInput);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);
  const [view, setView] = useState<View>(() => new URLSearchParams(window.location.search).get('view') === 'portfolio' ? 'portfolio' : 'world');
  const [worldFailed, setWorldFailed] = useState(() => !webglAvailable());
  const [started, setStarted] = useState(view === 'world');
  const [entry, dispatch] = useReducer(townEntry, initialEntry);
  const [muted, setMuted] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const hasEntered = useRef(false);
  // App owns the player snapshot throughout navigation in the current page.
  const session = useRef<WorldSession | null>(null);
  const focusPortfolio = useRef(false);
  const isWorld = view === 'world';
  const playable = isWorld && entry.entered && !worldFailed;
  const markReady = useCallback(() => dispatch('ready'), []);
  const markPreparing = useCallback(() => dispatch('loading'), []);
  const markFailed = useCallback(() => setWorldFailed(true), []);
  const requestEntry = useCallback(() => dispatch('request'), []);

  useLayoutEffect(() => {
    if (!playable) { setRevealing(false); return; }
    if (hasEntered.current) return;
    hasEntered.current = true;
    setRevealing(true);
    const timer = window.setTimeout(() => setRevealing(false), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450);
    return () => window.clearTimeout(timer);
  }, [playable]);

  const showPortfolio = () => {
    focusPortfolio.current = true;
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'portfolio');
    window.history.replaceState(null, '', url);
    setView('portfolio');
    dispatch('leave');
  };
  const explore = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('view');
    window.history.replaceState(null, '', url);
    setStarted(true);
    if (view === 'portfolio') hasEntered.current = entry.ready;
    if (entry.ready) {
      dispatch('request');
    }
    setView('world');
  };
  const retry = () => {
    window.location.reload();
  };

  useLayoutEffect(() => {
    if (view !== 'portfolio' || !focusPortfolio.current) return;
    focusPortfolio.current = false;
    document.getElementById('main-content')?.focus({ preventScroll: true });
    const target = decodeURIComponent(window.location.hash.slice(1));
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [view]);

  return <div className={`site-shell ${isWorld ? 'world-mode' : ''}`} data-input-mode={touchInput ? 'touch' : 'keyboard'}>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    {!isWorld ? <header className="site-header">
        <a className="brand" href="#about" onClick={showPortfolio} aria-label={`${portfolio.name}, portfolio home`}>
          <span className="brand-mark" aria-hidden="true">✦</span>
          <span>{portfolio.name}</span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#about" onClick={showPortfolio}>About</a>
          <a href="#projects" onClick={showPortfolio}>Projects</a>
          <a href="#experience" onClick={showPortfolio}>Experience</a>
          <a href="#contact" onClick={showPortfolio}>Contact</a>
        </nav>
      <div className="view-control">
        <ViewSwitch isWorld={isWorld} onPortfolio={showPortfolio} onExplore={explore} />
        <span className="explore-note">Explore with a keyboard or touch controls.</span>
      </div>
    </header> : <div className="world-view-switch">
      <ViewSwitch isWorld={isWorld} onPortfolio={showPortfolio} onExplore={explore} />
    </div>}
    {started && !worldFailed && <div className={`world-host ${playable ? '' : 'world-inactive'}`} data-ready={entry.ready} inert={!playable || revealing} aria-hidden={!playable || revealing}>
      <WorldErrorBoundary fallback={null} onError={markFailed}>
        <Suspense fallback={null}>
          <WorldExperience active={playable && !revealing} session={session} onPreparing={markPreparing} onPrepared={markReady} onExit={showPortfolio} onFatalError={markFailed} />
        </Suspense>
      </WorldErrorBoundary>
    </div>}
    {isWorld && (!entry.entered || worldFailed || revealing) && <OcarinaLoading ready={entry.ready} failed={worldFailed}
      muted={muted} onMute={() => setMuted((value) => !value)} onEnter={requestEntry} onRetry={retry} leaving={playable} />}
    {!isWorld && <Portfolio />}
  </div>;
}
