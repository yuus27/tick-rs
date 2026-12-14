// Vaste vragen aan Claude, op één plek. Gedeeld door de AI-koppeling (de snelle vragen in Claude Desktop, MCP-prompts)
// en de knop "Vraag Claude" in de app (web/src/lib/askClaude.js).
//   text(a)  → de vraag mét tick-tools (voor een AI die tick. kan gebruiken; dit is ook de MCP-prompt)
//   vraag(a) → dezelfde vraag zonder tools (voor een AI zonder koppeling; de app stuurt dan een momentopname mee)
export const arg = (v, d = '') => String(v ?? d).trim().slice(0, 120);

export const TEMPLATES = {
  rs3_vandaag: {
    title: 'Wat zal ik vandaag in RS3 doen?',
    description: 'Een plan voor vandaag op basis van je account, stappenplan, achievements en voortgang.',
    text: () => 'Wat zal ik vandaag in RS3 doen? Kijk naar mijn account (get_account), waar ik ben in mijn stappenplan (pathway_next), welke achievements ik nu kan halen (rs3_achievements), hoe mijn week gaat (progress_compare) en wat er recent gebeurde (get_notifications). Geef 3 tot 5 concrete dingen, met waarom en hoe lang ongeveer.',
    vraag: () => 'Wat zal ik in mijn volgende RS3-sessie doen? Geef 3 tot 5 concrete dingen op basis van mijn account hieronder, met waarom en hoe lang ongeveer.',
  },
  skill_plan: {
    title: 'Plan naar een level, met kosten',
    description: 'De goedkoopste route naar je doel-level, met wat het kost.',
    arguments: [{ name: 'skill', description: 'Welke skill, bv. Herblore', required: true }, { name: 'level', description: 'Doel-level (standaard 99)', required: false }],
    text: (a) => `Maak een plan om ${arg(a.skill)} naar level ${arg(a.level, '99')} te trainen in RS3. Gebruik rs3_xp_cost voor de goedkoopste route en wat het kost, en zet de stappen in een korte tabel. Noem ook een snellere maar duurdere optie als die er is (check de wiki). Vraag aan het eind of ik het als doel wil opslaan.`,
    vraag: (a) => `Maak een plan om ${arg(a.skill)} naar level ${arg(a.level, '99')} te trainen in RS3: de snelste en de goedkoopste route, met wat het ongeveer kost, in een korte tabel.`,
  },
  mijn_week: {
    title: 'Hoe gaat mijn week?',
    description: 'Je week tegenover vorige week: XP, levels, quests, GP, drops en records.',
    text: () => 'Hoe gaat mijn week in RuneScape? Gebruik progress_compare (week) en activity_log (7 dagen) en geef een korte samenvatting: wat ging goed, wat minder, opvallende drops en hoe ik ervoor sta tegenover vorige week op dit moment.',
    vraag: () => 'Hoe gaat mijn week in RuneScape? Wat ging goed, wat minder, en hoe sta ik ervoor tegenover vorige week op dit moment?',
  },
  gear_upgrade: {
    title: 'Mijn volgende gear-upgrade',
    description: 'De beste upgrade voor je geld en levels, per stijl.',
    arguments: [{ name: 'stijl', description: 'melee, ranged, magic of necromancy (leeg = wat je in tick. koos)', required: false }],
    text: (a) => `Wat is mijn beste volgende gear-upgrade in RS3${arg(a.stijl) ? ` voor ${arg(a.stijl)}` : ''}? Gebruik rs3_gear_advice${arg(a.stijl) ? ` met style ${arg(a.stijl).toLowerCase()}` : ''}. Zet de upgrades op een rij met prijs, waar ik ze haal en het onderhoud per uur, en kies de 2 of 3 die het meeste opleveren voor wat ze kosten. Houd rekening met mijn cash (get_tick_data wealth).`,
    vraag: (a) => `Wat is mijn beste volgende gear-upgrade in RS3${arg(a.stijl) ? ` voor ${arg(a.stijl)}` : ''}? Zet de opties op een rij met prijs, waar ik ze haal en het onderhoud per uur, en kies de 2 of 3 die het meeste opleveren voor wat ze kosten.`,
  },
  clue: {
    title: 'Clue oplossen',
    description: 'Plak je clue-tekst of anagram.',
    arguments: [{ name: 'clue', description: 'De tekst van de clue', required: true }],
    text: (a) => `Los deze RS3-clue op met rs3_clue: "${arg(a.clue).replace(/"/g, "'")}". Zeg kort waar ik heen moet, hoe ik er het snelst kom (map_search voor de dichtstbijzijnde lodestone) en wat ik nodig heb.`,
    vraag: (a) => `Los deze RS3-clue op: "${arg(a.clue).replace(/"/g, "'")}". Zeg kort waar ik heen moet, hoe ik er het snelst kom en wat ik nodig heb.`,
  },
  sessie_terugblik: {
    title: 'Terugblik op mijn laatste sessie',
    description: 'Wat je in je laatste speelsessie hebt gedaan.',
    text: () => 'Geef een terugblik op mijn laatste speelsessie in tick.: gebruik get_tick_data (sessions) en activity_log. Wat heb ik gewonnen aan XP, levels, quests en drops, en hoeveel per uur? Vergelijk kort met mijn sessies daarvoor.',
    vraag: () => 'Geef een terugblik op mijn laatste speelsessie: wat heb ik gewonnen aan XP, levels, quests en drops, en hoeveel per uur?',
  },
};

// Als MCP-prompts: { name, title, description, arguments?, text }
export const mcpPrompts = () => Object.entries(TEMPLATES).map(([name, t]) => ({
  name, title: t.title, description: t.description, ...(t.arguments ? { arguments: t.arguments } : {}), text: t.text,
}));
