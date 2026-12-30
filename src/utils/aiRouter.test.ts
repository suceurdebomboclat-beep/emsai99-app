import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePromptIntent,
  cleanSmartTitle,
  containsHttpUrl,
  extractCryptoIds,
  extractCurrencyQuery,
  extractMetaTags,
  extractSuggestions,
  extractWeatherCity,
  isSupportedTextFileName,
  needsLiveWebSearch,
} from './aiRouter';

test('analyzePromptIntent detects code, math, writing, learning, and strategy intents', () => {
  assert.equal(analyzePromptIntent('Écris une fonction TypeScript pour trier un tableau').intent, 'code');
  assert.equal(analyzePromptIntent('Calcul 45 * 18 + 20% de remise').intent, 'math');
  assert.equal(analyzePromptIntent('Rédige un email pour mon client').intent, 'writing');
  assert.equal(analyzePromptIntent('Explique-moi comment fonctionne la gravité').intent, 'learning');
  assert.equal(analyzePromptIntent('Construis un plan de lancement pour mon projet').intent, 'strategy');
  assert.equal(analyzePromptIntent('Salut ça va ?').intent, 'chat');
});

test('analyzePromptIntent respects explicit persona override', () => {
  assert.equal(analyzePromptIntent('Salut', 'code').intent, 'code');
  assert.equal(analyzePromptIntent('Salut', 'writing').intent, 'writing');
  assert.equal(analyzePromptIntent('Salut', 'tutor').intent, 'learning');
  assert.equal(analyzePromptIntent('Salut', 'strategy').intent, 'strategy');
});

test('needsLiveWebSearch and containsHttpUrl detect web queries and links', () => {
  assert.equal(needsLiveWebSearch('Quelles sont les dernières actualités tech aujourd’hui ?'), true);
  assert.equal(needsLiveWebSearch('Explique la photosynthèse simplement'), false);
  assert.equal(needsLiveWebSearch('   '), false);

  assert.equal(containsHttpUrl('Résume https://example.com/article pour moi'), true);
  assert.equal(containsHttpUrl('Regarde http://localhost:3000'), true);
  assert.equal(containsHttpUrl('Pas de lien ici'), false);

  const webAnalysis = analyzePromptIntent('Dernières news sur https://example.com');
  assert.equal(webAnalysis.webLikely, true);
  assert.equal(webAnalysis.hasUrl, true);
});

test('extractWeatherCity parses French city queries cleanly', () => {
  assert.equal(extractWeatherCity('Quelle météo à Paris aujourd’hui ?'), 'Paris');
  assert.equal(extractWeatherCity('Quel temps fait-il à Lyon demain ?'), 'Lyon');
  assert.equal(extractWeatherCity('météo de Marseille'), 'Marseille');
  assert.equal(extractWeatherCity('Quel temps fait-il aujourd’hui ?'), null);
  assert.equal(extractWeatherCity('Explique React'), null);
});

test('extractCurrencyQuery and extractCryptoIds detect finance requests', () => {
  assert.deepEqual(extractCurrencyQuery('Combien font 100 euros en dollars ?'), {
    amount: 100,
    from: 'EUR',
    to: 'USD',
  });
  assert.deepEqual(extractCurrencyQuery('convertis 50 GBP en EUR'), {
    amount: 50,
    from: 'GBP',
    to: 'EUR',
  });
  assert.deepEqual(extractCurrencyQuery('taux euro dollar'), {
    amount: 1,
    from: 'EUR',
    to: 'USD',
  });
  assert.equal(extractCurrencyQuery('100 pommes en poires'), null);

  assert.deepEqual(extractCryptoIds('Quel est le prix du Bitcoin et Ethereum ?'), [
    'bitcoin',
    'ethereum',
  ]);
  assert.deepEqual(extractCryptoIds('cours solana'), ['solana']);
  assert.deepEqual(extractCryptoIds('Explique le fonctionnement de la blockchain'), []);
});

test('isSupportedTextFileName validates safe text and code extensions', () => {
  assert.equal(isSupportedTextFileName('notes.txt'), true);
  assert.equal(isSupportedTextFileName('script.py'), true);
  assert.equal(isSupportedTextFileName('data.csv'), true);
  assert.equal(isSupportedTextFileName('Component.tsx'), true);
  assert.equal(isSupportedTextFileName('photo.exe'), false);
  assert.equal(isSupportedTextFileName('archive.zip'), false);
});

test('extractSuggestions and extractMetaTags strip complete and partial tags cleanly', () => {
  const full = extractSuggestions(
    'Voici la réponse.\n<<<EMS_NEXT: Donner un exemple | Résumer en 3 points | Aller plus loin >>>'
  );
  assert.equal(full.cleanContent, 'Voici la réponse.');
  assert.deepEqual(full.suggestions, [
    'Donner un exemple',
    'Résumer en 3 points',
    'Aller plus loin',
  ]);

  const combined = extractMetaTags(
    'Parfait, je m’en souviendrai.\n<<<EMS_MEM: Prénom : Enes>>>\n<<<EMS_NEXT: Idée un | Idée deux | Idée trois >>>'
  );
  assert.equal(combined.cleanContent, 'Parfait, je m’en souviendrai.');
  assert.equal(combined.memoryNote, 'Prénom : Enes');
  assert.deepEqual(combined.suggestions, ['Idée un', 'Idée deux', 'Idée trois']);

  const streamingOpen = extractSuggestions('Début du texte <<<EMS_NEXT: Suite en');
  assert.equal(streamingOpen.cleanContent, 'Début du texte');
  assert.deepEqual(streamingOpen.suggestions, []);

  const streamingMem = extractMetaTags('Texte <<<EMS_ME');
  assert.equal(streamingMem.cleanContent, 'Texte');
  assert.equal(streamingMem.memoryNote, null);
});

test('cleanSmartTitle removes polite prefixes and capitalizes cleanly', () => {
  assert.equal(
    cleanSmartTitle('salut, peux-tu m’expliquer les bases du CSS ?'),
    'M’expliquer les bases du CSS ?'
  );
  assert.equal(cleanSmartTitle('   '), 'Nouvelle session');
});
