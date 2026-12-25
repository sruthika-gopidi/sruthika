/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { COPY, getWhatsAppUrl } from './config';
import { GymAudioEngine } from './audio/gymAudio';
import { GymExperience } from './components/GymExperience';
import { PlateLoader } from './components/PlateLoader';
import { ForgeHUD } from './components/ForgeHUD';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const scrollProgressRef = useRef(0);
  const lastStopRef = useRef(0);
  const audioRef = useRef<GymAudioEngine | null>(null);

  const [loadProgress, setLoadProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Initialize procedural Web Audio engine (off by default)
  useEffect(() => {
    audioRef.current = new GymAudioEngine();
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  const handleToggleSound = useCallback(() => {
    if (!audioRef.current) return;
    const active = audioRef.current.toggle();
    setSoundEnabled(active);
  }, []);

  const handleCtaClick = useCallback(() => {
    audioRef.current?.playClink(0.35, 1.0);
  }, []);

  const handleForgeHeatChange = useCallback((heat: number) => {
    audioRef.current?.setForgeHeat(heat);
  }, []);

  // Wire Lenis smooth scroll + GSAP ScrollTrigger line-by-line reveals
  useEffect(() => {
    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const updateProgress = (p: number) => {
      const clamped = Math.min(Math.max(p, 0), 1);
      scrollProgressRef.current = clamped;
      setScrollProgress(clamped);

      // Play subtle iron clink when crossing major camera stops (sound only if user turned it on)
      const stopIdx = Math.floor(clamped * 5);
      if (stopIdx !== lastStopRef.current && audioRef.current?.isEnabled()) {
        const pitch = 0.88 + stopIdx * 0.06;
        audioRef.current.playClink(0.14, pitch);
      }
      lastStopRef.current = stopIdx;
    };

    let lenis: Lenis | null = null;
    let rafCallback: ((time: number) => void) | null = null;

    if (!prefersReducedMotion) {
      lenis = new Lenis({
        duration: 1.25,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        smoothWheel: true,
      });

      lenis.on('scroll', (e: { progress: number }) => {
        updateProgress(e.progress);
        ScrollTrigger.update();
      });

      rafCallback = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(rafCallback);
      gsap.ticker.lagSmoothing(0);
    } else {
      const onNativeScroll = () => {
        const doc = document.documentElement;
        const max = Math.max(doc.scrollHeight - window.innerHeight, 1);
        updateProgress(window.scrollY / max);
      };
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      return () => window.removeEventListener('scroll', onNativeScroll);
    }

    // Line-by-line staggered reveals triggered as the camera settles into each stop
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.line-reveal-group').forEach((group) => {
        const isFinal = Boolean(group.closest('#lift'));
        const lines = group.querySelectorAll('.line-reveal');
        gsap.fromTo(
          lines,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.11,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: group,
              start: 'top 76%',
              end: isFinal ? 'bottom top' : 'bottom 20%',
              toggleActions: isFinal ? 'play none none reverse' : 'play reverse play reverse',
            },
          }
        );
      });
    });

    // Smooth scroll for brand logo back to top
    const onAnchorClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const id = anchor.getAttribute('href');
      if (!id || id === '#') return;
      const el = document.querySelector(id);
      if (el && lenis) {
        e.preventDefault();
        lenis.scrollTo(el as HTMLElement, { duration: 1.1 });
      }
    };
    document.addEventListener('click', onAnchorClick);

    return () => {
      document.removeEventListener('click', onAnchorClick);
      ctx.revert();
      if (rafCallback) gsap.ticker.remove(rafCallback);
      lenis?.destroy();
    };
  }, []);

  // Subtle metallic clink when loading finishes and locks
  useEffect(() => {
    if (ready) {
      audioRef.current?.playClink(0.28, 0.96);
    }
  }, [ready]);

  return (
    <div className="relative bg-[#0B0B0C] text-[#F2F0EB] min-h-screen">
      {/* Real plate-by-plate loading screen */}
      <PlateLoader progress={loadProgress} hidden={ready} />

      {/* Single continuous real-time 3D scene */}
      <GymExperience
        scrollProgressRef={scrollProgressRef}
        onLoadProgress={setLoadProgress}
        onReady={() => setReady(true)}
        onForgeHeatChange={handleForgeHeatChange}
      />

      {/* Minimal fixed wordmark, sound toggle, always-reachable CTA, and 20->180 kg rail */}
      <ForgeHUD
        scrollProgress={scrollProgress}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onCtaClick={handleCtaClick}
      />

      {/* Continuous scrollable 5-stop narrative (scroll IS the lift, 100% reversible) */}
      <main className="relative z-10 pointer-events-none">
        {/* STOP 1 — THE DOOR */}
        <section
          id="door"
          className="min-h-[120svh] flex flex-col justify-end pb-20 sm:pb-24 px-6 sm:px-10 md:px-14"
        >
          <div className="max-w-2xl space-y-5 pointer-events-auto">
            <h1 className="font-display font-bold text-[clamp(3.2rem,7.8vw,6.8rem)] leading-[0.94] tracking-[-0.015em] text-[#F2F0EB]">
              {COPY.headline}
            </h1>
            <p className="text-base sm:text-lg text-[#C9C7C2] max-w-md leading-relaxed">
              {COPY.subheadline}
            </p>
            <div className="pt-3">
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleCtaClick}
                className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-semibold tracking-wide bg-[#FF5A1F] text-[#0B0B0C] hover:bg-[#ff6d38] transition-all duration-150 ease-out active:translate-y-[2px] active:scale-[0.98] shadow-[0_8px_24px_rgba(255,90,31,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2F0EB]"
              >
                {COPY.cta}
              </a>
            </div>
          </div>
        </section>

        {/* STOP 2 — THE STEEL (close-up on diamond knurling & embossed plate) */}
        <section
          id="steel"
          className="min-h-[135svh] flex items-end pb-24 sm:pb-28 px-6 sm:px-10 md:px-14"
        >
          <div className="line-reveal-group max-w-xl space-y-3 pointer-events-auto">
            <p className="line-reveal font-display font-semibold uppercase text-[clamp(2.2rem,5vw,4.25rem)] leading-[0.95] text-[#F2F0EB]">
              {COPY.steel}
            </p>
          </div>
        </section>

        {/* STOP 3 — THE RACK (walking past the rack; programs enter one at a time) */}
        <section
          id="rack"
          className="min-h-[215svh] flex flex-col justify-between py-28 px-6 sm:px-10 md:px-14"
        >
          <div className="space-y-[30svh] max-w-lg pointer-events-auto">
            {COPY.programs.map((prog) => (
              <div key={prog.index} className="line-reveal-group space-y-2.5">
                <p className="line-reveal font-mono text-xs text-[#8A8F98] tracking-widest">
                  {prog.index}
                </p>
                <h2 className="line-reveal font-display font-bold uppercase text-[clamp(2.3rem,4.8vw,4.1rem)] leading-[0.94] text-[#F2F0EB]">
                  {prog.title}
                </h2>
                <p className="line-reveal text-base sm:text-lg text-[#C9C7C2] leading-relaxed">
                  {prog.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-[28svh] space-y-10 max-w-lg pointer-events-auto">
            <div className="line-reveal-group space-y-2">
              <p className="line-reveal text-base sm:text-lg font-medium text-[#F2F0EB] leading-relaxed">
                {COPY.howItStarts}
              </p>
            </div>
            <div className="line-reveal-group space-y-2">
              <p className="line-reveal font-display uppercase text-2xl sm:text-3xl tracking-tight text-[#8A8F98]">
                {COPY.timings}
              </p>
            </div>
          </div>
        </section>

        {/* STOP 4 — THE FIRE (custom GLSL molten forge shader heats steel & cools) */}
        <section
          id="fire"
          className="min-h-[145svh] flex items-center px-6 sm:px-10 md:px-14"
        >
          <div className="line-reveal-group max-w-2xl pointer-events-auto">
            <h2 className="line-reveal font-display font-bold uppercase text-[clamp(2.8rem,7vw,6rem)] leading-[0.92] text-[#F2F0EB]">
              {COPY.fire}
            </h2>
          </div>
        </section>

        {/* STOP 5 — THE LIFT (loaded 180 kg bar bends slightly, lifts off floor to top) */}
        <section
          id="lift"
          className="min-h-[135svh] flex flex-col justify-between pt-24 pb-10 px-6 sm:px-10 md:px-14"
        >
          <div className="line-reveal-group max-w-xl space-y-6 pointer-events-auto mt-auto pb-20">
            <h2 className="line-reveal font-display font-bold uppercase text-[clamp(3.2rem,8vw,6.8rem)] leading-[0.9] text-[#F2F0EB]">
              {COPY.lift}
            </h2>
            <div className="line-reveal">
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleCtaClick}
                className="inline-flex items-center justify-center px-7 py-4 text-sm sm:text-base font-semibold tracking-wide bg-[#FF5A1F] text-[#0B0B0C] hover:bg-[#ff6d38] transition-all duration-150 ease-out active:translate-y-[2px] active:scale-[0.98] shadow-[0_10px_28px_rgba(255,90,31,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2F0EB]"
              >
                {COPY.cta}
              </a>
            </div>
          </div>

          <footer className="pointer-events-auto pt-6 border-t border-[#8A8F98]/20">
            <p className="text-xs text-[#8A8F98]">
              {COPY.footer}
            </p>
          </footer>
        </section>
      </main>
    </div>
  );
}
