import React from 'react';
import { ArrowLeft, Coins, Lock, Settings, Star, Warehouse } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { GameSaveData } from '../game/types';
import { soundEngine } from '../game/audio';

interface LevelSelectScreenProps {
  save: GameSaveData;
  onSelectLevel: (levelId: number) => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onBack: () => void;
}

const TIER_ORDER = [
  { label: '01. Highway Yard', range: [1, 5], accent: 'text-amber-400' },
  { label: '02. Harbor Docks', range: [6, 10], accent: 'text-sky-400' },
  { label: '03. Quarry Pass', range: [11, 15], accent: 'text-orange-400' },
  { label: '04. Night Arena', range: [16, 20], accent: 'text-yellow-300' },
  { label: '05. Hardcore Overdrive', range: [21, 25], accent: 'text-rose-400' },
  { label: '06. Rawach Masters', range: [26, 30], accent: 'text-emerald-400' },
];

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  save,
  onSelectLevel,
  onOpenGarage,
  onOpenSettings,
  onBack,
}) => {
  const totalStars = Object.values(save.levels).reduce((sum, l) => sum + (l.stars || 0), 0);

  return (
    <div className="flex h-full w-full flex-col bg-[#0b0d11] text-[#f2f4f7]">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(460);
              onBack();
            }}
            className="flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl whitespace-nowrap shrink-0">
            30 Stunt Levels
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono-num hidden text-sm text-slate-300 md:inline">
            {totalStars} / 90 stars
          </span>
          <span className="font-mono-num hidden items-center gap-1.5 text-sm font-bold text-amber-300 sm:flex">
            <Coins className="h-4 w-4 text-amber-400" />
            {save.coins.toLocaleString()}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(560);
              onOpenGarage();
            }}
            className="flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            <Warehouse className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">Garage</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(540);
              onOpenSettings();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/15 shrink-0"
            aria-label="Open settings"
            title="Settings"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="studio-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-8">
          {TIER_ORDER.map((tier) => {
            const tierLevels = LEVELS.filter(
              (l) => l.id >= tier.range[0] && l.id <= tier.range[1]
            );
            return (
              <section key={tier.label}>
                <div className="mb-3 flex items-baseline justify-between border-b border-white/10 pb-2">
                  <h2 className={`font-display text-2xl font-bold tracking-tight ${tier.accent}`}>
                    {tier.label}
                  </h2>
                  <span className="font-mono-num text-xs text-slate-400">
                    Levels {tier.range[0]}–{tier.range[1]}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                  {tierLevels.map((lvl) => {
                    const prog = save.levels[lvl.id];
                    const unlocked = lvl.id <= save.highestUnlockedLevel;
                    const stars = prog?.stars || 0;

                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          soundEngine.playClick(640);
                          onSelectLevel(lvl.id);
                        }}
                        className={`group flex min-h-[124px] flex-col justify-between rounded-xl border p-4 text-left transition ${
                          unlocked
                            ? 'border-white/12 bg-[#131822] hover:border-amber-400/70 hover:bg-[#19202e]'
                            : 'cursor-not-allowed border-white/6 bg-[#0f1219]/70 opacity-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display text-3xl font-extrabold leading-none text-white">
                            {lvl.id}
                          </span>
                          {!unlocked ? (
                            <Lock className="h-4 w-4 text-slate-500" />
                          ) : (
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`h-3.5 w-3.5 ${
                                    s <= stars
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-600'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-3">
                          <div className="truncate text-sm font-semibold text-white">
                            {lvl.name}
                          </div>
                          <div className="font-mono-num mt-0.5 text-[11px] text-slate-400">
                            {prog?.bestTime ? `Best ${prog.bestTime.toFixed(1)}s` : `${(lvl.distance / 1000).toFixed(1)}km · ${lvl.rampLabel}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
};
