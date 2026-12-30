import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Crown,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { PlanTier } from '../types/chat';
import {
  APP_NAME,
  PRO_PRICE_LABEL,
  STUDIO_NAME,
  ULTRA_PRICE_LABEL,
  formatRemainingDays,
  hasTierAccess,
} from '../utils/chat';

interface PricingModalProps {
  open: boolean;
  plan: PlanTier;
  daysRemaining?: number;
  expiresAt?: number | null;
  onClose: () => void;
  onRedeemCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onResetPlan: () => Promise<void>;
}

const FREE_FEATURES = [
  'Messages illimités sans restriction',
  'EMS Standard — rapide et fluide',
  'Analyse d’images & commandes /slash de base',
  'Mémoire locale persistante (50 faits)',
  'Aperçu HTML en direct & favoris',
];

const PRO_FEATURES = [
  'Tout ce qui est inclus dans Gratuit',
  'Modèle EMS Pro (code, maths, rédaction)',
  'Analyse PDF / ePub & fichiers avancés',
  'Correcteur syntaxique automatique',
  'Plugins Studio, Labo de code & export .md/.html',
  'Valable 3 mois (90 jours) sauvegardés',
];

const ULTRA_FEATURES = [
  'Tout ce qui est inclus dans EMS Pro',
  'Modèle EMS Ultra (double vérification experte)',
  'Multi-Agents en parallèle (3 spécialistes)',
  'Génération d’images natives & mode créatif boosté',
  'Mémoire longue étendue : 100 faits (×2)',
  'Valable 3 mois (90 jours) sauvegardés',
];

export function PricingModal({
  open,
  plan,
  daysRemaining = 0,
  expiresAt = null,
  onClose,
  onRedeemCode,
  onResetPlan,
}: PricingModalProps) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [resetting, setResetting] = useState(false);

  const isFree = plan === 'free';
  const isProExact = plan === 'pro';
  const isUltra = plan === 'ultra';
  const hasAnyPaid = !isFree;
  const expiryLabel =
    expiresAt && daysRemaining > 0
      ? `Actif · ${formatRemainingDays(daysRemaining)}`
      : 'Actif';

  useEffect(() => {
    if (!open) {
      setCode('');
      setError(null);
      setJustUnlocked(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    const result = await onRedeemCode(trimmed);
    setSubmitting(false);
    if (result.ok) {
      setCode('');
      setJustUnlocked(true);
    } else {
      setError(result.error ?? 'Code invalide.');
    }
  };

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    await onResetPlan();
    setResetting(false);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pricing-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-[3px]"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="scroll-slim relative z-10 max-h-[92vh] w-full max-w-[960px] overflow-y-auto rounded-3xl border border-black/[0.1] bg-white p-4 text-[#0A0A0A] shadow-2xl sm:p-6 dark:border-[#27272A] dark:bg-[#0A0A0B] dark:text-[#F4F4F5]"
          >
            {/* Header */}
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] px-2.5 py-0.5 text-[11px] font-medium tracking-wide uppercase text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]">
                  <Sparkles className="h-3 w-3" />
                  <span>Forfaits {APP_NAME} · 3 mois</span>
                </div>
                <h2
                  id="pricing-modal-title"
                  className="font-display text-xl font-bold tracking-tight sm:text-2xl"
                >
                  {isUltra
                    ? 'EMS Ultra est activé'
                    : isProExact
                      ? 'EMS Pro est activé'
                      : 'Choisis ta puissance pour 3 mois'}
                </h2>
                <p className="mt-1 text-[12.5px] text-[#64748B] sm:text-[13px] dark:text-[#94A3B8]">
                  {hasAnyPaid
                    ? `${expiryLabel} — ton accès et toute ta mémoire restent enregistrés quand tu quittes et reviens.`
                    : 'Trois offres séparées, toutes à vitesse éclair. Gratuit sans limite, Pro et Ultra valables 90 jours (3 mois).'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-black/[0.06] hover:text-[#090B11] dark:text-[#94A3B8] dark:hover:bg-white/[0.1] dark:hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {justUnlocked && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 flex items-center gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-[13px] font-medium text-emerald-700 dark:text-emerald-300"
              >
                <ShieldCheck className="h-4.5 w-4.5 shrink-0" />
                <span>
                  Code validé ! EMS Ultra (et EMS Pro) sont activés pour 90 jours et enregistrés durablement.
                </span>
              </motion.div>
            )}

            {/* 3-tier Plans grid */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-3.5">
              {/* Free Tier */}
              <div
                className={`flex flex-col rounded-2xl border p-4 transition-all ${
                  isFree
                    ? 'border-black/[0.2] bg-black/[0.03] dark:border-white/[0.25] dark:bg-white/[0.04]'
                    : 'border-black/[0.08] bg-white/50 dark:border-white/[0.08] dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" />
                    <h3 className="font-display text-[17px] font-bold">Gratuit</h3>
                  </div>
                  {isFree && (
                    <span className="rounded-full bg-black/[0.08] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E293B] dark:bg-white/[0.14] dark:text-[#F4F6FB]">
                      Actuel
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold tracking-tight tabular-nums">
                    0 €
                  </span>
                  <span className="text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
                    pour toujours
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                  Illimité pour tous les usages du quotidien.
                </p>

                <ul className="mt-3.5 flex-1 space-y-2 text-[12.5px] text-[#27272A] dark:text-[#D4D4D8]">
                  {FREE_FEATURES.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#52525B] dark:text-[#A1A1AA]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4">
                  {isFree ? (
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-9.5 w-full rounded-full border border-black/[0.12] bg-white text-[13px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#F4F4F5] dark:border-[#27272A] dark:bg-[#18181B] dark:text-white dark:hover:bg-[#27272A]"
                    >
                      Continuer en Gratuit
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleReset()}
                      disabled={resetting}
                      className="h-9.5 w-full rounded-full border border-black/[0.1] bg-transparent text-[12.5px] font-medium text-[#71717A] transition-colors hover:bg-black/[0.05] hover:text-[#0A0A0A] disabled:opacity-50 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:bg-[#18181B] dark:hover:text-white"
                    >
                      {resetting ? 'Changement…' : 'Revenir en Gratuit'}
                    </button>
                  )}
                </div>
              </div>

              {/* Pro Tier */}
              <div
                className={`flex flex-col rounded-2xl border p-4 transition-colors ${
                  isProExact
                    ? 'border-[#0A0A0A] bg-[#F4F4F5] dark:border-white/40 dark:bg-[#141416]'
                    : 'border-black/[0.1] bg-white dark:border-[#27272A] dark:bg-[#111113]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#52525B] dark:text-[#D4D4D8]" />
                    <h3 className="text-[17px] font-semibold">EMS Pro</h3>
                  </div>
                  <span className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-[#27272A] dark:bg-white/[0.08] dark:text-[#E4E4E7]">
                    {isProExact ? 'Actif' : hasTierAccess(plan, 'pro') ? 'Inclus' : 'Créateurs'}
                  </span>
                </div>

                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    4,99 €
                  </span>
                  <span className="text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
                    / 3 mois
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                  Code, maths, rédaction &amp; outils Studio avancés.
                </p>

                <ul className="mt-3.5 flex-1 space-y-2 text-[12.5px] text-[#27272A] dark:text-[#D4D4D8]">
                  {PRO_FEATURES.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#52525B] dark:text-[#A1A1AA]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4">
                  {hasTierAccess(plan, 'pro') ? (
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-9.5 w-full rounded-full border border-black/[0.14] bg-[#0A0A0A] text-[13px] font-medium text-white transition-colors hover:bg-[#27272A] dark:border-white/[0.18] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
                    >
                      Utiliser EMS Pro
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex h-9.5 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-full border border-black/[0.1] bg-black/[0.04] px-2 text-[12px] font-medium whitespace-nowrap text-[#52525B] dark:border-[#27272A] dark:bg-[#18181B] dark:text-[#A1A1AA]"
                    >
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>Bientôt · {PRO_PRICE_LABEL}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Ultra Tier (Strictly separated flagship — clean stark Grok contrast) */}
              <div className="flex flex-col rounded-2xl border border-[#0A0A0A] bg-[#0A0A0A] p-4 text-white dark:border-white/30 dark:bg-[#141416]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Crown className="h-4 w-4 text-white" />
                    <h3 className="text-[17px] font-semibold">EMS Ultra</h3>
                  </div>
                  <span className="rounded-full bg-white text-[11px] font-semibold px-2.5 py-0.5 text-black">
                    {isUltra ? 'Actif' : 'Puissance max'}
                  </span>
                </div>

                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    7,99 €
                  </span>
                  <span className="text-[12.5px] text-white/65">/ 3 mois</span>
                </div>
                <p className="mt-0.5 text-[12px] text-white/75">
                  Raisonnement expert, Multi-Agents &amp; mémoire ×2.
                </p>

                <ul className="mt-3.5 flex-1 space-y-2 text-[12.5px] text-white/90">
                  {ULTRA_FEATURES.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4">
                  {isUltra ? (
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-9.5 w-full rounded-full bg-white text-[13px] font-semibold text-black transition-colors hover:bg-[#E4E4E7]"
                    >
                      Utiliser EMS Ultra
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex h-9.5 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-full bg-white/14 px-2 text-[12px] font-medium whitespace-nowrap text-white/90"
                    >
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>Bientôt · {ULTRA_PRICE_LABEL}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Promo code activation section */}
            {!isUltra && (
              <div className="mt-4 rounded-2xl border border-black/[0.08] bg-[#F4F4F5] p-3.5 dark:border-[#27272A] dark:bg-[#111113]">
                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2">
                  <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#27272A] dark:text-[#E4E4E7]">
                    <KeyRound className="h-3.5 w-3.5 text-[#52525B] dark:text-[#A1A1AA]" />
                    <span>Tu as un code d’accès ?</span>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Saisis ton code ici…"
                      autoComplete="off"
                      spellCheck={false}
                      className="h-9.5 min-w-0 flex-1 rounded-full border border-black/[0.12] bg-white px-4 text-[13.5px] text-[#0A0A0A] placeholder-[#71717A] focus:border-[#0A0A0A] focus:outline-none dark:border-[#27272A] dark:bg-[#000000] dark:text-white dark:placeholder-[#71717A] dark:focus:border-white/40"
                    />
                    <button
                      type="submit"
                      disabled={!code.trim() || submitting}
                      className="ems-flow-btn h-9.5 shrink-0 rounded-full px-5 text-[13px] font-semibold disabled:opacity-45"
                    >
                      {submitting ? 'Vérification…' : 'Activer'}
                    </button>
                  </div>
                  {error && (
                    <p className="text-[12.5px] font-medium text-rose-600 dark:text-rose-400">
                      {error}
                    </p>
                  )}
                  <p className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA]">
                    Astuce : tu peux aussi écrire ton code directement dans le chat · sauvegarde persistante 90 jours · {STUDIO_NAME}.
                  </p>
                </form>
              </div>
            )}

            {hasAnyPaid && (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-2.5 text-[12px] text-emerald-700 dark:text-emerald-300">
                <span className="flex items-center gap-2 font-medium">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    Accès sauvegardé de façon persistante — tu le conserves en quittant et en revenant.
                  </span>
                </span>
                <span className="font-mono font-semibold tabular-nums">{expiryLabel}</span>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
