// Automatic syntax checker & French typography polish (pure client/server safe, zero eval)

export interface SyntaxIssue {
  line?: number;
  message: string;
  severity: 'error' | 'warning';
}

export function lintCodeBlock(code: string, language: string): SyntaxIssue[] {
  const norm = language.trim().toLowerCase();
  const issues: SyntaxIssue[] = [];
  if (!code.trim()) return issues;

  // Strict JSON validation
  if (norm === 'json') {
    try {
      JSON.parse(code);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'JSON invalide.';
      issues.push({ message: msg, severity: 'error' });
    }
    return issues;
  }

  // Bracket/paren/brace balance check for code languages
  const checkable = new Set([
    'js', 'javascript', 'jsx', 'ts', 'typescript', 'tsx', 'mjs', 'cjs',
    'css', 'scss', 'py', 'python', 'java', 'c', 'cpp', 'cs', 'go', 'rust', 'rs', 'php', 'sql',
  ]);
  if (!checkable.has(norm)) return issues;

  const isPy = norm === 'py' || norm === 'python';
  const stack: Array<{ ch: string; line: number }> = [];
  const openers: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closers: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

  let line = 1;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const next = code[i + 1];

    if (ch === '\n') {
      line += 1;
      inLineComment = false;
      continue;
    }

    if (inLineComment) continue;
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 1;
      }
      continue;
    }

    if (inSingle) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === '`') inTemplate = false;
      continue;
    }

    if (isPy && ch === '#') { inLineComment = true; continue; }
    if (!isPy && ch === '/' && next === '/') { inLineComment = true; i += 1; continue; }
    if (!isPy && ch === '/' && next === '*') { inBlockComment = true; i += 1; continue; }

    if (ch === "'") { inSingle = true; continue; }
    if (ch === '"') { inDouble = true; continue; }
    if (!isPy && ch === '`') { inTemplate = true; continue; }

    if (openers[ch]) {
      stack.push({ ch, line });
    } else if (closers[ch]) {
      const top = stack.pop();
      if (!top) {
        issues.push({ line, message: `« ${ch} » inattendu sans ouverture.`, severity: 'error' });
      } else if (openers[top.ch] !== ch) {
        issues.push({
          line,
          message: `« ${ch} » ferme « ${top.ch} » ouvert ligne ${top.line}.`,
          severity: 'error',
        });
      }
    }
  }

  if (inBlockComment) {
    issues.push({ message: 'Commentaire /* non fermé.', severity: 'error' });
  }
  if (inSingle || inDouble || inTemplate) {
    issues.push({ message: 'Chaîne de caractères non fermée.', severity: 'error' });
  }
  for (const unclosed of stack.slice(0, 3)) {
    issues.push({
      line: unclosed.line,
      message: `« ${unclosed.ch} » non fermé (ligne ${unclosed.line}).`,
      severity: 'error',
    });
  }

  // Helpful JS/TS warning checks
  if (/^(js|javascript|jsx|ts|typescript|tsx)$/.test(norm)) {
    if (/\bconsole\.log\(/g.test(code) && issues.length === 0) {
      // ignore benign console.log; check assignment inside if()
    }
    const ifAssign = code.match(/\bif\s*\(\s*[A-Za-z_$][\w$]*\s*=\s*[^=][^)]*\)/);
    if (ifAssign) {
      issues.push({
        message: 'Affectation « = » détectée dans un if() — vérifie si tu voulais « === ».',
        severity: 'warning',
      });
    }
  }

  return issues.slice(0, 4);
}

/**
 * Normalizes French spacing and punctuation in prose while preserving fenced & inline code blocks.
 */
export function polishFrenchTypography(markdown: string): string {
  if (!markdown) return markdown;
  const parts = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // leave code untouched
      return part
        .replace(/ {2,}/g, ' ')
        .replace(/([A-Za-zÀ-ÿ0-9)])[ \t]*([!?;:])(?=\s|$)/g, '$1\u00A0$2')
        .replace(/\(\s+/g, '(')
        .replace(/\s+\)/g, ')')
        .replace(/\n{4,}/g, '\n\n\n');
    })
    .join('');
}
