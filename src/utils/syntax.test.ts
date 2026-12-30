import test from 'node:test';
import assert from 'node:assert/strict';
import { tokenizeCodeLine } from './syntax';

test('tokenizeCodeLine highlights TS keywords, types, strings, numbers, and comments', () => {
  const tokens = tokenizeCodeLine('const count: number = 42; // ok', 'ts');
  assert.ok(tokens.some((t) => t.type === 'keyword' && t.value === 'const'));
  assert.ok(tokens.some((t) => t.type === 'number' && t.value === '42'));
  assert.ok(tokens.some((t) => t.type === 'comment' && t.value === '// ok'));
});

test('tokenizeCodeLine handles Python comments and keywords', () => {
  const tokens = tokenizeCodeLine('def greet(name): # hello', 'python');
  assert.ok(tokens.some((t) => t.type === 'keyword' && t.value === 'def'));
  assert.ok(tokens.some((t) => t.type === 'comment' && t.value === '# hello'));
});

test('tokenizeCodeLine preserves escaped quotes inside strings', () => {
  const tokens = tokenizeCodeLine('const s = "a\\"b";', 'js');
  const str = tokens.find((t) => t.type === 'string');
  assert.equal(str?.value, '"a\\"b"');
});

test('tokenizeCodeLine reconstructs original text losslessly', () => {
  const sample = 'export function MapItem(x: User): string { return "hi"; }';
  const tokens = tokenizeCodeLine(sample, 'tsx');
  assert.equal(tokens.map((t) => t.value).join(''), sample);
});
