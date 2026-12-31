// Mining en Woodcutting per 10 levels: welke rots of boom, waar, en wat je meeneemt. Cijfers uit de trainingsgidsen van de
// wiki (nagekeken op 25 dec 2026). De andere skills gebruiken hun methodes uit data/training zoals ze zijn.
const S = (from, title, xph, extra = {}) => ({ from, title, xph: [xph], ...extra });
const MINE = 'Zie je een rots oplichten? Klik die aan. Verder hoef je bijna niets te doen.';
export const STAGES = {
  Mining: {
    core1: [S(1, 'Copper en tin', 5025, { calm: 4050, where: 'Burthorpe of Lumbridge', how: 'Beide mijnen liggen vlak bij een lodestone.', fig: 'Copper rock.png', page: 'Copper rock' }), S(10, 'Iron', 13845, { calm: 10530, where: 'Varrock south-west mine', how: 'Teleporteer naar Varrock en loop naar het zuidwesten.', fig: 'Iron rock.png', page: 'Iron rock' }), S(20, 'Coal', 26447, { calm: 20115, where: 'Barbarian Village', how: 'Teleporteer naar Edgeville en loop naar het zuiden.', fig: 'Coal rock.png', page: 'Coal rock' })],
    core2: [S(30, 'Mithril', 38022, { calm: 30645, where: 'Varrock south-east mine', how: 'Teleporteer naar Varrock en loop naar het zuidoosten.', fig: 'Mithril rock.png', page: 'Mithril rock' }), S(40, 'Adamantite', 49077, { calm: 39555, where: 'Rimmington', how: 'De mijn ligt ten noordoosten van Rimmington.', fig: 'Adamantite rock.png', bg: 'Rimmington mine.png', page: 'Adamantite rock' }), S(50, 'Runite', 64077, { calm: 48735, where: 'de Fight Arena', how: 'Teleporteer naar Yanille en ren naar het noordoosten. De bank van Yanille is het dichtst bij.', fig: 'Runite rock.png', bg: 'Fight Arena south-east mine.png', page: 'Runite rock' })],
    core3: [S(60, 'Orichalcite', 74202, { calm: 59805, where: 'de Mining Guild', how: 'Teleporteer naar Falador. De ladders omlaag staan in het zuidoosten van de stad.', fig: 'Orichalcite rock.png', bg: 'Mining Guild.png', page: 'Orichalcite rock' }), S(70, 'Necrite', 95317, { calm: 72495, where: 'de mijn bij Uzer', how: 'In de woestijn, ten noordwesten van Uzer. Neem iets mee tegen de hitte.', fig: 'Necrite rock.png', bg: 'Uzer mine.png', page: 'Necrite rock' })],
  },
  Woodcutting: {
    low: [S(1, 'Gewone bomen', 11000, { where: 'de Grand Exchange', how: 'Ten zuidwesten van de Grand Exchange staan er genoeg.', page: 'Tree' }), S(10, 'Oak trees', 14000, { where: 'Draynor Village', how: 'Ze staan ten oosten van de bank.', fig: 'Oak tree.png', page: 'Oak' }), S(20, 'Willow trees', 19000, { where: 'Draynor Village', how: 'Aan het water, vlak onder de bank.', fig: 'Willow tree.png', page: 'Willow' })],
    teak: [S(30, 'Teak trees', 34000, { where: 'Musa Point', how: 'Op Karamja.', fig: 'Teak tree.png', page: 'Teak' }), S(40, 'Maple trees', 40000, { where: "Seers' Village", how: "Teleporteer naar Seers' Village. De bomen staan vlak bij de bank.", fig: 'Maple.png', bg: "Seers' Village.png", page: 'Maple' })],
  },
};
// Splitst de brede methodes op in stukken. De rest blijft gelijk.
export function fine(skill, methods) {
  const st = STAGES[skill];
  if (!st) return methods || [];
  return (methods || []).flatMap((m) => {
    const l = st[m.id];
    if (!l || m.art) return [m];
    return l.map((x, i) => ({ ...m, ...x, id: `${m.id}:${x.from}`, base: m.id, to: l[i + 1]?.from ?? m.to, tip: skill === 'Mining' ? MINE : null }));
  });
}

const TIERS = [[100, 'Primal'], [90, 'Elder rune'], [80, 'Bane'], [70, 'Necronium'], [60, 'Orikalkum'], [50, 'Rune'], [40, 'Adamant'], [30, 'Mithril'], [20, 'Steel'], [10, 'Iron'], [1, 'Bronze']];
const tier = (l) => TIERS.find(([n]) => l >= n) || TIERS.at(-1);
const WOODBOX = { 'Oak trees': 'Oak wood box', 'Willow trees': 'Willow wood box', 'Teak trees': 'Teak wood box', 'Maple trees': 'Maple wood box', 'Acadia trees': 'Acadia wood box', 'Eternal magic trees': 'Eternal magic wood box' };
// Wat je meeneemt: [naam van het item, waarom]. Alleen dingen die zeker kloppen; anders blijft de lijst leeg.
const BRING = {
  fly: [['Fly fishing rod', 'Hiermee vis je'], ['Feather', 'Eén per vis, neem er genoeg mee']],
  powder: [['Powder of burials', 'Elke 30 minuten eentje'], ['Dragon bones', 'Of een andere soort die je kunt betalen']],
  gilded: [['Infernal ashes', 'Of bones naar keuze'], ['Clean marrentill', 'Voor de twee burners naast de altar']],
  chapel: [['Infernal ashes', 'Of bones naar keuze']],
  sunspear: [['Sunspear', 'Zonder deze lukt het niet']], vyres_fm: [['Sunspear', 'Zonder deze lukt het niet']],
  tar_h: [['Swamp tar', '15 per keer'], ['Clean harralander', 'Eén per keer']],
  primal_h: [['Primal fruit pulp', 'Eén per keer'], ['Vial', 'Leeg, dus zonder water']],
  shards: [['Sharp shell shard', 'Om te verbranden']],
};
// OSRS: zelfde idee, met de spullen van Old School
const PICK = [[61, 'Dragon'], [41, 'Rune'], [31, 'Adamant'], [21, 'Mithril'], [11, 'Black'], [6, 'Steel'], [1, 'Iron']];
const BOX = [['Box trap', 'Neem er een paar extra mee']], KAR = [['Karambwan vessel', 'Hiermee vang je ze'], ['Raw karambwanji', 'Als aas']], HAMMER = [['Saw', 'Heb je altijd nodig'], ['Hammer', 'Heb je altijd nodig']], STAM = ['Stamina potion(4)', 'Dan kun je blijven rennen'];
const BRING_OSRS = {
  fly: [['Fly fishing rod', 'Hiermee vis je'], ['Feather', 'Eén per vis, neem er genoeg mee']], barb: [['Barbarian rod', 'Krijg je bij Otto'], ['Feather', 'Als aas']],
  winter: [['Tinderbox', 'Voor de brazier'], ['Hammer', 'Om de brazier te repareren'], ['Knife', 'Fletch de roots voor meer punten']], glass: [['Glassblowing pipe', 'Hiermee blaas je'], ['Molten glass', 'Eén per keer']],
  leather: [['Needle', 'Heb je altijd nodig'], ['Thread', 'Eén voor vijf stuks'], ['Leather', 'Eén per keer']], gems: [['Chisel', 'Heb je altijd nodig']], long: [['Knife', 'Heb je altijd nodig']], low: [['Knife', 'Heb je altijd nodig']],
  arte: [['Lockpick', 'Eén per huis'], STAM], gold: [['Goldsmith gauntlets', 'Zonder deze is het half zo snel'], ['Ice gloves', 'Dan pak je de bars meteen'], STAM], lava: [['Binding necklace', 'Dan mislukt er niets'], STAM],
  start: HAMMER, larder: HAMMER, mahog: HAMMER, homes: HAMMER, doors: HAMMER, razor: [['Noose wand', 'Hiermee vang je ze'], ['Ring of pursuit', 'Laat de sporen zien'], STAM], chins: BOX, jerboa: BOX, karam: KAR,
};
function bringOsrs(skill, level, m) {
  const [need, name] = PICK.find(([n]) => (level || 1) >= n);
  if (skill === 'Mining' && m.id !== 'quests') return [[`${name} pickaxe`, `De beste vanaf ${need} Mining`]];
  if (skill === 'Woodcutting') return [[`${name} axe`, `De beste vanaf level ${need}`]];
  return skill === 'Cooking' ? [] : BRING_OSRS[m.id] || [];
}
export function bring(skill, level, m) {
  if (!m) return [];
  if (m.art) return bringOsrs(skill, level, m);
  const [need, name] = tier(level || 1);
  if (skill === 'Mining') return [[`${name} pickaxe`, `De beste vanaf ${need} Mining`], ...(m.gp?.type === 'profit' ? [[`${name} ore box`, 'Dan hoef je veel minder te banken']] : [])];
  if (skill === 'Woodcutting') return [[`${name} hatchet`, `De beste vanaf level ${need}`], ...(WOODBOX[m.title] ? [[WOODBOX[m.title], 'Bewaart je logs onderweg']] : [])];
  return BRING[m.base || m.id] || [];
}
