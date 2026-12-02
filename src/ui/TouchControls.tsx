import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject, PointerEvent } from 'react';
import type { Point } from '../world/collision';
import type { Anchor } from '../world/interactions';

export function TouchControls({ movement, nearest, onInteract }: {
  movement: MutableRefObject<Point>;
  nearest: Anchor | null;
  onInteract: (anchor: Anchor) => void;
}) {
  const activePointer = useRef<number | null>(null);
  const [thumb, setThumb] = useState({ x: 0, y: 0 });

  const reset = useCallback(() => {
    activePointer.current = null;
    movement.current = { x: 0, z: 0 };
    setThumb({ x: 0, y: 0 });
  }, [movement]);

  useEffect(() => {
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
      reset();
    };
  }, [reset]);

  const update = (event: PointerEvent<HTMLButtonElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.hypot(dx, dy);
    const travel = bounds.width * 0.29;
    const clamped = Math.min(distance, travel);
    const factor = distance ? clamped / distance : 0;
    setThumb({ x: dx * factor, y: dy * factor });
    const strength = Math.max(0, (clamped / travel - 0.12) / 0.88);
    movement.current = distance ? { x: dx / distance * strength, z: dy / distance * strength } : { x: 0, z: 0 };
  };

  const start = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointer.current !== null) return;
    event.preventDefault();
    activePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    update(event);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointer.current === event.pointerId) update(event);
  };
  const stop = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointer.current === event.pointerId) reset();
  };

  return <div className="touch-controls">
    <button type="button" className="touch-joystick" aria-label="Move with joystick"
      onPointerDown={start} onPointerMove={move} onPointerUp={stop}
      onPointerCancel={stop} onLostPointerCapture={stop}>
      <span className="touch-joystick-ring" aria-hidden="true" />
      <span className="touch-joystick-thumb" style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }} aria-hidden="true" />
    </button>
    <button type="button" className="touch-interact" disabled={!nearest}
      onClick={() => { if (nearest) onInteract(nearest); }}>Interact</button>
  </div>;
}
