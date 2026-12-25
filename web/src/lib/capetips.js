// Eigen uitleg bij achievements waar de omschrijving uit de game te weinig zegt. Nagekeken op de wiki, zelf geschreven.
const TIPS = {
  320: 'Versla alle 15 champions. Hun scrolls krijg je als drop van gewone monsters, dus dit loopt mooi mee met Slayer.',
  1432: 'Geef Vorago zelf de laatste klap met de maul of omens. Wie de stukken opraapt, maakt niet uit.',
  2139: 'Schiet 4.000 chompy birds. Een rustig klusje voor naast een serie.',
  2566: 'Doe alle 60 floors van Daemonheim op hard mode. Daarna heb je de titel "of Daemonheim".',
  2488: 'Verzamel 30 replica statue pieces en bouw het beeld van Dahmaroc in je huis. Er zit geen weeklimiet meer op.',
  2041: 'Maak het beeld van Rhiannon 32 keer af in Prifddinas. Ook hier is de weeklimiet eraf.',
};
export const capeTip = (id) => TIPS[id] || null;
