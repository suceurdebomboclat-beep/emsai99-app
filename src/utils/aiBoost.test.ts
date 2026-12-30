import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_SLASH_COMMANDS,
  computeVerifiedHints,
  countChecklistProgress,
  detectNaturalMemoryCommand,
  detectSlashCommand,
  detectUserLanguage,
  parseQuizJson,
  rankRelevantMemories,
  toggleChecklistItemInMarkdown,
} from './aiBoost.ts';

test('AI_SLASH_COMMANDS defines exactly 10 unique commands', () => {
  assert.equal(AI_SLASH_COMMANDS.length, 10);
  const ids = new Set(AI_SLASH_COMMANDS.map((c) => c.command));
  assert.equal(ids.size, 10);
});

test('detectSlashCommand parses command and body accurately', () => {
  const plan = detectSlashCommand('/plan Lancer mon site web');
  assert.ok(plan);
  assert.equal(plan.command.id, 'plan');
  assert.equal(plan.body, 'Lancer mon site web');

  const quiz = detectSlashCommand('  /QUIZ   Python bases ');
  assert.ok(quiz);
  assert.equal(quiz.command.id, 'quiz');
  assert.equal(quiz.body, 'Python bases');

  assert.equal(detectSlashCommand('/plan'), null);
  assert.equal(detectSlashCommand('/inconnu bonjour'), null);
  assert.equal(detectSlashCommand('bonjour /plan test'), null);
});

test('detectNaturalMemoryCommand extracts add and remove actions', () => {
  assert.deepEqual(detectNaturalMemoryCommand('Souviens-toi que je préfère le café noir.'), {
    type: 'add',
    value: 'je préfère le café noir',
  });
  assert.deepEqual(detectNaturalMemoryCommand('retiens que mon chat s’appelle Milo!'), {
    type: 'add',
    value: 'mon chat s’appelle Milo',
  });
  assert.deepEqual(detectNaturalMemoryCommand('Oublie café noir'), {
    type: 'remove',
    value: 'café noir',
  });
  assert.equal(detectNaturalMemoryCommand('Explique-moi la mémoire RAM'), null);
});

test('computeVerifiedHints verifies percentages, averages, units, and arithmetic', () => {
  const pct = computeVerifiedHints('Combien font 15% de 240 ?');
  assert.equal(pct[0]?.value, '36');

  const avg = computeVerifiedHints('Calcule la moyenne de 12, 15, 18');
  assert.match(avg[0]?.value ?? '', /^15 /);

  const kmToMi = computeVerifiedHints('Convertis 10 km en miles');
  assert.match(kmToMi[0]?.value ?? '', /6,2137/);

  const cToF = computeVerifiedHints('20 °C en °F');
  assert.match(cToF[0]?.value ?? '', /^68 /);

  const arith = computeVerifiedHints('Combien fait (12 + 8) * 3 ?');
  assert.equal(arith[0]?.value, '60');

  const dateSkip = computeVerifiedHints('RDV le 2026-12-30');
  assert.equal(dateSkip.length, 0);
});

test('rankRelevantMemories prioritizes matching facts and profile info', () => {
  const facts = Array.from({ length: 18 }, (_, i) => `Fait divers numéro ${i}`);
  facts.push('Mon prénom est Lucas');
  facts.push('Je développe un jeu en Rust et WebGL');
  const ranked = rankRelevantMemories(facts, 'Comment optimiser mon jeu Rust ?', 5);
  assert.equal(ranked.length, 5);
  assert.ok(ranked.includes('Je développe un jeu en Rust et WebGL'));
  assert.ok(ranked.includes('Mon prénom est Lucas'));
});

test('detectUserLanguage detects fr, en, es, tr, de', () => {
  assert.equal(detectUserLanguage('Bonjour comment est la météo aujourd’hui ?'), 'fr');
  assert.equal(detectUserLanguage('Hello how can you help me with the code please?'), 'en');
  assert.equal(detectUserLanguage('Hola gracias por la ayuda con el proyecto'), 'es');
  assert.equal(detectUserLanguage('Merhaba nasıl yardımcı olabilirsin teşekkürler'), 'tr');
  assert.equal(detectUserLanguage('Hallo danke für die Hilfe mit der App bitte'), 'de');
});

test('parseQuizJson validates and clamps answer indices', () => {
  const valid = parseQuizJson(
    JSON.stringify([
      { q: '2+2 ?', options: ['3', '4', '5'], answer: 1, explain: 'Addition simple.' },
      { q: 'Clamped?', options: ['A', 'B'], answer: 9 },
      { q: 'Invalid', options: ['OnlyOne'], answer: 0 },
    ])
  );
  assert.ok(valid);
  assert.equal(valid.length, 2);
  assert.equal(valid[0].answer, 1);
  assert.equal(valid[1].answer, 1);
  assert.equal(parseQuizJson('{not json'), null);
  assert.equal(parseQuizJson('[]'), null);
});

test('checklist progress and toggle work cleanly', () => {
  const md = ['# Plan', '- [ ] Étape 1', '- [x] Étape 2', '* [ ] Étape 3'].join('\n');
  assert.deepEqual(countChecklistProgress(md), { done: 1, total: 3 });

  const toggled = toggleChecklistItemInMarkdown(md, 0);
  assert.deepEqual(countChecklistProgress(toggled), { done: 2, total: 3 });
  assert.match(toggled, /- \[x\] Étape 1/);

  const untoggled = toggleChecklistItemInMarkdown(toggled, 1);
  assert.deepEqual(countChecklistProgress(untoggled), { done: 1, total: 3 });
  assert.match(untoggled, /- \[ \] Étape 2/);
});
