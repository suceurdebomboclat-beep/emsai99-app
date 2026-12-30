import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, RotateCcw, Trophy, X } from 'lucide-react';
import type { QuizQuestion } from '../utils/aiBoost';

interface InteractiveQuizProps {
  questions: QuizQuestion[];
}

export function InteractiveQuiz({ questions }: InteractiveQuizProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.answer ? acc + 1 : acc),
    0
  );
  const progressPct = Math.round((answeredCount / questions.length) * 100);
  const finished = answeredCount === questions.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="ems-glass my-3.5 space-y-3 rounded-2xl border border-black/[0.07] p-3.5 sm:p-4 dark:border-white/[0.1]"
    >
      <div className="space-y-2 border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#090B11] dark:text-white">
            <span className="ems-accent-soft inline-flex h-7 w-7 items-center justify-center rounded-lg">
              <Trophy className="h-3.5 w-3.5" />
            </span>
            <span>Quiz interactif</span>
            <span aria-hidden="true" className="opacity-35">·</span>
            <span className="font-mono text-[12px] font-normal text-[#64748B] tabular-nums dark:text-[#94A3B8]">
              {answeredCount}/{questions.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="ems-accent-text font-mono text-[12px] font-semibold tabular-nums">
              Score {correctCount}/{questions.length}
            </span>
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={() => setAnswers({})}
                aria-label="Recommencer le quiz"
                className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-[#64748B] transition-colors hover:bg-black/[0.05] hover:text-[#090B11] dark:text-[#94A3B8] dark:hover:bg-white/[0.08] dark:hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">Refaire</span>
              </button>
            )}
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
          <motion.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="ems-flow-bg h-full rounded-full"
          />
        </div>
      </div>

      <div className="space-y-3">
        {questions.map((item, qIdx) => {
          const picked = answers[qIdx];
          const isAnswered = picked !== undefined;
          return (
            <motion.div
              key={qIdx}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: qIdx * 0.04 }}
              className="rounded-xl border border-black/[0.06] bg-white/75 p-3 dark:border-white/[0.08] dark:bg-[#0D101B]/75"
            >
              <p className="mb-2.5 text-[13.5px] font-semibold leading-snug text-[#090B11] dark:text-[#F4F6FB]">
                <span className="ems-accent-text mr-1.5 font-mono">
                  {qIdx + 1}.
                </span>
                {item.q}
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {item.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isCorrect = item.answer === optIdx;
                  let cls =
                    'border-black/[0.07] bg-black/[0.02] text-[#1E293B] hover:border-[var(--ems-accent-border)] hover:bg-[var(--ems-accent-soft)] dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-[#E2E8F0] dark:hover:border-[var(--ems-accent-border)] dark:hover:bg-[var(--ems-accent-soft)]';
                  let shakeClass = '';
                  if (isAnswered) {
                    if (isCorrect) {
                      cls =
                        'border-emerald-500/60 bg-emerald-500/14 text-emerald-800 dark:border-emerald-400/50 dark:bg-emerald-500/18 dark:text-emerald-200';
                    } else if (isPicked) {
                      cls =
                        'border-rose-500/60 bg-rose-500/14 text-rose-800 dark:border-rose-400/50 dark:bg-rose-500/18 dark:text-rose-200';
                      shakeClass = 'ems-shake';
                    } else {
                      cls =
                        'border-black/[0.04] bg-transparent text-[#64748B] opacity-55 dark:border-white/[0.05] dark:text-[#64748B]';
                    }
                  }
                  return (
                    <motion.button
                      key={optIdx}
                      type="button"
                      disabled={isAnswered}
                      whileTap={!isAnswered ? { scale: 0.97 } : undefined}
                      onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[12.5px] font-medium transition-colors ${cls} ${shakeClass} ${
                        !isAnswered ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span className="min-w-0 flex-1 break-words">{opt}</span>
                      {isAnswered && isCorrect && (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {isAnswered && isPicked && !isCorrect && (
                        <X className="h-3.5 w-3.5 shrink-0" />
                      )}
                    </motion.button>
                  );
                })}
              </div>
              {isAnswered && item.explain && (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 rounded-lg bg-black/[0.03] px-2.5 py-1.5 text-[12px] leading-relaxed text-[#475569] dark:bg-white/[0.05] dark:text-[#94A3B8]"
                >
                  {item.explain}
                </motion.p>
              )}
            </motion.div>
          );
        })}
      </div>

      {finished && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className="ems-accent-border flex items-center justify-between gap-3 rounded-xl border bg-[var(--ems-accent-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[#090B11] dark:text-white"
        >
          <span>
            {correctCount === questions.length
              ? 'Score parfait ! Excellent travail.'
              : correctCount >= Math.ceil(questions.length * 0.7)
                ? 'Très bon score ! Presque parfait.'
                : 'Bon entraînement, retente pour améliorer ton score.'}
          </span>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="ems-flow-btn shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-semibold"
          >
            Rejouer
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}
