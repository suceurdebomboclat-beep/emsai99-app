import { memo, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckSquare,
  Code2,
  Dices,
  HelpCircle,
  Scale,
  Table2,
} from 'lucide-react';
import type { AssistantPersona, Conversation } from '../types/chat';
import {
  APP_NAME,
  CREATORS,
  STUDIO_NAME,
  SURPRISE_PROMPTS,
} from '../utils/chat';
import { BrandMark } from './BrandMark';

interface EmptyStateProps {
  composer: ReactNode;
  onSelectPrompt: (prompt: string) => void;
  onFillPrompt: (prompt: string) => void;
  recentConversation?: Conversation | null;
  onResumeConversation?: (id: string) => void;
  persona: AssistantPersona;
  onPersonaChange: (persona: AssistantPersona) => void;
}

const GROK_CHIPS: Array<{
  id: string;
  label: string;
  fill: string;
  Icon: typeof Code2;
}> = [
  { id: 'code', label: 'Code', fill: '/code ', Icon: Code2 },
  { id: 'plan', label: 'Plan', fill: '/plan ', Icon: CheckSquare },
  { id: 'critique', label: 'Analyser', fill: '/critique ', Icon: Scale },
  { id: 'quiz', label: 'Quiz', fill: '/quiz ', Icon: HelpCircle },
  { id: 'table', label: 'Tableau', fill: '/table ', Icon: Table2 },
];

export const EmptyState = memo(function EmptyState({
  composer,
  onFillPrompt,
  recentConversation,
  onResumeConversation,
}: EmptyStateProps) {
  const [surpriseIdx, setSurpriseIdx] = useState(0);

  const handleSurprise = () => {
    const prompt = SURPRISE_PROMPTS[surpriseIdx % SURPRISE_PROMPTS.length];
    setSurpriseIdx((prev) => prev + 1);
    onFillPrompt(prompt);
  };

  return (
    <motion.section
      key="empty-state"
      aria-label="Accueil EMS"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ duration: 0.2 }}
      className="relative mx-auto flex min-h-full w-full max-w-[780px] flex-col items-center justify-center px-3 pt-4 pb-12 sm:px-5"
    >
      {/* Clean understated Grok-style centered wordmark */}
      <div className="mb-6 flex items-center gap-2.5 sm:mb-7">
        <BrandMark size="lg" />
        <h1 className="text-[32px] font-semibold tracking-[-0.04em] text-[#0A0A0A] sm:text-[38px] dark:text-white">
          {APP_NAME}
        </h1>
      </div>

      {/* Centered matte pill composer */}
      <div className="w-full max-w-[720px]">{composer}</div>

      {/* Single quiet horizontal row of hairline action pills (authentic Grok feel) */}
      <div className="mt-4 flex w-full max-w-[720px] flex-wrap items-center justify-center gap-2">
        {GROK_CHIPS.map(({ id, label, fill, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onFillPrompt(fill)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-full border border-black/[0.1] bg-transparent px-3.5 text-[12.5px] font-medium text-[#3F3F46] whitespace-nowrap transition-colors hover:border-black/[0.2] hover:bg-black/[0.04] hover:text-[#0A0A0A] dark:border-white/[0.12] dark:text-[#D4D4D8] dark:hover:border-white/[0.24] dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 opacity-75" />
            <span>{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={handleSurprise}
          className="inline-flex h-8.5 items-center gap-1.5 rounded-full border border-black/[0.1] bg-transparent px-3.5 text-[12.5px] font-medium text-[#3F3F46] whitespace-nowrap transition-colors hover:border-black/[0.2] hover:bg-black/[0.04] hover:text-[#0A0A0A] dark:border-white/[0.12] dark:text-[#D4D4D8] dark:hover:border-white/[0.24] dark:hover:bg-white/[0.06] dark:hover:text-white"
        >
          <Dices className="h-3.5 w-3.5 shrink-0 opacity-75" />
          <span>Idée</span>
        </button>
      </div>

      {recentConversation && onResumeConversation && recentConversation.messages.length > 0 && (
        <button
          type="button"
          onClick={() => onResumeConversation(recentConversation.id)}
          className="group mt-6 inline-flex max-w-full items-center gap-2 rounded-full border border-black/[0.08] px-3.5 py-1.5 text-[12px] text-[#71717A] transition-colors hover:border-black/[0.2] hover:text-[#0A0A0A] dark:border-white/[0.08] dark:text-[#A1A1AA] dark:hover:border-white/[0.2] dark:hover:text-white"
        >
          <span className="truncate">
            Reprendre :{' '}
            <span className="font-medium text-[#0A0A0A] dark:text-white">
              {recentConversation.title}
            </span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>
      )}

      {/* Quiet bottom credit */}
      <p className="pointer-events-none fixed bottom-3 left-1/2 hidden -translate-x-1/2 text-[11px] text-[#71717A]/80 md:block dark:text-[#52525B]">
        {STUDIO_NAME} · Par {CREATORS}
      </p>
    </motion.section>
  );
});
