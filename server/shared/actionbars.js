// Action bars (RS3): alle abilities, wat Revolution doet en wat je zelf drukt. tick. zoekt zelf de sterkste bar bij wat jij hebt.
// Levels, kosten, cooldowns en damage: de abilitypagina's van de RuneScape Wiki na de Combat Style Modernisation, nagekeken op 26 dec 2026.
// k = soort (b basic, e enhanced, u ultimate, x los: nooit door Revolution), a = adrenaline, cd = seconden, d = gemiddelde damage in % op je doel,
// x = [hoeveel monsters erbij, damage op elk], h = aantal hits, ch = zo lang duurt hij, dot = tikt door, hand = wapen dat nodig is,
// own = los vrijspelen (standaard uit), tal = talent uit de Well of Souls, up = betere versie met een codex, skill = ander level dan je style
const ab = (l, k, a, cd, d = 0, x = {}) => ({ l, k, a, cd, d, ...x });
const WAKES = 'The World Wakes', PIERCE = 'One Piercing Note', CON = 'Constitution', DEF = 'Defence', OWN = { own: true }, INC = { tal: 1, inc: 1 };
const STYLE = {
  Necromancy: {
    'Necromancy (ability)': ab(1, 'b', 9, 0, 100), 'Touch of Death': ab(13, 'b', 9, 14.4, 100), 'Soul Sap': ab(54, 'b', 9, 5.4, 100),
    'Conjure Skeleton Warrior': ab(2, 'e', 0, 0, 642, { conj: 1, tal: 1 }), 'Command Skeleton Warrior': ab(20, 'e', 0, 15, 280, { tal: 1, cmd: 'Conjure Skeleton Warrior' }), 'Conjure Vengeful Ghost': ab(40, 'e', 0, 0, 280, { conj: 1, tal: 1 }), 'Command Vengeful Ghost': ab(60, 'e', 0, 0, 0, { tal: 1, cmd: 'Conjure Vengeful Ghost' }),
    'Conjure Putrid Zombie': ab(40, 'e', 0, 30, 650, { conj: 1, tal: 1, x: [8, 333] }), 'Command Putrid Zombie': ab(60, 'e', 0, 0, 400, { tal: 1, cmd: 'Conjure Putrid Zombie', x: [8, 400] }), 'Conjure Phantom Guardian': ab(70, 'x', 0, 0, 0, { tal: 1 }), 'Command Phantom Guardian': ab(80, 'x', 0, 9, 50, { tal: 1 }), 'Conjure Undead Army': ab(99, 'e', 0, 0, 0, { conj: 1, own: true, tal: 1 }),
    'Finger of Death': ab(8, 'e', -60, 0, 300), 'Blood Siphon': ab(36, 'e', 0, 45, 300, { ch: 5.4, x: [25, 100] }), Bloat: ab(48, 'e', -20, 0, 525, { dot: 1 }), 'Soul Strike': ab(54, 'e', 0, 0, 150, { x: [9, 100] }), 'Spectral Scythe': ab(62, 'e', -10, 15, 80, { tal: 1, x: [9, 80] }), 'Volley of Souls': ab(66, 'e', 0, 0, 150),
    'Death Skulls': ab(28, 'u', -60, 60, 750), 'Living Death': ab(76, 'u', -100, 90),
    // Incantations: kosten necrotic runes, Revolution gebruikt ze nooit
    'Threads of Fate': ab(44, 'x', 0, 75, 0, INC), 'Life Transfer': ab(76, 'x', 0, 0, 0, INC), 'Invoke Lord of Bones': ab(78, 'x', 0, 0, 0, INC), 'Invoke Death': ab(80, 'x', 0, 6, 0, INC), Darkness: ab(86, 'x', 0, 0, 0, INC), 'Split Soul': ab(92, 'x', 0, 100, 0, INC), 'Invoke Arisen Flesh': ab(95, 'x', 0, 0, 0, INC),
  },
  Melee: {
    'Attack (ability)': ab(1, 'b', 9, 0, 120), 'Adaptive Strike': ab(7, 'b', 12, 5.4, 130, { x2h: [8, 130] }), Rend: ab(18, 'b', 9, 10.2, 150), Fury: ab(21, 'b', 9, 15, 120, { up: 'Greater Fury' }), Backhand: ab(31, 'b', 9, 15, 100), Punish: ab(60, 'b', 9, 24, 210), 'Chaos Roar': ab(92, 'b', 9, 60, 110, OWN), Barge: ab(65, 'x', 9, 20.4, 85, { up: 'Greater Barge' }), 'Bladed Dive': ab(65, 'x', 0, 20.4, 85, { own: true, hand: 'dual' }),
    Assault: ab(3, 'e', -25, 6, 560, { ch: 4.2, h: 4 }), Hurricane: ab(37, 'e', -25, 20.4, 320, { hand: '2h', h: 2, x: [9, 170] }), Flurry: ab(45, 'e', -25, 20.4, 520, { hand: 'dual', ch: 4.8, h: 8, x: [8, 520], up: 'Greater Flurry' }), Dismember: ab(50, 'e', 0, 24, 240, { dot: 1 }), Slaughter: ab(60, 'e', -25, 0, 540, { dot: 1, after: 'Dismember' }), Massacre: ab(75, 'e', -25, 0, 720, { dot: 1, after: 'Dismember' }),
    Overpower: ab(15, 'u', -60, 30, 545), Pulverise: ab(71, 'u', -60, 60, 320, { hand: '2h' }), Berserk: ab(76, 'u', -100, 60), 'Meteor Strike': ab(90, 'u', -60, 60, 235, { x: [8, 235] }),
  },
  Ranged: {
    'Ranged (ability)': ab(1, 'b', 9, 0, 100), 'Piercing Shot': ab(13, 'b', 9, 3, 100, { h: 2 }), 'Binding Shot': ab(31, 'b', 9, 15, 70), Galeshot: ab(58, 'b', 9, 20.4, 100), Ricochet: ab(67, 'b', 9, 10.2, 115, { h: 3, x: [2, 80], up: 'Greater Ricochet' }),
    'Snap Shot': ab(2, 'e', -25, 1.8, 290, { h: 2 }), Snipe: ab(7, 'e', 0, 60, 330, { ch: 2.4 }), Bombardment: ab(36, 'e', -25, 1.8, 240, { x: [9, 240] }), 'Rapid Fire': ab(62, 'e', -25, 20.4, 640, { ch: 4.8, h: 8 }), 'Corruption Shot': ab(70, 'e', -20, 15, 300, { own: true, dot: 1, x: [5, 300] }), 'Shadow Tendrils': ab(75, 'e', 0, 45, 330, OWN), 'Imbue: Shadows': ab(90, 'e', -40, 60),
    Deadshot: ab(21, 'u', -60, 30, 460, { h: 4 }), "Death's Swiftness": ab(76, 'u', -100, 60, 0, { up: "Greater Death's Swiftness", quest: WAKES }),
  },
  Magic: {
    'Magic (ability)': ab(1, 'b', 9, 0, 100), 'Sonic Wave': ab(6, 'b', 9, 15, 100, { up: 'Greater Sonic Wave' }), 'Dragon Breath': ab(19, 'b', 9, 7.2, 120, { x: [4, 120] }), Impact: ab(31, 'b', 9, 15, 70), Combust: ab(38, 'b', 9, 18, 300, { dot: 1 }), Chain: ab(51, 'b', 9, 10.2, 80, { x: [2, 80], up: 'Greater Chain' }), 'Concentrated Blast': ab(66, 'b', 9, 5.4, 113, { h: 3, up: 'Greater Concentrated Blast' }),
    'Wild Magic': ab(3, 'e', -25, 5.4, 319, { h: 2 }), Asphyxiate: ab(59, 'e', -25, 20.4, 520, { ch: 4.2, h: 4 }), 'Corruption Blast': ab(70, 'e', -20, 15, 300, { own: true, dot: 1, x: [8, 200] }), 'Smoke Tendrils': ab(75, 'e', 0, 45, 472, OWN), 'Magma Tempest': ab(85, 'e', -20, 21, 320, { own: true, dot: 1, x: [24, 320] }),
    Omnipower: ab(12, 'u', -60, 30, 460), Sunshine: ab(76, 'u', -100, 60, 240, { up: 'Greater Sunshine', quest: WAKES }), Tsunami: ab(90, 'u', -100, 60, 250, { x: [8, 250] }), 'Runic Charge': ab(26, 'x', 0, 30), 'Sanguine offering': ab(96, 'x', 0, 90, 0, OWN),
  },
};
// Werkt bij elke style. need = shield nodig
const SHARED = {
  Sacrifice: ab(55, 'b', 9, 30, 70, { skill: CON, quest: PIERCE }), "Tuska's Wrath": ab(50, 'b', 9, 15, 80, { skill: CON, own: true }), 'Storm Shards': ab(70, 'x', 9, 30, 0, { skill: CON, own: true }), Shatter: ab(70, 'x', -15, 120, 0, { skill: CON, own: true }), Onslaught: ab(90, 'x', -100, 120, 0, { skill: CON, own: true }), Reprisal: ab(85, 'x', -15, 60, 0, { skill: CON, own: true }), 'Vital Drain': ab(74, 'x', 0, 90, 0, { skill: CON, own: true }), "Guthix's Blessing": ab(85, 'x', -100, 300, 0, { skill: CON, quest: WAKES }), 'Ice Asylum': ab(91, 'x', -100, 300, 0, { skill: CON, own: true }), 'Eat Food': ab(1, 'x', 0, 0, 0, { skill: CON }), "Slayer's Insight": ab(1, 'x', 0, 120, 0, { skill: CON, own: true }), 'Weapon Special Attack': ab(1, 'x', 0, 0, 0, { skill: CON }),
  'Dragon Slayer (ability)': ab(1, 'x', 0, 60, 0, { skill: CON, own: true }), 'Demon Slayer (ability)': ab(1, 'x', 0, 60, 0, { skill: CON, own: true }), 'Undead Slayer (ability)': ab(1, 'x', 0, 60, 0, { skill: CON, own: true }), 'Vampyre Slayer (ability)': ab(82, 'x', 0, 60, 0, { skill: CON, own: true }),
  Freedom: ab(3, 'x', 9, 30, 0, { skill: DEF }), Provoke: ab(24, 'x', 9, 10.2, 0, { skill: DEF }), Anticipation: ab(34, 'x', 9, 24.6, 0, { skill: DEF }), Devotion: ab(37, 'x', -15, 60, 0, { skill: DEF, quest: PIERCE }), Debilitate: ab(55, 'x', -15, 30, 60, { skill: DEF }), 'Natural Instinct': ab(85, 'x', -100, 120, 0, { skill: DEF, quest: WAKES }), Aggression: ab(1, 'x', 0, 90, 0, { skill: DEF, own: true }),
  Bash: ab(8, 'x', 9, 15, 0, { skill: DEF, need: 1 }), Revenge: ab(15, 'x', -15, 45, 0, { skill: DEF, need: 1 }), Immortality: ab(29, 'x', -100, 120, 0, { skill: DEF, need: 1 }), Reflect: ab(37, 'x', -15, 30, 0, { skill: DEF, need: 1 }), Resonance: ab(48, 'x', 9, 30, 0, { skill: DEF, need: 1 }), Divert: ab(48, 'x', 9, 30, 0, { skill: DEF, need: 1, own: true }), Rejuvenate: ab(52, 'x', -100, 300, 0, { skill: DEF, need: 1 }), Preparation: ab(67, 'x', 9, 20.4, 0, { skill: DEF, need: 1 }), Barricade: ab(81, 'x', -100, 60, 0, { skill: DEF, need: 1 }),
};
// De betere versies: wat er anders is
const UPS = { 'Greater Fury': { d: 130 }, 'Greater Flurry': {}, 'Greater Barge': {}, 'Greater Ricochet': { d: 135, h: 7, x: [6, 80] }, "Greater Death's Swiftness": {}, 'Greater Sonic Wave': { d: 125 }, 'Greater Chain': { d: 90, x: [6, 90] }, 'Greater Concentrated Blast': { d: 146 }, 'Greater Sunshine': { d: 315 } };
// De special van je wapen. Revolution gebruikt hem nooit, dus dit is altijd een toets. w = wapens, st = damage per Necrosis of soul erbij
const sp = (n, w, a, cd, d, x = {}) => ({ n, w, a, cd, d, ...x });
export const SPECIALS = {
  Necromancy: [sp('Death Grasp', ['Death guard (tier 70)', 'Death guard (tier 80)', 'Death guard (tier 90)'], 25, 30, 450, { nec: 40 }), sp('Death Essence', ['Omni guard'], 30, 60, 400), sp('Soul Crush', ["Devourer's Guard"], 25, 60, 150, { soul: 150 })],
  Melee: [sp('Igneous Cleave', ['Ek-ZekKil'], 50, 60, 584), sp("Saradomin's Lightning", ['Saradomin sword'], 100, 0, 610), sp('The Final Flurry', ["Varanus's Mercy"], 50, 0, 491), sp("Armadyl's Judgement", ['Armadyl godsword'], 50, 0, 440), sp('Blackhole', ['Zaros godsword'], 50, 60, 440, { mul: [19.8, 1.25] }), sp('Slice & Dice', ['Dragon claw', 'Superior dragon claw'], 50, 0, 400), sp('Vine Call', ['Abyssal vine whip'], 60, 19.8, 335, { x: [9, 225] }), sp('Icy Tempest', ['Dark Shard of Leng'], 30, 15, 315, { x: [9, 190] }), sp('Draconic Cleave', ['Dragon longsword', 'Superior dragon longsword'], 25, 0, 295), sp('Sunfall Slam', ["Tumeken's Light"], 40, 60, 295, { x: [9, 295] }), sp('Powerstab', ['Dragon 2h sword'], 50, 0, 290, { x: [25, 290] }), sp('Draconic Puncture', ['Dragon dagger', 'Superior dragon dagger'], 25, 0, 280), sp('Feint', ["Vesta's longsword", "Superior Vesta's longsword"], 25, 0, 275), sp('Sweep', ['Dragon halberd'], 30, 0, 270, { x: [9, 270] }), sp('Draconic Blow', ['Dragon mace', 'Superior dragon mace'], 20, 0, 260), sp('Draconic Slash', ['Dragon scimitar', 'Superior dragon scimitar'], 25, 0, 260), sp('Disrupt', ["Korasi's sword"], 60, 0, 250, { x: [9, 250] }), sp('Warstrike', ['Bandos godsword'], 100, 0, 245), sp('Healing Blade', ['Saradomin godsword'], 50, 0, 200), sp('Ice Cleave', ['Zamorak godsword'], 60, 0, 200), sp('Obliterate', ["Statius's warhammer", "Superior Statius's warhammer"], 35, 0, 170)],
  Ranged: [sp('Shadowfall', ['Gloomfire bow'], 65, 0, 465), sp('Descent of Darkness', ['Dark bow'], 65, 0, 420), sp('Sanguine Volley', ["Malachi's tooth"], 40, 60, 400), sp('Destructive Shot', ['Zamorak bow'], 40, 0, 340), sp('Aimed Shot', ['Hand cannon'], 35, 0, 330, { ch: 3 }), sp('Phantom strike', ["Morrigan's javelin", "Superior Morrigan's javelin"], 50, 0, 305), sp('Crystal Rain', ['Seren godbow'], 30, 30, 420), sp('Twin fang', ['Magic shortbow'], 50, 0, 260), sp('Defiance', ["Zanik's crossbow"], 40, 0, 250), sp('Balance by Force', ['Bow of the Last Guardian'], 30, 0, 245), sp('Powershot', ['Magic longbow', 'Magic composite bow'], 35, 0, 220), sp('Deep Burn', ['Strykebow'], 25, 0, 195), sp('Balanced Shot', ['Guthix bow'], 35, 0, 180), sp('Restorative Shot', ['Saradomin bow'], 30, 0, 140), sp('Twin Shot', ['Quickbow'], 35, 0, 120)],
  Magic: [sp('Soulfire', ['Roar of Awakening'], 35, 45, 1255), sp('Iban Blast', ["Iban's staff"], 50, 0, 365), sp('Tempest of Armadyl', ['Armadyl battlestaff'], 50, 0, 300, { ch: 3 }), sp('From the Shadows', ['Staff of Sliske'], 50, 0, 300), sp('Reap', ['Penance trident', 'Penance master trident'], 45, 0, 290), sp('The Last Command', ["Legatus's emberstaff"], 35, 0, 290), sp('Saradomin Strike', ['Saradomin staff'], 25, 0, 220), sp('Flames of Zamorak', ['Zamorak staff'], 25, 0, 220), sp('Claws of Guthix', ['Guthix staff'], 25, 0, 220), sp('Devour', ['Obliteration'], 50, 0, 220), sp('Miasmic Barrage', ["Zuriel's staff", "Superior Zuriel's staff"], 50, 0, 170, { x: [8, 220] }), sp('Instability', ['Fractured Staff of Armadyl'], 50, 60, 130)],
};
export const SPEC = 'Weapon Special Attack';
const plain = (n) => String(n || '').toLowerCase().replace(/^augmented /, '').replace(/ \((?:or|blood|ice|shadow|barrows|aurora|third age|soul)\)$/, '');
// Welke special hoort bij dit wapen (naam uit Gear)?
export const specialOf = (style, weapon) => { const w = plain(weapon); return (SPECIALS[style] || []).find((s) => s.w.some((x) => plain(x) === w)) || null; };
// Kies je niets, dan gaat tick. bij Necromancy vanaf 70 uit van je Death guard: die maak je zelf en heeft iedereen
export const pickSpecial = (style, me = {}) => (me.special === 'geen' || me.no?.includes(SPEC) ? null : SPECIALS[style].find((s) => s.n === me.special) || specialOf(style, me.weapon) || (style === 'Necromancy' && !me.weapon && (me.level ?? 1) >= 70 ? SPECIALS.Necromancy[0] : null));
export const ABILITIES = Object.assign({}, ...Object.values(STYLE), SHARED);
export const STYLES = ['Necromancy', 'Melee', 'Ranged', 'Magic'];
export const styleSkill = (s) => (s === 'Melee' ? 'Attack' : s);
const AUTO = Object.fromEntries(STYLES.map((s) => [s, Object.keys(STYLE[s])[0]]));
export const LANTERN = 'Soulbound lantern';
// Wat je los vrijspeelt: het item (voor de prijs), waar het vandaan komt, en of de wiki het de moeite waard vindt terwijl je levelt
export const UNLOCKS = {
  'Greater Fury': { item: 'Greater Fury ability codex', from: 'Verak Lith' }, 'Greater Flurry': { item: 'Greater Flurry ability codex', from: 'Astellarn' }, 'Chaos Roar': { item: 'Chaos Roar ability codex', from: 'Zamorak, Lord of Chaos' },
  'Greater Ricochet': { item: 'Greater Ricochet ability codex', from: 'Raksha' }, "Greater Death's Swiftness": { item: "Greater Death's Swiftness ability codex", from: 'Zamorak, Lord of Chaos' }, 'Corruption Shot': { item: 'Mazcab ability codex', from: 'Liberation of Mazcab' },
  'Greater Sonic Wave': { item: 'Greater Sonic Wave ability codex', from: 'risen ghosts', good: 1 }, 'Greater Concentrated Blast': { item: 'Greater Concentrated blast ability codex', from: 'Kerapac', good: 2 }, 'Corruption Blast': { item: 'Mazcab ability codex', from: 'Liberation of Mazcab', good: 1 },
  'Greater Chain': { item: 'Greater Chain ability codex', from: 'Raksha' }, 'Greater Sunshine': { item: 'Greater Sunshine ability codex', from: 'Zamorak, Lord of Chaos' }, 'Magma Tempest': { item: 'Magma Tempest ability codex', from: 'TzKal-Zuk' },
  'Greater Barge': { item: 'Greater Barge ability codex', from: 'the Crassian Leviathan' }, "Tuska's Wrath": { item: "Tuska's Wrath ability codex", from: 'Goebie supplies' },
  [LANTERN]: { item: null, from: 'Rasial' },
};
// q, e, b, s, u60, u100 en x vallen aan; g1 t/m g6 zijn voor bescherming
export const ROLES = ['q', 'e', 'u60', 'u100', 'x', 'b', 's', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6'];
export const KEYS0 = { q: 'Q', e: 'E', u60: 'R', u100: 'F', x: 'C', b: 'Z', s: 'X', g1: 'T', g2: 'G', g3: 'V', g4: '1', g5: '2', g6: '3' };
export const CAMERA = ['W', 'A', 'S', 'D'];
const FREE = ['Q', 'E', 'R', 'F', 'Z', 'X', 'C', 'T', 'G', 'V', '1', '2', '3', '4', '5', 'B', 'Y', 'H', '6', '7'];

const levelOf = (a, me) => (a.skill ? me.lv?.[a.skill] ?? (a.skill === CON ? me.con : null) ?? 1 : me.level ?? 1);
const questFn = (me) => me.questOf || ((q) => me.quests?.[q] ?? null);
export const QUESTS = [WAKES, PIERCE];
// Kun je hem? questOf(naam) = true, false of null (onbekend: dan het voordeel van de twijfel)
export function canUse(name, me = {}) {
  const a = ABILITIES[name], { own = [], no = [] } = me, questOf = questFn(me);
  if (!a) return false;
  return levelOf(a, me) >= a.l && (!a.own || own.includes(name)) && !no.includes(name) && !(a.quest && questOf(a.quest) === false && !own.includes(name));
}
// Heb je de codex, dan staat de betere versie op dezelfde plek
export const shown = (name, own = []) => { const u = ABILITIES[name]?.up; return u && own.includes(u) ? u : name; };
export const baseOf = (name) => Object.keys(ABILITIES).find((k) => ABILITIES[k].up === name) || name;
const CONJ = ['Conjure Vengeful Ghost', 'Conjure Skeleton Warrior', 'Conjure Putrid Zombie'], CREW = 5;

// ---------- het gevecht: met kosten, stacks, cooldowns en gemiddelde damage. Zonder gear, perks en prayer. ----------
export const GCD = 1.8;
export const newFight = (lantern = false, opt = {}) => ({ t: 0, ad: 0, n: 0, s: 0, cap: lantern ? 5 : 3, cd: {}, ld: -1, up: [0, 0], conj: {}, log: [], lost: 0, dmg: 0, bl: 0, buff: [-1, 1], next: 1, wind: -1, haunt: -1, flow: 0, chain: 0, step: {}, left: {}, T: opt.group ? CREW : 1, own: opt.own || [], lv: opt.level ?? 99, spec: opt.spec || null, can: opt.have ? (n) => opt.have.includes(n) : () => true });
const inLiving = (S) => S.ld > S.t, buffed = (S) => S.buff[0] > S.t;
const cool = (S, n) => Math.max(0, (S.cd[n] || 0) - S.t);
const stat = (S, n) => { if (n === SPEC && S.spec) return { ...S.spec, k: 'e', a: -S.spec.a }; const a = ABILITIES[n]; return a.up && S.own.includes(a.up) ? { ...a, ...UPS[a.up] } : a; };
// Dismember en Spectral Scythe mag je na elkaar nog een keer gebruiken, elke keer sterker en duurder
const RECAST = { Dismember: { for: 24, steps: [{ n: 'Slaughter', c: 25 }, { n: 'Massacre', c: 25 }] }, 'Spectral Scythe': { for: 15, steps: [{ l: 70, c: 20, d: 200, x: [25, 200] }, { l: 80, c: 30, d: 250, x: [25, 250] }] } };
const stepOf = (S, n) => { const r = RECAST[n], p = S.step[n]; if (!r || !p || p.until <= S.t) return null; const x = r.steps[p.i]; return x && (x.n ? S.can(x.n) : S.lv >= x.l) ? x : null; };
const COMMAND = { 'Conjure Skeleton Warrior': 'Command Skeleton Warrior', 'Conjure Vengeful Ghost': 'Command Vengeful Ghost', 'Conjure Putrid Zombie': 'Command Putrid Zombie' };
export const costOf = (S, n) => { const st = stepOf(S, n), c = n === 'Finger of Death' ? Math.max(0, 60 - 10 * Math.min(6, S.n)) : st ? st.c : n === SPEC ? S.spec?.a ?? 101 : Math.max(0, -ABILITIES[n].a); return c * (1 - S.flow); };
export function canCast(S, n) {
  const a = ABILITIES[n];
  if (a.conj) {
    if (!(S.conj[n] > S.t)) return cool(S, n) <= 0.01;
    const c = COMMAND[n]; return !!c && S.can(c) && cool(S, c) <= 0.01 && !(n === 'Conjure Vengeful Ghost' && S.haunt > S.t);
  }
  if (stepOf(S, n)) return S.ad >= costOf(S, n);
  if (cool(S, n) > 0.01) return false;
  if (n === 'Volley of Souls') return S.s >= 2;
  if (n === 'Soul Strike' && S.s < 1) return false;
  return S.ad >= costOf(S, n);
}
export const COMBO = 8; // Necrosis die je spaart voor Threads of Fate met Death Grasp
// Is dit een góéd moment? bar = barFor(...)
export function goodNow(S, role, bar) {
  const k = Object.fromEntries(bar.keys.map((x) => [x.role, x.name])), n = k[role];
  if (!n || !canCast(S, n)) return false;
  if (role === 'e') return S.s >= S.cap;
  // Wat doortikt pas opnieuw als het bijna is uitgewerkt, anders gooi je de rest weg
  if (role === 'b' && inLiving(S) && k.u60) return false; // dan is alles voor Death Skulls
  if (role === 'b') return n !== 'Bloat' || (S.left.Bloat || 0) <= S.t + 1.8;
  if (role === 's' && S.T > 1 && k.x === 'Threads of Fate' && S.spec?.nec) return S.thread > S.t;
  if (role === 's') return !S.spec?.nec || (inLiving(S) && k.q ? S.n >= 10 : S.n >= 4); // in Living Death is Finger of Death de betere klap
  // Threads of Fate en Death Grasp horen bij elkaar: eerst sparen, dan raakt die ene klap vijf monsters
  if (n === 'Threads of Fate') return S.T > 1 && (k.s && S.spec?.nec ? S.n >= COMBO && S.ad >= S.spec.a && cool(S, SPEC) <= GCD : S.n >= 6 || S.s >= S.cap);
  if (role === 'u100' || role === 'x') return true; // Meteor Strike en Imbue verdienen zichzelf terug
  // Sparen: haal je de adrenaline voor je sterkere ability nog terug voordat die weer klaarstaat? (9% per 1,8 seconde)
  const left = S.ad - costOf(S, n), back = (r, want) => !k[r] || cool(S, k[r]) >= (want - left) / 5;
  if (role === 'u60') return inLiving(S) || buffed(S) || back('u100', 100); // in je ultimate gaat alles eruit
  if (n === 'Finger of Death') return S.n >= 6 || (S.ad >= 95 && back('u60', 60) && back('u100', 100));
  return buffed(S) || (back('u60', 60) && back('u100', 100));
}
const spread = (S, x) => (x ? Math.min(S.T - 1, x[0]) * x[1] : 0);
export function cast(S, n) {
  const a = stat(S, n), cost = costOf(S, n), st = stepOf(S, n), e = { n, c: cost, t: S.t, s: S.s, st: S.n }, live = inLiving(S), basic = a.k === 'b', wide = S.T > 1;
  const melee = !!STYLE.Melee[n], dot = a.dot || a.conj, command = a.conj && S.conj[n] > S.t ? COMMAND[n] : null, two = S.hand !== 'dual';
  // Damage
  let d = st ? st.d ?? ABILITIES[st.n].d : a.d, more = st ? st.x : a.x || (two ? a.x2h : null), h = a.h || 1, wait = a.ch || GCD;
  if (command) { d = ABILITIES[command].d; more = ABILITIES[command].x; } else if (a.conj) { d = 0; more = null; }
  if (n === 'Volley of Souls') d = 150 * S.s;
  if (n === SPEC && S.spec) { d += (S.spec.nec || 0) * S.n + (S.spec.soul || 0) * S.s; if (S.spec.nec) S.n = 0; if (S.spec.soul) S.s = 0; }
  if (n === 'Death Skulls' && wide) d = 1250;
  if (n === 'Bloat') { const over = Math.max(0, (S.left.Bloat || 0) - S.t); d -= Math.floor(over / GCD) * 37.5; S.left.Bloat = S.t + 19.8; }
  if (n === 'Finger of Death' && live) d *= 1.5;
  if (S.bl >= 4) { if (n === 'Assault') { d += 160; S.bl -= 4; } else if (n === 'Hurricane') { d += 85; more = [9, 255]; S.bl -= 4; } else if (n === 'Flurry') { d *= 1.32; more = [8, 690]; S.bl -= 4; } }
  if (n === 'Dragon Breath' && S.left.Combust > S.t) d *= 1.25;
  if (n === 'Combust') S.left.Combust = S.t + 18;
  let extra = spread(S, more);
  // Threads of Fate: alles wat één monster raakt, raakt er vier bij. Van Bloat tikt daar maar een kwart op door.
  if (S.thread > S.t && wide && d > 0 && !more && (STYLE.Necromancy[n] || n === SPEC) && !a.conj && n !== 'Death Skulls') extra = spread(S, [4, n === 'Bloat' ? d * 0.45 : d]);
  if (S.chain > 0 && wide && d > 0 && !extra && STYLE.Magic[n]) { extra = spread(S, [S.chain, d / 2]); S.chain = 0; }
  if (S.wind > S.t && STYLE.Ranged[n]) { d += 20 * h; if (extra) extra += spread(S, [more[0], 20]); if (n === 'Rapid Fire') S.wind += 4.8; }
  if (d > 0 && !dot) { d *= 1 + (S.next - 1) / (S.next === 1.5 ? h : 1); S.next = 1; }
  const mul = (buffed(S) && !(melee && dot) && !command ? S.buff[1] : 1) * (S.haunt > S.t ? 1.1 : 1);
  e.d = (d + extra) * mul; S.dmg += e.d;
  // Adrenaline en stacks
  if (a.a > 0) S.ad += a.a + (n === 'Touch of Death' && live ? 6 : 0);
  S.ad -= cost; if (cost > 0) S.flow = 0;
  if (n === 'Finger of Death') { S.lost += cost; S.n -= Math.min(6, S.n); }
  if (n === 'Volley of Souls') S.s = 0;
  if (n === 'Soul Strike') S.s -= 1;
  if (n === 'Threads of Fate') S.thread = S.t + 6.6;
  if (n === 'Soul Sap') S.s = Math.min(S.cap, S.s + (S.thread > S.t ? S.T : 1));
  if (n === 'Spectral Scythe') { S.part = (S.part || 0) + 0.25 * S.T; const g = Math.floor(S.part); S.part -= g; S.s = Math.min(S.cap, S.s + g); }
  if (n === 'Touch of Death') S.n = Math.min(12, S.n + 4);
  if (n === 'Necromancy (ability)' && live) S.n = Math.min(12, S.n + 2);
  if (melee && basic) S.bl = Math.min(buffed(S) ? 8 : 4, S.bl + (n === 'Rend' ? 2 : 1) * (buffed(S) ? 2 : 1));
  // Wat het aanzet
  if (n === 'Living Death') { S.ld = S.t + 30; S.cd['Touch of Death'] = 0; S.cd['Death Skulls'] = 0; }
  if (n === 'Berserk') { S.buff = [S.t + 19.8, 1.75]; S.bl = Math.min(8, S.bl + 4); }
  if (n === "Death's Swiftness" || n === 'Sunshine') S.buff = [S.t + (S.own.includes(a.up) ? 37.2 : 30), 1.5];
  if (n === 'Fury') S.next = S.own.includes('Greater Fury') ? 1.5 : 1.125;
  if (n === 'Chaos Roar') S.next = 1.75;
  if (n === 'Concentrated Blast') S.next = S.own.includes(a.up) ? 1.1 : 1.075;
  if (n === 'Sonic Wave') S.flow = S.own.includes(a.up) ? 0.2 : 0.1;
  if (n === 'Chain') S.chain = S.own.includes(a.up) ? 6 : 2;
  if (n === 'Galeshot') S.wind = S.t + 6;
  if (n === SPEC && S.spec?.mul && !buffed(S)) S.buff = [S.t + S.spec.mul[0], S.spec.mul[1]];
  // Cooldowns, recasts en helpers
  if (command) { S.cd[command] = S.t + ABILITIES[command].cd; if (n === 'Conjure Vengeful Ghost') S.haunt = S.conj[n]; if (n === 'Conjure Putrid Zombie') S.conj[n] = 0; } else if (n === 'Conjure Undead Army') { S.conj[n] = S.t + 60; for (const c of CONJ) S.conj[c] = S.t + 60; } else if (a.conj) S.conj[n] = S.t + 60;
  if (RECAST[n]) { if (st) S.step[n].i++; else S.step[n] = { i: 0, until: S.t + RECAST[n].for }; }
  if (a.cd && !st && !command) S.cd[n] = S.t + (n === 'Death Skulls' && live ? 10.2 : n === 'Overpower' && buffed(S) ? 9 : n === 'Hurricane' ? Math.max(GCD, a.cd - 3 * Math.min(S.T, 10)) : a.cd);
  if (n === 'Piercing Shot' && S.cd.Snipe) S.cd.Snipe -= 4.8;
  // Meteor Strike geeft 4,5% per tick, Imbue: Shadows 5% per hit, allebei 30 seconden lang
  if (S.up[0] > S.t) S.ad += S.up[1] < 0 ? -S.up[1] * h * (d > 0 ? 1 : 0) : S.up[1] * wait / GCD;
  if (n === 'Meteor Strike') S.up = [S.t + 30, 13.5];
  if (n === 'Imbue: Shadows') S.up = [S.t + 30, -5];
  S.ad = Math.max(0, Math.min(100, S.ad));
  // Je helpers vechten door terwijl jij castet
  for (const c of CONJ) if (S.conj[c] > S.t) { const p = ABILITIES[c], g = (p.d + spread(S, p.x)) * wait / 60; S.dmg += g; e.d += g; }
  S.t = Math.round((S.t + Math.max(GCD, wait)) * 10) / 10;
  e.ad = S.ad; if (!S.quiet) S.log.push(e);
  return e;
}
export const byRevolution = (S, list, bar) => { for (const n of list) if (canCast(S, n)) return n; return bar.auto; }; // het eerste slot dat kan
export function byYou(S, bar) {
  for (const r of ['u100', 'x', 'b', 's', 'u60', 'q', 'e']) if (goodNow(S, r, bar)) return bar.keys.find((k) => k.role === r).name;
  return byRevolution(S, bar.build, bar);
}
// Zo drukt een mens: je ziet hem oplichten en bent er één ability later bij. Revolution slaat intussen gewoon door.
const LATE = [0, 1, 2]; // een bar moet goed zijn als je op tijd bent, maar ook als je wat laat bent
export function byHuman(S, bar) {
  const lit = (S.lit ||= {}); let pick = null;
  for (const r of ['u100', 'x', 'b', 's', 'u60', 'q', 'e']) { const k = bar.keys.find((x) => x.role === r); if (!k) continue; lit[r] = goodNow(S, r, bar) ? (lit[r] || 0) + 1 : 0; if (!pick && lit[r] > S.late) { pick = k.name; lit[r] = 0; } }
  return pick || byRevolution(S, bar.build, bar);
}
const turn = (S, bar, mode) => (mode === 'auto' ? byRevolution(S, bar.full, bar) : mode === 'perfect' ? byYou(S, bar) : byHuman(S, bar));
export const fightOf = (bar) => { const S = newFight(bar.lantern, bar); S.hand = bar.hands; S.late = bar.late ?? 1; return S; };
const run = (bar, mode, seconds) => { const S = fightOf(bar); while (S.t < seconds) cast(S, turn(S, bar, mode)); return S; };
export function simulate(bar, mode, seconds = 120) {
  const S = run(bar, mode, seconds), count = (n) => S.log.filter((x) => x.n === n).length;
  return { S, log: S.log, count, dps: S.dmg / S.t, ults: bar.keys.filter((k) => k.role[0] === 'u').map((k) => ({ ...k, n: count(k.name) })) };
}

// ---------- de sterkste bar zoeken bij wat jij hebt ----------
// Welke abilities mogen op welke toets. tick. probeert alle combinaties uit en houdt de beste over.
const KEYS = {
  Necromancy: { q: ['Finger of Death'], e: ['Volley of Souls'], u60: ['Death Skulls'], u100: ['Living Death'], b: ['Bloat', 'Spectral Scythe'], x: ['Threads of Fate'], s: [SPEC] },
  Melee: { q: ['Hurricane', 'Flurry', 'Assault'], u60: ['Overpower', 'Pulverise'], u100: ['Berserk'], x: ['Meteor Strike'], b: ['Dismember'], s: [SPEC] },
  Ranged: { q: ['Rapid Fire', 'Bombardment', 'Snap Shot'], u60: ['Deadshot'], u100: ["Death's Swiftness"], x: ['Imbue: Shadows'], b: ['Corruption Shot'], s: [SPEC] },
  Magic: { q: ['Asphyxiate', 'Wild Magic', 'Magma Tempest'], u60: ['Omnipower'], u100: ['Sunshine', 'Tsunami'], b: ['Corruption Blast', 'Magma Tempest'], s: [SPEC] },
};
// Hooguit drie toetsen, en elke toets moet zijn plek verdienen.
const MOST = 3, ENOUGH = 0.02;
// Volgordes die in het spel hun waarde bewezen hebben. Het zoeken begint er ook bij, dus het advies wordt nooit slechter dan dit.
const KNOWN = {
  Necromancy: [['Conjure Vengeful Ghost', 'Conjure Skeleton Warrior', 'Soul Sap', 'Touch of Death', 'Finger of Death', 'Bloat', 'Volley of Souls'], ['Conjure Undead Army', 'Death Skulls', 'Conjure Vengeful Ghost', 'Living Death', 'Soul Sap', 'Conjure Skeleton Warrior', 'Touch of Death', 'Sacrifice', 'Volley of Souls', 'Finger of Death', 'Bloat'], ['Conjure Vengeful Ghost', 'Conjure Putrid Zombie', 'Death Skulls', 'Soul Strike', 'Soul Sap', 'Spectral Scythe', 'Blood Siphon', 'Touch of Death', 'Finger of Death', 'Bloat']],
  Melee: [['Rend', 'Berserk', 'Pulverise', 'Overpower', 'Fury', 'Hurricane', 'Dismember', 'Punish', 'Adaptive Strike', 'Assault'], ['Overpower', 'Hurricane', 'Adaptive Strike', 'Fury', 'Rend', 'Assault']],
  Ranged: [['Galeshot', "Death's Swiftness", 'Rapid Fire', 'Deadshot', 'Ricochet', 'Snipe', 'Snap Shot', 'Piercing Shot'], ['Galeshot', "Death's Swiftness", 'Ricochet', 'Bombardment', 'Deadshot', 'Snap Shot', 'Piercing Shot']],
  Magic: [['Sunshine', 'Asphyxiate', 'Concentrated Blast', 'Omnipower', 'Combust', 'Sonic Wave', 'Dragon Breath', 'Chain', 'Wild Magic'], ['Sunshine', 'Dragon Breath', 'Chain', 'Omnipower', 'Concentrated Blast', 'Asphyxiate', 'Sonic Wave', 'Combust', 'Wild Magic']],
};
// Scheelt een bewezen volgorde minder dan 3%, dan wint die: zo precies is een berekening niet
const CLOSE = 0.97, GHOST = 'Conjure Vengeful Ghost', ZOMBIE = 'Conjure Putrid Zombie';
const SLOTS = 14, MARKS = [24, 48, 75, 105, 140, 180];
// Damage per seconde, gemiddeld over korte en lange gevechten: de meeste monsters gaan binnen een halve minuut dood. Zo wint een bar niet omdat hij toevallig goed uitkomt.
function rate(bar, mode) {
  const S = fightOf(bar); S.quiet = true; let sum = 0;
  for (const m of MARKS) { while (S.t < m) cast(S, turn(S, bar, mode)); sum += S.dmg / S.t; }
  return sum / MARKS.length;
}
// Zet elke ability om de beurt op zijn beste plek, of haal hem eraf, tot er niets meer te winnen is
function climb(list, pool, score) {
  let best = list, top = score(best);
  for (let round = 0; round < 12; round++) {
    let moved = false;
    for (const n of pool) {
      const rest = best.filter((x) => x !== n), had = rest.length < best.length; let win = null, w = top * 1.0004;
      if (had) { const v = score(rest); if (v > w) { w = v; win = rest; } }
      if (rest.length < SLOTS) for (let i = 0; i <= rest.length; i++) { if (had && best[i] === n) continue; const l = [...rest.slice(0, i), n, ...rest.slice(i)], v = score(l); if (v > w) { w = v; win = l; } }
      if (win) { best = win; top = w; moved = true; }
    }
    if (!moved) break;
  }
  // Wat bijna niets toevoegt gaat eraf: een korte bar is makkelijker
  for (const n of [...best].reverse()) { const rest = best.filter((x) => x !== n), v = score(rest); if (v >= top * 0.997) { best = rest; top = Math.max(top * 0.997, v); } }
  return [best, score(best)];
}
const bestOf = (starts, pool, score) => starts.map((s) => climb(s, pool, score)).reduce((a, b) => (b[1] > a[1] * 1.0005 ? b : a));
const memo = new Map();
export function barFor(style, me = {}) {
  const level = me.level ?? 1, hands = me.hands === 'dual' ? 'dual' : '2h', own = me.own || [], ok = (n) => canUse(n, me) && (!ABILITIES[n].hand || ABILITIES[n].hand === hands);
  const army = style === 'Necromancy' && ok('Conjure Undead Army'), lantern = style === 'Necromancy' && own.includes(LANTERN);
  const all = [...Object.keys(STYLE[style]), ...Object.keys(SHARED)].filter((n) => n !== AUTO[style]), have = all.filter(ok);
  const spec = pickSpecial(style, me), base = { style, auto: AUTO[style], group: !!me.group, spec, own, lantern, hands: style === 'Melee' ? hands : null, level, have };
  const pins = (me.pin || []).filter((n) => n === SPEC ? !!spec : have.includes(n));
  const key = JSON.stringify([style, spec?.n || 0, pins, me.group ? 1 : 0, style === 'Melee' ? hands : 0, lantern, level >= 70, level >= 80, level >= 52, have.filter((n) => ABILITIES[n].k !== 'x'), own.filter((n) => UPS[n])]);
  let got = memo.get(key);
  if (!got) {
    // Tot 52 kun je maar één conjure tegelijk hebben, daarna twee. Undead Army roept ze allemaal.
    const fits = (l) => army || l.filter((n) => CONJ.includes(n)).length <= (level < 52 ? 1 : 2);
    const pool = have.filter((n) => { const a = ABILITIES[n]; return a.k !== 'x' && !a.cmd && !a.after; });
    // Op een toets mag ook de special van je wapen, en bij groepen Threads of Fate
    const can = (n) => (n === SPEC ? !!spec : n === 'Threads of Fate' ? !!me.group && have.includes(n) : pool.includes(n));
    const score = (mode, keys) => (l) => (fits(l) ? rate({ ...base, full: l, build: l, keys }, mode) : 0);
    const pack = (l) => l.reduce((o, n) => (fits([...o, n]) && o.length < SLOTS ? [...o, n] : o), []), by = (f) => [...pool].sort((a, b) => f(b) - f(a));
    const cost = (n) => Math.max(0, -ABILITIES[n].a), worth = by((n) => ABILITIES[n].d), ults = by((n) => (ABILITIES[n].k === 'u' ? 5000 : 0) + (ABILITIES[n].conj ? 9000 : 0) - cost(n) * 3 + ABILITIES[n].d);
    // Eerst alles op Revolution: dat is de bar die altijd werkt, ook als je niets drukt. Je helpers en wat adrenaline opbouwt voorop.
    const build1 = by((n) => (ABILITIES[n].conj ? 9000 : 0) + (cost(n) === 0 ? 4000 : 0) - cost(n) * 3 + (ABILITIES[n].a > 0 ? 600 : 0) + ABILITIES[n].d / 10), slow = by((n) => (ABILITIES[n].conj ? 9000 : 0) + (ABILITIES[n].a > 0 ? 5000 : 0) + ABILITIES[n].d);
    const known = KNOWN[style].map((l) => pack(l.filter((n) => pool.includes(n)))).filter((l) => l.length > 3).map((l) => [l, score('auto', [])(l)]).sort((a, b) => b[1] - a[1])[0];
    let [full, auto] = bestOf([[], ...(known ? [known[0]] : []), pack(ults), pack(ults.filter((n) => cost(n) !== 25 && cost(n) !== 20)), pack(build1), pack(slow), pack(slow.filter((n) => ABILITIES[n].k !== 'u')), ...ults.filter((n) => ABILITIES[n].k === 'u').map((u) => pack(ults.filter((n) => n === u || ABILITIES[n].k !== 'u')))], worth, score('auto', []));
    if (known && known[1] >= auto * CLOSE) [full, auto] = known;
    // Tegen één monster doen de ghost en de zombie bijna evenveel, maar de ghost healt je ook
    const heal = (l, f) => { const g = l.map((n) => (n === ZOMBIE ? GHOST : n)); return !me.group && l.includes(ZOMBIE) && !l.includes(GHOST) && pool.includes(GHOST) && f(g) >= f(l) * 0.98 ? g : l; };
    full = heal(full, score('auto', [])); auto = score('auto', [])(full);
    // Dan pas: wat levert zelf drukken op, als je drukt zoals een mens? Revolution houdt een bar die ook zonder jou doorgaat.
    let combos = [[]];
    for (const role of ROLES) { const c = (KEYS[style][role] || []).filter((n) => can(n)); if (c.length) combos = combos.flatMap((k) => [k, ...c.map((name) => [...k, { role, name }])]); }
    combos = combos.filter((k) => k.length && k.length <= Math.max(MOST, pins.length) && new Set(k.map((x) => x.name)).size === k.length);
    // Wat jij er zelf op zet blijft erop, ook als het rekenwerk iets anders zegt
    for (const p of pins) { const l = combos.filter((k) => k.some((x) => x.name === p)); if (l.length) combos = l; }
    const free = (k) => worth.filter((n) => !k.some((x) => x.name === n)), rest = (k) => full.filter((n) => free(k).includes(n)), calm = (k) => pack(slow.filter((n) => free(k).includes(n) && cost(n) === 0));
    // Per aantal toetsen de sterkste bar, gemiddeld over op tijd, iets laat en laat drukken
    const press = (k) => (l) => (fits(l) ? LATE.reduce((n, late) => n + rate({ ...base, full: l, build: l, keys: k, late }, 'you'), 0) / LATE.length : 0);
    const steps = [{ keys: [], build: full, v: auto }], tried = [];
    const quick = combos.map((k) => [k, Math.max(...[rest(k), calm(k)].map(press(k)))]).sort((x, y) => y[1] - x[1]);
    for (let n = 1; n <= Math.max(MOST, pins.length); n++) for (const [k] of quick.filter((x) => x[0].length === n).slice(0, 2)) {
      const from = [rest(k), calm(k)].sort((x, y) => press(k)(y) - press(k)(x)).slice(0, 1), build = heal(bestOf(from, free(k), press(k))[0], press(k)), S = run({ ...base, full, build, keys: k }, 'you', 210), used = k.filter((x) => pins.includes(x.name) || S.log.filter((e) => e.n === x.name).length >= 2); // een toets die je nooit nodig hebt hoort er niet bij
      if (used.length) tried.push({ keys: used, build, v: press(used)(build) });
    }
    for (let n = 1; n <= Math.max(MOST, pins.length); n++) { const x = tried.filter((t) => t.keys.length === n).sort((p, q) => q.v - p.v)[0]; if (x && (pins.length || x.v >= steps[steps.length - 1].v * (1 + ENOUGH * (n - steps[steps.length - 1].keys.length)))) steps.push(x); }
    const win = steps[steps.length - 1];
    const uses = (k, role, build) => { const n = k.find((x) => x.role === role)?.name; return run({ ...base, full, build, keys: k }, 'you', 210).log.filter((e) => e.n === n).length; };
    const keys = ROLES.flatMap((r) => win.keys.filter((x) => x.role === r));
    // Wat je wel hebt maar er niet op staat, met wat het zou schelen
    const put = (role, name) => [...keys.filter((x) => x.role !== role), { role, name }], out = keys.length ? ROLES.flatMap((role) => (KEYS[style][role] || []).filter((n) => can(n) && !keys.some((x) => x.name === n) && !win.build.includes(n)).map((name) => ({ name, role, swap: keys.find((x) => x.role === role)?.name || null, diff: press(put(role, name))(win.build) / win.v - 1, idle: !uses(put(role, name), role, win.build) }))) : [];
    const list = [...new Map(out.sort((a, b) => a.diff - b.diff).map((x) => [x.name, x])).values()].sort((a, b) => b.diff - a.diff);
    const bloat = full.includes('Bloat') ? 1 - score('auto', [])(full.filter((n) => n !== 'Bloat')) / auto : 0;
    got = { full, build: win.build, keys, out: list, gain: auto > 0 ? win.v / auto - 1 : 0, idle: win.keys.length && auto > 0 ? score('auto', [])(win.build) / auto - 1 : 0, bloat,
      steps: steps.map((x) => ({ n: x.keys.length, build: x.build, keys: ROLES.flatMap((r) => x.keys.filter((k) => k.role === r)), gain: auto > 0 ? x.v / auto - 1 : 0 })) };
    if (memo.size > 400) memo.clear();
    memo.set(key, got);
  }
  const next = Object.entries(STYLE[style]).filter(([, a]) => a.k !== 'x' && !a.own && a.l > level && (!a.hand || a.hand === hands)).sort((a, b) => a[1].l - b[1].l)[0]?.[0] || null;
  // Wat je level al haalt maar waar je nog een quest voor nodig hebt
  const quest = all.filter((n) => ABILITIES[n].quest && ABILITIES[n].k !== 'x' && !ok(n) && canUse(n, { ...me, no: [], questOf: () => true })).map((n) => ({ name: n, quest: ABILITIES[n].quest }));
  const named = (l) => l.map((k) => ({ ...k, label: k.name === SPEC ? spec.n : shown(k.name, own) })), keys = named(got.keys), room = Math.max(3, SLOTS - Math.max(got.full.length, got.build.length + keys.length));
  const safe = SAFE.filter((n) => have.includes(n) && (!ABILITIES[n].need || me.shield)).slice(0, Math.min(6, room)).map((name, i) => ({ role: `g${i + 1}`, name }));
  return { ...base, ...got, keys, steps: got.steps.map((x) => ({ ...x, keys: named(x.keys) })), next, quest, safe };
}
// Zoveel toetsen wil je zelf drukken. null = het sterkste
export const withPress = (bar, n = null) => { if (!bar || n == null) return bar; const x = bar.steps.filter((t) => t.n <= n).pop(); return { ...bar, keys: x.keys, build: x.build, gain: x.gain }; };
// Bescherming staat er alleen op als jij erom vraagt. Een volle bar helpt niemand die nog leert.
export const withSafe = (bar, chosen = []) => (bar ? { ...bar, offer: bar.safe, safe: bar.safe.filter((k) => chosen.includes(k.name)) } : bar);
// Bescherming en losse helpers, belangrijkste eerst. Met een shield komen daar betere bij.
const SAFE = ['Eat Food', 'Freedom', 'Reflect', 'Devotion', 'Barricade', 'Debilitate', 'Anticipation', 'Resonance', 'Immortality', 'Undead Slayer (ability)', 'Demon Slayer (ability)', 'Dragon Slayer (ability)', 'Vital Drain', "Guthix's Blessing", 'Ice Asylum', 'Rejuvenate', 'Runic Charge', 'Vampyre Slayer (ability)', "Slayer's Insight", 'Revenge', 'Divert', 'Preparation'];
// Alles wat er is voor deze style, zoals in je ability book. st: have, no (je level is er) of lock (level te laag)
export const GROUPS = ['basic', 'enhanced', 'ultimate', 'other', 'shared', 'defence'];
export function wallOf(style, me = {}) {
  const own = me.own || [], no = me.no || [], out = [];
  const put = (n, a, group, base) => {
    const q = a.quest ? questFn(me)(a.quest) ?? null : null, locked = levelOf(a, me) < a.l, buy = base ? true : !!a.own;
    out.push({ name: n, base: base || n, group, l: a.l, skill: a.skill || styleSkill(style), kind: base ? 'codex' : a.tal ? 'talent' : a.own ? 'codex' : a.quest ? 'quest' : 'level', quest: a.quest || null, sure: q === true, hand: a.hand || null, shield: !!a.need,
      st: locked ? 'lock' : no.includes(n) || (buy && !own.includes(n)) || (q === false && !own.includes(n)) ? 'no' : 'have' });
  };
  const kind = { b: 'basic', e: 'enhanced', u: 'ultimate', x: 'other' };
  for (const [n, a] of Object.entries(STYLE[style])) { if (n === AUTO[style]) continue; put(n, a, kind[a.k]); if (a.up) put(a.up, { ...a, quest: null }, kind[a.k], n); }
  if (style === 'Necromancy') out.push({ name: LANTERN, base: LANTERN, group: 'other', l: 95, skill: style, kind: 'item', quest: null, sure: false, hand: null, shield: false, st: (me.level ?? 1) < 95 ? 'lock' : own.includes(LANTERN) ? 'have' : 'no' });
  for (const [n, a] of Object.entries(SHARED)) if (n !== SPEC) put(n, a, a.skill === DEF ? 'defence' : 'shared');
  return GROUPS.flatMap((g) => out.filter((w) => w.group === g).sort((a, b) => a.l - b.l));
}
export const statOf = (n) => { const b = ABILITIES[n]; return b || { ...ABILITIES[baseOf(n)], ...UPS[n] }; };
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
    const c = style.toLowerCase(), pow = (x) => x?.ad || x?.d || 0, top = (s) => items.filter((x) => x.s === s && x.c === c).sort((a, b) => pow(b) - pow(a) || b.t - a.t)[0], two = top('2h'), mh = top('mh'), off = top('ohw');
    const d2 = pow(two), d1 = pow(mh) + pow(off);
    if (two || mh) out[style] = two && (!mh || d2 >= d1) ? { hands: '2h', n: two.n, t: two.t } : { hands: 'dual', n: mh.n, t: mh.t };
  }
  return out;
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

// Hoe makkelijk je linkerhand bij een toets kan (1 = blind, 3 = je hand moet van zijn plek), en met welke vinger.
// Met WASD rust je hand daarop. Zonder WASD ligt hij op Q, W, E en R.
const REACH = {
  wasd: { E: 1, Q: 1.1, R: 1.2, F: 1.25, 3: 1.5, 2: 1.55, C: 1.6, X: 1.7, 1: 1.75, 4: 1.8, Z: 1.9, V: 1.9, T: 2, G: 2.1, 5: 2.4, B: 2.7, Y: 2.9, H: 2.9, 6: 2.9 },
  free: { E: 1, W: 1, R: 1.05, Q: 1.1, D: 1.2, F: 1.25, S: 1.3, 3: 1.4, 2: 1.45, A: 1.45, 4: 1.6, 1: 1.6, C: 1.7, X: 1.75, T: 1.8, G: 1.9, V: 1.9, Z: 2, 5: 2.2, B: 2.6, Y: 2.8, H: 2.8, 6: 2.8 },
};
const FINGER = Object.fromEntries([['1QAZ', 0], ['2WSX', 1], ['3ED', 2], ['4RFVC5TGB6YH', 3]].flatMap(([l, f]) => [...l].map((c) => [c, f])));
export const reachOf = (c, wasd = true) => REACH[wasd ? 'wasd' : 'free'][c] ?? 3.5;
// Hoe vaak je elke toets per minuut drukt, gemiddeld over je bars, en welke twee vlak na elkaar komen
export function pressesOf(bars) {
  const list = bars.filter(Boolean), n = {}, pair = {};
  for (const bar of list) {
    const S = run(bar, 'you', 210), role = Object.fromEntries(bar.keys.map((k) => [k.name, k.role])), hits = S.log.map((e) => role[e.n] || null), per = 60 / S.t / list.length;
    hits.forEach((r, i) => { if (!r) return; n[r] = (n[r] || 0) + per; const p = hits[i - 1]; if (p && p !== r) { const id = [p, r].sort().join('+'); pair[id] = (pair[id] || 0) + per; } });
    for (const k of bar.keys) n[k.role] = n[k.role] || 0;
  }
  return { n, pair };
}
// Zoek de handigste plek: wat je vaak drukt of in nood nodig hebt dichtbij, en wat na elkaar komt onder een andere vinger
export function bestKeys(bars, keys, wasd = true) {
  const list = bars.filter(Boolean), { n, pair } = pressesOf(list), safe = Math.max(0, ...list.map((b) => b.safe.length)), w = { ...n };
  for (const r of Object.keys(w)) w[r] = Math.max(0.6, w[r]);
  for (let i = 0; i < safe; i++) w[`g${i + 1}`] = [1.6, 1.1][i] ?? 0.55 - i * 0.03; // eten en Freedom: komt zelden voor, maar dan moet het meteen raak zijn
  const roles = Object.keys(w).sort((a, b) => w[b] - w[a] || ROLES.indexOf(a) - ROLES.indexOf(b)), pool = Object.keys(REACH[wasd ? 'wasd' : 'free']).sort((a, b) => reachOf(a, wasd) - reachOf(b, wasd));
  const cost = (k) => roles.reduce((a, r) => a + w[r] * reachOf(k[r], wasd), 0) + Object.entries(pair).reduce((a, [id, v]) => { const [p, q] = id.split('+'); return a + (FINGER[k[p]] != null && FINGER[k[p]] === FINGER[k[q]] ? v * 0.6 : 0); }, 0);
  let best = Object.fromEntries(roles.map((r, i) => [r, pool[i]])), low = cost(best);
  for (let again = true; again;) {
    again = false;
    for (const r of roles) for (const c of pool) {
      if (best[r] === c) continue;
      const other = roles.find((x) => best[x] === c), k = { ...best, [r]: c, ...(other ? { [other]: best[r] } : {}) }, v = cost(k);
      if (v < low - 1e-9) { best = k; low = v; again = true; }
    }
  }
  const now = cleanKeys(keys, wasd), used = new Set(Object.values(best));
  // Wat je bij deze style niet gebruikt blijft liggen, als die toets nog vrij is
  const all = cleanKeys({ ...Object.fromEntries(ROLES.filter((r) => !best[r] && !used.has(now[r])).map((r) => [r, now[r]])), ...best }, wasd);
  const far = roles.filter((r) => now[r] !== best[r] && reachOf(now[r], wasd) - reachOf(best[r], wasd) > 0.2);
  return { keys: all, roles, far, per: n, good: cost(now) <= low * 1.04 };
}

// ---------- beeld ----------
export const iconFile = (n) => `${n.replace(/:/g, '-')}${ABILITIES[n]?.inc ? ' icon' : ''}.png`;
export const clipSlug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const CLIPS = Object.fromEntries([...new Set([...Object.values(KEYS).flatMap((k) => Object.values(k).flat()).filter((n) => n !== SPEC), ...Object.values(SPECIALS).flat().map((x) => x.n)])].map((n) => [clipSlug(n), n]));
const eq = (n) => `${n} equipped (male).png`, W = (l) => (l.map(([t, n]) => [t, eq(n)]));
export const LOOK = {
  Necromancy: { boss: 'hermod', figs: W([[1, 'Deathwarden robe armour (tier 20)'], [50, 'Deathwarden robe armour (tier 50)'], [70, 'Deathwarden robe armour (tier 70)'], [80, 'Deathwarden robe armour (tier 80)'], [90, 'Deathwarden robe armour (tier 90)']]) },
  Melee: { boss: 'graardor', figs: W([[1, 'Bronze armour (heavy)'], [20, 'Steel armour (heavy)'], [30, 'Mithril armour (heavy)'], [50, 'Rune armour (heavy)'], [60, 'Dragon armour (heavy)'], [70, 'Bandos armour'], [80, 'Torva armour'], [90, 'Masterwork armour']]) },
  Ranged: { boss: 'kree', figs: W([[1, 'Soft leather armour (gloves)'], [20, 'Studded leather armour'], [40, 'Green dragonhide armour'], [60, 'Black dragonhide armour'], [70, 'Armadyl armour'], [80, 'Pernix armour'], [90, 'Elite sirenic armour']]) },
  Magic: { boss: 'kril', figs: W([[1, 'Wizard robe armour (blue)'], [50, 'Mystic robe armour'], [60, 'Infinity robe armour'], [70, 'Subjugation robe armour'], [80, 'Virtus armour'], [90, 'Elite tectonic robe armour']]) },
};
export const figureOf = (style, level) => LOOK[style].figs.filter(([l]) => l <= Math.max(1, level)).at(-1)[1];
