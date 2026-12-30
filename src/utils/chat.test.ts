import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROMPT_TEMPLATES,
  buildApiMessagesPayload,
  countConversationWords,
  escapeHtml,
  filterConversations,
  filterTemplates,
  formatConversationAsHtml,
  formatConversationAsMarkdown,
  formatConversationAsPlainText,
  generateTitleFromMessage,
  getCodeFileExtension,
  groupConversationsByDate,
  sanitizeFilename,
  stripMarkdownForSpeech,
  truncateMessagesForEdit,
} from './chat';
import type { ChatMessage, Conversation } from '../types/chat';

function makeMsg(id: string, role: 'user' | 'assistant', content: string, createdAt = 1000): ChatMessage {
  return { id, role, content, createdAt };
}

test('generateTitleFromMessage trims and truncates cleanly', () => {
  assert.equal(generateTitleFromMessage('   '), 'Nouvelle session');
  assert.equal(generateTitleFromMessage('Bonjour EMS'), 'Bonjour EMS');
  const long = 'Explique-moi en détail la différence entre les processus synchrones et asynchrones en JavaScript';
  const title = generateTitleFromMessage(long);
  assert.ok(title.endsWith('…'));
  assert.ok(title.length <= 47);
});

test('filterConversations searches titles and message contents', () => {
  const convs: Conversation[] = [
    {
      id: '1',
      title: 'Recette pâtes',
      createdAt: 1,
      updatedAt: 2,
      messages: [makeMsg('m1', 'user', 'Carbonara sans crème')],
    },
    {
      id: '2',
      title: 'Code TypeScript',
      createdAt: 1,
      updatedAt: 3,
      messages: [makeMsg('m2', 'assistant', 'Utilise une interface stricte')],
    },
  ];
  assert.equal(filterConversations(convs, 'carbonara').length, 1);
  assert.equal(filterConversations(convs, 'interface').length, 1);
  assert.equal(filterConversations(convs, 'inexistant').length, 0);
});

test('groupConversationsByDate places pinned sessions first', () => {
  const now = new Date('2026-05-10T12:00:00Z').getTime();
  const convs: Conversation[] = [
    {
      id: 'today',
      title: 'Aujourd’hui',
      createdAt: now,
      updatedAt: now - 1000,
      messages: [],
    },
    {
      id: 'pinned',
      title: 'Projet important',
      createdAt: now - 10 * 86_400_000,
      updatedAt: now - 10 * 86_400_000,
      pinned: true,
      messages: [],
    },
  ];
  const groups = groupConversationsByDate(convs, now);
  assert.equal(groups[0].label, 'Épinglées');
  assert.equal(groups[0].items[0].id, 'pinned');
  assert.equal(groups[1].label, 'Aujourd’hui');
});

test('filterTemplates matches commands and labels', () => {
  assert.equal(filterTemplates(PROMPT_TEMPLATES, '').length, PROMPT_TEMPLATES.length);
  assert.equal(filterTemplates(PROMPT_TEMPLATES, '/code')[0].id, 'code');
  assert.equal(filterTemplates(PROMPT_TEMPLATES, 'zzzzz').length, 0);
  assert.ok(filterTemplates(PROMPT_TEMPLATES, 'orthographe').length >= 1);
});

test('formatConversationAsMarkdown credits EMS and Ems Studio’s', () => {
  const conv: Conversation = {
    id: '1',
    title: 'Test export',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    messages: [makeMsg('m1', 'user', 'Salut'), makeMsg('m2', 'assistant', 'Bonjour !')],
  };
  const md = formatConversationAsMarkdown(conv);
  assert.ok(md.includes('EMS'));
  assert.ok(md.includes("Ems Studio's"));
  assert.ok(md.includes('Enes Akbulut et Emir'));
  assert.equal(sanitizeFilename('Idée géniale : v1!'), 'idee-geniale-v1');
});

test('formatConversationAsPlainText skips empty messages', () => {
  const conv: Conversation = {
    id: '1',
    title: 'Texte',
    createdAt: 1,
    updatedAt: 1,
    messages: [
      makeMsg('m1', 'user', 'Question'),
      makeMsg('m2', 'assistant', ''),
      makeMsg('m3', 'assistant', 'Réponse'),
    ],
  };
  const text = formatConversationAsPlainText(conv);
  assert.ok(text.includes('Vous :\nQuestion'));
  assert.ok(text.includes('EMS :\nRéponse'));
});

test('buildApiMessagesPayload respects maxMessages cap and strips older images', () => {
  const msgs: ChatMessage[] = Array.from({ length: 20 }, (_, i) => ({
    id: `m${i}`,
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: `msg ${i}`,
    createdAt: i,
    attachments:
      i % 2 === 0
        ? [{ id: `a${i}`, name: 'img.png', mimeType: 'image/png', data: 'AAAA', sizeBytes: 4 }]
        : undefined,
  }));
  const payload = buildApiMessagesPayload(msgs, 14);
  assert.equal(payload.length, 14);
  const withAttachments = payload.filter((m) => m.attachments && m.attachments.length > 0);
  assert.equal(withAttachments.length, 1);
  assert.equal(withAttachments[0].content, 'msg 18');
});

test('truncateMessagesForEdit keeps messages before target and replaces content', () => {
  const msgs = [
    makeMsg('1', 'user', 'Premier'),
    makeMsg('2', 'assistant', 'Réponse 1'),
    makeMsg('3', 'user', 'Deuxième'),
    makeMsg('4', 'assistant', 'Réponse 2'),
  ];
  const updated = truncateMessagesForEdit(msgs, '3', '  Nouveau texte  ');
  assert.equal(updated.length, 3);
  assert.equal(updated[2].content, 'Nouveau texte');
});

test('stripMarkdownForSpeech removes code fences and markdown syntax', () => {
  const cleaned = stripMarkdownForSpeech(
    '## Titre\nVoici un **test** avec `const x = 1` et [un lien](https://example.com).\n```ts\nconst y = 2;\n```'
  );
  assert.ok(cleaned.includes('Titre'));
  assert.ok(cleaned.includes('test'));
  assert.ok(cleaned.includes('bloc de code'));
  assert.ok(!cleaned.includes('```'));
  assert.ok(!cleaned.includes('https://example.com'));
});

test('escapeHtml and formatConversationAsHtml safely escape HTML tags', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  const conv: Conversation = {
    id: 'h1',
    title: '<b>Test</b>',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    messages: [makeMsg('m1', 'user', '<img src=x onerror=alert(1)>')],
  };
  const html = formatConversationAsHtml(conv);
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;b&gt;Test&lt;/b&gt;'));
});

test('getCodeFileExtension maps common languages cleanly', () => {
  assert.equal(getCodeFileExtension('typescript'), 'ts');
  assert.equal(getCodeFileExtension('python'), 'py');
  assert.equal(getCodeFileExtension('HTML'), 'html');
  assert.equal(getCodeFileExtension('svg'), 'svg');
  assert.equal(getCodeFileExtension('unknownlang'), 'txt');
});

test('countConversationWords sums non-empty words accurately', () => {
  const conv: Conversation = {
    id: 'w1',
    title: 'Mots',
    createdAt: 1,
    updatedAt: 1,
    messages: [
      makeMsg('m1', 'user', 'Bonjour tout le monde'),
      makeMsg('m2', 'assistant', 'Salut !'),
      makeMsg('m3', 'assistant', '   '),
    ],
  };
  assert.equal(countConversationWords(conv), 6);
  assert.equal(countConversationWords(null), 0);
});

