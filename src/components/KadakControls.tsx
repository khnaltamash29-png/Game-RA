import React from 'react';
import { RotateCcw, RotateCw, Flame, Gauge, Octagon } from 'lucide-react';
import { InputState } from '../game/types';
import { soundEngine } from '../game/audio';

interface KadakControlsProps {
  input: InputState;
  nitroRatio: number;
  disabled?: boolean;
  swapControls?: boolean;
  buttonSize?: 'normal' | 'large';
  onControlChange: (key: keyof InputState, active: boolean) => void;
}

function triggerHaptic() {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }
  } catch {
    // Ignore on unsupported browsers
  }
}

export const KadakControls: React.FC<KadakControlsProps> = ({
  input,
  nitroRatio,
  disabled = false,
  swapControls = false,
  buttonSize = 'normal',
  onControlChange,
}) => {
  const bind = (key: keyof InputState, clickPitch: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (disabled) return;
      soundEngine.unlock();
      soundEngine.playClick(clickPitch);
      triggerHaptic();
      try {
        if (e.pointerType !== 'mouse') {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      } catch {
        // Fallback if capture unavailable
      }
      onControlChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onControlChange(key, false);
    },
    onPointerLeave: () => onControlChange(key, false),
    onPointerCancel: () => onControlChange(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const nitroEmpty = nitroRatio < 0.04;
  const isLarge = buttonSize === 'large';

  const rotSize = isLarge
    ? 'h-[92px] w-[92px] sm:h-[106px] sm:w-[106px]'
    : 'h-[78px] w-[78px] sm:h-[90px] sm:w-[90px]';
  const gasSize = isLarge
    ? 'h-[100px] w-[100px] sm:h-[114px] sm:w-[114px]'
    : 'h-[86px] w-[86px] sm:h-[100px] sm:w-[100px]';
  const brakeSize = isLarge
    ? 'h-[88px] w-[84px] sm:h-[100px] sm:w-[94px]'
    : 'h-[76px] w-[72px] sm:h-[88px] sm:w-[82px]';
  const nitroSize = isLarge
    ? 'h-[74px] w-[70px] sm:h-[84px] sm:w-[78px]'
    : 'h-[64px] w-[62px] sm:h-[74px] sm:w-[70px]';

  const rotateCluster = (
    <div className="pointer-events-auto flex items-end gap-3 sm:gap-4">
      <button
        type="button"
        data-active={input.rotLeft}
        disabled={disabled}
        {...bind('rotLeft', 480)}
        className={`kadak-btn kadak-rot-left carbon-pattern flex ${rotSize} flex-col items-center justify-center rounded-full text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
        aria-label="Rotate Left Backflip or Wheelie"
      >
        <RotateCcw className="h-7 w-7 stroke-[2.6] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:h-8 sm:w-8" />
        <span className="font-display mt-0.5 text-[13px] font-extrabold leading-none tracking-wide text-amber-100 sm:text-sm">
          BACKFLIP
        </span>
        <span className="font-mono-num mt-0.5 text-[9px] text-amber-300/75">A / ←</span>
      </button>

      <button
        type="button"
        data-active={input.rotRight}
        disabled={disabled}
        {...bind('rotRight', 540)}
        className={`kadak-btn kadak-rot-right carbon-pattern flex ${rotSize} flex-col items-center justify-center rounded-full text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400`}
        aria-label="Rotate Right Frontflip or Stoppie"
      >
        <RotateCw className="h-7 w-7 stroke-[2.6] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:h-8 sm:w-8" />
        <span className="font-display mt-0.5 text-[13px] font-extrabold leading-none tracking-wide text-sky-100 sm:text-sm">
          FRONTFLIP
        </span>
        <span className="font-mono-num mt-0.5 text-[9px] text-sky-300/75">D / →</span>
      </button>
    </div>
  );

  const driveCluster = (
    <div className="pointer-events-auto flex items-end gap-3 sm:gap-4">
      <button
        type="button"
        data-active={input.nitro && !nitroEmpty}
        data-empty={nitroEmpty}
        disabled={disabled}
        {...bind('nitro', 760)}
        className={`kadak-btn kadak-nitro carbon-pattern relative flex ${nitroSize} flex-col items-center justify-center overflow-hidden rounded-2xl text-orange-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`}
        aria-label="Nitro boost"
      >
        <div
          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-orange-500/40 to-amber-300/10 transition-transform duration-100"
          style={{
            height: '100%',
            transformOrigin: 'bottom',
            transform: `scaleY(${Math.max(0, Math.min(1, nitroRatio))})`,
          }}
        />
        <Flame className="relative z-10 h-5 w-5 stroke-[2.5] sm:h-6 sm:w-6" />
        <span className="font-display relative z-10 mt-0.5 text-[12px] font-extrabold leading-none tracking-wide text-orange-100 sm:text-[13px]">
          NITRO
        </span>
        <span className="font-mono-num relative z-10 text-[9px] text-orange-200/80">
          {Math.round(nitroRatio * 100)}%
        </span>
      </button>

      <button
        type="button"
        data-active={input.brake}
        disabled={disabled}
        {...bind('brake', 320)}
        className={`kadak-btn kadak-brake carbon-pattern flex ${brakeSize} flex-col items-center justify-center rounded-2xl text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400`}
        aria-label="Brake or Reverse"
      >
        <Octagon className="h-6 w-6 stroke-[2.4] sm:h-7 sm:w-7" />
        <span className="font-display mt-0.5 text-[15px] font-extrabold leading-none tracking-wide text-rose-100 sm:text-base">
          BRAKE
        </span>
        <span className="font-mono-num mt-0.5 text-[9px] text-rose-300/75">S / ↓</span>
      </button>

      <button
        type="button"
        data-active={input.gas}
        disabled={disabled}
        {...bind('gas', 620)}
        className={`kadak-btn kadak-gas carbon-pattern flex ${gasSize} flex-col items-center justify-center rounded-2xl text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400`}
        aria-label="Gas Throttle"
      >
        <Gauge className="h-7 w-7 stroke-[2.6] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:h-8 sm:w-8" />
        <span className="font-display mt-0.5 text-[18px] font-extrabold leading-none tracking-wide text-emerald-100 sm:text-[20px]">
          GAS
        </span>
        <span className="font-mono-num mt-0.5 text-[9px] text-emerald-300/75">W / ↑</span>
      </button>
    </div>
  );

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-5 sm:px-7 sm:pb-6 md:px-9 md:pb-7"
      aria-label="Stunt and throttle controls"
    >
      {swapControls ? (
        <>
          {driveCluster}
          {rotateCluster}
        </>
      ) : (
        <>
          {rotateCluster}
          {driveCluster}
        </>
      )}
    </div>
  );
};
