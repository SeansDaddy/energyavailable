import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

interface ParticleNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

interface HeroAuroraBackdropProps {
  children: React.ReactNode;
  variant?: 'light' | 'dark';
}

/**
 * Restrained enterprise-tech Hero backdrop supporting both Swiss light-canvas
 * and dark-canvas modes, combining:
 * 1) Slow-breathing fluid Aurora gradients (CSS compositor-only)
 * 2) Precision engineering coordinate grid mask
 * 3) Lightweight HiDPI 2D canvas particle field with cursor proximity lines
 *    and auto-pause when offscreen, tab-hidden, or prefers-reduced-motion
 * 4) Zero-rerender pointer-tracking ambient halo via CSS custom properties
 */
export const HeroAuroraBackdrop: React.FC<HeroAuroraBackdropProps> = ({
  children,
  variant = 'light'
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerGlowRef = useRef<HTMLDivElement | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false
  });
  const prefersReducedMotion = useReducedMotion();

  const isLight = variant === 'light';

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = sectionRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let isVisible = true;
    let width = 0;
    let height = 0;
    let particles: ParticleNode[] = [];

    const initParticles = (w: number, h: number) => {
      const count = Math.max(24, Math.min(44, Math.floor(w / 34)));
      particles = Array.from({ length: count }, (_, i) => {
        const seed = (i + 1) * 9301 + 49297;
        const randA = ((seed * 17) % 1000) / 1000;
        const randB = ((seed * 31) % 1000) / 1000;
        const angle = ((seed * 13) % 360) * (Math.PI / 180);
        const speed = 0.18 + (i % 4) * 0.055;
        return {
          x: randA * w,
          y: randB * h,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 1.25 + (i % 3) * 0.55,
          alpha: isLight ? 0.24 + (i % 4) * 0.08 : 0.26 + (i % 4) * 0.09
        };
      });
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles(width, height);
    };

    const drawFrame = (advance: boolean) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (advance) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -10) p.x = width + 10;
          else if (p.x > width + 10) p.x = -10;
          if (p.y < -10) p.y = height + 10;
          else if (p.y > height + 10) p.y = -10;
        }
      }

      // Proximity links between nearby nodes
      const maxDist = 135;
      const maxDistSq = maxDist * maxDist;
      ctx.lineWidth = 0.85;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < maxDistSq) {
            const ratio = 1 - Math.sqrt(distSq) / maxDist;
            ctx.strokeStyle = isLight
              ? `rgba(29, 78, 216, ${(ratio * 0.16).toFixed(3)})`
              : `rgba(125, 211, 252, ${(ratio * 0.15).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Subtle pointer proximity links for responsive tactile feedback
      const pointer = pointerPosRef.current;
      if (pointer.active && !prefersReducedMotion) {
        const pointerRadius = 175;
        const pointerRadiusSq = pointerRadius * pointerRadius;
        ctx.lineWidth = 1;
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < pointerRadiusSq) {
            const ratio = 1 - Math.sqrt(distSq) / pointerRadius;
            ctx.strokeStyle = isLight
              ? `rgba(14, 165, 233, ${(ratio * 0.3).toFixed(3)})`
              : `rgba(186, 230, 253, ${(ratio * 0.32).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Micro light nodes
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        ctx.fillStyle = isLight
          ? `rgba(29, 78, 216, ${p.alpha.toFixed(2)})`
          : `rgba(186, 230, 253, ${p.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = () => {
      if (!isVisible || document.visibilityState !== 'visible' || prefersReducedMotion) {
        rafId = 0;
        return;
      }
      drawFrame(true);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawFrame(false);
        return;
      }
      if (!rafId && isVisible && document.visibilityState === 'visible') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    resize();
    drawFrame(false);
    startLoop();

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(false);
    });
    ro.observe(container);

    const io = new IntersectionObserver(
      entries => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [prefersReducedMotion, isLight]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerPosRef.current = { x, y, active: true };

    if (!prefersReducedMotion && pointerGlowRef.current) {
      pointerGlowRef.current.style.setProperty('--hero-x', `${x}px`);
      pointerGlowRef.current.style.setProperty('--hero-y', `${y}px`);
      pointerGlowRef.current.style.opacity = '1';
    }
  };

  const handlePointerLeave = () => {
    pointerPosRef.current.active = false;
    if (pointerGlowRef.current) {
      pointerGlowRef.current.style.opacity = '0';
    }
  };

  return (
    <section
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={
        isLight
          ? 'relative overflow-hidden bg-white text-slate-900 border-b border-slate-200'
          : 'relative overflow-hidden bg-[#0a192f] text-white border-b border-slate-800/90'
      }
    >
      {/* Layer 1: Fluid Aurora Gradients */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {isLight ? (
          <>
            <div
              className="home-aurora-blob-a absolute -top-28 -left-20 w-[620px] h-[380px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 42% 45%, rgba(37, 99, 235, 0.2), rgba(59, 130, 246, 0.09) 48%, transparent 74%)'
              }}
            />
            <div
              className="home-aurora-blob-b absolute -bottom-32 left-[24%] w-[640px] h-[360px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.19), rgba(56, 189, 248, 0.08) 50%, transparent 74%)'
              }}
            />
            <div
              className="home-aurora-blob-c absolute -top-20 right-[4%] w-[460px] h-[300px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 55% 45%, rgba(11, 31, 58, 0.09), rgba(29, 78, 216, 0.06) 52%, transparent 75%)'
              }}
            />
          </>
        ) : (
          <>
            <div
              className="home-aurora-blob-a absolute -top-24 -left-16 w-[520px] h-[320px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 40% 45%, rgba(37, 99, 235, 0.42), rgba(29, 78, 216, 0.16) 52%, transparent 74%)'
              }}
            />
            <div
              className="home-aurora-blob-b absolute -bottom-28 right-[8%] w-[560px] h-[340px] rounded-full blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 55% 50%, rgba(14, 165, 233, 0.3), rgba(2, 132, 199, 0.12) 50%, transparent 72%)'
              }}
            />
          </>
        )}
      </div>

      {/* Layer 2: Precision Engineering Coordinate Grid */}
      <div
        className={
          isLight
            ? 'home-hero-grid-light pointer-events-none absolute inset-0'
            : 'home-hero-grid pointer-events-none absolute inset-0 opacity-75'
        }
        aria-hidden="true"
      />

      {/* Layer 3: Lightweight Interactive Micro-Particle Field */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      />

      {/* Layer 4: Pointer-Tracking Ambient Halo */}
      <div
        ref={pointerGlowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300 opacity-0"
        style={{
          background: isLight
            ? 'radial-gradient(460px circle at var(--hero-x, 30%) var(--hero-y, 50%), rgba(37, 99, 235, 0.11), rgba(14, 165, 233, 0.05) 40%, transparent 70%)'
            : 'radial-gradient(420px circle at var(--hero-x, 30%) var(--hero-y, 50%), rgba(56, 189, 248, 0.12), transparent 68%)'
        }}
      />

      {/* Foreground Content */}
      <div className="relative z-10">{children}</div>
    </section>
  );
};
