export type PromptIntent =
  | 'chat'
  | 'code'
  | 'math'
  | 'writing'
  | 'learning'
  | 'strategy';

export type AssistantPersona = 'auto' | 'code' | 'writing' | 'tutor' | 'strategy';

export interface IntentAnalysis {
  intent: PromptIntent;
  label: string;
  phaseLabel: string;
  shouldDeepen: boolean;
  webLikely?: boolean;
  hasUrl?: boolean;
}

export interface CurrencyQuery {
  amount: number;
  from: string;
  to: string;
}

const LIVE_WEB_REGEX =
  /\b(actualit[eé]s?|news|derni[eè]res?|aujourd['’]hui|hier|cette semaine|ce mois|en direct|live|score|match|classement|qui a gagn[eé]|prix actuel|cours de|cours du|bourse|action|version actuelle|derni[eè]re version|sortie|release|2026|2027|cherche sur le web|recherche web|google|sources?|président|president|gouvernement|nouveau film|nouvel album)\b/i;

const HTTP_URL_REGEX = /https?:\/\/[^\s<>"')]+/i;

const WEATHER_TRIGGER_REGEX =
  /\b(m[eé]t[eé]o|quel temps|temps qu['’]il fait|temp[eé]rature|il pleut|pluie|soleil|neige|pr[eé]visions?)\b/i;

const STOP_CITY_WORDS = new Set([
  'aujourd',
  'hui',
  'demain',
  'hier',
  'ce',
  'cette',
  'cet',
  'maintenant',
  'dehors',
  'ici',
  'la',
  'le',
  'les',
  'un',
  'une',
  'week',
  'weekend',
  'semaine',
  'matin',
  'soir',
  'midi',
  'est',
  'il',
  'fait',
  'pour',
  'svp',
  'stp',
  'merci',
]);

const CURRENCY_ALIASES: Record<string, string> = {
  eur: 'EUR',
  euro: 'EUR',
  euros: 'EUR',
  '€': 'EUR',
  usd: 'USD',
  dollar: 'USD',
  dollars: 'USD',
  '$': 'USD',
  gbp: 'GBP',
  livre: 'GBP',
  livres: 'GBP',
  '£': 'GBP',
  chf: 'CHF',
  franc: 'CHF',
  francs: 'CHF',
  jpy: 'JPY',
  yen: 'JPY',
  yens: 'JPY',
  '¥': 'JPY',
  cad: 'CAD',
  try: 'TRY',
  lyre: 'TRY',
  lyres: 'TRY',
  mad: 'MAD',
  dirham: 'MAD',
  dirhams: 'MAD',
  dzd: 'DZD',
  dinar: 'DZD',
  dinars: 'DZD',
  brl: 'BRL',
  cny: 'CNY',
  yuan: 'CNY',
  aud: 'AUD',
  sek: 'SEK',
  nok: 'NOK',
  pln: 'PLN',
};

const CRYPTO_ALIASES: Array<[RegExp, string]> = [
  [/\b(bitcoin|btc)\b/i, 'bitcoin'],
  [/\b(ethereum|ether|eth)\b/i, 'ethereum'],
  [/\b(solana|sol)\b/i, 'solana'],
  [/\b(ripple|xrp)\b/i, 'ripple'],
  [/\b(bnb|binance coin)\b/i, 'binancecoin'],
  [/\b(dogecoin|doge)\b/i, 'dogecoin'],
  [/\b(cardano|ada)\b/i, 'cardano'],
  [/\b(litecoin|ltc)\b/i, 'litecoin'],
  [/\b(polkadot|dot)\b/i, 'polkadot'],
  [/\b(toncoin)\b/i, 'the-open-network'],
];

const TEXT_FILE_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'tsv',
  'json',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'py',
  'html',
  'htm',
  'css',
  'scss',
  'svg',
  'sql',
  'xml',
  'yml',
  'yaml',
  'log',
  'sh',
  'bash',
  'java',
  'c',
  'h',
  'cpp',
  'hpp',
  'cs',
  'go',
  'rs',
  'php',
  'rb',
  'swift',
  'kt',
  'toml',
  'ini',
]);

export function isSupportedTextFileName(filename: string): boolean {
  const lower = filename.trim().toLowerCase();
  if (!lower) return false;
  if (lower.endsWith('.env.example')) return true;
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return false;
  return TEXT_FILE_EXTENSIONS.has(lower.slice(dotIdx + 1));
}

export function extractWeatherCity(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || !WEATHER_TRIGGER_REGEX.test(trimmed)) return null;

  const prepMatch = trimmed.match(
    /(?:m[eé]t[eé]o|quel temps(?:\s+fait[- ]il)?|temps qu['’]il fait|temp[eé]rature|il pleut|pluie|soleil|neige|pr[eé]visions?)\s+(?:(?:pour|dans|sur|[àa]|de|d['’]|du|en)\s+)+([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’ -]{1,36})/i
  );

  let rawCandidate = prepMatch?.[1] ?? '';
  if (!rawCandidate) {
    const looseMatch = trimmed.match(
      /(?:[àa]|en|dans)\s+([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'’-]{1,28})/
    );
    rawCandidate = looseMatch?.[1] ?? '';
  }

  if (!rawCandidate) return null;

  const cleaned = rawCandidate
    .split(/[?!.,;:\n]+/)[0]
    .replace(/\b(?:aujourd['’]hui|demain|hier|ce\s+(?:matin|soir|midi|week[- ]?end)|cette\s+semaine|maintenant|en\s+ce\s+moment)\b/gi, ' ')
    .trim();

  const tokens = cleaned
    .split(/\s+/)
    .filter((word) => word.length > 0 && !STOP_CITY_WORDS.has(word.toLowerCase()));

  if (tokens.length === 0) return null;
  const city = tokens.slice(0, 3).join(' ').replace(/^['’-]+|['’-]+$/g, '').trim();
  if (city.length < 2) return null;
  return city;
}

function normalizeCurrencyToken(raw: string): string | null {
  const key = raw.trim().toLowerCase();
  return CURRENCY_ALIASES[key] ?? null;
}

export function extractCurrencyQuery(text: string): CurrencyQuery | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const tokenPat = '(euros?|eur|€|dollars?|usd|\\$|livres?|gbp|£|francs?|chf|yens?|jpy|¥|cad|try|lyres?|mad|dirhams?|dzd|dinars?|brl|cny|yuan|aud|sek|nok|pln)';
  const amountMatch = trimmed.match(
    new RegExp(`(\\d+(?:[.,\\s]\\d+)?)\\s*${tokenPat}\\s+(?:en|to|vers|=)\\s+${tokenPat}`, 'i')
  );
  if (amountMatch) {
    const numeric = Number(amountMatch[1].replace(/\s+/g, '').replace(',', '.'));
    const from = normalizeCurrencyToken(amountMatch[2]);
    const to = normalizeCurrencyToken(amountMatch[3]);
    if (Number.isFinite(numeric) && numeric > 0 && from && to && from !== to) {
      return { amount: numeric, from, to };
    }
  }

  const pairMatch = trimmed.match(
    new RegExp(`\\b(?:taux|cours|change|convertir|conversion)\\b[\\s\\S]{0,20}?\\b${tokenPat}(?:\\s+(?:en|vers|to)\\s+|\\s*[/→-]\\s*|\\s+)${tokenPat}(?![A-Za-zÀ-ÿ])`, 'i')
  );
  if (pairMatch) {
    const from = normalizeCurrencyToken(pairMatch[1]);
    const to = normalizeCurrencyToken(pairMatch[2]);
    if (from && to && from !== to) {
      return { amount: 1, from, to };
    }
  }

  return null;
}

export function extractCryptoIds(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const wantsPrice =
    /\b(prix|cours|combien|valeur|co[uû]te|vaut|variation|march[eé]|crypto|convert|euro|euros|eur|dollar|dollars|usd|aujourd['’]hui|actuel|live|direct)\b/i.test(
      trimmed
    );
  const found: string[] = [];
  for (const [regex, id] of CRYPTO_ALIASES) {
    if (regex.test(trimmed) && !found.includes(id)) {
      found.push(id);
    }
  }
  if (found.length === 0) return [];
  if (!wantsPrice && found.length === 1 && trimmed.split(/\s+/).length > 4) {
    return [];
  }
  return found.slice(0, 4);
}

export function needsLiveWebSearch(text: string): boolean {
  const normalized = text.trim();
  if (!normalized) return false;
  return LIVE_WEB_REGEX.test(normalized);
}

export function containsHttpUrl(text: string): boolean {
  return HTTP_URL_REGEX.test(text);
}

const CODE_REGEX =
  /\b(code|fonction|function|typescript|javascript|python|react|css|html|sql|api|bug|erreur|debug|fix|regex|algorithme|algo|classe|class|interface|type|boucle|tableau|array|json|script|bash|terminal|git|node|express|vite|nextjs|java|c\+\+|rust|go|php)\b|```/i;

const MATH_REGEX =
  /\b(calcul|combien|équation|equation|dérivée|derivee|intégrale|integrale|pourcentage|probabilité|probabilite|statistique|théorème|theoreme|démontre|demontre|résous|resous|logique|énigme|enigme|moyenne|médiane|variance|matrice|vecteur|fraction|racine|carré|puissance|binaire)\b|[0-9]+\s*[+\-*/^=]\s*[0-9]+/i;

const WRITING_REGEX =
  /\b(rédige|redige|écris|ecris|e-mail|email|mail|lettre|message|cv|motivation|pitch|post|linkedin|instagram|tiktok|tweet|slogan|texte|article|résume|resume|corrige|reformule|traduis|traduire|orthographe|grammaire|synthese|synthèse)\b/i;

const LEARNING_REGEX =
  /\b(explique|comment fonctionne|pourquoi|c'est quoi|cest quoi|définition|definition|différence|difference|apprends|apprendre|comprendre|analogie|débutant|debutant|cours|leçon|lecon|exemple simple)\b/i;

const STRATEGY_REGEX =
  /\b(plan|stratégie|strategie|roadmap|business|projet|lancer|organiser|prioriser|comparer|avantage|inconvénient|inconvenient|choisir|meilleur|decision|décision|budget|planning|objectif|étape|etape|idée|idee)\b/i;

export function analyzePromptIntent(
  text: string,
  persona: AssistantPersona = 'auto'
): IntentAnalysis {
  const normalized = text.trim();
  const webLikely = needsLiveWebSearch(normalized);
  const hasUrl = containsHttpUrl(normalized);
  const hasWeather = extractWeatherCity(normalized) !== null;
  const hasFinance = extractCurrencyQuery(normalized) !== null || extractCryptoIds(normalized).length > 0;

  if (persona === 'code') {
    return {
      intent: 'code',
      label: 'Code & Tech',
      phaseLabel: hasUrl ? 'Lecture du lien & code…' : 'Conception du code…',
      shouldDeepen: true,
      webLikely,
      hasUrl,
    };
  }
  if (persona === 'writing') {
    return {
      intent: 'writing',
      label: 'Rédaction',
      phaseLabel: hasUrl ? 'Lecture du lien & rédaction…' : 'Rédaction et style…',
      shouldDeepen: false,
      webLikely,
      hasUrl,
    };
  }
  if (persona === 'tutor') {
    return {
      intent: 'learning',
      label: 'Tuteur',
      phaseLabel: 'Préparation de l’explication…',
      shouldDeepen: false,
      webLikely,
      hasUrl,
    };
  }
  if (persona === 'strategy') {
    return {
      intent: 'strategy',
      label: 'Stratégie',
      phaseLabel: 'Structuration du plan…',
      shouldDeepen: true,
      webLikely,
      hasUrl,
    };
  }

  if (!normalized) {
    return {
      intent: 'chat',
      label: 'Auto',
      phaseLabel: 'Analyse de la demande…',
      shouldDeepen: false,
    };
  }

  if (hasWeather) {
    return {
      intent: 'chat',
      label: 'Météo',
      phaseLabel: 'Météo en direct…',
      shouldDeepen: false,
      webLikely: false,
      hasUrl,
    };
  }
  if (hasFinance) {
    return {
      intent: 'math',
      label: 'Finance',
      phaseLabel: 'Cours en direct…',
      shouldDeepen: false,
      webLikely: false,
      hasUrl,
    };
  }
  if (CODE_REGEX.test(normalized)) {
    return {
      intent: 'code',
      label: 'Code',
      phaseLabel: hasUrl ? 'Lecture du lien & code…' : 'Conception du code…',
      shouldDeepen: normalized.length > 100 || /debug|bug|erreur|architecture|optimis/i.test(normalized),
      webLikely,
      hasUrl,
    };
  }
  if (MATH_REGEX.test(normalized)) {
    return {
      intent: 'math',
      label: 'Logique',
      phaseLabel: 'Vérification du raisonnement…',
      shouldDeepen: true,
      webLikely,
      hasUrl,
    };
  }
  if (WRITING_REGEX.test(normalized)) {
    return {
      intent: 'writing',
      label: 'Rédaction',
      phaseLabel: hasUrl ? 'Lecture du lien & rédaction…' : 'Rédaction soignée…',
      shouldDeepen: false,
      webLikely,
      hasUrl,
    };
  }
  if (STRATEGY_REGEX.test(normalized)) {
    return {
      intent: 'strategy',
      label: 'Stratégie',
      phaseLabel: webLikely ? 'Recherche web & stratégie…' : 'Structuration de la réponse…',
      shouldDeepen: true,
      webLikely,
      hasUrl,
    };
  }
  if (LEARNING_REGEX.test(normalized)) {
    return {
      intent: 'learning',
      label: 'Pédagogie',
      phaseLabel: webLikely ? 'Recherche web & synthèse…' : 'Préparation d’une explication claire…',
      shouldDeepen: false,
      webLikely,
      hasUrl,
    };
  }

  return {
    intent: 'chat',
    label: 'Direct',
    phaseLabel: webLikely
      ? 'Recherche sur le web…'
      : hasUrl
        ? 'Lecture de la page web…'
        : 'Réflexion rapide…',
    shouldDeepen: normalized.length > 260,
    webLikely,
    hasUrl,
  };
}

const SUGGESTION_OPEN = '<<<EMS_NEXT:';
const SUGGESTION_CLOSE = '>>>';
const MEMORY_OPEN = '<<<EMS_MEM:';

export function extractMemoryNote(rawContent: string): {
  cleanContent: string;
  memoryNote: string | null;
} {
  const startIdx = rawContent.indexOf(MEMORY_OPEN);
  if (startIdx === -1) {
    const partialMatch = rawContent.match(/<(?:<(?:<(?:E(?:M(?:S(?:_(?:M(?:E(?:M(?::)?)?)?)?)?)?)?)?)?)?$/);
    if (partialMatch && partialMatch.index !== undefined && partialMatch[0].length >= 2) {
      return {
        cleanContent: rawContent.slice(0, partialMatch.index).trimEnd(),
        memoryNote: null,
      };
    }
    return { cleanContent: rawContent, memoryNote: null };
  }

  const endIdx = rawContent.indexOf(SUGGESTION_CLOSE, startIdx);
  const before = rawContent.slice(0, startIdx).trimEnd();
  if (endIdx === -1) {
    return { cleanContent: before, memoryNote: null };
  }

  const payload = rawContent
    .slice(startIdx + MEMORY_OPEN.length, endIdx)
    .replace(/\s+/g, ' ')
    .trim();
  const after = rawContent.slice(endIdx + SUGGESTION_CLOSE.length).trim();
  const cleanContent = after ? `${before}\n\n${after}` : before;
  const memoryNote = payload.length >= 3 && payload.length <= 120 ? payload : null;

  return { cleanContent, memoryNote };
}

export function extractSuggestions(rawContent: string): {
  cleanContent: string;
  suggestions: string[];
} {
  const startIdx = rawContent.indexOf(SUGGESTION_OPEN);
  if (startIdx === -1) {
    const partialMatch = rawContent.match(/<(?:<(?:<(?:E(?:M(?:S(?:_(?:N(?:E(?:X(?:T(?::)?)?)?)?)?)?)?)?)?)?)?$/);
    if (partialMatch && partialMatch.index !== undefined && partialMatch[0].length >= 2) {
      return {
        cleanContent: rawContent.slice(0, partialMatch.index).trimEnd(),
        suggestions: [],
      };
    }
    return { cleanContent: rawContent, suggestions: [] };
  }

  const endIdx = rawContent.indexOf(SUGGESTION_CLOSE, startIdx);
  const before = rawContent.slice(0, startIdx).trimEnd();
  if (endIdx === -1) {
    return { cleanContent: before, suggestions: [] };
  }

  const payload = rawContent.slice(startIdx + SUGGESTION_OPEN.length, endIdx);
  const after = rawContent.slice(endIdx + SUGGESTION_CLOSE.length).trim();
  const cleanContent = after ? `${before}\n\n${after}` : before;

  const suggestions = payload
    .split('|')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 4 && s.length <= 72)
    .slice(0, 3);

  return { cleanContent, suggestions };
}

export function extractMetaTags(rawContent: string): {
  cleanContent: string;
  suggestions: string[];
  memoryNote: string | null;
} {
  const memPass = extractMemoryNote(rawContent);
  const sugPass = extractSuggestions(memPass.cleanContent);
  // Also catch memory tags placed after suggestions
  const secondMem = memPass.memoryNote ? { cleanContent: sugPass.cleanContent, memoryNote: memPass.memoryNote } : extractMemoryNote(sugPass.cleanContent);
  return {
    cleanContent: secondMem.cleanContent,
    suggestions: sugPass.suggestions,
    memoryNote: secondMem.memoryNote,
  };
}

export function cleanSmartTitle(raw: string): string {
  const stripped = raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(bonjour|salut|hey|coucou|bonsoir)[,!.\s]+/i, '')
    .replace(/^(peux-tu|est-ce que tu peux|s'il te pla[iî]t|stp|svp|dis-moi|aide-moi [àa])[,\s]+/i, '')
    .trim();

  const source = stripped || raw.replace(/\s+/g, ' ').trim();
  if (!source) return 'Nouvelle session';

  const capitalized = source.charAt(0).toUpperCase() + source.slice(1);
  const maxLen = 46;
  if (capitalized.length <= maxLen) return capitalized;
  const sliced = capitalized.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cutoff = lastSpace >= 18 ? lastSpace : maxLen;
  return `${sliced.slice(0, cutoff).trim()}…`;
}

export type VoiceEmotion =
  | 'enthousiaste'
  | 'curieux'
  | 'calme'
  | 'urgent'
  | 'frustré'
  | 'réfléchi'
  | 'créatif';

export function detectVoiceEmotion(text: string): VoiceEmotion {
  const t = text.trim();
  if (!t) return 'calme';
  const lower = t.toLowerCase();

  if (/\b(urgent|vite|d[eé]p[eê]che|tout de suite|maintenant|asap|critique|bloqué|panne|secours)\b/i.test(lower)) {
    return 'urgent';
  }
  if (/\b(marre|nul|bug encore|marche pas|ne marche pas|impossible|énervé|frustré|catastrophe|horrible|gal[eè]re)\b/i.test(lower)) {
    return 'frustré';
  }
  if (/\b(g[eé]nial|super|incroyable|trop bien|adore|bravo|top|parfait|merci beaucoup|cool)\b|!{1,}/i.test(lower)) {
    return 'enthousiaste';
  }
  if (/\b(imagine|invente|cr[eé]e|brainstorm|concept|design|style|futur|original|histoire|id[eé]e)\b/i.test(lower)) {
    return 'créatif';
  }
  if (/\b(pourquoi|comment|c['’]est quoi|est-ce que|explique|diff[eé]rence|combien|qui|quoi|quand|o[uù])\b|\?/i.test(lower)) {
    return 'curieux';
  }
  if (/\b(analyse|compare|strat[eé]gie|avantages|risques|plan|r[eé]fl[eé]chis|pense|d[eé]cision)\b/i.test(lower)) {
    return 'réfléchi';
  }
  return 'calme';
}

export const CREATIVE_FRAMEWORKS: Array<{
  id: string;
  name: string;
  description: string;
  buildPrompt: (topic: string) => string;
}> = [
  {
    id: 'scamper',
    name: 'SCAMPER',
    description: '7 angles d’innovation : Substituer, Combiner, Adapter, Modifier…',
    buildPrompt: (topic) =>
      `Fais un brainstorming créatif puissant avec la méthode SCAMPER sur ce projet :\n« ${topic} »\nPour chaque lettre (Substituer, Combiner, Adapter, Modifier, Produire un autre usage, Éliminer, Réorganiser), propose 1 idée originale et actionnable, puis recommande le meilleur concept.`,
  },
  {
    id: 'bono',
    name: '6 Chapeaux de Bono',
    description: 'Analyse 360° : faits, émotions, risques, optimisme, créativité.',
    buildPrompt: (topic) =>
      `Analyse ce projet selon les 6 Chapeaux de Bono :\n« ${topic} »\nStructure chaque chapeau en 2 points concrets, puis termine par une décision claire et les 3 prochaines actions.`,
  },
  {
    id: 'names',
    name: 'Noms & Slogans',
    description: '10 noms mémorables + positioning + slogan percutant.',
    buildPrompt: (topic) =>
      `Propose 10 noms originaux, courts et mémorables pour :\n« ${topic} »\nClasse-les en tableau avec : Nom, Style (minimaliste / tech / audacieux), Slogan court (max 7 mots).`,
  },
  {
    id: 'pitch',
    name: 'Pitch Deck 6 slides',
    description: 'Structure complète prête à présenter en 2 minutes.',
    buildPrompt: (topic) =>
      `Construis un pitch deck concis en 6 slides pour :\n« ${topic} »\nSlides : Problème, Solution, Produit, Différenciation, Modèle, Prochaine étape. Ajoute un accrocheur pitch oral de 30 secondes à la fin.`,
  },
  {
    id: 'matrix',
    name: 'Matrice Impact / Effort',
    description: 'Classe 12 idées par gains rapides, projets majeurs et pari fou.',
    buildPrompt: (topic) =>
      `Génère 12 idées concrètes pour :\n« ${topic} »\nClasse-les dans un tableau Impact / Effort (Quick Wins, Gros Projets, Bonus, Pari audacieux) avec le premier pas pour chacune.`,
  },
  {
    id: 'twist',
    name: '10× Disruptif',
    description: 'Pousse le concept au niveau supérieur sans limite classique.',
    buildPrompt: (topic) =>
      `Imagine 5 versions radicalement plus ambitieuses et originales de :\n« ${topic} »\nPour chaque version : le concept en 1 phrase, ce qui la rend unique, et comment tester un MVP en 48h.`,
  },
];

