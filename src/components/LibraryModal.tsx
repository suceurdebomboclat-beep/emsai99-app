import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  FileText,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, PromptTemplate } from '../types/chat';
import { createId, formatMessageTime } from '../utils/chat';

export type LibraryTab = 'bookmarks' | 'templates';

function cleanBookmarkExcerpt(raw: string): string {
  return raw
    .replace(/```([a-zA-Z0-9_-]*)\n?/g, (_, lang: string) =>
      lang ? `[${lang.toUpperCase()}] ` : ' '
    )
    .replace(/```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

interface LibraryModalProps {
  open: boolean;
  initialTab: LibraryTab;
  conversations: Conversation[];
  templates: PromptTemplate[];
  onClose: () => void;
  onJumpToConversation: (convId: string) => void;
  onToggleBookmark: (convId: string, msgId: string) => void;
  onUseTemplate: (prompt: string) => void;
  onAddCustomTemplate: (tpl: PromptTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
}

export function LibraryModal({
  open,
  initialTab,
  conversations,
  templates,
  onClose,
  onJumpToConversation,
  onToggleBookmark,
  onUseTemplate,
  onAddCustomTemplate,
  onDeleteCustomTemplate,
}: LibraryModalProps) {
  const [tab, setTab] = useState<LibraryTab>(initialTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newCommand, setNewCommand] = useState('');
  const [newPrompt, setNewPrompt] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setAdding(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const bookmarks = conversations.flatMap((conv) =>
    conv.messages
      .filter((m) => m.bookmarked && m.content.trim())
      .map((msg) => ({ conv, msg }))
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    const prompt = newPrompt.trim();
    if (!label || !prompt) return;
    const rawCmd = newCommand.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const command = `/${rawCmd || label.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'perso'}`;
    onAddCustomTemplate({
      id: createId('tpl'),
      command,
      label,
      description: 'Modèle personnalisé',
      prompt,
      custom: true,
    });
    setNewLabel('');
    setNewCommand('');
    setNewPrompt('');
    setAdding(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-[3px]"
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Bibliothèque EMS"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 flex max-h-[82vh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#26262A] dark:bg-[#0A0A0B]"
          >
            {/* Header with sliding tabs */}
            <div className="flex items-center justify-between gap-3 border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#222226]">
              <div className="flex items-center gap-1 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-1 dark:border-[#26262A] dark:bg-[#141416]">
                <button
                  type="button"
                  onClick={() => setTab('bookmarks')}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    tab === 'bookmarks'
                      ? 'text-[#0A0A0A] dark:text-[#F5F5F5]'
                      : 'text-[#71717A] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {tab === 'bookmarks' && (
                    <motion.span
                      layoutId="library-tab"
                      transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-[#27272A]"
                    />
                  )}
                  <Bookmark className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">Favoris ({bookmarks.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('templates')}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    tab === 'templates'
                      ? 'text-[#0A0A0A] dark:text-[#F5F5F5]'
                      : 'text-[#71717A] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {tab === 'templates' && (
                    <motion.span
                      layoutId="library-tab"
                      transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-[#27272A]"
                    />
                  )}
                  <FileText className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">Modèles ({templates.length})</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Body */}
            <div className="scroll-slim flex-1 overflow-y-auto p-5">
              {tab === 'bookmarks' ? (
                bookmarks.length === 0 ? (
                  <div className="py-12 text-center">
                    <Bookmark className="mx-auto mb-3 h-7 w-7 text-[#94A3B8]" />
                    <p className="font-display text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      Aucun message enregistré
                    </p>
                    <p className="mt-1 text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                      Clique sur l’icône favori sous une réponse d’EMS pour la garder ici.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {bookmarks.map(({ conv, msg }) => (
                      <div
                        key={msg.id}
                        className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#26262A] dark:bg-[#111113]"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                          <span className="truncate font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                            {conv.title}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {formatMessageTime(msg.createdAt)}
                          </span>
                        </div>
                        <p className="line-clamp-3 text-[13.5px] leading-relaxed text-[#27272A] dark:text-[#D4D4D8]">
                          {cleanBookmarkExcerpt(msg.content)}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToConversation(conv.id);
                              onClose();
                            }}
                            className="ems-accent-text inline-flex items-center gap-1 text-[12.5px] font-medium hover:underline"
                          >
                            <span>Ouvrir la session</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, msg.content)}
                              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs text-[#71717A] hover:bg-[#EAEAEF] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#1F1F23] dark:hover:text-[#FFFFFF]"
                            >
                              {copiedId === msg.id ? (
                                <Check className="ems-accent-text h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>{copiedId === msg.id ? 'Copié' : 'Copier'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleBookmark(conv.id, msg.id)}
                              aria-label="Retirer des favoris"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] hover:bg-rose-50 hover:text-rose-600 dark:text-[#A1A1AA] dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  {!adding ? (
                    <button
                      type="button"
                      onClick={() => setAdding(true)}
                      className="ems-flow-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-medium active:scale-[0.985]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Créer un modèle personnalisé</span>
                    </button>
                  ) : (
                    <form
                      onSubmit={handleCreateTemplate}
                      className="space-y-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#26262A] dark:bg-[#111113]"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={newLabel}
                          onChange={(e) => setNewLabel(e.target.value)}
                          placeholder="Nom du modèle (ex. : Post LinkedIn)"
                          required
                          className="rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-[13px] text-[#0A0A0A] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#000000] dark:text-[#F5F5F5]"
                        />
                        <input
                          type="text"
                          value={newCommand}
                          onChange={(e) => setNewCommand(e.target.value)}
                          placeholder="Raccourci (ex. : linkedin)"
                          className="rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 font-mono text-[13px] text-[#0A0A0A] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#000000] dark:text-[#F5F5F5]"
                        />
                      </div>
                      <textarea
                        rows={3}
                        value={newPrompt}
                        onChange={(e) => setNewPrompt(e.target.value)}
                        placeholder="Texte du prompt qui sera inséré…"
                        required
                        className="w-full resize-none rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[13px] text-[#0A0A0A] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#000000] dark:text-[#F5F5F5]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setAdding(false)}
                          className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#71717A] hover:bg-[#EAEAEF] dark:text-[#A1A1AA] dark:hover:bg-[#1F1F23]"
                        >
                          Annuler
                        </button>
                        <button
                          type="submit"
                          className="ems-flow-btn rounded-lg px-3.5 py-1.5 text-xs font-medium"
                        >
                          Enregistrer
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2">
                    {templates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="group flex items-start justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 transition-colors hover:border-[var(--ems-accent-border)] dark:border-[#26262A] dark:bg-[#111113]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onUseTemplate(tpl.prompt);
                            onClose();
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-[13.5px] text-[#0A0A0A] dark:text-[#F5F5F5]">
                              {tpl.label}
                            </span>
                            <span className="ems-accent-text shrink-0 font-mono text-[11.5px] font-medium">
                              {tpl.command}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                            {tpl.description}
                          </p>
                        </button>
                        {tpl.custom && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomTemplate(tpl.id)}
                            aria-label={`Supprimer ${tpl.label}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#71717A] hover:bg-rose-50 hover:text-rose-600 dark:text-[#A1A1AA] dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
