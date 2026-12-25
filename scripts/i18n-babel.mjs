// Vertaalt tick. tijdens het bouwen. De code blijft gewoon Nederlands: bij elke tekst die in web/src/i18n/en.json staat,
// zet dit de Engelse versie ernaast. Welke je ziet, hangt af van __tickEn in web/index.html.
// Een sleutel is de Nederlandse tekst, met {0}, {1} op de plek van waarden. Met "Bestand.jsx::tekst" vertaal je hem in één bestand anders.
import path from 'node:path';

const ATTR = new Set(['className', 'class', 'style', 'key', 'id', 'type', 'href', 'src', 'to', 'viewBox', 'd', 'role', 'rel', 'target', 'fill', 'stroke', 'name', 'htmlFor', 'referrerPolicy', 'loading', 'autoComplete', 'inputMode', 'transform', 'strokeLinecap', 'strokeLinejoin', 'dataKey']);
export const clean = (s) => s.split(/\r\n|\n|\r/).map((l, i, a) => { let x = l.replace(/\t/g, ' '); if (i) x = x.replace(/^ +/, ''); if (i < a.length - 1) x = x.replace(/ +$/, ''); return x; }).filter(Boolean).join(' ');
const split = (s) => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); return [m[1], m[2], m[3]]; };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export default function i18n(babel, { catalog = {}, onText }) {
  const { types: t } = babel, done = new WeakSet();
  // "~woord" geldt alleen voor losse tekst op het scherm, niet voor een los woord in de code (dat kan een naam van een stand zijn)
  const find = (state, key, text) => { const f = path.basename(state.filename || ''), l = [`${f}::${key}`, key]; if (text) l.unshift(`${f}::~${key}`, `~${key}`); const k = l.find((x) => has(catalog, x)); return k ? catalog[k] : null; };
  const str = (v) => { const n = t.stringLiteral(v); done.add(n); return n; };
  const flag = () => t.identifier('__tickEn'); // staat al vast voordat de app laadt (web/index.html)
  const skip = (p) => {
    const a = p.findParent((x) => x.isJSXAttribute() || x.isJSXElement() || x.isStatement());
    if (a?.isJSXAttribute() && ATTR.has(String(a.node.name.name))) return !/confirm/.test(a.node.name.name);
    return p.findParent((x) => x.isImportDeclaration() || x.isExportNamedDeclaration() && x.node.source || x.isExportAllDeclaration());
  };
  return {
    name: 'tick-i18n',
    visitor: {
      JSXText: { exit(p, state) {
        const [a, key, b] = split(clean(p.node.value)); if (!key) return;
        onText?.(key, state.filename, p.node.loc?.start.line);
        const e = find(state, key, true); if (e == null || e === key) return;
        const c = t.jsxExpressionContainer(t.conditionalExpression(flag(), str(a + e + b), str(a + key + b)));
        p.replaceWith(c); p.skip();
      } },
      StringLiteral: { exit(p, state) {
        if (done.has(p.node) || skip(p) || p.parentPath.isTSLiteralType?.()) return;
        const [a, key, b] = split(p.node.value); if (!key) return;
        const isKey = p.parentPath.isObjectProperty() && p.key === 'key' && !p.parent.computed;
        onText?.(key, state.filename, p.node.loc?.start.line, isKey ? 'key' : '');
        const whole = p.node.value !== key && has(catalog, p.node.value) ? catalog[p.node.value] : null; // ' en ' is iets anders dan de meervouds-'en'
        const e = whole ?? find(state, key); if (e == null || e === key || (whole == null && (a || b) && key === 'en')) return;
        const c = t.conditionalExpression(flag(), str(whole ?? a + e + b), str(a + key + b));
        if (isKey) { p.parent.computed = true; p.replaceWith(c); } else p.replaceWith(p.parentPath.isJSXAttribute() ? t.jsxExpressionContainer(c) : c);
        p.skip();
      } },
      // { Overslaan: … } in de gegevens voor AI: een label met een hoofdletter
      ObjectProperty: { exit(p, state) {
        const k = p.node.key; if (p.node.computed || p.node.shorthand || k.type !== 'Identifier' || !/^[A-Z][a-z]/.test(k.name) || !p.parentPath.isObjectExpression()) return;
        onText?.(k.name, state.filename, p.node.loc?.start.line, 'key');
        const e = find(state, k.name); if (e == null || e === k.name) return;
        p.node.computed = true; p.node.key = t.conditionalExpression(flag(), str(e), str(k.name));
      } },
      TemplateLiteral: { exit(p, state) {
        if (done.has(p.node) || p.parentPath.isTaggedTemplateExpression() || skip(p)) return;
        const raw = p.node.quasis.map((q, i) => q.value.cooked + (i < p.node.expressions.length ? `{${i}}` : '')).join(''), [a, key, b] = split(raw);
        if (!key.replace(/\{\d+\}/g, '').trim()) return;
        onText?.(key, state.filename, p.node.loc?.start.line);
        const e = find(state, key); if (e == null || e === key) return;
        const parts = (a + e + b).split(/\{(\d+)\}/), q = [], x = [];
        parts.forEach((s, i) => { if (i % 2) x.push(t.cloneNode(p.node.expressions[+s], true)); else q.push(t.templateElement({ raw: s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${'), cooked: s }, i === parts.length - 1)); });
        const n = t.templateLiteral(q, x); done.add(n); done.add(p.node);
        p.replaceWith(t.conditionalExpression(flag(), n, p.node)); p.skip();
      } },
    },
  };
}
