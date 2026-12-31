// RS3: hoe je bij een boss komt als een lodestone en een looprichting niet genoeg zijn. Gecontroleerd op de RuneScape Wiki, december 2026.
//   pin: plek op de kaart (de ingang) als dat een andere is dan `loc`; from: vast beginpunt, dan rekent tick. geen teleport uit
//   steps: wat je na het beginpunt doet; fast: snellere manieren [naam, wat je ervoor nodig hebt of waar je uitkomt]; info: goed om te weten
const UM = { name: 'City of Um lodestone', x: 1083, y: 1768 }, KHAREN = { x: 1080, y: 1810, plane: 0, mapId: 742, label: 'Kharen' };
const UM_FIRST = ['Draynor lodestone', 'Nog geen City of Um lodestone? Neem de Underworld portal, net ten noorden van de Draynor lodestone'];
const citadel = { pin: KHAREN, from: UM, steps: ['Loop naar het noorden, naar Kharen op de docks', "Kies Travel: haar gondola brengt je naar Rasial's Citadel"], fast: [UM_FIRST] };
const sanctum = (top) => ({ from: UM, steps: ['Loop naar de docks in het noorden van de stad', 'Neem de gondola net ten noorden van Kharen', ...(top || [])], fast: [UM_FIRST] });
const VOLCANO = { x: 2845, y: 3172, plane: 0, mapId: -1, label: 'Ingang van TzHaar City' };
const tzhaar = (inside, fairy, ring, info) => ({
  pin: VOLCANO, inside: 1, info,
  steps: ['Klim de Karamja Volcano op en ga de grote ingang in, midden in het lavameer', ...inside],
  fast: [['Fairy ring BLP', fairy], ['TokKul-Zo', ring]],
});
const gwd = (camp) => ({
  from: { name: 'Burthorpe lodestone', x: 2898, y: 3544 },
  steps: ['Doe climbing boots aan en volg het pad langs Death Plateau naar het noorden (41 Agility)', 'Til de boulder op (60 Strength) of kruip erlangs (60 Agility) en ga het gat in bij de ridder', camp],
  fast: [['God Wars Dungeon Teleport', '61 Magic en The Mighty Fall'], ['Trollheim Teleport', "61 Magic en Eadgar's Ruse"]],
  info: 'Je kunt er pas komen als je Dad hebt verslagen in Troll Stronghold.',
});
const egwd = (front) => ({
  steps: ['Ga door de ancient door, net ten noorden van de Archaeology Guild', front],
  fast: [['Archaeology journal', 'je komt uit bij de Archaeology Guild, vlak onder de deur'], ['Gnome glider', 'kies Lemanto Andra, na The Grand Tree']],
});
const heart = (side) => ({ steps: [side], fast: [['The Heart teleport', 'een tablet, na Tales of the God Wars'], ['Fairy ring DLQ', 'loop daarna naar het zuiden en een stukje naar het westen']] });
const BRYLL = 'Praat net ten zuiden van de lodestone met Bryll Thoksdottir: zij vaart je naar de kust bij Daemonheim', TAVERLEY = { name: 'Taverley lodestone', x: 2877, y: 3442 };
const ELITE = 'Dit is een elite dungeon met drie bosses achter elkaar.';
const KINSHIP = ['Ring of kinship', 'je komt uit in Daemonheim, ren daarna naar het oosten'];
const aminishi = { from: { name: 'Port Sarim lodestone', x: 3010, y: 3215 }, steps: ['Praat in Port Sarim met Quartermaster Gully en vaar naar Aminishi', 'Loop naar het noorden, naar de poort van de Temple of Aminishi'], fast: [['Arc journal', 'je komt meteen uit op Aminishi']], info: ELITE };
const dragonkin = { from: TAVERLEY, steps: [BRYLL, 'Open daar de treasure chest en kies Dragonkin Laboratory (na Impressing the Locals)'], fast: [['Dragonkin Laboratory teleport', 'te koop in de Daemonheim rewards shop'], KINSHIP], info: ELITE };
const reef = { from: TAVERLEY, steps: [BRYLL, 'Neem daar het Fremennik ship naar de Shadow Reef'], fast: [['Shadow Reef teleport', 'te koop in de Daemonheim rewards shop'], KINSHIP], info: ELITE };
const kings = {
  from: { name: 'Fremennik Province lodestone', x: 2711, y: 3677 },
  steps: ['Praat op de westelijkste pier van Rellekka met Jarvald en vaar naar Waterbirth Island', 'Ren tegen de klok in langs de kust naar de ingang van de dungeon', 'Sla de drie door-supports kapot en ga via de ladders helemaal naar beneden'],
  fast: [['Dagannoth Kings teleport', 'je komt uit in de grot vlak bij de arena']],
};
const matriarch = { from: { name: 'Anachronia lodestone', x: 3894, y: 4258 }, steps: ['Loop naar de Spirit Grove, meteen ten oosten van het base camp', 'Gebruik de teleportation device en ren helemaal naar het oosten, tot de deur'] };
const mazcab = { steps: ['Open het Grouping System en kies Liberation of Mazcab: zo reist je hele team erheen'], info: 'Dit is een raid, dus je hebt een team nodig.' };

export const BOSS_ROUTES = {
  jad: tzhaar(['Loop in de stad naar het noorden en sla vlak voor de kleine obelisk linksaf, naar het westen', 'Bij de bank zit de ingang van de Fight Cave'],
    'je staat meteen in TzHaar City, vlak bij de Fight Cave', 'een ring die je naar de Fight Cave teleporteert',
    'Je vecht eerst 62 waves, Jad is wave 63. Uitloggen tussen twee waves bewaart je voortgang. Doodgaan is veilig en een familiar mag niet mee.'),
  haraken: tzhaar(['Ren door de stad naar het oosten, naar de Fight Kiln'], 'ren daarna door de stad naar het oosten', 'een ring die je naar de Fight Kiln teleporteert',
    'Je vecht eerst 36 waves, Har-Aken is wave 37. De eerste keer lever je een fire cape in.'),
  hermod: citadel, rasial: citadel,
  vermyx: sanctum(), kezalam: sanctum(), nakatra: sanctum(), gate: { pin: { x: 1083, y: 1820, plane: 0, mapId: 742, label: 'Gondola' }, ...sanctum(['The Gate of Elidinis staat boven op de Sanctum of Rebirth']) },
  graardor: gwd("Ga naar Bandos's Stronghold in het noordwesten (70 Strength)"), zilyana: gwd("Ga naar Saradomin's Encampment in het zuidoosten (70 Agility)"),
  kree: gwd("Ga naar Armadyl's Eyrie in het zuidwesten (70 Ranged)"), kril: gwd("Ga naar Zamorak's Fortress in het noorden (70 Constitution)"),
  nex: gwd('Nex zit in de Ancient Prison, achter in de dungeon'), aod: gwd('Ga in de lobby bij Nex door de hidden door in de zuidmuur'),
  glacor: egwd('Loop in Senntisten naar de Glacor Front'), kerapac: egwd('Loop in Senntisten naar de Nodon Front'), croesus: egwd('Loop in Senntisten naar de Croesus Front'), zuk: egwd('Loop in Senntisten naar de TzekHaar Front'),
  zamorak: { ...egwd('Ga ten oosten van de pulley de Zamorakian Undercity in'), pin: { x: 3332, y: 3452, plane: 0, mapId: -1, label: 'Ancient door' } },
  helwyr: heart("Ga naar Seren's kamp, daar zit Helwyr"), vindicta: heart("Ga naar Zaros' kamp, daar zit Vindicta"), gregorovic: heart("Ga naar Sliske's kamp, daar zit Gregorovic"),
  furies: heart("Ga naar Zamorak's kamp, daar zitten de Twin Furies"), telos: heart('Telos zit in het midden'),
  guardian: aminishi, masuta: aminishi, seiryu: aminishi, astellarn: dragonkin, verak: dragonkin, bsd: dragonkin, crassian: reef, taraket: reef, ambassador: reef,
  rex: kings, prime: kings, supreme: kings, rexm: matriarch, osseous: matriarch,
  kk: { steps: ['Ga de hive in en volg de tunnel naar de ladder van de Kalphite King'], fast: [["Leela's favour", "na Pharaoh's Folly: neem Merchant District en ga door de poort naar het noorden"]] },
  legio: { steps: ['Ga de dungeon in (81 Slayer)', 'Open een van de zes labs met de juiste Ascension Keystone (88 Slayer)'], fast: [['Fairy ring AKS', 'loop daarna naar het zuidwesten']], info: 'Keystones krijg je van alle monsters in de dungeon.' },
  magister: { steps: ['Ga door de poort naar Sophanem (na Contact!) en neem de dungeon ten zuiden van de temple of Icthlarin', 'Ga naar de First Gate. Je hebt een key to the Crossing en 95 Slayer nodig'], fast: [['Sophanem Slayer Dungeon teleport', 'een tablet die je bij de ingang zet']] },
  vorago: { steps: ['Ga de cave in en spring over de drie rotsen'] },
  raksha: { from: { name: 'Anachronia lodestone', x: 3894, y: 4258 }, steps: ['Loop naar de ruïnes van Orthen, bij de Xolo City teleport', 'Ga daar de Orthen Oubliette in, naar de security gate'] },
  qbd: { steps: ['Ga in de Grotworm Lair helemaal naar de onderste verdieping (60 Summoning)'] },
  solak: { from: false, steps: ['Maak in het Grouping System een groep voor Solak. Alleen mag ook: je teleporteert er zo heen', 'Praat met Merethiel in het midden van de Lost Grove'], fast: [['Fairy ring BKP', 'loop naar het westen, naar de standstone ten zuiden van Poison Waste'], ['Fairy ring BJS', 'als je die ring in de Lost Grove hebt gerepareerd']] },
  durzag: mazcab, yaka: mazcab,
  ghrazi: { from: { name: 'Wendlewick lodestone', x: 4164, y: 3311 }, steps: ['Neem de canoe naar Linbog Village (toets 6)', 'Loop naar het noorden, naar de Crimson Gate in Shuruk-Ba'], fast: [['Fairy ring DIQ', 'als je die ring hebt gerepareerd'], ['Bogolin telepearl', 'je komt uit in Linbog Village']] },
};
// Bosses waar je in War's Retreat een portal op kunt afstemmen; dat kan zodra je hem één keer hebt verslagen
const NO_PORTAL = new Set(['mimic', 'chaos', 'rots', 'aod']);
export const hasPortal = (key) => !NO_PORTAL.has(key);

// Alles voor "Zo kom je er" bij elkaar. done: al eens verslagen, dan staat de portal vooraan
export function bossRoute(b, done = false) {
  const r = (!b.o && BOSS_ROUTES[b.key]) || {}, portal = !b.o && hasPortal(b.key) ? [["War's Retreat", done ? 'stem een boss portal af op deze boss' : 'stem na je eerste kill een boss portal af op deze boss']] : [];
  return { pin: r.pin || b.loc || null, inside: r.inside && b.loc ? b.loc : null, from: r.from ?? null, steps: r.steps || (b.way ? [b.way] : []), fast: done ? [...portal, ...(r.fast || [])] : [...(r.fast || []), ...portal], info: r.info || '' };
}
