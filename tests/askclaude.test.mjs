// "Vraag Claude": de prompt met en zonder tick-tools, de lengtegrenzen en dat er geen geheimen in komen
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompt, claudeLink, aiLink, isAiUrl, snapshotBlock, scrub, roughGp, cleanContext, isClaudeUrl, DEFAULT_PROFILE, URL_MAX, SNAPSHOT_MAX, TEMPLATES } from '../web/src/lib/askClaude.js';

const NOW = new Date('2026-12-14T16:40:00Z');
const FAKE_TOKEN = 'Xq7_9vLkP2mN4rT8wYz1aB3cD5eF6gH0';

test('met tick-tools: korte prompt met ID\'s, de tools en geen data-dump', () => {
  const p = buildPrompt({ pagina: 'skills', titel: 'Skill guide Smithing', vraag: 'Plan naar level 55', context: { Skill: 'Smithing', 'Doel-level': 55 }, data: ['Smithing 46 (xp 469.000)', 'Mining 60'], tools: ['rs3_xp_cost'], mcp: true, now: NOW });
  assert.ok(p.startsWith(DEFAULT_PROFILE));
  assert.match(p, /Vraag \(vanuit tick\., Skill guide Smithing\): Plan naar level 55/);
  assert.match(p, /Context: Skill: Smithing · Doel-level: 55/);
  assert.match(p, /get_account, rs3_xp_cost/);
  assert.doesNotMatch(p, /Momentopname/);
  assert.doesNotMatch(p, /Mining 60/);
});

test('zonder tick-tools: momentopname met datum en tijd, en de opmerking dat het een momentopname is', () => {
  const p = buildPrompt({ pagina: 'ge', vraag: 'Is dit een goede flip?', context: { Item: 'Rune bar' }, data: ['Rune bar: instant buy 12.500, instant sell 12.100, volume 340/u, prijs van 16:32'], mcp: false, now: NOW });
  assert.match(p, /Momentopname uit tick\. \(.*2026.*; kan inmiddels verouderd zijn\)/);
  assert.match(p, /- Rune bar: instant buy 12\.500/);
  assert.match(p, /geen toegang tot tick\./);
  assert.doesNotMatch(p, /get_account/);
});

test('momentopname blijft onder ~2.500 tekens', () => {
  const data = Array.from({ length: 200 }, (_, i) => `Regel ${i}: ${'x'.repeat(60)}`);
  const s = snapshotBlock(data, { now: NOW });
  assert.ok(s.length <= SNAPSHOT_MAX, `te lang: ${s.length}`);
  assert.match(s, /… \(ingekort\)$/);
  assert.equal(snapshotBlock([], { now: NOW }), '');
});

test('lange prompt: boven de URL-grens kopiëren en een lege chat openen', () => {
  const kort = claudeLink('Hoi Claude');
  assert.equal(kort.tooLong, false);
  assert.equal(kort.url, 'https://claude.ai/new?q=Hoi%20Claude');
  const lang = claudeLink('é'.repeat(3000));
  assert.ok(lang.length > URL_MAX);
  assert.equal(lang.tooLong, true);
  assert.equal(lang.url, 'https://claude.ai/new');
  assert.equal(claudeLink('x', { target: 'desktop' }).url, 'claude://claude.ai/new?q=x');
  assert.ok(isClaudeUrl(kort.url) && isClaudeUrl('claude://claude.ai/new?q=x') && isClaudeUrl('https://claude.ai/new'));
  assert.ok(!isClaudeUrl('https://evil.example/new?q=x') && !isClaudeUrl('https://claude.ai.evil.com/new') && !isClaudeUrl('file:///C:/x'));
});

test('geen geheimen: sleutel, koppelcode, paden en IP\'s komen er nooit in', () => {
  const state = { token: FAKE_TOKEN, lanCode: 'k9F2xQ7mZ', dataDir: 'C:\\Users\\Sensei\\AppData\\Roaming\\tick\\data', ip: '192.168.1.23' };
  const p = buildPrompt({
    pagina: 'settings', vraag: `Waarom werkt de koppeling met ${state.token} niet op http://192.168.1.23:5190/?k=${state.lanCode}?`,
    context: { Skill: 'Smithing', token: state.token, Koppelcode: state.lanCode, 'Data-map': state.dataDir, IP: state.ip, Sleutel: 'abc' },
    data: [`Bestand: ${state.dataDir}\\tick.db`, `Bearer ${FAKE_TOKEN}`, 'Pad: /home/sensei/.config/tick'],
    mcp: false, now: NOW, secrets: [state.lanCode],
  });
  for (const s of [FAKE_TOKEN, state.lanCode, '192.168.1.23', 'AppData', 'Sensei\\', '/home/sensei']) assert.ok(!p.includes(s), `lekt: ${s}`);
  assert.match(p, /Skill: Smithing/);
  assert.match(scrub(`sleutel ${FAKE_TOKEN} en nog wat`), /\[verwijderd\]/);
});

test('cash en bezittingen alleen op Vermogen en GE, en dan afgerond', () => {
  assert.deepEqual(cleanContext({ Cash: 40_123_456, Item: 'Rune bar' }, 'skills'), [['Item', 'Rune bar']]);
  assert.deepEqual(cleanContext({ Cash: 40_123_456 }, 'wealth'), [['Cash', '~40M']]);
  assert.equal(roughGp(1_234_567_890), '~1,2B');
  assert.equal(roughGp(45_600), '~46K');
  assert.equal(roughGp('x'), null);
});

test('sjablonen: dezelfde vragen als de MCP-prompts, met en zonder tools', () => {
  assert.match(TEMPLATES.skill_plan.text({ skill: 'Herblore', level: 90 }), /rs3_xp_cost/);
  assert.doesNotMatch(TEMPLATES.skill_plan.vraag({ skill: 'Herblore', level: 90 }), /rs3_xp_cost|get_/);
  for (const [k, t] of Object.entries(TEMPLATES)) assert.ok(t.vraag && t.text, `sjabloon ${k} mist een variant`);
});

test('ChatGPT en de Codex-app: links vullen de vraag in, en te lang = lege chat', () => {
  assert.equal(aiLink('Hoi & co', { target: 'chatgpt' }).url, 'codex://new?prompt=Hoi%20%26%20co');
  assert.equal(aiLink('x', { target: 'chatgptweb' }).url, 'https://chatgpt.com/?q=x');
  assert.equal(aiLink('é'.repeat(3000), { target: 'chatgpt' }).url, 'codex://threads/new');
  assert.equal(aiLink('é'.repeat(3000), { target: 'chatgptweb' }).url, 'https://chatgpt.com/');
  for (const u of ['codex://new?prompt=x', 'codex://threads/new', 'https://chatgpt.com/?q=x', 'https://chatgpt.com/']) assert.ok(isAiUrl(u), u);
  // Geen werkmap, geen andere pagina's of parameters
  for (const u of ['codex://new?path=C%3A%5C', 'codex://new?prompt=x&path=C%3A%5C', 'codex://settings', 'https://chatgpt.com/g/xyz?q=x', 'https://chatgpt.com/?q=x&model=o1', 'http://chatgpt.com/?q=x', 'https://chatgpt.com.evil.io/?q=x']) assert.ok(!isAiUrl(u), u);
});

test('desktop-app: de brug opent alleen links naar een nieuwe chat (Claude, ChatGPT)', async () => {
  const { isAiUrl: brug } = await import('../electron/urls.mjs');
  assert.ok(brug('codex://new?prompt=Hoi') && brug('https://chatgpt.com/?q=Hoi') && brug('codex://threads/new'));
  assert.ok(!brug('codex://new?path=C%3A%5CUsers') && !brug('codex://settings') && !brug('https://chatgpt.com/c/123'));
});

test('desktop-app: de brug opent alleen Claude-links', async () => {
  const { isClaudeUrl: ok } = await import('../electron/urls.mjs');
  assert.ok(ok('https://claude.ai/new?q=Hoi') && ok('claude://claude.ai/new?q=Hoi') && ok('claude://claude.ai/new'));
  assert.ok(!ok('https://claude.ai/settings') && !ok('claude://cowork/new?folder=C:/') && !ok('http://claude.ai/new') && !ok('https://claude.ai/new?q=a#x') && !ok(`https://claude.ai/new?q=${'a'.repeat(20000)}`));
});
