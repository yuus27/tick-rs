// Wat er per versie nieuw is. Het venster "Wat is er nieuw" toont na een update alles sinds je vorige versie.
// to = waar de knop "Bekijk" naartoe gaat.
export const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';

export const CHANGELOG = [
  { v: '0.59.0', title: 'Eén questlijst die met je meedenkt', items: [
    { icon: 'quest', text: 'Alle quests staan nu in één lijst: wat je nu kunt doen, wat nog één stap weg is, later en gedaan. In RS3 en OSRS.', to: '#/quests' },
    { icon: 'bolt', text: 'Klik op een skill en je ziet alleen quests die daar XP in geven, met de levels die je eraan overhoudt.', to: '#/quests' },
    { icon: 'search', text: 'Klik een quest open: wat je nodig hebt, wat je krijgt en wat hij opent. Zo klik je door naar de quest die je eerst moet doen.', to: '#/quests' },
    { icon: 'route', text: 'Sorteer op beste voor jou, kortste, quest points of de optimal route van de wiki.', to: '#/quests' },
  ] },
  { v: '0.58.0', title: 'Flips in stappen en je watchlist in groepen', items: [
    { icon: 'coins', text: 'Zet een flip klaar en klik hem zelf door: gepland, kopen, verkopen, klaar. Je winst telt pas mee als hij klaar is, en je ziet hoeveel gp er vastzit.', to: '#/ge' },
    { icon: 'star', text: 'Maak eigen groepen voor je watchlist, zoals Snel flippen of Lang vasthouden.', to: '#/ge' },
    { icon: 'check', text: 'Bonds rekenen nu met de 10% die het kost om ze weer tradeable te maken, en zonder GE-tax.', to: '#/ge' },
    { icon: 'sword', text: 'De collection log laat meteen alle drops zien. Wat je van een bodyguard in God Wars krijgt, telt nu ook mee.', to: '#/bosses' },
  ] },
  { v: '0.57.1', title: 'Wat deed ik het laatst?', items: [
    { icon: 'search', text: 'Vraag Ask tick. naar je laatste, eerste of vorige quest, level, boss of drop. Je krijgt ze op volgorde, met de datum erbij.', to: '#/ask' },
    { icon: 'clock', text: 'Ook "wanneer haalde ik 70 Slayer?", "waar was ik gebleven?" en "en daarvoor?" werken nu, in RS3 en OSRS.', to: '#/ask' },
    { icon: 'check', text: 'tick. onthoudt vanaf nu wanneer je een quest of achievement haalt. Jagex geeft die datum niet door.', to: '#/quests' },
  ] },
  { v: '0.57.0', title: 'Old School is nu net zo compleet als RS3', items: [
    { icon: 'home', text: 'Speel je OSRS? Alles heeft nu hetzelfde ontwerp als RS3, met een quest helper, Quest route, trainingsadvies en calculators.', to: '#/' },
    { icon: 'sword', text: 'Boss ladder en Boss prep voor 68 bosses: ben je er klaar voor, welke gear, wat neem je mee en je collection log.', to: '#/bosses' },
    { icon: 'shield', text: 'Gear rekent je DPS uit tegen elke boss en zegt welke upgrade het meeste oplevert voor je geld.', to: '#/gear' },
    { icon: 'star', text: 'Nieuw: Combat Achievements, met wat je nu kunt pakken. En Diaries laat zien welke beloning het dichtst bij is.', to: '#/combat' },
    { icon: 'map', text: 'Plak een OSRS-clue in Clues en je krijgt de plek, het antwoord en de items. Ook het strange device werkt.', to: '#/clues' },
    { icon: 'search', text: 'Ask tick. kent nu ook Old School: je bosses, quests, gear, Slayer masters en de OSRS-wiki.', to: '#/ask' },
  ] },
  { v: '0.56.0', title: 'Sneller, en slimmer als hij het niet weet', items: [
    { icon: 'bolt', text: 'Money making, Play now, Goals, Gear, Overview en vier andere pagina\'s bevroren even bij elk bezoek. Dat is weg: ze openen nu tot 25 keer sneller.', to: '#/money' },
    { icon: 'search', text: 'Ask tick. merkt nu zelf dat zijn antwoord niet over jouw onderwerp gaat, en leest dan de wiki. Vraag maar eens waar je yew trees vindt.', to: '#/ask' },
    { icon: 'star', text: 'Net begonnen? Dan krijg je haalbare stappen, geen flips die je niet kunt betalen, en Gear zegt wat je tot level 40 draagt.', to: '#/play' },
    { icon: 'shield', text: 'Staat je profiel op privé, dan zegt Ask tick. dat hij je quests niet ziet en hoe je dat oplost.', to: '#/ask' },
  ] },
  { v: '0.55.1', title: 'Betere uitleg van de wiki', items: [
    { icon: 'search', text: 'Vraag je hoe iets werkt, dan zie je nu ook hoe je begint, wat je doet en wat het oplevert.', to: '#/ask' },
    { icon: 'star', text: 'Bij vragen als "beste manier om charms te krijgen" krijg je de lijst zelf te zien, in plaats van een inleiding.', to: '#/ask' },
    { icon: 'check', text: 'Twee vragen in een zin beantwoordt Ask tick. nu na elkaar.', to: '#/ask' },
  ] },
  { v: '0.55.0', title: 'Ask tick. leest de wiki', items: [
    { icon: 'search', text: 'Weet Ask tick. iets niet uit je account, dan zoekt hij de goede wiki-pagina, laat hij het stuk zien dat bij je vraag past en noemt hij de bron.', to: '#/ask' },
    { icon: 'spark', text: 'Je kunt doorvragen: "en voor melee?", "en deze week?" of "wanneer druk ik die?".', to: '#/ask' },
    { icon: 'star', text: 'Vraag wat je meeneemt naar een boss, wat je beste food of familiar is, of welke perks je zet.', to: '#/ask' },
    { icon: 'check', text: '"Plan mijn avond" geeft een schema met tijden. En vraag je wat je vandaag haalde, dan noemt hij elke quest bij naam.', to: '#/ask' },
    { icon: 'info', text: 'Klopt een antwoord niet? Klik op "Dit klopt niet". Je vragen blijven op je eigen pc en je kopieert de lijst met een knop.', to: '#/ask' },
  ] },
  { v: '0.54.0', title: 'Ask tick. kent de hele app', items: [
    { icon: 'star', text: 'Vraag "welke skills moet ik gebruiken voor necromancy" en je krijgt je action bar op volgorde, met wat je zelf drukt. Elke ability heeft uitleg.', to: '#/ask' },
    { icon: 'spark', text: 'Ask tick. kent nu elke pagina: je huis, Invention, Archaeology, Slayer-taken, titles, pets, flips, je laatste sessie en hoeveel XP je vandaag haalde.', to: '#/ask' },
    { icon: 'info', text: 'Je kunt ook vragen hoe tick. zelf werkt, zoals "waar zet ik muziek uit", of wat een woord uit de game betekent.', to: '#/ask' },
    { icon: 'check', text: 'Tikfouten, omgedraaide letters en "hey, weet jij ..." ervoor maken bijna niets meer uit.', to: '#/ask' },
  ] },
  { v: '0.53.3', title: 'Vraag het op jouw manier', items: [
    { icon: 'spark', text: 'Ask tick. begrijpt veel meer gewone zinnen, zoals "raad me een quest aan", "ik ga steeds dood bij kerapac" of "wat vind je van mijn account".', to: '#/ask' },
    { icon: 'star', text: 'Vraag naar je goals en je ziet ze allemaal, ook een vermogen, een item om te kopen of je eigen plan.', to: '#/ask' },
    { icon: 'check', text: 'Opgelost: Ask tick. gaf een foutmelding als je wegging en terugkwam terwijl er nog een antwoord stond.', to: '#/ask' },
  ] },
  { v: '0.53.2', title: 'Vragen in de zoekbalk', items: [
    { icon: 'search', text: 'Opgelost: de zoekbalk bovenin snapt nu ook korte vragen, zoals "xp farm necromancy" of "drop table nex". Druk op Enter en je krijgt antwoord in Ask tick.', to: '#/ask' },
    { icon: 'book', text: 'Typ je de naam van een item, boss of quest, dan staat de wiki nog steeds bovenaan.', to: '#/wiki' },
  ] },
  { v: '0.53.1', title: 'Ask tick. snapt je beter', items: [
    { icon: 'spark', text: 'Ask tick. snapt nu korte vragen, tikfouten en afkortingen, zoals "xp farm necromancy", "beste slayer master" of "wgs".', to: '#/ask' },
    { icon: 'map', text: 'Vraag welke lodestones of area tasks je nog mist, en je ziet meteen welke nu al kunnen.', to: '#/ask' },
    { icon: 'book', text: 'Vraag om een quest guide en de stappen staan in het antwoord, met wat je meeneemt.', to: '#/ask' },
    { icon: 'star', text: 'Zeg "zet Necromancy 90 als goal" en je krijgt een knop die dat doet.', to: '#/ask' },
    { icon: 'check', text: 'Opgelost: de droptabel van Arch-Glacor miste de unieke drops en noemde een gemiddelde dat niet klopte.', to: '#/pvm' },
  ] },
  { v: '0.53.0', title: 'Vraag het aan tick.', items: [
    { icon: 'spark', text: 'Ask tick.: vraag alles over je account of RS3 en krijg meteen antwoord, zoals "Kan ik Nex aan?" of "Ik heb 30 minuten". Het werkt zonder AI, op je eigen pc.', to: '#/ask' },
    { icon: 'book', text: 'Naast het antwoord licht een netwerk op van alle skills, quests en bosses. Klik op een punt om ernaar te vragen.', to: '#/ask' },
    { icon: 'check', text: 'Vraag door met "waarom?" en zie waar een antwoord op gebaseerd is.', to: '#/ask' },
    { icon: 'home', text: 'Je kunt ook een vraag stellen op je Overview en in de zoekbalk.', to: '#/' },
  ] },
  { v: '0.52.0', title: 'Alles in dezelfde stijl', items: [
    { icon: 'chart', text: 'GE-terminal is vernieuwd: één item groot in beeld met je winst, de grafiek en alle cijfers. Klik op een rij en dat item komt bovenaan.', to: '#/ge' },
    { icon: 'star', text: 'Skills laat elke skill zien op zijn eigen plek in de game, met je level en hoe je hem nu het beste traint.', to: '#/skills' },
    { icon: 'home', text: 'House planner en Action bars hebben tabbladen. Alles zit er nog in, maar je hoeft veel minder te scrollen.', to: '#/house' },
    { icon: 'spark', text: 'Vraag je Claude of ChatGPT wat je moet doen, dan krijgt hij dezelfde volgorde en dezelfde weg naar je volgende boss als je in tick. ziet.', to: '#/settings' },
    { icon: 'book', text: 'Teksten zijn duidelijker. Market radar legt nu in gewone taal uit wat er met een prijs gebeurt.', to: '#/market' },
    { icon: 'check', text: 'Opgelost: PvM telde maar zes van je verslagen bosses, en Progress telde meer quests dan de Quests-pagina.', to: '#/pvm' },
  ] },
  { v: '0.51.0', title: 'Je weg naar je volgende boss', items: [
    { icon: 'sword', text: 'Je weg naar je volgende boss staat nu op Gear, Money en Skills: wat je koopt, hoe je dat betaalt, wat je daarna traint en of je de boss aankunt.', to: '#/gear' },
    { icon: 'shield', text: 'Gear zet vooraan wat je nu kunt kopen en laat per stuk zien hoeveel het oplevert.', to: '#/gear' },
    { icon: 'coins', text: 'Money begint met dezelfde methode als je Overview, en zegt hoe snel je een upgrade hebt terugverdiend.', to: '#/money' },
    { icon: 'chart', text: 'Skills zegt bovenaan wat je nu het beste kunt trainen, en waarom.', to: '#/skills' },
  ] },
  { v: '0.50.0', title: 'Overal hetzelfde advies', items: [
    { icon: 'spark', text: 'tick. kiest nu op elke pagina dezelfde volgende stap. Hij weegt wat een stap opent, hoelang hij duurt, of hij bij je goals past en hoe jij speelt.', to: '#/' },
    { icon: 'quest', text: 'Quest route heeft een nieuwe volgorde: Beste voor jou. Die telt ook mee welke quests en bosses een quest opent.', to: '#/questroute' },
    { icon: 'sword', text: 'Je volgende boss is er nu een die je echt aankunt. Play now stelt ook geen bosses meer voor die nog te zwaar zijn.', to: '#/bosses' },
    { icon: 'check', text: 'Opgelost: Overview zei soms dat je levels miste voor een quest, terwijl je die levels juist als beloning krijgt.', to: '#/' },
  ] },
  { v: '0.49.1', title: 'Precies weten wanneer je drukt', items: [
    { icon: 'sword', text: 'Action bars zoekt nu de sterkste bar met hooguit drie toetsen. Je kiest zelf hoeveel je wilt drukken, en niets drukken kan ook.', to: '#/bars' },
    { icon: 'clock', text: 'Per toets zie je het exacte moment: wat er op je scherm staat, wanneer je juist wacht, en hoe twee minuten eruitzien.', to: '#/bars' },
    { icon: 'spark', text: 'Threads of Fate en zes andere incantations staan erin. Bij groepen werkt Threads of Fate samen met Death Grasp.', to: '#/bars' },
    { icon: 'shield', text: 'Je bar is veel rustiger. Bescherming staat er alleen nog op als jij erom vraagt.', to: '#/bars' },
  ] },
  { v: '0.49.0', title: 'Zie wat je gear doet', items: [
    { icon: 'sword', text: 'Gear laat de stats van elk stuk zien, met wat je volgende upgrade erbij geeft. Op je personage staat bij elk slot meteen wat het doet.', to: '#/gear' },
    { icon: 'chart', text: 'Onderaan staat je hele set opgeteld. Klik op de volgende tier en je ziet per stat het verschil.', to: '#/gear' },
    { icon: 'check', text: 'Opgelost: Gear en Action bars liepen vast bij sommige crossbows en wands. Arrows, bolts en andere gestapelde items hebben nu ook hun plaatje.', to: '#/gear' },
  ] },
  { v: '0.48.2', title: 'Action bars die echt werken', items: [
    { icon: 'sword', text: 'Het advies voor je action bar is opnieuw opgebouwd voor alle vier de styles. Revolution doet het werk, en je drukt zelf hooguit twee abilities.', to: '#/bars' },
    { icon: 'calc', text: 'tick. rekent niet meer met foutloos drukken. Een toets komt er alleen bij als hij ook loont wanneer je wat laat bent.', to: '#/bars' },
    { icon: 'check', text: 'Je ziet wat meedrukken oplevert en wat het kost als je het vergeet. Bloat staat weer op Revolution, met uitleg waarom.', to: '#/bars' },
  ] },
  { v: '0.48.1', title: 'Je toetsen op de handigste plek', items: [
    { icon: 'bolt', text: 'Action bars laat zien waar elke ability het handigst ligt op je toetsenbord. tick. kijkt naar hoe vaak je hem drukt en houdt WASD vrij als je daarmee je camera beweegt.', to: '#/bars' },
    { icon: 'check', text: 'Bekijk de indeling eerst, neem hem met één klik over, of zet al je toetsen terug naar de standaard.', to: '#/bars' },
  ] },
  { v: '0.48.0', title: 'Je huis wordt compleet', items: [
    { icon: 'map', text: 'House planner heeft een tweede indeling: een kamer per skill. Met je portal in het midden, een menagerie, een tuin en twaalf skilling rooms in het zuiden.', to: '#/house' },
    { icon: 'star', text: 'Je jewellery box stap voor stap, met de materialen om af te vinken en de toetsen die je wilt kennen voor PvM, Skilling en Clue scrolls.', to: '#/house' },
    { icon: 'calc', text: 'Zie hoeveel potions je nodig hebt om je cauldrons te vullen, en wat dat kost.', to: '#/house' },
    { icon: 'check', text: 'Nieuwe checklist voor je portal nexus, je jewellery box en al je andere portals.', to: '#/house' },
  ] },
  { v: '0.47.0', title: 'Je eigen huis, slim ingericht', items: [
    { icon: 'map', text: 'Nieuwe pagina House planner voor RS3. Je ziet op een plattegrond van 48 bij 48 tegels waar alles staat, met je teleports naast je portal en je refill één deur verder.', to: '#/house' },
    { icon: 'target', text: 'Kies PvM, Skilling of Clue scrolls. De meubels, teleports, potions en kosten passen zich aan.', to: '#/house' },
    { icon: 'coins', text: 'Eén boodschappenlijst met live GE-prijzen. Vink af wat er al staat en je ziet wat je nog moet kopen.', to: '#/house' },
    { icon: 'star', text: 'tick. kijkt naar je levels, quests en lodestones. Schuif je Construction omhoog om te zien wat er hierna bij komt.', to: '#/house' },
  ] },
  { v: '0.46.1', title: 'Je adrenaline is weer van jou', items: [
    { icon: 'bolt', text: 'Druk je zelf, dan staat onder Revolution alleen nog wat niets kost. Bloat en alles wat adrenaline kost, druk jij. Zo hou je genoeg over voor je sterkste klappen.', to: '#/bars' },
    { icon: 'sword', text: 'De special van je wapen doet mee. Kies je wapen uit bijna vijftig specials, zoals Death Grasp van je Death guard.', to: '#/bars' },
    { icon: 'shield', text: 'Je bar is nu compleet: een eigen rij voor bescherming, met toetsen en wanneer je ze drukt.', to: '#/bars' },
    { icon: 'target', text: 'Staat een ability niet op je bar, dan zie je wat hij scheelt. Wil je hem toch, dan zet je hem erop en rekent tick. er omheen.', to: '#/bars' },
  ] },
  { v: '0.46.0', title: 'Al je abilities, twee sterke bars', items: [
    { icon: 'bolt', text: 'Op Action bars staan nu alle abilities van je style, met Constitution en Defence erbij. Zet aan wat je hebt en uit wat je niet hebt.', to: '#/bars' },
    { icon: 'target', text: 'tick. zoekt daar zelf de twee sterkste bars bij: één voor single target en één voor AoE. Hij rekent met de damage, kosten en cooldowns van de wiki.', to: '#/bars' },
    { icon: 'sword', text: 'Je ziet per bar hoeveel het scheelt als je een paar abilities zelf drukt, en wanneer Revolution het net zo goed doet.', to: '#/bars' },
    { icon: 'shield', text: 'Ook nieuw: welke Defence en Constitution abilities je klaarzet voor als het misgaat.', to: '#/bars' },
  ] },
  { v: '0.45.0', title: 'Action bars die je snapt', items: [
    { icon: 'bolt', text: 'Nieuwe pagina Action bars voor Necromancy, Melee, Ranged en Magic. tick. kijkt naar je level en laat zien wat Revolution voor je doet en welke paar abilities je zelf drukt.', to: '#/bars' },
    { icon: 'sword', text: 'Kijk een gevecht af of speel het zelf: je bar licht op als het moment daar is. Zo oefen je het ritme voordat je een boss in gaat.', to: '#/bars' },
    { icon: 'check', text: 'Kies je eigen toetsen op het toetsenbord. Beweeg je de camera met WASD, dan blijven die toetsen vrij.', to: '#/bars' },
    { icon: 'star', text: 'Klik aan welke codexes en talents je hebt, en je bar past zich aan. Je levels, quests en wapens uit Gear vult tick. zelf in, en je ziet welke codex je hierna het best kunt halen.', to: '#/bars' },
    { icon: 'target', text: 'Kies of je tegen één monster vecht of tegen een groep. Daar horen andere abilities bij.', to: '#/bars' },
    { icon: 'spark', text: 'Een klein spiekbriefje boven je game zegt wanneer je welke toets drukt. Het leest je scherm niet mee.', to: '#/bars' },
    { icon: 'star', text: 'Achievements tonen geen vreemde codes meer in hun beschrijving.' },
  ] },
  { v: '0.44.0', title: 'Pc en telefoon werken samen', items: [
    { icon: 'shield', text: 'Heb je tick. op je pc en je telefoon tegelijk open? Dan raakt er niets meer kwijt. Wat je op allebei verandert, wordt samengevoegd.' },
    { icon: 'bolt', text: 'Een goal, vinkje of sessie van het ene apparaat staat meteen op het andere, zonder herladen.' },
    { icon: 'bank', text: 'Lukt opslaan even niet, dan zie je dat. tick. blijft het proberen tot alles bewaard is.' },
  ] },
  { v: '0.43.0', title: 'tick. start veel sneller', items: [
    { icon: 'bolt', text: 'tick. haalt bij het starten veel minder data op. Vooral op je telefoon staat alles eerder op je scherm.' },
    { icon: 'star', text: 'Plaatjes zijn een stuk kleiner en blijven scherp. De eerste keer maakt tick. ze even klaar, daarna staan ze er meteen.' },
    { icon: 'shield', text: 'tick. gebruikt minder geheugen als hij lang openstaat, en de onderdelen die wiki-pagina\'s veilig tonen zijn bijgewerkt.' },
  ] },
  { v: '0.42.0', title: 'Een nieuw logo', items: [
    { icon: 'star', text: 'tick. heeft een nieuw logo: een vinkje van geslepen goud, en blauw als je RS3 speelt. Je ziet het in de app, op je bureaublad en in je taakbalk.' },
    { icon: 'spark', text: 'De installer is helemaal nieuw. Eén klik op Installeer, de lichtjes op het pad laten zien hoe ver hij is, en je opent tick. meteen.' },
    { icon: 'shield', text: 'Herlaadde je tick. precies tijdens het opstarten, dan kon je naam en instellingen leeg raken. Dat kan niet meer gebeuren.' },
  ] },
  { v: '0.41.1', title: 'tick. start weer', items: [
    { icon: 'shield', text: 'Versie 0.41.0 kon op je pc niet starten. Dat is opgelost. Gaat er ooit weer iets mis bij het starten, dan haalt tick. zelf een nieuwere versie op.' },
  ] },
  { v: '0.41.0', title: 'tick. weet wat jij kunt', items: [
    { icon: 'sword', text: 'De bossladder laat alleen vooraan zien wat jij echt aankunt. tick. vergelijkt je levels, gear, Prayer, quests en life points met het advies van de wiki, en zegt welke training je volgende boss opent.', to: '#/bosses' },
    { icon: 'spark', text: 'Op je Overview staat een plan voor vandaag: een lodestone, een quest, geld verdienen en je volgende boss, met bij elke stap waarom hij bij jou past.', to: '#/' },
    { icon: 'coins', text: 'Money making rekent met wat je echt overhoudt: je cash, de buy limit en wat er het laatste uur op de GE is verkocht.', to: '#/money' },
    { icon: 'map', text: 'Nieuwe pagina Lodestones: welke je nu kunt halen en hoe je er komt. Met WikiSync ziet tick. zelf welke je al hebt. City of Um staat er nu ook bij.', to: '#/lodestones' },
    { icon: 'shield', text: 'Gear zegt het eerlijk als je niets hoeft te kopen, en hoeveel van je cash een upgrade kost.', to: '#/gear' },
    { icon: 'chart', text: "Je levels lopen mee met je Adventurer's Log, dus vaak al voordat je uitlogt. Automatische sessies wachten tot een uur op je XP, en lege sessies bewaart tick. niet meer.", to: '#/sessions' },
    { icon: 'bank', text: 'Je bank invullen telt niet meer als winst. Wealth laat apart zien wat je hebt verdiend.', to: '#/wealth' },
    { icon: 'chat', text: 'Claude en ChatGPT gebruiken hetzelfde oordeel: ze stellen geen boss meer voor die je niet aankunt, en geen item dat je al hebt.', to: '#/tools' },
  ] },
  { v: '0.40.0', title: 'Blijf waar je bent', items: [
    { icon: 'map', text: '"Toon op kaart" opent nu een kleine kaart op de pagina waar je bent, met de dichtstbijzijnde lodestone erbij. Dat werkt ook bij "Show on map" op wiki-pagina\'s.' },
    { icon: 'check', text: 'Ga je een pagina terug, dan kom je weer uit waar je was. Je filter, tab en zoekopdracht staan er op de meeste pagina\'s ook nog.' },
  ] },
  { v: '0.39.1', title: 'Zo kom je bij elke boss', items: [
    { icon: 'route', text: 'Bij elke boss staat nu stap voor stap hoe je er komt, met snellere teleports en wat je daarvoor nodig hebt. Bij Jad, de God Wars Dungeon en veel andere bosses ontbrak dat.', to: '#/bosses/jad' },
    { icon: 'map', text: "Hermod staat nu op de goede plek: Rasial's Citadel, via de City of Um." },
  ] },
  { v: '0.39.0', title: 'tick. spreekt nu Engels', items: [
    { icon: 'chat', text: 'De hele app is er nu ook in het Engels. Wisselen kan wanneer je wilt, bij Settings onder Uiterlijk. Voor jou verandert er niets zolang je Nederlands laat staan.', to: '#/settings' },
    { icon: 'spark', text: 'Wie tick. voor het eerst opent, vult alleen een naam in en ziet daarna meteen een quest, een boss en een skill die bij het account passen.' },
    { icon: 'star', text: 'Net begonnen met RuneScape en nog niet in de hiscores? Dan begin je gewoon zonder account, met dingen die iedereen vanaf level 1 kan.' },
    { icon: 'bank', text: 'Je bank tellen kan nu ook al tijdens de eerste start, met een screenshot van je wealth evaluator.', to: '#/wealth' },
  ] },
  { v: '0.38.5', title: 'Je bank, je training en je goals', items: [
    { icon: 'bank', text: 'Je hele bank staat nu in Wealth. Plak een screenshot van de wealth evaluator uit RS3, en tick. leest de bedragen. Dat gebeurt op je eigen pc.', to: '#/wealth' },
    { icon: 'chart', text: 'Zet je duurste items apart. tick. legt ze steeds naast de GE en laat zien wat er veranderde. Jij kiest hoe vaak, van elk uur tot één keer per dag.', to: '#/wealth' },
    { icon: 'calc', text: 'Calculators werkt nu voor alle 29 skills. Vul in "Ik wil naar 99 Prayer" en je ziet wat het kost, hoelang het duurt en of je het kunt betalen.', to: '#/tools' },
    { icon: 'bolt', text: 'Elke skillpagina laat zien waar je nu moet zijn, wat je meeneemt en wanneer er iets beters komt. Dat past ook in een klein venster boven je game.', to: '#/skills' },
    { icon: 'target', text: 'Nog geen goals? tick. stelt er drie voor die bij je account passen: voor vandaag, voor binnenkort en voor de lange adem.', to: '#/goals' },
    { icon: 'star', text: 'Het kleine venster van de quest helper laat nu ook achievements zien die je onderweg kunt meepakken.', to: '#/quests' },
    { icon: 'clock', text: 'Progress begint niet meer leeg. Zonder metingen zie je wat je op je laatste speeldag deed en hoe ver je in totaal bent.', to: '#/progress' },
    { icon: 'book', text: 'De wiki opent met de pagina\'s die je nu nodig hebt: je volgende quest, je volgende boss en wat je traint.', to: '#/wiki' },
  ] },
  { v: '0.38.0', title: 'Op weg naar je comp cape', items: [
    { icon: 'star', text: 'Comp cape is een nieuwe pagina. Je ziet precies wat je nog mist, bij welke bosses je bijna een achievement hebt en welke boss pets nog ontbreken.', to: '#/cape' },
    { icon: 'check', text: 'Nog lang niet zover? Dan staat er een doel dat dichterbij ligt en meetelt voor de cape, zoals de beginner taken van Lumbridge.', to: '#/cape' },
    { icon: 'quest', text: 'De quest helper laat zien welke achievements je onderweg meteen kunt meepakken, en wat er na je quest is vrijgekomen.', to: '#/quests' },
    { icon: 'clock', text: 'Zeg bij Quest route hoeveel tijd je hebt, van een half uur tot een hele dag. tick. zoekt de quests erbij en laat zien hoeveel levels dat oplevert.', to: '#/questroute' },
    { icon: 'map', text: 'Archaeology is vernieuwd. Kies een dig site, zie wat je daar opgraaft en restaureert, en klik je collecties compleet.', to: '#/archaeology' },
    { icon: 'calc', text: 'Vul bij Invention in hoeveel components je nodig hebt. Je krijgt een boodschappenlijst die rekening houdt met de GE-limiet.', to: '#/invention' },
    { icon: 'chart', text: 'Op Overview zie je nu ook hoe dichtbij je cape is en welke boss achievement bijna binnen is.', to: '#/' },
    { icon: 'shield', text: 'Staat je profiel op privé? Kies een zware quest die je hebt gedaan, en tick. vinkt alles wat je daarvoor nodig had mee af.', to: '#/quests' },
  ] },
  { v: '0.37.2', title: 'Klopt hier iets niet?', items: [
    { icon: 'chat', text: 'Onderaan elke pagina staat nu "Klopt hier iets niet?". Je krijgt een kant-en-klaar bericht met wat tick. dacht en waar dat vandaan komt. In de desktop-app kun je ook een screenshot kopiëren.' },
    { icon: 'shield', text: 'Er wordt niets vanzelf verstuurd. Je RSN gaat alleen mee in het bericht als je dat aanzet, en op pagina\'s met je vermogen blijft de inhoud eruit.' },
    { icon: 'check', text: 'Elke update wordt nu getest met zeven soorten accounts, van een nieuwe speler tot maxed. Zo vallen fouten op voordat jij ze ziet.' },
  ] },
  { v: '0.37.1', title: 'tick. kent nu je hele account', items: [
    { icon: 'sword', text: 'De Boss ladder leest nu ook je achievements. Zo weet tick. welke bosses je ooit hebt verslagen en hoe vaak minstens, ook als dat jaren geleden was.', to: '#/bosses' },
    { icon: 'quest', text: 'Quests komen nu uit WikiSync en de Adventurer\'s Log samen. Een nieuwe quest die WikiSync nog niet kent, staat dus niet meer ten onrechte open.', to: '#/quests' },
    { icon: 'check', text: 'Quests die Jagex uit de game heeft gehaald, zoals Doric\'s Quest, tellen niet meer mee. Heb je alles gedaan, dan zegt tick. dat ook.', to: '#/quests' },
    { icon: 'star', text: 'Boss pets, volle collection logs en een aantal titles vinkt tick. zelf af op basis van je achievements. Had je een log al vol, dan vink je dat met "Ik heb alles" in één keer af.', to: '#/bosses/collection' },
  ] },
  { v: '0.37.0', title: 'Quest helper voor alle quests', items: [
    { icon: 'quest', text: 'Elke RS3-quest met een quick guide heeft nu een quest helper. Je ziet één stap tegelijk, met wie je zoekt, waar dat is en welke chatkeuzes je maakt.', to: '#/quests' },
    { icon: 'book', text: 'Liever alles op één pagina? "Hele quest" toont alle stappen onder elkaar. Je vinkt ze daar af en opent elke stap met één klik.', to: '#/quests' },
    { icon: 'spark', text: 'Met "Klein venster" blijft je stap boven je game staan. Vink je daar iets af, dan loopt het grote scherm mee.', to: '#/quests' },
    { icon: 'check', text: 'Voor je begint zie je of je alles hebt: levels, quests, items en de vijanden die je tegenkomt. Stop je halverwege, dan ga je later verder waar je was.', to: '#/quests' },
  ] },
  { v: '0.36.1', title: 'Gear heeft nu alle slots', items: [
    { icon: 'shield', text: 'Gear in RS3 toont nu ook je necklace, ring, pocket, sigil en ammo. Klik op een leeg slot en kies wat je draagt, dan rekent tick. je volgende stap vanaf dat item.', to: '#/gear' },
    { icon: 'check', text: 'Ook je wapen en armour kun je nu zelf kiezen, met "Ik draag iets anders".', to: '#/gear' },
    { icon: 'star', text: 'Gear liet soms een skill cape zien die je nog niet kunt dragen. tick. leest de eisen van capes nu goed. Wapens die alleen in Daemonheim werken, raadt Gear niet meer aan.', to: '#/gear' },
  ] },
  { v: '0.36.0', title: 'tick. beweegt met je mee, en alle bosses staan erin', items: [
    { icon: 'spark', text: 'In RS3 volgt je startscherm wat je doet. Versla je een boss, dan telt hij je kills. Train je een skill, dan zie je je levels oplopen. Je hoeft niets in te vullen.', to: '#/' },
    { icon: 'star', text: 'Een nieuw level laat meteen zien wat je ermee kunt: een quest, een boss, een Slayer task of een nieuwe tier. Komt er niets vrij, dan zegt tick. dat ook, met het level waarop het wel zover is.', to: '#/' },
    { icon: 'clock', text: 'Sluit je de game, dan staat je verslag klaar. Speelde je vaker op een avond, dan krijg je ook je hele avond. Je kunt het bewaren als plaatje.', to: '#/' },
    { icon: 'target', text: 'Je goals ordenen zichzelf: waar je mee bezig bent staat bovenaan, de rest ligt even stil. Ga je hard in een skill zonder goal, dan stelt tick. er een voor.', to: '#/' },
    { icon: 'sword', text: 'De Boss ladder heeft nu 62 bosses in plaats van 31, met Ivar, de Giant Mimic, de Barrows, alle elite dungeons en de raids. Ze staan in de tiers van de wiki.', to: '#/bosses' },
    { icon: 'check', text: "Sommige bosses, zoals Ivar en de Barrows, schrijven geen kills in je Adventurer's Log. Een drop telt nu ook als bewijs dat je ze hebt verslagen.", to: '#/pvm' },
    { icon: 'calc', text: 'De GE-tax in RS3 staat voor nieuwe gebruikers standaard op 2%. Heb je zelf iets ingesteld, dan blijft dat zo.', to: '#/settings' },
  ] },
  { v: '0.35.0', title: 'Unlocks, Clues, Achievements en Instellingen opnieuw gemaakt', items: [
    { icon: 'spark', text: 'Unlock radar en Pathway zijn nu één pagina: Unlocks. Schuif een level omhoog en zie welke quests, bosses en money-methodes er vrijkomen. Je stappenplan staat eronder, en voor ironmen bovenaan.', to: '#/radar' },
    { icon: 'map', text: 'Clues begint nu met één vraag: wat staat er op je scroll? Plak de tekst en je ziet de plek op de kaart. Voor een kaart, kompas of scan zit er een knop onder.', to: '#/clues' },
    { icon: 'check', text: 'Achievements geeft je een rondje per plek, met alleen wat je nu al kunt halen. Daaronder zie je wat er na een paar levels bij komt. De volledige lijst staat achter een knop.', to: '#/diaries' },
    { icon: 'calc', text: 'Instellingen heeft nu zeven groepen in plaats van één lange pagina. Onder elke groep staat wat er aan staat, en je kunt zoeken.', to: '#/settings' },
  ] },
  { v: '0.34.0', title: 'Money making, Wealth en skill guides opnieuw gemaakt', items: [
    { icon: 'coins', text: 'Money making laat groot zien wat een methode per uur oplevert, en hoe lang het duurt tot je volgende GP-goal. Kies hoeveel aandacht je hebt, van een film erbij tot vol erin.', to: '#/money' },
    { icon: 'bank', text: 'Wealth is nu één bedrag, met wat er de laatste week bijkwam en je weg naar het volgende doel. Je items staan eronder met plaatjes.', to: '#/wealth' },
    { icon: 'route', text: 'Een skill guide begint nu met één keuze voor jouw level: waar je heen moet, hoeveel XP per uur en wat je mist. Daaronder zie je je weg naar boven. De volledige gids van de wiki staat er nog.', to: '#/skills/Necromancy' },
  ] },
  { v: '0.33.0', title: 'Gear, PvM en Quests opnieuw gemaakt', items: [
    { icon: 'shield', text: 'Gear laat nu een personage zien met je set aan. Klik op een stuk en je ziet de volgende stap, wat die kost en wat je mist. De hele volgende tier zet je met één klik als goal.', to: '#/gear' },
    { icon: 'check', text: 'Heb je een stuk al? Klik op "Dit heb ik", dan rekent Gear daarmee. Boss prep gebruikt dezelfde lijst.', to: '#/gear' },
    { icon: 'sword', text: 'PvM is nu een zaal met de bosses die je versloeg: hoe groter, hoe vaker. Je volgende boss staat er als silhouet bij, met wat je nog mist.', to: '#/pvm' },
    { icon: 'quest', text: 'Quests opent met beelden in de beste volgorde voor jou, met de levels die je krijgt. Je kunt ook kiezen voor korte quests, of voor quests die je dichter bij je volgende boss brengen. De lijst staat er nog.', to: '#/quests' },
  ] },
  { v: '0.32.0', title: 'Goals, Play now en Progress opnieuw gemaakt', items: [
    { icon: 'target', text: 'Goals is nu een muur van beelden. Hoe dichter je bij een goal komt, hoe meer kleur het beeld krijgt. Klik op een beeld voor wat je nog mist en je volgende stap.', to: '#/goals' },
    { icon: 'sword', text: 'Een nieuw goal kies je met plaatjes: een skill, boss, quest, bedrag of je eigen plan.', to: '#/goals' },
    { icon: 'clock', text: 'Play now laat je speeltijd zien als filmstrook: hoe breder het beeld, hoe langer het duurt. Je wisselt per beeld, en je ziet wat de avond oplevert.', to: '#/play' },
    { icon: 'chart', text: 'Progress begint nu met de conclusie, zoals "Dit werd je Slayer-week". Daaronder je dagen en de skills waar je tijd in ging. De rest staat bij Meer cijfers.', to: '#/progress' },
  ] },
  { v: '0.31.0', title: 'Wrapped, Sessions en Titles opnieuw gemaakt', items: [
    { icon: 'spark', text: 'Wrapped is nu een verhaal over jouw jaar: je XP, je skill, je topdag, wanneer je speelt, je quests en bosses, en welk type speler je bent.', to: '#/wrapped' },
    { icon: 'star', text: 'Aan het eind maak je er een poster van: staand, vierkant of liggend, met de plek die jij kiest. Je naam staat er alleen op als je dat aanzet.', to: '#/wrapped' },
    { icon: 'clock', text: 'Sessions is nu een logboek. Elke sessie heeft een naam, een plek en een tijdlijn met je levels, quests en kills. Eronder zie je per dag hoe laat je speelde.', to: '#/sessions' },
    { icon: 'sword', text: 'Titles is nu een kleedkamer: klik op een title en je ziet hem meteen groot op je naam. De volgende titles zie je als quest, zonder muur van tekst.', to: '#/titles' },
    { icon: 'check', text: 'tick. bewaart nu veel meer van je log en je sessies, zodat je jaaroverzicht compleet blijft.', to: '#/wrapped' },
  ] },
  { v: '0.30.0', title: 'Een Overview die met je meebeweegt', items: [
    { icon: 'spark', text: 'De titel kiest nu wat op dit moment belangrijk is: verder waar je bleef, een level dat dichtbij is, je volgende quest of boss, of een update die jouw goals raakt. De reden staat er altijd bij.', to: '#/' },
    { icon: 'target', text: 'Vier ideeën om uit te kiezen. Geen zin? Klik op "Niet vandaag" en er komt iets anders.', to: '#/' },
    { icon: 'map', text: 'De app neemt de sfeer over van wat je doet: elke skill, boss en quest heeft zijn eigen plek en kleur.', to: '#/bosses/graardor' },
    { icon: 'star', text: 'Dag en nacht op je eigen klok, en zeven seizoenen: van kerst en vuurwerk met oud en nieuw tot zomer en Halloween. Liever rustig? Zet het uit bij Sfeer in Instellingen.', to: '#/settings' },
    { icon: 'chart', text: 'Nieuw: "Sinds je vorige bezoek". En is je week nog leeg, dan laat Progress je laatste actieve week zien.', to: '#/progress' },
  ] },
  { v: '0.29.1', title: 'Een beter gear-voorstel', items: [
    { icon: 'shield', text: 'Weet tick. nog niet welke gear je hebt, dan stelt Boss prep nu één complete set voor in plaats van losse stukken. Heb je al een paar stukken, dan vult hij die set aan.', to: '#/bosses' },
    { icon: 'check', text: 'Gear die alleen in Daemonheim werkt en Golden- en Forsaken-varianten staan niet meer in de keuzelijst.' },
  ] },
  { v: '0.29.0', title: 'Ben je klaar voor die boss?', items: [
    { icon: 'sword', text: 'Elke boss heeft nu een Boss prep: tick. kijkt naar je levels, prayer, quests en gear en zegt of je er klaar voor bent. Voor Melee, Ranged, Magic en Necromancy.', to: '#/bosses' },
    { icon: 'shield', text: 'Vink af welke gear je hebt. Je ziet dan wat je draagt, wat je mist en welke drops voor jou een upgrade zijn, met de vraag of kopen of farmen sneller is.', to: '#/bosses/graardor' },
    { icon: 'target', text: 'Nog niet klaar? Dan zie je wat je moet trainen en welke boss je tot die tijd wel aankunt.', to: '#/bosses' },
    { icon: 'star', text: 'Nieuw: je boss collection. Alle drops en pets van 31 bosses op één plek, met de kans per kill. Drops uit je Adventurer\'s Log vinkt tick. zelf af.', to: '#/bosses/collection' },
    { icon: 'chat', text: 'Vraag je AI "ben ik klaar voor K\'ril?" en hij kijkt met dezelfde gegevens mee.', to: '#/settings' },
  ] },
  { v: '0.28.0', title: 'Je AI weet nu alles wat tick. weet', items: [
    { icon: 'chat', text: 'Vraag Claude of ChatGPT "wat zal ik doen?". Je AI krijgt in één keer je volgende quest, boss, goal, skillplek en geldmethode.', to: '#/settings' },
    { icon: 'sword', text: 'Je AI kent nu ook je Boss ladder, Quest route, Titles, Patch impact en de plekken om te skillen, met de lodestone die het dichtst bij is.', to: '#/bosses' },
    { icon: 'check', text: 'Je AI kan bosses, titles en stappen van een goal afvinken, en items van je watchlist halen. Dat valt onder de rechten die je al had: staat Pathway, Goals of Watchlist aan, dan mag dit nu ook. Alles is terug te draaien.', to: '#/settings' },
    { icon: 'spark', text: 'De koppeling gebruikt minder tokens: de uitleg is een kwart korter, terwijl er tien tools bij zijn gekomen.' },
  ] },
  { v: '0.27.0', title: 'De nieuwe kaart', items: [
    { icon: 'map', text: 'De kaart is helemaal nieuw. Onderin kies je wat je wilt zien: For you, Quests, Bosses, Skilling, Travel of Everything.', to: '#/map' },
    { icon: 'quest', text: 'Je quest route staat nu op de kaart: genummerd, met de lodestone die het dichtst bij is.', to: '#/map?lens=quests' },
    { icon: 'target', text: 'Waar vind je runite, yews of wisps? Kies een skill en tick. toont de plekken met de kortste weg.', to: '#/map?lens=skilling' },
    { icon: 'sword', text: 'Bosses, quests, skill guides en dig sites laten op hun eigen pagina zien hoe je er komt.', to: '#/bosses/mole' },
    { icon: 'spark', text: 'Het nieuwe ontwerp is nu standaard. Liever het oude? Zet Legacy layout aan bij Instellingen.', to: '#/settings' },
  ] },
  {
    v: '0.26.0',
    title: 'Boss ladder, Patch impact en Titles',
    items: [
      { icon: 'sword', text: 'Boss ladder (RS3): 31 bosses op een rij, welke jij aankunt, wat je nog mist en wat een kill gemiddeld oplevert. Elke boss heeft een eigen pagina met drops, kansen en eisen.', to: '#/bosses' },
      { icon: 'chart', text: 'Patch impact (RS3): zie per game-update wat er met de prijs van jouw items gebeurde, en welke items de update zelf noemt.', to: '#/patch' },
      { icon: 'star', text: 'Titles (RS3): je naam in de echte titelkleuren, en welke quest je volgende titles oplevert.', to: '#/titles' },
      { icon: 'spark', text: 'Nieuw ontwerp (preview): Wealth, Goals, Quests, Sessions en Progress zijn omgebouwd, en de andere pagina\'s kregen dezelfde rustige stijl.' },
      { icon: 'check', text: 'Gametermen zijn nu Engels, zoals in de game zelf: Wealth, Goals, Progress, Money making, Buy, Sell en Margin. De uitleg blijft Nederlands.' },
    ],
  },
  {
    v: '0.25.2',
    title: 'Niets meer achter de vensterknoppen',
    items: [
      { icon: 'check', text: 'Nieuw ontwerp (preview): de knoppen rechtsboven vallen niet meer achter de vensterknoppen van Windows, en je kunt het venster weer aan de bovenbalk verslepen.' },
      { icon: 'check', text: 'Oude ontwerp: de sluitknop van het zijpaneel en de bovenbalk op smalle vensters blijven nu ook vrij.' },
    ],
  },
  {
    v: '0.25.1',
    title: 'Een plek voor elke skill',
    items: [
      { icon: 'spark', text: 'Nieuw ontwerp (preview): het beeld van Vandaag volgt in RS3 de skill waar je mee bezig bent. Alle 29 skills hebben een eigen plek in Gielinor met eigen kleuren. Liever een vaste plek? Die kies je in Instellingen.', to: '#/settings' },
      { icon: 'star', text: 'Wrapped gebruikt in RS3 nu de plek van de skill waar je dat jaar de meeste XP in haalde.', to: '#/wrapped' },
    ],
  },
  {
    v: '0.25.0',
    title: 'Probeer het nieuwe ontwerp',
    items: [
      { icon: 'spark', text: 'Preview van een nieuw ontwerp: elk deel van tick. is een plek in Gielinor, met de navigatie bovenin. Zet het aan met de knop onderin de zijbalk of via Instellingen. Je data verandert niet en je kunt altijd terug.', to: '#/settings' },
      { icon: 'skills', text: 'In de preview: een vernieuwd Overzicht, je skills als skyline en een GE-terminal met het gekozen item naast de tabel. De andere pagina\'s hebben de nieuwe stijl.' },
    ],
  },
  {
    v: '0.24.0',
    title: 'Quest-route en Wrapped',
    items: [
      { icon: 'route', text: 'Quest-route (RS3): welke quest je nu het beste kunt doen en wat daarna komt, berekend uit je eigen levels, quests en quest points. Kies zelf: zwakste skills eerst, kortste eerst of meeste quest points.', to: '#/questroute' },
      { icon: 'spark', text: 'Wrapped: je jaar in Gielinor, gemaakt van je tick.-sessies. Bewaar hem als afbeelding om te delen; je naam staat er niet op.', to: '#/wrapped' },
    ],
  },
  {
    v: '0.23.0',
    title: 'Vraag AI: ook met ChatGPT',
    items: [
      { icon: 'chat', text: 'De knop Vraag AI (Ctrl+J) opent je vraag nu ook in ChatGPT: in de ChatGPT-desktopapp met Codex (met de tick-tools, via dezelfde AI-koppeling) of op chatgpt.com. tick. onthoudt welke app je kiest.', to: '#/settings' },
      { icon: 'spark', text: 'Alle vraag-knoppen (skill guides, quests, GE, doelen, gear, Necromancy, Slayer en meer) werken met Claude en ChatGPT.' },
    ],
  },
  {
    v: '0.22.0',
    title: 'Een clue-hulp die echt helpt',
    items: [
      { icon: 'map', text: 'Clue-hulp per soort clue: vul bij coördinaten gewoon de graden en minuten in (of plak de tekst van je scroll) en zie meteen waar je moet graven, ook als de plek niet in de wiki-lijst staat.', to: '#/clues' },
      { icon: 'map', text: 'Kaart-clues: kies uit de plaatjes van alle 25 kaarten de kaart die op de jouwe lijkt.', to: '#/clues' },
      { icon: 'route', text: 'Kompas (elite en master): kies je lodestone, zet de naald zoals de pijl in de game, en tick. tekent de lijn op de kaart. Na twee of drie metingen weet je waar je moet zijn.', to: '#/clues' },
      { icon: 'spark', text: 'Scans: kies het gebied van je scroll, klik waar je stond en vul in wat de orb zei. tick. houdt alleen de plekken over die passen.', to: '#/clues' },
    ],
  },
  {
    v: '0.21.2',
    title: 'Combat level klopt weer',
    items: [
      { icon: 'sword', text: 'Je RS3 combat level telde Necromancy niet mee als aanvalsstijl, waardoor tick. te laag uitkwam (bijv. 80 in plaats van 91). Nu volgt tick. de formule van de wiki, net als in-game.' },
    ],
  },
  {
    v: '0.21.1',
    title: 'Slayer: Morytania is geen eis meer',
    items: [
      { icon: 'sword', text: 'Slayer-taken in Morytania (zoals bloodvelds en aberrant spectres) stonden op slot zonder Priest in Peril. Die quest is al sinds 2012 niet meer nodig: zonder de quest kill je één keer de ghoul onder Paterdomus. tick. telt deze taken nu gewoon mee.', to: '#/pvm' },
    ],
  },
  {
    v: '0.21.0',
    title: 'Doelen met een plan, Necromancy en Slayer',
    items: [
      { icon: 'check', text: 'Gehaalde doelen (skill, quest, GP en plannen) vinkt tick. vanzelf af, met een melding "Doel behaald". Ze staan daarna onder Behaald, niet meer tussen je open doelen. Zelf afvinken, heropenen en verwijderen (met ongedaan maken) kan ook.', to: '#/goals' },
      { icon: 'steps', text: 'Doelen met een plan: een checklist met materialen, aantallen en wat ze kosten, zoals "Tier 60-deathwarden-robes". Levels in je plan vinkt tick. zelf af. De route uit Kosten per XP kun je als plan opslaan.', to: '#/goals' },
      { icon: 'spark', text: 'De AI kan een doel afvinken of verwijderen (allebei ongedaan te maken) en een doel met plan aanmaken.' },
      { icon: 'lock', text: 'AI-koppeling: kies per onderwerp wat de AI mag wijzigen (doelen, watchlist, stappenplan, pins, flips, cash, sessies). Het AI-logboek toont elke wijziging met een knop om hem terug te draaien.', to: '#/settings' },
      { icon: 'refresh', text: 'Back-up importeren werkt nu met .db én de oude .json-export, en tick. maakt eerst een kopie van nu. Op je telefoon zeggen instellingen die alleen op de pc kunnen dat ook duidelijk.', to: '#/settings' },
      { icon: 'chart', text: 'Progressie telt per dag eerlijker: stond tick. een tijd uit, dan verdeelt het bij RS3 je XP over de dagen met de level-ups uit je Adventurer\'s Log. Wat niet te plaatsen is, krijgt de melding "inclusief inhaal-synchronisatie" en telt niet als record.', to: '#/progress' },
      { icon: 'shield', text: 'Necromancy-uitrusting (Gear → Necromancy): Kili\'s robes en wapens per tier, met je volgende stap, wat je nog mist (levels, Kili-taak, quest, zelf gemaakt) en wat upgraden of kopen kost.', to: '#/gear' },
      { icon: 'coins', text: 'Ghostly ink-calculator op de Money-pagina: winst en XP per uur per inktsoort, hoeveel de koop-limiet van necroplasm toelaat, en een timer die meldt wanneer je koop-limiet weer vrij is.', to: '#/money' },
      { icon: 'sword', text: 'Slayer-taken vergelijken (PvM): de kans op elke taak bij je Slayer master (standaard Chaeldar), gemiddelde XP per taak en welke taken je het best blokkeert of overslaat.', to: '#/pvm' },
    ],
  },
  {
    v: '0.20.0',
    title: 'Vraag Claude',
    items: [
      { icon: 'chat', text: 'Vraag Claude: met de knop bovenin (of Ctrl+J) stel je Claude een vraag over de pagina waar je bent, met de context er al bij. Kleine knoppen bij skill guides, quests, GE-items, doelen, gear-slots en Progressie geven een voorgestelde vraag. Je ziet de vraag eerst en verstuurt hem zelf.' },
      { icon: 'user', text: 'Je eigen coachprofiel: vaste instructies die bovenaan elke vraag aan Claude komen. Aan te passen in Instellingen → Claude.', to: '#/settings' },
      { icon: 'chart', text: 'GE-terminal: een badge laat zien of een prijs te vertrouwen is (omgekeerde spread, bijna geen handel, oude prijs of een enorme spread), met de realistische verkoopprijs na tax. Onbetrouwbare items staan niet meer bij de beste flips.', to: '#/ge' },
      { icon: 'calc', text: 'Kosten per XP is realistischer: producten tellen tegen wat je echt krijgt, methodes met een onbetrouwbare prijs doen niet mee in de route, en wat bijna niemand koopt telt tegen high alch. Smithing heeft een forging-plan uit de levellingtabellen van de wiki: bars, kosten, het beste item, opbrengst en uren.', to: '#/tools' },
    ],
  },
  {
    v: '0.19.4',
    title: 'Trainingsadvies: tijdelijk en bijgewerkt',
    items: [
      { icon: 'clock', text: 'Tijdelijke content: lopende events (zoals het kerstdorp tot 3 januari) staan nu als aparte kaart bij het trainingsadvies van de skills die ze raken.', to: '#/skills/Crafting' },
      { icon: 'info', text: 'Onder het trainingsadvies zie je nu wat er het laatst is aangepast en wanneer, zodat je weet wat er veranderd is sinds je vorige keer.', to: '#/skills' },
      { icon: 'spark', text: 'Nieuw advies voor Crafting (adorning vanaf 100), Construction (fort-gebouwen in Fort Forinthry), Farming (Seedicide tot 120), Slayer, Smithing en Runecrafting, nagelopen tegen de wiki.' },
    ],
  },
  {
    v: '0.19.3',
    title: 'Mooiere skill guides en nieuwe meta',
    items: [
      { icon: 'book', text: 'Skill guides: tabellen van de wiki breken getallen en korte koppen niet meer midden in het woord af ("Ti/er", "40,3/37,831"). Te brede tabellen scroll je opzij.' },
      { icon: 'route', text: '"Jouw route" volgt nu één echte level-route van de pagina (bij Necromancy: Combat training 1–120), staat bij de juiste stap, en toont andere level-blokken (zoals High-level rituals) er klein onder.' },
      { icon: 'spark', text: 'Nieuw trainingsadvies voor Fletching (darts), Runecrafting (necrotic runes), Archaeology (90–120), Dungeoneering (Daemonheim Dig Site), Ranged en Fishing, nagelopen tegen de wiki en de patch van 2 december.' },
    ],
  },
  {
    v: '0.19.2',
    title: 'Veiliger en betrouwbaarder',
    items: [
      { icon: 'shield', text: 'Veiligheid: alleen tick. zelf kan nog back-ups terugzetten, een gekoppelde telefoon kan niet meer bij de AI-koppeling, en LAN uitzetten of een nieuwe koppelcode verbreekt je telefoon meteen.', to: '#/settings' },
      { icon: 'clock', text: 'Je data blijft bewaard: een back-up terugzetten wist geen doelen van je andere accounts meer, een aantal aanpassen bij Bezittingen verwijdert het item niet meer, en een sessie in het ene spel overschrijft geen lopende sessie in het andere.' },
      { icon: 'star', text: 'Trainingsadvies: de beste keuze staat niet meer dubbel, mains krijgen geen ironman-methode meer als beste keuze, en op 99 zie je de methode voor daarna. Bij een onbekend level zegt tick. dat eerlijk.', to: '#/skills' },
      { icon: 'calc', text: 'Kosten per XP: de goedkoopste route rekent overgebleven XP mee en was daardoor soms veel te duur.', to: '#/tools' },
      { icon: 'chart', text: 'Kleinere fixes: het GE-venster springt niet meer steeds open, het gear-budget snapt "1,5m", "Doel omlaag" op 120 werkt goed, en als de hiscores even niet bereikbaar zijn zegt tick. dat in plaats van "niet gevonden".' },
    ],
  },
  {
    v: '0.19.1',
    title: 'Eerlijkere cijfers',
    items: [
      { icon: 'chart', text: 'Progressie: speeltijd klopt weer terwijl er een sessie loopt (die telde de hele week mee).', to: '#/progress' },
      { icon: 'calc', text: 'Kosten per XP: de route kiest geen methodes meer met maar 1 XP per actie omdat de GE-prijs toevallig winst geeft. Zulke methodes krijgen het label "weinig XP".', to: '#/tools' },
      { icon: 'spark', text: 'AI-koppeling: gear-advies noemt ook een betaalbaar alternatief als het beste item erg duur is, achievements zonder controleerbare eisen staan achteraan, en dubbele plekken op de kaart zijn samengevoegd.' },
    ],
  },
  {
    v: '0.19.0',
    title: 'De AI kent nu alles van tick.',
    items: [
      { icon: 'spark', text: 'AI-koppeling uitgebreid: je AI-app (zoals Claude Desktop) kan nu ook je RS3-gear-advies, kosten per XP, Invention, Archaeology, clues en achievements gebruiken, en je voortgang per week, je Adventurer\'s Log en je meldingen lezen.', to: '#/settings' },
      { icon: 'map', text: 'De AI zoekt plekken op de kaart (banken, winkels, teleports, je pins) en plant in OSRS de snelste route.' },
      { icon: 'clock', text: 'Met "AI mag toevoegen" kan de AI nu ook een sessie starten en stoppen, een pin zetten en RS3-achievements, artefacten en lodestones afvinken. Alles blijft ongedaan te maken.' },
      { icon: 'bolt', text: 'Snelle vragen in Claude Desktop: "Wat zal ik vandaag in RS3 doen?", "Hoe gaat mijn week?", een plan naar 99 met kosten, je volgende gear-upgrade en meer.' },
    ],
  },
  {
    v: '0.18.0',
    title: 'Sessies vanzelf',
    items: [
      { icon: 'clock', text: 'RS3-sessies starten en stoppen nu vanzelf: tick. ziet wanneer je RuneScape opent en sluit (desktop-app). Na het sluiten wacht tick. een paar minuten tot je stats zijn bijgewerkt en slaat de sessie dan op.', to: '#/sessions' },
    ],
  },
  {
    v: '0.17.0',
    title: 'Meldingen, achievements en eerlijkere PvM',
    items: [
      { icon: 'bell', text: 'Meldingencentrum: de bel bovenin bewaart nieuwe levels, behaalde doelen, drops en quests uit je Adventurer\'s Log, prijsalerts en updates van tick.' },
      { icon: 'star', text: 'RS3-achievements: alle achievements van de wiki per categorie, met hun eisen, RuneScore en wat je nu kunt halen. Vink af wat je hebt.', to: '#/diaries' },
      { icon: 'sword', text: 'PvM: kies je uitrusting en zie wat die per uur kost aan onderhoud, en wat je drops minstens moeten opleveren.', to: '#/pvm' },
      { icon: 'shield', text: 'Gear-advisor: de echte draag-eisen van de wiki, ook als het meer dan één skill is (zoals 70 Ranged en 50 Agility).', to: '#/gear' },
      { icon: 'chart', text: 'Progressie: ook GP erbij, gehaalde doelen en (RS3) drops per dag, week of maand.', to: '#/progress' },
    ],
  },
  {
    v: '0.16.0',
    title: 'RS3: uitrusting, kosten per XP en meer',
    items: [
      { icon: 'shield', text: 'Gear-advisor voor RS3 vernieuwd: Necromancy erbij, Power/Tank/Hybrid, en bij elk item waar je het haalt (GE, zelf maken, drop, winkel of quest) en wat het kost. Ook wat je set per uur aan onderhoud kost.', to: '#/gear' },
      { icon: 'calc', text: 'Kosten per XP: alle recepten van de wiki tegen GE-prijzen, en de goedkoopste route naar je doellevel. Sla hem op als doel en het plan staat erbij.', to: '#/tools' },
      { icon: 'bolt', text: 'Invention: welk item je het goedkoopst ontmantelt voor elk onderdeel, met jouw junk-kans.', to: '#/invention' },
      { icon: 'flag', text: 'Archaeology: beste hotspots, wat restaureren kost en hoe ver je met je collecties bent.', to: '#/archaeology' },
      { icon: 'search', text: 'Clue-hulp: plak je clue (ook anagrammen) en zie de oplossing en de plek op de kaart.', to: '#/clues' },
      { icon: 'info', text: "RS3-quests komen uit de Adventurer's Log van Jagex; de teksten die naar WikiSync verwezen zijn aangepast." },
    ],
  },
  {
    v: '0.15.0',
    title: 'Echte routes op de kaart',
    items: [
      { icon: 'route', text: 'OSRS: "Hoe kom ik hier?" rekent nu een echte route uit, langs muren, deuren, trappen, agility-shortcuts, boten, mijnkarren, spirit trees, fairy rings en teleports. Je ziet de route stap voor stap, en hij loopt echt over de kaart.', to: '#/map' },
      { icon: 'pin', text: 'Ik sta hier: zet je startpunt (rechtsklik of via een icoontje) en tick. vergelijkt lopen vanaf jouw plek met teleporteren. Ook in RS3.' },
      { icon: 'map', text: 'Alle icoontjes die al op de OSRS-kaart stonden zijn nu klikbaar: winkels, vispekken, mijnen, banken, altaren en meer, met "Hoe kom ik hier?" erbij.' },
      { icon: 'bank', text: 'Dichtstbijzijnde bank of altaar: één klik vanaf elke plek, met de looproute erheen.' },
      { icon: 'map', text: 'RS3: bijna 5.000 plekken van de wiki zijn nu klikbaar op de kaart: banken, winkels, altaren, mijnen, vispekken, bomen, divination, opgravingen, dungeons, guilds, werkplekken en teleport-bestemmingen van sieraden.', to: '#/map' },
      { icon: 'search', text: 'Zoeken op de kaart vindt nu ook plekken (bijvoorbeeld "general store" of "furnace"), in beide games. RS3 laat bij "Hoe kom ik hier?" ook de dichtstbijzijnde bank, altaar en winkel zien.' },
      { icon: 'spark', text: 'RS3: vink aan welke lodestones je hebt vrijgespeeld, dan adviseert tick. alleen wat jij echt kunt. Met "Voorwerpen mee" tellen ook sieraden en andere teleport-voorwerpen mee.' },
      { icon: 'bank', text: 'Nieuwe kaartlaag Winkels. De kaart onthoudt waar je was, en zegt het als de wiki even niet bereikbaar is.' },
      { icon: 'spark', text: 'Kies je spellbook, en of je teleport-voorwerpen (sieraden, tablets) meeneemt. Scheelt een voorwerp veel tijd, dan krijg je die route als extra optie.' },
    ],
  },
  {
    v: '0.14.0',
    title: 'De wereldkaart, maar dan interactief',
    items: [
      { icon: 'map', text: 'Hoe kom ik hier? Rechtsklik ergens op de kaart (op de telefoon: lang indrukken) en tick. laat je snelste teleports zien, op basis van jouw Magic-level en quests. Wat je nog mist staat erbij, en de route verschijnt als lijn op de kaart.', to: '#/map' },
      { icon: 'layers', text: 'Lagen die je aan en uit zet: quest-startpunten, teleports (of lodestones in RS3), banken, altaren, transport, skilling-plekken en dungeons. Bij uitzoomen worden punten netjes gebundeld.' },
      { icon: 'pin', text: 'Eigen pins met een naam en notitie, bijvoorbeeld een clue-plek of je farming-route. Ze worden bewaard en zitten in je back-up.' },
      { icon: 'search', text: 'Eén zoekbalk op de kaart voor quests, teleports, je pins en elke plek op de wiki. Plus een minikaart, volledig scherm en vloeiend inzoomen.' },
      { icon: 'route', text: '"Toon op kaart" overal: bij bosses, wiki-pagina\'s, je volgende stap en in "Wat zal ik nu doen?". Daar zet "Sessie op kaart" je hele sessie als genummerde route op de kaart.' },
    ],
  },
  {
    v: '0.13.0',
    title: 'tick. 2.0: een nieuw uiterlijk',
    items: [
      { icon: 'spark', text: 'Nieuw logo: een runesteen met een gegraveerd vinkje, goud voor OSRS en staalblauw voor RS3. Ook als app-icoon en in de taakbalk.' },
      { icon: 'home', text: 'Een vernieuwd dashboard met "Je volgende stap": je doel dat het dichtst bij klaar is, op perkament in OSRS en met een gloed in RS3. Je kerncijfers staan nu in één rustige balk.', to: '#/' },
      { icon: 'gear', text: 'Kies je eigen thema in Instellingen: RuneScape of Minimaal, Nacht, Schemer of Dag (licht), en een accentkleur. OSRS is steen en goud, RS3 is nu staal en gloed.', to: '#/settings' },
      { icon: 'chart', text: 'Het menu is opgedeeld in groepen en de markering glijdt mee naar de pagina waar je bent.' },
      { icon: 'bolt', text: 'Vloeiendere animaties: game en thema wisselen vloeien in elkaar over, kaarten lichten op onder je muis en balken en cijfers lopen netjes op. Staat "minder beweging" aan in Windows, dan blijft alles stil.' },
    ],
  },
  {
    v: '0.12.0',
    title: 'Sneller, zuiniger en je data veilig',
    items: [
      { icon: 'bolt', text: 'tick. start sneller: schermen worden pas geladen als je ze opent. In de achtergrond gebruikt de app ongeveer twee derde minder rekenkracht, en prijzen en status worden niet meer ververst als het venster verborgen is.' },
      { icon: 'check', text: 'Je data staat nu in één database in plaats van losse bestanden. Dat is sneller en veiliger. Overzetten gebeurt vanzelf bij de eerste start; je hoeft niets te doen, en er blijft een kopie van je oude bestanden bewaard.' },
      { icon: 'folder', text: 'Nieuw: back-up en herstel. tick. maakt elke dag een back-up en bewaart de laatste 7. Kies desgewenst een eigen map (bijvoorbeeld OneDrive), zet met één klik een oudere versie terug, of neem alles mee naar een nieuwe pc via Exporteren en Importeren.', to: '#/settings' },
      { icon: 'info', text: 'Op de telefoon passen de GE-terminal, Tools, het stappenplan en quest-pagina\'s nu netjes op je scherm.' },
    ],
  },
  {
    v: '0.11.1',
    title: 'tick.-advies ook offline',
    items: [
      { icon: 'check', text: 'De trainingsadviezen zitten nu ook in de app zelf, zodat de tab "tick. advies" werkt als je (nog) niet online bent geweest. Nieuwere adviezen komen nog steeds vanzelf binnen via GitHub.', to: '#/skills' },
    ],
  },
  {
    v: '0.11.0',
    title: 'tick.-advies: de beste training voor jouw level',
    items: [
      { icon: 'skills', text: 'Skill guides (RS3) hebben nu een tab "tick. advies": per skill één duidelijke beste keuze voor jouw level, met AFK-, goedkope en ironman-opties, XP per uur en hoe lang je nog nodig hebt.', to: '#/skills' },
      { icon: 'lock', text: 'Het advies kijkt naar je levels en quests: wat je nog mist, zie je meteen, met de snelste plek als volgend doel.' },
      { icon: 'spark', text: 'Bijgewerkt met de meta van 2026 (Havenhythe, Fenmoor, Heists, de late-game rebalance) en wekelijks nagekeken. Verbeteringen komen binnen zonder app-update.' },
      { icon: 'info', text: 'Klopt iets niet meer? Meld het met één knop, dan neemt de wekelijkse controle het mee.' },
    ],
  },
  {
    v: '0.10.0',
    title: 'Progressie: zie hoe ver je gekomen bent',
    items: [
      { icon: 'chart', text: 'Nieuwe pagina Progressie, in RuneScape-stijl: je XP, levels, quests en speeltijd van vandaag, deze week of deze maand, eerlijk vergeleken met hetzelfde moment ervoor.', to: '#/progress' },
      { icon: 'star', text: 'Records: je beste dag, week en maand sinds tick. meet, en je langste reeks dagen met XP.', to: '#/progress' },
      { icon: 'skills', text: 'Zie per skill waar je groei zit, en of je voor of achter loopt op de vorige periode.', to: '#/progress' },
    ],
  },
  {
    v: '0.9.2',
    title: 'GE-sync en eerlijkere prijzen',
    items: [
      { icon: 'coins', text: 'GE-sync: met de RuneLite-plugin Flipping Utilities telt elke GE-aan- en verkoop vanzelf mee in je cash. Zet hem aan op Vermogen.', to: '#/wealth' },
      { icon: 'plus', text: 'Snel iets bijtellen of aftrekken ("45k ontvangen"), met een overzicht van alle cash-wijzigingen die je ook weer kunt weghalen.', to: '#/wealth' },
      { icon: 'chart', text: 'Bezittingen tellen nu tegen wat je echt krijgt als je verkoopt (instant sell min tax), met hoe oud die prijs is en de gidsprijs uit de GE ernaast.', to: '#/wealth' },
      { icon: 'spark', text: 'Je AI kan je cash en bezittingen bijwerken ("ik heb net 45k verdiend"), en ziet nieuwe tools na een update vanzelf.' },
    ],
  },
  {
    v: '0.9.1',
    title: 'Updates zonder installatiescherm',
    items: [
      { icon: 'refresh', text: 'Updates installeren voortaan op de achtergrond: geen installatiewizard meer, tick. start daarna vanzelf opnieuw.' },
    ],
  },
  {
    v: '0.9.0',
    title: 'Vermogen, GP-doelen en een flip-dashboard',
    items: [
      { icon: 'bank', text: 'Nieuwe pagina Vermogen: vul je cash in, voeg bezittingen toe, en tick. telt je flips erbij en bewaart elke dag een stand.', to: '#/wealth' },
      { icon: 'chart', text: 'Zie waar je groei vandaan komt: flips, prijzen van je bezittingen of gewoon spelen.', to: '#/wealth' },
      { icon: 'target', text: 'GP-doelen: "1B vermogen" of "Koop een Twisted bow", met een verwachte datum op basis van je eigen tempo.', to: '#/goals' },
      { icon: 'book', text: 'Flip-dashboard: winst per dag, je beste en slechtste items, winstpercentage en betaalde GE-tax.', to: '#/wealth' },
    ],
  },
  {
    v: '0.8.0',
    title: 'Je AI kan nu ook dingen toevoegen',
    items: [
      { icon: 'spark', text: 'Zet "AI mag toevoegen" aan en laat Claude of ChatGPT op jouw verzoek doelen, watchlist-items (met prijsalert), flips en afgevinkte stappen toevoegen.', to: '#/settings' },
      { icon: 'check', text: 'Elke toevoeging zie je meteen in tick., met een knop om hem ongedaan te maken. De AI kan niets verwijderen of overschrijven.' },
      { icon: 'book', text: 'In Instellingen staat een logboek van alles wat de AI heeft toegevoegd.', to: '#/settings' },
    ],
  },
  {
    v: '0.7.2',
    title: 'RS3 zonder RuneMetrics',
    items: [
      { icon: 'sword', text: 'RuneMetrics is gestopt. RS3-PvM gebruikt nu de Adventurer’s Log van Jagex, en tick. bewaart je events zelf zodat je log langer wordt dan de laatste 20.', to: '#/pvm' },
      { icon: 'coins', text: 'Drops krijgen hun GE-waarde erbij, en kills worden per boss opgeteld.', to: '#/pvm' },
      { icon: 'quest', text: 'Quest points voor RS3 komen nu officieel uit het spel.', to: '#/quests' },
      { icon: 'calc', text: 'XP per maand bestaat niet meer bij Jagex; de XP-tracker rekent met je sessies en je eigen geschiedenis.', to: '#/tools' },
    ],
  },
  {
    v: '0.7.1',
    title: 'Money-making opgeruimd',
    items: [
      { icon: 'coins', text: 'Categorieën staan er niet meer dubbel in (zoals "Combat/High" en "Combat/high").', to: '#/money' },
      { icon: 'check', text: 'Methodes zonder eisen tonen "Geen vereisten" in plaats van "None".', to: '#/money' },
    ],
  },
  {
    v: '0.7.0',
    title: 'Meerdere accounts en een strakkere app',
    items: [
      { icon: 'user', text: 'Meerdere accounts per game: bewaar je main, ironman of alt en wissel met één klik via je naam linksonder.', to: '#/settings' },
      { icon: 'target', text: 'Doelen, sessies, handmatige quests en je stappenplan horen nu bij een account. Watchlist, flips en portfolio deel je.', to: '#/goals' },
      { icon: 'spark', text: 'Dit venster: na elke update zie je meteen wat er nieuw is.' },
      { icon: 'star', text: 'Alle pagina’s gelijkgetrokken: dezelfde tegels, koppen, laadanimaties en lege schermen overal.' },
    ],
  },
  {
    v: '0.6.1',
    title: 'Kleine fixes',
    items: [
      { icon: 'sword', text: 'PvM: de tegels bovenaan zijn weer netjes opgemaakt.', to: '#/pvm' },
      { icon: 'shield', text: 'Gear-advisor: pijlen, bolts en javelins tellen alleen bij een passend wapen, en Deadman-items zijn weg.', to: '#/gear' },
    ],
  },
  {
    v: '0.6.0',
    title: 'PvM-tracker, Gear-advisor en tick. op je telefoon',
    items: [
      { icon: 'sword', text: 'PvM-tracker: kill counts per boss, GP per kill, kills per uur en hoe dry je bent.', to: '#/pvm' },
      { icon: 'shield', text: 'Gear-advisor: welke upgrade de meeste DPS per GP oplevert (RS3: de beste tier binnen je levels).', to: '#/gear' },
      { icon: 'route', text: 'Op je telefoon: scan de QR-code in Instellingen en gebruik tick. in de browser van je telefoon.', to: '#/settings' },
    ],
  },
  {
    v: '0.5.1',
    title: 'XP-tracker',
    items: [
      { icon: 'calc', text: 'XP-tracker: je tempo per skill komt vanzelf uit je sessies en geschiedenis, invullen hoeft niet meer.', to: '#/tools' },
      { icon: 'target', text: 'Doelen tot 200M XP.', to: '#/goals' },
    ],
  },
  {
    v: '0.5.0',
    title: 'In-game thema en RuneScape-muziek',
    items: [
      { icon: 'star', text: 'Nieuw in-game thema met echte game-plaatjes: muntenstapels, skillcapes en orbs.' },
      { icon: 'music', text: 'RuneScape-muziek met de knop in de bovenbalk.' },
    ],
  },
];

const parts = (v) => String(v || '0').split('.').map((x) => parseInt(x, 10) || 0);
export function cmpVersion(a, b) {
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

// Alles wat nieuwer is dan `since` en niet nieuwer dan deze versie
export const changesSince = (since, upto = VERSION) => CHANGELOG.filter((c) => cmpVersion(c.v, since) > 0 && cmpVersion(c.v, upto) <= 0);
