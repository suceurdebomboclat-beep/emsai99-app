import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInlineMarkdown, parseMarkdownBlocks, sanitizeUrl } from './markdown';

test('sanitizeUrl allows only http and https protocols', () => {
  assert.equal(sanitizeUrl('https://example.com/test'), 'https://example.com/test');
  assert.equal(sanitizeUrl('http://example.org'), 'http://example.org/');
  assert.equal(sanitizeUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeUrl('not a url'), null);
});

test('parseInlineMarkdown handles bold, italic, code, and safe/unsafe links', () => {
  const tokens = parseInlineMarkdown(
    'Un **texte** avec *italique*, `const x = 1`, [sûr](https://example.com) et [bloqué](javascript:alert(1)).'
  );
  assert.ok(tokens.some((t) => t.type === 'bold'));
  assert.ok(tokens.some((t) => t.type === 'italic'));
  assert.ok(tokens.some((t) => t.type === 'code' && t.value === 'const x = 1'));
  assert.ok(tokens.some((t) => t.type === 'link' && t.href === 'https://example.com/'));
  assert.ok(!tokens.some((t) => t.type === 'link' && t.href.startsWith('javascript:')));
});

test('parseMarkdownBlocks parses headings, code blocks, lists, quotes, and tables', () => {
  const md = [
    '# Titre principal',
    '',
    'Paragraphe d’intro.',
    '',
    '```ts',
    'export const ok = true;',
    '```',
    '',
    '- Premier point',
    '- Deuxième point',
    '',
    '> Une citation utile',
    '',
    '| Nom | Valeur |',
    '| --- | --- |',
    '| Alpha | 10 |',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'code');
  if (blocks[2].type === 'code') {
    assert.equal(blocks[2].language, 'ts');
    assert.equal(blocks[2].code, 'export const ok = true;');
  }
  assert.equal(blocks[3].type, 'ul');
  assert.equal(blocks[4].type, 'blockquote');
  assert.equal(blocks[5].type, 'table');
});

test('parseMarkdownBlocks preserves start number for split ordered lists', () => {
  const md = [
    '1. Première étape',
    '',
    'Détail intermédiaire',
    '',
    '2. Deuxième étape',
    '',
    '3. Troisième étape',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  const ols = blocks.filter((b) => b.type === 'ol');
  assert.equal(ols.length, 3);
  assert.equal(ols[0].start, 1);
  assert.equal(ols[1].start, 2);
  assert.equal(ols[2].start, 3);
});

