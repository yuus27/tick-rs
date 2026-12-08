// Kleine, testbare hulpjes voor de desktop-app (zonder Electron zelf).
import path from 'node:path';

// Hoort deze URL bij tick. zelf? Vergelijk de echte origin: een prefix-check laat
// http://localhost:5180@evil.com/ door, en daarvan is de host evil.com.
export function isAppUrl(url, base) {
  try { return new URL(url).origin === new URL(base).origin; } catch { return false; }
}

// Welke map mag "Back-upmap openen" openen? Alleen de eigen back-upmap of de map die je in
// Instellingen hebt gekozen; nooit een willekeurig pad dat de pagina meestuurt.
export function backupDirFor(which, { dataDir, configuredDir }) {
  const own = path.join(dataDir, 'backups');
  if (!which || typeof which !== 'string') return own;
  const want = path.resolve(which);
  if (want === path.resolve(own)) return own;
  if (configuredDir && want === path.resolve(configuredDir)) return path.resolve(configuredDir);
  return own;
}
