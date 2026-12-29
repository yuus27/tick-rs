// Je action bars: je eigen toetsen, wapen en unlocks per account. Het rekenwerk staat in server/shared/actionbars.js.
// Wat tick. zelf al weet (levels, quests, je wapen uit Gear) vult hij in; wat jij aanklikt gaat altijd voor.
import { useMemo } from 'react';
import { useApp, acctKey } from './store.jsx';
import { useAsync } from './api.js';
import { questStatus } from './wiki.js';
import { bestStyle } from './bosses.js';
import { rs3Data } from './rs3cost.js';
import { reqOf } from './rs3gear.js';
import { useBar } from './barcalc.js';
import { cleanKeys, withPress, withSafe, pickSpecial, styleSkill, wallOf, weaponsOf, LANTERN, QUESTS, STYLES } from '../../../server/shared/actionbars.js';

export { LANTERN };
const NONE = [];
export function useBars(tryLevel = null, only = null) {
  const { game, rsn, bars, levels, questMap, rs3log, update } = useApp(), acct = acctKey('rs3', rsn), saved = bars?.[acct] || {}, log = rs3log?.[acct];
  const gearOwn = log?.own || NONE, crafted = log?.necroCrafted || NONE, any = gearOwn.length + crafted.length > 0;
  const items = useAsync(() => rs3Data('gear'), [], { enabled: game === 'rs3' && any });
  // Je wapens zoals je ze bij Gear hebt afgevinkt, als je ze met je levels ook kunt dragen
  const weapons = useMemo(() => {
    if (!any || !items.data?.items || !levels) return {};
    const set = new Set([...gearOwn, ...crafted]);
    return weaponsOf(items.data.items.filter((x) => set.has(x.n) && ['2h', 'mh', 'ohw'].includes(x.s) && reqOf(x, x.c).every((r) => (levels[r.skill] || 1) >= r.level)));
  }, [any, items.data, gearOwn, crafted, levels]);
  const strongest = Object.entries(weapons).sort((a, b) => b[1].t - a[1].t)[0]?.[0];
  const style = only || (STYLES.includes(saved.style) ? saved.style : strongest || (levels ? bestStyle(levels)[0] : 'Necromancy'));
  const mine = levels?.[styleSkill(style)] ?? null, level = tryLevel ?? mine ?? 50, con = Math.max(levels?.Constitution ?? 10, tryLevel ? Math.min(99, tryLevel) : 0);
  const seenLantern = gearOwn.some((n) => /^soulbound lantern/i.test(n)), no = saved.no || NONE;
  const own = useMemo(() => [...new Set([...(saved.own || []), ...(seenLantern && !no.includes(LANTERN) ? [LANTERN] : [])])], [saved.own, seenLantern, no]);
  const wasd = saved.wasd !== false, keys = useMemo(() => cleanKeys(saved.keys, wasd), [saved.keys, wasd]);
  const autoHands = weapons.Melee?.hands || null, hands = saved.hands || autoHands || '2h', group = !!saved.group;
  const special = saved.special?.[style] || null, weapon = weapons[style]?.n || null, pin = saved.pin?.[style] || NONE, shield = !!saved.shield;
  // Alles wat de bar bepaalt, zonder functies: dit gaat naar de werker die de sterkste volgorde zoekt
  const quests = useMemo(() => Object.fromEntries(QUESTS.map((q) => { const x = questStatus(questMap, q); return [q, x === 'done' ? true : x ? false : null]; })), [questMap]);
  const def = levels?.Defence ?? 1, me = useMemo(() => ({ level, lv: { Constitution: con, Defence: Math.max(def, tryLevel ? Math.min(99, tryLevel) : 0) }, own, no, hands, quests, special, weapon, pin, shield }), [level, con, def, own, no, hands, quests, tryLevel, special, weapon, pin, shield]);
  const on = game === 'rs3', aoeMe = useMemo(() => ({ ...me, group: true }), [me]);
  const one = useBar(style, me, on), many = useBar(style, aoeMe, on && !only), chosen = saved.safe || NONE, count = pin.length ? null : saved.count?.[style] ?? null, single = useMemo(() => withSafe(withPress(one.bar, count), chosen), [one.bar, chosen, count]), aoe = useMemo(() => withSafe(withPress(many.bar, count), chosen), [many.bar, chosen, count]), bar = group && !only ? aoe : single;
  const wall = useMemo(() => wallOf(style, me), [style, me]);
  const set = (patch) => update('bars', (all) => { const cur = (all || {})[acct] || {}; return { ...(all || {}), [acct]: { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) } }; });
  // Aan of uit: onthoud allebei, zodat jouw keuze wint van wat tick. zelf ziet
  const put = (names, on) => set((c) => { const s = new Set(names), rest = (l) => (l || []).filter((x) => !s.has(x)); return { own: on ? [...rest(c.own), ...names] : rest(c.own), no: on ? rest(c.no) : [...rest(c.no), ...names] }; });
  return { style, level, mine, own, no, wasd, keys, savedKeys: saved.keys || null, hands, group, bar, single, aoe, busy: one.busy || many.busy, me, wall, set, put, weapon: weapons[style] || null, shield, pin, spec: pickSpecial(style, me), special,
    setSpecial: (n) => set((c) => ({ special: { ...(c.special || {}), [style]: n } })), setPin: (n, on) => set((c) => { const l = (c.pin?.[style] || []).filter((x) => x !== n); return { pin: { ...(c.pin || {}), [style]: on ? [...l, n] : l } }; }), lantern: style === 'Necromancy' && own.includes(LANTERN), seenLantern, saw: saved.saw, count,
    toggleSafe: (n) => set((c) => { const l = c.safe || []; return { safe: l.includes(n) ? l.filter((x) => x !== n) : [...l, n] }; }),
// Zoveel toetsen wil je zelf drukken, per style. null = het sterkste
    setCount: (n) => set((c) => ({ count: { ...(c.count || {}), [style]: n }, pin: { ...(c.pin || {}), [style]: [] } })) };
}
