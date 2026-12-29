import React, { useState } from 'react';
import {
  RotateCcw,
  RotateCw,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameSettings, ScreenRotationMode } from '../game/types';
import { soundEngine } from '../game/audio';

interface SettingsModalProps {
  settings: GameSettings;
  muted: boolean;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const ROTATION_MODES: { value: ScreenRotationMode; label: string }[] = [
  { value: 0, label: 'Normal (0°)' },
  { value: 90, label: 'Rotate +90°' },
  { value: -90, label: 'Rotate −90°' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  muted,
  onUpdateSettings,
  onToggleMute,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/68 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="studio-scroll max-h-[90%] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#12161e] p-5 text-[#f2f4f7] shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(420);
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/8 text-slate-300 transition hover:bg-white/15 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-5">
          {/* Screen Rotation Mode — play sideways / rotated anytime! */}
          <section>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Smartphone className="h-4 w-4 text-sky-400" />
              <span>Screen Rotate Mode</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Rotate the entire game view and controls to play sideways.
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {ROTATION_MODES.map((m) => {
                const active = settings.screenRotation === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick(560);
                      onUpdateSettings({ screenRotation: m.value });
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {m.value === 90 ? (
                      <RotateCw className="h-4 w-4" />
                    ) : m.value === -90 ? (
                      <RotateCcw className="h-4 w-4" />
                    ) : (
                      <Smartphone className="h-4 w-4" />
                    )}
                    <span className="whitespace-nowrap">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Flip / Rotate Sensitivity Slider */}
          <section>
            <div className="flex items-center justify-between text-sm font-semibold text-white">
              <span>Rotate / Flip Sensitivity</span>
              <span className="font-mono-num text-amber-300">
                {settings.flipSensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.1}
              value={settings.flipSensitivity}
              onChange={(e) =>
                onUpdateSettings({ flipSensitivity: parseFloat(e.target.value) })
              }
              className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-amber-500"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>Smooth (0.6×)</span>
              <span>Default (1.0×)</span>
              <span>Pro Fast (1.6×)</span>
            </div>
          </section>

          {/* Control Layout & Button Size */}
          <section className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs font-semibold text-white">Control Layout</div>
              <div className="mt-2 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick(520);
                    onUpdateSettings({ swapControls: false });
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    !settings.swapControls
                      ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick(520);
                    onUpdateSettings({ swapControls: true });
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    settings.swapControls
                      ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                  }`}
                >
                  Swapped Sides
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-white">Button Size</div>
              <div className="mt-2 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick(520);
                    onUpdateSettings({ buttonSize: 'normal' });
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    settings.buttonSize === 'normal'
                      ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick(520);
                    onUpdateSettings({ buttonSize: 'large' });
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    settings.buttonSize === 'large'
                      ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                  }`}
                >
                  Large (Pro)
                </button>
              </div>
            </div>
          </section>

          {/* Graphics Shadows & Sound */}
          <section className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick(540);
                onUpdateSettings({
                  shadowQuality:
                    settings.shadowQuality === 'high' ? 'performance' : 'high',
                });
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-white transition hover:border-white/25"
            >
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>
                Shadows: {settings.shadowQuality === 'high' ? 'High' : 'Fast'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleMute();
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-white transition hover:border-white/25"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-slate-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              <span>Audio: {muted ? 'Muted' : 'On'}</span>
            </button>
          </section>

          {/* Danger: Reset progress inline confirmation */}
          <div className="flex items-center justify-between border-t border-white/10 pt-4">
            <span className="text-xs text-slate-400">Saved coins & 30-level progress</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 rounded-lg bg-rose-500/12 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Reset Save
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg bg-white/8 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/14"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                >
                  Confirm
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
