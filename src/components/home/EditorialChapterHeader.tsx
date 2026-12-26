import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

interface EditorialChapterHeaderProps {
  index: string;
  name: string;
  subtitle: string;
  description: string;
  plateCaption: string;
  imageSrc: string;
  icon: React.ComponentType<{ className?: string }>;
  groupCount: number;
  serviceCount: number;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
  imgFailed: boolean;
  onImageError: () => void;
}

/**
 * Swiss architectural magazine chapter header:
 * Left 5 cols carry oversized tabular editorial index, title, prose & primary entry;
 * Right 7 cols display an unobstructed 16:9 architectural daylight photograph with
 * subtle (+/- 12px) scroll-linked vertical parallax and resilient fallback.
 */
export const EditorialChapterHeader: React.FC<EditorialChapterHeaderProps> = ({
  index,
  name,
  subtitle,
  description,
  plateCaption,
  imageSrc,
  icon: DomainIcon,
  groupCount,
  serviceCount,
  primaryActionLabel,
  onPrimaryAction,
  imgFailed,
  onImageError
}) => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ['start end', 'end start']
  });

  const parallaxY = useTransform(scrollYProgress, [0, 1], prefersReducedMotion ? [0, 0] : [-28, 28]);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch"
    >
      {/* Left Editorial Column (5 cols) */}
      <div className="lg:col-span-5 flex flex-col justify-between py-1">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
            <span className="font-mono tabular-nums text-xs font-medium tracking-wider text-[#0b1f3a]">
              {index}. 领域章节
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {groupCount} 组能力 · {serviceCount} 项服务
            </span>
          </div>

          <div className="pt-1 space-y-2.5">
            <div className="text-xs font-medium text-slate-500">{subtitle}</div>
            <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-950 leading-tight [text-wrap:balance]">
              {name}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-prose">
              {description}
            </p>
          </div>
        </div>

        <div className="pt-6 mt-6 border-t border-slate-200/80 flex items-center justify-between gap-4">
          <span className="text-xs font-mono text-slate-400 truncate">{plateCaption}</span>
          <button
            type="button"
            onClick={onPrimaryAction}
            className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b1f3a] hover:text-[#1d4ed8] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1d4ed8] rounded"
          >
            <span>{primaryActionLabel}</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>

      {/* Right Architectural Photograph Plate (7 cols) */}
      <div
        ref={frameRef}
        className="lg:col-span-7 relative aspect-[16/9] lg:aspect-auto lg:min-h-[268px] rounded-lg overflow-hidden border border-slate-200/90 bg-[#eef2f7]"
      >
        {!imgFailed ? (
          <motion.div
            style={{ y: parallaxY }}
            className="absolute inset-0 -top-8 -bottom-8 will-change-transform"
          >
            <img
              src={imageSrc}
              alt={`${name}建筑实景视觉`}
              referrerPolicy="no-referrer"
              onError={onImageError}
              className="w-full h-full object-cover scale-[1.14]"
            />
          </motion.div>
        ) : (
          <div className="absolute inset-0 swiss-hairline-grid bg-gradient-to-br from-slate-100 via-[#eef3fa] to-slate-200/70 flex flex-col items-center justify-center gap-2 text-slate-400">
            <DomainIcon className="w-10 h-10 text-[#0b1f3a]/25" />
            <span className="text-xs font-mono tracking-wide text-slate-500">{plateCaption}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};
