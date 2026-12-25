import { Volume2, VolumeX } from 'lucide-react';
import { COPY, getWhatsAppUrl, MAX_KILOS, MIN_KILOS } from '../config';

interface ForgeHUDProps {
  scrollProgress: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onCtaClick: () => void;
}

/**
 * Minimal persistent HUD:
 * - Single-line wordmark top-left
 * - Sound toggle (off by default) + always-reachable weighted molten orange WhatsApp CTA top-right
 * - Thin progress line along the right edge displaying KILOS LOADED (20 to 180), never percent
 */
export function ForgeHUD({
  scrollProgress,
  soundEnabled,
  onToggleSound,
  onCtaClick,
}: ForgeHUDProps) {
  const clamped = Math.min(Math.max(scrollProgress, 0), 1);
  // Display real plate increments smoothly across 20 -> 180 KG
  const kilos = Math.round(MIN_KILOS + clamped * (MAX_KILOS - MIN_KILOS));

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-30 px-5 sm:px-10 py-4 flex items-center justify-between gap-4 pointer-events-none">
        <a
          href="#door"
          className="pointer-events-auto font-display text-lg sm:text-xl font-semibold tracking-[0.06em] text-[#F2F0EB] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF5A1F]"
        >
          {COPY.brand}
        </a>

        <div className="pointer-events-auto flex items-center gap-3 sm:gap-4 shrink-0">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute room sound' : 'Turn on room sound'}
            aria-pressed={soundEnabled}
            className="inline-flex items-center justify-center w-10 h-10 border border-[#8A8F98]/35 bg-[#0B0B0C]/85 text-[#F2F0EB] hover:border-[#F2F0EB] transition-all duration-150 active:translate-y-[1px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F]"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#FF5A1F]" /> : <VolumeX className="w-4 h-4 text-[#8A8F98]" />}
          </button>

          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onCtaClick}
            className="inline-flex items-center justify-center px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold tracking-wide bg-[#FF5A1F] text-[#0B0B0C] hover:bg-[#ff6d38] transition-all duration-150 ease-out active:translate-y-[2px] active:scale-[0.98] whitespace-nowrap shrink-0 shadow-[0_6px_18px_rgba(255,90,31,0.18)] active:shadow-[0_2px_6px_rgba(255,90,31,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2F0EB]"
          >
            {COPY.cta}
          </a>
        </div>
      </header>

      {/* Thin right-edge kilos progress rail (20 to 180 KG, never percent) */}
      <div
        className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-3 pointer-events-none select-none"
        aria-label={`${kilos} kilograms loaded`}
      >
        <span className="font-mono text-[10px] text-[#8A8F98] tabular-nums">
          {MIN_KILOS}
        </span>

        <div className="w-[2px] h-28 sm:h-40 bg-[#8A8F98]/22 relative overflow-hidden">
          <div
            className="w-full bg-[#FF5A1F] origin-top transition-transform duration-100 ease-out"
            style={{
              height: '100%',
              transform: `scaleY(${clamped})`,
            }}
          />
        </div>

        <span className="font-mono text-[10px] text-[#F2F0EB] tabular-nums">
          {kilos}
        </span>
      </div>
    </>
  );
}
