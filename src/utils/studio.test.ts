import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectVoiceEmotion } from './aiRouter.ts';
import { lintCodeBlock, polishFrenchTypography } from './syntaxGuard.ts';
import { answerOfflineQuery } from './offlineEngine.ts';
import { matchCustomPlugins } from './plugins.ts';
import { AI_FEATURES_50 } from '../data/aiFeatures.ts';

describe('EMS Studio utilities', () => {
  it('detects voice emotions accurately', () => {
    assert.equal(detectVoiceEmotion('Vite urgent j’ai une panne critique !'), 'urgent');
    assert.equal(detectVoiceEmotion('Génial merci beaucoup c’est top !'), 'enthousiaste');
    assert.equal(detectVoiceEmotion('Pourquoi le ciel est bleu ?'), 'curieux');
    assert.equal(detectVoiceEmotion('Imagine un concept original pour une app'), 'créatif');
    assert.equal(detectVoiceEmotion('Bonjour'), 'calme');
  });

  it('lints JSON and code blocks for syntax anomalies', () => {
    assert.equal(lintCodeBlock('{"ok": true}', 'json').length, 0);
    assert.ok(lintCodeBlock('{bad json', 'json').length > 0);
    assert.equal(lintCodeBlock('const x = [1, 2, (3 + 4)];', 'js').length, 0);
    assert.ok(lintCodeBlock('function f() { return (1 + 2; }', 'js').length > 0);
    assert.ok(lintCodeBlock('if (x = 5) {}', 'ts').some((i) => i.severity === 'warning'));
  });

  it('polishes French prose without corrupting code blocks', () => {
    const raw = 'Salut ! Voici du code :\n```js\nconst a = 1; // test:ok\n```';
    const out = polishFrenchTypography(raw);
    assert.ok(out.includes('const a = 1; // test:ok'));
    assert.ok(out.includes('Salut\u00A0!'));
  });

  it('answers offline queries safely without network', () => {
    assert.ok(answerOfflineQuery('(10 + 5) * 2', []).includes('30'));
    assert.ok(answerOfflineQuery('10 km en miles', []).includes('6,21'));
    assert.ok(answerOfflineQuery('mot de passe 16', []).includes('Mot de passe sécurisé'));
    assert.ok(answerOfflineQuery('ma mémoire', ['Je code en TS']).includes('Je code en TS'));
  });

  it('matches enabled custom plugins by trigger keyword', () => {
    const plugins = [
      { id: '1', name: 'SQL', trigger: '@sql', description: '', instruction: 'Use PostgreSQL', enabled: true },
      { id: '2', name: 'Off', trigger: '@off', description: '', instruction: 'Nope', enabled: false },
    ];
    const matched = matchCustomPlugins('Aide-moi @sql et @off', plugins);
    assert.equal(matched.length, 1);
    assert.equal(matched[0].name, 'SQL');
  });

  it('contains exactly 50 unique AI features', () => {
    assert.equal(AI_FEATURES_50.length, 50);
    const ids = new Set(AI_FEATURES_50.map((f) => f.id));
    assert.equal(ids.size, 50);
  });
});
