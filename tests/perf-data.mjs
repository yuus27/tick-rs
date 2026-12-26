// Meetdata: maakt de kleine antwoorden van mock.mjs zo groot als de echte bronnen, steeds precies hetzelfde.
// Gebruik: node --import ./tests/mock.mjs --import ./tests/perf-data.mjs server/index.js   (zie tests/perf.mjs)
import zlib from 'node:zlib';

const small = globalThis.fetch;
const reply = (o) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const WORDS = 'ancient rune dragon spirit frost ember shadow crystal storm iron oak willow yew magic royal elder primal corrupt blessed cursed noble silent deep pale crimson azure golden broken hidden sacred'.split(' ');
const word = () => WORDS[Math.floor(rnd() * WORDS.length)];
const once = (fn) => { let v; return () => (v ??= fn()); };

const N = 7000;
const mapping = once(() => Array.from({ length: N }, (_, i) => ({ id: 60000 + i, name: `${word()} ${word()} ${i}`, limit: 100 + i % 9000, members: i % 3 > 0, highalch: i * 7, value: i * 11, icon: `${word()} ${i}.png`, examine: `A ${word()} ${word()} once carried by the ${word()} guard of the ${word()} keep. It looks ${word()} and ${word()}.` })));
const latest = once(() => Object.fromEntries(mapping().map((m) => { const p = Math.round(50 + rnd() ** 4 * 4e7); return [m.id, { high: p, highTime: 1.79e9, low: Math.round(p * 0.97), lowTime: 1.79e9 }]; })));
const hour = once(() => Object.fromEntries(mapping().slice(0, 4500).map((m) => { const p = latest()[m.id].high; return [m.id, { avgHighPrice: p, highPriceVolume: Math.round(rnd() * 9000), avgLowPrice: Math.round(p * 0.97), lowPriceVolume: Math.round(rnd() * 9000) }]; })));

// De money making-pagina is in het echt 5,3 MB, vooral door de opmaak rond elke rij
const pad = once(() => Array.from({ length: 60 }, (_, i) => `<div class="mmg-detail" data-row="${i}"><span class="coins coins-pos" style="white-space:nowrap">${Math.round(rnd() * 9e6)}</span> <a href="/w/${word()}_${i}" title="${word()}"><img alt="${word()}.png" src="/images/${word()}_${i}.png" width="21" height="21"></a></div>`).join(''));
const grow = (html, target = 5.2e6) => {
  const rows = html.match(/<tr><td>[\s\S]*?<\/tr>/g) || [];
  if (!rows.length) return html;
  const at = html.lastIndexOf('</table>'), extra = [];
  for (let size = html.length, i = 0; size < target; i++) {
    const r = rows[i % rows.length].replace(/(<a [^>]*>)([^<]+)<\/a>/, (_, a, t) => `${a}${t} ${i + 2}</a>`).replace(/<\/td><\/tr>$/, `${`<div style="display:none">${pad()}</div>`}</td></tr>`);
    extra.push(r); size += r.length;
  }
  return html.slice(0, at) + extra.join('') + html.slice(at);
};

// Een plaatje zoals de wiki ze heeft: PNG van een paar MB
const png = once(() => {
  const W = 1920, H = 1080, raw = Buffer.alloc((W * 3 + 1) * H), tex = Array.from({ length: 256 }, () => Array.from({ length: 256 }, rnd));
  for (let y = 0, o = 0; y < H; y++) { raw[o++] = 0; for (let x = 0; x < W; x++) { const n = rnd() * 3 + 26 * tex[(y >> 2) & 255][(x >> 2) & 255] * Math.max(0, Math.sin(x / 260 + y / 170)), l = 90 + 50 * Math.sin(x / 190) * Math.cos(y / 140); raw[o++] = l + n; raw[o++] = l * 0.8 + n; raw[o++] = l * 0.6 + n; } }
  const crc = (b) => zlib.crc32(b) >>> 0;
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(raw, { level: 6 })), part('IEND', Buffer.alloc(0))]);
});

globalThis.fetch = async (input, init) => {
  const u = new URL(typeof input === 'string' ? input : input.url);
  if (u.host === 'prices.runescape.wiki') {
    const ep = u.pathname.split('/').pop(), base = await (await small(input, init)).json();
    if (ep === 'mapping') return reply([...base, ...mapping()]);
    if (ep === 'latest') return reply({ data: { ...latest(), ...base.data } });
    if (ep === '1h') return reply({ ...base, data: { ...hour(), ...base.data } });
    return reply(base);
  }
  if (u.host.endsWith('runescape.wiki') && u.pathname.startsWith('/images/')) return new Response(png(), { headers: { 'content-type': 'image/png' } });
  const res = await small(input, init);
  if (u.searchParams.get('page') === 'Money making guide') {
    const d = await res.json();
    if (typeof d.parse?.text === 'string') d.parse.text = grow(d.parse.text); else if (d.parse?.text?.['*']) d.parse.text['*'] = grow(d.parse.text['*']);
    return reply(d);
  }
  return res;
};
