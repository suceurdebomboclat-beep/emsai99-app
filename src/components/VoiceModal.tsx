import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic, MicOff, Send, Volume2, VolumeX, X } from 'lucide-react';
import type { EmotionTag } from '../types/chat';
import { detectVoiceEmotion } from '../utils/aiRouter';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface VoiceModalProps {
  open: boolean;
  onClose: () => void;
  onSendTranscript: (text: string, emotion: EmotionTag, autoSpeak: boolean) => void;
  onInsertTranscript: (text: string) => void;
}

const EMOTION_META: Record<EmotionTag, { label: string; tone: string }> = {
  enthousiaste: { label: 'Enthousiaste', tone: 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
  curieux: { label: 'Curieux', tone: 'text-sky-600 dark:text-sky-400 border-sky-500/30 bg-sky-500/10' },
  calme: { label: 'Calme', tone: 'text-[#52525B] dark:text-[#D4D4D8] border-[#E4E4E7] dark:border-[#27272A] bg-[#F4F4F5] dark:bg-[#18181B]' },
  urgent: { label: 'Urgent', tone: 'text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10' },
  frustré: { label: 'Frustré', tone: 'text-rose-600 dark:text-rose-400 border-rose-500/30 bg-rose-500/10' },
  réfléchi: { label: 'Réfléchi', tone: 'text-indigo-600 dark:text-indigo-300 border-indigo-500/30 bg-indigo-500/10' },
  créatif: { label: 'Créatif', tone: 'text-fuchsia-600 dark:text-fuchsia-300 border-fuchsia-500/30 bg-fuchsia-500/10' },
};

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  try {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  } catch {
    return null;
  }
}

export function VoiceModal({
  open,
  onClose,
  onSendTranscript,
  onInsertTranscript,
}: VoiceModalProps) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechSupported = getSpeechCtor() !== null;
  const emotion: EmotionTag = detectVoiceEmotion(transcript);
  const emotionMeta = EMOTION_META[emotion];

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
    setListening(false);
  };

  const startListening = () => {
    setErrorMsg(null);
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setErrorMsg('La reconnaissance vocale n’est pas disponible sur ce navigateur. Tu peux taper ton message ci-dessous.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'fr-FR';
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          parts.push(event.results[i][0].transcript);
        }
        setTranscript(parts.join(' ').replace(/\s+/g, ' ').trim());
      };
      rec.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setErrorMsg('Accès au microphone refusé. Autorise le micro dans ton navigateur.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setErrorMsg('Impossible de capturer la voix. Réessaie.');
        }
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setErrorMsg('Impossible de démarrer le microphone.');
    }
  };

  useEffect(() => {
    if (!open) {
      stopListening();
      setTranscript('');
      setErrorMsg(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopListening();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopListening();
    };
  }, [open, onClose]);

  const handleSend = () => {
    const cleaned = transcript.trim();
    if (!cleaned) return;
    stopListening();
    onSendTranscript(cleaned, emotion, autoSpeak);
    onClose();
  };

  const handleInsert = () => {
    const cleaned = transcript.trim();
    if (!cleaned) return;
    stopListening();
    onInsertTranscript(cleaned);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              stopListening();
              onClose();
            }}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="voice-modal-title"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full max-w-[460px] overflow-hidden rounded-3xl border border-[#E4E4E7] bg-white p-6 text-[#0A0A0A] shadow-2xl dark:border-[#26262A] dark:bg-[#050506] dark:text-[#F5F5F5]"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="voice-modal-title" className="font-display text-lg font-semibold">
                  Mode Vocal EMS
                </h2>
                <p className="text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
                  Dictée fluide avec détection d’émotion en direct
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  onClose();
                }}
                aria-label="Fermer le mode vocal"
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0A] dark:text-[#A1A1AA] dark:hover:bg-[#1C1C1F] dark:hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Waveform & mic button */}
            <div className="my-7 flex flex-col items-center gap-5">
              <div className="flex h-16 items-center justify-center gap-1.5" aria-hidden="true">
                {Array.from({ length: 11 }).map((_, idx) => {
                  const baseHeight = [18, 28, 38, 24, 52, 60, 46, 30, 40, 24, 18][idx];
                  return (
                    <motion.span
                      key={idx}
                      className={`w-1.5 rounded-full ${
                        listening ? 'ems-flow-bg' : 'bg-[#D4D4D8] dark:bg-[#27272A]'
                      }`}
                      animate={
                        listening
                          ? { height: [14, baseHeight, 18, Math.max(20, baseHeight * 0.72), 14] }
                          : { height: 10 }
                      }
                      transition={
                        listening
                          ? {
                              duration: 0.9 + (idx % 4) * 0.14,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: idx * 0.05,
                            }
                          : { duration: 0.25 }
                      }
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                aria-label={listening ? 'Mettre en pause le micro' : 'Démarrer le micro'}
                className={`relative inline-flex h-16 w-16 items-center justify-center rounded-full transition-transform active:scale-95 ${
                  listening
                    ? 'bg-rose-600 text-white shadow-[0_0_32px_rgba(225,29,72,0.4)]'
                    : 'ems-flow-btn shadow-lg'
                }`}
              >
                {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
              </button>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-[12.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  {listening ? 'Écoute en cours…' : speechSupported ? 'Appuie pour parler' : 'Mode texte'}
                </span>
                <span
                  data-testid="voice-emotion-badge"
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${emotionMeta.tone}`}
                >
                  Ton : {emotionMeta.label}
                </span>
              </div>
            </div>

            {errorMsg && (
              <p className="mb-3 rounded-xl border border-rose-500/25 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700 dark:border-rose-400/30 dark:bg-rose-950/40 dark:text-rose-200">
                {errorMsg}
              </p>
            )}

            <textarea
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Ta phrase apparaîtra ici en temps réel (tu peux aussi l’ajuster au clavier)…"
              aria-label="Transcription vocale"
              className="w-full resize-none rounded-2xl border border-[#E4E4E7] bg-[#F8F8F9] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#0A0A0A] placeholder-[#71717A] focus:border-[var(--ems-accent)] focus:outline-none dark:border-[#26262A] dark:bg-[#0D0D0F] dark:text-[#F5F5F5] dark:placeholder-[#64748B]"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAutoSpeak((prev) => !prev)}
                aria-pressed={autoSpeak}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-medium transition-colors ${
                  autoSpeak
                    ? 'ems-accent-border ems-accent-soft'
                    : 'border-[#E4E4E7] text-[#71717A] hover:bg-[#F4F4F5] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:bg-[#18181B]'
                }`}
              >
                {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>Lire la réponse</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!transcript.trim()}
                  onClick={handleInsert}
                  className="inline-flex h-9 items-center rounded-xl border border-[#E4E4E7] px-3 text-[12.5px] font-medium text-[#27272A] transition-colors hover:bg-[#F4F4F5] disabled:opacity-40 dark:border-[#27272A] dark:text-[#D4D4D8] dark:hover:bg-[#18181B]"
                >
                  Insérer
                </button>
                <button
                  type="button"
                  disabled={!transcript.trim()}
                  onClick={handleSend}
                  className="ems-flow-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-semibold disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Envoyer</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
