// Action bars (RS3): welke ability hoort waar, wat doet Revolution en wat druk je zelf.
// Volgorde, levels, kosten en cooldowns: RuneScape Wiki, "Revolution/Bars" en de pagina's van de abilities, nagekeken op 26 dec 2026.
// k = soort (b basic, e enhanced, u ultimate), a = adrenaline, cd = seconden, own = losse unlock (standaard: heb je nog niet), tal = talent uit de Well of Souls (standaard: heb je), up = betere versie met een codex
const ab = (l, k, a, cd, x = {}) => ({ l, k, a, cd, ...x });
const WAKES = 'The World Wakes';
export const ABILITIES = {
  // Necromancy
  'Necromancy (ability)': ab(1, 'b', 9, 0), 'Conjure Skeleton Warrior': ab(2, 'e', 0, 0, { conj: 1, tal: 1 }), 'Conjure Vengeful Ghost': ab(40, 'e', 0, 0, { conj: 1, tal: 1 }), 'Conjure Putrid Zombie': ab(40, 'e', 0, 0, { conj: 1, tal: 1 }), 'Conjure Undead Army': ab(99, 'e', 0, 0, { conj: 1, own: true, tal: 1 }),
  'Blood Siphon': ab(36, 'e', 0, 45), 'Soul Strike': ab(54, 'e', 0, 0), 'Spectral Scythe': ab(62, 'e', -10, 15, { tal: 1 }),
  'Finger of Death': ab(8, 'e', -60, 0), 'Touch of Death': ab(13, 'b', 9, 14.4), 'Death Skulls': ab(28, 'u', -60, 60), Bloat: ab(48, 'e', -20, 0), 'Soul Sap': ab(54, 'b', 9, 5.4), 'Volley of Souls': ab(66, 'e', 0, 0), 'Living Death': ab(76, 'u', -100, 90),
  // Melee
  'Attack (ability)': ab(1, 'b', 9, 0), Assault: ab(3, 'e', -25, 6), 'Adaptive Strike': ab(7, 'b', 12, 5.4), Overpower: ab(15, 'u', -60, 30), Rend: ab(18, 'b', 9, 10.2), Fury: ab(21, 'b', 9, 15, { up: 'Greater Fury' }), Hurricane: ab(37, 'e', -25, 20.4), Flurry: ab(45, 'e', -25, 20.4, { up: 'Greater Flurry' }),
  Dismember: ab(50, 'e', 0, 24), Punish: ab(60, 'b', 9, 24), Pulverise: ab(71, 'u', -60, 60), Berserk: ab(76, 'u', -100, 60), 'Meteor Strike': ab(90, 'u', -60, 60), 'Chaos Roar': ab(92, 'b', 9, 60, { own: true }),
  // Ranged
  'Ranged (ability)': ab(1, 'b', 9, 0), 'Snap Shot': ab(2, 'e', -25, 1.8), Snipe: ab(7, 'e', 0, 60), 'Piercing Shot': ab(13, 'b', 9, 3), Deadshot: ab(21, 'u', -60, 30), Galeshot: ab(58, 'b', 9, 20.4), 'Rapid Fire': ab(62, 'e', -25, 20.4), Ricochet: ab(67, 'b', 9, 10.2, { up: 'Greater Ricochet' }),
  'Shadow Tendrils': ab(75, 'e', 0, 45), "Death's Swiftness": ab(76, 'u', -100, 60, { up: "Greater Death's Swiftness", quest: WAKES }), 'Imbue: Shadows': ab(90, 'e', -40, 60), Bombardment: ab(36, 'e', -25, 1.8), 'Corruption Shot': ab(70, 'e', -20, 15, { own: true }),
  // Magic
  'Magic (ability)': ab(1, 'b', 9, 0), 'Wild Magic': ab(3, 'e', -25, 5.4), 'Sonic Wave': ab(6, 'b', 9, 15, { up: 'Greater Sonic Wave' }), Omnipower: ab(12, 'u', -60, 30), 'Dragon Breath': ab(19, 'b', 9, 7.2), Combust: ab(38, 'b', 9, 18), Chain: ab(51, 'b', 9, 10.2, { up: 'Greater Chain' }), 'Corruption Blast': ab(70, 'e', -20, 15, { own: true }), 'Magma Tempest': ab(85, 'e', -20, 21, { own: true }),
  Asphyxiate: ab(59, 'e', -25, 20.4), 'Concentrated Blast': ab(66, 'b', 9, 5.4, { up: 'Greater Concentrated Blast' }), 'Smoke Tendrils': ab(75, 'e', 0, 45), Sunshine: ab(76, 'u', -100, 60, { up: 'Greater Sunshine', quest: WAKES }), Tsunami: ab(90, 'u', -100, 60),
  // Iedereen
  Sacrifice: ab(55, 'b', 9, 30, { skill: 'Constitution', quest: 'One Piercing Note' }),
};
export const STYLES = ['Necromancy', 'Melee', 'Ranged', 'Magic'];
export const styleSkill = (s) => (s === 'Melee' ? 'Attack' : s);
// lvl = de volgorde terwijl je levelt, best = als je bijna alles hebt (vanaf from), build = wat Revolution doet als je zelf meedrukt
// keys: q opbouw uitgeven, e souls, u60 en u100 de ultimates, x een extra ability vanaf 90. group = tegen meerdere monsters (vanaf from)
const MELEE = (q) => ({ auto: 'Attack (ability)', from: 90,
  lvl: ['Rend', 'Berserk', ...(q === 'Hurricane' ? ['Pulverise', 'Overpower', 'Fury', q, 'Dismember'] : [q, 'Overpower', 'Fury', 'Dismember']), 'Punish', 'Adaptive Strike', 'Assault'],
  best: ['Berserk', 'Meteor Strike', 'Chaos Roar', 'Overpower', 'Rend', 'Dismember', q, 'Adaptive Strike', 'Fury', 'Assault'],
  build: ['Chaos Roar', 'Rend', 'Adaptive Strike', 'Fury', 'Punish', 'Dismember'], keys: { q: [q, 'Assault'], u60: ['Overpower'], u100: ['Berserk'], x: ['Meteor Strike'] } });
const SET = {
  Necromancy: { auto: 'Necromancy (ability)', from: 76,
    lvl: ['Conjure Vengeful Ghost', 'Conjure Skeleton Warrior', 'Conjure Putrid Zombie', 'Soul Sap', 'Touch of Death', 'Finger of Death', 'Bloat', 'Volley of Souls', 'Death Skulls'],
    best: ['Conjure Undead Army', 'Death Skulls', 'Conjure Vengeful Ghost', 'Living Death', 'Soul Sap', 'Conjure Skeleton Warrior', 'Conjure Putrid Zombie', 'Touch of Death', 'Sacrifice', 'Volley of Souls', 'Finger of Death', 'Bloat'],
    build: ['Conjure Undead Army', 'Conjure Vengeful Ghost', 'Conjure Skeleton Warrior', 'Conjure Putrid Zombie', 'Soul Sap', 'Touch of Death'],
    keys: { q: ['Finger of Death'], e: ['Volley of Souls'], u60: ['Death Skulls'], u100: ['Living Death'] },
    group: { from: 36, conj: ['Conjure Vengeful Ghost', 'Conjure Putrid Zombie', 'Conjure Skeleton Warrior'],
      full: ['Conjure Undead Army', 'Conjure Vengeful Ghost', 'Conjure Putrid Zombie', 'Conjure Skeleton Warrior', 'Death Skulls', 'Soul Strike', 'Soul Sap', 'Spectral Scythe', 'Blood Siphon', 'Touch of Death', 'Finger of Death', 'Bloat'],
      build: ['Conjure Undead Army', 'Conjure Vengeful Ghost', 'Conjure Putrid Zombie', 'Conjure Skeleton Warrior', 'Soul Strike', 'Spectral Scythe', 'Soul Sap', 'Blood Siphon', 'Touch of Death'],
      keys: { q: ['Finger of Death'], u60: ['Death Skulls'] } } },
  '2h': { ...MELEE('Hurricane'), group: { from: 20, full: ['Chaos Roar', 'Meteor Strike', 'Overpower', 'Hurricane', 'Adaptive Strike', 'Berserk', 'Fury', 'Rend', 'Sacrifice', 'Assault'], build: ['Chaos Roar', 'Adaptive Strike', 'Fury', 'Rend'], keys: { q: ['Hurricane', 'Assault'], u60: ['Overpower'], u100: ['Berserk'], x: ['Meteor Strike'] } } },
  dual: MELEE('Flurry'),
  Ranged: { auto: 'Ranged (ability)', from: 90,
    lvl: ['Galeshot', "Death's Swiftness", 'Rapid Fire', 'Deadshot', 'Ricochet', 'Corruption Shot', 'Snipe', 'Snap Shot', 'Piercing Shot'],
    best: ["Death's Swiftness", 'Ricochet', 'Sacrifice', 'Imbue: Shadows', 'Shadow Tendrils', 'Galeshot', 'Rapid Fire', 'Deadshot', 'Snap Shot', 'Piercing Shot'],
    build: ['Galeshot', 'Ricochet', 'Corruption Shot', 'Snipe', 'Piercing Shot'], keys: { q: ['Rapid Fire', 'Snap Shot'], u60: ['Deadshot'], u100: ["Death's Swiftness"], x: ['Imbue: Shadows'] },
    group: { from: 36, full: ['Imbue: Shadows', 'Galeshot', "Death's Swiftness", 'Ricochet', 'Corruption Shot', 'Bombardment', 'Deadshot', 'Snap Shot', 'Piercing Shot'], build: ['Galeshot', 'Ricochet', 'Corruption Shot', 'Piercing Shot'], keys: { q: ['Bombardment'], u60: ['Deadshot'], u100: ["Death's Swiftness"], x: ['Imbue: Shadows'] } } },
  Magic: { auto: 'Magic (ability)', from: 90,
    lvl: ['Sunshine', 'Asphyxiate', 'Concentrated Blast', 'Omnipower', 'Combust', 'Corruption Blast', 'Sonic Wave', 'Dragon Breath', 'Chain', 'Wild Magic'],
    best: ['Sunshine', 'Tsunami', 'Concentrated Blast', 'Asphyxiate', 'Combust', 'Omnipower', 'Smoke Tendrils', 'Sonic Wave', 'Wild Magic', 'Dragon Breath'],
    build: ['Concentrated Blast', 'Combust', 'Corruption Blast', 'Sonic Wave', 'Dragon Breath', 'Chain'], keys: { q: ['Asphyxiate', 'Wild Magic'], u60: ['Omnipower'], u100: ['Sunshine'] },
    group: { from: 19, full: ['Sunshine', 'Tsunami', 'Dragon Breath', 'Chain', 'Omnipower', 'Magma Tempest', 'Corruption Blast', 'Concentrated Blast', 'Asphyxiate', 'Sonic Wave', 'Combust', 'Wild Magic'], build: ['Dragon Breath', 'Chain', 'Corruption Blast', 'Concentrated Blast', 'Sonic Wave', 'Combust'], keys: { q: ['Magma Tempest', 'Asphyxiate', 'Wild Magic'], u60: ['Omnipower'], u100: ['Sunshine'] } } },
};
export const LANTERN = 'Soulbound lantern';
// Wat je los vrijspeelt: het item (voor de prijs), waar het vandaan komt, en of de wiki het de moeite waard vindt terwijl je levelt
export const UNLOCKS = {
  'Greater Fury': { item: 'Greater Fury ability codex', from: 'Verak Lith' }, 'Greater Flurry': { item: 'Greater Flurry ability codex', from: 'Astellarn' }, 'Chaos Roar': { item: 'Chaos Roar ability codex', from: 'Zamorak, Lord of Chaos' },
  'Greater Ricochet': { item: 'Greater Ricochet ability codex', from: 'Raksha' }, "Greater Death's Swiftness": { item: "Greater Death's Swiftness ability codex", from: 'Zamorak, Lord of Chaos' }, 'Corruption Shot': { item: 'Mazcab ability codex', from: 'Liberation of Mazcab' },
  'Greater Sonic Wave': { item: 'Greater Sonic Wave ability codex', from: 'risen ghosts', good: 1 }, 'Greater Concentrated Blast': { item: 'Greater Concentrated blast ability codex', from: 'Kerapac', good: 2 }, 'Corruption Blast': { item: 'Mazcab ability codex', from: 'Liberation of Mazcab', good: 1 },
  'Greater Chain': { item: 'Greater Chain ability codex', from: 'Raksha' }, 'Greater Sunshine': { item: 'Greater Sunshine ability codex', from: 'Zamorak, Lord of Chaos' }, 'Magma Tempest': { item: 'Magma Tempest ability codex', from: 'TzKal-Zuk' },
  [LANTERN]: { item: null, from: 'Rasial' },
};
export const ROLES = ['q', 'e', 'u60', 'u100', 'x'];
export const KEYS0 = { q: 'Q', e: 'E', u60: 'R', u100: 'F', x: 'C' };
export const CAMERA = ['W', 'A', 'S', 'D'];
const FREE = ['Q', 'E', 'R', 'F', 'Z', 'X', 'C', 'T', 'G', 'V'];

// Kun je hem? questOf(naam) = true, false of null (onbekend: dan het voordeel van de twijfel)
export function canUse(name, { level = 1, con = 1, own = [], no = [], questOf = () => null } = {}) {
  const a = ABILITIES[name];
  if (!a) return false;
  return (a.skill ? con : level) >= a.l && (!a.own || own.includes(name)) && !no.includes(name) && !(a.quest && questOf(a.quest) === false);
}
// Heb je de codex, dan staat de betere versie op dezelfde plek
export const shown = (name, own = []) => { const u = ABILITIES[name]?.up; return u && own.includes(u) ? u : name; };
export const baseOf = (name) => Object.keys(ABILITIES).find((k) => ABILITIES[k].up === name) || name;

const CONJ = ['Conjure Vengeful Ghost', 'Conjure Skeleton Warrior', 'Conjure Putrid Zombie'];
const need = (n) => { const a = ABILITIES[n] || ABILITIES[baseOf(n)]; return a?.l ?? 95; };
export function barFor(style, me = {}) {
  const level = me.level ?? 1, hands = me.hands === 'dual' ? 'dual' : '2h', set = SET[style === 'Melee' ? hands : style], g = me.group && set.group && level >= set.group.from ? set.group : null;
  const ok = (n) => canUse(n, me), army = ok('Conjure Undead Army');
  // Tot 52 kun je maar één conjure tegelijk hebben, daarna twee. Mis je er een, dan schuift de volgende op. Met Undead Army zijn de losse niet nodig.
  const order = level < 52 ? ['Conjure Skeleton Warrior', 'Conjure Vengeful Ghost', 'Conjure Putrid Zombie'] : g?.conj || CONJ, conj = order.filter(ok).slice(0, level < 52 ? 1 : 2);
  const keep = (n) => ok(n) && (!CONJ.includes(n) || conj.includes(n));
  const full = (g ? g.full.filter((n) => n !== 'Death Skulls' || level >= 66) : level >= set.from ? set.best : set.lvl).filter((n) => keep(n) && !(g && army && CONJ.includes(n)));
  const build = (g || set).build.filter((n) => keep(n) && !(army && CONJ.includes(n)));
  const keys = ROLES.flatMap((role) => { const n = ((g || set).keys[role] || []).find(ok); return n ? [{ role, name: n }] : []; });
  const known = [...new Set(g ? g.full : [...set.lvl, ...set.best, ...set.build])];
  const next = known.filter((n) => !ABILITIES[n].own && !ABILITIES[n].skill && !CONJ.includes(n) && ABILITIES[n].l > level).sort((a, b) => ABILITIES[a].l - ABILITIES[b].l)[0] || null;
  // Wat je level al haalt maar waar je nog een quest voor nodig hebt
  const quest = known.filter((n) => ABILITIES[n].quest && !ok(n) && canUse(n, { ...me, no: [], questOf: () => true })).map((n) => ({ name: n, quest: ABILITIES[n].quest }));
  return { style, auto: set.auto, full, build, keys, next, quest, group: !!g };
}
// Alles wat je bar kan veranderen en wat je level alleen niet zegt. st: have, no (je level is er) of lock (level te laag)
export function wallOf(style, me = {}) {
  const hands = me.hands === 'dual' ? 'dual' : '2h', s = SET[style === 'Melee' ? hands : style], all = [...new Set([...s.lvl, ...s.best, ...s.build, ...(s.group?.full || [])])], own = me.own || [], no = me.no || [], out = [];
  const lv = (n, l = need(n)) => ((ABILITIES[n]?.skill ? me.con : me.level) ?? 1) >= l;
  for (const n of all) {
    const a = ABILITIES[n];
    if (a.up) out.push({ name: a.up, kind: 'codex', l: a.l, st: !lv(a.up, a.l) ? 'lock' : own.includes(a.up) ? 'have' : 'no' });
    if (a.own || a.tal) out.push({ name: n, kind: a.tal ? 'talent' : 'codex', l: a.l, st: !lv(n) ? 'lock' : (a.own ? own.includes(n) : !no.includes(n)) ? 'have' : 'no' });
    else if (a.quest) { const q = me.questOf?.(a.quest); out.push({ name: n, kind: 'quest', quest: a.quest, l: a.l, sure: q != null, st: !lv(n) ? 'lock' : q === false || no.includes(n) ? 'no' : 'have' }); }
  }
  if (style === 'Necromancy') out.push({ name: LANTERN, kind: 'item', l: 95, st: !lv(LANTERN, 95) ? 'lock' : own.includes(LANTERN) ? 'have' : 'no' });
  const rank = { quest: 0, talent: 1, codex: 2, item: 3 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind] || a.l - b.l);
}
// De slimste volgende unlock: eerst wat de wiki aanraadt, dan wat je kunt betalen, dan de goedkoopste.
// Een dure codex die de wiki tijdens het levelen afraadt, noemen we alleen als hij hooguit de helft van je cash kost.
export function nextUnlock(wall, { price = () => null, cash = null } = {}) {
  const list = wall.filter((w) => w.st === 'no' && UNLOCKS[w.name]).map((w) => { const u = UNLOCKS[w.name], p = u.item ? price(u.item) : null; return { ...w, ...u, price: p, can: p != null && cash != null && p <= cash }; }).filter((w) => w.good || (w.can && w.price * 2 <= cash));
  return list.sort((a, b) => !!b.good - !!a.good || b.can - a.can || (b.good || 0) - (a.good || 0) || (a.price ?? 9e15) - (b.price ?? 9e15))[0] || null;
}
// Welk wapen heb je? items = je eigen gear die je kunt dragen. Geeft per style het sterkste wapen, en of dat two-handed of dual is
export function weaponsOf(items) {
  const out = {};
  for (const style of STYLES) {
    const c = style.toLowerCase(), top = (s) => items.filter((x) => x.s === s && x.c === c).sort((a, b) => b.d - a.d)[0], two = top('2h'), mh = top('mh'), off = top('ohw');
    const d2 = two?.d || 0, d1 = (mh?.d || 0) + (off?.d || 0);
    if (d2 || mh) out[style] = d2 >= d1 ? { hands: '2h', n: two.n, t: two.t } : { hands: 'dual', n: mh.n, t: mh.t };
  }
  return out;
}

// ---------- het gevecht: één ability per 1,8 seconde, met alleen kosten, stacks en cooldowns (geen damage) ----------
export const GCD = 1.8;
export const newFight = (lantern = false) => ({ t: 0, ad: 0, n: 0, s: 0, cap: lantern ? 5 : 3, cd: {}, ld: -1, up: [0, 0], conj: {}, log: [], lost: 0 });
const inLiving = (S) => S.ld > S.t;
const cool = (S, n) => Math.max(0, (S.cd[n] || 0) - S.t);
export const costOf = (S, n) => (n === 'Finger of Death' ? Math.max(0, 60 - 10 * Math.min(6, S.n)) : Math.max(0, -ABILITIES[n].a));
export function canCast(S, n) {
  if (cool(S, n) > 0.01) return false;
  if (ABILITIES[n].conj) return !(S.conj[n] > S.t);
  if (n === 'Volley of Souls') return S.s >= 2;
  if (n === 'Soul Strike' && S.s < 1) return false;
  return S.ad >= costOf(S, n);
}
// Is dit een góéd moment? bar = barFor(...)
export function goodNow(S, role, bar) {
  const k = Object.fromEntries(bar.keys.map((x) => [x.role, x.name])), n = k[role];
  if (!n || !canCast(S, n)) return false;
  if (role === 'e') return S.s >= S.cap;
  if (role === 'u100' || role === 'x') return true; // Meteor Strike en Imbue verdienen zichzelf terug
  // Sparen: haal je de adrenaline voor je sterkere ability nog terug voordat die weer klaarstaat? (9% per 1,8 seconde)
  const left = S.ad - costOf(S, n), back = (r, need) => !k[r] || cool(S, k[r]) >= (need - left) / 5;
  if (role === 'u60') return inLiving(S) || back('u100', 100); // Living Death zet Death Skulls juist weer klaar
  if (n === 'Finger of Death') return S.n >= 6 || (S.ad >= 95 && back('u60', 60) && back('u100', 100));
  return back('u60', 60) && back('u100', 100);
}
export function cast(S, n) {
  const a = ABILITIES[n], cost = costOf(S, n), e = { n, c: cost, t: S.t, s: S.s, st: S.n }, live = inLiving(S);
  if (a.a > 0) S.ad += a.a + (n === 'Touch of Death' && live ? 6 : 0);
  S.ad -= cost;
  if (n === 'Finger of Death') { S.lost += cost; S.n -= Math.min(6, S.n); }
  if (n === 'Volley of Souls') S.s = 0;
  if (n === 'Soul Strike') S.s -= 1;
  if (n === 'Soul Sap') S.s = Math.min(S.cap, S.s + 1);
  if (n === 'Touch of Death') S.n = Math.min(12, S.n + 4);
  if (n === 'Necromancy (ability)' && live) S.n = Math.min(12, S.n + 2);
  if (n === 'Living Death') { S.ld = S.t + 30; S.cd['Touch of Death'] = 0; S.cd['Death Skulls'] = 0; }
  if (a.conj) S.conj[n] = Infinity;
  // Meteor Strike geeft 4,5% per tick, Imbue: Shadows minstens 5% per treffer, allebei 30 seconden lang
  if (S.up[0] > S.t) S.ad += S.up[1];
  if (n === 'Meteor Strike') S.up = [S.t + 30, 13.5];
  if (n === 'Imbue: Shadows') S.up = [S.t + 30, 5];
  S.ad = Math.max(0, Math.min(100, S.ad));
  if (a.cd) S.cd[n] = S.t + (n === 'Death Skulls' && live ? 10.2 : a.cd);
  S.t = Math.round((S.t + GCD) * 10) / 10;
  e.ad = S.ad; S.log.push(e);
  return e;
}
export const byRevolution = (S, list, bar) => list.find((n) => canCast(S, n)) || bar.auto; // het eerste slot dat kan
export function byYou(S, bar) {
  const r = ['u100', 'x', 'u60', 'q', 'e'].find((x) => goodNow(S, x, bar));
  return r ? bar.keys.find((k) => k.role === r).name : byRevolution(S, bar.build, bar);
}
export function simulate(bar, mode, seconds = 120, lantern = false) {
  const S = newFight(lantern);
  while (S.t < seconds) cast(S, mode === 'auto' ? byRevolution(S, bar.full, bar) : byYou(S, bar));
  const count = (n) => S.log.filter((x) => x.n === n).length;
  return { S, log: S.log, count, ults: bar.keys.filter((k) => k.role[0] === 'u').map((k) => ({ ...k, n: count(k.name) })) };
}

// ---------- toetsen ----------
export function cleanKeys(keys, wasd = true) {
  const out = {}, used = new Set(wasd ? CAMERA : []);
  for (const r of ROLES) { const c = String(keys?.[r] || '').toUpperCase(); if (/^[A-Z0-9-]$/.test(c) && !used.has(c)) { out[r] = c; used.add(c); } }
  for (const r of ROLES) if (!out[r]) { const c = [KEYS0[r], ...FREE].find((x) => !used.has(x)); out[r] = c; used.add(c); }
  return out;
}
export function setKey(keys, role, c, wasd = true) {
  const k = cleanKeys(keys, wasd), up = String(c).toUpperCase();
  if (!/^[A-Z0-9-]$/.test(up) || (wasd && CAMERA.includes(up))) return k;
  const other = ROLES.find((r) => k[r] === up);
  if (other) k[other] = k[role];
  return { ...k, [role]: up };
}

// ---------- beeld ----------
export const iconFile = (n) => `${n.replace(/:/g, '-')}.png`;
export const clipSlug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const CLIPS = Object.fromEntries([...new Set(Object.values(SET).flatMap((s) => [s, s.group].filter(Boolean).flatMap((x) => Object.values(x.keys).flat())))].map((n) => [clipSlug(n), n]));
const eq = (n) => `${n} equipped (male).png`, W = (l) => (l.map(([t, n]) => [t, eq(n)]));
export const LOOK = {
  Necromancy: { boss: 'hermod', figs: W([[1, 'Deathwarden robe armour (tier 20)'], [50, 'Deathwarden robe armour (tier 50)'], [70, 'Deathwarden robe armour (tier 70)'], [80, 'Deathwarden robe armour (tier 80)'], [90, 'Deathwarden robe armour (tier 90)']]) },
  Melee: { boss: 'graardor', figs: W([[1, 'Bronze armour (heavy)'], [20, 'Steel armour (heavy)'], [30, 'Mithril armour (heavy)'], [50, 'Rune armour (heavy)'], [60, 'Dragon armour (heavy)'], [70, 'Bandos armour'], [80, 'Torva armour'], [90, 'Masterwork armour']]) },
  Ranged: { boss: 'kree', figs: W([[1, 'Soft leather armour (gloves)'], [20, 'Studded leather armour'], [40, 'Green dragonhide armour'], [60, 'Black dragonhide armour'], [70, 'Armadyl armour'], [80, 'Pernix armour'], [90, 'Elite sirenic armour']]) },
  Magic: { boss: 'kril', figs: W([[1, 'Wizard robe armour (blue)'], [50, 'Mystic robe armour'], [60, 'Infinity robe armour'], [70, 'Subjugation robe armour'], [80, 'Virtus armour'], [90, 'Elite tectonic robe armour']]) },
};
export const figureOf = (style, level) => LOOK[style].figs.filter(([l]) => l <= Math.max(1, level)).at(-1)[1];
