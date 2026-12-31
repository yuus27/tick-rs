// Beeld bij een trainingsmethode (RS3): [figuur, foto van de plek, pagina voor de kaart]. Namen van de wiki, nagekeken op 24 dec 2026.
// Staat een methode er niet bij, dan blijft de vaste plek van de skill staan.
const F = 'Fort Forinthry', D = 'Daemonheim', H = 'Havenhythe';
export const METHOD_ART = {
  rockcrabs: ['Rock Crab.png', null, 'Rock crab'], abyss: [null, 'The Abyss.png', 'Abyss'], abyss_r: [null, 'The Abyss.png', 'Abyss'], abyss_m: [null, 'The Abyss.png', 'Abyss'], abyss_rc: [null, 'The Abyss.png', 'Abyss'],
  mhek: ['Flesh-hatcher Mhekarnahz.png'], mhek_r: ['Flesh-hatcher Mhekarnahz.png'], mhek_m: ['Flesh-hatcher Mhekarnahz.png'], bogolins: ['Sanguine bogolin (level 81).png', 'Globin Village.png', 'Fenmoor'], ghouls: ['Ravenous ghoul.png', null, 'Ravenous ghoul'],
  sophanem: [null, 'Sophanem Slayer Dungeon.png', 'Sophanem Slayer Dungeon'], ivar: ['Ivar, King of Bones.png', 'Hollow Hill.png', 'Hollow Hill'], ivar_p: ['Ivar, King of Bones.png', 'Hollow Hill.png', 'Hollow Hill'], vyres_r: ['Vyrelord.png', 'Darkmeyer NXT.png', 'Darkmeyer'], sunspear: ['Sunspear detail.png', 'Darkmeyer NXT.png', 'Darkmeyer'], vyres_fm: ['Sunspear detail.png', 'Darkmeyer NXT.png', 'Darkmeyer'], vyrecons: ['Vyrelord.png', 'Darkmeyer NXT.png', 'Darkmeyer'],
  chapel: [null, 'Fort Forinthry.png', F], gilded: ['Gilded altar (scenery).png'], powder: ['Powder of burials detail.png'], bloodveld_m: ['Bloodveld.png', null, 'Slayer Tower'], undead: ['Bloodveld.png', null, 'Slayer Tower'], bound: ['Bound skeleton.png', null, 'Bound skeleton'], quest_n: [null, 'Necromancy!.png'], rituals_low: [null, 'City of Um.png', 'City of Um'], rituals_high: [null, 'City of Um.png', 'City of Um'],
  low_c: ['Shrimps detail.png'], sweetcorn: ['Sweetcorn detail.png'], desertsole: ['Desert sole detail.png'], ghostly: ['Ghostly sole detail.png', 'City of Um.png', 'City of Um'], sole: ['Ghostly sole detail.png', 'City of Um.png', 'City of Um'], fish80: ['Rocktail detail.png'], sailfish: ['Sailfish detail.png'],
  teak: ['Teak tree.png'], acadia: ['Acadia tree (1).png', 'Menaphos.png'], crystal: ['Acadia tree (1).png', 'Menaphos.png'], roots: ['Petrified roots detail.png', 'Fenmoor.png', 'Fenmoor'], bark: ['Petrified bark detail.png', 'Fenmoor.png', 'Fenmoor'], pwood: ['Petrified wood.png', 'Fenmoor.png', 'Fenmoor'], ivy: ['Choking ivy.png', null, 'Choking ivy'], ivy_afk: ['Choking ivy.png', null, 'Choking ivy'], eternal: ['Eternal magic tree.png', null, 'Eternal magic tree'],
  totems: [null, 'Fenmoor.png', 'Fenmoor'], iaia: [null, 'Dream of Iaia.png', 'Dream of Iaia'], eternal_f: ['Eternal magic shortbow detail.png'], broad: ['Broad arrow 5 detail.png'], ascension: ['Ascension bolts 4 detail.png'],
  cray: ['Crayfish detail.png', 'Lumbridge.png', 'Lumbridge'], fly: [null, 'Barbarian Village.png', 'Barbarian Village'], croesus: [null, 'Croesus Front.png', 'Croesus Front'], wobbe: ['Raw wobbegong detail.png', 'Uncharted Isles.png'], fishfarm: [null, 'Wendlewick.png', 'Wendlewick'],
  curly: ['Curly root detail.png', 'Jadinko Lair.png', 'Jadinko Lair'], shards: ['Sharp shell shard 5 detail.png'], quests_c: ['Leather chaps detail.png'], exalted_c: [null, 'Exalted Quarry.png', 'Exalted Quarry'], urns: ['Decorated cooking urn (no rune) detail.png', 'Crafting Guild exterior.png', 'Crafting Guild'], adorn: ["Tailor's display.png"], gate: ['The Gate of Elidinis (idle).png', 'Menaphos.png'],
  ks: [null, "The Knight's Sword.png"], burial: [null, "Artisans' Workshop.png", "Artisans' Workshop"], corr_s: [null, 'Prifddinas.png', 'Prifddinas'], platex: ['Anvil.png'],
  core1: ['Coal detail.png', 'Lumbridge.png'], core2: ['Luminite detail.png', 'Rimmington view.png'], core3: ['Drakolith detail.png', 'Mining Guild.png', 'Mining Guild'], exalted: [null, 'Exalted Quarry.png', 'Exalted Quarry'], banite: ['Banite ore detail.png', "Pirates' Hideout.png", "Pirates' Hideout"], corrupted: ['Corrupted ore detail.png', 'Prifddinas.png', 'Prifddinas'], animica: ['Dark animica detail.png', 'Anachronia.png'], crablets: ['Alaea crablet.png', 'Uncharted Isles.png'], primal: [null, 'Daemonheim entrance.png', D],
  quests_h: [null, 'Jungle Potion.png'], cheap_h: ['Energy potion (1) detail.png'], prayer_h: ['Prayer potion (1) detail.png'], restore: ['Super restore (1) detail.png'], brews: ['Saradomin brew (1) detail.png'], extreme: ['Overload (1) detail.png'],
  gnome: [null, 'Gnome Stronghold agility course.png', 'Gnome Stronghold Agility Course'], skull: [null, 'Werewolf Skullball.png', 'Werewolf Skullball'], barb: [null, 'Barbarian Outpost.png', 'Barbarian Outpost'], wildy: [null, 'Wilderness.png', 'Wilderness Agility Course'], hefin: [null, 'Prifddinas.png', 'Prifddinas'], moths_a: [null, 'Havenhythe.png', H], anach: [null, 'Anachronia.png', 'Anachronia'], throne: [null, 'The Empty Throne Room.png', 'The Empty Throne Room'], colossi_a: [null, 'Havenhythe.png', H], colossi: [null, 'Havenhythe.png', H], oasis: [null, "Het's Oasis.png", "Het's Oasis"], oasis_f: [null, "Het's Oasis.png", "Het's Oasis"],
  knights: [null, 'East Ardougne.png', 'East Ardougne'], hidden: [null, "Rogues' Castle.png", "Rogues' Castle"], vault: [null, 'Vault of Hereditas.png', 'Vault of Hereditas'], arsenal: [null, 'Asuran Arsenal.png', 'Asuran Arsenal'], bandits: [null, 'Kharidian Desert.png', 'Bandit Camp (Kharidian Desert)'],
  quiz: [null, 'Varrock Museum.png', 'Varrock Museum'], jacq: ['Jacquelyn.png', 'Lumbridge.png', 'Jacquelyn'], vannaka: ['Vannaka.png', null, 'Vannaka'], chaeldar: ['Chaeldar.png', 'Updated zanaris aa.png', 'Chaeldar'], duradel: ['Duradel.png', 'Shilo Village.png', 'Duradel'], kuradal: ['Laniakea.png', 'Anachronia.png', 'Laniakea'],
  manure: [null, 'Manor Farm.png', 'Manor Farm'], treeruns: [null, 'Manor Farm.png', 'Manor Farm'], seedicide: ['Seedicide detail.png'], forage1: ['Rumberry bush.png', 'Tuai Leit.png', 'Tuai Leit'], newtrees: ['Carambola detail.png'],
  necrotic: [null, 'City of Um.png', 'City of Um'], runespan: [null, 'Runespan lower level.png', "Wizards' Tower"], soul: [null, 'Soul Altar inside.png', 'Soul altar'], attuner: ['Runic attuner detail.png'], exalted_rc: ['Exalted essence detail.png'],
  bgh: [null, 'Anachronia.png', 'Anachronia'], hbgh: [null, 'Havenhythe.png', H], birdhouse: [null, 'Havenhythe.png', H], moths: ['Charming moth.png'],
  nf: [null, 'New Foundations.png', F], fort_lo: [null, 'Fort Forinthry.png', F], fort_mid: [null, 'Fort Forinthry.png', F], fort_hi: [null, 'Fort Forinthry.png', F], fort: [null, 'Fort Forinthry.png', F], oak: ['Oak larder (scenery).png'], mahog: ['Mahogany long table (scenery).png'], eternal_c: ['Eternal long table (scenery).png'],
  ww: [null, 'Wolf Whistle.png', 'Taverley'], gold1: ['Dreadfowl.png'], green1: ['Beaver.png'], terror: ['Spirit terrorbird.png'], toad: ['Barker toad.png'], geyser: ['Geyser titan.png'],
  floors: [null, 'Daemonheim entrance.png', D], elite: [null, 'Daemonheim entrance.png', D], digsite: [null, 'Daemonheim Dig Site.png', 'Daemonheim Dig Site'], dgdiv: [null, 'Daemonheim entrance.png', D], wisps: ['Pale wisp.png'], senn: [null, 'The Empty Throne Room.png', 'The Empty Throne Room'], hom: [null, 'Hall of Memories.png', 'Hall of Memories'], hom_afk: [null, 'Hall of Memories.png', 'Hall of Memories'], incand: ['Incandescent wisp.png', null, 'Incandescent wisp'],
  tut_i: [null, 'Invention Guild entrance.png', 'Invention Guild'], tut: [null, 'Kharid-et.png', 'Kharid-et Dig Site'], early: [null, 'Infernal Source.png', 'Infernal Source Dig Site'], late: [null, 'Kharid-et.png', 'Kharid-et Dig Site'], moonrise1: [null, 'Moonrise Temple.png', 'Moonrise Temple'], warforge: [null, 'Warforge crucible area.png', 'Warforge Dig Site'],
};
// Een paar namen komen bij meer skills voor
const OWN = { 'Thieving:bandits': ['Menaphite marketeer.png'], 'Construction:teak': [] };
export function methodArt(skill, m) {
  if (m?.art) return { fig: m.art[0] || null, bg: m.art[1] || null, page: m.art[2] || null }; // OSRS: staat bij de methode zelf
  const [fig, bg, page] = OWN[`${skill}:${m?.id}`] || METHOD_ART[m?.id] || [];
  return { fig: fig || null, bg: bg || null, page: page || null };
}

// De weg naar boven: de beste methode per stuk van level 1 tot de max, zonder overlap
export function skillPath(methods, level, cap, iron = false) {
  const best = methods.filter((m) => m.kind === 'best' && (!iron || m.iron !== false)).sort((a, b) => a.from - b.from || a.to - b.to), out = [];
  let at = 1;
  for (let i = 0; i < best.length && at < cap; i++) {
    const m = best[i], nx = best.slice(i + 1).find((x) => x.from > m.from), to = Math.min(cap, nx ? nx.from : m.to);
    if (to <= at) continue;
    out.push({ m, from: Math.max(at, m.from), to, now: false }); at = to;
  }
  const cur = out.filter((s) => level >= s.from && level < s.to)[0] || (level >= cap ? out[out.length - 1] : null);
  if (cur) cur.now = true;
  return out;
}
