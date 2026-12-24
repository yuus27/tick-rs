// RS3 Adventurer's Log: de API geeft alleen je laatste 20 events, dus tick. bewaart ze zelf
// (per account) zodat je log steeds langer wordt.
const KEEP = 2000; // ruim een half jaar spelen, zodat Wrapped en Sessions genoeg hebben
const keyOf = (e) => `${e.date}|${e.text}`;

// Nieuwe events erbij, nieuwste eerst, zonder dubbele. Geeft null als er niets nieuws is.
export function mergeLog(list, events) {
  const cur = Array.isArray(list) ? list : [];
  const seen = new Set(cur.map(keyOf));
  const fresh = (events || []).filter((e) => e?.date && e?.text && !seen.has(keyOf(e))).map((e) => ({ type: e.type || '', date: e.date, text: e.text, details: e.details || '' }));
  if (!fresh.length) return null;
  return [...fresh, ...cur].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, KEEP);
}

// Soort event op basis van het type van Jagex (met een terugval op de tekst voor oude events zonder type)
export function kindOf(e) {
  const t = e.type || '';
  if (/item_drop|item_found/.test(t)) return 'drop';
  if (/npc_defeat|npc_kill|boss_kills/.test(t)) return 'kill';
  if (/levelup|xp_milestone/.test(t)) return 'level';
  if (/quest|qp_milestone/.test(t)) return 'quest';
  if (t) return 'other';
  const x = `${e.text} ${e.details}`;
  if (/^I found|drop/i.test(x)) return 'drop';
  if (/I killed|I defeated|defeated/i.test(x)) return 'kill';
  if (/level/i.test(x)) return 'level';
  if (/quest/i.test(x)) return 'quest';
  return 'other';
}

// Het log noemt een paar items anders dan de wiki en de GE
const ITEM_NAME = { "ivar's magic skull mask": 'Magic skull mask' };
// "I found a Seren godbow." -> "Seren godbow"
export function dropItem(e) {
  const m = String(e.text || '').match(/^I (?:found|looted) (?:(?:an?|some|the|\d+)\s+)?(.+?)\.?$/i);
  const n = m ? m[1].trim() : null;
  return n ? ITEM_NAME[n.toLowerCase()] || n : null;
}

// Kills per boss uit je log ("I killed 5 Vorago." / "I defeated Nex.")
export function killTally(list) {
  const out = new Map();
  for (const e of list || []) {
    if (kindOf(e) !== 'kill' || /dungeons_boss/.test(e.type || '')) continue;
    const m = String(e.text || '').match(/^I (?:killed|defeated)\s+(?:(\d+)\s+)?(?:the\s+)?(.+?)\.?$/i);
    if (!m) continue;
    const n = Number(m[1]) || 1;
    const name = m[2].trim();
    const cur = out.get(name) || { name, n: 0, last: e.date };
    cur.n += n;
    if (Date.parse(e.date) > Date.parse(cur.last)) cur.last = e.date;
    out.set(name, cur);
  }
  return [...out.values()].sort((a, b) => b.n - a.n);
}

// Bij wie viel deze drop? "After defeating Ivar, King of Bones, I found ..." -> "Ivar, King of Bones"
export function dropFrom(e) {
  if (kindOf(e) !== 'drop') return null;
  const m = String(e.details || '').match(/(?:defeating|killing|slaying|fighting|plundering)\s+(?:the\s+|an?\s+)?(.+?),\s+I\s/i);
  return m ? m[1].trim() : null;
}
