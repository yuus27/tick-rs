// "Jouw route" in de skill guides: welke koppen van een wiki-trainingspagina level-stappen zijn.
const strip = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim();
export const OPEN_END = 999;

// "Levels 30–40" → [30, 40]; "Level 70+" / "Level 70 onwards" → [70, open]; "Level 85" → [85, 85]
export function parseRange(line) {
  const t = strip(line);
  const m = t.match(/(\d{1,3})\s*(?:[-–—]|to|tot)\s*(\d{1,3})/i);
  if (m) { const a = +m[1], b = +m[2]; if (a >= 1 && b <= 126 && b >= a) return [a, b]; }
  const open = t.match(/^\s*levels?\s*(\d{1,3})\s*(?:\+|onwards|and (?:up|above|higher)|or higher)/i);
  if (open && +open[1] >= 1 && +open[1] <= 126) return [+open[1], OPEN_END];
  const s = t.match(/^\s*(?:level\s*)?(\d{1,3})\s*\+?\s*$/i) || t.match(/^\s*levels?\s*(\d{1,3})\b/i);
  if (s && +s[1] >= 1 && +s[1] <= 126) return /\+\s*$/.test(t) ? [+s[1], OPEN_END] : [+s[1], +s[1]];
  return null;
}

// Wiki-pagina's hebben vaak meerdere lijstjes met levels (gear per tier, rituelen, uitrusting...).
// De route is de grootste groep level-koppen onder dezelfde ouder; de rest zijn "andere routes".
export function routeGroups(sections) {
  const secs = (sections || []).map((s) => ({ ...s, range: parseRange(s.line), text: strip(s.line) }));
  const groups = new Map();
  for (const s of secs) {
    if (!s.range) continue;
    const num = String(s.number || '');
    const parent = num.includes('.') ? num.slice(0, num.lastIndexOf('.')) : '';
    if (!groups.has(parent)) groups.set(parent, { parent, title: parent ? secs.find((x) => String(x.number) === parent)?.text || '' : '', steps: [] });
    groups.get(parent).steps.push(s);
  }
  const span = (g) => { const lo = Math.min(...g.steps.map((s) => s.range[0])); const hi = Math.max(...g.steps.map((s) => Math.min(s.range[1], 126))); return hi - lo; };
  const list = [...groups.values()].sort((a, b) => b.steps.length - a.steps.length || span(b) - span(a));
  return { main: list[0] || null, other: list.slice(1).filter((g) => g.steps.length >= 2) };
}

// Stap waar je nu zit: de smalste stap die je level bevat
export function currentStep(steps, level) {
  let best = -1;
  steps.forEach((s, i) => {
    const [a, b] = s.range;
    const end = Math.max(b, a + 1);
    if (level >= a && level < end) {
      if (best < 0 || end - a < Math.max(steps[best].range[1], steps[best].range[0] + 1) - steps[best].range[0]) best = i;
    }
  });
  return best;
}

export const stepDone = (s, level) => s.range[1] !== s.range[0] && s.range[1] !== OPEN_END && level >= s.range[1];
