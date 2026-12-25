import { COPY, MAX_KILOS, MIN_KILOS } from '../config';

interface PlateLoaderProps {
  progress: number;
  hidden: boolean;
}

/**
 * Real loading screen: slides plates onto a 2.2 m bar silhouette plate by plate
 * tied directly to actual asset generation percentage (0 -> 100).
 * Zero white flash. Locks cleanly at 180 KG and lifts away.
 */
export function PlateLoader({ progress, hidden }: PlateLoaderProps) {
  const clamped = Math.min(Math.max(progress, 0), 100);
  // Map 0 -> 100% into discrete loaded plates (0 to 4 plates per side = 20 KG -> 180 KG)
  const platesPerSide = Math.min(4, Math.floor((clamped / 100) * 4.02));
  const kilosLoaded = MIN_KILOS + platesPerSide * 40;
  const locked = clamped >= 100;

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#0B0B0C] flex flex-col items-center justify-center px-6 transition-all duration-700 ease-out ${
        hidden ? 'opacity-0 pointer-events-none -translate-y-4' : 'opacity-100'
      }`}
      aria-hidden={hidden}
    >
      <div className="w-full max-w-md space-y-10 text-center">
        <p className="font-display text-xl tracking-[0.14em] text-[#8A8F98] uppercase">
          {COPY.brand}
        </p>

        {/* Minimal barbell silhouette loading plate by plate */}
        <div className="relative h-24 flex items-center justify-center">
          {/* Center knurled shaft */}
          <div className="w-full max-w-[340px] h-[5px] bg-[#8A8F98]/35 relative flex items-center justify-between">
            {/* Inner collars */}
            <div className="absolute left-[22%] w-[4px] h-[14px] -top-[4.5px] bg-[#8A8F98]" />
            <div className="absolute right-[22%] w-[4px] h-[14px] -top-[4.5px] bg-[#8A8F98]" />

            {/* Left 4 plates sliding inward */}
            <div className="absolute right-[78%] flex flex-row-reverse items-center gap-[3px]">
              {[0, 1, 2, 3].map((idx) => {
                const loaded = idx < platesPerSide;
                return (
                  <div
                    key={`l-${idx}`}
                    className={`w-[10px] rounded-[1px] transition-all duration-300 ease-out ${
                      idx === 0 ? 'h-20' : idx === 1 ? 'h-[76px]' : idx === 2 ? 'h-[72px]' : 'h-[68px]'
                    } ${
                      loaded
                        ? locked
                          ? 'bg-[#FF5A1F] translate-x-0 opacity-100'
                          : 'bg-[#F2F0EB] translate-x-0 opacity-100'
                        : 'bg-[#8A8F98]/20 -translate-x-4 opacity-15'
                    }`}
                  />
                );
              })}
            </div>

            {/* Right 4 plates sliding inward */}
            <div className="absolute left-[78%] flex items-center gap-[3px]">
              {[0, 1, 2, 3].map((idx) => {
                const loaded = idx < platesPerSide;
                return (
                  <div
                    key={`r-${idx}`}
                    className={`w-[10px] rounded-[1px] transition-all duration-300 ease-out ${
                      idx === 0 ? 'h-20' : idx === 1 ? 'h-[76px]' : idx === 2 ? 'h-[72px]' : 'h-[68px]'
                    } ${
                      loaded
                        ? locked
                          ? 'bg-[#FF5A1F] translate-x-0 opacity-100'
                          : 'bg-[#F2F0EB] translate-x-0 opacity-100'
                        : 'bg-[#8A8F98]/20 translate-x-4 opacity-15'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Real loading percentage + kilos loaded readout */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between font-mono text-xs tabular-nums">
            <span className="text-[#8A8F98]">
              {Math.min(kilosLoaded, MAX_KILOS)} KG LOADED
            </span>
            <span className={locked ? 'text-[#FF5A1F]' : 'text-[#F2F0EB]'}>
              {Math.round(clamped)}%
            </span>
          </div>
          <div className="w-full h-[1px] bg-[#8A8F98]/25 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ease-out ${
                locked ? 'bg-[#FF5A1F]' : 'bg-[#F2F0EB]'
              }`}
              style={{ width: `${clamped}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
