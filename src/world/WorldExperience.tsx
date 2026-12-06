import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { portfolio } from '../data/portfolio';
import { Hud } from '../ui/Hud';
import { ProjectDialog } from '../ui/ProjectDialog';
import { TouchControls } from '../ui/TouchControls';
import { WorldCanvas } from './WorldCanvas';
import { northLookout, observatorySpawn, townReturnSpawn, townSpawn } from './collision';
import type { Point } from './collision';
import type { Anchor, PanelId, SceneId } from './interactions';
import type { MutableRefObject } from 'react';
import { validSession, type WorldSession } from './worldSession';

type Transition = 'idle' | 'cover' | 'reveal';
const guideDismissedKey = 'twilight-town-guide-dismissed';

function guideWasDismissed() {
  try {
    return window.localStorage.getItem(guideDismissedKey) === 'true';
  } catch {
    return false;
  }
}

export default function WorldExperience({ active, session, onPreparing, onPrepared, onExit, onFatalError }: { active: boolean; session: MutableRefObject<WorldSession | null>; onPreparing: () => void; onPrepared: () => void; onExit: () => void; onFatalError: () => void }) {
  const params = new URLSearchParams(window.location.search);
  const devScene = import.meta.env.DEV && (params.get('asset-export') === 'observatory' || params.get('preview') === 'observatory')
    ? 'observatory' : 'town';
  const preview = import.meta.env.DEV ? params.get('preview') : null;
  const previewSpawn = preview === 'style-sample' ? { x: 4.4, z: -4.4 }
    : preview === 'observatory-exterior' ? { x: -7, z: -3.5 }
      : preview === 'lookout' || preview === 'lookout-entry' ? northLookout : townSpawn;
  const [nearest, setNearest] = useState<Anchor | null>(null);
  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [pageHidden, setPageHidden] = useState(() => document.hidden);
  const [initial] = useState(() => session.current ? validSession(session.current) : null);
  const [scene, setScene] = useState<SceneId>(initial?.scene ?? devScene);
  const [spawn, setSpawn] = useState<Point>(initial?.position ?? (devScene === 'town' ? previewSpawn : observatorySpawn));
  const [transition, setTransition] = useState<Transition>('idle');
  const [assetError, setAssetError] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [guideOpen, setGuideOpen] = useState(() => !guideWasDismissed());
  const [lookoutActive, setLookoutActive] = useState(false);
  const [moonAssetFailed, setMoonAssetFailed] = useState(false);
  const [moonLoading, setMoonLoading] = useState(false);
  const [playerVisualState, setPlayerVisualState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const worldMain = useRef<HTMLElement>(null);
  const lookoutControls = useRef<HTMLElement>(null);
  const pendingScene = useRef<SceneId | null>(null);
  const touchMovement = useRef<Point>({ x: 0, z: 0 });
  const controlsEnabled = active && !pageHidden && activePanel === null && transition === 'idle' && !lookoutActive && sceneReady && playerVisualState !== 'loading';
  const markSceneReady = useCallback(() => setSceneReady(true), []);
  const markMoonReady = useCallback(() => setMoonLoading(false), []);

  useEffect(() => { if (!sceneReady) onPreparing(); }, [sceneReady, onPreparing]);

  useEffect(() => {
    if (playerVisualState === 'failed') onFatalError();
  }, [playerVisualState, onFatalError]);

  const handleNearestChange = useCallback((next: Anchor | null) => {
    setNearest((current) => current?.id === next?.id ? current : next);
  }, []);
  const activateAnchor = useCallback((anchor: Anchor) => {
    if (anchor.target.type === 'lookout') {
      setNearest(null);
      setMoonAssetFailed(false);
      setMoonLoading(true);
      setLookoutActive(true);
      return;
    }
    if (anchor.target.type === 'panel') {
      setActivePanel(anchor.target.id);
      return;
    }
    const next = anchor.target.id;
    setLookoutActive(false);
    pendingScene.current = next;
    setNearest(null);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setScene(next);
      setSceneReady(false);
      setSpawn(next === 'town' ? townReturnSpawn : observatorySpawn);
      setAssetError(false);
      pendingScene.current = null;
      return;
    }
    setTransition('cover');
  }, []);

  const handleFadeEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.propertyName !== 'opacity') return;
    if (transition === 'cover') {
      const next = pendingScene.current;
      if (next) {
        setScene(next);
        setSceneReady(false);
        setSpawn(next === 'town' ? townReturnSpawn : observatorySpawn);
        setAssetError(false);
        pendingScene.current = null;
      }
      setTransition('reveal');
    } else if (transition === 'reveal') {
      setTransition('idle');
    }
  };

  useLayoutEffect(() => {
    touchMovement.current = { x: 0, z: 0 };
    if (active) worldMain.current?.focus({ preventScroll: true });
    else {
      setActivePanel(null);
      setNearest(null);
      setLookoutActive(false);
      setMoonLoading(false);
      pendingScene.current = null;
      setTransition('idle');
    }
  }, [active]);

  useEffect(() => {
    const updateVisibility = () => {
      touchMovement.current = { x: 0, z: 0 };
      setPageHidden(document.hidden);
    };
    const onBlur = () => {
      touchMovement.current = { x: 0, z: 0 };
      setPageHidden(true);
    };
    document.addEventListener('visibilitychange', updateVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', updateVisibility);
    return () => {
      document.removeEventListener('visibilitychange', updateVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (activePanel !== null) touchMovement.current = { x: 0, z: 0 };
  }, [activePanel]);

  useEffect(() => {
    if (!lookoutActive) return;
    lookoutControls.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setLookoutActive(false);
      setMoonLoading(false);
      requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lookoutActive]);

  const returnToTown = () => {
    setLookoutActive(false);
    setMoonLoading(false);
    requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
  };

  const closeGuide = () => {
    setGuideOpen(false);
    try {
      window.localStorage.setItem(guideDismissedKey, 'true');
    } catch {
      // Keep the current view usable when storage is unavailable.
    }
    requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
  };
  const showGuide = () => {
    setGuideOpen(true);
    requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
  };

  return <>
    <main id={active ? 'main-content' : undefined} className={`world-view ${scene === 'observatory' ? 'interior' : ''} ${guideOpen ? '' : 'guide-closed'} ${lookoutActive ? 'lookout-mode' : ''} ${!active || pageHidden || activePanel !== null ? 'world-paused' : ''}`} ref={worldMain} tabIndex={-1}>
      <WorldCanvas scene={scene} spawn={spawn} session={session} active={active} enabled={controlsEnabled} paused={!active || pageHidden || activePanel !== null} sceneReady={sceneReady} touchMovement={touchMovement}
        playerReady={playerVisualState === 'ready'} onPrepared={onPrepared}
        lookoutActive={lookoutActive && scene === 'town' && activePanel === null}
        onNearestChange={handleNearestChange} onOpenPanel={activateAnchor}
        onAssetError={() => { setAssetError(true); setSceneReady(true); if (!active) onFatalError(); }} onSceneReady={markSceneReady}
        onMoonAssetError={() => { setMoonAssetFailed(true); setMoonLoading(false); }}
        onMoonReady={markMoonReady} onPlayerVisualState={setPlayerVisualState} onFatalError={onFatalError} />
      {playerVisualState === 'loading' && <p className="asset-loading" role="status">Loading Link… Movement will be ready shortly.</p>}
      {!sceneReady && !lookoutActive && <p className="asset-loading scene-loading" role="status">Loading {scene === 'town' ? 'the town' : 'the observatory'}…</p>}
      {playerVisualState === 'failed' && <p className="asset-loading" role="status">Link could not load. A simple character is ready to explore.</p>}
      {lookoutActive && moonLoading && <p className="asset-loading moon-loading" role="status">Loading the moon… You can return to town at any time.</p>}
      {lookoutActive ? <section ref={lookoutControls} className="lookout-controls" aria-label="Moon lookout" tabIndex={-1}>
        <p className="eyebrow">Northern lookout</p>
        <button type="button" onClick={returnToTown}>Return to town <span aria-hidden="true">· Esc</span></button>
        {moonAssetFailed ? <p className="lookout-credit" role="status">Moon detail could not load; showing a simple fallback.</p>
          : <p className="lookout-credit">Moon model by <a href="https://sketchfab.com/3d-models/the-legend-of-zelda-majoras-mask-3d-moon-062f9773cb5b43338a60780e1e61c4bc" target="_blank" rel="noopener noreferrer">Warrior364</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>}
      </section> : guideOpen ? <div className="world-overlay" id="town-guide">
        <button type="button" className="world-guide-close" onClick={closeGuide} aria-label="Close town guide">×</button>
        <p className="eyebrow">{portfolio.worldIntro[scene].eyebrow}</p>
        <h1>{portfolio.worldIntro[scene].title}</h1>
        <p className="keyboard-guide">{portfolio.worldIntro[scene].description} Hold Shift to sprint.</p>
        <p className="touch-guide">Drag the joystick to walk. Tap Interact near {scene === 'town' ? 'a landmark' : 'the telescope or door'}.</p>
        {assetError && <p role="status">Scene detail failed to load. Landmarks and interactions remain available.</p>}
        <button type="button" className="primary-button" onClick={onExit}>View portfolio</button>
      </div> : <button type="button" className="world-guide-reopen" onClick={showGuide}>Show town guide</button>}
      {controlsEnabled && <><Hud nearest={nearest} /><TouchControls movement={touchMovement} nearest={nearest} onInteract={activateAnchor} /></>}
      <div className={`scene-fade ${transition}`} aria-hidden="true" onTransitionEnd={handleFadeEnd} />
    </main>
    <ProjectDialog panel={activePanel} onDismiss={() => setActivePanel(null)} />
  </>;
}
