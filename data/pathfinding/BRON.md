# Routeplanner-data

De bestanden in deze map (collision-map.zip en de .tsv-bestanden) komen uit de RuneLite-plugin
**Shortest Path** van Skretzo: https://github.com/Skretzo/shortest-path (commit 03c0917, 5 december 2026),
onder de BSD 2-Clause-licentie (zie LICENSE-shortest-path.txt).

- `collision-map.zip`: per kaartregio welke randen van een tegel begaanbaar zijn.
- `*.tsv`: verbindingen (deuren, trappen, agility-shortcuts, boten, mijnkarren, spirit trees, fairy rings,
  teleports) met hun eisen. `dest_bank.tsv` en `dest_altar.tsv`: tegels van banken en altaren.

tick. leest ze in `server/pathfinder.js`. Bijwerken: de bestanden opnieuw uit die repository kopiëren.
