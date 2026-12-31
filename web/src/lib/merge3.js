// Twee apparaten hebben hetzelfde veranderd. Met de laatste gezamenlijke stand (base) erbij zie je wie wát deed:
// wat maar één kant aanraakte telt gewoon, en alleen bij een echte botsing op hetzelfde veld wint "mine" (de laatste).
// Verwijderd blijft verwijderd, behalve als de ander het juist net had aangepast: dan bewaren we het liever.
export function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
}
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

// Waaraan je een regel in een lijst herkent
const FIELDS = ['id', 'd', 't', 'name'];
function idOf(x, path) {
  if (!isObj(x)) return JSON.stringify(x);
  if (path === 'askmiss' && x.q) return `q:${x.q}`;
  if (path === 'notes' && x.key) return `key:${x.key}`; // dezelfde melding, op twee apparaten gemaakt
  if (path === 'sessions.history' && x.start) return `s:${x.game}|${x.rsn}|${x.start}`;
  if (path === 'history') return `h:${x.game}|${x.title}`;
  if (x.date && x.text) return `log:${x.date}|${x.text}`;
  for (const f of FIELDS) if (typeof x[f] === 'string' || typeof x[f] === 'number') return `${f}:${x[f]}`;
  return JSON.stringify(x);
}
const timeOf = (x) => (isObj(x) ? (x.t ?? x.at ?? (x.date && Date.parse(x.date)) ?? x.start) : null);
// Loopt een lijst op tijd, dan moet hij dat na het samenvoegen nog steeds doen
function direction(list) {
  if (list.length < 2) return 0;
  let up = true, down = true;
  for (let i = 1; i < list.length; i++) { const a = timeOf(list[i - 1]), b = timeOf(list[i]); if (!Number.isFinite(a) || !Number.isFinite(b)) return 0; if (a > b) up = false; if (a < b) down = false; }
  return up === down ? 0 : up ? 1 : -1;
}

function lists(base, mine, theirs, path) {
  const table = (l) => { const m = new Map(); for (const x of l) { const k = idOf(x, path); if (m.has(k)) return null; m.set(k, x); } return m; };
  const B = table(base), M = table(mine), T = table(theirs);
  if (!B || !M || !T) return mine; // dubbele waarden: geen verzameling, dus niet raden
  const out = [];
  for (const [k, t] of T) {
    if (M.has(k)) out.push([k, merge(B.get(k), M.get(k), t, `${path}[]`)]);
    else if (!B.has(k) || !same(B.get(k), t)) out.push([k, t]); // nieuw van de ander, of door de ander nog aangepast
  }
  // Wat alleen hier staat komt op dezelfde plek terug: achter de regel die er hier voor stond
  let prev = null;
  for (const [k, m] of M) {
    if (T.has(k)) { prev = k; continue; }
    if (B.has(k) && same(B.get(k), m)) continue; // de ander heeft hem weggehaald
    const at = prev === null ? 0 : out.findIndex(([x]) => x === prev) + 1;
    out.splice(at, 0, [k, m]); prev = k;
  }
  const res = out.map(([, x]) => x), dir = direction(mine) || direction(theirs);
  return dir ? res.sort((a, b) => dir * (timeOf(a) - timeOf(b))) : res;
}

function merge(base, mine, theirs, path) {
  if (same(mine, theirs)) return theirs;
  if (same(base, mine)) return theirs;
  if (same(base, theirs)) return mine;
  // Een sessie die ergens gestopt is, komt niet terug doordat het andere apparaat hem nog bijhield
  if (path === 'sessions.active' && base && mine?.startedAt !== theirs?.startedAt) return mine?.startedAt === base.startedAt ? theirs : mine;
  if (Array.isArray(mine) && Array.isArray(theirs)) return lists(Array.isArray(base) ? base : [], mine, theirs, path);
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {}, out = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = merge(b[k], mine[k], theirs[k], `${path}.${k}`);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return mine === undefined ? theirs : mine;
}

// key = de opslagsleutel ("goals", "settings", …)
export const merge3 = (base, mine, theirs, key = '') => merge(base, mine, theirs, key);
