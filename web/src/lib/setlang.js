// Van taal wisselen: eerst bewaren, dan opnieuw laden (de server zet de taal in de pagina)
import { storeChange } from './sync.js';
export async function setLang(l) {
  await storeChange('settings', (s) => ({ ...(s || {}), lang: l }));
  try { sessionStorage.setItem('tick.lang', l); } catch { /* geen opslag */ }
  window.location.reload();
}
