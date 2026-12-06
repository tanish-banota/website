let media: MediaQueryList | null = null;
let reduced = false;
const listeners = new Set<(value: boolean) => void>();

function changed(event: MediaQueryListEvent) {
  reduced = event.matches;
  for (const listener of listeners) listener(reduced);
}

export function prefersReducedMotion() {
  return reduced;
}

export function subscribeReducedMotion(listener: (value: boolean) => void) {
  if (!media) {
    media = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduced = media.matches;
    media.addEventListener('change', changed);
  }
  listeners.add(listener);
  listener(reduced);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && media) {
      media.removeEventListener('change', changed);
      media = null;
    }
  };
}
