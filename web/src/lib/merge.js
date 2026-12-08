// Lijst a aanvullen met b: zelfde id = de versie uit b, nieuwe id's erbij, de rest van a blijft staan.
// Gebruikt bij het terugzetten van een JSON-back-up, zodat doelen van andere accounts niet verdwijnen.
export function mergeById(a, b) {
  const out = [...(Array.isArray(a) ? a : [])];
  for (const x of Array.isArray(b) ? b : []) {
    const i = x?.id != null ? out.findIndex((y) => y?.id === x.id) : -1;
    if (i >= 0) out[i] = x; else out.push(x);
  }
  return out;
}
