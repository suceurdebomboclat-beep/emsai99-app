import type { StudioTab } from '../types/chat';

export type FeatureCategory =
  | 'Tous'
  | 'Vitesse & Cerveau'
  | 'Outils Direct'
  | 'Code & Sandbox'
  | 'Mémoire & Sync'
  | 'Voix & Créatif'
  | 'Docs & API';

export interface AiFeatureItem {
  id: number;
  title: string;
  description: string;
  category: Exclude<FeatureCategory, 'Tous'>;
  action?:
    | { type: 'tab'; tab: StudioTab; label: string }
    | { type: 'prompt'; prompt: string; label: string }
    | { type: 'prefs'; label: string }
    | { type: 'voice'; label: string };
}

export const AI_FEATURE_CATEGORIES: FeatureCategory[] = [
  'Tous',
  'Vitesse & Cerveau',
  'Outils Direct',
  'Code & Sandbox',
  'Mémoire & Sync',
  'Voix & Créatif',
  'Docs & API',
];

export const AI_FEATURES_50: AiFeatureItem[] = [
  // Vitesse & Cerveau (1–10)
  { id: 1, title: 'Vitesse unifiée Standard/Pro/Ultra', description: 'Même latence ultra-rapide sur les trois paliers, avec raisonnement plus profond en Pro et Ultra.', category: 'Vitesse & Cerveau', action: { type: 'prompt', prompt: 'Compare brièvement deux architectures web modernes avec avantages et risques.', label: 'Tester' } },
  { id: 2, title: 'Mode Multi-Agents', description: 'Orchestre Architecte, Spécialiste et Synthétiseur pour résoudre des projets complexes.', category: 'Vitesse & Cerveau', action: { type: 'tab', tab: 'agents', label: 'Ouvrir' } },
  { id: 3, title: 'Auto-routage d’intention', description: 'Détecte seul si la demande relève du code, des maths, de la rédaction ou de la stratégie.', category: 'Vitesse & Cerveau' },
  { id: 4, title: 'Raisonnement par paliers', description: 'Décompose les problèmes difficiles étape par étape avant de conclure.', category: 'Vitesse & Cerveau', action: { type: 'prompt', prompt: 'Résous étape par étape : un train parcourt 240 km en 2h30, quelle est sa vitesse moyenne ?', label: 'Tester' } },
  { id: 5, title: 'Cache serveur temps réel', description: 'Met en cache météo, devises, crypto et web pour des réponses répétées en 0 ms.', category: 'Vitesse & Cerveau' },
  { id: 6, title: 'Client TLS pré-chauffé', description: 'Maintient la connexion chaude côté serveur pour réduire le premier token.', category: 'Vitesse & Cerveau' },
  { id: 7, title: 'Suggestions de suite dynamiques', description: 'Propose 3 pistes de relance pertinentes générées en fin de chaque réponse.', category: 'Vitesse & Cerveau' },
  { id: 8, title: 'Titrage automatique malin', description: 'Nettoie les formules de politesse pour donner un titre court et clair à chaque session.', category: 'Vitesse & Cerveau' },
  { id: 9, title: 'Affinage instantané (5 modes)', description: 'Plus court, détaillé, pro, points clés ou traduction anglaise en un clic.', category: 'Vitesse & Cerveau' },
  { id: 10, title: 'Double vérification logique', description: 'Le mode Ultra contrôle mentalement hypothèses, calculs et cas limites.', category: 'Vitesse & Cerveau' },

  // Outils Direct (11–20)
  { id: 11, title: 'Recherche web parallèle express', description: 'Combine Actualités RSS, Wikipédia FR et DuckDuckGo Instant en parallèle.', category: 'Outils Direct', action: { type: 'prompt', prompt: 'Quelles sont les dernières actualités tech aujourd’hui ?', label: 'Chercher' } },
  { id: 12, title: 'Météo temps réel Open-Meteo', description: 'Température, ressenti, vent, humidité et prévisions 3 jours pour toute ville.', category: 'Outils Direct', action: { type: 'prompt', prompt: 'Quelle météo à Lyon aujourd’hui ?', label: 'Voir' } },
  { id: 13, title: 'Convertisseur de devises BCE', description: 'Taux de change officiels EUR, USD, GBP, CHF, JPY, MAD, TRY en direct.', category: 'Outils Direct', action: { type: 'prompt', prompt: 'Combien font 250 euros en dollars ?', label: 'Convertir' } },
  { id: 14, title: 'Cours crypto CoinGecko live', description: 'Prix EUR/USD et variation 24h pour Bitcoin, Ethereum, Solana et 7 autres cryptos.', category: 'Outils Direct', action: { type: 'prompt', prompt: 'Prix du Bitcoin et Ethereum aujourd’hui', label: 'Cours' } },
  { id: 15, title: 'Lecteur d’URL intégré', description: 'Colle un lien http/https pour résumer, analyser ou extraire les faits clés.', category: 'Outils Direct', action: { type: 'prompt', prompt: 'Résume https://fr.wikipedia.org/wiki/TypeScript', label: 'Essayer' } },
  { id: 16, title: 'Citations & sources cliquables', description: 'Affiche les liens vérifiés sous chaque réponse documentée.', category: 'Outils Direct' },
  { id: 17, title: 'Système de plugins modulaires', description: 'Active ou désactive 12 outils natifs et crée tes propres plugins à déclencheur.', category: 'Outils Direct', action: { type: 'tab', tab: 'plugins', label: 'Gérer' } },
  { id: 18, title: 'Date et heure réelles Europe/Paris', description: 'Conscience temporelle permanente pour les réponses liées à aujourd’hui.', category: 'Outils Direct' },
  { id: 19, title: 'Badges d’outils en direct', description: 'Indique en un coup d’œil quel outil a alimenté la réponse.', category: 'Outils Direct' },
  { id: 20, title: 'Bascule Auto / Web / Off', description: 'Contrôle manuel ou automatique de la recherche web depuis la barre de saisie.', category: 'Outils Direct' },

  // Code & Sandbox (21–29)
  { id: 21, title: 'Environnement d’exécution sandboxé', description: 'Exécute HTML, CSS, JS et Canvas en toute isolation avec console intégrée.', category: 'Code & Sandbox', action: { type: 'tab', tab: 'sandbox', label: 'Ouvrir' } },
  { id: 22, title: 'Correcteur syntaxique automatique', description: 'Détecte parenthèses/accolades non fermées, JSON invalide et erreurs courantes.', category: 'Code & Sandbox', action: { type: 'tab', tab: 'sandbox', label: 'Tester' } },
  { id: 23, title: 'Correcteur typographique français', description: 'Normalise les espaces fines et la ponctuation de chaque réponse.', category: 'Code & Sandbox', action: { type: 'prefs', label: 'Régler' } },
  { id: 24, title: 'Aperçu tableau CSV / TSV', description: 'Transforme automatiquement les blocs CSV/TSV en tableaux propres.', category: 'Code & Sandbox', action: { type: 'prompt', prompt: 'Génère un exemple CSV de 5 langages web avec année et usage.', label: 'Voir' } },
  { id: 25, title: 'Coloration syntaxique multi-langages', description: 'Mise en valeur nette pour TypeScript, Python, SQL, HTML, CSS, JSON et Bash.', category: 'Code & Sandbox' },
  { id: 26, title: 'Téléchargement de snippets', description: 'Exporte n’importe quel bloc de code avec sa bonne extension de fichier.', category: 'Code & Sandbox' },
  { id: 27, title: 'Lecture directe de fichiers de code', description: 'Joins jusqu’à 3 fichiers source pour revue, debug ou refactorisation.', category: 'Code & Sandbox' },
  { id: 28, title: 'Relecture et correction en 1 clic', description: 'Bouton « Corriger » sous chaque réponse pour relire grammaire et structure.', category: 'Code & Sandbox' },
  { id: 29, title: 'Analyseur JSON interactif', description: 'Valide instantanément la structure et signale la ligne fautive.', category: 'Code & Sandbox', action: { type: 'tab', tab: 'sandbox', label: 'Valider' } },

  // Mémoire & Sync (30–36)
  { id: 30, title: 'Mémoire persistante inter-sessions', description: 'Retient durablement tes préférences, projets et faits clés jusqu’à 50 entrées.', category: 'Mémoire & Sync', action: { type: 'prefs', label: 'Ouvrir' } },
  { id: 31, title: 'Capture automatique de mémoire', description: 'Ajoute discrètement les infos que tu demandes de retenir.', category: 'Mémoire & Sync' },
  { id: 32, title: 'Synchronisation cloud chiffrée AES-256', description: 'Transfert chiffré bout-en-bout entre tous tes appareils via code de sync.', category: 'Mémoire & Sync', action: { type: 'tab', tab: 'sync', label: 'Sync' } },
  { id: 33, title: 'Sauvegarde chiffrée .ems-backup', description: 'Exporte et importe tout ton historique et ta mémoire protégés par mot de passe.', category: 'Mémoire & Sync', action: { type: 'tab', tab: 'sync', label: 'Sauvegarder' } },
  { id: 34, title: 'Mode hors-ligne PWA ultra léger', description: 'Installe EMS et garde l’app utilisable sans réseau avec service worker.', category: 'Mémoire & Sync', action: { type: 'tab', tab: 'offline', label: 'Installer' } },
  { id: 35, title: 'Mini-assistant local hors-ligne', description: 'Calculs, conversions, mots de passe, UUID, Base64 et mémoire sans internet.', category: 'Mémoire & Sync', action: { type: 'tab', tab: 'offline', label: 'Tester' } },
  { id: 36, title: 'Recherche instantanée & épinglage', description: 'Retrouve un message dans toutes tes sessions ou épingle tes favoris.', category: 'Mémoire & Sync' },

  // Voix & Créatif (37–43)
  { id: 37, title: 'Interface vocale fluide', description: 'Dictée en direct avec onde sonore animée et envoi automatique.', category: 'Voix & Créatif', action: { type: 'voice', label: 'Parler' } },
  { id: 38, title: 'Reconnaissance d’émotions vocales', description: 'Détecte le ton (enthousiaste, curieux, urgent, calme, frustré…) pour adapter le style.', category: 'Voix & Créatif', action: { type: 'voice', label: 'Essayer' } },
  { id: 39, title: 'Lecture vocale des réponses', description: 'Écoute chaque réponse en français clair avec bouton pause intégré.', category: 'Voix & Créatif' },
  { id: 40, title: 'Mode créatif boosté (Brainstorming)', description: 'Frameworks SCAMPER, 6 Chapeaux de Bono, Pitch Deck et matrice d’idées.', category: 'Voix & Créatif', action: { type: 'tab', tab: 'creative', label: 'Explorer' } },
  { id: 41, title: 'Générateur d’images & Studio SVG', description: 'Génère des visuels natifs (si clé facturée) ou des artworks SVG instantanés.', category: 'Voix & Créatif', action: { type: 'tab', tab: 'image', label: 'Créer' } },
  { id: 42, title: 'Analyse native d’images', description: 'Glisse ou colle jusqu’à 3 images PNG/JPEG/WebP pour analyse et lecture OCR.', category: 'Voix & Créatif' },
  { id: 43, title: '5 thèmes Flow OLED', description: 'Pur monochrome façon Grok, Cobalt, Solaire, Émeraude ou Crimson.', category: 'Voix & Créatif', action: { type: 'prefs', label: 'Choisir' } },

  // Docs & API (44–50)
  { id: 44, title: 'Résumé automatique PDF / ePub', description: 'Extraction locale des documents longs avec synthèse exécutive et plan.', category: 'Docs & API', action: { type: 'tab', tab: 'docs', label: 'Importer' } },
  { id: 45, title: 'Mode Quiz & Flashcards', description: 'Transforme un PDF, cours ou ePub en fiches de révision prêtes à l’emploi.', category: 'Docs & API', action: { type: 'tab', tab: 'docs', label: 'Créer' } },
  { id: 46, title: 'Tableau de bord de performances', description: 'Latence moyenne, TTFT, vitesse Standard vs Pro vs Ultra, outils et mots.', category: 'Docs & API', action: { type: 'tab', tab: 'stats', label: 'Voir' } },
  { id: 47, title: 'API dédiée pour tes projets', description: 'Endpoints REST /api/v1/chat avec clés personnelles sécurisées SHA-256.', category: 'Docs & API', action: { type: 'tab', tab: 'api', label: 'Configurer' } },
  { id: 48, title: 'Snippets curl, JS et Python prêts', description: 'Intègre EMS dans tes propres scripts et apps en 30 secondes.', category: 'Docs & API', action: { type: 'tab', tab: 'api', label: 'Copier' } },
  { id: 49, title: 'Export Markdown, TXT et HTML imprimable', description: 'Archive toute session proprement en un clic depuis l’en-tête.', category: 'Docs & API' },
  { id: 50, title: 'Modèles rapides & commandes /slash', description: 'Crée tes raccourcis personnalisés réutilisables partout.', category: 'Docs & API', action: { type: 'prompt', prompt: '/plan Lancer un mini SaaS utile en 14 jours', label: 'Essayer' } },
];
