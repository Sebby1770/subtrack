'use client';

// AnimatedContent — a scroll/mount reveal wrapper.
// The API and motion match reactbits.dev/animations/animated-content, but the
// trigger is an IntersectionObserver rather than GSAP ScrollTrigger. ScrollTrigger
// computes its start positions once and, in a hydrating Next.js page, often does
// so before layout settles — so above-the-fold content can stay stuck at its
// initial (hidden) state until a resize. An IntersectionObserver fires reliably
// on mount for in-view content and on scroll for the rest. It also respects
// `prefers-reduced-motion`.
import { useRef, useEffect, type ReactNode } from 'react';
import { gsap } from 'gsap';

interface AnimatedContentProps {
  children: ReactNode;
  /** How far (px) the content travels in before settling. */
  distance?: number;
  /** Travel axis. */
  direction?: 'vertical' | 'horizontal';
  /** Reverse the travel direction (e.g. enter from the left/top). */
  reverse?: boolean;
  duration?: number;
  ease?: string;
  initialOpacity?: number;
  animateOpacity?: boolean;
  /** Start slightly scaled for a subtle "pop". */
  scale?: number;
  /** 0–1: how much of the element must be in view before it fires. */
  threshold?: number;
  delay?: number;
  onComplete?: () => void;
  className?: string;
  /** Optional id on the wrapper element (e.g. for in-page anchor links). */
  id?: string;
}

export default function AnimatedContent({
  children,
  distance = 100,
  direction = 'vertical',
  reverse = false,
  duration = 0.8,
  ease = 'power3.out',
  initialOpacity = 0,
  animateOpacity = true,
  scale = 1,
  threshold = 0.1,
  delay = 0,
  onComplete,
  className,
  id,
}: AnimatedContentProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Honour reduced-motion: show content immediately, skip the animation.
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      gsap.set(el, { opacity: 1, x: 0, y: 0, scale: 1 });
      onComplete?.();
      return;
    }

    const axis = direction === 'horizontal' ? 'x' : 'y';
    const offset = reverse ? -distance : distance;

    gsap.set(el, {
      [axis]: offset,
      scale,
      opacity: animateOpacity ? initialOpacity : 1,
    });

    let played = false;
    const play = () => {
      if (played) return;
      played = true;
      gsap.to(el, {
        [axis]: 0,
        scale: 1,
        opacity: 1,
        duration,
        ease,
        delay,
        onComplete,
      });
    };

    // If we can't measure the viewport (SSR-hydration edge, a hidden/background
    // tab, or a headless environment) an IntersectionObserver would never fire
    // and the content would be stuck hidden. In that case reveal immediately so
    // content is never lost; otherwise use the observer for a proper reveal.
    const canObserve =
      typeof IntersectionObserver !== 'undefined' &&
      window.innerWidth > 0 &&
      window.innerHeight > 0 &&
      document.visibilityState === 'visible';

    if (!canObserve) {
      play();
      const onVisible = () => {
        if (document.visibilityState === 'visible') play();
      };
      document.addEventListener('visibilitychange', onVisible);
      return () => {
        document.removeEventListener('visibilitychange', onVisible);
        gsap.killTweensOf(el);
      };
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            play();
            obs.disconnect();
          }
        }
      },
      { threshold: Math.min(Math.max(threshold, 0), 1) || 0.01 },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      gsap.killTweensOf(el);
    };
  }, [
    distance,
    direction,
    reverse,
    duration,
    ease,
    initialOpacity,
    animateOpacity,
    scale,
    threshold,
    delay,
    onComplete,
  ]);

  return (
    <div ref={ref} className={className} id={id}>
      {children}
    </div>
  );
}
