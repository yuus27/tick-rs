// De plek die een pagina zelf kiest (het Overzicht bij een ander idee, een quest met zijn eigen plaatje).
// Zonder keuze geldt de plek die bij de pagina hoort (world.js: routeScene).
import { useEffect, useSyncExternalStore } from 'react';

let current = null;
const subs = new Set();
const set = (s) => { if (s?.key === current?.key) return; current = s; subs.forEach((f) => f()); };
export const useSceneOverride = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => current);
export function useScene(scene) {
  useEffect(() => { set(scene || null); }, [scene?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => set(null), []);
}
