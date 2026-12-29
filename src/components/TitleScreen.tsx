import React from 'react';
import { Coins, Map, Play, Settings, Warehouse } from 'lucide-react';
import { GARAGE_BG_IMAGE, VEHICLE_MAP, VEHICLES } from '../game/vehicles';
import { GameSaveData, VehicleId } from '../game/types';
import { soundEngine } from '../game/audio';
import { VehiclePreview } from './VehiclePreview';

interface TitleScreenProps {
  save: GameSaveData;
  onPlay: (levelId: number) => void;
  onOpenLevels: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onQuickSelectVehicle: (id: VehicleId) => void;
}

const FEATURED_QUICK_IDS: VehicleId[] = [
  'bugatti_chiron',
  'koenigsegg_jesko',
  'lambo_revuelto',
  'ferrari_sf90',
  'porsche_gt3rs',
  'amg_g63',
  'mahindra_thar',
  'supra_mk4',
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onPlay,
  onOpenLevels,
  onOpenGarage,
  onOpenSettings,
  onQuickSelectVehicle,
}) => {
  const active = VEHICLE_MAP[save.selectedVehicle];
  const activeSave = save.vehicles[save.selectedVehicle];
  const activeLivery =
    active.liveries.find((l) => l.id === activeSave?.liveryId) || active.liveries[0];
  const nextLevel = Math.min(30, save.highestUnlockedLevel);

  const featuredVehicles = FEATURED_QUICK_IDS.map((id) => VEHICLE_MAP[id]).filter(Boolean);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0b0d11] text-[#f2f4f7]">
      <img
        src={GARAGE_BG_IMAGE}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0b0d11]/95 via-[#0b0d11]/72 to-[#0b0d11]/88" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0d11] via-transparent to-[#0b0d11]/70" />

      <header className="relative z-10 flex items-center justify-between gap-6 px-6 py-4 sm:px-10">
        <span className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
          Rawach Stunt 30
        </span>

        <div className="flex items-center gap-4 shrink-0">
          <span className="font-mono-num flex items-center gap-1.5 text-sm font-bold text-amber-300">
            <Coins className="h-4 w-4 text-amber-400" />
            {save.coins.toLocaleString()}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(540);
              onOpenSettings();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/15"
            aria-label="Open settings"
            title="Settings"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="studio-scroll relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center gap-5 overflow-y-auto px-6 pb-7 sm:px-10 lg:grid lg:grid-cols-[0.92fr_1.18fr] lg:items-center lg:gap-10 lg:overflow-hidden">
        <div className="flex flex-col items-start">
          <p className="text-sm font-medium text-amber-300">
            30 hard levels · {VEHICLES.length} world vehicles · ₹92K to ₹48 Cr
          </p>
          <h1
            className="font-display mt-2 text-5xl font-extrabold leading-[0.94] tracking-tight text-white sm:text-7xl"
            style={{ textWrap: 'balance' }}
          >
            Real machines. Raw stunts.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300">
            Launch real hypercars off skyscraper ramps — Bugatti Chiron, Koenigsegg Jesko, Pagani Utopia, Lamborghini Revuelto, Ferrari SF90, Rolls-Royce Phantom, plus Thar 4x4, G-Wagon, Hayabusa, and Activa 6G.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick(640);
                onPlay(nextLevel);
              }}
              className="flex items-center gap-2.5 rounded-xl bg-amber-500 px-7 py-3.5 text-base font-bold text-[#0b0d11] shadow-[0_8px_28px_rgba(245,158,11,0.35)] transition hover:bg-amber-400 active:translate-y-0.5 whitespace-nowrap shrink-0"
            >
              <Play className="h-5 w-5 fill-current" />
              Play Level {nextLevel}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick(540);
                onOpenLevels();
              }}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-white/14 whitespace-nowrap shrink-0"
            >
              <Map className="h-4 w-4 text-sky-400" />
              All 30 Levels
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick(540);
                onOpenGarage();
              }}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/8 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-white/14 whitespace-nowrap shrink-0"
            >
              <Warehouse className="h-4 w-4 text-amber-400" />
              Garage ({VEHICLES.length})
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#10141c]/90 p-4 shadow-2xl">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <span className="font-display text-2xl font-bold text-white sm:text-3xl">
                {active.brand} {active.shortName}
              </span>
              <span className="font-mono-num text-xs text-slate-300">
                <span className="font-bold text-amber-300">{active.priceLabel}</span>
                <span aria-hidden="true"> · </span>
                {active.horsepower} HP
                <span aria-hidden="true"> · </span>
                {active.topSpeedKmh} km/h
              </span>
            </div>
            <div className="relative mt-2 aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#090b10]">
              <VehiclePreview spec={active} livery={activeLivery} mode="hero" />
            </div>
          </div>

          {/* 8-vehicle instant showcase switcher */}
          <div className="grid grid-cols-4 gap-2">
            {featuredVehicles.map((v) => {
              const isSelected = v.id === save.selectedVehicle;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick(520);
                    onQuickSelectVehicle(v.id);
                  }}
                  className={`rounded-lg border px-2 py-2 text-center text-xs font-semibold transition truncate ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-[#131822]/85 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {v.shortName}
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};
