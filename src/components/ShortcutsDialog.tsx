import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { APP_NAME, STUDIO_CREDIT } from '../utils/chat';

interface ShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], label: 'Ouvrir la palette de commandes' },
  { keys: ['Ctrl', '/'], label: 'Rechercher dans l’historique' },
  { keys: ['Ctrl', 'B'], label: 'Ouvrir Favoris & Modèles' },
  { keys: ['/'], label: 'Insérer une commande IA rapide' },
  { keys: ['Entrée'], label: 'Envoyer le message' },
  { keys: ['Shift', 'Entrée'], label: 'Aller à la ligne' },
  { keys: ['Ctrl', 'Shift', 'L'], label: 'Basculer clair / sombre' },
  { keys: ['Échap'], label: 'Fermer un panneau ou arrêter l’édition' },
];

export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="shortcuts-title"
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[440px] overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white p-0 text-[#0A0A0A] shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-[3px] dark:border-[#26262A] dark:bg-[#0A0A0B] dark:text-[#F5F5F5]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      >
        <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4 dark:border-[#222226]">
          <h2 id="shortcuts-title" className="font-display text-[17px] font-semibold">
            Raccourcis clavier
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-[#FFFFFF]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="divide-y divide-[#E4E4E7] px-5 py-2 dark:divide-[#222226]">
          {SHORTCUTS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-4 py-3 text-[13.5px]"
            >
              <span className="text-[#27272A] dark:text-[#D4D4D8]">{item.label}</span>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11.5px] font-medium text-[#0A0A0A] dark:border-[#2E2E33] dark:bg-[#141416] dark:text-[#F5F5F5]"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-[#E4E4E7] px-5 py-3.5 text-[12px] text-[#71717A] dark:border-[#222226] dark:text-[#A1A1AA]">
          <span>{APP_NAME} · {STUDIO_CREDIT}</span>
          <button
            type="button"
            onClick={onClose}
            className="ems-flow-btn rounded-lg px-4 py-1.5 text-[13px] font-medium"
          >
            OK
          </button>
        </div>
      </motion.div>
    </dialog>
  );
}
