// Animatie-hulpjes: vloeiende overgangen bij het wisselen van game of thema, en respect voor "minder beweging".
import { flushSync } from 'react-dom';

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Laat de browser de oude en nieuwe weergave in elkaar overvloeien (View Transitions). Valt stil terug als dat niet kan.
export function withTransition(fn) {
  if (typeof document === 'undefined' || !document.startViewTransition || reducedMotion() || document.hidden) return fn();
  try {
    document.startViewTransition(() => flushSync(fn));
  } catch {
    fn();
  }
}
