import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowDown,
  Check,
  Command,
  Copy,
  Download,
  FileText,
  Menu,
  MoreVertical,
  Palette,
  PanelLeftOpen,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type {
  AssistantPersona,
  BuiltinPluginId,
  ChatMessage,
  ChatPreferences,
  ChatSource,
  Conversation,
  CustomPlugin,
  EmotionTag,
  FlowAccent,
  GeneratedMedia,
  ImageAttachment,
  LiveToolTag,
  ModelTier,
  MultiAgentStep,
  PlanTier,
  PromptIntent,
  PromptTemplate,
  ResponseFormat,
  SpeedMode,
  StudioTab,
  TextFileAttachment,
  ThemeMode,
  WebSearchMode,
} from './types/chat';
import {
  APP_NAME,
  DEFAULT_CONVERSATION_TITLE,
  DEFAULT_PREFERENCES,
  FLOW_ACCENTS,
  PERSONA_PRESETS,
  PROMPT_TEMPLATES,
  SPEED_MODE_TO_THINKING,
  buildApiMessagesPayload,
  countConversationWords,
  createConversation,
  createId,
  filterConversations,
  formatConversationAsHtml,
  formatConversationAsMarkdown,
  formatConversationAsPlainText,
  getDaysRemaining,
  getMemoryLimit,
  hasTierAccess,
  sanitizeFilename,
  stripAttachmentsForStorage,
  stripMarkdownForSpeech,
  truncateMessagesForEdit,
} from './utils/chat';
import { cleanSmartTitle, extractMetaTags } from './utils/aiRouter';
import {
  detectNaturalMemoryCommand,
  toggleChecklistItemInMarkdown,
} from './utils/aiBoost';
import { sanitizeUrl } from './utils/markdown';
import { DEFAULT_ENABLED_PLUGINS, matchCustomPlugins } from './utils/plugins';
import { answerOfflineQuery } from './utils/offlineEngine';
import { polishFrenchTypography } from './utils/syntaxGuard';
import { useOnlineStatus } from './hooks/usePWA';
import { BrandMark } from './components/BrandMark';
import { Sidebar } from './components/Sidebar';
import { EmptyState } from './components/EmptyState';
import { MessageItem } from './components/MessageItem';
import { Composer } from './components/Composer';
import { PreferencesDialog } from './components/PreferencesDialog';
import { ShortcutsDialog } from './components/ShortcutsDialog';
import { LibraryModal, type LibraryTab } from './components/LibraryModal';
import { ModelSelector } from './components/ModelSelector';
import { PricingModal } from './components/PricingModal';
import { StudioHubModal } from './components/StudioHubModal';
import { VoiceModal } from './components/VoiceModal';
import { FlowBackdrop } from './components/FlowBackdrop';
import { CommandPalette } from './components/CommandPalette';

const STORAGE_CONVERSATIONS_KEY = 'ems_conversations_v1';
const STORAGE_ACTIVE_KEY = 'ems_active_conversation_v1';
const STORAGE_PREFS_KEY = 'ems_preferences_v1';
const STORAGE_THEME_KEY = 'ems_theme_v1';
const STORAGE_TEMPLATES_KEY = 'ems_custom_templates_v1';
const STORAGE_PLAN_DISPLAY_KEY = 'ems_plan_display_v1';

function loadPlanDisplaySnapshot(): { plan: PlanTier; expiresAt: number | null } {
  try {
    const raw = localStorage.getItem(STORAGE_PLAN_DISPLAY_KEY);
    if (!raw) return { plan: 'free', expiresAt: null };
    const parsed = JSON.parse(raw) as { plan?: unknown; expiresAt?: unknown };
    const expiresAt =
      typeof parsed.expiresAt === 'number' && Number.isFinite(parsed.expiresAt)
        ? parsed.expiresAt
        : null;
    if (expiresAt && expiresAt <= Date.now()) {
      localStorage.removeItem(STORAGE_PLAN_DISPLAY_KEY);
      return { plan: 'free', expiresAt: null };
    }
    const plan: PlanTier =
      parsed.plan === 'ultra' ? 'ultra' : parsed.plan === 'pro' ? 'pro' : 'free';
    return { plan, expiresAt: plan === 'free' ? null : expiresAt };
  } catch {
    return { plan: 'free', expiresAt: null };
  }
}

function savePlanDisplaySnapshot(plan: PlanTier, expiresAt: number | null): void {
  try {
    if (plan === 'free') {
      localStorage.removeItem(STORAGE_PLAN_DISPLAY_KEY);
    } else {
      localStorage.setItem(STORAGE_PLAN_DISPLAY_KEY, JSON.stringify({ plan, expiresAt }));
    }
  } catch {
    // ignore storage errors
  }
}

function loadInitialConversations(): Conversation[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_CONVERSATIONS_KEY) ||
      localStorage.getItem('fil_conversations_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).id === 'string' &&
          typeof (item as Record<string, unknown>).title === 'string' &&
          Array.isArray((item as Record<string, unknown>).messages)
      )
      .map((item) => {
        const rawMessages = item.messages as unknown[];
        const messages: ChatMessage[] = rawMessages
          .filter(
            (m): m is Record<string, unknown> =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof (m as Record<string, unknown>).id === 'string' &&
              ((m as Record<string, unknown>).role === 'user' ||
                (m as Record<string, unknown>).role === 'assistant') &&
              typeof (m as Record<string, unknown>).content === 'string'
          )
          .map((m) => ({
            id: m.id as string,
            role: m.role as 'user' | 'assistant',
            content: m.content as string,
            createdAt:
              typeof m.createdAt === 'number' && Number.isFinite(m.createdAt)
                ? m.createdAt
                : now,
            error: typeof m.error === 'string' ? m.error : undefined,
            ttftMs:
              typeof m.ttftMs === 'number' && Number.isFinite(m.ttftMs)
                ? m.ttftMs
                : undefined,
            durationMs:
              typeof m.durationMs === 'number' && Number.isFinite(m.durationMs)
                ? m.durationMs
                : undefined,
            intent:
              m.intent === 'chat' ||
              m.intent === 'code' ||
              m.intent === 'math' ||
              m.intent === 'writing' ||
              m.intent === 'learning' ||
              m.intent === 'strategy'
                ? (m.intent as PromptIntent)
                : undefined,
            modelTier:
              m.modelTier === 'standard' || m.modelTier === 'pro' || m.modelTier === 'ultra'
                ? (m.modelTier as ModelTier)
                : undefined,
            suggestions: Array.isArray(m.suggestions)
              ? m.suggestions
                  .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                  .slice(0, 3)
              : undefined,
            thoughtSummary:
              typeof m.thoughtSummary === 'string' && m.thoughtSummary.trim()
                ? m.thoughtSummary.slice(0, 4000)
                : undefined,
            sources: Array.isArray(m.sources)
              ? m.sources
                  .map((s): ChatSource | null => {
                    if (!s || typeof s !== 'object') return null;
                    const rec = s as Record<string, unknown>;
                    if (typeof rec.url !== 'string') return null;
                    const safeUrl = sanitizeUrl(rec.url);
                    if (!safeUrl) return null;
                    const title =
                      typeof rec.title === 'string' && rec.title.trim()
                        ? rec.title.trim().slice(0, 120)
                        : undefined;
                    return title ? { url: safeUrl, title } : { url: safeUrl };
                  })
                  .filter((s): s is ChatSource => s !== null)
                  .slice(0, 10)
              : undefined,
            usedWebSearch: Boolean(m.usedWebSearch),
            liveTools: Array.isArray(m.liveTools)
              ? m.liveTools
                  .filter(
                    (t): t is LiveToolTag =>
                      t === 'web' ||
                      t === 'weather' ||
                      t === 'finance' ||
                      t === 'url' ||
                      t === 'file' ||
                      t === 'plugin' ||
                      t === 'agents' ||
                      t === 'image' ||
                      t === 'offline' ||
                      t === 'doc' ||
                      t === 'creative' ||
                      t === 'syntax' ||
                      t === 'calc' ||
                      t === 'quiz' ||
                      t === 'plan' ||
                      t === 'debate'
                  )
                  .slice(0, 6)
              : undefined,
            emotion:
              m.emotion === 'enthousiaste' ||
              m.emotion === 'curieux' ||
              m.emotion === 'calme' ||
              m.emotion === 'urgent' ||
              m.emotion === 'frustré' ||
              m.emotion === 'réfléchi' ||
              m.emotion === 'créatif'
                ? (m.emotion as EmotionTag)
                : undefined,
            agentSteps: Array.isArray(m.agentSteps)
              ? (m.agentSteps as MultiAgentStep[]).slice(0, 5)
              : undefined,
            generatedMedia:
              m.generatedMedia &&
              typeof m.generatedMedia === 'object' &&
              typeof (m.generatedMedia as GeneratedMedia).dataUrl === 'string'
                ? (m.generatedMedia as GeneratedMedia)
                : undefined,
            offlineGenerated: Boolean(m.offlineGenerated),
            bookmarked: Boolean(m.bookmarked),
          }));
        return {
          id: item.id as string,
          title: item.title as string,
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : now,
          updatedAt:
            typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
              ? item.updatedAt
              : now,
          pinned: Boolean(item.pinned),
          messages,
        };
      });
  } catch {
    return [];
  }
}

function loadInitialPreferences(): ChatPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<ChatPreferences>;
    const speedMode: SpeedMode =
      parsed.speedMode === 'turbo' ||
      parsed.speedMode === 'balanced' ||
      parsed.speedMode === 'deep'
        ? parsed.speedMode
        : DEFAULT_PREFERENCES.speedMode;
    const persona: AssistantPersona =
      parsed.persona === 'auto' ||
      parsed.persona === 'code' ||
      parsed.persona === 'writing' ||
      parsed.persona === 'tutor' ||
      parsed.persona === 'strategy'
        ? parsed.persona
        : DEFAULT_PREFERENCES.persona;
    let accent: FlowAccent =
      parsed.accent === 'mono' ||
      parsed.accent === 'cobalt' ||
      parsed.accent === 'solar' ||
      parsed.accent === 'emerald' ||
      parsed.accent === 'crimson'
        ? parsed.accent
        : DEFAULT_PREFERENCES.accent;
    // One-time migration to the pure OLED monochrome Grok-inspired look
    if (!localStorage.getItem('ems_grok_v3_migrated')) {
      localStorage.setItem('ems_grok_v3_migrated', '1');
      accent = 'mono';
    }
    const responseFormat: ResponseFormat =
      parsed.responseFormat === 'default' ||
      parsed.responseFormat === 'bullets' ||
      parsed.responseFormat === 'table' ||
      parsed.responseFormat === 'steps' ||
      parsed.responseFormat === 'code'
        ? parsed.responseFormat
        : DEFAULT_PREFERENCES.responseFormat;
    const modelTier: ModelTier =
      parsed.modelTier === 'standard' || parsed.modelTier === 'pro' || parsed.modelTier === 'ultra'
        ? parsed.modelTier
        : DEFAULT_PREFERENCES.modelTier;
    const webSearchMode: WebSearchMode =
      parsed.webSearchMode === 'auto' ||
      parsed.webSearchMode === 'on' ||
      parsed.webSearchMode === 'off'
        ? parsed.webSearchMode
        : DEFAULT_PREFERENCES.webSearchMode;
    return {
      style:
        parsed.style === 'balanced' ||
        parsed.style === 'concise' ||
        parsed.style === 'detailed' ||
        parsed.style === 'technical' ||
        parsed.style === 'creative'
          ? parsed.style
          : DEFAULT_PREFERENCES.style,
      speedMode,
      persona,
      accent,
      responseFormat,
      modelTier,
      webSearchMode,
      thinkingLevel: SPEED_MODE_TO_THINKING[speedMode],
      customInstruction:
        typeof parsed.customInstruction === 'string'
          ? parsed.customInstruction.slice(0, 1000)
          : '',
      memoryFacts: Array.isArray(parsed.memoryFacts)
        ? parsed.memoryFacts
            .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
            .map((f) => f.trim().slice(0, 140))
            .slice(0, 100)
        : [],
      autoPolish: typeof parsed.autoPolish === 'boolean' ? parsed.autoPolish : DEFAULT_PREFERENCES.autoPolish,
      offlineOnly: typeof parsed.offlineOnly === 'boolean' ? parsed.offlineOnly : DEFAULT_PREFERENCES.offlineOnly,
      creativeBoost: typeof parsed.creativeBoost === 'boolean' ? parsed.creativeBoost : DEFAULT_PREFERENCES.creativeBoost,
      multiAgentDefault: typeof parsed.multiAgentDefault === 'boolean' ? parsed.multiAgentDefault : DEFAULT_PREFERENCES.multiAgentDefault,
      enabledPlugins: Array.isArray(parsed.enabledPlugins)
        ? (parsed.enabledPlugins.filter((p): p is BuiltinPluginId => typeof p === 'string') as BuiltinPluginId[])
        : DEFAULT_ENABLED_PLUGINS,
      customPlugins: Array.isArray(parsed.customPlugins)
        ? parsed.customPlugins
            .filter(
              (p): p is CustomPlugin =>
                Boolean(p) &&
                typeof p === 'object' &&
                typeof (p as CustomPlugin).id === 'string' &&
                typeof (p as CustomPlugin).name === 'string' &&
                typeof (p as CustomPlugin).trigger === 'string' &&
                typeof (p as CustomPlugin).instruction === 'string'
            )
            .slice(0, 20)
        : [],
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function loadCustomTemplates(): PromptTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is PromptTemplate =>
          Boolean(t) &&
          typeof t === 'object' &&
          typeof t.id === 'string' &&
          typeof t.command === 'string' &&
          typeof t.label === 'string' &&
          typeof t.prompt === 'string'
      )
      .map((t) => ({
        id: t.id,
        command: t.command,
        label: t.label,
        description: typeof t.description === 'string' ? t.description : 'Modèle personnalisé',
        prompt: t.prompt,
        custom: true,
      }));
  } catch {
    return [];
  }
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(loadInitialConversations);
  const [activeId, setActiveId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_KEY);
      if (saved) return saved;
    } catch {
      // ignore
    }
    const loaded = loadInitialConversations();
    return loaded[0]?.id ?? null;
  });

  const [preferences, setPreferences] = useState<ChatPreferences>(loadInitialPreferences);
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [customTemplates, setCustomTemplates] = useState<PromptTemplate[]>(loadCustomTemplates);

  const [composerText, setComposerText] = useState('');
  const [attachments, setAttachments] = useState<ImageAttachment[]>([]);
  const [attachedFiles, setAttachedFiles] = useState<TextFileAttachment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [streamingPhase, setStreamingPhase] = useState<string | null>(null);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('bookmarks');
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('overview50');
  const [sandboxSeed, setSandboxSeed] = useState<{ code: string; language: string } | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [plan, setPlan] = useState<PlanTier>(() => loadPlanDisplaySnapshot().plan);
  const [planExpiresAt, setPlanExpiresAt] = useState<number | null>(
    () => loadPlanDisplaySnapshot().expiresAt
  );
  const planDaysRemaining = useMemo(() => getDaysRemaining(planExpiresAt), [planExpiresAt]);
  const memoryLimit = useMemo(() => getMemoryLimit(plan), [plan]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [summarizingThread, setSummarizingThread] = useState(false);
  const [copiedThread, setCopiedThread] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const isOnline = useOnlineStatus();

  const planTokenRef = useRef<string | null>(null);
  const latestStateRef = useRef({
    conversations,
    activeId,
    preferences,
    customTemplates,
  });
  latestStateRef.current = { conversations, activeId, preferences, customTemplates };
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const threadSearchInputRef = useRef<HTMLInputElement>(null);
  const userScrolledUpRef = useRef(false);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 3200);
  }, []);

  // Verify authoritative subscription/unlock status from the server on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/plan/status', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { plan?: PlanTier; expiresAt?: number | null } | null) => {
        if (cancelled || !data) return;
        const serverPlan: PlanTier =
          data.plan === 'ultra' ? 'ultra' : data.plan === 'pro' ? 'pro' : 'free';
        const serverExp =
          serverPlan === 'free'
            ? null
            : typeof data.expiresAt === 'number' && Number.isFinite(data.expiresAt)
              ? data.expiresAt
              : null;
        setPlan(serverPlan);
        setPlanExpiresAt(serverExp);
        savePlanDisplaySnapshot(serverPlan, serverExp);
        if (serverPlan === 'free') {
          setPreferences((prev) =>
            prev.modelTier === 'standard' ? prev : { ...prev, modelTier: 'standard' }
          );
        } else if (serverPlan === 'pro') {
          setPreferences((prev) =>
            prev.modelTier === 'ultra' ? { ...prev, modelTier: 'pro' } : prev
          );
        }
      })
      .catch(() => {
        // Keep last verified display snapshot on transient network errors
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Guarantee zero lost conversations, memory facts, or settings when leaving the app/tab
  useEffect(() => {
    const flushAll = () => {
      const snap = latestStateRef.current;
      try {
        localStorage.setItem(
          STORAGE_CONVERSATIONS_KEY,
          JSON.stringify(stripAttachmentsForStorage(snap.conversations))
        );
        if (snap.activeId) {
          localStorage.setItem(STORAGE_ACTIVE_KEY, snap.activeId);
        }
        localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(snap.preferences));
        localStorage.setItem(STORAGE_TEMPLATES_KEY, JSON.stringify(snap.customTemplates));
      } catch {
        // ignore quota errors
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushAll();
    };
    window.addEventListener('pagehide', flushAll);
    window.addEventListener('beforeunload', flushAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushAll);
      window.removeEventListener('beforeunload', flushAll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Sync dark mode class and live Flow accent attribute on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', preferences.accent);
  }, [preferences.accent]);

  useEffect(() => {
    if (isStreaming) return;
    try {
      const safeData = stripAttachmentsForStorage(conversations);
      localStorage.setItem(STORAGE_CONVERSATIONS_KEY, JSON.stringify(safeData));
    } catch {
      // ignore quota errors
    }
  }, [conversations, isStreaming]);

  useEffect(() => {
    try {
      if (activeId) {
        localStorage.setItem(STORAGE_ACTIVE_KEY, activeId);
      } else {
        localStorage.removeItem(STORAGE_ACTIVE_KEY);
      }
    } catch {
      // ignore
    }
  }, [activeId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TEMPLATES_KEY, JSON.stringify(customTemplates));
    } catch {
      // ignore
    }
  }, [customTemplates]);

  const allTemplates = useMemo(
    () => [...customTemplates, ...PROMPT_TEMPLATES],
    [customTemplates]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const filteredConversations = useMemo(
    () => filterConversations(conversations, searchQuery),
    [conversations, searchQuery]
  );

  const bookmarkCount = useMemo(
    () =>
      conversations.reduce(
        (acc, conv) => acc + conv.messages.filter((m) => m.bookmarked).length,
        0
      ),
    [conversations]
  );

  const activeWordCount = useMemo(
    () => countConversationWords(activeConversation),
    [activeConversation]
  );

  const visibleMessages = useMemo(() => {
    if (!activeConversation) return [];
    const q = threadSearchQuery.trim().toLowerCase();
    if (!threadSearchOpen || !q) return activeConversation.messages;
    return activeConversation.messages.filter((m) => m.content.toLowerCase().includes(q));
  }, [activeConversation, threadSearchOpen, threadSearchQuery]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleStopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsStreaming(false);
    setStreamingMessageId(null);
    setStreamingPhase(null);
  }, []);

  const handleNewConversation = useCallback(() => {
    handleStopStreaming();
    setActiveId(null);
    setComposerText('');
    setAttachments([]);
    setAttachedFiles([]);
    setThreadSearchOpen(false);
    setThreadSearchQuery('');
    userScrolledUpRef.current = false;
  }, [handleStopStreaming]);

  const handleToggleTheme = useCallback(
    () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
    []
  );

  const handleOpenLibrary = useCallback((tab: LibraryTab = 'bookmarks') => {
    setLibraryTab(tab);
    setLibraryOpen(true);
  }, []);

  const handleOpenStudio = useCallback((tab: StudioTab = 'overview50') => {
    setStudioTab(tab);
    setStudioOpen(true);
  }, []);

  const handleRunInSandbox = useCallback((code: string, language: string) => {
    setSandboxSeed({ code, language });
    setStudioTab('sandbox');
    setStudioOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setDesktopSidebarOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleOpenLibrary('bookmarks');
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleOpenStudio('overview50');
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleToggleTheme();
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setPaletteOpen(false);
        setExportOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleTheme, handleOpenLibrary, handleOpenStudio]);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  useEffect(() => {
    if (!userScrolledUpRef.current && !threadSearchOpen) {
      scrollToBottom(false);
    }
  }, [activeConversation?.messages, scrollToBottom, threadSearchOpen]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const distanceFromBottom = maxScroll - el.scrollTop;
    const isUp = distanceFromBottom > 120;
    userScrolledUpRef.current = isUp;
    setShowScrollBottom(isUp);
    setScrollProgress(maxScroll > 40 ? Math.min(1, Math.max(0, el.scrollTop / maxScroll)) : 0);
  };

  const streamAssistantReply = useCallback(
    async (
      convId: string,
      historyForApi: ChatMessage[],
      assistantMessageId: string,
      options?: {
        multiAgent?: boolean;
        creative?: boolean;
        emotion?: EmotionTag;
        autoSpeak?: boolean;
      }
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const updateAssistantMessage = (updater: (msg: ChatMessage) => ChatMessage) => {
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id !== convId
              ? conv
              : {
                  ...conv,
                  updatedAt: Date.now(),
                  messages: conv.messages.map((m) =>
                    m.id === assistantMessageId ? updater(m) : m
                  ),
                }
          )
        );
      };

      const speakIfRequested = (text: string) => {
        if (!options?.autoSpeak || !text.trim()) return;
        try {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const plain = stripMarkdownForSpeech(text);
            if (!plain) return;
            const u = new SpeechSynthesisUtterance(plain);
            u.lang = 'fr-FR';
            u.rate = 1.04;
            window.speechSynthesis.speak(u);
          }
        } catch {
          // ignore speech synthesis errors
        }
      };

      const lastUserText =
        [...historyForApi].reverse().find((m) => m.role === 'user')?.content ?? '';

      // Offline local assistant path
      if (!isOnline || preferences.offlineOnly) {
        const started = Date.now();
        const reply = answerOfflineQuery(lastUserText, preferences.memoryFacts);
        updateAssistantMessage((m) => ({
          ...m,
          content: reply,
          liveTools: ['offline'],
          offlineGenerated: true,
          ttftMs: Math.max(1, Date.now() - started),
          durationMs: Math.max(1, Date.now() - started),
        }));
        speakIfRequested(reply);
        return;
      }

      setIsStreaming(true);
      setStreamingMessageId(assistantMessageId);
      setStreamingPhase(
        options?.multiAgent || preferences.multiAgentDefault
          ? 'Orchestration Multi-Agents…'
          : 'Analyse de la demande…'
      );

      const clientStartedAt = Date.now();

      // Multi-Agent SSE path
      if (options?.multiAgent || preferences.multiAgentDefault) {
        let synthText = '';
        let steps: MultiAgentStep[] = [];
        try {
          const response = await fetch('/api/multi-agent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            signal: controller.signal,
            body: JSON.stringify({
              task: lastUserText,
              memoryFacts: preferences.memoryFacts,
            }),
          });
          if (!response.ok || !response.body) {
            updateAssistantMessage((m) => ({
              ...m,
              error: 'Impossible de lancer le mode Multi-Agents.',
            }));
            return;
          }
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buf = '';
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const chunks = buf.split('\n\n');
            buf = chunks.pop() ?? '';
            for (const rawChunk of chunks) {
              const line = rawChunk.split('\n').find((l) => l.startsWith('data: '));
              if (!line) continue;
              try {
                const ev = JSON.parse(line.slice(6)) as {
                  type: string;
                  agent?: string;
                  role?: string;
                  output?: string;
                  text?: string;
                  durationMs?: number;
                  error?: string;
                };
                if (ev.type === 'agent_start' && ev.agent) {
                  setStreamingPhase(`${ev.agent} · ${ev.role ?? 'Analyse'}…`);
                  steps = [
                    ...steps.filter((s) => s.agent !== ev.agent),
                    { agent: ev.agent, role: ev.role ?? '', status: 'running', output: '' },
                  ];
                  updateAssistantMessage((m) => ({
                    ...m,
                    liveTools: ['agents'],
                    agentSteps: [...steps],
                  }));
                } else if (ev.type === 'agent_done' && ev.agent) {
                  steps = steps.map((s) =>
                    s.agent === ev.agent
                      ? { ...s, status: 'done', output: ev.output ?? '', durationMs: ev.durationMs }
                      : s
                  );
                  updateAssistantMessage((m) => ({
                    ...m,
                    liveTools: ['agents'],
                    agentSteps: [...steps],
                  }));
                } else if ((ev.type === 'delta' || ev.type === 'synth_delta') && ev.text) {
                  synthText += ev.text;
                  const { cleanContent } = extractMetaTags(synthText);
                  const polished = preferences.autoPolish
                    ? polishFrenchTypography(cleanContent)
                    : cleanContent;
                  updateAssistantMessage((m) => ({
                    ...m,
                    content: polished,
                    liveTools: ['agents'],
                    agentSteps: [...steps],
                  }));
                } else if (ev.type === 'done') {
                  const { cleanContent, suggestions } = extractMetaTags(synthText);
                  const finalText = preferences.autoPolish
                    ? polishFrenchTypography(cleanContent)
                    : cleanContent;
                  updateAssistantMessage((m) => ({
                    ...m,
                    content: finalText,
                    suggestions: suggestions.length > 0 ? suggestions : undefined,
                    liveTools: ['agents'],
                    agentSteps: [...steps],
                    durationMs: ev.durationMs ?? Date.now() - clientStartedAt,
                  }));
                  speakIfRequested(finalText);
                } else if (ev.type === 'error' && ev.error) {
                  updateAssistantMessage((m) => ({ ...m, error: ev.error }));
                }
              } catch {
                // ignore malformed SSE
              }
            }
          }
        } catch {
          if (!controller.signal.aborted) {
            updateAssistantMessage((m) => ({
              ...m,
              error: 'Connexion interrompue pendant le mode Multi-Agents.',
            }));
          }
        } finally {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
            setIsStreaming(false);
            setStreamingMessageId(null);
            setStreamingPhase(null);
          }
        }
        return;
      }

      let clientTtft = 0;
      let rawAccumulated = '';
      let thoughtAccumulated = '';
      let latestSources: ChatSource[] | undefined;
      let latestLiveTools: LiveToolTag[] | undefined;
      let usedWebSearch = false;
      let detectedIntent: PromptIntent | undefined;
      let flushDirty = false;

      const matchedPlugins = matchCustomPlugins(lastUserText, preferences.customPlugins);
      const pluginNotes = matchedPlugins.map((p) => `[Plugin ${p.name}] ${p.instruction}`).join('\n');

      const flushDelta = () => {
        rafRef.current = null;
        if (!flushDirty) return;
        flushDirty = false;
        const { cleanContent, suggestions } = extractMetaTags(rawAccumulated);
        updateAssistantMessage((m) => ({
          ...m,
          content: cleanContent,
          intent: detectedIntent ?? m.intent,
          thoughtSummary: thoughtAccumulated.trim() ? thoughtAccumulated.trim() : m.thoughtSummary,
          sources: latestSources && latestSources.length > 0 ? latestSources : m.sources,
          liveTools: latestLiveTools && latestLiveTools.length > 0 ? latestLiveTools : m.liveTools,
          usedWebSearch: usedWebSearch || m.usedWebSearch,
          suggestions: suggestions.length > 0 ? suggestions : m.suggestions,
        }));
      };

      const maxWindow = preferences.speedMode === 'turbo' ? 10 : 22;
      const requestedModelTier: ModelTier =
        preferences.modelTier === 'ultra' && hasTierAccess(plan, 'ultra')
          ? 'ultra'
          : preferences.modelTier === 'pro' && hasTierAccess(plan, 'pro')
            ? 'pro'
            : 'standard';

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (planTokenRef.current) {
        headers.Authorization = `Bearer ${planTokenRef.current}`;
      }

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers,
          credentials: 'same-origin',
          signal: controller.signal,
          body: JSON.stringify({
            messages: buildApiMessagesPayload(historyForApi, maxWindow),
            style: preferences.style,
            speedMode: preferences.speedMode,
            persona: preferences.persona,
            responseFormat: preferences.responseFormat,
            modelTier: requestedModelTier,
            webSearchMode: preferences.webSearchMode,
            customInstruction: preferences.customInstruction,
            memoryFacts: preferences.memoryFacts,
            enabledPlugins: preferences.enabledPlugins,
            customPluginInstructions: pluginNotes || undefined,
            creativeBoost: Boolean(options?.creative || preferences.creativeBoost),
            emotion: options?.emotion,
          }),
        });

        if (!response.ok) {
          let errorText = 'Impossible de joindre EMS.';
          let requiresTier: PlanTier | null = null;
          try {
            const errBody = await response.json();
            if (errBody && typeof errBody.error === 'string') {
              errorText = errBody.error;
            }
            if (errBody?.requiresTier === 'ultra' || errBody?.requiresTier === 'pro') {
              requiresTier = errBody.requiresTier;
            } else if (errBody?.requiresPro) {
              requiresTier = 'pro';
            }
          } catch {
            // keep default error text
          }
          if (requiresTier) {
            if (requiresTier === 'pro') {
              setPlan('free');
              setPlanExpiresAt(null);
              savePlanDisplaySnapshot('free', null);
              setPreferences((prev) => ({ ...prev, modelTier: 'standard' }));
            } else {
              setPreferences((prev) => ({
                ...prev,
                modelTier: hasTierAccess(plan, 'pro') ? 'pro' : 'standard',
              }));
            }
            setPricingOpen(true);
          }
          updateAssistantMessage((m) => ({ ...m, error: errorText }));
          return;
        }

        if (!response.body) {
          updateAssistantMessage((m) => ({
            ...m,
            error: 'Le flux de réponse est vide. Veuillez réessayer.',
          }));
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() ?? '';

          for (const rawChunk of chunks) {
            const line = rawChunk.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;

            try {
              const event = JSON.parse(jsonStr) as {
                type: 'plan_unlocked' | 'start' | 'delta' | 'thought' | 'sources' | 'done' | 'error';
                plan?: PlanTier;
                expiresAt?: number;
                daysRemaining?: number;
                token?: string;
                text?: string;
                sources?: ChatSource[];
                error?: string;
                intent?: PromptIntent;
                modelTier?: ModelTier;
                phaseLabel?: string;
                usedWebSearch?: boolean;
                liveTools?: LiveToolTag[];
                ttftMs?: number;
                durationMs?: number;
              };
              if (event.type === 'plan_unlocked') {
                if (typeof event.token === 'string' && event.token) {
                  planTokenRef.current = event.token;
                }
                const unlockedPlan: PlanTier =
                  event.plan === 'ultra' ? 'ultra' : event.plan === 'pro' ? 'pro' : 'ultra';
                const exp =
                  typeof event.expiresAt === 'number' && Number.isFinite(event.expiresAt)
                    ? event.expiresAt
                    : null;
                setPlan(unlockedPlan);
                setPlanExpiresAt(exp);
                savePlanDisplaySnapshot(unlockedPlan, exp);
                setPreferences((prev) => ({
                  ...prev,
                  modelTier: unlockedPlan === 'ultra' ? 'ultra' : 'pro',
                }));
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id !== convId
                      ? c
                      : {
                          ...c,
                          title: unlockedPlan === 'ultra' ? 'Activation EMS Ultra' : 'Activation EMS Pro',
                          messages: c.messages.map((m) =>
                            m.role === 'user' && m.content.trim().length <= 64 && !/\s/.test(m.content.trim())
                              ? { ...m, content: '••••• (code d’accès)' }
                              : m
                          ),
                        }
                  )
                );
                showNotice('EMS Ultra activé pour 3 mois (90 jours) et enregistré !');
              } else if (event.type === 'start') {
                if (event.intent) detectedIntent = event.intent;
                if (event.usedWebSearch) usedWebSearch = true;
                if (Array.isArray(event.liveTools) && event.liveTools.length > 0) {
                  latestLiveTools = event.liveTools
                    .filter(
                      (t): t is LiveToolTag =>
                        t === 'web' ||
                        t === 'weather' ||
                        t === 'finance' ||
                        t === 'url' ||
                        t === 'file' ||
                        t === 'plugin' ||
                        t === 'agents' ||
                        t === 'image' ||
                        t === 'offline' ||
                        t === 'doc' ||
                        t === 'creative' ||
                        t === 'syntax' ||
                        t === 'calc' ||
                        t === 'quiz' ||
                        t === 'plan' ||
                        t === 'debate'
                    )
                    .slice(0, 6);
                }
                if (event.phaseLabel) setStreamingPhase(event.phaseLabel);
                updateAssistantMessage((m) => ({
                  ...m,
                  intent: event.intent ?? m.intent,
                  modelTier: event.modelTier ?? requestedModelTier,
                  usedWebSearch: event.usedWebSearch ?? m.usedWebSearch,
                  liveTools: latestLiveTools && latestLiveTools.length > 0 ? latestLiveTools : m.liveTools,
                }));
              } else if (event.type === 'thought' && event.text) {
                thoughtAccumulated = (thoughtAccumulated + event.text).slice(0, 4000);
                flushDirty = true;
                if (rafRef.current === null) {
                  rafRef.current = requestAnimationFrame(flushDelta);
                }
              } else if (event.type === 'sources' && Array.isArray(event.sources)) {
                const validated = event.sources
                  .map((s): ChatSource | null => {
                    if (!s || typeof s.url !== 'string') return null;
                    const safeUrl = sanitizeUrl(s.url);
                    if (!safeUrl) return null;
                    const title =
                      typeof s.title === 'string' && s.title.trim()
                        ? s.title.trim().slice(0, 120)
                        : undefined;
                    return title ? { url: safeUrl, title } : { url: safeUrl };
                  })
                  .filter((s): s is ChatSource => s !== null)
                  .slice(0, 10);
                if (validated.length > 0) {
                  latestSources = validated;
                  usedWebSearch = true;
                  updateAssistantMessage((m) => ({
                    ...m,
                    sources: validated,
                    usedWebSearch: true,
                  }));
                }
              } else if (event.type === 'delta' && event.text) {
                const isFirstToken = !clientTtft;
                if (isFirstToken) clientTtft = Date.now() - clientStartedAt;
                rawAccumulated += event.text;
                flushDirty = true;
                if (isFirstToken) {
                  // Flush the very first token immediately without waiting for the next frame
                  if (rafRef.current !== null) {
                    cancelAnimationFrame(rafRef.current);
                    rafRef.current = null;
                  }
                  flushDelta();
                } else if (rafRef.current === null) {
                  rafRef.current = requestAnimationFrame(flushDelta);
                }
              } else if (event.type === 'done') {
                if (rafRef.current !== null) {
                  cancelAnimationFrame(rafRef.current);
                  rafRef.current = null;
                }
                flushDirty = false;
                const { cleanContent, suggestions, memoryNote } = extractMetaTags(rawAccumulated);
                const finalDuration = event.durationMs ?? Date.now() - clientStartedAt;
                const finalTtft = event.ttftMs ?? clientTtft;
                const finalIntent = event.intent ?? detectedIntent;
                if (Array.isArray(event.liveTools) && event.liveTools.length > 0) {
                  latestLiveTools = event.liveTools
                    .filter(
                      (t): t is LiveToolTag =>
                        t === 'web' ||
                        t === 'weather' ||
                        t === 'finance' ||
                        t === 'url' ||
                        t === 'file' ||
                        t === 'plugin' ||
                        t === 'agents' ||
                        t === 'image' ||
                        t === 'offline' ||
                        t === 'doc' ||
                        t === 'creative' ||
                        t === 'syntax' ||
                        t === 'calc' ||
                        t === 'quiz' ||
                        t === 'plan' ||
                        t === 'debate'
                    )
                    .slice(0, 6);
                }
                if (memoryNote) {
                  const normalizedNote = memoryNote.replace(/\s+/g, ' ').trim().slice(0, 140);
                  if (
                    normalizedNote &&
                    preferences.memoryFacts.length < memoryLimit &&
                    !preferences.memoryFacts.some(
                      (f) => f.toLowerCase() === normalizedNote.toLowerCase()
                    )
                  ) {
                    setPreferences((prev) => {
                      if (
                        prev.memoryFacts.length >= memoryLimit ||
                        prev.memoryFacts.some((f) => f.toLowerCase() === normalizedNote.toLowerCase())
                      ) {
                        return prev;
                      }
                      return {
                        ...prev,
                        memoryFacts: [...prev.memoryFacts, normalizedNote],
                      };
                    });
                    showNotice(`Mémoire mise à jour : ${normalizedNote}`);
                  }
                }
                const finalContent = preferences.autoPolish
                  ? polishFrenchTypography(cleanContent)
                  : cleanContent;
                updateAssistantMessage((m) => ({
                  ...m,
                  content: finalContent,
                  intent: finalIntent ?? m.intent,
                  modelTier: event.modelTier ?? m.modelTier,
                  thoughtSummary: thoughtAccumulated.trim() ? thoughtAccumulated.trim() : m.thoughtSummary,
                  sources: latestSources && latestSources.length > 0 ? latestSources : m.sources,
                  liveTools: latestLiveTools && latestLiveTools.length > 0 ? latestLiveTools : m.liveTools,
                  usedWebSearch:
                    typeof event.usedWebSearch === 'boolean'
                      ? event.usedWebSearch || Boolean(latestSources && latestSources.length > 0)
                      : usedWebSearch || m.usedWebSearch,
                  suggestions: suggestions.length > 0 ? suggestions : undefined,
                  ttftMs: finalTtft || undefined,
                  durationMs: finalDuration || undefined,
                }));
                speakIfRequested(finalContent);
              } else if (event.type === 'error' && event.error) {
                if (rafRef.current !== null) {
                  cancelAnimationFrame(rafRef.current);
                  rafRef.current = null;
                }
                flushDirty = false;
                const { cleanContent } = extractMetaTags(rawAccumulated);
                updateAssistantMessage((m) => ({
                  ...m,
                  content: cleanContent || m.content,
                  thoughtSummary: thoughtAccumulated.trim() ? thoughtAccumulated.trim() : m.thoughtSummary,
                  sources: latestSources && latestSources.length > 0 ? latestSources : m.sources,
                  liveTools: latestLiveTools && latestLiveTools.length > 0 ? latestLiveTools : m.liveTools,
                  error: event.error,
                }));
              }
            } catch {
              // ignore malformed SSE fragment
            }
          }
        }

        if (flushDirty) {
          flushDelta();
        }
      } catch (err) {
        if (controller.signal.aborted) {
          if (flushDirty) flushDelta();
          return;
        }
        updateAssistantMessage((m) => ({
          ...m,
          error:
            err instanceof Error && err.message
              ? 'La connexion a été interrompue. Veuillez réessayer.'
              : 'Une erreur réseau est survenue.',
        }));
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsStreaming(false);
          setStreamingMessageId(null);
          setStreamingPhase(null);
        }
      }
    },
    [isOnline, memoryLimit, plan, preferences, showNotice]
  );

  const sendMessage = useCallback(
    async (
      textOverride?: string,
      options?: {
        multiAgent?: boolean;
        creative?: boolean;
        emotion?: EmotionTag;
        autoSpeak?: boolean;
        generatedMedia?: GeneratedMedia;
      }
    ) => {
      if (isStreaming) return;
      const text = (textOverride ?? composerText).trim();
      const currentAttachments = textOverride ? [] : attachments;
      const currentFiles = textOverride ? [] : attachedFiles;
      if (
        !text &&
        currentAttachments.length === 0 &&
        currentFiles.length === 0 &&
        !options?.generatedMedia
      ) {
        return;
      }

      const userMessage: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: text,
        createdAt: Date.now(),
        emotion: options?.emotion,
        attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
        files: currentFiles.length > 0 ? currentFiles : undefined,
      };
      const assistantMessage: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: options?.generatedMedia ? `Visuel créé pour : « ${options.generatedMedia.prompt} »` : '',
        createdAt: Date.now(),
        generatedMedia: options?.generatedMedia,
        liveTools: options?.generatedMedia ? ['image'] : undefined,
      };

      if (!textOverride) {
        setComposerText('');
        setAttachments([]);
        setAttachedFiles([]);
      }
      setThreadSearchOpen(false);
      setThreadSearchQuery('');
      userScrolledUpRef.current = false;

      let targetConvId = activeId;
      let historyForApi: ChatMessage[] = [];
      const fallbackTitle =
        currentFiles[0]?.name || currentAttachments[0]?.name || DEFAULT_CONVERSATION_TITLE;

      if (!targetConvId || !conversations.some((c) => c.id === targetConvId)) {
        const newConv = createConversation(cleanSmartTitle(text || fallbackTitle));
        targetConvId = newConv.id;
        historyForApi = [userMessage];
        setConversations((prev) => [
          { ...newConv, messages: [userMessage, assistantMessage] },
          ...prev,
        ]);
        setActiveId(targetConvId);
      } else {
        const existing = conversations.find((c) => c.id === targetConvId)!;
        const shouldAutoTitle =
          existing.messages.length === 0 && existing.title === DEFAULT_CONVERSATION_TITLE;
        historyForApi = [...existing.messages, userMessage];

        setConversations((prev) =>
          prev.map((c) =>
            c.id !== targetConvId
              ? c
              : {
                  ...c,
                  title: shouldAutoTitle
                    ? cleanSmartTitle(text || currentFiles[0]?.name || currentAttachments[0]?.name || c.title)
                    : c.title,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMessage, assistantMessage],
                }
          )
        );
      }

      // Natural language memory shortcut ("souviens-toi que…", "oublie…")
      const memCmd = !options?.generatedMedia && currentAttachments.length === 0 && currentFiles.length === 0
        ? detectNaturalMemoryCommand(text)
        : null;
      if (memCmd) {
        let replyText = '';
        if (memCmd.type === 'add') {
          const exists = preferences.memoryFacts.some(
            (f) => f.toLowerCase() === memCmd.value.toLowerCase()
          );
          if (!exists && preferences.memoryFacts.length < memoryLimit) {
            setPreferences((prev) => ({
              ...prev,
              memoryFacts: [...prev.memoryFacts, memCmd.value].slice(0, memoryLimit),
            }));
          }
          replyText = exists
            ? `C’est déjà mémorisé : **« ${memCmd.value} »**.`
            : `C’est noté ! Je m’en souviendrai dans toutes nos sessions : **« ${memCmd.value} »**.`;
        } else {
          const needle = memCmd.value.toLowerCase();
          const before = preferences.memoryFacts.length;
          const remaining = preferences.memoryFacts.filter((f) => !f.toLowerCase().includes(needle));
          const removed = before - remaining.length;
          setPreferences((prev) => ({ ...prev, memoryFacts: remaining }));
          replyText =
            removed > 0
              ? `Supprimé de ta mémoire (${removed} élément${removed > 1 ? 's' : ''} correspondant à « ${memCmd.value} »).`
              : `Je n’ai rien trouvé en mémoire correspondant à « ${memCmd.value} ».`;
        }
        const instantAssistant: ChatMessage = {
          ...assistantMessage,
          content: replyText,
          durationMs: 1,
          ttftMs: 1,
        };
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === targetConvId);
          if (exists) {
            return prev.map((c) =>
              c.id !== targetConvId
                ? c
                : { ...c, updatedAt: Date.now(), messages: [...c.messages.slice(0, -1), instantAssistant] }
            );
          }
          return prev;
        });
        showNotice(memCmd.type === 'add' ? 'Mémoire mise à jour.' : 'Mémoire nettoyée.');
        return;
      }

      if (options?.generatedMedia) {
        return;
      }

      await streamAssistantReply(targetConvId, historyForApi, assistantMessage.id, options);
    },
    [activeId, attachedFiles, attachments, composerText, conversations, isStreaming, memoryLimit, preferences.memoryFacts, showNotice, streamAssistantReply]
  );

  const handleToggleChecklistItem = useCallback(
    (convId: string, msgId: string, itemIndex: number) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id !== convId
            ? c
            : {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId
                    ? { ...m, content: toggleChecklistItemInMarkdown(m.content, itemIndex) }
                    : m
                ),
              }
        )
      );
    },
    []
  );

  const handleSummarizeThread = useCallback(async () => {
    if (!activeConversation || activeConversation.messages.length < 2 || summarizingThread || isStreaming) return;
    setSummarizingThread(true);
    setMobileMenuOpen(false);
    try {
      const res = await fetch('/api/thread/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: activeConversation.messages
            .filter((m) => !m.error && m.content.trim())
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { summary?: string; error?: string };
      if (!res.ok || !data.summary) {
        showNotice(data.error || 'Impossible de résumer cette session.');
        return;
      }
      const summaryMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: data.summary,
        createdAt: Date.now(),
        liveTools: ['plan'],
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id !== activeConversation.id
            ? c
            : { ...c, updatedAt: Date.now(), messages: [...c.messages, summaryMsg] }
        )
      );
      userScrolledUpRef.current = false;
      showNotice('Résumé exécutif ajouté en bas du fil.');
    } catch {
      showNotice('Erreur réseau pendant le résumé.');
    } finally {
      setSummarizingThread(false);
    }
  }, [activeConversation, isStreaming, showNotice, summarizingThread]);

  const handleProofreadMessage = useCallback(
    async (convId: string, msgId: string) => {
      const conv = conversations.find((c) => c.id === convId);
      const msg = conv?.messages.find((m) => m.id === msgId);
      if (!msg || !msg.content.trim()) return;
      try {
        const res = await fetch('/api/syntax/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: msg.content }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || typeof data.corrected !== 'string') {
          showNotice(data.error || 'Correction impossible pour le moment.');
          return;
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id !== convId
              ? c
              : {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === msgId
                      ? {
                          ...m,
                          content: data.corrected,
                          liveTools: Array.from(new Set([...(m.liveTools ?? []), 'syntax'])).slice(0, 6) as LiveToolTag[],
                        }
                      : m
                  ),
                }
          )
        );
        showNotice('Texte relu et corrigé.');
      } catch {
        showNotice('Erreur réseau pendant la correction.');
      }
    },
    [conversations, showNotice]
  );

  const handleImportBackup = useCallback(
    (data: { conversations: Conversation[]; preferences?: Partial<ChatPreferences> }) => {
      setConversations(data.conversations);
      if (data.conversations[0]) setActiveId(data.conversations[0].id);
      if (data.preferences) {
        setPreferences((prev) => ({ ...prev, ...data.preferences }));
      }
      showNotice('Sauvegarde restaurée avec succès.');
    },
    [showNotice]
  );

  const handleEditUserMessage = useCallback(
    async (messageId: string, newContent: string) => {
      if (!activeConversation || isStreaming) return;
      const truncated = truncateMessagesForEdit(activeConversation.messages, messageId, newContent);
      const assistantMessage: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id !== activeConversation.id
            ? c
            : {
                ...c,
                updatedAt: Date.now(),
                messages: [...truncated, assistantMessage],
              }
        )
      );
      userScrolledUpRef.current = false;
      await streamAssistantReply(activeConversation.id, truncated, assistantMessage.id);
    },
    [activeConversation, isStreaming, streamAssistantReply]
  );

  const handleRegenerate = useCallback(async () => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    const lastUserIndex = [...msgs].map((m) => m.role).lastIndexOf('user');
    if (lastUserIndex === -1) return;

    const historyUpToUser = msgs.slice(0, lastUserIndex + 1);
    const assistantMessage: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id !== activeConversation.id
          ? c
          : {
              ...c,
              updatedAt: Date.now(),
              messages: [...historyUpToUser, assistantMessage],
            }
      )
    );
    userScrolledUpRef.current = false;
    await streamAssistantReply(activeConversation.id, historyUpToUser, assistantMessage.id);
  }, [activeConversation, isStreaming, streamAssistantReply]);

  const handleToggleBookmark = useCallback(
    (convId: string, msgId: string) => {
      let nowBookmarked = false;
      setConversations((prev) =>
        prev.map((c) =>
          c.id !== convId
            ? c
            : {
                ...c,
                messages: c.messages.map((m) => {
                  if (m.id !== msgId) return m;
                  nowBookmarked = !m.bookmarked;
                  return { ...m, bookmarked: nowBookmarked };
                }),
              }
        )
      );
      showNotice(nowBookmarked ? 'Réponse ajoutée aux favoris.' : 'Retirée des favoris.');
    },
    [showNotice]
  );

  const handleRenameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title, updatedAt: Date.now() } : c))
    );
  }, []);

  const handleTogglePinConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  }, []);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeId) {
        handleStopStreaming();
        setActiveId(null);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [activeId, handleStopStreaming]
  );

  const handleClearAllHistory = useCallback(() => {
    handleStopStreaming();
    setConversations([]);
    setActiveId(null);
    showNotice('Toutes les sessions ont été supprimées.');
  }, [handleStopStreaming, showNotice]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      handleStopStreaming();
      setActiveId(id);
      setThreadSearchOpen(false);
      setThreadSearchQuery('');
      userScrolledUpRef.current = false;
    },
    [handleStopStreaming]
  );

  const handleOpenPreferences = useCallback(() => setPrefsOpen(true), []);
  const handleOpenShortcuts = useCallback(() => setShortcutsOpen(true), []);
  const handleCollapseDesktop = useCallback(() => setDesktopSidebarOpen(false), []);
  const handleCloseMobile = useCallback(() => setMobileSidebarOpen(false), []);

  const handleCopyConversation = useCallback(async () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const text = formatConversationAsPlainText(activeConversation);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedThread(true);
      showNotice('Session copiée dans le presse-papiers.');
      setTimeout(() => setCopiedThread(false), 1800);
    } catch {
      showNotice('Impossible de copier la session.');
    }
  }, [activeConversation, showNotice]);

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExport = useCallback(
    (format: 'md' | 'txt' | 'html') => {
      if (!activeConversation || activeConversation.messages.length === 0) return;
      const base = sanitizeFilename(activeConversation.title);
      if (format === 'md') {
        triggerDownload(formatConversationAsMarkdown(activeConversation), `${base}.md`, 'text/markdown;charset=utf-8');
        showNotice('Exporté en Markdown (.md).');
      } else if (format === 'txt') {
        triggerDownload(formatConversationAsPlainText(activeConversation), `${base}.txt`, 'text/plain;charset=utf-8');
        showNotice('Exporté en texte (.txt).');
      } else {
        triggerDownload(formatConversationAsHtml(activeConversation), `${base}.html`, 'text/html;charset=utf-8');
        showNotice('Exporté en page HTML imprimable.');
      }
      setExportOpen(false);
    },
    [activeConversation, showNotice]
  );

  const handleQuickFollowUp = useCallback(
    (prompt: string) => {
      void sendMessage(prompt);
    },
    [sendMessage]
  );

  const lastAssistantId = useMemo(() => {
    if (!activeConversation) return null;
    for (let i = activeConversation.messages.length - 1; i >= 0; i -= 1) {
      if (activeConversation.messages[i].role === 'assistant') {
        return activeConversation.messages[i].id;
      }
    }
    return null;
  }, [activeConversation]);

  const handleSpeedModeChange = useCallback((mode: SpeedMode) => {
    setPreferences((prev) => ({
      ...prev,
      speedMode: mode,
      thinkingLevel: SPEED_MODE_TO_THINKING[mode],
    }));
  }, []);

  const handlePersonaChange = useCallback((persona: AssistantPersona) => {
    setPreferences((prev) => ({ ...prev, persona }));
  }, []);

  const handleAccentChange = useCallback((accent: FlowAccent) => {
    setPreferences((prev) => ({ ...prev, accent }));
    setPaletteOpen(false);
  }, []);

  const handleFormatChange = useCallback((responseFormat: ResponseFormat) => {
    setPreferences((prev) => ({ ...prev, responseFormat }));
  }, []);

  const handleWebSearchModeChange = useCallback((webSearchMode: WebSearchMode) => {
    setPreferences((prev) => ({ ...prev, webSearchMode }));
  }, []);

  const handleSelectModel = useCallback(
    (modelTier: ModelTier) => {
      const requiredTier: PlanTier =
        modelTier === 'ultra' ? 'ultra' : modelTier === 'pro' ? 'pro' : 'free';
      if (!hasTierAccess(plan, requiredTier)) {
        setPricingOpen(true);
        return;
      }
      setPreferences((prev) => ({ ...prev, modelTier }));
    },
    [plan]
  );

  const handleRedeemCode = useCallback(
    async (code: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const response = await fetch('/api/plan/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ code }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          plan?: PlanTier;
          expiresAt?: number;
          token?: string;
          error?: string;
        };
        if (!response.ok || !data.ok) {
          return { ok: false, error: data.error ?? 'Code invalide.' };
        }
        if (typeof data.token === 'string' && data.token) {
          planTokenRef.current = data.token;
        }
        const unlockedPlan: PlanTier =
          data.plan === 'ultra' ? 'ultra' : data.plan === 'pro' ? 'pro' : 'ultra';
        const exp =
          typeof data.expiresAt === 'number' && Number.isFinite(data.expiresAt)
            ? data.expiresAt
            : null;
        setPlan(unlockedPlan);
        setPlanExpiresAt(exp);
        savePlanDisplaySnapshot(unlockedPlan, exp);
        setPreferences((prev) => ({
          ...prev,
          modelTier: unlockedPlan === 'ultra' ? 'ultra' : 'pro',
        }));
        showNotice('EMS Ultra activé pour 3 mois (90 jours) et enregistré !');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Impossible de vérifier le code pour le moment.' };
      }
    },
    [showNotice]
  );

  const handleResetPlan = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (planTokenRef.current) {
        headers.Authorization = `Bearer ${planTokenRef.current}`;
      }
      await fetch('/api/plan/reset', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
      });
    } catch {
      // reset client state regardless
    }
    planTokenRef.current = null;
    setPlan('free');
    setPlanExpiresAt(null);
    savePlanDisplaySnapshot('free', null);
    setPreferences((prev) => ({ ...prev, modelTier: 'standard' }));
    showNotice('Tu es repassé sur la version Gratuit.');
  }, [showNotice]);

  const activePersonaLabel = useMemo(() => {
    if (preferences.persona === 'auto') return null;
    return PERSONA_PRESETS.find((p) => p.value === preferences.persona)?.label ?? null;
  }, [preferences.persona]);

  const hasMessages = Boolean(activeConversation && activeConversation.messages.length > 0);
  const currentAccentObj = FLOW_ACCENTS.find((a) => a.value === preferences.accent) ?? FLOW_ACCENTS[0];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh w-full max-w-full overflow-hidden bg-white text-[#0A0A0A] dark:bg-[#000000] dark:text-[#EDEDED]">
        <Sidebar
          conversations={filteredConversations}
          activeConversationId={activeId}
          bookmarkCount={bookmarkCount}
          searchQuery={searchQuery}
          searchInputRef={searchInputRef}
          onSearchChange={setSearchQuery}
          onSelectConversation={handleSelectConversation}
          onNewConversation={handleNewConversation}
          onRenameConversation={handleRenameConversation}
          onTogglePinConversation={handleTogglePinConversation}
          onDeleteConversation={handleDeleteConversation}
          onOpenLibrary={handleOpenLibrary}
          onOpenStudio={handleOpenStudio}
          onOpenPreferences={handleOpenPreferences}
          onOpenShortcuts={handleOpenShortcuts}
          isOfflineMode={!isOnline || preferences.offlineOnly}
          plan={plan}
          planDaysRemaining={planDaysRemaining}
          onOpenPricing={() => setPricingOpen(true)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          desktopOpen={desktopSidebarOpen}
          onCollapseDesktop={handleCollapseDesktop}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={handleCloseMobile}
        />

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <FlowBackdrop intense={!hasMessages} streaming={isStreaming} />

          {/* Flowing progress ribbon across top edge while EMS replies */}
          <AnimatePresence>
            {isStreaming && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                aria-hidden="true"
                className="ems-stream-ribbon pointer-events-none absolute top-0 right-0 left-0 z-30 h-[2px]"
              />
            )}
          </AnimatePresence>

          {/* Clean single-row Grok-inspired header (zero overflow on 320px+ phones) */}
          <header
            className={`relative z-20 flex h-13 shrink-0 items-center justify-between gap-2 px-2.5 sm:h-14 sm:gap-3 sm:px-3.5 md:px-5 ${
              hasMessages
                ? 'border-b border-black/[0.08] bg-white/95 dark:border-white/[0.08] dark:bg-[#000000]/95'
                : 'border-b border-transparent bg-transparent'
            }`}
          >
            {hasMessages && scrollProgress > 0.02 && (
              <div
                aria-hidden="true"
                className="ems-flow-bg pointer-events-none absolute bottom-0 left-0 h-[1.5px] opacity-80 transition-[width] duration-75"
                style={{ width: `${Math.round(scrollProgress * 100)}%` }}
              />
            )}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Ouvrir le menu"
                className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] md:hidden dark:text-[#A1A1AA] dark:hover:bg-[#18181B] dark:hover:text-[#FFFFFF]"
              >
                <Menu className="h-5 w-5" />
              </button>

              {!desktopSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setDesktopSidebarOpen(true)}
                  aria-label="Afficher le panneau"
                  title="Afficher le panneau"
                  className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] md:inline-flex dark:text-[#A1A1AA] dark:hover:bg-[#18181B] dark:hover:text-[#FFFFFF]"
                >
                  <PanelLeftOpen className="h-4.5 w-4.5" />
                </button>
              )}

              {hasMessages && activeConversation ? (
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <ModelSelector
                    modelTier={
                      preferences.modelTier === 'ultra' && hasTierAccess(plan, 'ultra')
                        ? 'ultra'
                        : preferences.modelTier === 'pro' && hasTierAccess(plan, 'pro')
                          ? 'pro'
                          : 'standard'
                    }
                    plan={plan}
                    onSelectModel={handleSelectModel}
                    onOpenPricing={() => setPricingOpen(true)}
                  />
                  <div className="hidden min-w-0 items-baseline gap-2 md:flex">
                    <h2 className="truncate font-display text-[15px] font-semibold tracking-tight text-[#0A0A0A] dark:text-[#F5F5F5]">
                      {activeConversation.title}
                    </h2>
                    <span className="hidden shrink-0 text-[12px] text-[#71717A] lg:inline dark:text-[#A1A1AA]">
                      · {activeWordCount} mots
                      {activePersonaLabel ? ` · ${activePersonaLabel}` : ''}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <div className="hidden items-center gap-1.5 min-[400px]:flex md:hidden">
                    <BrandMark size="sm" />
                    <span className="font-display text-[15px] font-bold tracking-tight whitespace-nowrap shrink-0">
                      {APP_NAME}
                    </span>
                  </div>
                  {!desktopSidebarOpen && (
                    <div className="hidden items-center gap-2 md:flex">
                      <BrandMark size="sm" />
                      <span className="font-display text-[16px] font-bold tracking-tight whitespace-nowrap shrink-0">
                        {APP_NAME}
                      </span>
                    </div>
                  )}
                  <ModelSelector
                    modelTier={
                      preferences.modelTier === 'ultra' && hasTierAccess(plan, 'ultra')
                        ? 'ultra'
                        : preferences.modelTier === 'pro' && hasTierAccess(plan, 'pro')
                          ? 'pro'
                          : 'standard'
                    }
                    plan={plan}
                    onSelectModel={handleSelectModel}
                    onOpenPricing={() => setPricingOpen(true)}
                  />
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {/* Spotlight Command Palette trigger on desktop */}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Ouvrir la palette de commandes"
                title="Commandes rapides (Ctrl/Cmd + K)"
                className="hidden h-8.5 items-center gap-1.5 rounded-full border border-black/[0.1] bg-transparent px-3 text-[12px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] sm:inline-flex dark:border-white/[0.12] dark:text-[#A1A1AA] dark:hover:bg-[#141416] dark:hover:text-white whitespace-nowrap shrink-0"
              >
                <Command className="h-3.5 w-3.5 shrink-0 opacity-80" />
                <span className="hidden lg:inline">Commandes</span>
              </button>

              {/* Subtle Palette Swatch Picker */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    setMobileMenuOpen(false);
                    setPaletteOpen((prev) => !prev);
                  }}
                  aria-label="Changer la couleur"
                  title={`Palette : ${currentAccentObj.label}`}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-full border border-black/[0.1] bg-transparent px-2.5 text-[12.5px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:border-white/[0.12] dark:text-[#A1A1AA] dark:hover:bg-[#141416] dark:hover:text-white"
                >
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-black/15 dark:ring-white/25"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${currentAccentObj.swatchFrom}, ${currentAccentObj.swatchTo})`,
                    }}
                  />
                  <Palette className="hidden h-3.5 w-3.5 sm:inline" />
                </button>
                <AnimatePresence>
                  {paletteOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute top-full right-0 z-40 mt-2 w-48 overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white p-1.5 shadow-xl dark:border-[#27272A] dark:bg-[#111113]"
                    >
                      {FLOW_ACCENTS.map((acc) => {
                        const active = preferences.accent === acc.value;
                        return (
                          <button
                            key={acc.value}
                            type="button"
                            onClick={() => handleAccentChange(acc.value)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                              active
                                ? 'ems-accent-soft font-semibold'
                                : 'text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="h-3.5 w-3.5 rounded-full"
                                style={{
                                  backgroundImage: `linear-gradient(135deg, ${acc.swatchFrom}, ${acc.swatchTo})`,
                                }}
                              />
                              <span>{acc.label}</span>
                            </span>
                            {active && <Check className="h-3.5 w-3.5" />}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {hasMessages && (
                <>
                  {/* Desktop inline actions */}
                  <div className="hidden items-center gap-1.5 sm:flex">
                    <button
                      type="button"
                      disabled={summarizingThread || isStreaming}
                      onClick={() => void handleSummarizeThread()}
                      aria-label="Résumer le fil"
                      title="Résumé exécutif + actions"
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-full border border-black/[0.1] bg-transparent px-3 text-[12px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] disabled:opacity-45 dark:border-white/[0.12] dark:text-[#A1A1AA] dark:hover:bg-[#141416] dark:hover:text-white whitespace-nowrap shrink-0"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span>{summarizingThread ? '…' : 'Résumé'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setThreadSearchOpen((prev) => !prev);
                        setTimeout(() => threadSearchInputRef.current?.focus(), 60);
                      }}
                      aria-label="Chercher dans la session"
                      title="Chercher dans cette session"
                      className={`inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border transition-colors ${
                        threadSearchOpen
                          ? 'ems-accent-border ems-accent-soft'
                          : 'border-black/[0.1] bg-transparent text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:border-white/[0.12] dark:text-[#A1A1AA] dark:hover:bg-[#141416] dark:hover:text-white'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyConversation()}
                      aria-label="Copier la session"
                      title="Copier toute la session"
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-full border border-black/[0.1] bg-transparent px-3 text-[12px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:border-white/[0.12] dark:text-[#A1A1AA] dark:hover:bg-[#141416] dark:hover:text-white whitespace-nowrap shrink-0"
                    >
                      {copiedThread ? (
                        <Check className="ems-accent-text h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden lg:inline">Copier</span>
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setPaletteOpen(false);
                          setExportOpen((prev) => !prev);
                        }}
                        aria-label="Exporter la session"
                        aria-expanded={exportOpen}
                        className="inline-flex h-8.5 items-center gap-1.5 rounded-full border border-black/[0.1] bg-transparent px-3 text-[12px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:border-white/[0.12] dark:text-[#A1A1AA] dark:hover:bg-[#141416] dark:hover:text-white whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        <span className="hidden lg:inline">Exporter</span>
                      </button>
                      <AnimatePresence>
                        {exportOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 6, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 4, scale: 0.96 }}
                            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                            className="absolute top-full right-0 z-40 mt-2 w-48 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-xl dark:border-[#27272A] dark:bg-[#111113]"
                          >
                            <button
                              type="button"
                              onClick={() => handleExport('md')}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]"
                            >
                              <span>Markdown</span>
                              <span className="font-mono text-[11px] opacity-60">.md</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExport('html')}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]"
                            >
                              <span>Page imprimable</span>
                              <span className="font-mono text-[11px] opacity-60">.html</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExport('txt')}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]"
                            >
                              <span>Texte brut</span>
                              <span className="font-mono text-[11px] opacity-60">.txt</span>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Mobile overflow menu so header NEVER crowds "Standard" */}
                  <div className="relative sm:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setPaletteOpen(false);
                        setMobileMenuOpen((prev) => !prev);
                      }}
                      aria-label="Actions de la session"
                      aria-expanded={mobileMenuOpen}
                      className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#27272A] hover:bg-[#F4F4F5] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#D4D4D8] dark:hover:bg-[#1C1C1F]"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    <AnimatePresence>
                      {mobileMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.96 }}
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          className="ems-glass-strong absolute top-full right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-black/[0.08] p-1.5 dark:border-white/[0.12]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              setCommandOpen(true);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#090B11] hover:bg-black/[0.04] dark:text-white dark:hover:bg-white/[0.07]"
                          >
                            <Command className="ems-accent-text h-3.5 w-3.5" />
                            <span>Palette de commandes</span>
                          </button>
                          <button
                            type="button"
                            disabled={summarizingThread || isStreaming}
                            onClick={() => void handleSummarizeThread()}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[#090B11] hover:bg-black/[0.04] disabled:opacity-45 dark:text-[#F4F6FB] dark:hover:bg-white/[0.07]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>{summarizingThread ? 'Résumé…' : 'Résumer le fil'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              setThreadSearchOpen((prev) => !prev);
                              setTimeout(() => threadSearchInputRef.current?.focus(), 60);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]"
                          >
                            <Search className="h-3.5 w-3.5" />
                            <span>Chercher dans le fil</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              void handleCopyConversation();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copier la session</span>
                          </button>
                          <div className="my-1 border-t border-[#E4E4E7] dark:border-[#222226]" />
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              handleExport('md');
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]"
                          >
                            <span>Exporter Markdown</span>
                            <span className="font-mono text-[11px] opacity-60">.md</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              handleExport('html');
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] text-[#0A0A0A] hover:bg-[#F4F4F5] dark:text-[#F5F5F5] dark:hover:bg-[#1C1C1F]"
                          >
                            <span>Page imprimable</span>
                            <span className="font-mono text-[11px] opacity-60">.html</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={handleNewConversation}
                aria-label="Nouvelle session"
                title="Nouvelle session (Ctrl/Cmd + K)"
                className="ems-flow-btn inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg md:hidden"
              >
                <Plus className="h-4.5 w-4.5" />
              </button>
            </div>
          </header>

          {/* In-thread search bar */}
          <AnimatePresence>
            {threadSearchOpen && hasMessages && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-b border-[#E4E4E7] bg-white/80 dark:border-[#1F1F23] dark:bg-[#0A0A0B]/90"
              >
                <div className="mx-auto flex w-full max-w-[840px] items-center gap-2 px-4 py-2 md:px-6">
                  <Search className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#A1A1AA]" />
                  <input
                    ref={threadSearchInputRef}
                    type="search"
                    value={threadSearchQuery}
                    onChange={(e) => setThreadSearchQuery(e.target.value)}
                    placeholder="Filtrer les messages de cette session…"
                    className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[#0A0A0A] placeholder-[#64748B] focus:outline-none dark:text-[#F5F5F5]"
                  />
                  {threadSearchQuery && (
                    <span className="shrink-0 font-mono text-[11.5px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                      {visibleMessages.length} résultat{visibleMessages.length > 1 ? 's' : ''}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setThreadSearchOpen(false);
                      setThreadSearchQuery('');
                    }}
                    aria-label="Fermer la recherche"
                    className="rounded-md p-1 text-[#71717A] hover:bg-[#F4F4F5] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Inline non-blocking notice */}
          <AnimatePresence>
            {notice && (
              <motion.div
                key="ems-notice"
                role="status"
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                className="ems-accent-border ems-accent-soft mx-auto mt-2 flex w-[calc(100%-2rem)] max-w-[840px] items-center justify-between gap-3 rounded-xl border px-4 py-2 text-[13px] font-medium"
              >
                <span>{notice}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Fermer"
                  className="rounded-md p-0.5 opacity-75 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Viewport */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            onClick={() => {
              if (paletteOpen) setPaletteOpen(false);
              if (exportOpen) setExportOpen(false);
              if (mobileMenuOpen) setMobileMenuOpen(false);
            }}
            className="scroll-slim relative z-10 flex-1 overflow-y-auto"
          >
            <AnimatePresence mode="wait">
              {!activeConversation || activeConversation.messages.length === 0 ? (
                <EmptyState
                  key="empty-view"
                  composer={
                    <Composer
                      centered
                      value={composerText}
                      onChange={setComposerText}
                      templates={allTemplates}
                      attachments={attachments}
                      onAddAttachments={(files) =>
                        setAttachments((prev) => [...prev, ...files].slice(0, 3))
                      }
                      onRemoveAttachment={(id) =>
                        setAttachments((prev) => prev.filter((item) => item.id !== id))
                      }
                      files={attachedFiles}
                      onAddFiles={(nextFiles) =>
                        setAttachedFiles((prev) => [...prev, ...nextFiles].slice(0, 3))
                      }
                      onRemoveFile={(id) =>
                        setAttachedFiles((prev) => prev.filter((item) => item.id !== id))
                      }
                      onSubmit={() => void sendMessage()}
                      onStop={handleStopStreaming}
                      isStreaming={isStreaming}
                      speedMode={preferences.speedMode}
                      onSpeedModeChange={handleSpeedModeChange}
                      responseFormat={preferences.responseFormat}
                      onResponseFormatChange={handleFormatChange}
                      webSearchMode={preferences.webSearchMode}
                      onWebSearchModeChange={handleWebSearchModeChange}
                      onAttachmentError={showNotice}
                      onOpenVoiceModal={() => setVoiceOpen(true)}
                    />
                  }
                  onSelectPrompt={(prompt) => void sendMessage(prompt)}
                  onFillPrompt={(prompt) => setComposerText(prompt)}
                  recentConversation={conversations.find((c) => c.messages.length > 0) ?? null}
                  onResumeConversation={handleSelectConversation}
                  persona={preferences.persona}
                  onPersonaChange={handlePersonaChange}
                />
              ) : (
                <motion.div
                  key={activeConversation.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="mx-auto w-full max-w-[840px] space-y-6 px-4 pt-5 pb-10 md:px-6 md:pt-7"
                >
                  {visibleMessages.length === 0 ? (
                    <div className="py-16 text-center text-[14px] text-[#71717A] dark:text-[#A1A1AA]">
                      Aucun message ne correspond à « {threadSearchQuery} ».
                    </div>
                  ) : (
                    visibleMessages.map((msg) => (
                      <MessageItem
                        key={msg.id}
                        message={msg}
                        isStreaming={isStreaming && msg.id === streamingMessageId}
                        streamingPhase={
                          isStreaming && msg.id === streamingMessageId ? streamingPhase : null
                        }
                        isLastAssistant={msg.id === lastAssistantId}
                        disabled={isStreaming}
                        onEditUserMessage={(id, content) => void handleEditUserMessage(id, content)}
                        onRegenerate={() => void handleRegenerate()}
                        onQuickFollowUp={handleQuickFollowUp}
                        onToggleBookmark={(msgId) => handleToggleBookmark(activeConversation.id, msgId)}
                        onRunInSandbox={handleRunInSandbox}
                        onProofreadMessage={(msgId) => void handleProofreadMessage(activeConversation.id, msgId)}
                        onToggleChecklistItem={(msgId, idx) =>
                          handleToggleChecklistItem(activeConversation.id, msgId, idx)
                        }
                      />
                    ))
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Scroll to bottom */}
          <AnimatePresence>
            {showScrollBottom && hasMessages && (
              <motion.div
                key="scroll-bottom"
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                className="pointer-events-none relative flex justify-center"
              >
                <button
                  type="button"
                  onClick={() => {
                    userScrolledUpRef.current = false;
                    scrollToBottom(true);
                  }}
                  aria-label="Aller en bas"
                  className="pointer-events-auto absolute bottom-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white text-[#27272A] shadow-lg transition-colors hover:bg-[#F4F4F5] active:scale-95 dark:border-[#27272A] dark:bg-[#111113] dark:text-[#D4D4D8] dark:hover:bg-[#1C1C1F]"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Docked bottom composer during active chats */}
          {hasMessages && (
            <div className="relative z-10 shrink-0 bg-gradient-to-t from-[#F6F7FB] via-[#F6F7FB]/92 to-transparent pt-1 dark:from-[#030306] dark:via-[#030306]/92">
              <Composer
                value={composerText}
                onChange={setComposerText}
                templates={allTemplates}
                attachments={attachments}
                onAddAttachments={(files) =>
                  setAttachments((prev) => [...prev, ...files].slice(0, 3))
                }
                onRemoveAttachment={(id) =>
                  setAttachments((prev) => prev.filter((item) => item.id !== id))
                }
                files={attachedFiles}
                onAddFiles={(nextFiles) =>
                  setAttachedFiles((prev) => [...prev, ...nextFiles].slice(0, 3))
                }
                onRemoveFile={(id) =>
                  setAttachedFiles((prev) => prev.filter((item) => item.id !== id))
                }
                onSubmit={() => void sendMessage()}
                onStop={handleStopStreaming}
                isStreaming={isStreaming}
                speedMode={preferences.speedMode}
                onSpeedModeChange={handleSpeedModeChange}
                responseFormat={preferences.responseFormat}
                onResponseFormatChange={handleFormatChange}
                webSearchMode={preferences.webSearchMode}
                onWebSearchModeChange={handleWebSearchModeChange}
                onAttachmentError={showNotice}
                onOpenVoiceModal={() => setVoiceOpen(true)}
              />
            </div>
          )}
        </main>

        <LibraryModal
          open={libraryOpen}
          initialTab={libraryTab}
          conversations={conversations}
          templates={allTemplates}
          onClose={() => setLibraryOpen(false)}
          onJumpToConversation={handleSelectConversation}
          onToggleBookmark={handleToggleBookmark}
          onUseTemplate={(prompt) => setComposerText(prompt)}
          onAddCustomTemplate={(tpl) => {
            setCustomTemplates((prev) => [tpl, ...prev]);
            showNotice(`Modèle ${tpl.command} ajouté.`);
          }}
          onDeleteCustomTemplate={(id) => {
            setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
            showNotice('Modèle supprimé.');
          }}
        />

        <PreferencesDialog
          open={prefsOpen}
          preferences={preferences}
          memoryLimit={memoryLimit}
          conversationCount={conversations.length}
          onChange={setPreferences}
          onClearAllHistory={handleClearAllHistory}
          onClose={() => setPrefsOpen(false)}
        />

        <ShortcutsDialog
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />

        <PricingModal
          open={pricingOpen}
          plan={plan}
          daysRemaining={planDaysRemaining}
          expiresAt={planExpiresAt}
          onClose={() => setPricingOpen(false)}
          onRedeemCode={handleRedeemCode}
          onResetPlan={handleResetPlan}
        />

        <StudioHubModal
          open={studioOpen}
          initialTab={studioTab}
          sandboxSeed={sandboxSeed}
          conversations={conversations}
          preferences={preferences}
          memoryLimit={memoryLimit}
          isOnline={isOnline}
          onClose={() => setStudioOpen(false)}
          onUpdatePreferences={setPreferences}
          onSendPromptToChat={(prompt, opts) => void sendMessage(prompt, opts)}
          onOpenPreferences={handleOpenPreferences}
          onOpenVoice={() => setVoiceOpen(true)}
          onImportBackup={handleImportBackup}
          onNotify={showNotice}
        />

        <VoiceModal
          open={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          onSendTranscript={(text, emotion, autoSpeak) =>
            void sendMessage(text, { emotion, autoSpeak })
          }
          onInsertTranscript={(text) => setComposerText((prev) => (prev ? `${prev} ${text}` : text))}
        />

        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          conversations={conversations}
          hasActiveMessages={hasMessages}
          theme={theme}
          accent={preferences.accent}
          speedMode={preferences.speedMode}
          onSelectConversation={handleSelectConversation}
          onNewConversation={handleNewConversation}
          onInsertCommand={(prompt) => setComposerText(prompt)}
          onChangeAccent={handleAccentChange}
          onChangeSpeed={handleSpeedModeChange}
          onToggleTheme={handleToggleTheme}
          onOpenVoice={() => setVoiceOpen(true)}
          onOpenStudio={handleOpenStudio}
          onOpenPricing={() => setPricingOpen(true)}
          onSummarizeThread={() => void handleSummarizeThread()}
        />
      </div>
    </MotionConfig>
  );
}
