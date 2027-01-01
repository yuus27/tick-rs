// Testkit: vervangt global fetch door vaste testdata, zodat de server zonder internet getest kan worden.
// Gebruik: node --import ./tests/mock.mjs server/index.js   (zie tests/e2e.mjs en .github/workflows/check.yml)
const now = Math.floor(Date.now() / 1000);
const items = [
  { id: 4151, name: 'Abyssal whip', limit: 70, members: true, highalch: 72000, value: 120001, icon: 'Abyssal whip.png', examine: 'A weapon from the abyss.' },
  { id: 536, name: 'Dragon bones', limit: 7500, members: true, highalch: 0, value: 1, icon: 'Dragon bones.png', examine: 'These would feed a dogfish for months!' },
  { id: 561, name: 'Nature rune', limit: 18000, members: false, highalch: 108, value: 180, icon: 'Nature rune.png', examine: 'Used for alchemy spells.' },
  { id: 20997, name: 'Twisted bow', limit: 8, members: true, highalch: 720000, value: 1200000, icon: 'Twisted bow.png', examine: 'A mystical bow.' },
  { id: 2434, name: 'Prayer potion(4)', limit: 2000, members: true, highalch: 228, value: 380, icon: 'Prayer potion(4).png', examine: '4 doses.' },
  { id: 29492, name: 'Bond', limit: 150, members: false, highalch: 0, value: 15000000, icon: 'Bond.png', examine: 'Helps your friends.' },
];
const latest = { 29492: { high: 134000000, highTime: now - 50, low: 128700000, lowTime: now - 55 }, 4151: { high: 1352000, highTime: now - 60, low: 1310000, lowTime: now - 120 }, 536: { high: 2498, highTime: now - 30, low: 2410, lowTime: now - 40 }, 561: { high: 112, highTime: now - 10, low: 109, lowTime: now - 12 }, 20997: { high: 1418000000, highTime: now - 600, low: 1402000000, lowTime: now - 30000 }, 2434: { high: 10180, highTime: now - 50, low: 9880, lowTime: now - 70 } };
const hour = { 29492: { highPriceVolume: 80, lowPriceVolume: 87 }, 4151: { avgHighPrice: 1350000, highPriceVolume: 220, avgLowPrice: 1312000, lowPriceVolume: 200 }, 536: { highPriceVolume: 11000, lowPriceVolume: 10000 }, 561: { highPriceVolume: 90000, lowPriceVolume: 80000 }, 20997: { highPriceVolume: 3, lowPriceVolume: 2 }, 2434: { highPriceVolume: 3000, lowPriceVolume: 3400 } };
const ts = Array.from({ length: 120 }, (_, i) => ({ timestamp: now - (120 - i) * 3600, avgHighPrice: 1340000 + Math.round(Math.sin(i / 7) * 15000 + i * 80), avgLowPrice: 1300000 + Math.round(Math.sin(i / 7) * 14000 + i * 70), highPriceVolume: 20, lowPriceVolume: 18 }));

const questHtml = `<div class="mw-parser-output"><p><b>Recipe for Disaster/Freeing Sir Amik Varze</b> is a quest.</p>
<table class="questdetails plainlinks"><tbody>
<tr><th class="questdetails-header">Start point</th><td class="questdetails-info"><a href="/w/Lumbridge_Castle" title="Lumbridge Castle">Lumbridge Castle</a> dining room.</td></tr>
<tr><th class="questdetails-header">Official difficulty</th><td class="questdetails-info">Experienced</td></tr>
<tr><th class="questdetails-header">Description</th><td class="questdetails-info">Save Sir Amik Varze from the Culinaromancer's freeze.</td></tr>
<tr><th class="questdetails-header">Official length</th><td class="questdetails-info">Medium</td></tr>
<tr><th class="questdetails-header">Requirements</th><td class="questdetails-info"><ul>
<li><span class="scp" data-skill="Cooking" data-level="70"><a href="/w/Cooking" title="Cooking"><img alt="Cooking icon.png" src="/images/Cooking_icon.png" width="21" height="21"></a> 70</span> <a href="/w/Cooking" title="Cooking">Cooking</a></li>
<li><a href="/w/Mining" title="Mining"><img alt="Mining icon.png" src="/images/Mining_icon.png" width="21" height="21"></a> 50 <a href="/w/Mining" title="Mining">Mining</a> (boostable)</li>
<li>Completion of the following quests:<ul><li><a href="/w/Heroes%27_Quest" title="Heroes' Quest">Heroes' Quest</a></li><li><a href="/w/Legends%27_Quest" title="Legends' Quest">Legends' Quest</a></li></ul></li></ul></td></tr>
<tr><th class="questdetails-header">Items required</th><td class="questdetails-info"><a href="/w/Rune_axe" title="Rune axe">Rune axe</a><br><a href="/w/Raw_chicken" title="Raw chicken">Raw chicken</a></td></tr>
<tr><th class="questdetails-header">Recommended</th><td class="questdetails-info">Antifire potion</td></tr>
<tr><th class="questdetails-header">Enemies to defeat</th><td class="questdetails-info">Black dragon (level 227)</td></tr>
</tbody></table>
<h2><span class="mw-headline" id="Walkthrough">Walkthrough</span></h2><p>Talk to the <a href="/w/Lumbridge_Guide" title="Lumbridge Guide">Lumbridge Guide</a>. See <a href="#Rewards">rewards</a>.</p>
<table class="wikitable"><tr><th>Step</th><th>Action</th></tr><tr><td>1</td><td>Enter the dining room</td></tr></table>
<h2><span class="mw-headline" id="Rewards">Rewards</span></h2><p>4,000 Cooking experience.</p></div>`;

const guideHtml = `<div class="mw-parser-output"><p>This guide covers efficient <a href="/w/Mining" title="Mining">Mining</a> training.</p>
<h2 id="Levels_1–15">Levels 1–15: Copper and tin</h2><p>Mine copper and tin in Varrock.</p>
<h2 id="Levels_15–30">Levels 15–30: Iron</h2><p>Power-mine iron.</p>
<h2 id="Levels_30–72">Levels 30–72: Motherlode Mine</h2><p>AFK.</p>
<h2 id="Levels_72–99">Levels 72–99: Granite</h2><p>Fastest.</p></div>`;
const guideSections = [
  { toclevel: 1, line: 'Levels 1–15: Copper and tin', anchor: 'Levels_1–15', index: '1' },
  { toclevel: 1, line: 'Levels 15–30: Iron', anchor: 'Levels_15–30', index: '2' },
  { toclevel: 1, line: 'Levels 30–72: Motherlode Mine', anchor: 'Levels_30–72', index: '3' },
  { toclevel: 1, line: 'Levels 72–99: Granite', anchor: 'Levels_72–99', index: '4' },
];

const questListHtml = `<div class="mw-parser-output"><h2>Free-to-play quests</h2><table class="wikitable"><tr><th>#</th><th>Name</th><th>Difficulty</th><th>Length</th><th>QP</th><th>Series</th></tr>
<tr><td>1</td><td><a href="/w/Cook%27s_Assistant" title="Cook's Assistant">Cook's Assistant</a></td><td>Novice</td><td>Very Short</td><td>1</td><td></td></tr>
<tr><td>2</td><td><a href="/w/Dragon_Slayer_I" title="Dragon Slayer I">Dragon Slayer I</a></td><td>Experienced</td><td>Long</td><td>2</td><td>Dragonkin</td></tr></table>
<h2>Members' quests</h2><table class="wikitable"><tr><th>#</th><th>Name</th><th>Difficulty</th><th>Length</th><th>QP</th><th>Series</th></tr>
<tr><td>1</td><td><a href="/w/Heroes%27_Quest" title="Heroes' Quest">Heroes' Quest</a></td><td>Experienced</td><td>Long</td><td>1</td><td></td></tr>
<tr><td>2</td><td><a href="/w/Recipe_for_Disaster" title="Recipe for Disaster">Recipe for Disaster</a></td><td>Special</td><td>Very Long</td><td>10</td><td></td></tr>
<tr><td>3</td><td><a href="/w/Legends%27_Quest" title="Legends' Quest">Legends' Quest</a></td><td>Master</td><td>Very Long</td><td>4</td><td></td></tr></table></div>`;
const optimalHtml = `<div class="mw-parser-output"><ol><li><a href="/w/Cook%27s_Assistant" title="Cook's Assistant">Cook's Assistant</a></li><li><a href="/w/Recipe_for_Disaster/Another_Cook%27s_Quest" title="Recipe for Disaster/Another Cook's Quest">RFD: Another Cook's Quest</a></li><li><a href="/w/Dragon_Slayer_I" title="Dragon Slayer I">Dragon Slayer I</a></li><li><a href="/w/Heroes%27_Quest" title="Heroes' Quest">Heroes' Quest</a></li><li><a href="/w/Recipe_for_Disaster/Freeing_Sir_Amik_Varze" title="Recipe for Disaster/Freeing Sir Amik Varze">RFD: Sir Amik</a></li><li><a href="/w/Legends%27_Quest" title="Legends' Quest">Legends' Quest</a></li></ol></div>`;
const sc = (s, l) => `<span class="scp" data-skill="${s}" data-level="${l}"><a href="/w/${s}" title="${s}"><img alt="${s} icon.png" src="/images/${s}_icon.png"></a> ${l}</span>`;
const moneyHtml = `<div class="mw-parser-output"><h2>Hourly profit table</h2><table class="wikitable"><tr><th>Method</th><th>Hourly profit</th><th>Skills</th><th>Category</th><th>Intensity</th><th>Members</th></tr>
<tr><td><a href="/w/Money_making_guide/Killing_Vorkath" title="Money making guide/Killing Vorkath">Killing Vorkath</a></td><td>3,212,000</td><td>${sc('Ranged','90+')} , ${sc('Defence','85+')} , ${sc('Hitpoints','90+')} recommended; ${sc('Prayer','70+')} recommended</td><td>Combat/High</td><td>High</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Killing_brutal_black_dragons" title="Money making guide/Killing brutal black dragons">Killing brutal black dragons</a></td><td>1,350,000</td><td>${sc('Ranged','77+')} , ${sc('Defence','70+')} recommended</td><td>Combat/Mid</td><td>Moderate</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Killing_Barrows" title="Money making guide/Killing Barrows">Barrows</a></td><td>1,600,000</td><td>${sc('Magic','70')} ; ${sc('Prayer','43+')} , ${sc('Defence','70+')} recommended</td><td>Combat/Mid</td><td>Moderate</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Farming_herbs" title="Money making guide/Farming herbs">Herb runs (ranarr)</a></td><td>420,000</td><td>${sc('Farming','32')}</td><td>Recurring/Farming</td><td>Low</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Birdhouse_runs" title="Money making guide/Birdhouse runs">Birdhouse runs</a></td><td>260,000</td><td>${sc('Hunter','5')}</td><td>Recurring</td><td>Low</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Tanning_hides" title="Money making guide/Tanning hides">Tanning hides</a></td><td>310,000</td><td></td><td>Processing</td><td>Very low</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Killing_Zulrah" title="Money making guide/Killing Zulrah">Killing Zulrah</a></td><td>2,400,000</td><td>${sc('Ranged','85+')} , ${sc('Magic','85+')} recommended</td><td>Combat/High</td><td>High</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Making_cannonballs" title="Money making guide/Making cannonballs">Making cannonballs</a></td><td>160,500</td><td>${sc('Smithing','35')}</td><td>Processing</td><td>Low</td><td>✓</td></tr></table></div>`;
const questXpHtml = `<div class="mw-parser-output"><table class="wikitable"><tr><th>Quest</th><th>Reward</th></tr>
<tr><td><a href="/w/Doric%27s_Quest" title="Doric's Quest">Doric's Quest</a></td><td>1,300 Mining experience</td></tr>
<tr><td><a href="/w/Dwarf_Cannon" title="Dwarf Cannon">Dwarf Cannon</a></td><td>750 Crafting</td></tr>
<tr><td><a href="/w/The_Dig_Site" title="The Dig Site">The Dig Site</a></td><td>15,300 Mining experience</td></tr></table></div>`;

const reqHtml = `<div class="mw-parser-output"><h2>Cooking</h2><table class="wikitable"><tr><th>Level</th><th>Quest</th></tr><tr><td>70</td><td><a href="/w/Recipe_for_Disaster/Freeing_Sir_Amik_Varze" title="Recipe for Disaster/Freeing Sir Amik Varze">RFD Sir Amik</a></td></tr><tr><td>53</td><td><a href="/w/Heroes%27_Quest" title="Heroes' Quest">Heroes' Quest</a></td></tr></table>
<h2>Mining</h2><table class="wikitable"><tr><th>Level</th><th>Quest</th></tr><tr><td>50</td><td><a href="/w/Recipe_for_Disaster/Freeing_Sir_Amik_Varze" title="Recipe for Disaster/Freeing Sir Amik Varze">RFD Sir Amik</a></td></tr><tr><td>50</td><td><a href="/w/Heroes%27_Quest" title="Heroes' Quest">Heroes' Quest</a></td></tr></table>
<h2>Agility</h2><table class="wikitable"><tr><th>Level</th><th>Quest</th></tr><tr><td>50</td><td><a href="/w/Legends%27_Quest" title="Legends' Quest">Legends' Quest</a></td></tr></table></div>`;
const mmgV = (req, quests, rec) => `<div class="mw-parser-output"><table class="wikitable"><tr><th colspan="2">Requirements</th></tr><tr><th>Skills</th><td>${req}</td></tr><tr><th>Quests</th><td>${quests}</td></tr><tr><th colspan="2">Recommendations</th></tr><tr><th>Skills</th><td>${rec}</td></tr></table><h2 id="Details">Details</h2><p>Uitleg.</p></div>`;
const scp = (s, l) => `<span class="scp" data-skill="${s}" data-level="${l}"><img alt="${s} icon.png" src="/images/${s}_icon.png"> ${l}</span>`;

const mk = (s, l, imp = '') => `<span class="mmg-req mmg-skill" data-mmg-skill="${s}" data-mmg-level="${l}" data-mmg-imp="${imp}">${l}&nbsp;<a href="/w/X" title="${s}">${s}</a></span>`;
const rs3Money = `<div class="mw-parser-output"><table class="mmg-table wikitable sortable"><tr><th>Return on investmentInput valueOutput valueExperienceSkill level requirementsQuest requirementsItem requirementsOther requirementsCategoryIntensityMembershipMethod</th><th>Hourly profit</th><th>Skills required</th><th>Quests required</th><th>Experience</th><th>Category</th><th>Intensity</th><th>Members</th></tr>
<tr><td><a href="/w/Money_making_guide/Killing_Amascut" title="Money making guide/Killing Amascut">Killing Amascut (2000 Enrage)</a></td><td>171,366,000</td><td><ul><li><span class="mmg-req mmg-req-or" data-mmg-imp="recommended">${mk('attack',99)}, ${mk('ranged',99)}, ${mk('magic',99)}, or ${mk('necromancy',99)} recommended</span></li><li>${mk('defence',99,'recommended')}</li><li>${mk('herblore',106,'recommended')}</li></ul></td><td><span class="mmg-req mmg-quest" data-mmg-quest="Eclipse of the Heart" data-mmg-imp="">Eclipse of the Heart</span></td><td><span class="skillreq" data-skill="Attack" data-level="5000">5000</span></td><td>Combat/High</td><td>High</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Killing_Zemouregal" title="Money making guide/Killing Zemouregal">Killing Zemouregal &amp; Vorkath</a></td><td>153,623,000</td><td><ul><li>${mk('combat',115,'recommended')}</li></ul></td><td>None</td><td></td><td>Combat/High</td><td>High</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Killing_wolves" title="Money making guide/Killing wolves">Killing adolescent white wolves</a></td><td>1,247,000</td><td><ul><li><span class="mmg-req mmg-req-or" data-mmg-imp="recommended">${mk('attack',30)}, ${mk('ranged',30)}, or ${mk('magic',30)} recommended</span></li></ul></td><td>None</td><td></td><td>Combat/Low</td><td>Low</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Killing_guards" title="Money making guide/Killing guards">Killing guards</a></td><td>1,470,000</td><td>${mk('combat',60,'recommended')}</td><td>None</td><td></td><td>Combat/Low</td><td>Low</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Rockertunities" title="Money making guide/Rockertunities">Mining near (Defence 62)</a></td><td>2,000,000</td><td>${mk('defence',62,'recommended')}, ${mk('ranged',60,'recommended')}</td><td><span class="mmg-req mmg-quest" data-mmg-quest="Plague's End" data-mmg-imp="recommended">Plague's End</span></td><td></td><td>Skilling</td><td>Low</td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Charging" title="Money making guide/Charging">Charging adrenaline crystals</a></td><td>20,664,000</td><td>${mk('herblore',93)}</td><td></td><td></td><td>Processing</td><td></td><td>✓</td></tr>
<tr><td><a href="/w/Money_making_guide/Oak" title="Money making guide/Oak">Cutting oak logs</a></td><td>1,261,000</td><td>${mk('woodcutting',15)}</td><td></td><td></td><td>Gathering</td><td>Low</td><td>✓</td></tr>
</table></div>`;

import { QUICK as __QUICK } from './fixtures/quickguide.mjs';
const pages = {
  'The Old Mill': { html: __QUICK, sections: [] },
  'The Old Mill/Quick guide': { html: __QUICK, sections: [] },
  'Haunted Mine/Quick guide': { html: __QUICK, sections: [] },
  'Money making guide/Killing Vorkath': { html: `<div class="mw-parser-output"><p>may refer to:</p><ul><li><a href="/w/Money_making_guide/Killing_Vorkath_(Toxic_blowpipe)" title="Money making guide/Killing Vorkath (Toxic blowpipe)">TBP</a></li><li><a href="/w/Money_making_guide/Killing_Vorkath_(Dragon_hunter_lance)" title="Money making guide/Killing Vorkath (Dragon hunter lance)">DHL</a></li></ul></div>`, sections: [] },
  'Money making guide/Killing Vorkath (Toxic blowpipe)': { html: `<div class="mw-parser-output"><table class="wikitable"><tr><th colspan="2">Requirements</th></tr><tr><th>Skills</th><td><ul><li>${sc('Ranged','90+')} , ${sc('Hitpoints','90+')} recommended</li><li>${sc('Defence','80+')} recommended</li></ul></td></tr><tr><th>Items</th><td>Toxic blowpipe</td></tr><tr><th>Quest</th><td><a href="/w/Dragon_Slayer_II" title="Dragon Slayer II">Dragon Slayer II</a></td></tr><tr><th>Other</th><td><ul><li>${sc('Construction','82+')} for an Ornate rejuvenation pool</li></ul></td></tr></table></div>`, sections: [] },
  'Money making guide/Killing Vorkath (Dragon hunter lance)': { html: `<div class="mw-parser-output"><table class="wikitable"><tr><th colspan="2">Requirements</th></tr><tr><th>Skills</th><td><ul><li>${sc('Attack','90+')} , ${sc('Strength','')} , ${sc('Hitpoints','')} recommended</li><li>${sc('Defence','85+')} recommended</li></ul></td></tr><tr><th>Quest</th><td><a href="/w/Dragon_Slayer_II" title="Dragon Slayer II">Dragon Slayer II</a></td></tr></table></div>`, sections: [] },
  'Money making guide/Making cannonballs': { html: `<div class="mw-parser-output"><table class="wikitable"><tr><th>Skills</th><td>${sc('Smithing','35')}</td></tr><tr><th>Quest</th><td><a href="/w/Dwarf_Cannon" title="Dwarf Cannon">Dwarf Cannon</a></td></tr></table></div>`, sections: [] },
  'Money making guide/Killing brutal black dragons': { html: `<div class="mw-parser-output"><table class="wikitable"><tr><th>Skills</th><td><ul><li>${sc('Ranged','77+')} recommended</li><li>${sc('Defence','70+')} recommended</li><li>${sc('Firemaking','35')} (required for Barbarian training)</li></ul></td></tr><tr><th>Quest</th><td>None</td></tr></table></div>`, sections: [] },
  'Recipe for Disaster/Freeing Sir Amik Varze': { html: questHtml, sections: [{ toclevel: 1, line: 'Walkthrough', anchor: 'Walkthrough', index: '1' }, { toclevel: 1, line: 'Rewards', anchor: 'Rewards', index: '2' }] },
  'Pay-to-play Mining training': { html: guideHtml, sections: guideSections },
  'Quests/List': { html: questListHtml, sections: [] },
  // Verzonnen stappen, zelfde vorm als de echte gids
  'Ironman Mode/Guide/Efficient Ironman Pathway Guide': { html: `<div class="mw-parser-output"><h2>Early game</h2><table class="wikitable"><tr><th>Step</th><th>Activity</th><th>Levels</th><th>Notes</th></tr><tr><td>1</td><td>Complete <a href="/w/Cook's_Assistant" title="Cook's Assistant">Cook's Assistant</a></td><td>-</td><td>-</td></tr><tr><td>2</td><td>Complete <a href="/w/Demon_Slayer" title="Demon Slayer">Demon Slayer</a></td><td>-</td><td>-</td></tr><tr><td>3</td><td>Buy 50 bronze arrows</td><td>-</td><td>-</td></tr><tr><td>4</td><td>Train Fishing</td><td><span class="scp" data-skill="Fishing" data-level="5">5</span></td><td>-</td></tr></table><h2>Mid game</h2><table class="wikitable"><tr><th>Step</th><th>Activity</th><th>Levels</th><th>Notes</th></tr><tr><td>5</td><td>Talk to the banker in Falador</td><td>-</td><td>Bring a bucket.</td></tr><tr><td>6</td><td>Complete <a href="/w/Waterfall_Quest" title="Waterfall Quest">Waterfall Quest</a></td><td>-</td><td>-</td></tr><tr><td>7</td><td>Train Thieving at the Lumbridge men</td><td><span class="scp" data-skill="Thieving" data-level="40">40</span></td><td>Stop when the next step opens.</td></tr><tr><td>8</td><td>Train Magic</td><td><span class="scp" data-skill="Magic" data-level="55">55</span></td><td>-</td></tr><tr><td>9</td><td>Complete <a href="/w/The_Golem" title="The Golem">The Golem</a></td><td>-</td><td>-</td></tr><tr><td>10</td><td>Collect 100 iron ore</td><td>-</td><td>-</td></tr><tr><td>11</td><td>Train Agility</td><td><span class="scp" data-skill="Agility" data-level="70">70</span></td><td>-</td></tr><tr><td>12</td><td>Visit the bank in Prifddinas</td><td>-</td><td>-</td></tr><tr><td>13</td><td>Say hello to the Max Guild receptionist</td><td>-</td><td>-</td></tr></table></div>`, sections: [] },
  'User:JustThespian/BRUHsailer/Chapter1': { html: '<div class="mw-parser-output"><h2>1.1: Tutorial island up to and including Wintertodt</h2><table class="wikitable"><tr><th>Step</th><th>Activity</th><th>Notes</th></tr><tr><td>1</td><td>Talk to the Duke to start Rune Mysteries, burn logs to 15 firemaking.</td><td>GP stack: 25 gp</td></tr><tr><td>2</td><td>Do Cook\'s Assistant and Sheep Shearer (go on Herblore until Song of the Elves).</td><td>GP: 0</td></tr><tr><td>3</td><td>Grab a knife and 24 logs from the shop.</td><td>Items: knife</td></tr><tr><td>4</td><td>Complete Dragon Slayer I and train Attack to level 40.</td><td>-</td></tr><tr><td>5</td><td>Do Waterfall Quest.</td><td>-</td></tr></table><h2>1.2: Some fishing and thieving</h2><table class="wikitable"><tr><th>Step</th><th>Activity</th><th>Notes</th></tr><tr><td>6</td><td>Fish to 30 fishing at Barbarian Village.</td><td>-</td></tr><tr><td>7</td><td>Complete Legends\' Quest.</td><td>-</td></tr></table></div>', sections: [] },
  'User:JustThespian/BRUHsailer/Chapter2': { html: '<div class="mw-parser-output"><h2>2.1: Quests and combat</h2><table class="wikitable"><tr><th>Step</th><th>Activity</th><th>Notes</th></tr><tr><td>8</td><td>Do Monkey Madness I.</td><td>-</td></tr></table></div>', sections: [] },
  'User:JustThespian/BRUHsailer/Chapter3': { html: '<div class="mw-parser-output"><h2>3.1: Slayer</h2><table class="wikitable"><tr><th>Step</th><th>Activity</th><th>Notes</th></tr><tr><td>9</td><td>Train Slayer to level 85.</td><td>-</td></tr></table></div>', sections: [] },
  'User:JustThespian/IronPathway': { html: '<div class="mw-parser-output"><h2>Early</h2><table class="wikitable"><tr><th>Step</th><th>Activity</th><th>Notes</th></tr><tr><td>1</td><td>Do Cook\'s Assistant.</td><td>-</td></tr></table></div>', sections: [] },
  'Lumbridge': { html: '<div class="mw-parser-output"><a class="mw-kartographer-map" style="background-image:url(https://maps.runescape.wiki/osrs/versions/2026-11-18_a/tiles/rendered/0/2/0_48_52.png)" data-lat="3218" data-lon="3222" data-mapid="0" data-plane="0" data-zoom="2"></a><p>Town. <a class="mw-kartographer-maplink" data-mw-kartographer="" data-zoom="2" data-lat="3216" data-lon="3208" data-mapid="-1" data-plane="0"><b>Show on map</b></a></p></div>', sections: [] },
  'Optimal quest guide': { html: optimalHtml, sections: [] },
  'Money making guide': { html: moneyHtml, sections: [] },
  'Quest experience rewards': { html: questXpHtml, sections: [] },
  'Slayer assignment/Chaeldar': { html: `<div class="mw-parser-output"><table class="wikitable"><tr><th rowspan="2">Monster</th><th colspan="2">Amount</th><th colspan="2">Combat level</th><th colspan="2">Slayer experience</th><th rowspan="2">Unlock requirements</th><th rowspan="2">Weighting</th></tr><tr><th>Min</th><th>Max</th><th>Min</th><th>Max</th><th>Min</th><th>Max</th></tr>
<tr><td><a title="Aberrant spectre">Aberrant spectres</a></td><td>110</td><td>170</td><td>72</td><td>84</td><td>45.4</td><td>123.2</td><td><span class="scp" data-skill="Slayer" data-level="60"></span>, Morytania access</td><td>15</td></tr>
<tr><td><a>Fire giants</a></td><td>110</td><td>170</td><td>21</td><td>138</td><td colspan="2">161.2</td><td>50 combat level</td><td>10</td></tr>
<tr><td><a>Gargoyles</a></td><td>110</td><td>170</td><td>93</td><td>127</td><td colspan="2">197.4</td><td>75 Slayer, 55 combat level, Morytania access</td><td>15</td></tr>
<tr><td><a>Trolls</a></td><td>110</td><td>170</td><td>1</td><td>138</td><td>7</td><td>900.1</td><td></td><td>10</td></tr>
<tr><th colspan="8">Total weight</th><td>50</td></tr></table></div>`, sections: [] },
};
const exists = new Set(Object.keys(pages));

const ASKWIKI = {
  'Double XP': '<p><b>Double XP</b> is an event in which players earn twice the experience from most skills. It runs a few times a year.</p><h2>How it works</h2><p>The event gives each player a timer of 48 hours. The timer only counts down while the player is logged in. It can be paused in a lobby.</p><h2>Excluded skills</h2><p>New skills do not count for the first months after release.</p><h2>Lobby</h2><p>Players can check how much time is left in the lobby before they log in.</p><h2>Tips</h2><p>Save your best items for the event and pause the timer while you bank.</p>',
  Charms: '<table class="rsw-infobox"><tr><th>Release</th><td>15 January 2008</td></tr><tr><th>Members</th><td>Yes</td></tr></table><p><b>Charms</b> are used to train Summoning. Monsters drop them, and there are four colours.</p><h2>Obtaining charms</h2><p>Many monsters drop charms. A charming potion gives one extra charm per drop. The best places need level 80 Slayer.</p><table class="wikitable"><tr><th>Monster</th><th>Slayer level</th><th>Charms per hour</th></tr><tr><td>Waterfiend</td><td>1</td><td>200</td></tr><tr><td>Airut</td><td>92</td><td>150</td></tr></table>',
};
function wiki(u) {
  const a = u.searchParams.get('action');
  if (a === 'opensearch') { const s = u.searchParams.get('search'); return [s, ['Abyssal whip', 'Abyssal demon', 'Recipe for Disaster/Freeing Sir Amik Varze'], [], []]; }
  if (a === 'query' && u.searchParams.get('list') === 'search') {
    const sr = u.searchParams.get('srsearch');
    if (sr.startsWith('prefix:Update:')) return { query: { search: [{ title: 'Update:Sailing Rewards', timestamp: new Date().toISOString() }, { title: 'Update:GE Improvements', timestamp: '2026-06-15T10:00:00Z' }] } };
    return { query: { search: [{ title: 'Abyssal whip', snippet: 'The <span>abyssal</span> whip is a one-handed weapon', size: 1000 }] } };
  }
  if (a === 'query' && u.searchParams.get('list') === 'categorymembers') {
    const cat = u.searchParams.get('cmtitle');
    return { query: { categorymembers: cat === 'Category:Quests' ? [{ title: "Cook's Assistant" }, { title: 'Dragon Slayer I' }, { title: "Legends' Quest" }, { title: 'Waterfall Quest' }, { title: 'Quests' }] : [{ title: 'Lair of Tarn Razorlor' }] } };
  }
  if (a === 'query' && u.searchParams.get('prop') === 'revisions') {
    const W = { "Cook's Assistant": "|start = Talk to the [[Cook (Lumbridge)|Cook]] in the kitchen of [[Lumbridge Castle]].\n|startmap = 3208,3214\n", 'Dragon Slayer I': "|start = Talk to the [[Guildmaster]] in the [[Champions' Guild]].\n|startmap = 3190,3360\n", "Legends' Quest": "|start = Talk to the [[Legends Guild Guard]].\n|startmap = 2729,3348\n", 'Waterfall Quest': "|start = Talk to [[Almera]].\n|startmap = 2521,3495,plane:1\n", 'Lair of Tarn Razorlor': "|start = Enter the dungeon\n|startmap = 3424,9629\n", 'Lumbridge Swamp mine': '{{LocLine|location=[[Lumbridge Swamp]]|mapID=0|plane=0|x:3228,y:3148}}', 'Obor': '{{Map|3096,9834|plane=0|mapID=-1}}', 'Abyssal whip': 'geen coords' };
    return { query: { pages: u.searchParams.get('titles').split('|').map((t) => ({ title: t, revisions: [{ slots: { main: { content: W[t] || 'geen quest' } } }] })) } };
  }
  if (a === 'query') {
    const titles = u.searchParams.get('titles').split('|');
    return { query: { pages: titles.map((t) => (exists.has(t) || ASKWIKI[t] ? { title: t, pageid: 1 } : { title: t, missing: true })) } };
  }
  if (a === 'parse') {
    const t = u.searchParams.get('page');
    // Zelfgeschreven pagina's om de wiki-lezer van Ask tick. te testen
    if (ASKWIKI[t]) return { parse: { title: t, displaytitle: t, text: ASKWIKI[t], sections: [] } };
    const p = (u.host === 'runescape.wiki' && t === 'Money making guide' ? { html: rs3Money, sections: [] } : null) || (u.host === 'runescape.wiki' && t === 'Lumbridge' ? { html: '<div class="mw-parser-output"><a class="mw-kartographer-map" style="background-image:url(https://maps.runescape.wiki/rs/versions/2026-11-25_a/map_squares/28/2/0_48_52.png)"></a><p>Town.</p></div>', sections: [] } : null) || pages[t] || { html: `<div class="mw-parser-output"><p>Generic page about <b>${t}</b>. <a href="/w/Abyssal_whip" title="Abyssal whip">whip</a></p><table class="infobox"><tr><th>Released</th><td>2005</td></tr></table><h2 id="Uses">Uses</h2><p>Many uses.</p></div>`, sections: [{ toclevel: 1, line: 'Uses', anchor: 'Uses', index: '1' }] };
    return { parse: { title: t, displaytitle: t, text: p.html, sections: p.sections } };
  }
  return { error: { info: 'unknown' } };
}

const skills = ['Overall', 'Attack', 'Defence', 'Strength', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction', 'Sailing'];
const lv = { Attack: 75, Defence: 70, Strength: 80, Hitpoints: 79, Ranged: 78, Prayer: 52, Magic: 75, Cooking: 76, Woodcutting: 71, Fletching: 70, Fishing: 72, Firemaking: 70, Crafting: 66, Smithing: 60, Mining: 44, Herblore: 62, Agility: 60, Thieving: 47, Slayer: 68, Farming: 65, Runecraft: 50, Hunter: 63, Construction: 55, Sailing: 34 };
const xpOf = (l) => { let p = 0; for (let i = 1; i < l; i++) p += Math.floor(i + 300 * Math.pow(2, i / 7)); return Math.floor(p / 4) + 1234; };


// ---- PvM / gear fixtures ----
import __fs from 'node:fs';
const __FIX = new URL('./fixtures/', import.meta.url);
const __E = JSON.parse(__fs.readFileSync(new URL('dps-equipment.json', __FIX), 'utf8'));
const __GEAR = { 'Abyssal whip': 0, 'Abyssal tentacle': 1050000, 'Dragon scimitar': 59000, 'Rune scimitar': 15000, 'Amulet of fury': 2400000, 'Amulet of glory': 11000, 'Fire cape': 0, 'Dragon defender': 0, 'Rune defender': 0,
  'Bandos chestplate': 18000000, 'Bandos tassets': 26000000, 'Fighter torso': 0, 'Rune platelegs': 38000, 'Barrows gloves': 0, 'Dragon boots': 290000, 'Berserker ring': 2100000, 'Helm of neitiznot': 0, 'Neitiznot faceguard': 32000000,
  'Magic shortbow': 1200, 'Rune crossbow': 9000, 'Toxic blowpipe': 4600000, 'Twisted bow': 1418000000, "Black d'hide body": 7500, "Black d'hide chaps": 4900, 'Armadyl chestplate': 21000000, 'Armadyl chainskirt': 22000000, "Ava's accumulator": 0, 'Amulet of torture': 9000000,
  'Necklace of anguish': 7800000, 'Rune arrow': 60, 'Amethyst arrow': 300, 'Dragon arrow': 1300, 'Archer helm': 30000, 'Masori mask': 3900000, 'Masori body': 38000000, 'Masori chaps': 26000000, 'Mystic robe top': 60000, 'Mystic robe bottom': 40000,
  'Trident of the swamp': 120000000, 'Occult necklace': 650000, "Ahrim's robetop": 1100000, "Ahrim's robeskirt": 1300000, 'Mystic smoke staff': 45000, 'Tome of fire': 450000, 'Ancestral robe top': 120000000, 'Seers ring (i)': 0, "Mage's book": 0 };
let __nextFake = 900000;
for (const [n, price] of Object.entries(__GEAR)) {
  const e = __E.find((x) => x.name === n);
  const id = e ? e.id : __nextFake++;
  if (items.some((x) => x.id === id)) continue;
  items.push({ id, name: n, limit: 8, members: true, highalch: 1, value: 1, icon: `${n}.png`, examine: '' });
  if (price) latest[id] = { high: Math.round(price * 1.01), highTime: now - 60, low: Math.round(price * 0.99), lowTime: now - 90 };
}
const __RS3 = [['Noxious scythe', 90, '2h weapon', 'melee', 'Halberd', 2011.5, 9800000000], ['Zaros godsword', 92, '2h weapon', 'melee', '', 2120, 40000000], ['Dragon 2h sword', 60, '2h weapon', 'melee', '', 1100, 90000],
  ['Abyssal vine whip', 82, 'main hand weapon', 'melee', '', 1100, 900000], ['Drygore longsword', 90, 'main hand weapon', 'melee', '', 1250, 33000000], ['Drygore longsword (off-hand)', 90, 'off-hand weapon', 'melee', '', 625, 30000000], ['Ascension crossbow', 90, 'main hand weapon', 'ranged', '', 1250, 200000000],
  ['Torva helm', 80, 'head', 'melee', 'Power armour', 0, 55000000], ['Bandos helmet', 70, 'head', 'melee', 'Power armour', 0, 1600000], ['Torva platebody', 80, 'torso', 'melee', 'Power armour', 0, 70000000], ['Bandos chestplate', 70, 'torso', 'melee', 'Power armour', 0, 4000000], ['Rune platebody', 50, 'torso', 'melee', 'Tank armour', 0, 38000], ['Malevolent cuirass', 90, 'torso', 'melee', 'Power armour', 0, 0]];
for (const r of __RS3) { if (!r[6] || items.some((x) => x.name === r[0])) continue; const id = __nextFake++; items.push({ id, name: r[0], limit: 2, members: true, highalch: 1, value: 1, icon: `${r[0]}.png`, examine: '' }); latest[id] = { high: r[6], highTime: now - 60, low: r[6], lowTime: now - 60 }; }
for (const [n, p] of [['Tanzanite fang', 1300000], ['Magic fang', 1250000], ['Serpentine visage', 1900000], ["Zulrah's scales", 160], ['Onyx bolt tips', 9000], ['Jar of swamp', 120000], ['Pet snakeling', 0]]) { const id = __nextFake++; items.push({ id, name: n, limit: 8, members: true, highalch: 1, value: 1, icon: `${n}.png`, examine: '' }); if (p) latest[id] = { high: p, highTime: now - 60, low: p, lowTime: now - 60 }; }

// ---------- RS3-datasets (server/rs3wiki.js) ----------
for (const [n, p] of [['Rune bar', 4200], ['Ranarr potion (unf)', 7000], ['Snape grass', 800], ['Prayer potion (3)', 9500], ['Irit potion (unf)', 1800], ['Eye of newt', 5], ['Super attack (3)', 1500], ['Everlight silvthril', 320], ['Keramos', 150], ['Divine charge', 210000], ['Spider leg top', 3000000], ['Spider leg middle', 3000000], ['Spider leg bottom', 3000000], ["Araxxi's fang", 400000000], ['Bandos chestplate', 4000000], ['Death guard (tier 90)', 25000000], ['Mithril bar', 1200], ['Dragon bones', 2600], ['Black dragonhide', 3100], ['Magic logs', 900], ['Elder logs', 1300], ['Death guard (tier 80)', 9000000], ['Lesser necroplasm', 30], ['Vial of water', 12], ['Ashes', 45], ['Regular ghostly ink', 980]]) {
  if (items.some((x) => x.name === n)) continue;
  const id = __nextFake++; items.push({ id, name: n, limit: 100, members: true, highalch: 1, value: 1, icon: `${n}.png`, examine: '' }); latest[id] = { high: p, highTime: now - 60, low: p, lowTime: now - 60 };
}
const __rec = (o, skill, lvl, xp, mats, extra = {}) => ({ page_name: o, production_json: JSON.stringify({ skill: true, outputs: [{ name: o, quantity: String(extra.oq || 1) }], materials: mats.map(([n, q]) => ({ name: n, quantity: String(q) })), skills: [{ name: skill, level: String(lvl), experience: String(xp) }], ticks: String(extra.t || 2), members: 'Yes', facility: extra.f || '' }) });
const __rs3data = (q) => {
  if (!q.includes('.offset(0)')) return { bucket: [] };
  if (q.startsWith("bucket('recipe')")) return { bucket: [
    __rec('Noxious scythe', 'Crafting', 90, 0, [['Spider leg top', 1], ['Spider leg middle', 1], ['Spider leg bottom', 1], ["Araxxi's fang", 1]]),
    __rec('Rune platebody', 'Smithing', 50, 375, [['Rune bar', 5]], { f: 'Anvil' }),
    __rec('Death guard (tier 90)', 'Smithing', 85, 0, [['Death guard (tier 80)', 1], ['Elder logs', 40]], { f: 'Kili' }),
    __rec('Regular ghostly ink', 'Necromancy', 20, 21, [['Lesser necroplasm', 20], ['Vial of water', 1], ['Ashes', 1]]),
    __rec('Prayer potion (3)', 'Herblore', 38, 87.5, [['Ranarr potion (unf)', 1], ['Snape grass', 1]]),
    __rec('Super attack (3)', 'Herblore', 45, 100, [['Irit potion (unf)', 1], ['Eye of newt', 1]]),
    __rec('Mithril platebody', 'Smithing', 30, 250, [['Mithril bar', 5]]),
    __rec('Black dragonhide body', 'Crafting', 84, 258, [['Black dragonhide', 3]]),
    __rec('Amphora', 'Archaeology', 92, 11666.7, [['Amphora (damaged)', 1], ['Everlight silvthril', 34], ['Keramos', 46]], { t: 10, f: "Archaeologist's workbench" }),
    __rec('Venator dagger', 'Archaeology', 5, 50, [['Venator dagger (damaged)', 1], ['Third Age iron', 12]], { t: 10 }),
  ] };
  if (q.startsWith("bucket('infobox_bonuses')")) {
    const row = (n, t, slot, cls, ty, d, extra = {}) => ({ page_name: n, page_name_sub: n, equipment_tier: t, equipment_slot: slot, combat_class: cls, ...(ty ? { equipment_type: ty } : {}), weapon_damage: String(d), weapon_accuracy: '0', equipment_armour: String(extra.ar || 0), equipment_life_points: 0, strength_bonus: extra.b || 0, ranged_bonus: 0, magic_bonus: 0, necromancy_bonus: extra.nb || 0, prayer_bonus: 0, ...(extra.tr === false ? {} : { 'infobox_item.tradeable': '' }) });
    return { bucket: [
      row('Amulet of fury (t)', 0, 'neck', 'none', '', 0, { b: 39.1, nb: 39.1 }), row('Obsidian cape', 55, 'back', 'hybrid', 'Power Hybrid armour', 0, { b: 15, nb: 15 }),
      row('Noxious scythe', 90, '2h weapon', 'melee', 'Halberd', 2011.5, { tr: false }), row('Zaros godsword', 92, '2h weapon', 'melee', '', 2120), row('Dragon 2h sword', 60, '2h weapon', 'melee', '', 1100),
      row('Abyssal vine whip', 82, 'main hand weapon', 'melee', '', 1100), row('Drygore longsword', 90, 'main hand weapon', 'melee', '', 1250), row('Drygore longsword (off-hand)', 90, 'off-hand weapon', 'melee', '', 625),
      row('Torva helm', 80, 'head', 'melee', 'Power armour', 0, { b: 20, ar: 400 }), row('Bandos helmet', 70, 'head', 'melee', 'Power armour', 0, { b: 15, ar: 300 }),
      row('Torva platebody', 80, 'torso', 'melee', 'Power armour', 0, { b: 30, ar: 600 }), row('Bandos chestplate', 70, 'torso', 'melee', 'Power armour', 0, { b: 25, ar: 500 }), row('Malevolent cuirass', 90, 'torso', 'melee', 'Power armour', 0, { b: 40, ar: 700, tr: false }),
      row('Rune platebody', 50, 'torso', 'melee', 'Tank armour', 0, { ar: 400 }), row('Mithril platebody', 30, 'torso', 'melee', 'Tank armour', 0, { ar: 250 }),
      { ...row('Death guard (tier 90)', 90, 'main hand weapon', 'necromancy', '', 1341), json: JSON.stringify({ requirements: '<span class="skillreq" data-skill="Necromancy" data-level="90">90</span>, <span class="skillreq" data-skill="Prayer" data-level="60">60</span>' }) }, row('Omni guard', 95, 'main hand weapon', 'necromancy', '', 1415.5),
      row('Death guard (tier 80)', 80, 'main hand weapon', 'necromancy', '', 1200), row('Deathwarden robe top (tier 70)', 70, 'torso', 'necromancy', 'Tank armour', 0, { ar: 500 }),
      { page_name: 'Torva helm', page_name_sub: 'Torva helm#broken', equipment_tier: 80, equipment_slot: 'head', combat_class: 'melee', equipment_type: 'Power armour', weapon_damage: '0' },
    ] };
  }
  if (q.startsWith("bucket('infobox_monster')") && q.includes('melee_max_hit')) { const n = q.match(/where\('page_name','(.*?)'\)/)[1].replace(/\\/g, ''); return { bucket: [{ page_name: n, version_anchor: 'Hard mode', melee_max_hit: 9999 }, { page_name: n, version_anchor: 'Normal', attack_style_text: ['melee', 'magic'], melee_max_hit: 1200, magic_max_hit: 900, ranged_max_hit: 0, special_max_hit: 4000, weakness_text: ['none'], susceptible_to: /Hermod|Rasial/.test(n) ? ['undead slayer'] : [] }] }; }
  if (q.startsWith("bucket('boss_collection_log')")) return { bucket: ['Of the Underground', 'The Last Rider', 'The Queenslayer', "Bukalla's Heir", 'The Spirit of War', 'Strength of Ourgs', 'The Araxyte'].map((id) => ({ id, json: JSON.stringify({ item1: 'Abyssal whip', item2: 'Boss trophy', item3: 'Noxious scythe', item4: 'Molly (pet)', drop4: 'Rotten fang' }) })) };
  if (q.startsWith("bucket('infobox_title')")) { const t = (name, position, source, notes, c, comma = '') => ({ page_name: name, json: JSON.stringify({ name, position, source, notes, category: 'Test', title: position === 'Prefix' ? `<span><span style="color:${c}">${name}</span> [Name]</span>` : `<span>[Name]${comma} <span style="color:${c}">${name}</span></span>` }) }); return { bucket: [t('Duke', 'Prefix', 'Quest', '[[New Foundations]]', '#C86400'), t('Duchess', 'Prefix', 'Quest', '[[New Foundations]]', '#c86400'), t('the Red', 'Suffix', 'Quest', '[[Demon Slayer]]', '#F50202'), t('the Blue', 'Suffix', 'Quest', '[[Demon Slayer]]', '#4040FF'), t('Don', 'Prefix', 'Quest', '[[Haunted Mine]]', '#C12006'), t('of the Elves', 'Suffix', 'Quest', '[[Watchtower]]', '#00FFFF'), t('Attacker', 'Prefix', 'Minigames / D&Ds', '[[Barbarian Assault]]', '#C12006')] }; }
  if (q.startsWith("bucket('dropsline')") && q.includes("where('page_name'")) { const n = q.match(/where\('page_name','(.*?)'\)/)[1].replace(/\\/g, ''); const d = (i, r, lo = 1, hi = lo, v = 'Normal') => ({ item_name: i, drop_json: JSON.stringify({ 'Dropped from': `${n}#${v}`, Rarity: r, 'Quantity Low': lo, 'Quantity High': hi, Rolls: 1, 'Dropped item': i }) }); return { bucket: [d('Dragon bones', 'Always', 2), d('Nature rune', '10/128', 100, 200), d('Abyssal whip', '1/500'), d('Boss trophy', '1/10'), d('Abyssal whip', '1/100', 1, 1, 'Hard mode')] }; }
  if (q.startsWith("bucket('dropsline')") && q.includes('infobox_bonuses')) {
    const d = (item, from, r) => ({ item_name: item, page_name: from, drop_json: JSON.stringify({ 'Dropped from': from + '#Normal', Rarity: r, 'Dropped item': item }) });
    return { bucket: [d('Bandos chestplate', 'General Graardor', '1/384'), d('Torva platebody', 'Nex', '1/50'), d('Omni guard', 'Rasial, the First Necromancer', '1/500'), d('Zaros godsword', 'Nex: Angel of Death', '1/320'), d('Rune platebody', 'Steel dragon', '1/128')] };
  }
  if (q.startsWith("bucket('storeline')")) return { bucket: [{ page_name: "Oziach's Armour", sold_item: 'Rune platebody', store_buy_price: '84500', store_currency: ['coins'] }, { page_name: 'Old shop', sold_item: 'Mithril platebody', store_buy_price: '5000', store_currency: ['coins'], is_historical: '' }] };
  if (q.startsWith("bucket('quest')")) return { bucket: [
    { page_name: 'Watchtower', official_length: 'Long', requirement_skill_level: ['Magic:15'] },
    { page_name: 'Haunted Mine', official_length: 'Long', requirement_skill_level: ['Agility:15'] },
    { page_name: 'Fishing Contest', official_length: 'Short' },
    { page_name: 'Great Egg-spectations', official_length: 'Short' },
    { page_name: "Mourning's End Part II", official_length: 'Very Long' },
  ] };
  if (q.startsWith("bucket('quest_rewards')") && q.includes('quest_points')) { const x = (s, v) => `* <span class="xpreward" data-skill="${s}" data-xp="${v}" data-bonus="false">x</span>`; return { bucket: [
    { page_name: 'Watchtower', quest_points: 4, rewards: x('Magic', 15250) }, { page_name: 'Haunted Mine', quest_points: 2, rewards: x('Strength', 22000) },
    { page_name: 'Fishing Contest', quest_points: 1, rewards: x('Fishing', 2437) }, { page_name: 'Great Egg-spectations', rewards: x('Cooking', 5000) }, { page_name: "Mourning's End Part II", quest_points: 2, rewards: x('Agility', 20000) },
  ] }; }
  if (q.startsWith("bucket('quest_rewards')")) return { bucket: [{ page_name: 'Dragon Slayer', rewards: '* Ability to wear [[Rune platebody]]\n* [[Mithril platebody|a plate]]' }] };
  if (q.startsWith("bucket('usage_cost')")) return { bucket: [
    { page_name: 'Torva platebody', json: JSON.stringify({ type: 'CombatCharge', charges: 60000, methods: [{ duration: 0, iqprs: [{ item: 'Coins', price: 1, qty: 2400000 }] }] }) },
    { page_name: 'Noxious scythe', json: JSON.stringify({ type: 'DivineCharge', slot: '2h', tier: 90 }) },
  ] };
  if (q.startsWith("bucket('disassembly')")) {
    const dj = (n, lvl, q, iq, w, junk) => ({ page_name: n, name: n, category: 'x', level: lvl, json: JSON.stringify({ mat_quantity: q, item_quantity: iq, xp: '1.0', junk: [junk], materials: w, level: lvl }) });
    return { bucket: [dj('Rune platebody', 50, 20, 1, { 'Cover parts': 35, 'Protective components': 2, 'Plated parts': 30, 'Deflecting parts': 30, 'Strong components': 3 }, 45), dj('Magic logs', 75, 1, 1, { 'Simple parts': 98, 'Living components': 2 }, 5), dj('Dragon bones', 80, 1, 1, { 'Organic parts': 90, 'Living components': 10 }, 0), dj('Mithril bar', 30, 1, 1, { 'Base parts': 85, 'Strong components': 15 }, 20)] };
  }
  if (q.startsWith("bucket('infobox_excavation_hotspot')")) return { bucket: [{ page_name: 'Venator remains', level: 5, experience: 6.3, excavationsite: 'Kharid-et - Exterior excavation site', dig_site: ['Kharid-et Dig Site'], materials: ['Third Age iron', 'Zarosian insignia'], artefacts: ['Venator dagger (damaged)'] }, { page_name: 'Acropolis debris', level: 92, experience: 240, excavationsite: 'Everlight', dig_site: ['Everlight Dig Site'], materials: ['Everlight silvthril', 'Keramos'], artefacts: ['Amphora (damaged)'] }] };
  if (q.startsWith("bucket('infobox_artefact')")) return { bucket: [{ page_name: 'Venator dagger', culture: 'Zarosian', dig_site: 'Kharid-et Dig Site', excavation_hotspot: 'Venator remains', chronotes: 100 }, { page_name: 'Amphora', culture: 'Saradominist', dig_site: 'Everlight Dig Site', excavation_hotspot: 'Acropolis debris', chronotes: 744 }] };
  if (q.startsWith("bucket('infobox_collection')")) return { bucket: [{ page_name: 'Zarosian I', name: 'Zarosian I', level: 5, collector: 'Velucia', chronotes: 300, first: ['Tetracompass piece'] }, { page_name: 'Saradominist II', name: 'Saradominist II', level: 92, collector: 'Velucia', chronotes: 2000 }] };
  if (q.startsWith("bucket('infobox_collection_artefacts')")) return { bucket: [{ collection: 'Zarosian I', artefact: 'Venator dagger', index: 1 }, { collection: 'Saradominist II', artefact: 'Amphora', index: 1 }] };
  if (q.startsWith("bucket('achievement')")) return { bucket: [
    { page_name: 'Cook a Shrimp', name: 'Cook a Shrimp', id: 2, maincategory: 'Skills', subcategory: 'Cooking', runescore: 5, json: JSON.stringify({ description: 'Cook a [[shrimp]].' }) },
    { page_name: 'Mine Coal', name: 'Mine Coal', id: 7, maincategory: 'Skills', subcategory: 'Mining', runescore: 10, json: JSON.stringify({ description: 'Mine some coal.' }) },
    { page_name: 'Big Fish', name: 'Big Fish', id: 9, maincategory: 'Skills', subcategory: 'Fishing', runescore: 25, is_members_only: '', json: JSON.stringify({ description: 'Catch a shark.' }) },
    { page_name: 'Bank Visit', name: 'Bank Visit', id: 21, maincategory: 'Area Tasks', subcategory: 'Easy Falador', runescore: 5, json: JSON.stringify({ description: 'Open the bank in Falador.' }) },
    { page_name: 'Park Walk', name: 'Park Walk', id: 22, maincategory: 'Area Tasks', subcategory: 'Beginner Falador', runescore: 5, json: JSON.stringify({ description: 'Walk through the park.' }) },
    { page_name: 'Well Well', name: 'Well Well', id: 23, maincategory: 'Area Tasks', subcategory: 'Easy Varrock', runescore: 5, json: JSON.stringify({ description: 'Look at the fountain.' }) },
    { page_name: 'Dragon Slayer done', name: 'Dragon Slayer done', id: 11, maincategory: 'Lore', subcategory: 'Quests', runescore: 15, json: JSON.stringify({ description: 'Finish Dragon Slayer.' }) },
  ] };
  if (q.startsWith("bucket('achievement_requirement')")) return { bucket: [
    { page_name: 'Mine Coal', regular: JSON.stringify({ type: 'skill', name: 'Mining', level: 30 }) },
    { page_name: 'Big Fish', regular: JSON.stringify([{ type: 'skill', name: 'Fishing', level: 76 }, { type: 'achievement', name: 'Cook a Shrimp' }]) },
    { page_name: 'Dragon Slayer done', regular: JSON.stringify({ type: 'quest', name: 'Dragon Slayer', partial: false }) },
  ] };
  if (q.startsWith("bucket('clue')")) return { bucket: [
    { page_name: 'Clue scroll (medium)', difficulty: 'medium', clue_type: 'cryptic', title: 'Cryptic', clue: 'Search the drawers in a house in Draynor Village.', solution: 'Search the drawers', location: 'A house in [[Draynor Village]]', x_coordinate: [3097], y_coordinate: [3277], map_id: 28, plane: 0 },
    { page_name: 'Clue scroll (hard)', difficulty: 'hard', clue_type: 'anagram', title: 'Anagram', clue: 'AN EARL', solution: 'Talk to [[Ranael]]', location: 'Al Kharid', x_coordinate: [3315], y_coordinate: [3163], map_id: 28, plane: 0 },
    { page_name: 'Clue scroll (elite)', difficulty: 'elite', clue_type: 'scan', title: 'Scan', clue: 'This scroll will work in the Lumbridge Swamp', location: 'Lumbridge Swamp', x_coordinate: [3230], y_coordinate: [3150], map_id: 28, plane: 0 },
    { page_name: 'Clue scroll (hard) - 05 degrees 37 minutes north 31 degrees 15 minutes east', difficulty: 'hard', clue_type: 'coordinate', title: '05 degrees 37 minutes north 31 degrees 15 minutes east', clue: '05 degrees 37 minutes north, 31 degrees 15 minutes east', location: 'At the Nature Grotto within Mort Myre Swamp.', requirements: 'None', x_coordinate: [3440], y_coordinate: [3341], map_id: 28, plane: 0 },
    { page_name: 'Clue scroll (easy) - Falador standing stones', difficulty: 'easy', clue_type: 'map', title: 'Falador standing stones', clue: 'Falador standing stones', solution: 'North of [[Falador]] inside the standing stones.', location: 'Standing stones', image: "File:Clue scroll (easy) - Falador standing stones.png", x_coordinate: [3043], y_coordinate: [3399], map_id: 28, plane: 0 },
    { page_name: 'Treasure Trails/Guide/Compass/Asgarnia', difficulty: 'elite', clue_type: 'compass', title: 'Burthorpe', clue: 'Burthorpe south-east of Warriors\' Guild', location: 'South-east of the Warriors\' Guild.', x_coordinate: [2878], y_coordinate: [3529], map_id: 28, plane: 0 },
    { page_name: 'Treasure Trails/Guide/Compass/Misthalin', difficulty: 'elite', clue_type: 'compass', title: 'Varrock', clue: 'Varrock east of the palace', location: 'East of Varrock Palace.', x_coordinate: [3240], y_coordinate: [3478], map_id: 28, plane: 0 },
    { page_name: 'Clue scroll (elite) - Varrock', difficulty: 'elite', clue_type: 'scan', title: 'Varrock', clue: 'Varrock, by the fountain', location: 'Varrock Square fountain.', x_coordinate: [3212], y_coordinate: [3428], map_id: 28, plane: 0 },
    { page_name: 'Clue scroll (elite) - Varrock', difficulty: 'elite', clue_type: 'scan', title: 'Varrock', clue: 'Varrock, east bank', location: 'Outside Varrock east bank.', x_coordinate: [3253], y_coordinate: [3420], map_id: 28, plane: 0 },
  ] };
  return null;
};
const __upd = [['Update:Whip Rebalance', 3], ['Update:Winter Patch Notes', 10]];
const __bucket = (u) => {
  if (String(u.searchParams.get('query')).startsWith("bucket('update')")) return { bucket: __upd.map(([page_name, d]) => ({ page_name, date: Math.floor(Date.now() / 864e5 - d) * 86400 })) };
  const q = u.searchParams.get('query') || '';
  if (u.host === 'runescape.wiki' && q.includes('.offset(')) { const r = __rs3data(q); if (r) return r; }
  if (q.includes("'dropsline'")) {
    const d = (item, r, lo, hi = lo) => ({ item_name: item, page_name: 'Zulrah', drop_json: JSON.stringify({ 'Dropped item': item, Rarity: r, 'Quantity Low': lo, 'Quantity High': hi, Rolls: 2, 'Dropped from': 'Zulrah' }) });
    return { bucket: q.includes("'Zulrah'") ? [d("Zulrah's scales", 'Always', 100, 299), d('Tanzanite fang', '1/1,024', 1), d('Magic fang', '1/1,024', 1), d('Serpentine visage', '1/1,024', 1), d('Onyx bolt tips', '1/12.8', 10, 15), d('Jar of swamp', '1/3,000', 1), d('Pet snakeling', '1/4,000', 1)] : [] };
  }
  if (q.includes("bucket('coordinates')") && u.host === 'runescape.wiki' && q.includes('.offset(0)')) {
    const c = (page_name, x, y, extra = {}) => ({ page_name, type: 'generic', x: [x], y: [y], plane: 0, mapid: 28, ...extra });
    const SPOTS = { 'Copper rock': [[3229, 3148], [3230, 3149], [3227, 3147]], 'Iron rock': [[3180, 3370], [3181, 3371]], 'Mithril rock': [[3043, 9737]], 'Runite rock': [[2628, 3147], [2630, 3146], [2838, 3246]], 'Willow': [[3087, 3235], [3088, 3232]], 'Oak': [[3190, 3240]], 'Pale wisp': [[3120, 3218]], 'Kharid-et Dig Site': [[3367, 3189]], 'Fishing spot (crayfish)': [[3258, 3206]] };
    const sp = q.match(/where\('page_name','([^']+)'\)/)?.[1];
    if (sp) return { bucket: (SPOTS[sp] || []).map(([x, y]) => c(sp, x, y)) };
    if (q.includes('Category:Banks')) return { bucket: [c('Varrock west bank', 3185, 3436), c('Lumbridge Castle bank', 3208, 3220, { plane: 2 }), c('List of bank locations', 1, 1)] };
    if (q.includes('Category:Shops')) return { bucket: [c("Lumbridge General Store", 3212, 3247), c("Bob's Brilliant Axes", 3230, 3203)] };
    if (q.includes('Category:Altars')) return { bucket: [c('Altar', 3243, 3207), c('Altar', 3244, 3208)] };
    if (process.env.MOCK_RS3_MANY && (q.includes('Category:Trees') || q.includes('Category:Shops') || q.includes('Category:Mines'))) {
      const seed = q.includes('Trees') ? 1 : q.includes('Shops') ? 2 : 3;
      return { bucket: Array.from({ length: 1700 }, (_, i) => c(`Plek ${seed}-${i}`, 2300 + ((i * 37 * seed) % 1900), 2600 + ((i * 53 * seed) % 1500))) };
    }
    if (q.includes('Category:Trees')) return { bucket: [c('Oak tree', 3190, 3240), c('Oak tree', 3192, 3241), c('Oak tree', 3260, 3240)] };
    if (q.includes('teleport destination')) return { bucket: [c('Games necklace', 2520, 3571, { type: 'teleport destination', title: "[[Barbarian Outpost]] [[File:P2P icon.png|30px]]" }), c('Games necklace (c)', 2520, 3571, { type: 'teleport destination', title: '[[Barbarian Outpost]]' }), c('Skills necklace', 3214, 3244, { type: 'teleport destination', title: '[[Lumbridge]] test' }), c('Superior locator', 3000, 3000, { type: 'teleport destination', title: 'x' })] };
    if (q.includes("'Anvil'")) return { bucket: [c('Anvil', 3188, 3426), c('Furnace', 3226, 3254)] };
    return { bucket: [] };
  }
  if (q.includes("'recommended_equipment'")) {
    if (!q.includes('where')) return { bucket: [{ page_name: 'Zulrah/Strategies' }, { page_name: 'Vorkath/Strategies' }, { page_name: 'Slayer training' }] };
    const L = (...a) => a.map((n) => `<span class="plink-template">[[File:${n}.png|link=${n}]]</span>[[${n}|${n}]]`).join(' / ');
    if (!q.includes('Zulrah/Strategies')) return { bucket: [] };
    return { bucket: [{ page_name: 'Zulrah/Strategies', json: JSON.stringify({ 'Recommended Equipment': { weapon: [L('Twisted bow'), L('Toxic blowpipe'), L('Magic shortbow')], body: [L('Masori body'), L('Armadyl chestplate'), L("Black d'hide body")], neck: [L('Necklace of anguish'), L('Amulet of fury')] }, style: 'Ranged' }) },
      { page_name: 'Zulrah/Strategies', json: JSON.stringify({ 'Recommended Equipment': { weapon: [L('Trident of the swamp'), L('Mystic smoke staff')], neck: [L('Occult necklace')] }, style: 'Magic' }) }] };
  }
  if (q.includes("'infobox_bonuses'") && u.host === 'runescape.wiki') {
    return { bucket: __RS3.map((r) => ({ page_name: r[0], equipment_tier: r[1], equipment_slot: r[2], combat_class: r[3], equipment_type: r[4] || undefined, weapon_damage: String(r[5]) })) };
  }
  return { bucket: [] };
};
const __wt = { 'Twisted bow': "The twisted bow is a rare reward from the [[Chambers of Xeric]] that requires a [[Ranged]] level of 85 to wield.", 'Masori body': 'Part of the [[Masori armour]] set, the body requires level 80 [[Ranged]] and [[Defence]] to equip.', 'Armadyl chestplate': 'It requires 70 [[Ranged]] and 70 [[Defence]] to wear.', 'Toxic blowpipe': 'It requires level 75 [[Ranged]] to wield.' };

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const __realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  { const u0 = new URL(typeof input === 'string' ? input : input.url); if (u0.hostname === '127.0.0.1' || u0.hostname === 'localhost') return __realFetch(input, init); }
  const u = new URL(typeof input === 'string' ? input : input.url);
  if (u.host === 'prices.runescape.wiki') {
    const ep = u.pathname.split('/').pop();
    if (ep === 'mapping') return json(items);
    if (ep === 'latest') { for (const v of Object.values(latest)) { v.high += Math.round((Math.random() - .5) * v.high * 0.002); } return json({ data: latest }); }
    if (ep === '1h') {
      const ts = Number(u.searchParams.get('timestamp') || 0);
      if (!ts) return json({ data: hour, timestamp: now });
      const nowH = Math.floor(Date.now() / 3600000) * 3600;
      const i = Math.round((nowH - ts) / 3600);
      const base = { 4151: 1330000, 536: 2450, 561: 110, 20997: 1410000000, 2434: 10000 };
      const bv = { 4151: 420, 536: 21000, 561: 170000, 20997: 5, 2434: 6400 };
      const d = {};
      for (const id of Object.keys(base)) {
        let p = base[id] * (1 + Math.sin(i * 1.7 + +id) * 0.01);
        let v = bv[id] * (1 + Math.cos(i * 1.3 + +id) * 0.15);
        if (i === 1 && id === '536') { p *= 1.18; v *= 8; }
        if (i === 1 && id === '4151') { p *= 0.88; v *= 4; }
        if (i === 1 && id === '2434') { v *= 5; }
        d[id] = { avgHighPrice: Math.round(p * 1.01), avgLowPrice: Math.round(p * 0.99), highPriceVolume: Math.round(v / 2), lowPriceVolume: Math.round(v / 2) };
      }
      return json({ data: d, timestamp: ts });
    }
    if (ep === 'timeseries') return json({ data: ts });
  }
  if (u.host === 'secure.runescape.com' && /itemdb_(oldschool|rs)\/api\/graph\/(\d+)\.json/.test(u.pathname)) {
    const id = Number(u.pathname.match(/graph\/(\d+)/)[1]);
    const base = { 4151: 1295000, 20997: 1395000000, 536: 2390, 29492: 131000000 }[id] || 1000;
    const daily = {}; for (let i = 5; i >= 0; i--) daily[String(Math.floor(Date.now() / 864e5 - i) * 864e5)] = base + i * 1000;
    return json({ daily, average: daily });
  }
  if (u.host === 'secure.runescape.com' && u.pathname.includes('/api/v1/playerEvents/')) {
    const d = (h) => new Date(Date.now() - h * 3600e3).toISOString();
    return json({ name: 'Speler', events: [
      { type: 'rs_plog_item_drop', date: d(1), text: 'I found a Noxious scythe.', details: 'I killed Araxxor, and it dropped a Noxious scythe.' },
      { type: 'rs_plog_npc_defeat', date: d(1.2), text: 'I killed 5 Araxxor.', details: 'I killed 5 Araxxor.' },
      { type: 'rs_plog_npc_defeat', date: d(5), text: 'I defeated Vorago.', details: 'I defeated Vorago.' },
      { type: 'rs_plog_levelup_count', date: d(6), text: 'Levelled up Necromancy.', details: 'I levelled my Necromancy skill, I am now level 104.' },
      { type: 'rs_plog_quest', date: d(30), text: 'Quest complete: Plague\'s End', details: 'I completed the quest Plague\'s End.' },
    ] });
  }
  if (u.host === 'secure.runescape.com' && u.pathname.includes('/api/v1/playerData/')) {
    return json({ name: 'Speler', qp: 412, qp_max: 455, quests: { 1: { title: "Cook's Assistant", difficulty: 0, members: false, qp: 1, eligible: true, status: 'COMPLETED' }, 2: { title: 'Dragon Slayer', difficulty: 1, members: false, qp: 2, eligible: true, status: 'NOT_STARTED' } }, skills: { attack: { fine_xp: 1045000000, level: 120 } } });
  }
  if (u.host === 'apps.runescape.com' && u.pathname.includes('xp-monthly')) return json({ monthlyXpGain: [{ skillId: Number(u.searchParams.get('skillid')), totalXp: 104300000, averageXpGain: 2500000, totalGain: 30000000, monthData: Array.from({ length: 12 }, (_, i) => ({ xpGain: 1000000 + i * 250000 + (i % 3) * 400000, timestamp: Date.UTC(2025, 11 + i, 1), rank: 1000 })) }] });
  // Kaartlagen (OSRS): een handvol icoontjes rond Lumbridge
  if (u.host === 'maps.runescape.wiki' && u.pathname.endsWith('/iconLists/MainIcons.json')) return json({ folder: 'https://maps.runescape.wiki/osrs/images/', icons: { bank: { filename: 'bank.png', name: 'Bank' }, altar: { filename: 'altar.png', name: 'Altar' }, mining_site: { filename: 'mining_site.png', name: 'Mining site' }, transportation: { filename: 'transportation.png', name: 'Transportation' }, dungeon: { filename: 'dungeon.png', name: 'Dungeon' } } });
  if (u.host === 'maps.runescape.wiki' && u.pathname.endsWith('/overlayMaps/MainMapIconLoc.json')) return json({ type: 'FeatureCollection', features: [['bank', 3208, 3220, 2], ['bank', 3092, 3243, 0], ['altar', 3243, 3207, 0], ['mining_site', 3228, 3148, 0], ['transportation', 3047, 3236, 0], ['dungeon', 3168, 3172, 0]].map(([icon, x, y, p]) => ({ type: 'Feature', properties: { providerID: 1, icon, mapID: 0 }, geometry: { type: 'Point', coordinates: [x, y, p] } })) });
  if (u.host === 'maps.runescape.wiki' && u.pathname.endsWith('basemaps.json') && process.env.MOCK_BM404 && u.pathname.includes('2026-11-18_a')) return new Response('nf', { status: 404 });
  if (u.host === 'maps.runescape.wiki' && u.pathname.endsWith('basemaps.json') && process.env.MOCK_BM404 && !u.pathname.includes('2026-11-1')) return new Response('nf', { status: 404 });
  if (u.host === 'maps.runescape.wiki' && u.pathname.startsWith('/rs/') && u.pathname.endsWith('basemaps.json')) return json([{ mapId: -1, name: 'World', bounds: [[0, 0], [6400, 12800]], center: [3232, 3232] }, { mapId: 28, name: 'Gielinor', bounds: [[0, 0], [6400, 6400]], center: [3232, 3232] }]);
  if (u.host === 'maps.runescape.wiki' && u.pathname.endsWith('basemaps.json')) return json([{ mapId: -1, name: 'Full Map', bounds: [[896, 1152], [4288, 12672]], center: [2496, 3328] }, { mapId: 0, name: 'Gielinor Surface', bounds: [[896, 1984], [4096, 4288]], center: [2496, 3328] }, { mapId: 20, name: 'Taverley Underground', bounds: [[2560, 9536], [3072, 10112]], center: [2880, 9800] }, { mapId: 2, name: 'Ardougne Underground', bounds: [[2432, 9536], [2816, 9920]], center: [2575, 9694] }]);
  if (u.host === 'raw.githubusercontent.com' && u.pathname.includes('osrs-dps-calc')) return new Response(__fs.readFileSync(process.env.TICK_DPS_DIR ? `${process.env.TICK_DPS_DIR}/dps-${u.pathname.split('/').pop()}` : new URL('dps-' + u.pathname.split('/').pop(), __FIX)), { status: 200 });
  // Trainingsadvies: in tests altijd de versie uit de repo gebruiken
  if (u.host === 'raw.githubusercontent.com' && u.pathname.includes('/data/training/')) return new Response('nf', { status: 404 });
  if (u.host.endsWith('runescape.wiki') && u.pathname === '/api.php' && u.searchParams.get('action') === 'bucket') return json(__bucket(u));
  if (u.host.endsWith('runescape.wiki') && u.pathname === '/api.php' && u.searchParams.get('prop') === 'wikitext') { const t = u.searchParams.get('page'); return json({ parse: { title: t, wikitext: { '*': __wt[t] || 'Een item.' } } }); }
  if (u.host === 'runescape.wiki' && /\/Strategies(\||$)/.test(String(u.searchParams.get('titles')))) return json({ query: { pages: u.searchParams.get('titles').split('|').map((title) => ({ title, revisions: [{ slots: { main: { content: '{{PvM recommendations|combat = 60|weapon = 50|armour = 50|prayer = 43|protect = melee|slayer_task = [[Black dragons (Slayer assignment)|black dragons]]|potion = super}}' } } }] })) } });
  if (u.host === 'runescape.wiki' && String(u.searchParams.get('titles')).startsWith('Update:')) return json({ query: { pages: __upd.map(([title], i) => ({ title, revisions: [{ slots: { main: { content: `[[File:${title.slice(7)} update header.png|580px]]\n${i ? 'We gave [[Dragon bones]] a fix.' : 'The [[Abyssal whip]] now hits harder. Nature runes too.'}` } } }] })) } });
  if (u.host === 'runescape.wiki' && u.searchParams.get('titles') === 'Module:Questreq/data') return json({ query: { pages: [{ revisions: [{ slots: { main: { content: 'local quests = {\n["Watchtower"] = {},\n["Haunted Mine"] = {},\n["Fishing Contest"] = {},\n["Mourning\'s End Part II"] = {"Watchtower"},\n}' } } }] }] } });
  if (u.host === 'runescape.wiki' && u.searchParams.get('cmtitle') === 'Category:Seasonal quests') return json({ query: { categorymembers: [{ title: 'Great Egg-spectations' }] } });
  if (u.host === 'runescape.wiki' && /^pageimages/.test(u.searchParams.get('prop') || '') && u.searchParams.get('piprop') === 'name') return json({ query: { pages: (u.searchParams.get('titles') || '').split('|').map((t) => ({ title: t, pageimage: t.replace(/ /g, '_') + '.png' })) } });
  if (u.host.endsWith('runescape.wiki') && u.pathname === '/api.php') return json(wiki(u));
  if (u.pathname.includes('m=hiscore/index_lite.ws')) { // RS3CSV
    const names = ['Overall', 'Attack', 'Defence', 'Strength', 'Constitution', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecrafting', 'Hunter', 'Construction', 'Summoning', 'Dungeoneering', 'Divination', 'Invention', 'Archaeology', 'Necromancy'];
    const set = { Attack: [120, 104500000], Strength: [120, 200000000], Defence: [99, 52000000], Constitution: [99, 13100000], Invention: [120, 80700000], Dungeoneering: [120, 200000000], Fishing: [99, 13034500], Mining: [110, 38800000], Necromancy: [104, 21400000] };
    const rows = names.map((n) => n === 'Overall' ? '1,2950,1500000000' : `100,${(set[n] || [85, 3300000])[0]},${(set[n] || [85, 3300000])[1]}`);
    return new Response(rows.join('\n'), { status: 200 });
  }
  if (u.pathname.includes('index_lite.json') && process.env.MOCK_HS_FAIL) return json({ error: 'blocked' }, 403);
  if (u.pathname.includes('index_lite.ws') && u.pathname.includes('oldschool') ) return new Response(Array.from({ length: 25 }, (_, i) => `-1,${i === 0 ? 500 : 20 + i},${i === 0 ? 99999 : 5000 + i}`).join('\n'), { status: 200 });
  if (u.pathname.includes('index_lite.json')) {
    const s = skills.map((n, i) => n === 'Overall' ? { id: 0, name: n, rank: 81234, level: Object.values(lv).reduce((a, b) => a + b, 0), xp: 41730000 } : { id: i, name: n, rank: 100000 + i, level: lv[n], xp: xpOf(lv[n]) });
    return json({ skills: s, activities: [{ id: 1, name: 'Zulrah', rank: 5000, score: 142 }, { id: 2, name: 'Vorkath', rank: 9000, score: 61 }, { id: 4, name: 'Clue Scrolls (all)', rank: 1, score: 87 }, { id: 5, name: 'Clue Scrolls (hard)', rank: 1, score: 40 }, { id: 3, name: 'Barrows Chests', rank: 30000, score: 210 }] });
  }
  if (u.host === 'sync.runescape.wiki' && u.pathname.startsWith('/runescape/')) return json({ username: 'Sensei', timestamp: new Date().toISOString(), quests: { 'Cook\'s Assistant': 2, 'Demon Slayer': 2, 'Waterfall Quest': 2, 'Flashback': 2, 'Plague\'s End': 0 }, levels: { Attack: 40, Strength: 30, Defence: 57, Constitution: 53, Ranged: 57, Prayer: 55, Magic: 5, Summoning: 1 }, ach: ['2','3'], league_tasks: [], im: false });
  if (u.host === 'sync.runescape.wiki') return json({ username: 'Sensei', timestamp: new Date().toISOString(), quests: { "Cook's Assistant": 2, 'Dragon Slayer I': 2, "Heroes' Quest": 2, "Legends' Quest": 0, 'Recipe for Disaster - Another Cook\'s Quest': 2 }, levels: lv, combat_achievements: [0, 1, 574], collection_log: [11920, 12653, 7981] });
  return json({ error: 'not mocked' }, 404);
};
