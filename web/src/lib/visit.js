// Vorige bezoek: heropen je tick. binnen vier uur, dan blijft het vergelijkpunt staan
export const sinceAtOf = (s, now = Date.now()) => (!s?.lastVisit ? null : now - s.lastVisit > 4 * 3600e3 || !s.sinceAt ? s.lastVisit : s.sinceAt);
