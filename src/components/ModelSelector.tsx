import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Lock } from 'lucide-react';
import type { ModelTier, PlanTier } from '../types/chat';
import { MODEL_PRESETS, hasTierAccess } from '../utils/chat';

interface ModelSelectorProps {
  modelTier: ModelTier;
  plan: PlanTier;
  onSelectModel: (tier: ModelTier) => void;
  onOpenPricing: () => void;
}

export function ModelSelector({
  modelTier,
  plan,
  onSelectModel,
  onOpenPricing,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = MODEL_PRESETS.find((m) => m.value === modelTier) ?? MODEL_PRESETS[0];
  const isUltra = plan === 'ultra';

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative min-w-0 max-w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Choisir le modèle EMS"
        className="inline-flex h-8.5 max-w-full items-center gap-1.5 rounded-full border border-transparent px-2.5 text-[14px] font-semibold text-[#0A0A0A] whitespace-nowrap transition-colors hover:bg-black/[0.05] dark:text-white dark:hover:bg-white/[0.08]"
      >
        <span className="truncate">EMS {current.shortLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#71717A] transition-transform duration-150 dark:text-[#A1A1AA] ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label="Modèles EMS"
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute top-full left-0 z-50 mt-1.5 w-[min(18.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-black/[0.1] bg-white p-1.5 shadow-xl dark:border-[#27272A] dark:bg-[#111113]"
          >
            {MODEL_PRESETS.map((preset) => {
              const locked = !hasTierAccess(plan, preset.requiresTier);
              const active = modelTier === preset.value && !locked;

              return (
                <button
                  key={preset.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    if (locked) {
                      onOpenPricing();
                    } else {
                      onSelectModel(preset.value);
                    }
                  }}
                  className={`flex w-full items-start justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-black/[0.05] dark:bg-white/[0.08]'
                      : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13.5px] font-medium text-[#0A0A0A] dark:text-white">
                        {preset.label}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none ${
                          preset.requiresTier === 'ultra' && !locked
                            ? 'bg-[#0A0A0A] text-white dark:bg-white dark:text-black'
                            : 'bg-black/[0.06] text-[#52525B] dark:bg-white/[0.1] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-[#71717A] dark:text-[#8E8E93]">
                      {preset.description}
                    </p>
                  </div>
                  <div className="mt-0.5 shrink-0">
                    {locked ? (
                      <Lock className="h-3.5 w-3.5 text-[#71717A]" />
                    ) : active ? (
                      <Check className="h-4 w-4 text-[#0A0A0A] dark:text-white" />
                    ) : null}
                  </div>
                </button>
              );
            })}

            {!isUltra && (
              <div className="mt-1 border-t border-black/[0.06] pt-1.5 dark:border-[#27272A]">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenPricing();
                  }}
                  className="flex h-8.5 w-full items-center justify-center rounded-full bg-[#0A0A0A] text-[12px] font-medium text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-black dark:hover:bg-[#E4E4E7]"
                >
                  {plan === 'pro'
                    ? 'Passer à Ultra · 7,99 € / 3 mois'
                    : 'Pro 4,99 € · Ultra 7,99 € / 3 mois'}
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
