import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bot,
  Check,
  Cloud,
  Code2,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Lightbulb,
  Play,
  Plus,
  Puzzle,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  ApiKeyInfo,
  BuiltinPluginId,
  ChatPreferences,
  Conversation,
  CustomPlugin,
  GeneratedMedia,
  StudioTab,
} from '../types/chat';
import { AI_FEATURES_50, AI_FEATURE_CATEGORIES, type FeatureCategory } from '../data/aiFeatures';
import { BUILTIN_PLUGINS } from '../utils/plugins';
import { CREATIVE_FRAMEWORKS } from '../utils/aiRouter';
import { extractDocumentText, type ExtractedDocument } from '../utils/docExtractor';
import { decryptPayload, encryptPayload, type EncryptedBundle } from '../utils/cryptoSync';
import { answerOfflineQuery } from '../utils/offlineEngine';
import { lintCodeBlock } from '../utils/syntaxGuard';
import { createId, formatDurationMs } from '../utils/chat';
import { usePWAInstall } from '../hooks/usePWA';
import { MarkdownRenderer } from './MarkdownRenderer';

interface StudioHubModalProps {
  open: boolean;
  initialTab: StudioTab;
  sandboxSeed?: { code: string; language: string } | null;
  conversations: Conversation[];
  preferences: ChatPreferences;
  memoryLimit?: number;
  isOnline: boolean;
  onClose: () => void;
  onUpdatePreferences: (next: ChatPreferences) => void;
  onSendPromptToChat: (prompt: string, options?: { multiAgent?: boolean; creative?: boolean; generatedMedia?: GeneratedMedia }) => void;
  onOpenPreferences: () => void;
  onOpenVoice: () => void;
  onImportBackup: (data: { conversations: Conversation[]; preferences?: Partial<ChatPreferences> }) => void;
  onNotify: (msg: string) => void;
}

const TABS: Array<{ id: StudioTab; label: string; Icon: typeof Sparkles }> = [
  { id: 'overview50', label: '50 Fonctions', Icon: Sparkles },
  { id: 'agents', label: 'Multi-Agents', Icon: Bot },
  { id: 'sandbox', label: 'Labo Code', Icon: Code2 },
  { id: 'plugins', label: 'Plugins', Icon: Puzzle },
  { id: 'docs', label: 'PDF / ePub', Icon: FileText },
  { id: 'creative', label: 'Créatif', Icon: Lightbulb },
  { id: 'image', label: 'Images', Icon: ImageIcon },
  { id: 'stats', label: 'Stats', Icon: BarChart3 },
  { id: 'sync', label: 'Sync Cloud', Icon: Cloud },
  { id: 'api', label: 'API', Icon: KeyRound },
  { id: 'offline', label: 'Hors-ligne', Icon: WifiOff },
];

const SANDBOX_STARTERS: Array<{ id: string; label: string; language: string; code: string }> = [
  {
    id: 'js',
    label: 'JavaScript',
    language: 'js',
    code: `// Exécution locale isolée dans EMS\nconst scores = [14, 18, 16, 19, 15];\nconst moyenne = scores.reduce((a, b) => a + b, 0) / scores.length;\nconsole.log('Scores :', scores.join(', '));\nconsole.log('Moyenne :', moyenne.toFixed(2));\nconsole.log('Meilleure note :', Math.max(...scores));`,
  },
  {
    id: 'html',
    label: 'HTML / CSS',
    language: 'html',
    code: `<!doctype html>
<html lang="fr">
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#09090b;color:#f4f4f5;font-family:system-ui,sans-serif">
  <div style="text-align:center;padding:32px;border:1px solid #27272a;border-radius:20px;background:#111113">
    <h1 style="margin:0 0 8px;font-size:28px">EMS Studio Live</h1>
    <p style="margin:0 0 18px;color:#a1a1aa">Clique pour tester le compteur interactif</p>
    <button id="btn" style="padding:10px 22px;border-radius:999px;border:0;background:#fff;color:#000;font-weight:700;cursor:pointer">
      Compteur : 0
    </button>
  </div>
  <script>
    let n = 0;
    const btn = document.getElementById('btn');
    btn.onclick = () => { n++; btn.textContent = 'Compteur : ' + n; console.log('Clic #' + n); };
  </script>
</body>
</html>`,
  },
  {
    id: 'canvas',
    label: 'Canvas 2D',
    language: 'html',
    code: `<!doctype html>
<html>
<body style="margin:0;overflow:hidden;background:#000">
<canvas id="c"></canvas>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const resize = () => { c.width = innerWidth; c.height = innerHeight; };
resize(); addEventListener('resize', resize);
let t = 0;
function loop() {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 18; i++) {
    const a = t + i * 0.35;
    const x = c.width / 2 + Math.cos(a * 1.3) * 110;
    const y = c.height / 2 + Math.sin(a * 2.1) * 70;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#71717a';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  }
  t += 0.03; requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`,
  },
];

function buildSandboxSrcDoc(code: string, language: string): string {
  const norm = language.trim().toLowerCase();
  const bridge = `<script>
    (function(){
      const send = (level, args) => {
        try {
          parent.postMessage({ __emsSandbox: true, level, text: args.map(a => {
            if (typeof a === 'string') return a;
            try { return JSON.stringify(a, null, 2); } catch { return String(a); }
          }).join(' ') }, '*');
        } catch {}
      };
      ['log','warn','error','info'].forEach(lvl => {
        const orig = console[lvl];
        console[lvl] = function(...args){ send(lvl, args); if(orig) orig.apply(console, args); };
      });
      window.addEventListener('error', (e) => send('error', [e.message || 'Erreur runtime']));
      window.addEventListener('unhandledrejection', (e) => send('error', [String(e.reason)]));
    })();
  </script>`;

  if (norm === 'html' || norm === 'htm' || norm === 'svg') {
    if (norm === 'svg') {
      return `<!doctype html><html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#0a0a0b">${bridge}${code}</body></html>`;
    }
    return code.includes('<head>')
      ? code.replace('<head>', `<head>${bridge}`)
      : `${bridge}${code}`;
  }

  return `<!doctype html><html><body style="margin:0;padding:16px;background:#09090b;color:#e4e4e7;font-family:ui-monospace,monospace;font-size:13px">${bridge}<div style="opacity:.6">Exécution JS terminée — voir la console ci-dessous.</div><script>try{\n${code}\n}catch(err){console.error(err && err.message ? err.message : String(err));}</script></body></html>`;
}

export function StudioHubModal({
  open,
  initialTab,
  sandboxSeed,
  conversations,
  preferences,
  memoryLimit = 50,
  isOnline,
  onClose,
  onUpdatePreferences,
  onSendPromptToChat,
  onOpenPreferences,
  onOpenVoice,
  onImportBackup,
  onNotify,
}: StudioHubModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 50 features state
  const [featureQuery, setFeatureQuery] = useState('');
  const [featureCategory, setFeatureCategory] = useState<FeatureCategory>('Tous');

  // Multi-agent state
  const [agentTask, setAgentTask] = useState('');

  // Sandbox state
  const [sandboxLang, setSandboxLang] = useState('js');
  const [sandboxCode, setSandboxCode] = useState(SANDBOX_STARTERS[0].code);
  const [sandboxSrcDoc, setSandboxSrcDoc] = useState('');
  const [sandboxLogs, setSandboxLogs] = useState<Array<{ level: string; text: string }>>([]);
  const [sandboxRunKey, setSandboxRunKey] = useState(0);

  // Plugins state
  const [newPluginName, setNewPluginName] = useState('');
  const [newPluginTrigger, setNewPluginTrigger] = useState('');
  const [newPluginInstruction, setNewPluginInstruction] = useState('');

  // Docs state
  const [extractedDoc, setExtractedDoc] = useState<ExtractedDocument | null>(null);
  const [docMode, setDocMode] = useState<'summary' | 'outline' | 'quiz' | 'flashcards'>('summary');
  const [docLoading, setDocLoading] = useState(false);
  const [docResult, setDocResult] = useState('');
  const [docError, setDocError] = useState<string | null>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);

  // Creative state
  const [creativeTopic, setCreativeTopic] = useState('');

  // Image state
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageLoading, setImageLoading] = useState(false);
  const [generatedMedia, setGeneratedMedia] = useState<GeneratedMedia | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  // Sync state
  const [syncPassphrase, setSyncPassphrase] = useState('');
  const [syncCodeInput, setSyncCodeInput] = useState('');
  const [lastSyncCode, setLastSyncCode] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);

  // API state
  const [apiKeys, setApiKeys] = useState<ApiKeyInfo[]>([]);
  const [apiKeyName, setApiKeyName] = useState('');
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiHealth, setApiHealth] = useState<string | null>(null);

  // Offline tester
  const [offlineQuery, setOfflineQuery] = useState('');
  const [offlineOutput, setOfflineOutput] = useState('');
  const pwa = usePWAInstall();

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (open && sandboxSeed) {
      setSandboxLang(sandboxSeed.language || 'js');
      setSandboxCode(sandboxSeed.code);
      setSandboxLogs([]);
      setSandboxSrcDoc(buildSandboxSrcDoc(sandboxSeed.code, sandboxSeed.language || 'js'));
      setSandboxRunKey((k) => k + 1);
      setActiveTab('sandbox');
    }
  }, [open, sandboxSeed]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Listen for sandboxed iframe console postMessages
  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { __emsSandbox?: boolean; level?: string; text?: string } | null;
      if (!data || data.__emsSandbox !== true || typeof data.text !== 'string') return;
      setSandboxLogs((prev) => [...prev.slice(-49), { level: data.level || 'log', text: data.text! }]);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open]);

  // Load API keys when switching to API tab
  useEffect(() => {
    if (!open || activeTab !== 'api') return;
    setApiLoading(true);
    Promise.all([
      fetch('/api/keys', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : { keys: [] })),
      fetch('/api/v1/health').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([keysRes, healthRes]) => {
        if (Array.isArray(keysRes?.keys)) setApiKeys(keysRes.keys);
        if (healthRes?.status === 'ok') setApiHealth('API opérationnelle');
      })
      .catch(() => {
        setApiHealth('Hors ligne');
      })
      .finally(() => setApiLoading(false));
  }, [open, activeTab]);

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      onNotify('Copie impossible.');
    }
  };

  const filteredFeatures = useMemo(() => {
    const q = featureQuery.trim().toLowerCase();
    return AI_FEATURES_50.filter((f) => {
      if (featureCategory !== 'Tous' && f.category !== featureCategory) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
  }, [featureQuery, featureCategory]);

  const sandboxIssues = useMemo(
    () => lintCodeBlock(sandboxCode, sandboxLang),
    [sandboxCode, sandboxLang]
  );

  // Real performance statistics from conversations
  const stats = useMemo(() => {
    let totalMessages = 0;
    let userMessages = 0;
    let assistantMessages = 0;
    let totalWords = 0;
    const ttfts: number[] = [];
    const durations: number[] = [];
    const tierDurations: Record<'standard' | 'pro' | 'ultra', number[]> = {
      standard: [],
      pro: [],
      ultra: [],
    };
    const toolCounts: Record<string, number> = {};
    const dayCounts: number[] = [0, 0, 0, 0, 0, 0, 0];
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    const todayEnd = now.getTime();

    for (const conv of conversations) {
      for (const m of conv.messages) {
        totalMessages += 1;
        if (m.role === 'user') userMessages += 1;
        else assistantMessages += 1;
        const words = m.content.trim() ? m.content.trim().split(/\s+/).length : 0;
        totalWords += words;
        if (m.role === 'assistant') {
          if (typeof m.ttftMs === 'number' && m.ttftMs > 0) ttfts.push(m.ttftMs);
          if (typeof m.durationMs === 'number' && m.durationMs > 0) {
            durations.push(m.durationMs);
            const tier = m.modelTier || 'standard';
            if (tier in tierDurations) tierDurations[tier].push(m.durationMs);
          }
          if (Array.isArray(m.liveTools)) {
            for (const t of m.liveTools) toolCounts[t] = (toolCounts[t] || 0) + 1;
          }
        }
        const daysAgo = Math.floor((todayEnd - m.createdAt) / 86_400_000);
        if (daysAgo >= 0 && daysAgo < 7) {
          dayCounts[6 - daysAgo] += 1;
        }
      }
    }

    const avg = (arr: number[]) =>
      arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

    return {
      totalSessions: conversations.length,
      totalMessages,
      userMessages,
      assistantMessages,
      totalWords,
      avgTtftMs: avg(ttfts),
      avgDurationMs: avg(durations),
      fastestMs: durations.length ? Math.min(...durations) : 0,
      tierAvg: {
        standard: avg(tierDurations.standard),
        pro: avg(tierDurations.pro),
        ultra: avg(tierDurations.ultra),
      },
      tierCount: {
        standard: tierDurations.standard.length,
        pro: tierDurations.pro.length,
        ultra: tierDurations.ultra.length,
      },
      tools: Object.entries(toolCounts).sort((a, b) => b[1] - a[1]),
      dayCounts,
    };
  }, [conversations]);

  const handleRunSandbox = () => {
    setSandboxLogs([]);
    setSandboxSrcDoc(buildSandboxSrcDoc(sandboxCode, sandboxLang));
    setSandboxRunKey((k) => k + 1);
  };

  const handleToggleBuiltinPlugin = (id: BuiltinPluginId) => {
    const exists = preferences.enabledPlugins.includes(id);
    const next = exists
      ? preferences.enabledPlugins.filter((p) => p !== id)
      : [...preferences.enabledPlugins, id];
    onUpdatePreferences({ ...preferences, enabledPlugins: next });
  };

  const handleAddCustomPlugin = () => {
    const name = newPluginName.trim();
    const trigger = newPluginTrigger.trim();
    const instruction = newPluginInstruction.trim();
    if (!name || !trigger || !instruction) return;
    const item: CustomPlugin = {
      id: createId('plg'),
      name: name.slice(0, 48),
      trigger: trigger.slice(0, 32),
      description: `Déclenché par « ${trigger.slice(0, 32)} »`,
      instruction: instruction.slice(0, 500),
      enabled: true,
    };
    onUpdatePreferences({
      ...preferences,
      customPlugins: [item, ...preferences.customPlugins],
    });
    setNewPluginName('');
    setNewPluginTrigger('');
    setNewPluginInstruction('');
    onNotify(`Plugin « ${item.name} » ajouté.`);
  };

  const handleDocUpload = async (file: File) => {
    setDocError(null);
    setDocResult('');
    try {
      const doc = await extractDocumentText(file);
      setExtractedDoc(doc);
    } catch (err) {
      setExtractedDoc(null);
      setDocError(err instanceof Error ? err.message : 'Impossible de lire ce document.');
    }
  };

  const handleSummarizeDoc = async () => {
    if (!extractedDoc || docLoading) return;
    setDocLoading(true);
    setDocError(null);
    setDocResult('');
    try {
      const res = await fetch('/api/doc/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: extractedDoc.name,
          text: extractedDoc.text,
          mode: docMode,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Échec de l’analyse du document.');
      }
      const reader = res.body?.getReader();
      if (!reader) {
        const data = await res.json().catch(() => ({}));
        setDocResult(data.summary || '');
        return;
      }
      const decoder = new TextDecoder();
      let buf = '';
      let acc = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const events = buf.split('\n\n');
        buf = events.pop() ?? '';
        for (const ev of events) {
          const line = ev.split('\n').find((l) => l.startsWith('data: '));
          if (!line) continue;
          try {
            const parsed = JSON.parse(line.slice(6)) as { type?: string; text?: string; error?: string };
            if (parsed.type === 'delta' && parsed.text) {
              acc += parsed.text;
              setDocResult(acc);
            } else if (parsed.type === 'error' && parsed.error) {
              setDocError(parsed.error);
            }
          } catch {
            // ignore chunk errors
          }
        }
      }
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Erreur lors du résumé.');
    } finally {
      setDocLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    const prompt = imagePrompt.trim();
    if (!prompt || imageLoading) return;
    setImageLoading(true);
    setImageError(null);
    try {
      const res = await fetch('/api/image/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, accent: preferences.accent }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.dataUrl) {
        throw new Error(data.error || 'Impossible de générer le visuel.');
      }
      setGeneratedMedia({
        mimeType: data.mimeType || 'image/svg+xml',
        dataUrl: data.dataUrl,
        prompt,
        isFallbackSvg: Boolean(data.isFallbackSvg),
      });
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Erreur de génération.');
    } finally {
      setImageLoading(false);
    }
  };

  const handleSyncPush = async () => {
    setSyncError(null);
    setSyncMessage(null);
    setSyncBusy(true);
    try {
      const payload = {
        exportedAt: Date.now(),
        conversations,
        preferences,
      };
      const bundle = await encryptPayload(payload, syncPassphrase);
      const res = await fetch('/api/sync/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.syncId) {
        throw new Error(data.error || 'Échec de la synchronisation cloud.');
      }
      setLastSyncCode(data.syncId);
      setSyncCodeInput(data.syncId);
      setSyncMessage(`Sauvegarde chiffrée envoyée ! Code : ${data.syncId}`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Erreur de chiffrement.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSyncPull = async () => {
    const code = syncCodeInput.trim().toUpperCase();
    if (!code) {
      setSyncError('Saisis ton code de synchronisation (EMS-XXXX-XXXX-XXXX).');
      return;
    }
    setSyncError(null);
    setSyncMessage(null);
    setSyncBusy(true);
    try {
      const res = await fetch(`/api/sync/pull/${encodeURIComponent(code)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.bundle) {
        throw new Error(data.error || 'Code introuvable ou expiré.');
      }
      const decrypted = await decryptPayload<{
        conversations?: Conversation[];
        preferences?: Partial<ChatPreferences>;
      }>(data.bundle as EncryptedBundle, syncPassphrase);
      if (!Array.isArray(decrypted.conversations)) {
        throw new Error('Données déchiffrées invalides.');
      }
      onImportBackup({
        conversations: decrypted.conversations,
        preferences: decrypted.preferences,
      });
      setSyncMessage(`${decrypted.conversations.length} session(s) restaurée(s) et déchiffrées.`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Impossible de restaurer.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleExportEncryptedFile = async () => {
    setSyncError(null);
    setSyncMessage(null);
    try {
      const bundle = await encryptPayload({ exportedAt: Date.now(), conversations, preferences }, syncPassphrase);
      const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ems-sauvegarde-${new Date().toISOString().slice(0, 10)}.ems-backup`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSyncMessage('Fichier .ems-backup chiffré téléchargé.');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Chiffrement impossible.');
    }
  };

  const handleImportEncryptedFile = async (file: File) => {
    setSyncError(null);
    setSyncMessage(null);
    try {
      const bundle = JSON.parse(await file.text()) as EncryptedBundle;
      const decrypted = await decryptPayload<{
        conversations?: Conversation[];
        preferences?: Partial<ChatPreferences>;
      }>(bundle, syncPassphrase);
      if (!Array.isArray(decrypted.conversations)) throw new Error('Sauvegarde invalide.');
      onImportBackup({
        conversations: decrypted.conversations,
        preferences: decrypted.preferences,
      });
      setSyncMessage(`${decrypted.conversations.length} session(s) importée(s).`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Import impossible.');
    }
  };

  const handleCreateApiKey = async () => {
    const name = apiKeyName.trim() || 'Mon projet';
    setApiLoading(true);
    setRevealedSecret(null);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.key) {
        onNotify(data.error || 'Impossible de créer la clé API.');
        return;
      }
      setApiKeys((prev) => [data.key, ...prev]);
      if (data.secret) setRevealedSecret(data.secret);
      setApiKeyName('');
    } finally {
      setApiLoading(false);
    }
  };

  const handleDeleteApiKey = async (id: string) => {
    await fetch(`/api/keys/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    setApiKeys((prev) => prev.filter((k) => k.id !== id));
    onNotify('Clé API révoquée.');
  };

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://votre-app-ems';
  const curlSnippet = `curl -X POST "${originUrl}/api/v1/chat" \\\n  -H "Authorization: Bearer ${revealedSecret || 'ems_sk_VOTRE_CLE'}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"message":"Résume l’actualité IA","modelTier":"ultra"}'`;
  const fetchSnippet = `const res = await fetch("${originUrl}/api/v1/chat", {\n  method: "POST",\n  headers: {\n    "Authorization": "Bearer ${revealedSecret || 'ems_sk_VOTRE_CLE'}",\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify({ message: "Bonjour EMS !", modelTier: "pro" }),\n});\nconst data = await res.json();\nconsole.log(data.reply);`;
  const pythonSnippet = `import requests\n\nr = requests.post(\n  "${originUrl}/api/v1/chat",\n  headers={"Authorization": "Bearer ${revealedSecret || 'ems_sk_VOTRE_CLE'}"},\n  json={"message": "Explique la récursivité", "modelTier": "standard"},\n)\nprint(r.json()["reply"])`;

  const maxTierDuration = Math.max(stats.tierAvg.standard, stats.tierAvg.pro, stats.tierAvg.ultra, 1);
  const maxDayCount = Math.max(...stats.dayCounts, 1);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="studio-hub-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 flex h-[90vh] w-full max-w-[1060px] flex-col overflow-hidden rounded-3xl border border-[#E4E4E7] bg-white text-[#0A0A0A] shadow-2xl dark:border-[#26262A] dark:bg-[#050506] dark:text-[#F5F5F5]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#E4E4E7] px-4 py-3.5 sm:px-6 dark:border-[#1F1F23]">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-black">
                  <Sparkles className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 id="studio-hub-title" className="truncate font-display text-[17px] font-bold tracking-tight">
                    EMS Studio · 50+ Capacités IA
                  </h2>
                  <p className="truncate text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                    Standard, Pro et Ultra à la même vitesse éclair
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer EMS Studio"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Responsive body: sidebar tabs on desktop, horizontal scroll tabs on mobile */}
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
              <nav
                aria-label="Modules EMS Studio"
                className="scroll-slim flex shrink-0 gap-1 overflow-x-auto border-b border-[#E4E4E7] bg-[#F8F8F9] p-2 md:w-[196px] md:flex-col md:overflow-x-visible md:overflow-y-auto md:border-r md:border-b-0 md:p-3 dark:border-[#1F1F23] dark:bg-[#0A0A0B]"
              >
                {TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const TabIcon = tab.Icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium whitespace-nowrap transition-colors md:w-full ${
                        active
                          ? 'bg-[#0A0A0A] text-white dark:bg-white dark:text-black font-semibold'
                          : 'text-[#52525B] hover:bg-[#EAEAEF] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#18181B] dark:hover:text-white'
                      }`}
                    >
                      <TabIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="scroll-slim min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
                {/* 50 FEATURES CATALOG */}
                {activeTab === 'overview50' && (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                        <input
                          type="search"
                          value={featureQuery}
                          onChange={(e) => setFeatureQuery(e.target.value)}
                          placeholder="Filtrer les 50 fonctionnalités IA…"
                          className="w-full rounded-xl border border-[#E4E4E7] bg-[#F8F8F9] py-2 pr-3 pl-9 text-[13.5px] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-white"
                        />
                      </div>
                      <span className="shrink-0 font-mono text-[12px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                        {filteredFeatures.length} / {AI_FEATURES_50.length}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {AI_FEATURE_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setFeatureCategory(cat)}
                          className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                            featureCategory === cat
                              ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-black'
                              : 'border-[#E4E4E7] text-[#52525B] hover:bg-[#F4F4F5] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:bg-[#18181B]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {filteredFeatures.map((feat) => (
                        <div
                          key={feat.id}
                          className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#222226] dark:bg-[#0C0C0E]"
                        >
                          <div>
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-[#71717A] tabular-nums dark:text-[#8A8A93]">
                                #{String(feat.id).padStart(2, '0')} · {feat.category}
                              </span>
                            </div>
                            <h3 className="text-[14px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                              {feat.title}
                            </h3>
                            <p className="mt-0.5 text-[12.5px] leading-snug text-[#52525B] dark:text-[#A1A1AA]">
                              {feat.description}
                            </p>
                          </div>
                          {feat.action && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  if (feat.action!.type === 'tab') {
                                    setActiveTab(feat.action!.tab);
                                  } else if (feat.action!.type === 'prompt') {
                                    onSendPromptToChat(feat.action!.prompt);
                                    onClose();
                                  } else if (feat.action!.type === 'prefs') {
                                    onClose();
                                    onOpenPreferences();
                                  } else if (feat.action!.type === 'voice') {
                                    onClose();
                                    onOpenVoice();
                                  }
                                }}
                                className="rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-white dark:border-[#27272A] dark:bg-[#141416] dark:text-[#F5F5F5] dark:hover:bg-white dark:hover:text-black"
                              >
                                {feat.action.label}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* MULTI-AGENTS */}
                {activeTab === 'agents' && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="font-display text-lg font-semibold">Mode Multi-Agents</h3>
                      <p className="mt-1 text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                        Divise automatiquement une tâche complexe en 3 agents spécialisés qui collaborent en streaming.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {[
                        { name: '1. Architecte', desc: 'Décompose l’objectif en étapes, contraintes et risques.' },
                        { name: '2. Spécialiste', desc: 'Analyse les faits (avec recherche web live si utile).' },
                        { name: '3. Synthétiseur', desc: 'Fusionne le tout en réponse finale claire et actionnable.' },
                      ].map((ag) => (
                        <div key={ag.name} className="rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                          <p className="text-[13.5px] font-semibold">{ag.name}</p>
                          <p className="mt-1 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">{ag.desc}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-[#E4E4E7] bg-[#F8F8F9] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <div>
                        <p className="text-[13.5px] font-semibold">Activer par défaut dans le chat</p>
                        <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                          Chaque nouveau message passera par l’équipe de 3 agents.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({
                            ...preferences,
                            multiAgentDefault: !preferences.multiAgentDefault,
                          })
                        }
                        aria-pressed={preferences.multiAgentDefault}
                        className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                          preferences.multiAgentDefault
                            ? 'bg-[#0A0A0A] text-white dark:bg-white dark:text-black'
                            : 'border border-[#D4D4D8] bg-white text-[#52525B] dark:border-[#27272A] dark:bg-[#141416] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {preferences.multiAgentDefault ? 'Actif' : 'Inactif'}
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      <textarea
                        rows={4}
                        value={agentTask}
                        onChange={(e) => setAgentTask(e.target.value)}
                        placeholder="Décris un projet complexe (ex. : Conçois l’architecture, le planning et le lancement d’une application de révisions pour étudiants)…"
                        className="w-full resize-none rounded-2xl border border-[#E4E4E7] bg-[#F8F8F9] p-3.5 text-[14px] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-white"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={!agentTask.trim()}
                          onClick={() => {
                            onSendPromptToChat(agentTask.trim(), { multiAgent: true });
                            setAgentTask('');
                            onClose();
                          }}
                          className="ems-flow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold disabled:opacity-40"
                        >
                          <Bot className="h-4 w-4" />
                          <span>Lancer les 3 agents dans le chat</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* CODE SANDBOX */}
                {activeTab === 'sandbox' && (
                  <div className="flex h-full flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SANDBOX_STARTERS.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              setSandboxLang(st.language);
                              setSandboxCode(st.code);
                              setSandboxLogs([]);
                              setSandboxSrcDoc(buildSandboxSrcDoc(st.code, st.language));
                              setSandboxRunKey((k) => k + 1);
                            }}
                            className="rounded-lg border border-[#E4E4E7] px-2.5 py-1 text-[12px] font-medium hover:bg-[#F4F4F5] dark:border-[#27272A] dark:hover:bg-[#18181B]"
                          >
                            {st.label}
                          </button>
                        ))}
                        <select
                          aria-label="Langage du labo"
                          value={sandboxLang}
                          onChange={(e) => setSandboxLang(e.target.value)}
                          className="rounded-lg border border-[#E4E4E7] bg-white px-2 py-1 text-[12px] dark:border-[#27272A] dark:bg-[#141416] dark:text-white"
                        >
                          <option value="js">JavaScript</option>
                          <option value="html">HTML</option>
                          <option value="svg">SVG</option>
                          <option value="json">JSON (lint)</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void copyText(sandboxCode, 'sandbox-code')}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] px-2.5 text-[12px] font-medium dark:border-[#27272A]"
                        >
                          {copiedId === 'sandbox-code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>Copier</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRunSandbox}
                          className="ems-flow-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-semibold"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Exécuter</span>
                        </button>
                      </div>
                    </div>

                    {/* Live syntax check bar */}
                    <div
                      className={`rounded-xl border px-3 py-2 text-[12px] ${
                        sandboxIssues.length === 0
                          ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                      }`}
                    >
                      {sandboxIssues.length === 0 ? (
                        <span>Syntaxe OK — aucune anomalie détectée.</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {sandboxIssues.map((iss, idx) => (
                            <li key={idx}>
                              {iss.line ? `Ligne ${iss.line} : ` : ''}{iss.message}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="grid min-h-[340px] flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
                      <textarea
                        value={sandboxCode}
                        onChange={(e) => setSandboxCode(e.target.value)}
                        spellCheck={false}
                        aria-label="Éditeur de code sandbox"
                        className="h-full min-h-[260px] w-full resize-none rounded-2xl border border-[#E4E4E7] bg-[#0B0B0D] p-3.5 font-mono text-[13px] leading-relaxed text-[#F4F4F5] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A]"
                      />
                      <div className="flex min-h-[260px] flex-col gap-2 overflow-hidden">
                        <div className="flex-1 overflow-hidden rounded-2xl border border-[#E4E4E7] bg-[#09090b] dark:border-[#26262A]">
                          {sandboxSrcDoc ? (
                            <iframe
                              key={sandboxRunKey}
                              title="Environnement sandbox EMS"
                              sandbox="allow-scripts"
                              srcDoc={sandboxSrcDoc}
                              className="h-full min-h-[170px] w-full border-0"
                            />
                          ) : (
                            <div className="grid h-full min-h-[170px] place-items-center p-4 text-center text-[13px] text-[#71717A]">
                              Clique sur « Exécuter » pour lancer le code en isolation totale.
                            </div>
                          )}
                        </div>
                        <div className="scroll-slim max-h-36 overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-[#09090b] p-3 font-mono text-[12px] text-[#D4D4D8] dark:border-[#26262A]">
                          <p className="mb-1 text-[10.5px] font-semibold tracking-wider text-[#71717A] uppercase">
                            Console isolée ({sandboxLogs.length})
                          </p>
                          {sandboxLogs.length === 0 ? (
                            <p className="text-[#52525B]">Aucune sortie console.</p>
                          ) : (
                            sandboxLogs.map((entry, idx) => (
                              <div
                                key={idx}
                                className={
                                  entry.level === 'error'
                                    ? 'text-rose-400'
                                    : entry.level === 'warn'
                                      ? 'text-amber-300'
                                      : 'text-emerald-300'
                                }
                              >
                                &gt; {entry.text}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* PLUGINS */}
                {activeTab === 'plugins' && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="font-display text-lg font-semibold">Plugins modulaires ({preferences.enabledPlugins.length}/{BUILTIN_PLUGINS.length})</h3>
                      <p className="text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                        Active uniquement les outils utiles et ajoute tes propres plugins personnalisés à mot-clé.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {BUILTIN_PLUGINS.map((plugin) => {
                        const enabled = preferences.enabledPlugins.includes(plugin.id);
                        return (
                          <div
                            key={plugin.id}
                            className="flex items-start justify-between gap-3 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#222226] dark:bg-[#0C0C0E]"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-[13.5px] font-semibold">{plugin.name}</p>
                                <span className="rounded-full bg-[#E4E4E7] px-1.5 py-0.5 text-[10px] font-semibold text-[#52525B] dark:bg-[#222226] dark:text-[#D4D4D8]">
                                  {plugin.badge}
                                </span>
                              </div>
                              <p className="mt-1 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">{plugin.description}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleBuiltinPlugin(plugin.id)}
                              aria-pressed={enabled}
                              className={`shrink-0 rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                                enabled
                                  ? 'bg-[#0A0A0A] text-white dark:bg-white dark:text-black'
                                  : 'border border-[#D4D4D8] text-[#71717A] dark:border-[#27272A]'
                              }`}
                            >
                              {enabled ? 'Actif' : 'Off'}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-3 rounded-2xl border border-[#E4E4E7] bg-[#F8F8F9] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <p className="text-[14px] font-semibold">Créer un plugin personnalisé</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={newPluginName}
                          onChange={(e) => setNewPluginName(e.target.value)}
                          placeholder="Nom (ex. : Coach SQL)"
                          className="rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-[13px] dark:border-[#27272A] dark:bg-[#000000] dark:text-white"
                        />
                        <input
                          type="text"
                          value={newPluginTrigger}
                          onChange={(e) => setNewPluginTrigger(e.target.value)}
                          placeholder="Mot déclencheur (ex. : @sql)"
                          className="rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-[13px] dark:border-[#27272A] dark:bg-[#000000] dark:text-white"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={newPluginInstruction}
                        onChange={(e) => setNewPluginInstruction(e.target.value)}
                        placeholder="Instruction appliquée quand le mot déclencheur apparaît dans ton message…"
                        className="w-full resize-none rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-[13px] dark:border-[#27272A] dark:bg-[#000000] dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={!newPluginName.trim() || !newPluginTrigger.trim() || !newPluginInstruction.trim()}
                        onClick={handleAddCustomPlugin}
                        className="ems-flow-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Ajouter ce plugin</span>
                      </button>

                      {preferences.customPlugins.length > 0 && (
                        <div className="space-y-2 pt-2">
                          {preferences.customPlugins.map((cp) => (
                            <div
                              key={cp.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 dark:border-[#26262A] dark:bg-[#111113]"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-semibold">
                                  {cp.name}{' '}
                                  <span className="font-mono text-[11px] opacity-65">{cp.trigger}</span>
                                </p>
                                <p className="truncate text-[11.5px] text-[#71717A]">{cp.instruction}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdatePreferences({
                                    ...preferences,
                                    customPlugins: preferences.customPlugins.filter((p) => p.id !== cp.id),
                                  })
                                }
                                aria-label={`Supprimer ${cp.name}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* PDF / EPUB SUMMARIZER */}
                {activeTab === 'docs' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-display text-lg font-semibold">Résumé de documents longs (PDF / ePub)</h3>
                      <p className="text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                        Extraction 100 % locale dans ton navigateur, puis résumé, plan, quiz ou flashcards.
                      </p>
                    </div>
                    <input
                      ref={docFileInputRef}
                      type="file"
                      accept=".pdf,.epub,.txt,.md,.csv,.json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleDocUpload(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => docFileInputRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#D4D4D8] bg-[#FAFAFA] px-4 py-8 text-center transition-colors hover:border-[#0A0A0A] dark:border-[#27272A] dark:bg-[#0C0C0E] dark:hover:border-white"
                    >
                      <Upload className="h-6 w-6 text-[#71717A]" />
                      <span className="text-[13.5px] font-semibold">
                        Importer un fichier .pdf, .epub, .txt ou .md
                      </span>
                      <span className="text-[12px] text-[#71717A]">
                        Jusqu’à 120 000 caractères analysés en parallèle
                      </span>
                    </button>

                    {docError && (
                      <p className="rounded-xl border border-rose-500/25 bg-rose-50 px-3 py-2 text-[13px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
                        {docError}
                      </p>
                    )}

                    {extractedDoc && (
                      <div className="space-y-3 rounded-2xl border border-[#E4E4E7] bg-[#F8F8F9] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[14px] font-semibold">{extractedDoc.name}</p>
                            <p className="text-[12px] text-[#71717A]">
                              {extractedDoc.wordCount.toLocaleString('fr-FR')} mots · {extractedDoc.unitCount} {extractedDoc.unitLabel}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {([
                              ['summary', 'Résumé'],
                              ['outline', 'Plan'],
                              ['quiz', 'Quiz'],
                              ['flashcards', 'Flashcards'],
                            ] as const).map(([val, label]) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() => setDocMode(val)}
                                className={`rounded-lg px-2.5 py-1 text-[12px] font-medium ${
                                  docMode === val
                                    ? 'bg-[#0A0A0A] text-white dark:bg-white dark:text-black'
                                    : 'border border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#141416]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={docLoading}
                          onClick={() => void handleSummarizeDoc()}
                          className="ems-flow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold disabled:opacity-50"
                        >
                          {docLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                          <span>{docLoading ? 'Analyse en cours…' : 'Générer'}</span>
                        </button>
                      </div>
                    )}

                    {docResult && (
                      <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4 dark:border-[#222226] dark:bg-[#0D0D0F]">
                        <div className="mb-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => void copyText(docResult, 'doc-res')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E4E4E7] px-2.5 py-1 text-[12px] dark:border-[#27272A]"
                          >
                            {copiedId === 'doc-res' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>Copier</span>
                          </button>
                        </div>
                        <MarkdownRenderer content={docResult} />
                      </div>
                    )}
                  </div>
                )}

                {/* CREATIVE BRAINSTORMING */}
                {activeTab === 'creative' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-semibold">Mode Créatif Boosté</h3>
                        <p className="text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                          Choisis un framework de brainstorming pour générer des idées radicalement meilleures.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({
                            ...preferences,
                            creativeBoost: !preferences.creativeBoost,
                          })
                        }
                        aria-pressed={preferences.creativeBoost}
                        className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold ${
                          preferences.creativeBoost
                            ? 'bg-[#0A0A0A] text-white dark:bg-white dark:text-black'
                            : 'border border-[#D4D4D8] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]'
                        }`}
                      >
                        Boost chat : {preferences.creativeBoost ? 'Actif' : 'Inactif'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={creativeTopic}
                      onChange={(e) => setCreativeTopic(e.target.value)}
                      placeholder="Sujet ou idée de projet (ex. : Une app sociale pour apprendre la musique)…"
                      className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F8F8F9] px-4 py-3 text-[14px] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-white"
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {CREATIVE_FRAMEWORKS.map((fw) => (
                        <button
                          key={fw.id}
                          type="button"
                          onClick={() => {
                            const topic = creativeTopic.trim() || 'un nouveau projet tech innovant';
                            onSendPromptToChat(fw.buildPrompt(topic), { creative: true });
                            onClose();
                          }}
                          className="flex flex-col items-start rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 text-left transition-colors hover:border-[#0A0A0A] dark:border-[#222226] dark:bg-[#0C0C0E] dark:hover:border-white"
                        >
                          <p className="text-[14px] font-semibold">{fw.name}</p>
                          <p className="mt-1 text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">{fw.description}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* IMAGE GENERATOR */}
                {activeTab === 'image' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-display text-lg font-semibold">Générateur d’images &amp; Studio SVG</h3>
                      <p className="text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                        Décris un visuel : EMS tente l’image IA native et bascule sinon sur un artwork vectoriel SVG instantané.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={imagePrompt}
                        onChange={(e) => setImagePrompt(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleGenerateImage();
                        }}
                        placeholder="Ex. : Un vaisseau minimaliste en orbite autour d’une planète noire et blanche"
                        className="min-w-0 flex-1 rounded-xl border border-[#E4E4E7] bg-[#F8F8F9] px-3.5 py-2.5 text-[14px] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={!imagePrompt.trim() || imageLoading}
                        onClick={() => void handleGenerateImage()}
                        className="ems-flow-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-[13.5px] font-semibold disabled:opacity-40"
                      >
                        {imageLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                        <span>{imageLoading ? 'Création…' : 'Générer'}</span>
                      </button>
                    </div>
                    {imageError && (
                      <p className="rounded-xl border border-rose-500/25 bg-rose-50 px-3 py-2 text-[13px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
                        {imageError}
                      </p>
                    )}
                    {generatedMedia && (
                      <div className="space-y-3 rounded-2xl border border-[#E4E4E7] bg-[#0A0A0B] p-4 dark:border-[#26262A]">
                        <img
                          src={generatedMedia.dataUrl}
                          alt={generatedMedia.prompt}
                          className="mx-auto max-h-[380px] rounded-xl object-contain"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#A1A1AA]">
                          <span>
                            {generatedMedia.isFallbackSvg
                              ? 'Artwork vectoriel SVG instantané'
                              : 'Image native générée'}
                          </span>
                          <div className="flex gap-2">
                            <a
                              href={generatedMedia.dataUrl}
                              download={generatedMedia.isFallbackSvg ? 'ems-art.svg' : 'ems-image.png'}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#27272A] px-3 py-1.5 font-medium text-white hover:bg-[#1C1C1F]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Télécharger</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                onSendPromptToChat(`Image générée : « ${generatedMedia.prompt} »`, {
                                  generatedMedia,
                                });
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-semibold text-black hover:opacity-90"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>Envoyer au chat</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* PERFORMANCE STATS */}
                {activeTab === 'stats' && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="font-display text-lg font-semibold">Performances &amp; Statistiques</h3>
                      <p className="text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                        Mesures réelles enregistrées sur tes sessions locales.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {[
                        { label: 'Sessions', value: String(stats.totalSessions) },
                        { label: 'Messages', value: String(stats.totalMessages) },
                        { label: 'Mots échangés', value: stats.totalWords.toLocaleString('fr-FR') },
                        { label: 'TTFT moyen', value: stats.avgTtftMs ? formatDurationMs(stats.avgTtftMs) : '—' },
                        { label: 'Durée moy.', value: stats.avgDurationMs ? formatDurationMs(stats.avgDurationMs) : '—' },
                        { label: 'Record vitesse', value: stats.fastestMs ? formatDurationMs(stats.fastestMs) : '—' },
                        { label: 'Mémoire active', value: `${preferences.memoryFacts.length}/${memoryLimit}` },
                        { label: 'Plugins actifs', value: `${preferences.enabledPlugins.length + preferences.customPlugins.filter((p) => p.enabled).length}` },
                      ].map((kpi) => (
                        <div key={kpi.label} className="rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#222226] dark:bg-[#0C0C0E]">
                          <p className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA]">{kpi.label}</p>
                          <p className="mt-1 font-display text-xl font-bold tabular-nums">{kpi.value}</p>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <div className="flex items-center gap-2">
                        <Activity className="h-4 w-4" />
                        <p className="text-[13.5px] font-semibold">Comparatif vitesse : Standard vs Pro vs Ultra</p>
                      </div>
                      {(['standard', 'pro', 'ultra'] as const).map((tier) => {
                        const ms = stats.tierAvg[tier];
                        const count = stats.tierCount[tier];
                        const pct = ms ? Math.max(8, Math.round((ms / maxTierDuration) * 100)) : 0;
                        return (
                          <div key={tier} className="space-y-1">
                            <div className="flex justify-between text-[12px]">
                              <span className="font-semibold capitalize">{tier} ({count})</span>
                              <span className="font-mono tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                                {ms ? formatDurationMs(ms) : 'Aucune mesure'}
                              </span>
                            </div>
                            <div className="h-2.5 overflow-hidden rounded-full bg-[#E4E4E7] dark:bg-[#1F1F23]">
                              <div
                                className="ems-flow-bg h-full rounded-full transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <p className="mb-3 text-[13.5px] font-semibold">Activité des 7 derniers jours</p>
                      <div className="flex h-24 items-end gap-2">
                        {stats.dayCounts.map((cnt, idx) => (
                          <div key={idx} className="flex flex-1 flex-col items-center gap-1">
                            <div
                              className="w-full rounded-t-lg bg-[#0A0A0A] transition-all dark:bg-white"
                              style={{ height: `${Math.max(4, Math.round((cnt / maxDayCount) * 76))}px`, opacity: cnt > 0 ? 1 : 0.15 }}
                            />
                            <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                              J-{6 - idx}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {stats.tools.length > 0 && (
                      <div className="rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                        <p className="mb-2 text-[13.5px] font-semibold">Outils déclenchés</p>
                        <div className="flex flex-wrap gap-2">
                          {stats.tools.map(([tool, count]) => (
                            <span key={tool} className="rounded-full border border-[#E4E4E7] bg-white px-3 py-1 text-[12px] font-medium dark:border-[#27272A] dark:bg-[#141416]">
                              {tool} · {count}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ENCRYPTED CLOUD SYNC */}
                {activeTab === 'sync' && (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <h3 className="text-[14.5px] font-semibold">Synchronisation chiffrée AES-256-GCM</h3>
                        <p className="mt-0.5 text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
                          Tes sessions et ta mémoire sont chiffrées directement dans ton navigateur avant d’être envoyées. Le serveur ne peut pas les lire.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[12.5px] font-semibold">Phrase secrète de chiffrement</label>
                      <input
                        type="password"
                        value={syncPassphrase}
                        onChange={(e) => setSyncPassphrase(e.target.value)}
                        placeholder="Minimum 4 caractères…"
                        className="w-full rounded-xl border border-[#E4E4E7] bg-[#F8F8F9] px-3.5 py-2.5 text-[14px] dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-2.5 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                        <p className="text-[13.5px] font-semibold">Envoyer vers le cloud</p>
                        <button
                          type="button"
                          disabled={syncBusy || syncPassphrase.trim().length < 4}
                          onClick={() => void handleSyncPush()}
                          className="ems-flow-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold disabled:opacity-40"
                        >
                          <Cloud className="h-4 w-4" />
                          <span>Synchroniser maintenant</span>
                        </button>
                        {lastSyncCode && (
                          <button
                            type="button"
                            onClick={() => void copyText(lastSyncCode, 'sync-code')}
                            className="flex w-full items-center justify-between rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-[12.5px] font-bold dark:border-[#27272A] dark:bg-[#141416]"
                          >
                            <span>{lastSyncCode}</span>
                            {copiedId === 'sync-code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>

                      <div className="space-y-2.5 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                        <p className="text-[13.5px] font-semibold">Restaurer depuis un autre appareil</p>
                        <input
                          type="text"
                          value={syncCodeInput}
                          onChange={(e) => setSyncCodeInput(e.target.value)}
                          placeholder="EMS-XXXX-XXXX-XXXX"
                          className="w-full rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-[13px] uppercase dark:border-[#27272A] dark:bg-[#000000] dark:text-white"
                        />
                        <button
                          type="button"
                          disabled={syncBusy || syncPassphrase.trim().length < 4 || !syncCodeInput.trim()}
                          onClick={() => void handleSyncPull()}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#0A0A0A] bg-white px-4 py-2 text-[13px] font-semibold text-[#0A0A0A] hover:bg-[#F4F4F5] disabled:opacity-40 dark:border-white dark:bg-[#141416] dark:text-white"
                        >
                          <Download className="h-4 w-4" />
                          <span>Récupérer &amp; déchiffrer</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={backupFileRef}
                        type="file"
                        accept=".ems-backup,.json"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleImportEncryptedFile(f);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        disabled={syncPassphrase.trim().length < 4}
                        onClick={() => void handleExportEncryptedFile()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E4E7] px-3.5 py-2 text-[12.5px] font-medium disabled:opacity-40 dark:border-[#27272A]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Exporter .ems-backup</span>
                      </button>
                      <button
                        type="button"
                        disabled={syncPassphrase.trim().length < 4}
                        onClick={() => backupFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E4E7] px-3.5 py-2 text-[12.5px] font-medium disabled:opacity-40 dark:border-[#27272A]"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Importer .ems-backup</span>
                      </button>
                    </div>

                    {syncMessage && (
                      <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-700 dark:text-emerald-300">
                        {syncMessage}
                      </p>
                    )}
                    {syncError && (
                      <p className="rounded-xl border border-rose-500/25 bg-rose-50 px-3 py-2 text-[13px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
                        {syncError}
                      </p>
                    )}
                  </div>
                )}

                {/* DEDICATED API */}
                {activeTab === 'api' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-semibold">API dédiée EMS (/api/v1/chat)</h3>
                        <p className="text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                          Connecte EMS à tes apps avec des clés personnelles hachées SHA-256.
                        </p>
                      </div>
                      {apiHealth && (
                        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {apiHealth}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={apiKeyName}
                        onChange={(e) => setApiKeyName(e.target.value)}
                        placeholder="Nom du projet (ex. : Mon bot Discord)"
                        className="min-w-0 flex-1 rounded-xl border border-[#E4E4E7] bg-[#F8F8F9] px-3.5 py-2 text-[13.5px] dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={apiLoading}
                        onClick={() => void handleCreateApiKey()}
                        className="ems-flow-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold disabled:opacity-40"
                      >
                        <KeyRound className="h-4 w-4" />
                        <span>Créer une clé</span>
                      </button>
                    </div>

                    {revealedSecret && (
                      <div className="space-y-1.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5">
                        <p className="text-[12px] font-semibold text-amber-800 dark:text-amber-200">
                          Copie cette clé maintenant (elle ne sera plus affichée) :
                        </p>
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-black/80 px-3 py-2 font-mono text-[12px] text-white">
                          <span className="truncate">{revealedSecret}</span>
                          <button
                            type="button"
                            onClick={() => void copyText(revealedSecret, 'api-secret')}
                            className="shrink-0 rounded-md bg-white/15 px-2 py-1 text-[11px]"
                          >
                            {copiedId === 'api-secret' ? 'Copié' : 'Copier'}
                          </button>
                        </div>
                      </div>
                    )}

                    {apiKeys.length > 0 && (
                      <div className="space-y-2">
                        {apiKeys.map((k) => (
                          <div key={k.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 dark:border-[#222226] dark:bg-[#0C0C0E]">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold">{k.name}</p>
                              <p className="font-mono text-[11.5px] text-[#71717A]">{k.prefix}…</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteApiKey(k.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Révoquer</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-3">
                      {([
                        ['curl', 'cURL', curlSnippet],
                        ['js', 'JavaScript (fetch)', fetchSnippet],
                        ['py', 'Python', pythonSnippet],
                      ] as const).map(([id, label, code]) => (
                        <div key={id} className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-[#0B0B0D] dark:border-[#26262A]">
                          <div className="flex items-center justify-between border-b border-[#1F1F23] px-3.5 py-2 text-[12px] text-[#A1A1AA]">
                            <span className="font-semibold text-white">{label}</span>
                            <button
                              type="button"
                              onClick={() => void copyText(code, `snip-${id}`)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 hover:bg-white/10"
                            >
                              {copiedId === `snip-${id}` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              <span>{copiedId === `snip-${id}` ? 'Copié' : 'Copier'}</span>
                            </button>
                          </div>
                          <pre className="scroll-slim overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-[#E4E4E7]">
                            <code>{code}</code>
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* OFFLINE & PWA */}
                {activeTab === 'offline' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <div className="flex items-center gap-3">
                        {isOnline ? (
                          <Wifi className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <WifiOff className="h-5 w-5 text-amber-500" />
                        )}
                        <div>
                          <p className="text-[14px] font-semibold">
                            {isOnline ? 'Connexion active' : 'Appareil hors-ligne'}
                          </p>
                          <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                            EMS reste installable et fonctionnel sans réseau.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({ ...preferences, offlineOnly: !preferences.offlineOnly })
                        }
                        aria-pressed={preferences.offlineOnly}
                        className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold ${
                          preferences.offlineOnly
                            ? 'bg-amber-500 text-black'
                            : 'border border-[#D4D4D8] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]'
                        }`}
                      >
                        Forcer hors-ligne : {preferences.offlineOnly ? 'Oui' : 'Non'}
                      </button>
                    </div>

                    <div className="rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <p className="text-[14px] font-semibold">Installer EMS (PWA)</p>
                      {pwa.isInstalled ? (
                        <p className="mt-1 text-[13px] text-emerald-600 dark:text-emerald-400">
                          EMS est déjà installé sur cet appareil.
                        </p>
                      ) : pwa.isInstallable ? (
                        <button
                          type="button"
                          onClick={() => void pwa.install()}
                          className="ems-flow-btn mt-2 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold"
                        >
                          <Download className="h-4 w-4" />
                          <span>Installer l’application</span>
                        </button>
                      ) : pwa.isIOS ? (
                        <p className="mt-1 text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
                          Sur iPhone/iPad : appuie sur <strong>Partager</strong> puis <strong>Sur l’écran d’accueil</strong>.
                        </p>
                      ) : (
                        <p className="mt-1 text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
                          Utilise le menu de ton navigateur (« Installer l’application ») pour épingler EMS en local.
                        </p>
                      )}
                    </div>

                    <div className="space-y-2.5 rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#222226] dark:bg-[#0C0C0E]">
                      <p className="text-[14px] font-semibold">Tester le mini-assistant local (0 réseau)</p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={offlineQuery}
                          onChange={(e) => setOfflineQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              setOfflineOutput(answerOfflineQuery(offlineQuery, preferences.memoryFacts));
                            }
                          }}
                          placeholder="Ex. : (120 * 1.2) + 45, 10 km en miles, mot de passe 20, uuid…"
                          className="min-w-0 flex-1 rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-[13.5px] dark:border-[#27272A] dark:bg-[#000000] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setOfflineOutput(answerOfflineQuery(offlineQuery, preferences.memoryFacts))
                          }
                          className="ems-flow-btn rounded-xl px-4 py-2 text-[13px] font-semibold"
                        >
                          Exécuter
                        </button>
                      </div>
                      {offlineOutput && (
                        <div className="rounded-xl border border-[#E4E4E7] bg-white p-3 dark:border-[#26262A] dark:bg-[#0D0D0F]">
                          <MarkdownRenderer content={offlineOutput} />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
