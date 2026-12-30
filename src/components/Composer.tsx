import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  AudioLines,
  FileText,
  Globe,
  LayoutList,
  Mic,
  MicOff,
  Paperclip,
  Slash,
  Square,
  X,
} from 'lucide-react';
import type {
  ImageAttachment,
  PromptTemplate,
  ResponseFormat,
  SpeedMode,
  TextFileAttachment,
  WebSearchMode,
} from '../types/chat';
import {
  CREATORS,
  RESPONSE_FORMATS,
  SPEED_PRESETS,
  STUDIO_NAME,
  createId,
  filterTemplates,
} from '../utils/chat';
import { isSupportedTextFileName } from '../utils/aiRouter';
import { computeVerifiedHints, detectSlashCommand } from '../utils/aiBoost';
import { extractDocumentText } from '../utils/docExtractor';

const ACCEPTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);
const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_FILES = 3;
const MAX_TEXT_FILE_BYTES = 512 * 1024;
const MAX_DOC_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TEXT_FILE_CHARS = 18000;
const ACCEPTED_FILE_INPUT =
  'image/png,image/jpeg,image/webp,image/gif,.pdf,.epub,.txt,.md,.markdown,.csv,.tsv,.json,.js,.jsx,.ts,.tsx,.py,.html,.htm,.css,.scss,.sql,.yml,.yaml,.xml,.sh,.bash,.env,.log,.java,.c,.cpp,.h,.cs,.go,.rs,.php,.rb,.swift,.kt,.toml,.ini';

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  templates: PromptTemplate[];
  attachments: ImageAttachment[];
  onAddAttachments: (files: ImageAttachment[]) => void;
  onRemoveAttachment: (id: string) => void;
  files: TextFileAttachment[];
  onAddFiles: (files: TextFileAttachment[]) => void;
  onRemoveFile: (id: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  isStreaming: boolean;
  speedMode: SpeedMode;
  onSpeedModeChange: (mode: SpeedMode) => void;
  responseFormat: ResponseFormat;
  onResponseFormatChange: (fmt: ResponseFormat) => void;
  webSearchMode: WebSearchMode;
  onWebSearchModeChange: (mode: WebSearchMode) => void;
  onAttachmentError: (message: string) => void;
  onOpenVoiceModal?: () => void;
  centered?: boolean;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Impossible de lire ce fichier.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => reject(new Error('Impossible de lire ce fichier.'));
    reader.readAsText(file, 'utf-8');
  });
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  try {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  } catch {
    return null;
  }
}

export function Composer({
  value,
  onChange,
  templates,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  files,
  onAddFiles,
  onRemoveFile,
  onSubmit,
  onStop,
  isStreaming,
  speedMode,
  onSpeedModeChange,
  responseFormat,
  onResponseFormatChange,
  webSearchMode,
  onWebSearchModeChange,
  onAttachmentError,
  onOpenVoiceModal,
  centered = false,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showTemplatesManual, setShowTemplatesManual] = useState(false);
  const [showFormatPopover, setShowFormatPopover] = useState(false);
  const [activeTemplateIndex, setActiveTemplateIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);

  const slashQuery =
    value.startsWith('/') && !value.includes('\n') && !value.includes(' ')
      ? value
      : null;
  const templatesOpen = showTemplatesManual || slashQuery !== null;

  const filteredTemplates = useMemo(
    () => (slashQuery !== null ? filterTemplates(templates, slashQuery) : templates),
    [slashQuery, templates]
  );

  const liveMathHints = useMemo(() => computeVerifiedHints(value), [value]);
  const activeSlashCmd = useMemo(() => detectSlashCommand(value), [value]);

  useEffect(() => {
    setActiveTemplateIndex(0);
  }, [filteredTemplates.length, templatesOpen]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, 210);
    el.style.height = `${Math.max(nextHeight, 28)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const applyTemplate = (template: PromptTemplate) => {
    onChange(template.prompt);
    setShowTemplatesManual(false);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    });
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onAttachmentError('La dictée vocale n’est pas prise en charge par ce navigateur.');
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = 'fr-FR';
      recognition.interimResults = false;
      recognition.continuous = false;
      const prefix = value.trim() ? `${value.trim()} ` : '';

      recognition.onresult = (event) => {
        const chunks: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          chunks.push(event.results[i][0].transcript);
        }
        const transcript = chunks.join(' ').trim();
        if (transcript) {
          onChange(`${prefix}${transcript}`);
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        onAttachmentError('Impossible d’activer le microphone. Vérifiez les permissions.');
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      onAttachmentError('Impossible de démarrer la dictée vocale.');
    }
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    let remainingImages = MAX_FILES - attachments.length;
    let remainingTextFiles = MAX_TEXT_FILES - files.length;

    const toAddImages: ImageAttachment[] = [];
    const toAddTextFiles: TextFileAttachment[] = [];

    for (const file of incoming) {
      if (ACCEPTED_MIME_TYPES.has(file.type)) {
        if (remainingImages <= 0) {
          onAttachmentError(`Maximum ${MAX_FILES} images par message.`);
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          onAttachmentError(`"${file.name}" dépasse la limite de 5 Mo.`);
          continue;
        }
        try {
          const data = await readFileAsBase64(file);
          toAddImages.push({
            id: createId('img'),
            name: file.name || 'image',
            mimeType: file.type,
            data,
            sizeBytes: file.size,
          });
          remainingImages -= 1;
        } catch {
          onAttachmentError(`Impossible de charger "${file.name}".`);
        }
        continue;
      }

      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.pdf') || lowerName.endsWith('.epub')) {
        if (remainingTextFiles <= 0) {
          onAttachmentError(`Maximum ${MAX_TEXT_FILES} documents/fichiers par message.`);
          continue;
        }
        if (file.size > MAX_DOC_FILE_BYTES) {
          onAttachmentError(`"${file.name}" dépasse la limite de 10 Mo.`);
          continue;
        }
        try {
          const doc = await extractDocumentText(file);
          toAddTextFiles.push({
            id: createId('doc'),
            name: doc.name.slice(0, 120),
            content: doc.text.slice(0, MAX_TEXT_FILE_CHARS),
            sizeBytes: file.size,
          });
          remainingTextFiles -= 1;
        } catch (err) {
          onAttachmentError(
            err instanceof Error ? err.message : `Impossible de lire "${file.name}".`
          );
        }
        continue;
      }

      if (isSupportedTextFileName(file.name)) {
        if (remainingTextFiles <= 0) {
          onAttachmentError(`Maximum ${MAX_TEXT_FILES} fichiers texte/code par message.`);
          continue;
        }
        if (file.size > MAX_TEXT_FILE_BYTES) {
          onAttachmentError(`"${file.name}" dépasse la limite de 512 Ko.`);
          continue;
        }
        try {
          const rawText = await readFileAsText(file);
          const trimmed = rawText.replace(/\0/g, '').slice(0, MAX_TEXT_FILE_CHARS);
          if (!trimmed.trim()) {
            onAttachmentError(`"${file.name}" est vide.`);
            continue;
          }
          toAddTextFiles.push({
            id: createId('file'),
            name: file.name.slice(0, 120) || 'fichier.txt',
            content: trimmed,
            sizeBytes: file.size,
          });
          remainingTextFiles -= 1;
        } catch {
          onAttachmentError(`Impossible de lire "${file.name}".`);
        }
        continue;
      }

      onAttachmentError(
        'Formats acceptés : images (PNG, JPEG, WebP, GIF), PDF, ePub ou fichiers texte/code (.txt, .md, .csv, .json, .ts, .py…).'
      );
    }

    if (toAddImages.length > 0) {
      onAddAttachments(toAddImages);
    }
    if (toAddTextFiles.length > 0) {
      onAddFiles(toAddTextFiles);
    }
  };

  const canSend =
    !isStreaming && (value.trim().length > 0 || attachments.length > 0 || files.length > 0);
  const speechAvailable = getSpeechRecognitionCtor() !== null;
  const activeFormatObj = RESPONSE_FORMATS.find((f) => f.value === responseFormat);

  const cycleWebSearchMode = () => {
    const next: WebSearchMode =
      webSearchMode === 'auto' ? 'on' : webSearchMode === 'on' ? 'off' : 'auto';
    onWebSearchModeChange(next);
  };

  const webButtonTitle =
    webSearchMode === 'on'
      ? 'Recherche web : Activée (cliquer pour désactiver)'
      : webSearchMode === 'off'
        ? 'Recherche web : Désactivée (cliquer pour Auto)'
        : 'Recherche web : Auto (cliquer pour forcer)';

  const webShortLabel =
    webSearchMode === 'on' ? 'Web' : webSearchMode === 'auto' ? 'Auto' : 'Web';

  return (
    <div
      className={
        centered
          ? 'w-full'
          : 'mx-auto w-full max-w-[820px] px-2.5 pt-1 pb-[max(0.65rem,env(safe-area-inset-bottom))] sm:px-4 md:px-6'
      }
    >
      <div className="relative">
        {/* Format popover */}
        <AnimatePresence>
          {showFormatPopover && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="ems-glass-strong absolute bottom-full left-0 z-30 mb-2.5 w-64 overflow-hidden rounded-2xl border border-black/[0.08] p-1.5 dark:border-white/[0.1]"
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                <span>Format de réponse</span>
                <button
                  type="button"
                  onClick={() => setShowFormatPopover(false)}
                  aria-label="Fermer"
                  className="rounded-md p-0.5 hover:text-[#090B11] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {RESPONSE_FORMATS.map((fmt) => {
                const active = responseFormat === fmt.value;
                return (
                  <button
                    key={fmt.value}
                    type="button"
                    onClick={() => {
                      onResponseFormatChange(fmt.value);
                      setShowFormatPopover(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'ems-accent-soft font-semibold'
                        : 'text-[#090B11] hover:bg-black/[0.04] dark:text-[#F4F6FB] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div>
                      <p className="text-[13px]">{fmt.label}</p>
                      <p className="text-[11px] opacity-75">{fmt.description}</p>
                    </div>
                    {active && <span className="ems-flow-bg h-2 w-2 rounded-full" />}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Slash prompt templates popover */}
        <AnimatePresence>
          {templatesOpen && filteredTemplates.length > 0 && (
            <motion.div
              role="listbox"
              aria-label="Modèles rapides"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="ems-glass-strong absolute right-0 bottom-full left-0 z-30 mb-2.5 overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.1]"
            >
              <div className="flex items-center justify-between border-b border-black/[0.06] px-4 py-2.5 dark:border-white/[0.08]">
                <span className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Commandes IA rapides ({filteredTemplates.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowTemplatesManual(false)}
                  aria-label="Fermer les modèles"
                  className="rounded-md p-0.5 text-[#64748B] hover:text-[#090B11] dark:text-[#94A3B8] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="scroll-slim max-h-[320px] overflow-y-auto p-1.5">
                {filteredTemplates.map((tpl, idx) => {
                  const isActive = idx === activeTemplateIndex;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveTemplateIndex(idx)}
                      onClick={() => applyTemplate(tpl)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'ems-accent-soft text-[#090B11] dark:text-white'
                          : 'text-[#090B11] hover:bg-black/[0.04] dark:text-[#F4F6FB] dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium">{tpl.label}</p>
                        <p className="truncate text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                          {tpl.description}
                        </p>
                      </div>
                      <span className="ems-accent-text shrink-0 font-mono text-[11.5px] font-semibold">
                        {tpl.command}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Rotating Conic Beam Flow Shell */}
        <div
          data-streaming={isStreaming ? 'true' : 'false'}
          className={`ems-deck-shell ${
            isDragging ? 'ring-2 ring-[var(--ems-accent-ring)]' : ''
          }`}
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDragging) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void processFiles(e.dataTransfer.files);
            }}
            className="ems-composer-inner px-3.5 pt-3.5 pb-2.5 sm:px-4 sm:pt-4 sm:pb-2.5"
          >
            <AnimatePresence initial={false}>
              {(attachments.length > 0 || files.length > 0) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.16 }}
                  className="mb-2.5 flex flex-wrap items-center gap-2 overflow-hidden px-0.5 pt-1"
                >
                  {attachments.map((att) => (
                    <motion.div
                      key={att.id}
                      layout
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                      className="group relative"
                    >
                      <img
                        src={`data:${att.mimeType};base64,${att.data}`}
                        alt={att.name}
                        className="h-14 w-14 rounded-xl border border-black/10 object-cover dark:border-white/10"
                      />
                      <button
                        type="button"
                        onClick={() => onRemoveAttachment(att.id)}
                        aria-label={`Retirer l'image "${att.name}"`}
                        className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#090B11] text-white transition-transform hover:scale-110 hover:bg-rose-600 active:scale-95 dark:bg-white dark:text-black"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </motion.div>
                  ))}
                  {files.map((file) => (
                    <motion.div
                      key={file.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                      className="inline-flex max-w-[220px] items-center gap-2 rounded-xl border border-black/10 bg-white/80 px-2.5 py-2 text-[12px] font-medium text-[#090B11] dark:border-white/10 dark:bg-[#0D101B] dark:text-[#F4F6FB]"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#94A3B8]" />
                      <span className="truncate" title={file.name}>
                        {file.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveFile(file.id)}
                        aria-label={`Retirer le fichier "${file.name}"`}
                        className="inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-black/5 hover:text-rose-600 dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-rose-300"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {(activeSlashCmd || liveMathHints.length > 0) && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.14 }}
                  className="mb-1.5 flex flex-wrap items-center gap-2 px-0.5 text-[11.5px]"
                >
                  {activeSlashCmd && (
                    <span className="ems-accent-text inline-flex items-center gap-1 font-semibold">
                      <span className="font-mono">{activeSlashCmd.command.command}</span>
                      <span aria-hidden="true" className="opacity-45">·</span>
                      <span className="font-normal opacity-85">{activeSlashCmd.command.shortTag}</span>
                    </span>
                  )}
                  {liveMathHints.slice(0, 1).map((hint, idx) => (
                    <span
                      key={idx}
                      className="inline-flex max-w-full items-center gap-1 truncate font-mono font-semibold text-emerald-600 dark:text-emerald-300"
                    >
                      <span className="truncate">= {hint.value}</span>
                    </span>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => {
                onChange(e.target.value);
                if (showTemplatesManual && e.target.value !== '') {
                  setShowTemplatesManual(false);
                }
              }}
              onPaste={(e) => {
                const items = Array.from(e.clipboardData.items);
                const imageFiles = items
                  .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
                  .map((item) => item.getAsFile())
                  .filter((f): f is File => f !== null);
                if (imageFiles.length > 0) {
                  e.preventDefault();
                  void processFiles(imageFiles);
                }
              }}
              onKeyDown={(e) => {
                if (templatesOpen && filteredTemplates.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveTemplateIndex((prev) => (prev + 1) % filteredTemplates.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveTemplateIndex(
                      (prev) => (prev - 1 + filteredTemplates.length) % filteredTemplates.length
                    );
                    return;
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setShowTemplatesManual(false);
                    if (slashQuery !== null) onChange('');
                    return;
                  }
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    applyTemplate(filteredTemplates[activeTemplateIndex]);
                    return;
                  }
                }

                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (canSend) onSubmit();
                }
              }}
              rows={centered ? 2 : 1}
              placeholder="Que veux-tu savoir ?"
              aria-label="Votre message"
              className="scroll-slim max-h-[210px] min-h-[28px] w-full resize-none bg-transparent px-1 py-0.5 text-[16px] leading-6 text-[#0A0A0A] placeholder-[#71717A] focus:outline-none sm:text-[15.5px] dark:text-[#F4F4F5] dark:placeholder-[#71717A]"
            />

            <div className="mt-2 flex items-center justify-between gap-1 pt-1.5 sm:gap-1.5">
              <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_FILE_INPUT}
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      void processFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={
                    isStreaming ||
                    (attachments.length >= MAX_FILES && files.length >= MAX_TEXT_FILES)
                  }
                  aria-label="Joindre une image ou un fichier"
                  title="Joindre une image ou un fichier (.txt, .md, .csv, .json, code…)"
                  className="ems-accent-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-all hover:bg-black/[0.05] hover:text-[#090B11] active:scale-95 disabled:opacity-40 sm:h-8.5 sm:w-8.5 dark:text-[#94A3B8] dark:hover:bg-white/[0.08] dark:hover:text-white"
                >
                  <Paperclip className="h-4.5 w-4.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowFormatPopover(false);
                    setShowTemplatesManual((prev) => !prev);
                  }}
                  aria-label="Ouvrir les commandes IA (/)"
                  aria-expanded={templatesOpen}
                  title="10 commandes IA (/)"
                  className={`ems-accent-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all active:scale-95 sm:h-8.5 sm:w-8.5 ${
                    templatesOpen
                      ? 'ems-accent-soft'
                      : 'text-[#64748B] hover:bg-black/[0.05] hover:text-[#090B11] dark:text-[#94A3B8] dark:hover:bg-white/[0.08] dark:hover:text-white'
                  }`}
                >
                  <Slash className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowTemplatesManual(false);
                    setShowFormatPopover((prev) => !prev);
                  }}
                  aria-label="Format de réponse"
                  aria-expanded={showFormatPopover}
                  title={`Format : ${activeFormatObj?.label ?? 'Libre'}`}
                  className={`ems-accent-ring hidden h-8.5 shrink-0 items-center gap-1 rounded-lg px-2 text-[12px] font-medium transition-all active:scale-95 sm:inline-flex ${
                    responseFormat !== 'default' || showFormatPopover
                      ? 'ems-accent-soft'
                      : 'text-[#64748B] hover:bg-black/[0.05] hover:text-[#090B11] dark:text-[#94A3B8] dark:hover:bg-white/[0.08] dark:hover:text-white'
                  }`}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  <span>{responseFormat === 'default' ? 'Format' : activeFormatObj?.shortLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={cycleWebSearchMode}
                  aria-label={webButtonTitle}
                  aria-pressed={webSearchMode !== 'off'}
                  title={webButtonTitle}
                  data-web-mode={webSearchMode}
                  className={`ems-accent-ring inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-full text-[11.5px] font-medium whitespace-nowrap transition-all active:scale-95 sm:h-8.5 sm:w-auto sm:px-2.5 sm:text-[12px] ${
                    webSearchMode === 'on'
                      ? 'ems-flow-btn font-semibold'
                      : webSearchMode === 'auto'
                        ? 'border border-black/[0.08] bg-black/[0.03] text-[#090B11] hover:bg-black/[0.06] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#E2E8F0] dark:hover:bg-white/[0.09]'
                        : 'text-[#64748B] opacity-55 hover:opacity-100 dark:text-[#94A3B8]'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{webShortLabel}</span>
                </button>

                <div
                  role="group"
                  aria-label="Mode de vitesse"
                  className="ml-0.5 inline-flex shrink-0 items-center rounded-full border border-black/[0.07] bg-black/[0.03] p-0.5 sm:ml-1 dark:border-white/[0.09] dark:bg-black/45"
                >
                  {SPEED_PRESETS.map((preset) => {
                    const active = speedMode === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => onSpeedModeChange(preset.value)}
                        aria-pressed={active}
                        title={preset.description}
                        className={`relative shrink-0 whitespace-nowrap rounded-full px-1.5 py-1 text-[10.5px] font-medium transition-colors sm:px-3 sm:text-[12px] ${
                          active
                            ? 'font-semibold text-[#090B11] dark:text-white'
                            : 'text-[#64748B] hover:text-[#090B11] dark:text-[#8E9BB2] dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="speed-pill"
                            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                            className="absolute inset-0 rounded-full bg-white shadow-xs dark:bg-white/[0.14]"
                          />
                        )}
                        <span className="relative z-10 sm:hidden">{preset.mobileLabel}</span>
                        <span className="relative z-10 hidden sm:inline">{preset.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                {value.length >= 240 && !isStreaming && (
                  <span className="hidden font-mono text-[11px] text-[#64748B] tabular-nums sm:inline dark:text-[#94A3B8]">
                    {value.length}
                  </span>
                )}
                {onOpenVoiceModal && !isStreaming && (
                  <button
                    type="button"
                    onClick={onOpenVoiceModal}
                    aria-label="Ouvrir le mode vocal avec émotions"
                    title="Mode vocal fluide (émotions)"
                    className="ems-accent-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-all hover:bg-black/[0.05] hover:text-[#090B11] active:scale-95 sm:h-8.5 sm:w-8.5 dark:text-[#94A3B8] dark:hover:bg-white/[0.08] dark:hover:text-white"
                  >
                    <AudioLines className="h-4 w-4" />
                  </button>
                )}
                {speechAvailable && !isStreaming && (
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    aria-label={isListening ? 'Arrêter la dictée' : 'Dictée vocale'}
                    aria-pressed={isListening}
                    title={isListening ? 'Arrêter la dictée' : 'Dictée vocale'}
                    className={`ems-accent-ring relative hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all active:scale-95 sm:inline-flex sm:h-8.5 sm:w-8.5 ${
                      isListening
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : 'text-[#64748B] hover:bg-black/[0.05] hover:text-[#090B11] dark:text-[#94A3B8] dark:hover:bg-white/[0.08] dark:hover:text-white'
                    }`}
                  >
                    {isListening && (
                      <span
                        aria-hidden="true"
                        className="voice-pulse pointer-events-none absolute inset-0 rounded-lg border-2 border-rose-500/60"
                      />
                    )}
                    {isListening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {isStreaming ? (
                    <motion.button
                      key="stop-btn"
                      type="button"
                      onClick={onStop}
                      aria-label="Arrêter"
                      title="Arrêter la réponse"
                      initial={{ scale: 0.82, opacity: 0.7 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.82, opacity: 0 }}
                      whileTap={{ scale: 0.9 }}
                      transition={{ duration: 0.14 }}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#090B11] text-white hover:opacity-90 dark:bg-white dark:text-[#030306]"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                    </motion.button>
                  ) : (
                    <motion.button
                      key="send-btn"
                      type="button"
                      onClick={onSubmit}
                      disabled={!canSend}
                      aria-label="Envoyer"
                      title="Envoyer (Entrée)"
                      initial={{ scale: 0.9, opacity: 0.8 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      whileTap={canSend ? { scale: 0.92 } : undefined}
                      transition={{ duration: 0.12 }}
                      className={`inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full transition-colors ${
                        canSend
                          ? 'bg-[#0A0A0A] text-white hover:bg-[#27272A] dark:bg-white dark:text-black dark:hover:bg-[#E4E4E7]'
                          : 'bg-black/[0.08] text-[#A1A1AA] dark:bg-white/[0.1] dark:text-[#52525B]'
                      }`}
                    >
                      <ArrowUp className="h-4.5 w-4.5 stroke-[2.2]" />
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>

      {!centered && (
        <p className="mt-2 text-center text-[11px] text-[#64748B] dark:text-[#64748B]">
          EMS peut faire des erreurs · {STUDIO_NAME} — Par {CREATORS}
        </p>
      )}
    </div>
  );
}
