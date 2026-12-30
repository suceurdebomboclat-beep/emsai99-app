import { motion } from 'framer-motion';

export function BrandMark({
  size = 'md',
  interactive = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
}) {
  const dims =
    size === 'lg'
      ? 'h-9 w-9'
      : size === 'sm'
        ? 'h-6 w-6'
        : 'h-7 w-7';

  const svg = (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${dims}`}
    >
      <path d="M5 7H27V11.2H5V7Z" className="fill-[#0A0A0A] dark:fill-white" />
      <path d="M5 13.9H21V18.1H5V13.9Z" className="fill-[#0A0A0A] dark:fill-white" />
      <rect x="23.2" y="13.9" width="3.8" height="4.2" className="fill-[#0A0A0A] dark:fill-white" />
      <path d="M5 20.8H27V25H5V20.8Z" className="fill-[#0A0A0A] dark:fill-white" />
    </svg>
  );

  if (!interactive) return svg;

  return (
    <motion.span
      whileHover={{ opacity: 0.78 }}
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.14 }}
      className="inline-flex shrink-0"
    >
      {svg}
    </motion.span>
  );
}
