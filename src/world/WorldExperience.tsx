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
import type { DestinationPreparation, PreparedDestination } from './DestinationPreparation';
import { houseReturnSpawn, houseSpawn } from './houseLayout';

type Transition = 'idle' | 'cover' | 'reveal';
export default function WorldExperience({ active, session, onPreparing, onPrepared, onExit, onFatalError }: { active: boolean; session: MutableRefObject<WorldSession | null>; onPreparing: () => void; onPrepared: () => void; onExit: () => void; onFatalError: () => void }) {
  const params = new URLSearchParams(window.location.search);
  const requestedScene = params.get('asset-export') ?? params.get('preview');
  const devScene: SceneId = import.meta.env.DEV && (requestedScene === 'observatory' || requestedScene === 'house') ? requestedScene : 'town';
  const preview = import.meta.env.DEV ? params.get('preview') : null;
  const previewSpawn = preview === 'style-sample' ? { x: 4.4, z: -4.4 }
    : preview === 'observatory-exterior' ? { x: -7, z: -3.5 }
      : preview === 'lookout' || preview === 'lookout-entry' ? northLookout : townSpawn;
  const [nearest, setNearest] = useState<Anchor | null>(null);
  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [pageHidden, setPageHidden] = useState(() => document.hidden);
  const [initial] = useState(() => session.current ? validSession(session.current) : null);
  const [scene, setScene] = useState<SceneId>(initial?.scene ?? devScene);
  const [spawn, setSpawn] = useState<Point>(initial?.position ?? (devScene === 'town' ? previewSpawn : devScene === 'house' ? houseSpawn : observatorySpawn));
  const [spawnFacing, setSpawnFacing] = useState(initial?.facing ?? (devScene === 'house' ? Math.PI : 0));
  const [transition, setTransition] = useState<Transition>('idle');
  const [assetError, setAssetError] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);
  const [lookoutActive, setLookoutActive] = useState(false);
  const [pendingDestination, setPendingDestination] = useState<{ destination: PreparedDestination; failed: boolean } | null>(null);
  const [playerVisualState, setPlayerVisualState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const worldMain = useRef<HTMLElement>(null);
  const lookoutControls = useRef<HTMLElement>(null);
  const pendingScene = useRef<SceneId | null>(null);
  const pendingSpawn = useRef<Point>(townReturnSpawn);
  const pendingFacing = useRef(0);
  const preparation = useRef<DestinationPreparation | null>(null);
  const waiting = useRef<PreparedDestination | null>(null);
  const intent = useRef(0);
  const activeView = useRef(active);
  const waitingControls = useRef<HTMLElement>(null);
  const touchMovement = useRef<Point>({ x: 0, z: 0 });
  const controlsEnabled = active && !pageHidden && activePanel === null && transition === 'idle' && !lookoutActive && !pendingDestination && sceneReady && playerVisualState !== 'loading';
  const markSceneReady = useCallback(() => setSceneReady(true), []);
  const receivePreparation = useCallback((service: DestinationPreparation | null) => { preparation.current = service; }, []);

  useEffect(() => { if (!sceneReady) onPreparing(); }, [sceneReady, onPreparing]);

  useEffect(() => {
    if (playerVisualState === 'failed') onFatalError();
  }, [playerVisualState, onFatalError]);

  const handleNearestChange = useCallback((next: Anchor | null) => {
    setNearest((current) => current?.id === next?.id ? current : next);
  }, []);
  const beginSceneTransition = useCallback((next: SceneId) => {
    setLookoutActive(false);
    pendingScene.current = next;
    pendingSpawn.current = next === 'house' ? houseSpawn : next === 'observatory' ? observatorySpawn : scene === 'house' ? houseReturnSpawn : townReturnSpawn;
    pendingFacing.current = next === 'house' ? Math.PI : 0;
    setNearest(null);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setScene(next);
      setSceneReady(false);
      setSpawn(pendingSpawn.current); setSpawnFacing(pendingFacing.current);
      setAssetError(false);
      pendingScene.current = null;
      return;
    }
    setTransition('cover');
  }, [scene]);

  const cancelPreparation = useCallback(() => {
    intent.current++; waiting.current = null; setPendingDestination(null);
    touchMovement.current = { x: 0, z: 0 };
    requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
  }, []);
  const requestDestination = useCallback((destination: PreparedDestination) => {
    if (waiting.current) return;
    waiting.current = destination;
    const ticket = ++intent.current;
    setPendingDestination({ destination, failed: false }); setNearest(null);
    touchMovement.current = { x: 0, z: 0 };
    const work = preparation.current?.request(destination) ?? Promise.reject(new Error('Renderer not ready'));
    void work.then(() => {
      if (ticket !== intent.current || !activeView.current) return;
      waiting.current = null; setPendingDestination(null);
      if (destination === 'moon') setLookoutActive(true);
      else beginSceneTransition(destination);
    }).catch(() => {
      if (ticket === intent.current && activeView.current) setPendingDestination({ destination, failed: true });
    });
  }, [beginSceneTransition]);
  const activateAnchor = useCallback((anchor: Anchor) => {
    if (waiting.current || pendingScene.current) return;
    if (anchor.target.type === 'lookout') requestDestination('moon');
    else if (anchor.target.type === 'panel') setActivePanel(anchor.target.id);
    else if (anchor.target.id !== 'town') requestDestination(anchor.target.id);
    else beginSceneTransition('town');
  }, [requestDestination, beginSceneTransition]);

  useEffect(() => {
    if (!pendingDestination) return;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); cancelPreparation(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [pendingDestination, cancelPreparation]);
  useLayoutEffect(() => { if (pendingDestination?.destination) waitingControls.current?.focus({ preventScroll: true }); }, [pendingDestination?.destination]);

  const handleFadeEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.propertyName !== 'opacity') return;
    if (transition === 'cover') {
      const next = pendingScene.current;
      if (next) {
        setScene(next);
        setSceneReady(false);
        setSpawn(pendingSpawn.current); setSpawnFacing(pendingFacing.current);
        setAssetError(false);
        pendingScene.current = null;
      }
      setTransition('reveal');
    } else if (transition === 'reveal') {
      setTransition('idle');
    }
  };

  useLayoutEffect(() => {
    activeView.current = active;
    touchMovement.current = { x: 0, z: 0 };
    if (active) worldMain.current?.focus({ preventScroll: true });
    else {
      setActivePanel(null);
      setNearest(null);
      setLookoutActive(false);
      intent.current++; waiting.current = null; setPendingDestination(null);
      pendingScene.current = null;
      setTransition('idle');
    }
    return () => { activeView.current = false; intent.current++; };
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
      requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lookoutActive]);

  const returnToTown = () => {
    setLookoutActive(false);
    requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
  };

  const closeGuide = () => {
    setGuideOpen(false);
    requestAnimationFrame(() => worldMain.current?.focus({ preventScroll: true }));
  };

  return <>
    <main id={active ? 'main-content' : undefined} className={`world-view ${scene !== 'town' ? 'interior' : ''} ${scene === 'house' ? 'house-interior' : ''} ${guideOpen ? '' : 'guide-closed'} ${lookoutActive ? 'lookout-mode' : ''} ${!active || pageHidden || activePanel !== null ? 'world-paused' : ''}`} ref={worldMain} tabIndex={-1}>
      <WorldCanvas scene={scene} spawn={spawn} spawnFacing={spawnFacing} session={session} active={active} enabled={controlsEnabled} paused={!active || pageHidden || activePanel !== null} sceneReady={sceneReady} touchMovement={touchMovement}
        onPreparationService={receivePreparation}
        playerReady={playerVisualState === 'ready'} onPrepared={onPrepared}
        lookoutActive={lookoutActive && scene === 'town' && activePanel === null}
        onNearestChange={handleNearestChange} onOpenPanel={activateAnchor}
        onAssetError={() => { setAssetError(true); setSceneReady(true); if (!active) onFatalError(); }} onSceneReady={markSceneReady}
        onPlayerVisualState={setPlayerVisualState} onFatalError={onFatalError} />
      {playerVisualState === 'loading' && <p className="asset-loading" role="status">Loading Link… Movement will be ready shortly.</p>}
      {!sceneReady && !lookoutActive && <p className="asset-loading scene-loading" role="status">Loading {scene === 'town' ? 'the town' : scene === 'house' ? 'the house' : 'the observatory'}…</p>}
      {playerVisualState === 'failed' && <p className="asset-loading" role="status">Link could not load. A simple character is ready to explore.</p>}
      {pendingDestination && <section ref={waitingControls} tabIndex={-1} className="destination-pending" aria-label="Preparing destination">
        <p role="status">{pendingDestination.failed
          ? `The ${pendingDestination.destination === 'moon' ? 'lookout' : pendingDestination.destination} could not be prepared.`
          : `Preparing the ${pendingDestination.destination === 'moon' ? 'lookout' : pendingDestination.destination}…`}</p>
        {pendingDestination.failed && <button type="button" onClick={() => {
          const destination = waiting.current;
          waiting.current = null;
          if (destination) requestDestination(destination);
        }}>Try again</button>}
        <button type="button" onClick={cancelPreparation}>Cancel <span aria-hidden="true">· Esc</span></button>
      </section>}
      {lookoutActive ? <section ref={lookoutControls} className="lookout-controls" aria-label="Moon lookout" tabIndex={-1}>
        <p className="eyebrow">Northern lookout</p>
        <button type="button" onClick={returnToTown}>Return to town <span aria-hidden="true">· Esc</span></button>
        <p className="lookout-credit">Moon model by <a href="https://sketchfab.com/3d-models/the-legend-of-zelda-majoras-mask-3d-moon-062f9773cb5b43338a60780e1e61c4bc" target="_blank" rel="noopener noreferrer">Warrior364</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>
      </section> : guideOpen && !pendingDestination ? <div className="world-overlay" id="town-guide">
        <button type="button" className="world-guide-close" onClick={closeGuide} aria-label="Close town guide">×</button>
        <p className="eyebrow">{portfolio.worldIntro[scene].eyebrow}</p>
        {portfolio.worldIntro[scene].title && <h1>{portfolio.worldIntro[scene].title}</h1>}
        <p className="keyboard-guide">{portfolio.worldIntro[scene].description} Hold Shift to sprint.</p>
        <p className="touch-guide">Drag the joystick to walk. Tap Interact when an interaction prompt appears.</p>
        {assetError && <p role="status">Scene detail failed to load. Landmarks and interactions remain available.</p>}
        <button type="button" className="primary-button" onClick={onExit}>View portfolio</button>
      </div> : null}
      {controlsEnabled && <><Hud nearest={nearest} /><TouchControls movement={touchMovement} nearest={nearest} onInteract={activateAnchor} /></>}
      <div className={`scene-fade ${transition}`} aria-hidden="true" onTransitionEnd={handleFadeEnd} />
    </main>
    <ProjectDialog panel={activePanel} onDismiss={() => setActivePanel(null)} />
  </>;
}
