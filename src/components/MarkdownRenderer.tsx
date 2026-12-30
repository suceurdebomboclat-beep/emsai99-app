import { memo, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Download, Eye, Play, WrapText, X, AlertTriangle } from 'lucide-react';
import {
  parseMarkdownBlocks,
  type InlineToken,
  type MarkdownBlock,
} from '../utils/markdown';
import { getCodeFileExtension } from '../utils/chat';
import { tokenizeCode, type SyntaxTokenType } from '../utils/syntax';
import { lintCodeBlock } from '../utils/syntaxGuard';
import { parseQuizJson } from '../utils/aiBoost';
import { InteractiveQuiz } from './InteractiveQuiz';

const TOKEN_CLASSES: Record<SyntaxTokenType, string> = {
  plain: 'text-[#0A0A0A] dark:text-[#EDEDEE]',
  comment: 'italic text-[#64748B] dark:text-[#7888A1]',
  string: 'text-[#047857] dark:text-[#5EEAD4]',
  keyword: 'font-medium text-[#1D4ED8] dark:text-[#93C5FD]',
  number: 'text-[#C2410C] dark:text-[#FDBA74]',
  type: 'text-[#B91C1C] dark:text-[#FDA4AF]',
  punct: 'text-[#71717A] dark:text-[#94A3B8]',
};

function canPreviewLanguage(language: string): boolean {
  const norm = language.trim().toLowerCase();
  return norm === 'html' || norm === 'htm' || norm === 'svg' || norm === 'csv' || norm === 'tsv';
}

function isTabularLanguage(language: string): boolean {
  const norm = language.trim().toLowerCase();
  return norm === 'csv' || norm === 'tsv';
}

function parseDelimitedRows(raw: string, language: string): string[][] {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .slice(0, 200);
  if (lines.length === 0) return [];
  const norm = language.trim().toLowerCase();
  const sample = lines[0];
  let delimiter = ',';
  if (norm === 'tsv' || sample.includes('\t')) {
    delimiter = '\t';
  } else {
    const semiCount = (sample.match(/;/g) ?? []).length;
    const commaCount = (sample.match(/,/g) ?? []).length;
    if (semiCount > commaCount) delimiter = ';';
  }

  return lines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

function canRunInSandbox(language: string): boolean {
  const norm = language.trim().toLowerCase();
  return (
    norm === 'html' ||
    norm === 'htm' ||
    norm === 'svg' ||
    norm === 'js' ||
    norm === 'javascript' ||
    norm === 'mjs'
  );
}

function CodeBlock({
  language,
  code,
  onRunInSandbox,
}: {
  language: string;
  code: string;
  onRunInSandbox?: (code: string, language: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [wrapped, setWrapped] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showIssues, setShowIssues] = useState(false);

  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOpen]);

  const lines = useMemo(() => tokenizeCode(code, language), [code, language]);
  const syntaxIssues = useMemo(() => lintCodeBlock(code, language), [code, language]);
  const previewable = canPreviewLanguage(language);
  const runnable = canRunInSandbox(language) && Boolean(onRunInSandbox);
  const tabular = isTabularLanguage(language);
  const csvRows = useMemo(
    () => (previewOpen && tabular ? parseDelimitedRows(code, language) : []),
    [code, language, previewOpen, tabular]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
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

  const handleDownload = () => {
    const ext = getCodeFileExtension(language);
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ems-snippet.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const previewDoc = useMemo(() => {
    if (!previewOpen || tabular) return '';
    const norm = language.trim().toLowerCase();
    if (norm === 'svg') {
      return `<!doctype html><html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#0f172a;color:#fff">${code}</body></html>`;
    }
    return code;
  }, [code, language, previewOpen, tabular]);

  return (
    <>
      <div className="my-4 overflow-hidden rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] text-[#0A0A0A] shadow-[0_2px_10px_rgba(13,21,38,0.03)] dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-[#EDEDEE] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#EAEAEF] px-3.5 py-2 dark:border-[#222226] dark:bg-[#141416]">
          <div className="flex items-center gap-2 font-mono text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
            <span className="h-2 w-2 rounded-full ems-flow-bg" aria-hidden="true" />
            <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
              {language || 'code'}
            </span>
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <span className="tabular-nums">
              {lines.length} ligne{lines.length > 1 ? 's' : ''}
            </span>
            {syntaxIssues.length > 0 && (
              <button
                type="button"
                onClick={() => setShowIssues((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300"
                title="Voir les alertes syntaxiques"
              >
                <AlertTriangle className="h-3 w-3" />
                <span>{syntaxIssues.length}</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            {runnable && (
              <button
                type="button"
                onClick={() => onRunInSandbox?.(code, language)}
                aria-label="Exécuter dans le labo sandbox"
                title="Exécuter dans le labo isolé"
                className="ems-accent-soft inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-all duration-150 hover:brightness-95 active:scale-[0.96] whitespace-nowrap shrink-0"
              >
                <Play className="h-3 w-3 fill-current" />
                <span className="hidden sm:inline">Exécuter</span>
              </button>
            )}
            {previewable && (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                aria-label={tabular ? 'Voir en tableau' : 'Aperçu en direct'}
                title={tabular ? 'Ouvrir le tableau interactif' : 'Ouvrir l’aperçu en direct'}
                className="ems-accent-soft inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-all duration-150 hover:brightness-95 active:scale-[0.96] whitespace-nowrap shrink-0"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{tabular ? 'Tableau' : 'Aperçu'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              aria-label="Télécharger ce fichier"
              title={`Télécharger (.${getCodeFileExtension(language)})`}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#71717A] transition-all duration-150 hover:bg-[#E4E4E7] hover:text-[#0A0A0A] active:scale-[0.96] dark:text-[#A1A1AA] dark:hover:bg-[#27272A] dark:hover:text-[#FFFFFF] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Fichier</span>
            </button>
            <button
              type="button"
              onClick={() => setWrapped((prev) => !prev)}
              aria-pressed={wrapped}
              aria-label="Retour à la ligne automatique"
              title="Retour à la ligne"
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-all duration-150 active:scale-[0.96] whitespace-nowrap shrink-0 ${
                wrapped
                  ? 'ems-accent-soft'
                  : 'text-[#71717A] hover:bg-[#E4E4E7] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#27272A] dark:hover:text-[#FFFFFF]'
              }`}
            >
              <WrapText className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ligne</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copier le code"
              className="ems-accent-ring inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#71717A] transition-all duration-150 hover:bg-[#E4E4E7] hover:text-[#0A0A0A] active:scale-[0.96] dark:text-[#A1A1AA] dark:hover:bg-[#27272A] dark:hover:text-[#FFFFFF] whitespace-nowrap shrink-0"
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
          </div>
        </div>
        {showIssues && syntaxIssues.length > 0 && (
          <div className="border-b border-amber-500/20 bg-amber-500/10 px-3.5 py-2 text-[12px] text-amber-800 dark:text-amber-200">
            <ul className="space-y-0.5">
              {syntaxIssues.map((iss, idx) => (
                <li key={idx}>
                  {iss.line ? `Ligne ${iss.line} : ` : ''}
                  {iss.message}
                </li>
              ))}
            </ul>
          </div>
        )}
        <pre
          className={`scroll-slim p-4 font-mono text-[13.5px] leading-[1.65] ${
            wrapped ? 'whitespace-pre-wrap break-words' : 'overflow-x-auto whitespace-pre'
          }`}
        >
          <code>
            {lines.map((lineTokens, lineIdx) => (
              <span key={lineIdx} className="block min-h-[1.2em]">
                {lineTokens.length === 0 ? (
                  '\n'
                ) : (
                  lineTokens.map((tok, tokIdx) => (
                    <span key={tokIdx} className={TOKEN_CLASSES[tok.type]}>
                      {tok.value}
                    </span>
                  ))
                )}
              </span>
            ))}
          </code>
        </pre>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {previewOpen && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setPreviewOpen(false)}
                  className="fixed inset-0 bg-black/60 backdrop-blur-[3px]"
                  aria-hidden="true"
                />
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Aperçu en direct"
                  initial={{ opacity: 0, scale: 0.94, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="relative z-10 flex h-[82vh] w-full max-w-[960px] flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#26262A] dark:bg-[#0A0A0B]"
                >
                  <div className="flex items-center justify-between border-b border-[#E4E4E7] px-4 py-3 dark:border-[#26262A]">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full ems-flow-bg" />
                      <span className="font-display text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        Aperçu live · {language.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleDownload}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E4E4E7] px-3 text-xs font-medium text-[#27272A] hover:bg-[#F4F4F5] dark:border-[#26262A] dark:text-[#D4D4D8] dark:hover:bg-[#1C1C1F]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Télécharger</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewOpen(false)}
                        aria-label="Fermer l’aperçu"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
                      >
                        <X className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>
                  {tabular ? (
                    <div className="scroll-slim flex-1 overflow-auto bg-white p-4 dark:bg-[#000000]">
                      {csvRows.length === 0 ? (
                        <p className="text-sm text-[#71717A] dark:text-[#A1A1AA]">
                          Aucune ligne exploitable dans ce tableau.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-[#E4E4E7] dark:border-[#26262A]">
                          <table className="w-full border-collapse text-left text-[13.5px]">
                            <thead className="bg-[#F4F4F5] dark:bg-[#141416]">
                              <tr>
                                {csvRows[0].map((header, hIdx) => (
                                  <th
                                    key={`csv-th-${hIdx}`}
                                    className="border-b border-[#E4E4E7] px-3.5 py-2.5 font-semibold text-[#0A0A0A] whitespace-nowrap dark:border-[#26262A] dark:text-[#F5F5F5]"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E4E4E7] dark:divide-[#1F1F23]">
                              {csvRows.slice(1).map((row, rIdx) => (
                                <tr
                                  key={`csv-tr-${rIdx}`}
                                  className="hover:bg-[#FAFAFA] dark:hover:bg-[#0D0D0F]"
                                >
                                  {csvRows[0].map((_, cIdx) => (
                                    <td
                                      key={`csv-td-${rIdx}-${cIdx}`}
                                      className="px-3.5 py-2 text-[#0A0A0A] whitespace-nowrap dark:text-[#EDEDEE]"
                                    >
                                      {row[cIdx] ?? ''}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ) : (
                    <iframe
                      title="Aperçu du code EMS"
                      sandbox="allow-scripts"
                      srcDoc={previewDoc}
                      className="flex-1 bg-white"
                    />
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

function renderInline(tokens: InlineToken[], keyPrefix: string) {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text':
        return <span key={key}>{token.value}</span>;
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-[#0A0A0A] dark:text-white">
            {renderInline(token.children, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {renderInline(token.children, key)}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            className="ems-accent-text rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[0.86em] dark:border-[#26262A] dark:bg-[#18181B]"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="ems-accent-text font-medium underline underline-offset-2 opacity-90 transition-opacity hover:opacity-100"
          >
            {token.label}
          </a>
        );
    }
  });
}

function renderChecklistText(tokens: InlineToken[]): { checked: boolean; children: InlineToken[] } | null {
  if (tokens.length === 0) return null;
  const first = tokens[0];
  if (first.type !== 'text') return null;
  const match = first.value.match(/^\[([ xX])\]\s*/);
  if (!match) return null;
  const checked = match[1].toLowerCase() === 'x';
  const restText = first.value.slice(match[0].length);
  const nextChildren: InlineToken[] = restText
    ? [{ type: 'text', value: restText }, ...tokens.slice(1)]
    : tokens.slice(1);
  return { checked, children: nextChildren };
}

function renderBlock(
  block: MarkdownBlock,
  key: string,
  checklistCounter: { current: number },
  onRunInSandbox?: (code: string, language: string) => void,
  onToggleChecklistItem?: (index: number) => void
) {
  switch (block.type) {
    case 'heading': {
      if (block.level === 1) {
        return (
          <h1
            key={key}
            className="font-display mt-5 mb-2.5 text-xl font-semibold tracking-tight text-[#0A0A0A] first:mt-0 dark:text-[#F5F5F5]"
          >
            {renderInline(block.children, key)}
          </h1>
        );
      }
      if (block.level === 2) {
        return (
          <h2
            key={key}
            className="font-display mt-4.5 mb-2 text-lg font-semibold tracking-tight text-[#0A0A0A] first:mt-0 dark:text-[#F5F5F5]"
          >
            {renderInline(block.children, key)}
          </h2>
        );
      }
      return (
        <h3
          key={key}
          className="font-display mt-4 mb-1.5 text-[15.5px] font-semibold text-[#0A0A0A] first:mt-0 dark:text-[#F5F5F5]"
        >
          {renderInline(block.children, key)}
        </h3>
      );
    }
    case 'paragraph':
      return (
        <p key={key} className="my-2.5 whitespace-pre-wrap first:mt-0 last:mb-0">
          {renderInline(block.children, key)}
        </p>
      );
    case 'code': {
      if (block.language.trim().toLowerCase() === 'ems-quiz') {
        const quizQuestions = parseQuizJson(block.code);
        if (quizQuestions) {
          return <InteractiveQuiz key={key} questions={quizQuestions} />;
        }
      }
      return (
        <CodeBlock
          key={key}
          language={block.language}
          code={block.code}
          onRunInSandbox={onRunInSandbox}
        />
      );
    }
    case 'ul': {
      const hasCheck = block.items.some((item) => renderChecklistText(item) !== null);
      if (hasCheck) {
        return (
          <ul key={key} className="my-2.5 space-y-1.5 pl-0 list-none">
            {block.items.map((item, idx) => {
              const checkItem = renderChecklistText(item);
              if (!checkItem) {
                return (
                  <li key={`${key}-li-${idx}`} className="pl-6">
                    {renderInline(item, `${key}-li-${idx}`)}
                  </li>
                );
              }
              const itemIndex = checklistCounter.current++;
              return (
                <li key={`${key}-chk-${idx}`} className="flex items-start gap-2.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checkItem.checked}
                    onClick={() => onToggleChecklistItem?.(itemIndex)}
                    className={`mt-1 inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-all active:scale-90 ${
                      checkItem.checked
                        ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-[#A1A1AA] bg-transparent hover:border-[#0A0A0A] dark:border-[#52525B] dark:hover:border-white'
                    }`}
                  >
                    {checkItem.checked && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>
                  <span
                    className={`min-w-0 flex-1 ${
                      checkItem.checked ? 'line-through opacity-55' : ''
                    }`}
                  >
                    {renderInline(checkItem.children, `${key}-chk-${idx}`)}
                  </span>
                </li>
              );
            })}
          </ul>
        );
      }
      return (
        <ul key={key} className="my-2.5 list-disc space-y-1.5 pl-5">
          {block.items.map((item, idx) => (
            <li key={`${key}-li-${idx}`} className="ems-marker pl-0.5">
              {renderInline(item, `${key}-li-${idx}`)}
            </li>
          ))}
        </ul>
      );
    }
    case 'ol':
      return (
        <ol
          key={key}
          start={block.start > 1 ? block.start : undefined}
          className="my-2.5 list-decimal space-y-1.5 pl-5 tabular-nums"
        >
          {block.items.map((item, idx) => (
            <li key={`${key}-li-${idx}`} className="marker:font-semibold marker:text-[#71717A] dark:marker:text-[#A1A1AA] pl-0.5">
              {renderInline(item, `${key}-li-${idx}`)}
            </li>
          ))}
        </ol>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-3 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-4 py-3 text-[#27272A] dark:border-[#26262A] dark:bg-[#111113] dark:text-[#D4D4D8]"
        >
          {block.children.map((child, idx) =>
            renderBlock(child, `${key}-q-${idx}`, checklistCounter, onRunInSandbox, onToggleChecklistItem)
          )}
        </blockquote>
      );
    case 'table':
      return (
        <div
          key={key}
          className="scroll-slim my-3.5 overflow-x-auto rounded-2xl border border-[#E4E4E7] dark:border-[#26262A]"
        >
          <table className="w-full border-collapse text-left text-[14px]">
            <thead className="bg-[#F4F4F5] dark:bg-[#141416]">
              <tr>
                {block.headers.map((header, idx) => (
                  <th
                    key={`${key}-th-${idx}`}
                    className="border-b border-[#E4E4E7] px-4 py-2.5 font-semibold text-[#0A0A0A] dark:border-[#26262A] dark:text-[#F5F5F5]"
                  >
                    {renderInline(header, `${key}-th-${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white dark:divide-[#1F1F23] dark:bg-[#0D0D0F]">
              {block.rows.map((row, rIdx) => (
                <tr key={`${key}-tr-${rIdx}`}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={`${key}-td-${rIdx}-${cIdx}`}
                      className="px-4 py-2.5 text-[#0A0A0A] dark:text-[#EDEDEE]"
                    >
                      {renderInline(cell, `${key}-td-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'hr':
      return (
        <hr
          key={key}
          className="my-4 border-t border-[#E4E4E7] dark:border-[#26262A]"
        />
      );
  }
}

export const MarkdownRenderer = memo(function MarkdownRenderer({
  content,
  onRunInSandbox,
  onToggleChecklistItem,
}: {
  content: string;
  onRunInSandbox?: (code: string, language: string) => void;
  onToggleChecklistItem?: (index: number) => void;
}) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);
  const checklistCounter = { current: 0 };
  return (
    <div className="text-[15.5px] leading-[1.7] text-[#0A0A0A] dark:text-[#EDEDEE] break-words">
      {blocks.map((block, idx) =>
        renderBlock(block, `b-${idx}`, checklistCounter, onRunInSandbox, onToggleChecklistItem)
      )}
    </div>
  );
});
