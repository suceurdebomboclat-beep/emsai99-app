import type {
  ChatMessage,
  ChatPreferences,
  Conversation,
  FlowAccent,
  ModelTier,
  PromptTemplate,
  ResponseFormat,
  SpeedMode,
  ThinkingLevel,
} from '../types/chat';

export const APP_NAME = 'EMS';
export const STUDIO_NAME = "Ems Studio's";
export const CREATORS = 'Enes Akbulut et Emir';
export const STUDIO_CREDIT = `${STUDIO_NAME} · Par ${CREATORS}`;
export const DEFAULT_CONVERSATION_TITLE = 'Nouvelle session';
export const PLAN_DURATION_MONTHS = 3;
export const PLAN_DURATION_DAYS = 90;
export const PLAN_DURATION_MS = PLAN_DURATION_DAYS * 24 * 60 * 60 * 1000;
export const PRO_PRICE_EUR = 4.99;
export const ULTRA_PRICE_EUR = 7.99;
export const PRO_PRICE_LABEL = '4,99 € / 3 mois';
export const ULTRA_PRICE_LABEL = '7,99 € / 3 mois';
export const FREE_MEMORY_LIMIT = 50;
export const PRO_MEMORY_LIMIT = 50;
export const ULTRA_MEMORY_LIMIT = 100;

export function hasTierAccess(userPlan: import('../types/chat').PlanTier, requiredTier: import('../types/chat').PlanTier): boolean {
  const rank: Record<import('../types/chat').PlanTier, number> = {
    free: 0,
    pro: 1,
    ultra: 2,
  };
  return rank[userPlan] >= rank[requiredTier];
}

export function getMemoryLimit(plan: import('../types/chat').PlanTier): number {
  return plan === 'ultra' ? ULTRA_MEMORY_LIMIT : PRO_MEMORY_LIMIT;
}

export function getDaysRemaining(expiresAt: number | null | undefined, now = Date.now()): number {
  if (!expiresAt || !Number.isFinite(expiresAt) || expiresAt <= now) return 0;
  return Math.max(1, Math.ceil((expiresAt - now) / (24 * 60 * 60 * 1000)));
}

export function formatRemainingDays(days: number): string {
  if (days <= 0) return 'Expiré';
  if (days === 1) return '1 jour restant';
  return `${days} jours restants`;
}

export function getPlanDisplayName(plan: import('../types/chat').PlanTier): string {
  if (plan === 'ultra') return 'EMS Ultra';
  if (plan === 'pro') return 'EMS Pro';
  return 'Gratuit';
}

export interface ModelPreset {
  value: ModelTier;
  label: string;
  shortLabel: string;
  mobileLabel: string;
  badge: string;
  description: string;
  requiresTier: import('../types/chat').PlanTier;
}

export const MODEL_PRESETS: ModelPreset[] = [
  {
    value: 'standard',
    label: 'EMS Standard',
    shortLabel: 'Standard',
    mobileLabel: 'Standard',
    badge: 'Gratuit',
    description: 'Vitesse éclair · Assistant complet sans limite.',
    requiresTier: 'free',
  },
  {
    value: 'pro',
    label: 'EMS Pro',
    shortLabel: 'Pro',
    mobileLabel: 'Pro',
    badge: 'Pro',
    description: 'Vitesse éclair · Code, maths, rédaction & lecture PDF.',
    requiresTier: 'pro',
  },
  {
    value: 'ultra',
    label: 'EMS Ultra',
    shortLabel: 'Ultra',
    mobileLabel: 'Ultra',
    badge: 'Ultra',
    description: 'Vitesse éclair · Raisonnement expert double-vérifié & mémoire ×2.',
    requiresTier: 'ultra',
  },
];

export const SPEED_MODE_TO_THINKING: Record<SpeedMode, ThinkingLevel> = {
  turbo: 'minimal',
  balanced: 'low',
  deep: 'medium',
};

export const SPEED_PRESETS: Array<{
  value: SpeedMode;
  label: string;
  shortLabel: string;
  mobileLabel: string;
  description: string;
}> = [
  {
    value: 'turbo',
    label: 'Rapide',
    shortLabel: 'Rapide',
    mobileLabel: 'Vif',
    description: 'Réponse immédiate et fluide.',
  },
  {
    value: 'balanced',
    label: 'Équilibré',
    shortLabel: 'Équilibré',
    mobileLabel: 'Auto',
    description: 'Bon compromis vitesse et recul.',
  },
  {
    value: 'deep',
    label: 'Précis',
    shortLabel: 'Précis',
    mobileLabel: 'Fin',
    description: 'Analyse plus approfondie.',
  },
];

export const PERSONA_PRESETS: Array<{
  value: 'auto' | 'code' | 'writing' | 'tutor' | 'strategy';
  label: string;
  description: string;
}> = [
  { value: 'auto', label: 'Auto', description: 'S’adapte seul à chaque question.' },
  { value: 'code', label: 'Code', description: 'Précision dev & exemples propres.' },
  { value: 'writing', label: 'Rédaction', description: 'Style naturel, net et percutant.' },
  { value: 'tutor', label: 'Tuteur', description: 'Explications claires et analogies.' },
  { value: 'strategy', label: 'Stratégie', description: 'Plans d’action et analyse structurée.' },
];

export const FLOW_ACCENTS: Array<{
  value: FlowAccent;
  label: string;
  swatchFrom: string;
  swatchTo: string;
}> = [
  { value: 'cobalt', label: 'Cobalt Flow', swatchFrom: '#3B82F6', swatchTo: '#22D3EE' },
  { value: 'emerald', label: 'Émeraude', swatchFrom: '#10B981', swatchTo: '#2DD4BF' },
  { value: 'solar', label: 'Solaire', swatchFrom: '#F97316', swatchTo: '#FBBF24' },
  { value: 'crimson', label: 'Crimson', swatchFrom: '#F43F5E', swatchTo: '#FB923C' },
  { value: 'mono', label: 'Pur OLED', swatchFrom: '#FFFFFF', swatchTo: '#71717A' },
];

export const RESPONSE_FORMATS: Array<{
  value: ResponseFormat;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  { value: 'default', label: 'Libre', shortLabel: 'Libre', description: 'Format naturel adapté.' },
  { value: 'bullets', label: 'Points clés', shortLabel: 'Points', description: 'Liste claire et scannable.' },
  { value: 'table', label: 'Tableau', shortLabel: 'Tableau', description: 'Comparatif structuré.' },
  { value: 'steps', label: 'Étapes', shortLabel: 'Étapes', description: 'Plan numéroté 1, 2, 3.' },
  { value: 'code', label: 'Code direct', shortLabel: 'Code', description: 'Maximum de code, minimal texte.' },
];

export const DEFAULT_PREFERENCES: ChatPreferences = {
  style: 'balanced',
  thinkingLevel: 'minimal',
  speedMode: 'turbo',
  persona: 'auto',
  responseFormat: 'default',
  accent: 'mono',
  modelTier: 'standard',
  webSearchMode: 'auto',
  customInstruction: '',
  memoryFacts: [],
  autoPolish: true,
  offlineOnly: false,
  creativeBoost: false,
  multiAgentDefault: false,
  enabledPlugins: [
    'weather',
    'finance',
    'crypto',
    'web_news',
    'wikipedia',
    'duckduckgo',
    'url_reader',
    'file_reader',
    'syntax_guard',
    'pdf_epub',
    'math_engine',
    'svg_studio',
  ],
  customPlugins: [],
};

export type StarterCategory = 'all' | 'code' | 'writing' | 'study' | 'business';

export const LAUNCHPAD_CATEGORIES: Array<{ value: StarterCategory; label: string }> = [
  { value: 'all', label: 'Tous' },
  { value: 'code', label: 'Code' },
  { value: 'writing', label: 'Rédaction' },
  { value: 'study', label: 'Études' },
  { value: 'business', label: 'Business' },
];

export const WORKSPACE_STARTERS: Array<{
  id: string;
  category: string;
  group: Exclude<StarterCategory, 'all'>;
  title: string;
  description: string;
  prompt: string;
}> = [
  {
    id: 'who',
    category: 'Découvrir',
    group: 'business',
    title: 'Qui est EMS ?',
    description: 'Découvrir ce que je peux faire pour toi et qui m’a créé.',
    prompt: 'Présente-toi brièvement en tant qu’EMS et dis qui t’a créé.',
  },
  {
    id: 'code',
    category: 'Développer',
    group: 'code',
    title: 'Composant interactif HTML',
    description: 'Générer une mini-app HTML/CSS/JS prête à prévisualiser.',
    prompt: 'Crée un fichier HTML complet avec un minuteur Pomodoro moderne et minimaliste (CSS et JS intégrés, thème sombre élégant).',
  },
  {
    id: 'write',
    category: 'Rédiger',
    group: 'writing',
    title: 'Un e-mail percutant',
    description: 'Message professionnel clair, naturel et prêt à envoyer.',
    prompt: 'Rédige un e-mail professionnel courtois et direct pour relancer un client après l’envoi d’un devis.',
  },
  {
    id: 'learn',
    category: 'Comprendre',
    group: 'study',
    title: 'Expliquer simplement',
    description: 'Rendre une notion complexe limpide avec une analogie.',
    prompt: 'Explique-moi simplement comment fonctionne la cryptographie à clé publique avec une analogie du quotidien.',
  },
  {
    id: 'ts',
    category: 'TypeScript',
    group: 'code',
    title: 'Fonction utilitaire typée',
    description: 'Écrire une fonction debounce générique et proprement testée.',
    prompt: 'Écris une fonction TypeScript générique de debounce proprement typée avec un exemple concret.',
  },
  {
    id: 'plan',
    category: 'Stratégie',
    group: 'business',
    title: 'Plan de lancement 30 jours',
    description: 'Structurer un projet de zéro avec des priorités nettes.',
    prompt: 'Construis un plan de lancement concret sur 30 jours pour une nouvelle application mobile destinée aux étudiants.',
  },
  {
    id: 'pitch',
    category: 'Rédiger',
    group: 'writing',
    title: 'Pitch en 30 secondes',
    description: 'Captiver son audience dès la première phrase.',
    prompt: 'Écris 3 variantes d’un pitch percutant de 30 secondes pour présenter un projet créatif innovant.',
  },
  {
    id: 'quiz',
    category: 'Réviser',
    group: 'study',
    title: 'Quiz express interactif',
    description: 'Tester tes connaissances en 5 questions progressives.',
    prompt: 'Fais-moi un quiz de 5 questions progressives sur l’histoire du web moderne avec les réponses corrigées à la fin.',
  },
];

export const SURPRISE_PROMPTS: string[] = [
  'Crée un petit jeu HTML/CSS/JS du serpent ou de mémoire moderne dans un seul bloc de code HTML.',
  'Compare en tableau clair React, Vue et Svelte pour lancer un site rapide en 2026.',
  'Explique le paradoxe de Fermi comme si j’avais 14 ans, avec 3 théories fascinantes.',
  'Invente 5 noms originaux et mémorables pour un studio de design digital avec un slogan court chacun.',
  'Donne-moi une routine de productivité réaliste de 90 minutes pour avancer sur un gros projet.',
  'Écris un script Python propre qui trie les fichiers d’un dossier Téléchargements par type.',
];

export const REFINE_ACTIONS: Array<{ id: string; label: string; prompt: string }> = [
  { id: 'shorter', label: 'Plus court', prompt: 'Fais-en une version nettement plus courte et directe.' },
  { id: 'detailed', label: 'Détailler', prompt: 'Développe ta réponse précédente avec plus de détails et un exemple concret.' },
  { id: 'table', label: 'En tableau', prompt: '/table Transforme ta réponse précédente en tableau comparatif clair.' },
  { id: 'eli5', label: 'Simplifier', prompt: '/eli5 Réexplique ta réponse précédente très simplement avec une analogie.' },
  { id: 'debate', label: 'Pour / Contre', prompt: '/critique Fais une analyse Pour / Contre et angle mort de ta réponse précédente.' },
  { id: 'check', label: 'Vérifier', prompt: '/check Vérifie les faits, hypothèses et limites de ta réponse précédente.' },
  { id: 'en', label: 'EN ↔ FR', prompt: '/trad Traduis ta réponse précédente dans l’autre langue (FR vers EN, ou EN vers FR).' },
];

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'plan',
    command: '/plan',
    label: 'Plan d’action interactif',
    description: 'Checklist cliquable étape par étape avec priorités.',
    prompt: '/plan ',
  },
  {
    id: 'quiz',
    command: '/quiz',
    label: 'Quiz interactif cliquable',
    description: '4 questions QCM interactives avec score en direct.',
    prompt: '/quiz ',
  },
  {
    id: 'critique',
    command: '/critique',
    label: 'Pour / Contre & Verdict',
    description: 'Double regard équilibré, risques et angle mort.',
    prompt: '/critique ',
  },
  {
    id: 'resumer',
    command: '/resume',
    label: 'Résumé exécutif',
    description: 'Synthèse dense, points clés et actions.',
    prompt: '/resume ',
  },
  {
    id: 'code',
    command: '/code',
    label: 'Code prêt à l’emploi',
    description: 'Écrire ou corriger une fonction proprement.',
    prompt: '/code ',
  },
  {
    id: 'table',
    command: '/table',
    label: 'Tableau comparatif',
    description: 'Compare clairement les options et critères.',
    prompt: '/table ',
  },
  {
    id: 'eli5',
    command: '/eli5',
    label: 'Expliquer simplement (ELI5)',
    description: 'Analogie limpide + explication progressive.',
    prompt: '/eli5 ',
  },
  {
    id: 'check',
    command: '/check',
    label: 'Audit & Vérification',
    description: 'Repérer erreurs, imprécisions et biais.',
    prompt: '/check ',
  },
  {
    id: 'idees',
    command: '/idees',
    label: 'Brainstorm Impact / Effort',
    description: '6 idées originales scorées par gain rapide.',
    prompt: '/idees ',
  },
  {
    id: 'trad',
    command: '/trad',
    label: 'Traduction naturelle',
    description: 'FR ↔ EN / ES / TR / DE avec nuances.',
    prompt: '/trad ',
  },
  {
    id: 'corriger',
    command: '/corriger',
    label: 'Corriger et améliorer',
    description: 'Corriger l’orthographe et fluidifier le style.',
    prompt: 'Corrige les fautes et améliore la fluidité de ce texte sans changer son sens :\n\n',
  },
  {
    id: 'email',
    command: '/email',
    label: 'Rédiger un e-mail',
    description: 'Message pro court et prêt à envoyer.',
    prompt: 'Rédige un e-mail professionnel court, naturel et efficace concernant :\n\n',
  },
];

export const QUICK_FOLLOWUPS: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'shorter',
    label: 'Plus court',
    prompt: 'Fais-en une version plus courte et plus directe.',
  },
  {
    id: 'detailed',
    label: 'Développer',
    prompt: 'Développe ta réponse précédente avec plus de détails et un exemple concret.',
  },
  {
    id: 'simpler',
    label: 'Plus simple',
    prompt: 'Réexplique-moi cela encore plus simplement.',
  },
];

export function filterTemplates(templates: PromptTemplate[], query: string): PromptTemplate[] {
  const cleaned = query.trim().toLowerCase();
  if (!cleaned) return templates;
  return templates.filter(
    (tpl) =>
      tpl.command.toLowerCase().includes(cleaned) ||
      tpl.label.toLowerCase().includes(cleaned) ||
      tpl.description.toLowerCase().includes(cleaned)
  );
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createConversation(initialTitle = DEFAULT_CONVERSATION_TITLE): Conversation {
  const now = Date.now();
  return {
    id: createId('conv'),
    title: initialTitle,
    createdAt: now,
    updatedAt: now,
    pinned: false,
    messages: [],
  };
}

export function generateTitleFromMessage(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return DEFAULT_CONVERSATION_TITLE;
  const maxLen = 46;
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cutoff = lastSpace >= 20 ? lastSpace : maxLen;
  return `${sliced.slice(0, cutoff).trim()}…`;
}

export function filterConversations(conversations: Conversation[], query: string): Conversation[] {
  const q = query.trim().toLowerCase();
  if (!q) return conversations;
  return conversations.filter((conv) => {
    if (conv.title.toLowerCase().includes(q)) return true;
    return conv.messages.some((msg) => msg.content.toLowerCase().includes(q));
  });
}

export function sortConversationsByRecent(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function groupConversationsByDate(
  conversations: Conversation[],
  now = Date.now()
): Array<{ label: string; items: Conversation[] }> {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const yesterdayMs = todayMs - 86_400_000;
  const weekMs = todayMs - 7 * 86_400_000;

  const pinnedItems: Conversation[] = [];
  const groups: Array<{ label: string; items: Conversation[] }> = [
    { label: 'Aujourd’hui', items: [] },
    { label: 'Hier', items: [] },
    { label: '7 derniers jours', items: [] },
    { label: 'Plus ancien', items: [] },
  ];

  for (const conv of sortConversationsByRecent(conversations)) {
    if (conv.pinned) {
      pinnedItems.push(conv);
      continue;
    }
    if (conv.updatedAt >= todayMs) {
      groups[0].items.push(conv);
    } else if (conv.updatedAt >= yesterdayMs) {
      groups[1].items.push(conv);
    } else if (conv.updatedAt >= weekMs) {
      groups[2].items.push(conv);
    } else {
      groups[3].items.push(conv);
    }
  }

  const result: Array<{ label: string; items: Conversation[] }> = [];
  if (pinnedItems.length > 0) {
    result.push({ label: 'Épinglées', items: pinnedItems });
  }
  for (const group of groups) {
    if (group.items.length > 0) result.push(group);
  }
  return result;
}

export function formatConversationAsMarkdown(conversation: Conversation): string {
  const headerDate = new Date(conversation.createdAt).toLocaleString('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  const lines: string[] = [
    `# ${conversation.title}`,
    '',
    `*Exporté depuis ${APP_NAME} (${STUDIO_CREDIT}) · ${headerDate}*`,
    '',
  ];

  for (const msg of conversation.messages) {
    const author = msg.role === 'user' ? 'Vous' : APP_NAME;
    const time = formatMessageTime(msg.createdAt);
    lines.push(`## ${author} · ${time}`, '');
    if (msg.attachments && msg.attachments.length > 0) {
      const names = msg.attachments.map((a) => a.name).join(', ');
      lines.push(`*Pièces jointes : ${names}*`, '');
    }
    if (msg.content.trim()) {
      lines.push(msg.content.trim(), '');
    }
    if (msg.error) {
      lines.push(`> Erreur : ${msg.error}`, '');
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function formatConversationAsPlainText(conversation: Conversation): string {
  return conversation.messages
    .filter((msg) => msg.content.trim().length > 0)
    .map((msg) => `${msg.role === 'user' ? 'Vous' : APP_NAME} :\n${msg.content.trim()}`)
    .join('\n\n---\n\n');
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return cleaned.slice(0, 60) || 'session-ems';
}

export function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

export function truncateMessagesForEdit(
  messages: ChatMessage[],
  targetMessageId: string,
  newContent: string
): ChatMessage[] {
  const index = messages.findIndex((m) => m.id === targetMessageId);
  if (index === -1) return messages;
  const target = messages[index];
  return [
    ...messages.slice(0, index),
    {
      ...target,
      content: newContent.trim(),
      error: undefined,
    },
  ];
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatConversationAsHtml(conversation: Conversation): string {
  const headerDate = new Date(conversation.createdAt).toLocaleString('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  const items = conversation.messages
    .map((msg) => {
      const author = msg.role === 'user' ? 'Vous' : APP_NAME;
      const cls = msg.role === 'user' ? 'user' : 'assistant';
      const time = formatMessageTime(msg.createdAt);
      const body = escapeHtml(msg.content.trim() || msg.error || '').replace(/\n/g, '<br/>');
      return `<article class="msg ${cls}"><header><strong>${author}</strong><span>${time}</span></header><div>${body}</div></article>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(conversation.title)} — ${APP_NAME}</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;max-width:780px;margin:0 auto;padding:32px 20px;background:#f6f8fc;color:#0d1526;line-height:1.6}
  h1{margin:0 0 6px;font-size:1.5rem}
  .meta{color:#53627a;font-size:.875rem;margin-bottom:24px}
  .msg{background:#fff;border:1px solid #dce3ee;border-radius:14px;padding:16px 18px;margin-bottom:14px}
  .msg.user{background:#eef2f8}
  .msg header{display:flex;justify-content:space-between;font-size:.82rem;color:#53627a;margin-bottom:8px}
  .msg header strong{color:#0d1526}
  @media print{body{background:#fff}.msg{break-inside:avoid}}
</style>
</head>
<body>
<h1>${escapeHtml(conversation.title)}</h1>
<p class="meta">Exporté depuis ${APP_NAME} (${escapeHtml(STUDIO_CREDIT)}) · ${escapeHtml(headerDate)}</p>
${items}
</body>
</html>`;
}

export function getCodeFileExtension(language: string): string {
  const norm = language.trim().toLowerCase();
  const map: Record<string, string> = {
    ts: 'ts',
    typescript: 'ts',
    tsx: 'tsx',
    js: 'js',
    javascript: 'js',
    jsx: 'jsx',
    mjs: 'mjs',
    py: 'py',
    python: 'py',
    html: 'html',
    htm: 'html',
    svg: 'svg',
    css: 'css',
    scss: 'scss',
    json: 'json',
    sql: 'sql',
    md: 'md',
    markdown: 'md',
    sh: 'sh',
    bash: 'sh',
    shell: 'sh',
    yaml: 'yml',
    yml: 'yml',
    xml: 'xml',
    java: 'java',
    c: 'c',
    cpp: 'cpp',
    cs: 'cs',
    go: 'go',
    rust: 'rs',
    rs: 'rs',
    php: 'php',
    ruby: 'rb',
    rb: 'rb',
    swift: 'swift',
    kotlin: 'kt',
  };
  return map[norm] ?? 'txt';
}

export function countConversationWords(conversation: Conversation | null | undefined): number {
  if (!conversation) return 0;
  let total = 0;
  for (const msg of conversation.messages) {
    const trimmed = msg.content.trim();
    if (!trimmed) continue;
    total += trimmed.split(/\s+/).length;
  }
  return total;
}

export function stripAttachmentsForStorage(conversations: Conversation[]): Conversation[] {
  return conversations.map((conv) => ({
    ...conv,
    pinned: Boolean(conv.pinned),
    messages: conv.messages.map((msg) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      createdAt: msg.createdAt,
      error: msg.error,
      ttftMs: msg.ttftMs,
      durationMs: msg.durationMs,
      intent: msg.intent,
      modelTier: msg.modelTier,
      emotion: msg.emotion,
      thoughtSummary: msg.thoughtSummary ? msg.thoughtSummary.slice(0, 4000) : undefined,
      agentSteps:
        msg.agentSteps && msg.agentSteps.length > 0 ? msg.agentSteps.slice(0, 5) : undefined,
      generatedMedia: msg.generatedMedia,
      sources: msg.sources && msg.sources.length > 0 ? msg.sources.slice(0, 10) : undefined,
      usedWebSearch: msg.usedWebSearch ? true : undefined,
      liveTools: msg.liveTools && msg.liveTools.length > 0 ? msg.liveTools.slice(0, 6) : undefined,
      suggestions:
        msg.suggestions && msg.suggestions.length > 0 ? msg.suggestions : undefined,
      bookmarked: msg.bookmarked ? true : undefined,
      offlineGenerated: msg.offlineGenerated ? true : undefined,
    })),
  }));
}

export function buildApiMessagesPayload(messages: ChatMessage[], maxMessages = 14) {
  const valid = messages
    .filter(
      (msg) =>
        !msg.error &&
        (msg.content.trim().length > 0 ||
          (msg.attachments?.length ?? 0) > 0 ||
          (msg.files?.length ?? 0) > 0)
    )
    .slice(-maxMessages);

  const lastUserIndex = valid.reduce(
    (acc, msg, idx) => (msg.role === 'user' ? idx : acc),
    -1
  );

  return valid.map((msg, idx) => {
    const isOldAssistant = msg.role === 'assistant' && idx < valid.length - 4 && msg.content.length > 1800;
    const content = isOldAssistant
      ? `${msg.content.slice(0, 1400).trimEnd()}\n[…extrait raccourci pour la vitesse…]`
      : msg.content;
    return {
      role: msg.role,
      content,
      attachments:
        idx === lastUserIndex && msg.role === 'user' && msg.attachments && msg.attachments.length > 0
          ? msg.attachments.map((att) => ({
              mimeType: att.mimeType,
              data: att.data,
            }))
          : undefined,
      files:
        idx === lastUserIndex && msg.role === 'user' && msg.files && msg.files.length > 0
          ? msg.files.map((file) => ({
              name: file.name,
              content: file.content,
            }))
          : undefined,
    };
  });
}

export function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' bloc de code ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
