import { memo, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  Bot,
  Brain,
  Calculator,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Pencil,
  Puzzle,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  SpellCheck,
  Square,
  TrendingUp,
  Volume2,
  WifiOff,
} from 'lucide-react';
import type { ChatMessage, LiveToolTag } from '../types/chat';
import {
  APP_NAME,
  QUICK_FOLLOWUPS,
  REFINE_ACTIONS,
  formatDurationMs,
  formatMessageTime,
  stripMarkdownForSpeech,
} from '../utils/chat';
import { countChecklistProgress } from '../utils/aiBoost';
import { sanitizeUrl } from '../utils/markdown';
import { BrandMark } from './BrandMark';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageItemProps {
  message: ChatMessage;
  isStreaming: boolean;
  streamingPhase?: string | null;
  isLastAssistant: boolean;
  disabled: boolean;
  onEditUserMessage: (messageId: string, newContent: string) => void;
  onRegenerate: () => void;
  onQuickFollowUp: (prompt: string) => void;
  onToggleBookmark: (messageId: string) => void;
  onRunInSandbox?: (code: string, language: string) => void;
  onProofreadMessage?: (messageId: string) => void;
  onToggleChecklistItem?: (messageId: string, itemIndex: number) => void;
}

const INTENT_LABELS: Record<string, string> = {
  code: 'Code',
  math: 'Logique',
  writing: 'Rédaction',
  learning: 'Pédagogie',
  strategy: 'Stratégie',
};

const LIVE_TOOL_META: Record<
  LiveToolTag,
  { label: string; Icon: typeof Globe }
> = {
  weather: { label: 'Météo', Icon: CloudSun },
  finance: { label: 'Direct', Icon: TrendingUp },
  web: { label: 'Web', Icon: Globe },
  url: { label: 'Lien', Icon: Link2 },
  file: { label: 'Fichier', Icon: FileText },
  plugin: { label: 'Plugin', Icon: Puzzle },
  agents: { label: 'Multi-Agents', Icon: Bot },
  image: { label: 'Image', Icon: ImageIcon },
  offline: { label: 'Hors-ligne', Icon: WifiOff },
  doc: { label: 'PDF/ePub', Icon: FileText },
  creative: { label: 'Créatif', Icon: Lightbulb },
  syntax: { label: 'Corrigé', Icon: SpellCheck },
  calc: { label: 'Vérifié', Icon: Calculator },
  quiz: { label: 'Quiz', Icon: HelpCircle },
  plan: { label: 'Plan', Icon: CheckSquare },
  debate: { label: 'Débat', Icon: Scale },
};

function getSafeSourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export const MessageItem = memo(function MessageItem({
  message,
  isStreaming,
  streamingPhase,
  isLastAssistant,
  disabled,
  onEditUserMessage,
  onRegenerate,
  onQuickFollowUp,
  onToggleBookmark,
  onRunInSandbox,
  onProofreadMessage,
  onToggleChecklistItem,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showRefine, setShowRefine] = useState(false);
  const [showThought, setShowThought] = useState(false);
  const [showAgents, setShowAgents] = useState(false);
  const [proofreading, setProofreading] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);

  const canSpeak = (() => {
    try {
      return (
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        typeof SpeechSynthesisUtterance !== 'undefined'
      );
    } catch {
      return false;
    }
  })();

  useEffect(() => {
    if (isEditing && editTextareaRef.current) {
      editTextareaRef.current.focus();
      const len = editTextareaRef.current.value.length;
      editTextareaRef.current.setSelectionRange(len, len);
      editTextareaRef.current.style.height = 'auto';
      editTextareaRef.current.style.height = `${editTextareaRef.current.scrollHeight}px`;
    }
  }, [isEditing]);

  useEffect(() => {
    if (!isStreaming || message.content) {
      setElapsedMs(0);
      return;
    }
    const start = Date.now();
    const id = setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    return () => clearInterval(id);
  }, [isStreaming, message.content]);

  useEffect(() => {
    return () => {
      if (isSpeaking && canSpeak) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeaking, canSpeak]);

  const handleToggleSpeech = () => {
    if (!canSpeak || !message.content) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = stripMarkdownForSpeech(message.content);
    if (!plain) return;
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.lang = 'fr-FR';
    utterance.rate = 1.04;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopy = async () => {
    const textToCopy = message.content;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = textToCopy;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  if (message.role === 'user') {
    return (
      <motion.article
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        className="msg-row group flex flex-col items-end"
      >
        {isEditing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = draft.trim();
              if (!trimmed) return;
              setIsEditing(false);
              onEditUserMessage(message.id, trimmed);
            }}
            className="ems-accent-border w-full max-w-[84%] rounded-2xl border bg-white p-4 shadow-sm dark:bg-[#111113]"
          >
            <textarea
              ref={editTextareaRef}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsEditing(false);
                  setDraft(message.content);
                } else if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  const trimmed = draft.trim();
                  if (trimmed) {
                    setIsEditing(false);
                    onEditUserMessage(message.id, trimmed);
                  }
                }
              }}
              aria-label="Modifier votre message"
              rows={2}
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#0A0A0A] focus:outline-none dark:text-[#F5F5F5]"
            />
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setDraft(message.content);
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#71717A] transition-all duration-150 hover:bg-[#F4F4F5] active:scale-95 dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F]"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!draft.trim()}
                className="ems-flow-btn rounded-lg px-3.5 py-1.5 text-xs font-medium active:scale-95 disabled:opacity-40"
              >
                Mettre à jour
              </button>
            </div>
          </form>
        ) : (
          <>
            {message.attachments && message.attachments.length > 0 && (
              <div className="mb-2 flex max-w-[85%] flex-wrap justify-end gap-2">
                {message.attachments.map((att) => (
                  <img
                    key={att.id}
                    src={`data:${att.mimeType};base64,${att.data}`}
                    alt={att.name}
                    className="h-32 max-w-[220px] rounded-xl border border-[#E4E4E7] object-cover dark:border-[#26262A]"
                  />
                ))}
              </div>
            )}
            {message.files && message.files.length > 0 && (
              <div className="mb-2 flex max-w-[85%] flex-wrap justify-end gap-1.5">
                {message.files.map((file) => (
                  <span
                    key={file.id}
                    title={file.name}
                    className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#27272A] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#D4D4D8]"
                  >
                    <FileText className="h-3 w-3 shrink-0 opacity-70" />
                    <span className="truncate">{file.name}</span>
                  </span>
                ))}
              </div>
            )}
            {message.content.trim() && (
              <div className="max-w-[82%] rounded-3xl rounded-tr-md bg-[#F4F4F5] px-4.5 py-2.5 text-[15.5px] leading-[1.6] text-[#0A0A0A] whitespace-pre-wrap break-words dark:bg-[#1E1E22] dark:text-[#F4F4F5]">
                {message.content}
              </div>
            )}
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#71717A] dark:text-[#8A8A93]">
              <div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copier le message"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] active:scale-90 dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
                >
                  {copied ? (
                    <Check className="ems-accent-text h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(message.content);
                      setIsEditing(true);
                    }}
                    aria-label="Modifier et renvoyer"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] active:scale-90 dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {message.emotion && (
                <span className="rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 text-[10.5px] font-medium capitalize text-[#52525B] dark:border-[#27272A] dark:bg-[#141416] dark:text-[#A1A1AA]">
                  {message.emotion}
                </span>
              )}
              <span className="tabular-nums">{formatMessageTime(message.createdAt)}</span>
            </div>
          </>
        )}
      </motion.article>
    );
  }

  const intentLabel = message.intent ? INTENT_LABELS[message.intent] : undefined;
  const safeSources = (message.sources ?? [])
    .map((src) => {
      const safeHref = sanitizeUrl(src.url);
      if (!safeHref) return null;
      return {
        url: safeHref,
        host: getSafeSourceHost(safeHref),
        title: src.title?.trim() || undefined,
      };
    })
    .filter((s): s is { url: string; host: string; title: string | undefined } => s !== null);
  const hasThought = Boolean(message.thoughtSummary && message.thoughtSummary.trim().length > 0);
  const followUps =
    message.suggestions && message.suggestions.length > 0
      ? message.suggestions
      : QUICK_FOLLOWUPS.map((f) => f.prompt);
  const followUpLabels =
    message.suggestions && message.suggestions.length > 0
      ? message.suggestions
      : QUICK_FOLLOWUPS.map((f) => f.label);

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
      className="msg-row group flex flex-col gap-2.5 border-t border-black/[0.06] pt-5 first:border-t-0 first:pt-0 dark:border-white/[0.06]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BrandMark size="sm" interactive />
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="font-display font-semibold tracking-tight text-[#090B11] dark:text-white">
              {APP_NAME}
            </span>
            {(message.modelTier === 'pro' || message.modelTier === 'ultra') && (
              <span className="ems-accent-text text-[11px] font-bold tracking-wide uppercase">
                {message.modelTier === 'ultra' ? 'Ultra' : 'Pro'}
              </span>
            )}
            {(message.liveTools && message.liveTools.length > 0
              ? message.liveTools.slice(0, 3)
              : message.usedWebSearch || safeSources.length > 0
                ? (['web'] as LiveToolTag[])
                : []
            ).map((tool) => {
              const meta = LIVE_TOOL_META[tool];
              if (!meta) return null;
              const ToolIcon = meta.Icon;
              return (
                <span
                  key={tool}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#64748B] dark:text-[#94A3B8]"
                >
                  <span aria-hidden="true" className="opacity-45">·</span>
                  <ToolIcon className="h-3 w-3 opacity-80" />
                  <span>{meta.label}</span>
                </span>
              );
            })}
            {intentLabel && (
              <>
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#27272A]">
                  ·
                </span>
                <span className="ems-accent-text text-[12px] font-semibold">
                  {intentLabel}
                </span>
              </>
            )}
            {!isStreaming && typeof message.durationMs === 'number' && message.durationMs > 0 && (
              <>
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#27272A]">
                  ·
                </span>
                <span className="font-mono text-[11.5px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                  {formatDurationMs(message.durationMs)}
                </span>
              </>
            )}
          </div>
        </div>
        {message.bookmarked && (
          <span className="ems-accent-text inline-flex items-center gap-1 text-[11.5px] font-medium">
            <Bookmark className="h-3 w-3 fill-current" />
            <span className="hidden sm:inline">Enregistré</span>
          </span>
        )}
      </div>

      <div className="min-w-0">
        {hasThought && (
          <div className="mb-2.5">
            <button
              type="button"
              onClick={() => setShowThought((prev) => !prev)}
              aria-expanded={showThought}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F4F4F5]/70 px-2.5 py-1 text-[11.5px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:border-[#27272A] dark:bg-[#141416] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-[#F5F5F5]"
            >
              <Brain className="h-3 w-3 shrink-0" />
              <span>Réflexion</span>
              {showThought ? (
                <ChevronUp className="h-3 w-3 shrink-0" />
              ) : (
                <ChevronDown className="h-3 w-3 shrink-0" />
              )}
            </button>
            {showThought && (
              <div className="mt-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-[12.5px] leading-relaxed whitespace-pre-wrap text-[#52525B] dark:border-[#222226] dark:bg-[#0D0D0F] dark:text-[#A1A1AA]">
                {message.thoughtSummary}
              </div>
            )}
          </div>
        )}

        {message.agentSteps && message.agentSteps.length > 0 && (
          <div className="mb-2.5">
            <button
              type="button"
              onClick={() => setShowAgents((prev) => !prev)}
              aria-expanded={showAgents}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F4F4F5]/70 px-2.5 py-1 text-[11.5px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:border-[#27272A] dark:bg-[#141416] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-[#F5F5F5]"
            >
              <Bot className="h-3 w-3 shrink-0" />
              <span>Équipe Multi-Agents ({message.agentSteps.length})</span>
              {showAgents ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
            {showAgents && (
              <div className="mt-2 space-y-2">
                {message.agentSteps.map((step, idx) => (
                  <div
                    key={`${step.agent}-${idx}`}
                    className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-[12.5px] dark:border-[#222226] dark:bg-[#0D0D0F]"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      <span>{step.agent} · {step.role}</span>
                      <span className="font-mono text-[10.5px] uppercase text-[#71717A] dark:text-[#A1A1AA]">
                        {step.status === 'done'
                          ? step.durationMs
                            ? formatDurationMs(step.durationMs)
                            : 'OK'
                          : step.status === 'running'
                            ? 'En cours…'
                            : step.status}
                      </span>
                    </div>
                    {step.output && (
                      <p className="whitespace-pre-wrap text-[#52525B] dark:text-[#A1A1AA]">
                        {step.output}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {message.generatedMedia && (
          <div className="mb-3 overflow-hidden rounded-2xl border border-[#E4E4E7] bg-[#0A0A0B] p-3 dark:border-[#26262A]">
            <img
              src={message.generatedMedia.dataUrl}
              alt={message.generatedMedia.prompt}
              className="mx-auto max-h-[380px] rounded-xl object-contain"
            />
            <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] text-[#A1A1AA]">
              <span className="truncate">
                {message.generatedMedia.isFallbackSvg ? 'Studio SVG' : 'Image générée'}
              </span>
              <a
                href={message.generatedMedia.dataUrl}
                download={message.generatedMedia.isFallbackSvg ? 'ems-art.svg' : 'ems-image.png'}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#27272A] px-2.5 py-1 text-white hover:bg-[#1C1C1F]"
              >
                <Download className="h-3 w-3" />
                <span>Télécharger</span>
              </a>
            </div>
          </div>
        )}

        {message.content ? (
          <div className={isStreaming ? 'stream-caret' : undefined}>
            {(() => {
              const progress = !isStreaming ? countChecklistProgress(message.content) : { done: 0, total: 0 };
              if (progress.total < 2) return null;
              const pct = Math.round((progress.done / progress.total) * 100);
              return (
                <div className="mb-2.5 flex items-center gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#F8F8F9] px-3 py-2 text-[12px] dark:border-[#222226] dark:bg-[#0D0D0F]">
                  <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[#71717A] dark:text-[#A1A1AA]" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E4E4E7] dark:bg-[#222226]">
                    <div
                      className="ems-flow-bg h-full rounded-full transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#52525B] dark:text-[#D4D4D8]">
                    {progress.done}/{progress.total}
                  </span>
                </div>
              );
            })()}
            <MarkdownRenderer
              content={message.content}
              onRunInSandbox={onRunInSandbox}
              onToggleChecklistItem={
                onToggleChecklistItem
                  ? (idx) => onToggleChecklistItem(message.id, idx)
                  : undefined
              }
            />
          </div>
        ) : isStreaming && !message.error ? (
          <div
            className="flex flex-col gap-2 py-2"
            aria-label={streamingPhase || 'Réponse en cours'}
          >
            <div className="flex items-center gap-2.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="typing-bar h-3.5 w-[3px] rounded-full" />
                <span className="typing-bar h-4 w-[3px] rounded-full" />
                <span className="typing-bar h-3 w-[3px] rounded-full" />
                <span className="typing-bar h-3.5 w-[3px] rounded-full" />
              </div>
              <span className="font-medium text-[#090B11]/85 dark:text-white/90">
                {streamingPhase || 'Analyse de la demande…'}
              </span>
              {elapsedMs >= 180 && (
                <span className="font-mono text-[11.5px] tabular-nums opacity-75">
                  {formatDurationMs(elapsedMs)}
                </span>
              )}
            </div>
            <div className="h-1 w-52 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
              <motion.div
                className="ems-flow-bg h-full w-1/2 rounded-full"
                animate={{ x: ['-100%', '200%'] }}
                transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
              />
            </div>
          </div>
        ) : null}

        {message.error && (
          <div
            role="alert"
            className="mt-2 flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-50 px-4 py-3 text-[14px] leading-snug text-rose-700 dark:border-rose-400/30 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="flex-1">
              <p>{message.error}</p>
              {isLastAssistant && !disabled && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="mt-2 inline-flex items-center gap-1.5 font-medium underline underline-offset-2 hover:opacity-80"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Réessayer</span>
                </button>
              )}
            </div>
          </div>
        )}

        {safeSources.length > 0 && (
          <div className="mt-3.5" aria-label="Sources web">
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#71717A] uppercase dark:text-[#8A8A93]">
              <Globe className="h-3 w-3" />
              <span>Sources ({safeSources.length})</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {safeSources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={src.title ? `${src.title} — ${src.url}` : src.url}
                  className="inline-flex max-w-[260px] items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F4F4F5]/70 px-2.5 py-1 text-[11.5px] font-medium text-[#27272A] transition-colors hover:border-[#0A0A0A] hover:bg-white hover:text-[#0A0A0A] dark:border-[#27272A] dark:bg-[#141416] dark:text-[#D4D4D8] dark:hover:border-[#52525B] dark:hover:bg-[#1C1C1F] dark:hover:text-white"
                >
                  <span className="truncate">
                    {src.title ? src.title : src.host}
                  </span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-60" />
                </a>
              ))}
            </div>
          </div>
        )}

        {!isStreaming && (message.content || (isLastAssistant && message.error)) && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.04 }}
            className="mt-3 flex flex-col gap-2.5"
          >
            <div className="flex flex-wrap items-center gap-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              {message.content && (
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copier la réponse"
                  className="ems-accent-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-all duration-150 hover:bg-[#F4F4F5] hover:text-[#0A0A0A] active:scale-95 dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
                >
                  {copied ? (
                    <>
                      <Check className="ems-accent-text h-3.5 w-3.5" />
                      <span className="ems-accent-text">Copié</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copier</span>
                    </>
                  )}
                </button>
              )}
              {message.content && (
                <button
                  type="button"
                  onClick={() => onToggleBookmark(message.id)}
                  aria-pressed={Boolean(message.bookmarked)}
                  aria-label={message.bookmarked ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                  className={`ems-accent-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-all duration-150 active:scale-95 ${
                    message.bookmarked
                      ? 'ems-accent-soft font-medium'
                      : 'hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${message.bookmarked ? 'fill-current' : ''}`} />
                  <span className="hidden sm:inline">{message.bookmarked ? 'Favori' : 'Garder'}</span>
                </button>
              )}
              {message.content && canSpeak && (
                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  aria-label={isSpeaking ? 'Arrêter la lecture' : 'Lire à voix haute'}
                  aria-pressed={isSpeaking}
                  className={`ems-accent-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-all duration-150 active:scale-95 ${
                    isSpeaking
                      ? 'ems-accent-soft font-medium'
                      : 'hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {isSpeaking ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      <span>Arrêter</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Écouter</span>
                    </>
                  )}
                </button>
              )}
              {isLastAssistant && !disabled && message.content && (
                <button
                  type="button"
                  onClick={() => setShowRefine((prev) => !prev)}
                  aria-expanded={showRefine}
                  className={`ems-accent-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-all duration-150 active:scale-95 ${
                    showRefine
                      ? 'ems-accent-soft font-medium'
                      : 'hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Affiner</span>
                </button>
              )}
              {onProofreadMessage && message.content && !disabled && (
                <button
                  type="button"
                  disabled={proofreading}
                  onClick={async () => {
                    setProofreading(true);
                    try {
                      await onProofreadMessage(message.id);
                    } finally {
                      setProofreading(false);
                    }
                  }}
                  aria-label="Corriger automatiquement cette réponse"
                  title="Correcteur syntaxique & orthographique"
                  className="ems-accent-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-all duration-150 hover:bg-[#F4F4F5] hover:text-[#0A0A0A] active:scale-95 disabled:opacity-45 dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
                >
                  <SpellCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{proofreading ? 'Correction…' : 'Corriger'}</span>
                </button>
              )}
              {isLastAssistant && !disabled && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  aria-label="Régénérer la réponse"
                  className="ems-accent-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-all duration-150 hover:bg-[#F4F4F5] hover:text-[#0A0A0A] active:scale-95 dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Régénérer</span>
                </button>
              )}
              <span className="ml-1 font-mono text-[11.5px] tabular-nums opacity-75">
                {formatMessageTime(message.createdAt)}
              </span>
            </div>

            {showRefine && isLastAssistant && !disabled && message.content && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-wrap items-center gap-1.5"
              >
                {REFINE_ACTIONS.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      setShowRefine(false);
                      onQuickFollowUp(action.prompt);
                    }}
                    className="ems-accent-soft rounded-lg px-2.5 py-1 text-[12px] font-medium transition-all hover:brightness-95 active:scale-95"
                  >
                    {action.label}
                  </button>
                ))}
              </motion.div>
            )}

            {isLastAssistant && !disabled && message.content && !message.error && (
              <div className="flex flex-wrap items-center gap-1.5">
                {followUps.map((prompt, idx) => (
                  <motion.button
                    key={`${message.id}-sug-${idx}`}
                    type="button"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 28,
                      delay: 0.05 + idx * 0.045,
                    }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onQuickFollowUp(prompt)}
                    className="ems-glass ems-card-hover group/sug inline-flex items-center gap-1 rounded-xl border border-black/[0.07] px-3 py-1.5 text-[12.5px] font-medium text-[#1E293B] transition-colors hover:text-[var(--ems-accent-text)] dark:border-white/[0.08] dark:text-[#CBD5E1]"
                  >
                    <span>{followUpLabels[idx]}</span>
                    <ArrowUpRight className="h-3 w-3 opacity-55 transition-transform duration-150 group-hover/sug:translate-x-0.5 group-hover/sug:-translate-y-0.5 group-hover/sug:opacity-100" />
                  </motion.button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </motion.article>
  );
});
