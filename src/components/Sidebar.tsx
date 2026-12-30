import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bookmark,
  Check,
  Download,
  Keyboard,
  LayoutGrid,
  Moon,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type { Conversation, PlanTier, StudioTab, ThemeMode } from '../types/chat';
import { APP_NAME, STUDIO_CREDIT, groupConversationsByDate } from '../utils/chat';
import { usePWAInstall } from '../hooks/usePWA';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  bookmarkCount: number;
  searchQuery: string;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePinConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onOpenLibrary: (tab: 'bookmarks' | 'templates') => void;
  onOpenStudio: (tab?: StudioTab) => void;
  onOpenPreferences: () => void;
  onOpenShortcuts: () => void;
  isOfflineMode?: boolean;
  plan: PlanTier;
  planDaysRemaining?: number;
  onOpenPricing: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  desktopOpen: boolean;
  onCollapseDesktop: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar = memo(function Sidebar({
  conversations,
  activeConversationId,
  bookmarkCount,
  searchQuery,
  searchInputRef,
  onSearchChange,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
  onOpenLibrary,
  onOpenStudio,
  onOpenPreferences,
  onOpenShortcuts,
  isOfflineMode = false,
  plan,
  planDaysRemaining = 0,
  onOpenPricing,
  theme,
  onToggleTheme,
  desktopOpen,
  onCollapseDesktop,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const pwa = usePWAInstall();

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const groups = groupConversationsByDate(conversations);

  const commitRename = (id: string) => {
    const trimmed = editValue.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
    setEditValue('');
  };

  const sidebarContent = (
    <aside
      aria-label="Sessions EMS"
      className="flex h-full w-[268px] flex-col border-r border-black/[0.08] bg-[#FAFAFA] text-[#0A0A0A] dark:border-white/[0.08] dark:bg-[#000000] dark:text-[#EDEDED]"
    >
      <div className="flex h-14 shrink-0 items-center justify-between px-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark size="sm" interactive />
          <span className="font-display text-[17px] font-bold tracking-tight whitespace-nowrap shrink-0">
            {APP_NAME}
          </span>
        </div>

        <button
          type="button"
          onClick={onCollapseDesktop}
          aria-label="Réduire le panneau"
          title="Réduire le panneau"
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#71717A] transition-all duration-150 hover:bg-[#E4E4E7] hover:text-[#0A0A0A] active:scale-95 md:inline-flex dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer le menu"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-[#E4E4E7] md:hidden dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F]"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      <div className="px-3 pb-2.5">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile();
          }}
          className="flex h-9.5 w-full items-center justify-center gap-2 rounded-full border border-black/[0.1] bg-[#0A0A0A] px-3.5 text-[13px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#27272A] active:scale-[0.985] dark:border-white/[0.12] dark:bg-[#141416] dark:text-[#F4F4F5] dark:hover:bg-[#1F1F23]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Nouvelle session</span>
        </button>
      </div>

      <div className="px-3 pb-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A] dark:text-[#A1A1AA]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher…"
            aria-label="Rechercher dans les sessions"
            className="w-full rounded-full border border-black/[0.1] bg-white py-1.5 pr-8 pl-8.5 text-[13px] text-[#0A0A0A] placeholder-[#71717A] transition-colors focus:border-black/[0.28] focus:outline-none dark:border-white/[0.1] dark:bg-[#141416] dark:text-[#EDEDED] dark:placeholder-[#71717A] dark:focus:border-white/[0.24]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Effacer la recherche"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-[#71717A] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:text-[#FFFFFF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="scroll-slim flex-1 overflow-y-auto px-2.5 pb-2">
        {groups.length === 0 ? (
          <div className="px-3 py-8 text-center text-[12.5px] text-[#71717A] dark:text-[#71717A]">
            {searchQuery
              ? 'Aucune session trouvée.'
              : 'Tes sessions apparaîtront ici.'}
          </div>
        ) : (
          <nav className="space-y-4">
            {groups.map((group) => (
              <div key={group.label}>
                <p className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[11.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  {group.label === 'Épinglées' && (
                    <Pin className="ems-accent-text h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{group.label}</span>
                </p>
                <ul className="space-y-0.5">
                  <AnimatePresence initial={false}>
                    {group.items.map((conv) => {
                      const isActive = conv.id === activeConversationId;
                      const isEditing = editingId === conv.id;
                      const isConfirmingDelete = confirmDeleteId === conv.id;

                      return (
                        <motion.li
                          key={conv.id}
                          layout="position"
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -12, transition: { duration: 0.14 } }}
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="group relative"
                        >
                          {isEditing ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitRename(conv.id);
                              }}
                              className="ems-accent-border flex items-center gap-1 rounded-xl border bg-white px-2.5 py-1.5 dark:bg-[#141416]"
                            >
                              <input
                                ref={editInputRef}
                                type="text"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    setEditingId(null);
                                    setEditValue('');
                                  }
                                }}
                                aria-label={`Renommer "${conv.title}"`}
                                className="min-w-0 flex-1 bg-transparent text-[13px] text-[#0A0A0A] focus:outline-none dark:text-[#F5F5F5]"
                              />
                              <button
                                type="submit"
                                aria-label="Valider le nouveau nom"
                                className="ems-accent-text rounded-md p-1 hover:bg-[var(--ems-accent-soft)]"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setEditValue('');
                                }}
                                aria-label="Annuler le renommage"
                                className="rounded-md p-1 text-[#71717A] hover:bg-[#F4F4F5] dark:text-[#A1A1AA] dark:hover:bg-[#27272A]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          ) : isConfirmingDelete ? (
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-50 px-2.5 py-1.5 text-[12.5px] dark:border-rose-400/30 dark:bg-rose-950/40">
                              <span className="truncate font-medium text-rose-700 dark:text-rose-200">
                                Supprimer ?
                              </span>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteConversation(conv.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  aria-label={`Confirmer la suppression de "${conv.title}"`}
                                  className="rounded-lg bg-rose-600 px-2.5 py-0.5 font-medium text-white hover:bg-rose-700"
                                >
                                  Oui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  aria-label="Annuler la suppression"
                                  className="rounded-lg px-2 py-0.5 font-medium text-[#0A0A0A] hover:bg-rose-100 dark:text-[#F5F5F5] dark:hover:bg-rose-900/50"
                                >
                                  Non
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div
                              className={`relative flex items-center rounded-xl transition-all duration-150 ${
                                isActive
                                  ? 'font-semibold text-[#090B11] dark:text-white'
                                  : 'text-[#334155] hover:bg-black/[0.04] dark:text-[#CBD5E1] dark:hover:bg-white/[0.06]'
                              }`}
                            >
                              {isActive && (
                                <motion.span
                                  layoutId="sidebar-active-session"
                                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                                  className="ems-accent-border pointer-events-none absolute inset-0 rounded-xl border bg-[var(--ems-accent-soft)]"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectConversation(conv.id);
                                  onCloseMobile();
                                }}
                                className="relative z-10 min-w-0 flex-1 truncate py-2 pr-1 pl-2.5 text-left text-[13.5px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ems-accent)]"
                                title={conv.title}
                              >
                                {conv.title}
                              </button>
                              <div
                                className={`relative z-10 flex items-center gap-0.5 pr-1 transition-opacity duration-150 ${
                                  isActive
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onTogglePinConversation(conv.id);
                                  }}
                                  aria-label={conv.pinned ? `Désépingler "${conv.title}"` : `Épingler "${conv.title}"`}
                                  title={conv.pinned ? 'Désépingler' : 'Épingler'}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-black/8 dark:hover:bg-white/10 ${
                                    conv.pinned
                                      ? 'ems-accent-text'
                                      : 'text-[#71717A] dark:text-[#A1A1AA]'
                                  }`}
                                >
                                  {conv.pinned ? (
                                    <PinOff className="h-3.5 w-3.5" />
                                  ) : (
                                    <Pin className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(null);
                                    setEditingId(conv.id);
                                    setEditValue(conv.title);
                                  }}
                                  aria-label={`Renommer "${conv.title}"`}
                                  title="Renommer"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-black/8 hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-white/10 dark:hover:text-[#FFFFFF]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingId(null);
                                    setConfirmDeleteId(conv.id);
                                  }}
                                  aria-label={`Supprimer "${conv.title}"`}
                                  title="Supprimer"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-[#A1A1AA] dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              </div>
            ))}
          </nav>
        )}
      </div>

      <div className="space-y-0.5 border-t border-black/[0.06] px-2.5 pt-2.5 pb-3 dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => {
            onOpenPricing();
            onCloseMobile();
          }}
          className={`mb-1.5 flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[12.5px] font-medium transition-colors ${
            plan === 'ultra'
              ? 'border-white/[0.22] bg-white/[0.08] text-[#0A0A0A] dark:text-white'
              : plan === 'pro'
                ? 'border-black/[0.14] bg-black/[0.05] text-[#0A0A0A] dark:border-white/[0.16] dark:bg-white/[0.06] dark:text-white'
                : 'border-black/[0.08] bg-transparent text-[#3F3F46] hover:bg-black/[0.04] hover:text-[#0A0A0A] dark:border-white/[0.1] dark:text-[#D4D4D8] dark:hover:bg-white/[0.06] dark:hover:text-white'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 opacity-80" />
            <span className="truncate">
              {plan === 'ultra' ? 'EMS Ultra' : plan === 'pro' ? 'EMS Pro' : 'Pro / Ultra'}
            </span>
          </span>
          <span className="shrink-0 font-mono text-[11px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
            {plan === 'free'
              ? '3 mois'
              : planDaysRemaining > 0
                ? `${planDaysRemaining}j`
                : 'Actif'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenStudio('overview50');
            onCloseMobile();
          }}
          className="ems-accent-ring flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#27272A] transition-all duration-150 hover:bg-[#EAEAEF] hover:text-[#0A0A0A] active:scale-[0.985] dark:text-[#D4D4D8] dark:hover:bg-[#141416] dark:hover:text-[#FFFFFF]"
        >
          <span className="flex items-center gap-2.5">
            <LayoutGrid className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#A1A1AA]" />
            <span>Studio IA · 50+</span>
          </span>
          {isOfflineMode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
              <WifiOff className="h-2.5 w-2.5" />
              <span>Local</span>
            </span>
          )}
        </button>
        {pwa.isInstallable && !pwa.isInstalled && (
          <button
            type="button"
            onClick={() => void pwa.install()}
            className="ems-accent-ring flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#27272A] transition-all duration-150 hover:bg-[#EAEAEF] hover:text-[#0A0A0A] active:scale-[0.985] dark:text-[#D4D4D8] dark:hover:bg-[#141416] dark:hover:text-[#FFFFFF]"
          >
            <Download className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#A1A1AA]" />
            <span>Installer EMS</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onOpenLibrary('bookmarks');
            onCloseMobile();
          }}
          className="ems-accent-ring flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#27272A] transition-all duration-150 hover:bg-[#EAEAEF] hover:text-[#0A0A0A] active:scale-[0.985] dark:text-[#D4D4D8] dark:hover:bg-[#141416] dark:hover:text-[#FFFFFF]"
        >
          <span className="flex items-center gap-2.5">
            <Bookmark className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#A1A1AA]" />
            <span>Favoris &amp; Modèles</span>
          </span>
          {bookmarkCount > 0 && (
            <span className="ems-accent-soft rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums">
              {bookmarkCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenPreferences();
            onCloseMobile();
          }}
          className="ems-accent-ring flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#27272A] transition-all duration-150 hover:bg-[#EAEAEF] hover:text-[#0A0A0A] active:scale-[0.985] dark:text-[#D4D4D8] dark:hover:bg-[#141416] dark:hover:text-[#FFFFFF]"
        >
          <Settings className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#A1A1AA]" />
          <span>Paramètres</span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
            className="ems-accent-ring flex flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#27272A] transition-all duration-150 hover:bg-[#EAEAEF] hover:text-[#0A0A0A] active:scale-[0.985] dark:text-[#D4D4D8] dark:hover:bg-[#141416] dark:hover:text-[#FFFFFF]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 shrink-0 text-[#8E9EB8]" />
                <span>Clair</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 shrink-0 text-[#71717A]" />
                <span>Sombre</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Raccourcis clavier"
            title="Raccourcis clavier"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#71717A] transition-all duration-150 hover:bg-[#EAEAEF] hover:text-[#0A0A0A] active:scale-95 dark:text-[#A1A1AA] dark:hover:bg-[#141416] dark:hover:text-[#FFFFFF]"
          >
            <Keyboard className="h-4 w-4" />
          </button>
        </div>
        <div className="px-2.5 pt-2 text-[11px] leading-snug text-[#71717A] dark:text-[#71717A]">
          {APP_NAME} · {STUDIO_CREDIT}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <AnimatePresence initial={false}>
        {desktopOpen && (
          <motion.div
            key="desktop-sidebar"
            initial={{ x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="hidden h-full shrink-0 md:flex"
          >
            {sidebarContent}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-[3px]"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 400, damping: 34 }}
              className="relative z-50 h-full shadow-2xl"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
});
