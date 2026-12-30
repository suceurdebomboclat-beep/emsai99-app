/**
 * Quiet canvas backdrop — pure pitch-black void in Grok/mono mode (zero aurora orbs,
 * zero dot mesh, zero AI-slop glow). Subtle whisper wash only if user picks a color palette.
 */
export function FlowBackdrop(_props: { intense?: boolean; streaming?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="ems-canvas-tint pointer-events-none absolute inset-0 z-0 select-none"
    />
  );
}
