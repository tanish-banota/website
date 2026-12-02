import { useEffect } from 'react';
import type { MutableRefObject, PointerEvent } from 'react';
import type { Anchor } from '../world/interactions';
import type { HeldKeys } from '../world/useInput';

type Direction = keyof HeldKeys;

const directions: { direction: Direction; symbol: string; label: string }[] = [
  { direction: 'up', symbol: '↑', label: 'Move up' },
  { direction: 'left', symbol: '←', label: 'Move left' },
  { direction: 'down', symbol: '↓', label: 'Move down' },
  { direction: 'right', symbol: '→', label: 'Move right' },
];

export function TouchControls({ held, nearest, onInteract }: {
  held: MutableRefObject<HeldKeys>;
  nearest: Anchor | null;
  onInteract: (anchor: Anchor) => void;
}) {
  useEffect(() => {
    const clear = () => {
      held.current.up = false;
      held.current.down = false;
      held.current.left = false;
      held.current.right = false;
    };
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
      clear();
    };
  }, [held]);

  const press = (event: PointerEvent<HTMLButtonElement>, direction: Direction) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current[direction] = true;
  };
  const release = (direction: Direction) => { held.current[direction] = false; };

  return <div className="touch-controls">
    <div className="touch-pad">
      {directions.map(({ direction, symbol, label }) => <button key={direction} type="button"
        className={`touch-direction touch-${direction}`} aria-label={label}
        onPointerDown={(event) => press(event, direction)}
        onPointerUp={() => release(direction)}
        onPointerCancel={() => release(direction)}
        onLostPointerCapture={() => release(direction)}>{symbol}</button>)}
    </div>
    <button type="button" className="touch-interact" disabled={!nearest}
      onClick={() => { if (nearest) onInteract(nearest); }}>Interact</button>
  </div>;
}
