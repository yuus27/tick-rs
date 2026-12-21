// De boss-ladder voor RS3. Volgorde is een inschatting van makkelijk naar zwaar; level, life points en eisen komen van de
// RuneScape Wiki (gecontroleerd in december 2026). Geen eis gevonden = geen `req`: dat betekent niet dat een boss makkelijk is.
//   page: pagina met de droptabel, grp: welke versies tellen mee ('' = voor elke versie), ev: false = opbrengst hangt af van
//   enrage of mechanics en is dus niet eerlijk uit te rekenen, imm: stijlen waar hij immuun voor is, only: enige stijl die werkt
const NORMAL = ['', 'Normal', 'Normal mode', 'Normal mode,Hard mode'];
const boss = (key, n, lv, lp, x = {}) => ({ key, n, page: n, img: `${n}.png`, lv, lp, grp: NORMAL, ...x });
export const RS3_BOSSES = [
  boss('mole', 'Giant mole', 230, 78000),
  boss('kbd', 'King Black Dragon', 276, 45000, { grp: ['', 'Members'] }),
  boss('kq', 'Kalphite Queen', 333, 40000),
  boss('rex', 'Dagannoth Rex', 303, 35000, { imm: ['Melee', 'Ranged', 'Necromancy'] }),
  boss('prime', 'Dagannoth Prime', 303, 35000, { imm: ['Melee', 'Magic', 'Necromancy'] }),
  boss('supreme', 'Dagannoth Supreme', 303, 35000, { imm: ['Magic', 'Ranged', 'Necromancy'] }),
  boss('hermod', 'Hermod, the Spirit of War', 732, 200000, { s: 'Hermod', quests: ['The Spirit of War'], only: 'Necromancy' }),
  boss('graardor', 'General Graardor', 624, 40000, { req: { Strength: 70 }, kc: 40 }),
  boss('zilyana', 'Commander Zilyana', 596, 60000, { req: { Agility: 70 }, kc: 40, noBoost: 1 }),
  boss('kree', "Kree'arra", 580, 75000, { req: { Ranged: 70 }, kc: 40 }),
  boss('kril', "K'ril Tsutsaroth", 650, 55000, { req: { Constitution: 70 }, kc: 40 }),
  boss('qbd', 'Queen Black Dragon', 900, 100000, { req: { Summoning: 60 }, solo: 1 }),
  boss('corp', 'Corporeal Beast', 785, 100000, { quests: ["Summer's End"] }),
  boss('osseous', 'Osseous', 888, 350000, { req: { Necromancy: 70, Archaeology: 30 }, quests: ['Osseous Rex'] }),
  boss('helwyr', 'Helwyr', 1000, 200000, { req: { Magic: 80 } }),
  boss('vindicta', 'Vindicta & Gorvek', 1000, 200000, { s: 'Vindicta', img: 'Vindicta.png', req: { Attack: 80 } }),
  boss('gregorovic', 'Gregorovic', 1000, 200000, { req: { Prayer: 80 } }),
  boss('furies', 'The Twin Furies', null, null, { s: 'Twin Furies', img: 'Nymora, the Vengeful.png', req: { Ranged: 80 } }),
  boss('magister', 'The Magister', 899, 200000, { req: { Slayer: 95 }, need: 'Een key to the Crossing per poging' }),
  boss('kk', 'Kalphite King', 2500, 260000, { img: 'Kalphite King (Melee).png' }),
  boss('nex', 'Nex', 1001, 200000),
  boss('araxxor', 'Araxxor', 2500, 100000, { page: 'Araxxi', ev: false }),
  boss('glacor', 'Arch-Glacor', 7000, 65000, { ev: false }),
  boss('kerapac', 'Kerapac, the bound', 3000, 200000, { s: 'Kerapac' }),
  boss('raksha', 'Raksha, the Shadow Colossus', 6000, 800000, { s: 'Raksha', need: 'Toegang tot Anachronia en een korte quest' }),
  boss('telos', 'Telos, the Warden', 2000, 400000, { s: 'Telos', req: { Attack: 80, Prayer: 80, Magic: 80, Ranged: 80 }, need: 'Een ancient sigil om de eerste keer binnen te komen', ev: false }),
  boss('vorago', 'Vorago', 10000, 250000),
  boss('rasial', 'Rasial, the First Necromancer', 8462, 800000, { s: 'Rasial', req: { Necromancy: 95, Archaeology: 86, Dungeoneering: 77, Magic: 66, Prayer: 40 }, quests: ['Alpha vs Omega'], only: 'Necromancy', solo: 1 }),
  boss('solak', 'Solak, Guardian of the Grove', 7000, 2000000, { s: 'Solak' }),
  boss('zamorak', 'Zamorak, Lord of Chaos', 14000, 300000, { s: 'Zamorak', need: 'De achievement Conqueror of Chaos', ev: false }),
  boss('zuk', 'TzKal-Zuk', 14000, 600000, { need: 'Eerst 17 waves in de Fight Cauldron', ev: false }),
];
