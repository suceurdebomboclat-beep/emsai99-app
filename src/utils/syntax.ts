export type SyntaxTokenType =
  | 'plain'
  | 'comment'
  | 'string'
  | 'keyword'
  | 'number'
  | 'type'
  | 'punct';

export interface SyntaxToken {
  type: SyntaxTokenType;
  value: string;
}

const JS_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
  'do', 'switch', 'case', 'break', 'continue', 'import', 'export', 'from',
  'default', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'new',
  'class', 'extends', 'implements', 'interface', 'type', 'enum', 'true',
  'false', 'null', 'undefined', 'this', 'super', 'typeof', 'instanceof',
  'in', 'of', 'void', 'readonly', 'private', 'public', 'protected',
]);

const PY_KEYWORDS = new Set([
  'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'break',
  'continue', 'import', 'from', 'as', 'try', 'except', 'finally', 'raise',
  'with', 'yield', 'lambda', 'pass', 'and', 'or', 'not', 'in', 'is', 'None',
  'True', 'False', 'async', 'await',
]);

const SH_KEYWORDS = new Set([
  'if', 'then', 'else', 'elif', 'fi', 'for', 'do', 'done', 'while', 'case',
  'esac', 'export', 'echo', 'cd', 'ls', 'cp', 'mv', 'rm', 'mkdir', 'curl',
  'npm', 'npx', 'node', 'git', 'cat', 'grep', 'return', 'exit',
]);

function getKeywordSet(language: string): Set<string> {
  const norm = language.trim().toLowerCase();
  if (norm === 'py' || norm === 'python') return PY_KEYWORDS;
  if (norm === 'sh' || norm === 'bash' || norm === 'zsh' || norm === 'shell') return SH_KEYWORDS;
  return JS_KEYWORDS;
}

export function tokenizeCodeLine(line: string, language = ''): SyntaxToken[] {
  const norm = language.trim().toLowerCase();
  const isPython = norm === 'py' || norm === 'python';
  const isShell = norm === 'sh' || norm === 'bash' || norm === 'zsh' || norm === 'shell';
  const isJson = norm === 'json';
  const keywords = getKeywordSet(norm);

  const tokens: SyntaxToken[] = [];
  let i = 0;

  const push = (type: SyntaxTokenType, value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === type) {
      prev.value += value;
    } else {
      tokens.push({ type, value });
    }
  };

  while (i < line.length) {
    const ch = line[i];

    // Single-line comments (// or # for python/shell)
    if (!isJson && ch === '/' && line[i + 1] === '/') {
      push('comment', line.slice(i));
      break;
    }
    if ((isPython || isShell) && ch === '#') {
      push('comment', line.slice(i));
      break;
    }

    // Strings: "...", '...', `...`
    if (ch === '"' || ch === "'" || (!isJson && ch === '`')) {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\' && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      push('string', line.slice(i, j));
      i = j;
      continue;
    }

    // Numbers
    if (/\d/.test(ch) && (i === 0 || !/[A-Za-z_$]/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < line.length && /[\d._xXa-fA-F]/.test(line[j])) j += 1;
      push('number', line.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / keywords / PascalCase types
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_$]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      if (isJson) {
        if (word === 'true' || word === 'false' || word === 'null') {
          push('keyword', word);
        } else {
          push('plain', word);
        }
      } else if (keywords.has(word)) {
        push('keyword', word);
      } else if (/^[A-Z][A-Za-z0-9]*$/.test(word) && word.length > 1) {
        push('type', word);
      } else {
        push('plain', word);
      }
      i = j;
      continue;
    }

    // Punctuation
    if (/[{}()[\];:,.=+\-*/<>!&|?@]/.test(ch)) {
      push('punct', ch);
      i += 1;
      continue;
    }

    push('plain', ch);
    i += 1;
  }

  return tokens;
}

export function tokenizeCode(code: string, language = ''): SyntaxToken[][] {
  return code.split('\n').map((line) => tokenizeCodeLine(line, language));
}
