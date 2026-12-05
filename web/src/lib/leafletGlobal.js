// Leaflet-plugins (markercluster) verwachten een globale "L". Dit bestand eerst importeren.
import L from 'leaflet';

if (typeof window !== 'undefined' && !window.L) window.L = L;
export default L;
