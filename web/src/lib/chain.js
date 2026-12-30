// Van je volgende boss naar wat je ervoor koopt, hoe je dat betaalt en wat je daarna traint. Gear, Money en Skills lezen allemaal dit.
// Puur rekenwerk.
import { bossName } from './bosses.js';
import { needsOf } from './bossboard.js';
import { powerOf, BONUS_IDX, WEAPON, EXTRA } from './rs3gear.js';
import { setCost } from './gearset.js';
import { gpOf } from './realprofit.js';
import { timeText } from './purse.js';
import { short, nl } from './format.js';

const STYLE = { melee: 'Melee', ranged: 'Ranged', magic: 'Magic', necromancy: 'Necromancy' };
// Wat een stuk erbij geeft. Wapens tellen in ability damage, sieraden en capes in damage bonus, armour in tiers.
export function gainOf({ it, from }, style) {
  if (WEAPON.has(it.s)) return { v: powerOf(it) - powerOf(from), text: `+${nl(Math.round(powerOf(it) - powerOf(from)))} ability damage` };
  const b = (x) => x?.b?.[BONUS_IDX[style]] || 0, d = Math.round((b(it) - b(from)) * 10) / 10;
  if (EXTRA.has(it.s)) return { v: d, text: `+${nl(d)} damage bonus` };
  return { v: Math.max(1, (it.t - (from?.t || 0)) * 2), text: from ? `Tier ${it.t}, nu ${from.t}` : `Tier ${it.t}` };
}
// Gesorteerd op wat je er nu het meeste aan hebt. Tot de helft van je cash gaat voor; daarna wat het dichtstbij is.
export function rankBuys(better, style, cash = null) {
  const can = (x) => x.cost != null && (cash == null || x.cost <= cash / 2);
  return (better || []).map((x) => ({ ...x, gain: gainOf(x, style), can: can(x) })).filter((x) => x.gain.v > 0)
    .sort((a, b) => b.can - a.can || (a.can ? b.gain.v - a.gain.v || a.cost - b.cost : (a.cost ?? 9e15) - (b.cost ?? 9e15)));
}
export function chainOf({ next = null, gear = null, style = 'necromancy', cash = null, money = null, skill = null, levels = {} }) {
  if (!next) return null;
  const name = bossName(next.x.b), need = next.ok ? null : needsOf(next), buys = rankBuys(gear?.better, style, cash), buy = buys.find((x) => x.cost != null) || null, rate = money ? gpOf(money) : 0, steps = [];
  // 1. Gear
  steps.push(gear?.better == null ? { kind: 'gear', title: 'Vink je gear af', text: 'Dan weet tick. wat je mist.', to: ['gear'] }
    : buy ? { kind: 'gear', item: buy.it.n, title: buy.it.n, text: `${buy.gain.text}, kost ${short(buy.cost)}`, to: ['gear'], buy }
      : buys.length ? { kind: 'gear', title: 'Nu niets te koop', text: 'Wat beter is, haal je als drop of beloning.', to: ['gear'] }
      : { kind: 'gear', title: 'Koop nu niets', text: 'Je draagt al het beste voor je levels.', to: ['gear'] });
  // 2. Money: hoe betaal je dat
  if (money) {
    const left = buy ? buy.cost - (cash ?? 0) / 2 : 0, h = buy && rate > 0 ? (buy.can ? buy.cost : left) / rate : 0, t = h ? timeText(h < 0.9 ? h : Math.max(1, Math.round(h * 4) / 4)) : null; // boven een uur op kwartieren: het blijft een schatting
    steps.push({ kind: 'money', name: money.name, category: money.category, title: money.name, to: ['money'], text: !buy ? `${short(rate)} gp per uur` : cash == null ? `${t} werk voor ${buy.it.n}` : buy.can ? `Je hebt genoeg. In ${t} terugverdiend` : `Nog ${t} sparen` });
  }
  // 3. Skills: wat de boss vraagt, anders wat je volgende gear vraagt
  const low = !need?.skills.length && gear?.next ? setCost(Object.values(gear.next.items), levels).need.filter((r) => r.have < r.level).sort((a, b) => (a.level - a.have) - (b.level - b.have))[0] : null;
  const s = need?.skills.length ? { skill: need.skills[0].skill, level: need.skills[0].level, text: `Nodig voor ${name}` } : low ? { skill: low.skill, level: low.level, text: `Daarna, voor tier ${gear.next.tier} gear` } : skill ? { skill: skill.skill, level: skill.level, text: skill.why[0] } : null;
  if (s) steps.push({ kind: 'skill', skill: s.skill, title: `${s.skill} ${s.level}`, text: s.text, to: ['skills', s.skill] });
  // 4. De boss zelf
  const v = next.a?.verdict;
  steps.push({ kind: 'boss', boss: next.x.b.key, title: name, to: ['bosses', next.x.b.key], text: !next.ok ? need.quests.length && !need.skills.length ? `Eerst ${need.quests[0]}` : 'Je bent er nog niet klaar voor' : v === 'almost' ? 'Het kan, maar het wordt krap' : v === 'check' ? 'Je levels kloppen' : 'Je kunt hem nu aan' });
  return { boss: name, style: STYLE[style] || style, steps, buys, buy };
}
