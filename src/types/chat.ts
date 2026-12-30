import type { AssistantPersona, PromptIntent } from '../utils/aiRouter';

export type MessageRole = 'user' | 'assistant';

export type ChatStyle = 'balanced' | 'concise' | 'detailed' | 'technical' | 'creative';

export type ThinkingLevel = 'minimal' | 'low' | 'medium';

export type SpeedMode = 'turbo' | 'balanced' | 'deep';

export type ThemeMode = 'light' | 'dark';

export type FlowAccent = 'mono' | 'cobalt' | 'solar' | 'emerald' | 'crimson';

export type ResponseFormat = 'default' | 'bullets' | 'table' | 'steps' | 'code';

export type PlanTier = 'free' | 'pro' | 'ultra';

export interface PlanStatus {
  plan: PlanTier;
  unlocked: boolean;
  expiresAt: number | null;
  daysRemaining: number;
}

export type ModelTier = 'standard' | 'pro' | 'ultra';

export type WebSearchMode = 'auto' | 'on' | 'off';

export type LiveToolTag =
  | 'web'
  | 'weather'
  | 'finance'
  | 'url'
  | 'file'
  | 'plugin'
  | 'agents'
  | 'image'
  | 'offline'
  | 'doc'
  | 'creative'
  | 'syntax'
  | 'calc'
  | 'quiz'
  | 'plan'
  | 'debate';

export type EmotionTag =
  | 'enthousiaste'
  | 'curieux'
  | 'calme'
  | 'urgent'
  | 'frustré'
  | 'réfléchi'
  | 'créatif';

export type MemoryCategory = 'identite' | 'preferences' | 'projets' | 'technique' | 'autre';

export interface MemoryItem {
  id: string;
  text: string;
  category: MemoryCategory;
  pinned?: boolean;
  createdAt: number;
}

export type BuiltinPluginId =
  | 'weather'
  | 'finance'
  | 'crypto'
  | 'web_news'
  | 'wikipedia'
  | 'duckduckgo'
  | 'url_reader'
  | 'file_reader'
  | 'syntax_guard'
  | 'pdf_epub'
  | 'math_engine'
  | 'svg_studio';

export interface CustomPlugin {
  id: string;
  name: string;
  trigger: string;
  description: string;
  instruction: string;
  enabled: boolean;
}

export interface MultiAgentStep {
  agent: string;
  role: string;
  status: 'pending' | 'running' | 'done' | 'error';
  output: string;
  durationMs?: number;
}

export type StudioTab =
  | 'overview50'
  | 'agents'
  | 'sandbox'
  | 'plugins'
  | 'docs'
  | 'creative'
  | 'image'
  | 'stats'
  | 'sync'
  | 'api'
  | 'offline';

export interface ChatSource {
  url: string;
  title?: string;
}

export interface ImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  data: string; // base64 without data: prefix
  sizeBytes: number;
}

export interface TextFileAttachment {
  id: string;
  name: string;
  content: string;
  sizeBytes: number;
}

export interface GeneratedMedia {
  mimeType: string;
  dataUrl: string;
  prompt: string;
  isFallbackSvg?: boolean;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  attachments?: ImageAttachment[];
  files?: TextFileAttachment[];
  generatedMedia?: GeneratedMedia;
  error?: string;
  ttftMs?: number;
  durationMs?: number;
  intent?: PromptIntent;
  modelTier?: ModelTier;
  emotion?: EmotionTag;
  thoughtSummary?: string;
  agentSteps?: MultiAgentStep[];
  sources?: ChatSource[];
  usedWebSearch?: boolean;
  liveTools?: LiveToolTag[];
  suggestions?: string[];
  bookmarked?: boolean;
  offlineGenerated?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  messages: ChatMessage[];
}

export interface ChatPreferences {
  style: ChatStyle;
  thinkingLevel: ThinkingLevel;
  speedMode: SpeedMode;
  persona: AssistantPersona;
  responseFormat: ResponseFormat;
  accent: FlowAccent;
  modelTier: ModelTier;
  webSearchMode: WebSearchMode;
  customInstruction: string;
  memoryFacts: string[];
  autoPolish: boolean;
  offlineOnly: boolean;
  creativeBoost: boolean;
  multiAgentDefault: boolean;
  enabledPlugins: BuiltinPluginId[];
  customPlugins: CustomPlugin[];
}

export interface PromptTemplate {
  id: string;
  command: string;
  label: string;
  description: string;
  prompt: string;
  custom?: boolean;
}

export interface ApiKeyInfo {
  id: string;
  name: string;
  prefix: string;
  createdAt: number;
  lastUsedAt?: number;
}

export type { AssistantPersona, PromptIntent };
