import type { BuiltinPluginId, CustomPlugin } from '../types/chat';

export interface BuiltinPluginMeta {
  id: BuiltinPluginId;
  name: string;
  description: string;
  category: 'Direct' | 'Analyse' | 'Création' | 'Système';
  badge: string;
  samplePrompt: string;
}

export const BUILTIN_PLUGINS: BuiltinPluginMeta[] = [
  {
    id: 'weather',
    name: 'Météo Open-Meteo',
    description: 'Température, ressenti, vent et prévisions 3 jours en temps réel.',
    category: 'Direct',
    badge: 'Live',
    samplePrompt: 'Quelle météo à Paris aujourd’hui ?',
  },
  {
    id: 'finance',
    name: 'Devises BCE',
    description: 'Taux de change officiels en direct (EUR, USD, GBP, CHF, MAD…).',
    category: 'Direct',
    badge: 'Live',
    samplePrompt: 'Combien font 100 euros en dollars ?',
  },
  {
    id: 'crypto',
    name: 'Crypto CoinGecko',
    description: 'Cours live Bitcoin, Ethereum, Solana et variation 24h.',
    category: 'Direct',
    badge: 'Live',
    samplePrompt: 'Prix du Bitcoin aujourd’hui',
  },
  {
    id: 'web_news',
    name: 'Actualités RSS Express',
    description: 'Titres récents francophones récupérés en parallèle ultra-rapide.',
    category: 'Direct',
    badge: 'Web',
    samplePrompt: 'Quelles sont les dernières actualités tech aujourd’hui ?',
  },
  {
    id: 'wikipedia',
    name: 'Wikipédia FR',
    description: 'Faits encyclopédiques et résumés vérifiés avec sources cliquables.',
    category: 'Direct',
    badge: 'Sources',
    samplePrompt: 'Résume l’histoire de la conquête spatiale avec des sources.',
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo Instant',
    description: 'Réponses directes instantanées pour compléter la recherche web.',
    category: 'Direct',
    badge: 'Express',
    samplePrompt: 'Qui a inventé le langage TypeScript ?',
  },
  {
    id: 'url_reader',
    name: 'Lecteur d’URL',
    description: 'Analyse et résume n’importe quel lien http/https collé dans le chat.',
    category: 'Analyse',
    badge: 'Lien',
    samplePrompt: 'Résume les points clés de https://fr.wikipedia.org/wiki/Intelligence_artificielle',
  },
  {
    id: 'file_reader',
    name: 'Analyseur de fichiers',
    description: 'Lit, débogue et explique du code ou des données CSV/JSON/Markdown.',
    category: 'Analyse',
    badge: 'Code',
    samplePrompt: 'Vérifie la logique de ce snippet TypeScript et propose une version propre.',
  },
  {
    id: 'syntax_guard',
    name: 'Correcteur syntaxique',
    description: 'Contrôle parenthèses, JSON, ponctuation française et clarté des réponses.',
    category: 'Analyse',
    badge: 'Auto',
    samplePrompt: 'Corrige les fautes et améliore la structure de mon texte.',
  },
  {
    id: 'pdf_epub',
    name: 'Lecteur PDF & ePub',
    description: 'Extrait et résume automatiquement des documents longs en local.',
    category: 'Analyse',
    badge: 'Docs',
    samplePrompt: 'Résume ce document en 5 idées fortes et un plan structuré.',
  },
  {
    id: 'math_engine',
    name: 'Calculateur sécurisé',
    description: 'Évalue calculs et conversions instantanément, même hors ligne.',
    category: 'Système',
    badge: 'Local',
    samplePrompt: 'Calcule (145 * 1.2) + 85 / 5',
  },
  {
    id: 'svg_studio',
    name: 'Studio SVG & Visuels',
    description: 'Crée des icônes, graphiques et illustrations vectorielles prêtes à exporter.',
    category: 'Création',
    badge: 'Art',
    samplePrompt: 'Génère un logo SVG géométrique minimaliste noir et blanc pour une app studio.',
  },
];

export const DEFAULT_ENABLED_PLUGINS: BuiltinPluginId[] = BUILTIN_PLUGINS.map((p) => p.id);

export function matchCustomPlugins(
  text: string,
  customPlugins: CustomPlugin[]
): CustomPlugin[] {
  const lower = text.toLowerCase();
  return customPlugins.filter((plugin) => {
    if (!plugin.enabled || !plugin.trigger.trim()) return false;
    return lower.includes(plugin.trigger.trim().toLowerCase());
  });
}
