import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AudioLines,
  FileText,
  LayoutGrid,
  MessageSquare,
  Moon,
  Palette,
  Plus,
  Search,
  Sparkles,
  Sun,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import type { Conversation, FlowAccent, SpeedMode, StudioTab, ThemeMode } from '../types/chat';
import { AI_SLASH_COMMANDS } from '../utils/aiBoost';
import { FLOW_ACCENTS, SPEED_PRESETS } from '../utils/chat';

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  shortcut?: string;
  swatch?: [string, string];
  Icon: typeof Search;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  hasActiveMessages: boolean;
  theme: ThemeMode;
  accent: FlowAccent;
  speedMode: SpeedMode;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onInsertCommand: (prompt: string) => void;
  onChangeAccent: (accent: FlowAccent) => void;
  onChangeSpeed: (mode: SpeedMode) => void;
  onToggleTheme: () => void;
  onOpenVoice: () => void;
  onOpenStudio: (tab?: StudioTab) => void;
  onOpenPricing: () => void;
  onSummarizeThread: () => void;
}

export function CommandPalette({
  open,
  onClose,
  conversations,
  hasActiveMessages,
  theme,
  accent,
  speedMode,
  onSelectConversation,
  onNewConversation,
  onInsertCommand,
  onChangeAccent,
  onChangeSpeed,
  onToggleTheme,
  onOpenVoice,
  onOpenStudio,
  onOpenPricing,
  onSummarizeThread,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIdx(0);
      return;
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'new-session',
        group: 'Actions rapides',
        title: 'Nouvelle session',
        subtitle: 'Démarrer une conversation vierge',
        Icon: Plus,
        onSelect: onNewConversation,
      },
      {
        id: 'voice-mode',
        group: 'Actions rapides',
        title: 'Mode vocal avec émotions',
        subtitle: 'Parler à EMS en direct',
        Icon: AudioLines,
        onSelect: onOpenVoice,
      },
      {
        id: 'studio-hub',
        group: 'Actions rapides',
        title: 'Ouvrir le Studio IA',
        subtitle: 'Multi-agents, sandbox, plugins et stats',
        Icon: LayoutGrid,
        onSelect: () => onOpenStudio('overview50'),
      },
      {
        id: 'toggle-theme',
        group: 'Actions rapides',
        title: theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre',
        subtitle: 'Basculer le mode d’affichage',
        Icon: theme === 'dark' ? Sun : Moon,
        onSelect: onToggleTheme,
      },
      {
        id: 'pricing',
        group: 'Actions rapides',
        title: 'Forfaits Pro & Ultra (3 mois)',
        subtitle: 'Comparer Gratuit, Pro (4,99 €) et Ultra (7,99 €)',
        Icon: Sparkles,
        onSelect: onOpenPricing,
      },
    ];

    if (hasActiveMessages) {
      base.splice(1, 0, {
        id: 'summarize',
        group: 'Actions rapides',
        title: 'Résumer cette session',
        subtitle: 'Points clés et actions à cocher',
        Icon: FileText,
        onSelect: onSummarizeThread,
      });
    }

    for (const cmd of AI_SLASH_COMMANDS) {
      base.push({
        id: `slash-${cmd.id}`,
        group: 'Commandes IA',
        title: cmd.label,
        subtitle: cmd.description,
        shortcut: cmd.command,
        Icon: Terminal,
        onSelect: () => onInsertCommand(cmd.prompt),
      });
    }

    for (const mode of SPEED_PRESETS) {
      base.push({
        id: `speed-${mode.value}`,
        group: 'Vitesse & Profondeur',
        title: `Mode ${mode.label}${speedMode === mode.value ? ' (actif)' : ''}`,
        subtitle: mode.description,
        Icon: Zap,
        onSelect: () => onChangeSpeed(mode.value),
      });
    }

    for (const acc of FLOW_ACCENTS) {
      base.push({
        id: `accent-${acc.value}`,
        group: 'Couleurs Flow',
        title: `${acc.label}${accent === acc.value ? ' (actif)' : ''}`,
        subtitle: 'Changer immédiatement l’ambiance lumineuse',
        swatch: [acc.swatchFrom, acc.swatchTo],
        Icon: Palette,
        onSelect: () => onChangeAccent(acc.value),
      });
    }

    for (const conv of conversations.slice(0, 8)) {
      base.push({
        id: `conv-${conv.id}`,
        group: 'Sessions récentes',
        title: conv.title,
        subtitle: `${conv.messages.length} message${conv.messages.length > 1 ? 's' : ''}`,
        Icon: MessageSquare,
        onSelect: () => onSelectConversation(conv.id),
      });
    }

    return base;
  }, [
    accent,
    conversations,
    hasActiveMessages,
    onChangeAccent,
    onChangeSpeed,
    onInsertCommand,
    onNewConversation,
    onOpenPricing,
    onOpenStudio,
    onOpenVoice,
    onSelectConversation,
    onSummarizeThread,
    onToggleTheme,
    speedMode,
    theme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.shortcut && item.shortcut.toLowerCase().includes(q))
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const runItem = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.onSelect();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[10vh] sm:px-4 sm:pt-[13vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Palette de commandes EMS"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="ems-glass-strong relative z-10 w-full max-w-[580px] overflow-hidden rounded-3xl border border-black/[0.08] dark:border-white/[0.12]"
          >
            <div className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-3.5 dark:border-white/[0.08]">
              <Search className="ems-accent-text h-4.5 w-4.5 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onClose();
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIdx((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIdx((prev) =>
                      filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
                    );
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    runItem(filtered[activeIdx]);
                  }
                }}
                placeholder="Rechercher une action, commande /, couleur ou session…"
                className="min-w-0 flex-1 bg-transparent text-[14.5px] text-[#090B11] placeholder-[#64748B] focus:outline-none dark:text-white dark:placeholder-[#7A869D]"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer la palette"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-black/[0.05] hover:text-[#090B11] dark:text-[#94A3B8] dark:hover:bg-white/[0.08] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scroll-slim max-h-[58vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  Aucun résultat pour « {query} ».
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const showGroupHeader = idx === 0 || filtered[idx - 1].group !== item.group;
                  const active = idx === activeIdx;
                  const Icon = item.Icon;
                  return (
                    <div key={item.id}>
                      {showGroupHeader && (
                        <p className="px-3 pt-2.5 pb-1 text-[11px] font-semibold text-[#64748B] dark:text-[#7A869D]">
                          {item.group}
                        </p>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => runItem(item)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                          active
                            ? 'ems-accent-soft'
                            : 'text-[#090B11] hover:bg-black/[0.04] dark:text-[#F4F6FB] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          {item.swatch ? (
                            <span
                              className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                              style={{
                                backgroundImage: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})`,
                              }}
                            />
                          ) : (
                            <Icon className="h-4 w-4 shrink-0 opacity-80" />
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-[13.5px] font-medium">
                              {item.title}
                            </span>
                            <span className="block truncate text-[11.5px] opacity-70">
                              {item.subtitle}
                            </span>
                          </span>
                        </span>
                        {item.shortcut && (
                          <span className="shrink-0 font-mono text-[11px] font-semibold opacity-80">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
