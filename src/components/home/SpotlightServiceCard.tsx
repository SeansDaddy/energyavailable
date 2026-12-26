import React, { useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

interface SpotlightServiceCardProps {
  id: string;
  label: string;
  description: string;
  groupTitle: string;
  metricLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  staggerIndex: number;
  skipRevealDelay?: boolean;
}

/**
 * Swiss-architectural service card with zero-rerender CSS-variable spotlight,
 * 1px maritime-cobalt border illumination, and restrained staggered viewport reveal.
 */
export const SpotlightServiceCard: React.FC<SpotlightServiceCardProps> = ({
  id,
  label,
  description,
  groupTitle,
  metricLabel,
  icon: ServiceIcon,
  onClick,
  staggerIndex,
  skipRevealDelay = false
}) => {
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  const instant = prefersReducedMotion || skipRevealDelay;

  return (
    <motion.button
      ref={cardRef}
      type="button"
      id={`home-service-card-${id}`}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      initial={instant ? false : { opacity: 0, y: 16, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={
        instant
          ? { duration: 0.1 }
          : {
              duration: 0.4,
              delay: Math.min(staggerIndex * 0.045, 0.24),
              ease: [0.16, 1, 0.3, 1]
            }
      }
      className="spotlight-card group text-left bg-white rounded-lg p-5 border border-slate-200/90 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-16px_rgba(29,78,216,0.28)] transition-[transform,box-shadow] duration-200 flex flex-col justify-between min-h-[138px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8]"
    >
      {/* Pointer-following subtle surface wash & 1px border illumination */}
      <span className="spotlight-card-surface" aria-hidden="true" />
      <span className="spotlight-card-border" aria-hidden="true" />

      <div className="relative z-10">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ServiceIcon className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-[#0b1f3a] transition-colors duration-150" />
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-slate-950 group-hover:text-[#1d4ed8] transition-colors duration-150 truncate">
              {label}
            </span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#1d4ed8] shrink-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
        <p className="text-[13px] text-slate-600 leading-relaxed mt-2.5 line-clamp-2">
          {description}
        </p>
      </div>

      <div className="relative z-10 pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
        {metricLabel ? (
          <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap shrink-0">
            {metricLabel}
          </span>
        ) : (
          <span className="text-slate-400 truncate">{groupTitle}</span>
        )}
        <span className="text-slate-400 group-hover:text-[#0b1f3a] font-medium whitespace-nowrap shrink-0 transition-colors duration-150">
          进入
        </span>
      </div>
    </motion.button>
  );
};
