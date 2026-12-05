// Clue-stappen zoeken (RS3-wiki-data): op woorden uit de clue, de oplossing of de plek, en anagrammen op letters.
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Zoeken: alle woorden moeten voorkomen; bij anagrammen tellen ook dezelfde letters in een andere volgorde
export function searchClues(clues, text, { type = '', diff = '' } = {}) {
  const q = fold(text);
  if (!q) return [];
  const words = q.split(' ');
  const letters = q.replace(/ /g, '').split('').sort().join('');
  const out = [];
  for (const c of clues) {
    if (type && c.ty !== type) continue;
    if (diff && c.d !== diff) continue;
    const hay = fold(`${c.c} ${c.so} ${c.lo} ${c.ti}`);
    let score = 0;
    if (words.every((w) => hay.includes(w))) score = 2 + (fold(c.c).startsWith(q) ? 1 : 0);
    else if (c.ty === 'anagram' && letters.length >= 4 && fold(c.c).replace(/ /g, '').split('').sort().join('') === letters) score = 3;
    if (score) out.push({ c, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 40).map((x) => x.c);
}

