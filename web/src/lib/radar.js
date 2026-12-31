// Market radar: de laatste 24 uur van de GE ophalen en kijken waar iets opvallends gebeurt. Gedeeld door de pagina en Ask tick.
import { prices } from './api.js';
import { buildItems } from './market.js';

export const HOURS = 24;
const unwrap = (r) => (r && typeof r === 'object' && 'data' in r ? r.data : r) || {};
const mid = (d) => {
  if (!d) return null;
  const h = d.avgHighPrice ?? d.avgHigh ?? null;
  const l = d.avgLowPrice ?? d.avgLow ?? null;
  if (h && l) return (h + l) / 2;
  return h || l || d.price || null;
};
const volOf = (d) => (d ? (Number(d.highPriceVolume ?? d.highVolume ?? 0) || 0) + (Number(d.lowPriceVolume ?? d.lowVolume ?? 0) || 0) || Number(d.volume || 0) : 0);
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

export const RULES = {
  'GE-101': { name: 'Volumepiek', desc: 'Er wordt veel meer verhandeld dan anders' },
  'GE-201': { name: 'Prijssprong', desc: 'De prijs ligt een stuk hoger dan gisteren' },
  'GE-202': { name: 'Prijscrash', desc: 'De prijs ligt een stuk lager dan gisteren' },
  'GE-301': { name: 'Mogelijke pump', desc: 'De prijs schiet omhoog bij een item dat bijna niemand verhandelt. Pas op, dit zakt vaak snel terug' },
  'GE-302': { name: 'Dump', desc: 'Iemand verkoopt in één keer een hele voorraad' },
  'GE-401': { name: 'Groot prijsverschil', desc: 'Kopen en verkopen liggen ver uit elkaar. Dat kan een flip zijn, of een prijs die niet klopt' },
};
export const SEV = { hoog: { c: 'var(--down)', bg: 'rgba(255,138,101,.12)', o: 0 }, middel: { c: 'var(--acc)', bg: 'var(--acc-soft)', o: 1 }, laag: { c: 'var(--blue)', bg: 'rgba(108,180,255,.12)', o: 2 } };

export async function loadHistory(game) {
  const nowH = Math.floor(Date.now() / 3600_000) * 3600;
  const stamps = Array.from({ length: HOURS }, (_, i) => nowH - (i + 1) * 3600);
  const [mapping, latest, ...hours] = await Promise.all([
    prices(game, 'mapping', {}, 6 * 3600_000),
    prices(game, 'latest', {}, 55_000),
    ...stamps.map((ts) => prices(game, '1h', { timestamp: ts }, 24 * 3600_000).catch(() => null)),
  ]);
  return { mapping: unwrap(mapping), latest: unwrap(latest), hours: hours.map(unwrap), stamps };
}

export function detect(game, data, minGp, settings) {
  const items = buildItems(game, data.mapping, data.latest, data.hours[0], settings);
  const alerts = [];
  for (const it of items) {
    const series = data.hours.map((h) => mid(h?.[it.id])).reverse(); // oud -> nieuw
    const vols = data.hours.map((h) => volOf(h?.[it.id])).reverse();
    const cur = series[series.length - 1];
    const curV = vols[vols.length - 1];
    const base = series.slice(0, -1).filter((x) => x != null);
    const baseV = vols.slice(0, -1);
    if (cur == null || base.length < 12) continue;
    const med = median(base);
    const mV = mean(baseV);
    if (med * Math.max(mV, curV) < minGp) continue; // te weinig handel om iets te zeggen
    const sP = Math.max(std(base), med * 0.004);
    const sV = Math.max(std(baseV), 1);
    const dP = (cur - med) / med;
    const zP = (cur - med) / sP;
    const vR = mV > 0 ? curV / mV : curV > 0 ? 99 : 0;
    const zV = (curV - mV) / sV;
    const thin = med * mV < minGp * 4;
    const sevP = Math.abs(dP) >= 0.15 ? 'hoog' : Math.abs(dP) >= 0.08 ? 'middel' : 'laag';
    const hits = [];
    if (dP >= 0.1 && vR >= 3 && thin) hits.push(['GE-301', 'hoog']);
    else if (dP <= -0.08 && vR >= 3) hits.push(['GE-302', 'hoog']);
    else {
      if (Math.abs(dP) >= 0.05 && Math.abs(zP) >= 3) hits.push([dP > 0 ? 'GE-201' : 'GE-202', sevP]);
      if (vR >= 3 && zV >= 3 && curV >= 20) hits.push(['GE-101', vR >= 6 ? 'hoog' : 'middel']);
    }
    if (it.high != null && it.low != null && it.low > 0) {
      const spread = (it.high - it.low) / it.low;
      const baseSpread = Math.abs(dP) < 0.05 ? spread : null;
      if (baseSpread != null && spread >= 0.08 && it.vol >= 10 && it.margin > 0) hits.push(['GE-401', spread >= 0.2 ? 'middel' : 'laag']);
    }
    if (hits.length) {
      // één melding per item: zwaarste regel voorop, de rest als extra regels
      hits.sort((a, b) => SEV[a[1]].o - SEV[b[1]].o);
      const [rule, sev] = hits[0];
      alerts.push({ key: `${it.id}:${rule}:${data.stamps[0]}`, item: it, rule, rules: hits.map((h) => h[0]), sev, dP, vR, curV, mV, med, cur, series, vols });
    }
  }
  return alerts.sort((a, b) => SEV[a.sev].o - SEV[b.sev].o || Math.abs(b.dP) * Math.log10(b.med * b.curV + 10) - Math.abs(a.dP) * Math.log10(a.med * a.curV + 10));
}
