// Van taal wisselen: eerst bewaren, dan opnieuw laden (de server zet de taal in de pagina)
import { storeGet, storePut } from './api.js';
export async function setLang(l) {
  const s = (await storeGet('settings')) || {};
  await storePut('settings', { ...s, lang: l });
  try { sessionStorage.setItem('tick.lang', l); } catch { /* geen opslag */ }
  window.location.reload();
}
