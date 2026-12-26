import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

interface ParallaxDomainBannerProps {
  index: string;
  name: string;
  subtitle: string;
  description: string;
  banner: string;
  fallbackGradient: string;
  icon: React.ComponentType<{ className?: string }>;
  groupCount: number;
  serviceCount: number;
  imgFailed: boolean;
  onImageError: () => void;
}

/**
 * Panoramic domain banner with subtle scroll-linked vertical parallax (+/- 14px)
 * and a high-contrast scrim preserving >= 4.5:1 foreground legibility.
 */
export const ParallaxDomainBanner: React.FC<ParallaxDomainBannerProps> = ({
  index,
  name,
  subtitle,
  description,
  banner,
  fallbackGradient,
  icon: DomainIcon,
  groupCount,
  serviceCount,
  imgFailed,
  onImageError
}) => {
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: bannerRef,
    offset: ['start end', 'end start']
  });

  const parallaxY = useTransform(scrollYProgress, [0, 1], prefersReducedMotion ? [0, 0] : [-14, 14]);

  return (
    <div
      ref={bannerRef}
      className="relative h-36 sm:h-40 rounded-xl overflow-hidden border border-slate-200/90 bg-slate-900"
    >
      {!imgFailed ? (
        <motion.div
          style={{ y: parallaxY }}
          className="absolute inset-0 -top-4 -bottom-4 will-change-transform"
          aria-hidden="true"
        >
          <img
            src={banner}
            alt={`${name}专业服务`}
            referrerPolicy="no-referrer"
            onError={onImageError}
            className="w-full h-full object-cover scale-[1.06]"
          />
        </motion.div>
      ) : (
        <div
          className={`absolute inset-0 bg-gradient-to-r ${fallbackGradient} flex items-center justify-end pr-12`}
        >
          <DomainIcon className="w-24 h-24 text-white/10" />
        </div>
      )}

      {/* Measured contrast scrim */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#0a192f]/94 via-[#0a192f]/72 to-[#0a192f]/28"
        aria-hidden="true"
      />

      {/* Subtle hairline top sheen for crisp technical depth */}
      <div
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-sky-400/40 via-white/15 to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 h-full px-6 sm:px-8 flex flex-col justify-center max-w-3xl">
        <div className="flex items-center gap-2 text-xs text-blue-200 font-medium">
          <span className="font-mono tabular-nums">{index}.</span>
          <span>{subtitle}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {groupCount} 组 / {serviceCount} 项服务
          </span>
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight mt-1.5 flex items-center gap-2.5">
          <DomainIcon className="w-5 h-5 text-blue-300 shrink-0" />
          <span>{name}</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-200/90 mt-1.5 leading-relaxed line-clamp-2">
          {description}
        </p>
      </div>
    </div>
  );
};
