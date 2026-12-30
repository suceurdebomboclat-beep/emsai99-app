import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, Check, Plus, Trash2, X } from 'lucide-react';
import type { ChatPreferences, ChatStyle } from '../types/chat';
import {
  APP_NAME,
  FLOW_ACCENTS,
  PERSONA_PRESETS,
  RESPONSE_FORMATS,
  SPEED_MODE_TO_THINKING,
  SPEED_PRESETS,
  STUDIO_CREDIT,
} from '../utils/chat';
import { BrandMark } from './BrandMark';

interface PreferencesDialogProps {
  open: boolean;
  preferences: ChatPreferences;
  memoryLimit?: number;
  conversationCount: number;
  onChange: (next: ChatPreferences) => void;
  onClearAllHistory: () => void;
  onClose: () => void;
}

const STYLE_OPTIONS: Array<{ value: ChatStyle; label: string; description: string }> = [
  { value: 'balanced', label: 'Équilibré', description: 'Clair, naturel et utile.' },
  { value: 'concise', label: 'Concis', description: 'Direct et très court.' },
  { value: 'detailed', label: 'Détaillé', description: 'Complet avec exemples.' },
  { value: 'technical', label: 'Technique', description: 'Précis et orienté code.' },
  { value: 'creative', label: 'Créatif', description: 'Inventif et original.' },
];

export function PreferencesDialog({
  open,
  preferences,
  memoryLimit = 50,
  conversationCount,
  onChange,
  onClearAllHistory,
  onClose,
}: PreferencesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState('');
  const [memorySearch, setMemorySearch] = useState('');

  const handleAddMemoryFact = () => {
    const cleaned = memoryDraft.replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!cleaned) return;
    if (preferences.memoryFacts.length >= memoryLimit) return;
    const exists = preferences.memoryFacts.some(
      (f) => f.toLowerCase() === cleaned.toLowerCase()
    );
    if (exists) {
      setMemoryDraft('');
      return;
    }
    onChange({ ...preferences, memoryFacts: [...preferences.memoryFacts, cleaned] });
    setMemoryDraft('');
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setConfirmClear(false);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="preferences-title"
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[560px] overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white p-0 text-[#0A0A0A] shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-[3px] dark:border-[#26262A] dark:bg-[#0A0A0B] dark:text-[#F5F5F5]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      >
        <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4 dark:border-[#222226]">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <h2 id="preferences-title" className="font-display text-lg font-semibold">
              Paramètres EMS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="scroll-slim max-h-[72vh] space-y-6 overflow-y-auto p-6">
          {/* Live Flow Color Palette Picker */}
          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]">
              Couleur &amp; Flow
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {FLOW_ACCENTS.map((accent) => {
                const active = preferences.accent === accent.value;
                return (
                  <button
                    key={accent.value}
                    type="button"
                    onClick={() => onChange({ ...preferences, accent: accent.value })}
                    aria-pressed={active}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.97] ${
                      active
                        ? 'ems-accent-border ems-accent-soft font-semibold'
                        : 'border-[#E4E4E7] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#B6C2D6] dark:border-[#26262A] dark:bg-[#111113] dark:text-[#F5F5F5] dark:hover:border-[#3F3F46]'
                    }`}
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-xs"
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${accent.swatchFrom}, ${accent.swatchTo})`,
                      }}
                    >
                      {active && <Check className="h-3 w-3 text-white stroke-[2.8]" />}
                    </span>
                    <span className="text-[12.5px]">{accent.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]">
              Spécialité IA
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PERSONA_PRESETS.map((option) => {
                const active = preferences.persona === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onChange({ ...preferences, persona: option.value })}
                    aria-pressed={active}
                    className={`flex flex-col items-start justify-start rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.98] ${
                      active
                        ? 'ems-accent-border ems-accent-soft'
                        : 'border-[#E4E4E7] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#B6C2D6] dark:border-[#26262A] dark:bg-[#111113] dark:text-[#F5F5F5] dark:hover:border-[#3F3F46]'
                    }`}
                  >
                    <div className="text-[13px] font-semibold">{option.label}</div>
                    <div className="mt-0.5 text-[11px] leading-snug opacity-80">
                      {option.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]">
              Format par défaut
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {RESPONSE_FORMATS.map((fmt) => {
                const active = preferences.responseFormat === fmt.value;
                return (
                  <button
                    key={fmt.value}
                    type="button"
                    onClick={() => onChange({ ...preferences, responseFormat: fmt.value })}
                    aria-pressed={active}
                    title={fmt.description}
                    className={`rounded-xl border px-2.5 py-2 text-center text-[12.5px] font-medium transition-all active:scale-[0.97] ${
                      active
                        ? 'ems-accent-border ems-accent-soft font-semibold'
                        : 'border-[#E4E4E7] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#B6C2D6] dark:border-[#26262A] dark:bg-[#111113] dark:text-[#F5F5F5]'
                    }`}
                  >
                    {fmt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]">
              Vitesse de réponse
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SPEED_PRESETS.map((option) => {
                const active = preferences.speedMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...preferences,
                        speedMode: option.value,
                        thinkingLevel: SPEED_MODE_TO_THINKING[option.value],
                      })
                    }
                    aria-pressed={active}
                    className={`flex flex-col items-start justify-start rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.98] ${
                      active
                        ? 'ems-accent-border ems-accent-soft'
                        : 'border-[#E4E4E7] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#B6C2D6] dark:border-[#26262A] dark:bg-[#111113] dark:text-[#F5F5F5] dark:hover:border-[#3F3F46]'
                    }`}
                  >
                    <div className="text-[13px] font-semibold">{option.label}</div>
                    <div className="mt-0.5 text-[11px] leading-snug opacity-80">
                      {option.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]">
              Style de réponse
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STYLE_OPTIONS.map((option) => {
                const active = preferences.style === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onChange({ ...preferences, style: option.value })}
                    aria-pressed={active}
                    className={`flex flex-col items-start justify-start rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.98] ${
                      active
                        ? 'ems-accent-border ems-accent-soft'
                        : 'border-[#E4E4E7] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#B6C2D6] dark:border-[#26262A] dark:bg-[#111113] dark:text-[#F5F5F5] dark:hover:border-[#3F3F46]'
                    }`}
                  >
                    <div className="text-[13px] font-semibold">{option.label}</div>
                    <div className="mt-0.5 text-[11px] leading-snug opacity-80">
                      {option.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5 text-[#71717A] dark:text-[#A1A1AA]" />
                <p className="text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]">
                  Mémoire EMS
                </p>
                <span className="font-mono text-[11px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                  {preferences.memoryFacts.length}/{memoryLimit}
                </span>
              </div>
              {preferences.memoryFacts.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange({ ...preferences, memoryFacts: [] })}
                  className="text-[11.5px] font-medium text-[#71717A] transition-colors hover:text-rose-600 dark:text-[#A1A1AA] dark:hover:text-rose-300"
                >
                  Tout effacer
                </button>
              )}
            </div>
            <p className="mb-2.5 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
              EMS retient ces infos d’une session à l’autre pour personnaliser ses réponses.
            </p>
            {preferences.memoryFacts.length > 5 && (
              <input
                type="search"
                value={memorySearch}
                onChange={(e) => setMemorySearch(e.target.value)}
                placeholder="Filtrer ta mémoire…"
                className="mb-2 w-full rounded-xl border border-[#E4E4E7] bg-[#F8F8F9] px-3 py-1.5 text-[12.5px] dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-white"
              />
            )}
            {preferences.memoryFacts.length > 0 && (
              <div className="mb-2.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto scroll-slim">
                {preferences.memoryFacts
                  .map((fact, idx) => ({ fact, idx }))
                  .filter(({ fact }) =>
                    !memorySearch.trim() ||
                    fact.toLowerCase().includes(memorySearch.trim().toLowerCase())
                  )
                  .map(({ fact, idx }) => (
                    <span
                      key={`${fact}-${idx}`}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-1 text-[12px] text-[#0A0A0A] dark:border-[#27272A] dark:bg-[#141416] dark:text-[#EDEDEE]"
                    >
                      <span className="truncate">{fact}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...preferences,
                            memoryFacts: preferences.memoryFacts.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label={`Oublier "${fact}"`}
                        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[#71717A] transition-colors hover:text-rose-600 dark:text-[#A1A1AA] dark:hover:text-rose-300"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={140}
                value={memoryDraft}
                disabled={preferences.memoryFacts.length >= memoryLimit}
                onChange={(e) => setMemoryDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMemoryFact();
                  }
                }}
                placeholder="Ex. : Je développe en TypeScript"
                aria-label="Ajouter une info à retenir"
                className="min-w-0 flex-1 rounded-xl border border-[#E4E4E7] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#0A0A0A] placeholder-[#64748B] focus:border-[var(--ems-accent)] focus:outline-none disabled:opacity-50 dark:border-[#26262A] dark:bg-[#000000] dark:text-[#F5F5F5] dark:placeholder-[#64748B]"
              />
              <button
                type="button"
                onClick={handleAddMemoryFact}
                disabled={!memoryDraft.trim() || preferences.memoryFacts.length >= memoryLimit}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 text-[12.5px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#E4E4E7] disabled:opacity-40 dark:border-[#27272A] dark:bg-[#18181B] dark:text-[#F5F5F5] dark:hover:bg-[#27272A]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Ajouter</span>
              </button>
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]">
              Modules intelligents
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {([
                {
                  key: 'autoPolish' as const,
                  label: 'Correcteur typographique auto',
                  desc: 'Nettoie espaces et ponctuation FR.',
                },
                {
                  key: 'creativeBoost' as const,
                  label: 'Mode créatif boosté',
                  desc: 'Angles originaux pour brainstormer.',
                },
                {
                  key: 'multiAgentDefault' as const,
                  label: 'Multi-Agents par défaut',
                  desc: '3 agents collaborent sur chaque message.',
                },
                {
                  key: 'offlineOnly' as const,
                  label: 'Mode hors-ligne forcé',
                  desc: 'Reste 100 % local sans appel réseau.',
                },
              ]).map((item) => {
                const active = Boolean(preferences[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...preferences, [item.key]: !active })}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'ems-accent-border ems-accent-soft'
                        : 'border-[#E4E4E7] bg-white hover:bg-[#F8F8F9] dark:border-[#26262A] dark:bg-[#111113]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold">{item.label}</p>
                      <p className="truncate text-[11px] opacity-75">{item.desc}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                        active
                          ? 'bg-[#0A0A0A] text-white dark:bg-white dark:text-black'
                          : 'bg-[#E4E4E7] text-[#52525B] dark:bg-[#27272A] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {active ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-instruction"
              className="mb-1.5 block text-[13px] font-semibold text-[#27272A] dark:text-[#D4D4D8]"
            >
              Instructions personnalisées
            </label>
            <textarea
              id="custom-instruction"
              rows={3}
              maxLength={1000}
              value={preferences.customInstruction}
              onChange={(e) =>
                onChange({ ...preferences, customInstruction: e.target.value })
              }
              placeholder="Ex. : tutoie-moi, réponds toujours de façon brève et directe…"
              className="w-full resize-none rounded-xl border border-[#E4E4E7] bg-[#FFFFFF] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#0A0A0A] placeholder-[#64748B] focus:border-[var(--ems-accent)] focus:bg-white focus:outline-none dark:border-[#26262A] dark:bg-[#000000] dark:text-[#F5F5F5] dark:placeholder-[#64748B]"
            />
            <p className="mt-1 text-right font-mono text-[11px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
              {preferences.customInstruction.length} / 1000
            </p>
          </div>

          {conversationCount > 0 && (
            <div className="rounded-xl border border-[#E4E4E7] bg-[#FFFFFF] p-3.5 dark:border-[#26262A] dark:bg-[#111113]">
              {confirmClear ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-rose-600 dark:text-rose-300">
                    Supprimer les {conversationCount} session{conversationCount > 1 ? 's' : ''} ?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#27272A] hover:bg-[#EAEAEF] dark:text-[#D4D4D8] dark:hover:bg-[#1F1F23]"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllHistory();
                        setConfirmClear(false);
                        onClose();
                      }}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                    >
                      Tout supprimer
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                      Historique local
                    </p>
                    <p className="text-[12px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                      {conversationCount} session{conversationCount > 1 ? 's' : ''} enregistrée{conversationCount > 1 ? 's' : ''}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-400/30 dark:bg-[#0A0A0B] dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Effacer</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E4E4E7] px-6 py-4 text-[12px] text-[#71717A] dark:border-[#222226] dark:text-[#A1A1AA]">
          <span>{APP_NAME} · {STUDIO_CREDIT}</span>
          <button
            type="button"
            onClick={onClose}
            className="ems-flow-btn rounded-lg px-4.5 py-2 text-[13px] font-medium"
          >
            Fermer
          </button>
        </div>
      </motion.div>
    </dialog>
  );
}
