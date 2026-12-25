// Welke taal je ziet. Staat vast voordat de app laadt (web/index.html); wisselen gaat via setlang.js en laadt opnieuw.
// Alle teksten staan in het Nederlands in de code. De Engelse versie staat in web/src/i18n/en.json en wordt er bij het bouwen naast gezet (scripts/i18n-babel.mjs).
export const lang = typeof window !== 'undefined' && window.__tickLang === 'en' ? 'en' : 'nl';
// Het teken voor cijfers achter de komma
export const DEC = lang === 'en' ? '.' : ',';
