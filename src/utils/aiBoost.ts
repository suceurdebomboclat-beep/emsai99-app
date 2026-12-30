// Pure, deterministic AI boost utilities shared between client & server.
// Zero network, zero eval/Function.

export interface SlashAiCommand {
  id: string;
  command: string;
  label: string;
  shortTag: string;
  description: string;
  prompt: string;
  systemDirective: string;
}

export const AI_SLASH_COMMANDS: SlashAiCommand[] = [
  {
    id: 'plan',
    command: '/plan',
    label: 'Plan d’action interactif',
    shortTag: 'Plan',
    description: 'Checklist à cocher étape par étape avec priorités.',
    prompt: '/plan ',
    systemDirective:
      'Mode PLAN INTERACTIF : réponds par un plan clair divisé en phases courtes, avec 5 à 8 tâches formulées strictement en checklist Markdown `- [ ] Tâche précise` (cliquables dans l’interface) et termine par la priorité #1.',
  },
  {
    id: 'quiz',
    command: '/quiz',
    label: 'Quiz interactif cliquable',
    shortTag: 'Quiz',
    description: '4 questions QCM cliquables avec score en direct.',
    prompt: '/quiz ',
    systemDirective:
      'Mode QUIZ INTERACTIF : crée exactement 4 questions QCM progressives sur le sujet. Utilise STRICTEMENT ce format pour que l’interface affiche les cartes cliquables :\n' +
      '```ems-quiz\n' +
      '[{"q":"Question concise ?","options":["Choix A","Choix B","Choix C","Choix D"],"answer":1,"explain":"Explication courte."}]\n' +
      '```\n' +
      'où "answer" est l’index 0-based (0 à 3) de la bonne réponse. Ajoute une seule phrase d’intro avant le bloc.',
  },
  {
    id: 'critique',
    command: '/critique',
    label: 'Pour / Contre & Angle mort',
    shortTag: 'Débat',
    description: 'Double regard équilibré + verdict tranché.',
    prompt: '/critique ',
    systemDirective:
      'Mode DÉBAT & CRITIQUE : structure la réponse en 4 sections brèves : **Arguments pour**, **Arguments contre / risques**, **Angle mort souvent oublié**, **Verdict recommandé**. Sois direct et sans complaisance.',
  },
  {
    id: 'resume',
    command: '/resume',
    label: 'Résumé exécutif',
    shortTag: 'Résumé',
    description: 'Synthèse dense, décisions et actions à suivre.',
    prompt: '/resume ',
    systemDirective:
      'Mode RÉSUMÉ EXÉCUTIF : produis 1) **En bref** (2 lignes), 2) **Points clés** (3 à 5 puces denses), 3) **Décisions / Actions** en `- [ ] Action`.',
  },
  {
    id: 'code',
    command: '/code',
    label: 'Code prêt à l’emploi',
    shortTag: 'Code',
    description: 'Implémentation propre, typée et vérifiée.',
    prompt: '/code ',
    systemDirective:
      'Mode CODE EXPERT : livre directement le code complet, propre, moderne et vérifié (gestion d’erreurs, types stricts). Termine par 2 puces ultra-courtes sur les cas limites ou comment le lancer.',
  },
  {
    id: 'table',
    command: '/table',
    label: 'Tableau comparatif',
    shortTag: 'Tableau',
    description: 'Compare clairement les options et critères.',
    prompt: '/table ',
    systemDirective:
      'Mode TABLEAU COMPARATIF : présente la réponse dans un tableau Markdown clair (max 5 colonnes), suivi d’une recommandation en 1 ligne selon le besoin.',
  },
  {
    id: 'eli5',
    command: '/eli5',
    label: 'Expliquer simplement (ELI5)',
    shortTag: 'Simple',
    description: 'Analogie limpide + explication progressive.',
    prompt: '/eli5 ',
    systemDirective:
      'Mode SIMPLIFIÉ (ELI5) : commence par une analogie du quotidien en 2 phrases, puis explique l’idée en 3 points très simples sans jargon (ou défini entre parenthèses), et conclus par une phrase facile à retenir.',
  },
  {
    id: 'check',
    command: '/check',
    label: 'Audit & Vérification',
    shortTag: 'Audit',
    description: 'Repère les erreurs, biais et points à confirmer.',
    prompt: '/check ',
    systemDirective:
      'Mode AUDIT & VÉRIFICATION : examine attentivement l’affirmation, le texte ou le code. Classe ce qui est **Exact / Solide**, **Discutable ou imprécis**, **Erreurs ou risques**, puis donne la version corrigée ou la façon de vérifier.',
  },
  {
    id: 'idees',
    command: '/idees',
    label: 'Brainstorm Impact / Effort',
    shortTag: 'Idées',
    description: '6 idées originales classées par gain rapide.',
    prompt: '/idees ',
    systemDirective:
      'Mode IDÉES BOOSTÉ : propose 6 idées originales et concrètes (aucun cliché). Pour chacune : nom court, concept en 1 phrase, score Impact (1-5) et Effort (1-5). Mets la meilleure idée en avant à la fin.',
  },
  {
    id: 'trad',
    command: '/trad',
    label: 'Traduction naturelle',
    shortTag: 'Trad',
    description: 'FR ↔ EN / ES / TR / DE avec nuances.',
    prompt: '/trad ',
    systemDirective:
      'Mode TRADUCTION : traduis le texte de manière naturelle et idiomatique (FR→EN par défaut si la langue cible n’est pas précisée, sinon vers la langue demandée). Si pertinent, ajoute une variante plus concise ou plus formelle.',
  },
];

export interface DetectedSlashCommand {
  command: SlashAiCommand;
  body: string;
}

export function detectSlashCommand(text: string): DetectedSlashCommand | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith('/')) return null;
  const match = trimmed.match(/^(\/[a-z0-9éèê-]+)(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  const token = match[1].toLowerCase();
  const body = (match[2] ?? '').trim();
  const found = AI_SLASH_COMMANDS.find((c) => c.command === token);
  if (!found || !body) return null;
  return { command: found, body };
}

export interface NaturalMemoryAction {
  type: 'add' | 'remove';
  value: string;
}

export function detectNaturalMemoryCommand(text: string): NaturalMemoryAction | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 220) return null;

  const addMatch = trimmed.match(
    /^(?:souviens[- ]toi(?:\s+que)?|retiens(?:\s+que)?|m[eé]morise(?:\s+que)?|n['’]oublie pas(?:\s+que)?|note que)\s+(.+)$/i
  );
  if (addMatch && addMatch[1]) {
    const clean = addMatch[1].replace(/[.!]+$/, '').trim().slice(0, 140);
    if (clean.length >= 3) return { type: 'add', value: clean };
  }

  const removeMatch = trimmed.match(
    /^(?:oublie(?:\s+que)?|supprime de ta m[eé]moire|retire de ta m[eé]moire)\s+(.+)$/i
  );
  if (removeMatch && removeMatch[1]) {
    const clean = removeMatch[1].replace(/[.!]+$/, '').trim().slice(0, 140);
    if (clean.length >= 2) return { type: 'remove', value: clean };
  }

  return null;
}

// --- Deterministic Arithmetic & Unit Pre-Verifier (zero eval) ---

function safeArithmetic(expr: string): number | null {
  const cleaned = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
  if (!cleaned || !/^[0-9+\-*/().%^]+$/.test(cleaned)) return null;
  if (!/[+\-*/^%]/.test(cleaned)) return null;

  let pos = 0;
  function parseExpr(): number {
    let val = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }
  function parseTerm(): number {
    let val = parsePower();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/' || cleaned[pos] === '%')) {
      const op = cleaned[pos++];
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else if (op === '/') val = rhs === 0 ? NaN : val / rhs;
      else val = rhs === 0 ? NaN : val % rhs;
    }
    return val;
  }
  function parsePower(): number {
    let val = parseUnary();
    if (pos < cleaned.length && cleaned[pos] === '^') {
      pos += 1;
      val = Math.pow(val, parsePower());
    }
    return val;
  }
  function parseUnary(): number {
    if (cleaned[pos] === '+') {
      pos += 1;
      return parseUnary();
    }
    if (cleaned[pos] === '-') {
      pos += 1;
      return -parseUnary();
    }
    if (cleaned[pos] === '(') {
      pos += 1;
      const val = parseExpr();
      if (cleaned[pos] !== ')') return NaN;
      pos += 1;
      return val;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos += 1;
    if (pos === start) return NaN;
    return Number(cleaned.slice(start, pos));
  }

  const out = parseExpr();
  if (pos !== cleaned.length || !Number.isFinite(out)) return null;
  return out;
}

function fmtNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(4).replace(/\.?0+$/, '').replace('.', ',');
}

export interface VerifiedHint {
  label: string;
  value: string;
}

export function computeVerifiedHints(text: string): VerifiedHint[] {
  const hints: VerifiedHint[] = [];
  const trimmed = text.trim();
  if (!trimmed) return hints;

  // 1) Percentage: "15% de 240" or "20 % of 80"
  const pctMatch = trimmed.match(/(-?\d+(?:[.,]\d+)?)\s*%\s*(?:de|du|des|d['’]|of)\s+(-?\d+(?:[.,]\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1].replace(',', '.'));
    const base = Number(pctMatch[2].replace(',', '.'));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      hints.push({
        label: `${pctMatch[1]}% de ${pctMatch[2]}`,
        value: fmtNum((pct / 100) * base),
      });
    }
  }

  // 2) Average: "moyenne de 12, 15, 18"
  const avgMatch = trimmed.match(/\bmoyenne\s+(?:de|des|entre)\s+([0-9.,;\s+/et]+)/i);
  if (avgMatch) {
    const nums = (avgMatch[1].match(/-?\d+(?:[.,]\d+)?/g) ?? [])
      .map((s) => Number(s.replace(',', '.')))
      .filter(Number.isFinite);
    if (nums.length >= 2 && nums.length <= 50) {
      const sum = nums.reduce((a, b) => a + b, 0);
      hints.push({
        label: `Moyenne (${nums.length} valeurs)`,
        value: `${fmtNum(sum / nums.length)} (somme = ${fmtNum(sum)})`,
      });
    }
  }

  // 3) Unit conversions
  const unitMatch = trimmed.match(
    /(-?\d+(?:[.,]\d+)?)\s*(km|cm|mm|miles?|mi|m|kg|lbs?|lb|g|°?c|°?f|heures?|h|min(?:utes?)?)\s+(?:en|to|vers|=)\s+(km|cm|mm|miles?|mi|m|kg|lbs?|lb|g|°?c|°?f|heures?|h|min(?:utes?)?)(?![a-z])/i
  );
  if (unitMatch) {
    const val = Number(unitMatch[1].replace(',', '.'));
    const normUnit = (raw: string) => {
      const u = raw.toLowerCase().replace('°', '');
      if (u.startsWith('mile')) return 'mi';
      if (u.startsWith('lb')) return 'lb';
      if (u.startsWith('heure')) return 'h';
      if (u.startsWith('min')) return 'min';
      return u;
    };
    const u1 = normUnit(unitMatch[2]);
    const u2 = normUnit(unitMatch[3]);
    let res: number | null = null;
    if (u1 === 'km' && u2 === 'mi') res = val * 0.621371;
    else if (u1 === 'mi' && u2 === 'km') res = val * 1.60934;
    else if (u1 === 'km' && u2 === 'm') res = val * 1000;
    else if (u1 === 'm' && u2 === 'km') res = val / 1000;
    else if (u1 === 'm' && u2 === 'cm') res = val * 100;
    else if (u1 === 'cm' && u2 === 'm') res = val / 100;
    else if (u1 === 'cm' && u2 === 'mm') res = val * 10;
    else if (u1 === 'mm' && u2 === 'cm') res = val / 10;
    else if (u1 === 'kg' && u2 === 'lb') res = val * 2.20462;
    else if (u1 === 'lb' && u2 === 'kg') res = val * 0.453592;
    else if (u1 === 'kg' && u2 === 'g') res = val * 1000;
    else if (u1 === 'g' && u2 === 'kg') res = val / 1000;
    else if (u1 === 'c' && u2 === 'f') res = (val * 9) / 5 + 32;
    else if (u1 === 'f' && u2 === 'c') res = ((val - 32) * 5) / 9;
    else if (u1 === 'h' && u2 === 'min') res = val * 60;
    else if (u1 === 'min' && u2 === 'h') res = val / 60;
    if (res !== null && Number.isFinite(res)) {
      hints.push({
        label: `${unitMatch[1]} ${unitMatch[2]} → ${unitMatch[3]}`,
        value: `${fmtNum(res)} ${unitMatch[3]}`,
      });
    }
  }

  // 4) Inline arithmetic expression
  const exprMatch = trimmed.match(/([(\d][0-9.,\s+\-*/×÷^()%]*\d[)]?)/g);
  if (exprMatch) {
    for (const candidate of exprMatch) {
      const clean = candidate.trim();
      if (clean.length < 3 || clean.length > 80) continue;
      if (!/[+\-*/×÷^]/.test(clean)) continue;
      // Skip likely dates like 2026-12-30 or phone numbers
      if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) continue;
      const val = safeArithmetic(clean);
      if (val !== null) {
        hints.push({ label: clean, value: fmtNum(val) });
        break;
      }
    }
  }

  return hints.slice(0, 3);
}

// --- Smart Semantic Memory Recall Ranker ---

const STOP_FR = new Set([
  'le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'et', 'ou', 'est', 'sont',
  'pour', 'avec', 'dans', 'sur', 'pas', 'plus', 'que', 'qui', 'quoi', 'comment',
  'pourquoi', 'mon', 'ton', 'son', 'mes', 'tes', 'ses', 'nous', 'vous', 'ils',
  'je', 'tu', 'il', 'elle', 'on', 'ai', 'as', 'a', 'en', 'au', 'aux', 'ce', 'cette',
  'the', 'and', 'for', 'with', 'that', 'this', 'are', 'is', 'my', 'your',
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP_FR.has(w));
  return new Set(words);
}

export function rankRelevantMemories(
  facts: string[],
  query: string,
  limit = 12
): string[] {
  if (facts.length <= limit) return facts;
  const queryTokens = tokenize(query);
  const scored = facts.map((fact, idx) => {
    const tokens = tokenize(fact);
    let score = 0;
    for (const tok of queryTokens) {
      if (tokens.has(tok)) score += 3;
      else {
        for (const ft of tokens) {
          if (ft.length >= 4 && tok.length >= 4 && (ft.startsWith(tok.slice(0, 4)) || tok.startsWith(ft.slice(0, 4)))) {
            score += 1;
            break;
          }
        }
      }
    }
    // Slight boost for identity/profile facts and newer entries
    if (/(pr[eé]nom|nom|appelle|m[eé]tier|travail|vit|habite|langue|pr[eé]f[eè]re)/i.test(fact)) {
      score += 1.5;
    }
    score += idx / (facts.length * 10);
    return { fact, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.fact);
}

// --- Lightweight language detector ---

export type DetectedLang = 'fr' | 'en' | 'es' | 'tr' | 'de';

export function detectUserLanguage(text: string): DetectedLang {
  const lower = ` ${text.toLowerCase()} `;
  const scores: Record<DetectedLang, number> = { fr: 0, en: 0, es: 0, tr: 0, de: 0 };
  const frWords = [' le ', ' la ', ' les ', ' des ', ' est ', ' une ', ' pour ', ' avec ', ' dans ', ' comment ', ' je ', ' tu ', ' salut ', ' bonjour ', ' merci '];
  const enWords = [' the ', ' is ', ' are ', ' with ', ' for ', ' how ', ' what ', ' why ', ' can ', ' you ', ' hello ', ' please ', ' thanks '];
  const esWords = [' el ', ' los ', ' las ', ' por ', ' para ', ' con ', ' que ', ' hola ', ' gracias ', ' como '];
  const trWords = [' bir ', ' için ', ' ile ', ' ve ', ' merhaba ', ' teşekkür ', ' nasıl ', ' nedir ', ' selam '];
  const deWords = [' der ', ' die ', ' das ', ' und ', ' für ', ' mit ', ' wie ', ' hallo ', ' danke ', ' bitte '];
  for (const w of frWords) if (lower.includes(w)) scores.fr += 1;
  for (const w of enWords) if (lower.includes(w)) scores.en += 1;
  for (const w of esWords) if (lower.includes(w)) scores.es += 1;
  for (const w of trWords) if (lower.includes(w)) scores.tr += 1;
  for (const w of deWords) if (lower.includes(w)) scores.de += 1;
  if (/[éèêàçœù]/.test(lower)) scores.fr += 2;
  if (/[ğışİöüç]/.test(lower) && scores.tr > 0) scores.tr += 2;
  if (/[ñ¿¡]/.test(lower)) scores.es += 2;
  if (/[äöüß]/.test(lower)) scores.de += 1;

  let best: DetectedLang = 'fr';
  let bestScore = scores.fr;
  for (const lang of ['en', 'es', 'tr', 'de'] as DetectedLang[]) {
    if (scores[lang] > bestScore + 1) {
      best = lang;
      bestScore = scores[lang];
    }
  }
  return best;
}

// --- Interactive Quiz parser for `ems-quiz` fenced blocks ---

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  explain?: string;
}

export function parseQuizJson(raw: string): QuizQuestion[] | null {
  try {
    const parsed = JSON.parse(raw.trim());
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const valid: QuizQuestion[] = [];
    for (const item of parsed) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.q !== 'string' ||
        !Array.isArray(item.options) ||
        item.options.length < 2 ||
        typeof item.answer !== 'number'
      ) {
        continue;
      }
      const options = item.options
        .filter((o: unknown): o is string => typeof o === 'string' && o.trim().length > 0)
        .slice(0, 6);
      if (options.length < 2) continue;
      const answer = Math.min(Math.max(Math.floor(item.answer), 0), options.length - 1);
      valid.push({
        q: item.q.trim(),
        options,
        answer,
        explain: typeof item.explain === 'string' ? item.explain.trim() : undefined,
      });
    }
    return valid.length > 0 ? valid.slice(0, 10) : null;
  } catch {
    return null;
  }
}

export function countChecklistProgress(content: string): { done: number; total: number } {
  const matches = content.match(/^\s*[-*]\s+\[([ xX])\]\s+/gm);
  if (!matches || matches.length === 0) return { done: 0, total: 0 };
  let done = 0;
  for (const m of matches) {
    if (/\[[xX]\]/.test(m)) done += 1;
  }
  return { done, total: matches.length };
}

export function toggleChecklistItemInMarkdown(content: string, targetIndex: number): string {
  let idx = 0;
  return content.replace(/^(\s*[-*]\s+\[)([ xX])(\]\s+)/gm, (full, pre: string, state: string, post: string) => {
    const current = idx++;
    if (current !== targetIndex) return full;
    return `${pre}${state === ' ' ? 'x' : ' '}${post}`;
  });
}
