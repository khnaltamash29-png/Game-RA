import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Coins, Play, Settings, Wrench } from 'lucide-react';
import {
  GARAGE_BG_IMAGE,
  getTunedVehicle,
  getUpgradeCost,
  UPGRADE_KEYS,
  UPGRADE_META,
  VEHICLE_CATEGORIES,
  VEHICLE_MAP,
  VEHICLES,
} from '../game/vehicles';
import { GameSaveData, UpgradeKey, VehicleCategory, VehicleId } from '../game/types';
import { soundEngine } from '../game/audio';
import { VehiclePreview } from './VehiclePreview';

interface GarageScreenProps {
  save: GameSaveData;
  onSelectVehicle: (id: VehicleId) => void;
  onUpgrade: (vehicleId: VehicleId, key: UpgradeKey) => void;
  onLiveryAction: (vehicleId: VehicleId, liveryId: string) => void;
  onOpenSettings: () => void;
  onBack: () => void;
  onPlayNow: () => void;
}

export const GarageScreen: React.FC<GarageScreenProps> = ({
  save,
  onSelectVehicle,
  onUpgrade,
  onLiveryAction,
  onOpenSettings,
  onBack,
  onPlayNow,
}) => {
  const [category, setCategory] = useState<'all' | VehicleCategory>('all');

  const activeSpec = VEHICLE_MAP[save.selectedVehicle];
  const activeSave = save.vehicles[save.selectedVehicle];
  const tuned = getTunedVehicle(activeSpec, activeSave.upgrades);
  const currentLivery =
    activeSpec.liveries.find((l) => l.id === activeSave.liveryId) || activeSpec.liveries[0];

  const filteredVehicles = useMemo(() => {
    if (category === 'all') return VEHICLES;
    return VEHICLES.filter((v) => v.category === category);
  }, [category]);

  const kindLabel =
    activeSpec.category === 'hypercar'
      ? 'Hypercar'
      : activeSpec.category === 'suv'
        ? 'Luxury & SUV'
        : activeSpec.kind === 'car'
          ? 'Performance Car'
          : activeSpec.kind === 'scooter'
            ? 'Street Stunt Scooter'
            : 'Motorcycle';

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0b0d11] text-[#f2f4f7]">
      <img
        src={GARAGE_BG_IMAGE}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0d11] via-[#0b0d11]/75 to-[#0b0d11]/80" />

      <header className="relative z-10 flex items-center justify-between border-b border-white/10 px-5 py-3.5 sm:px-8">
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
            Garage ({VEHICLES.length})
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="font-mono-num hidden items-center gap-2 text-base font-bold text-amber-300 sm:flex">
            <Coins className="h-5 w-5 text-amber-400" />
            <span>{save.coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick(640);
              onPlayNow();
            }}
            className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-[#0b0d11] transition hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            Drive Now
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

      <div className="studio-scroll relative z-10 flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-8 lg:grid lg:grid-cols-[1.32fr_0.88fr] lg:items-stretch lg:overflow-hidden">
        <div className="flex min-h-0 flex-col justify-between gap-3">
          {/* Interactive category filter bar */}
          <div className="studio-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {VEHICLE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick(500);
                    setCategory(cat.id);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-[#0b0d11]'
                      : 'bg-white/8 text-slate-300 hover:bg-white/14 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Active showroom spotlight card */}
          <div className="relative flex min-h-[250px] flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#12161e]/92 p-5 shadow-2xl">
            <div className="z-10 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-amber-300">
                  {activeSpec.brand} · {activeSpec.engineLabel}
                  {activeSpec.cutoutMode === 'white' ? ' · Real Photo Track Model' : ''}
                </p>
                <h2 className="font-display mt-0.5 text-3xl font-extrabold leading-none tracking-tight text-white sm:text-5xl">
                  {activeSpec.name}
                </h2>
              </div>
              <div className="font-mono-num text-right">
                <div className="text-xl font-bold text-amber-300 sm:text-2xl">
                  {activeSpec.priceLabel}
                </div>
                <div className="text-xs text-slate-400">
                  {kindLabel} · {currentLivery.name}
                </div>
              </div>
            </div>

            <div className="relative my-2 flex min-h-[160px] max-h-[300px] flex-1 items-center justify-center overflow-hidden rounded-xl bg-[#090b10]">
              <VehiclePreview spec={activeSpec} livery={currentLivery} mode="hero" />
            </div>

            <div className="z-10 border-t border-white/10 pt-3">
              <div className="grid grid-cols-4 gap-3 text-left">
                <div>
                  <div className="text-[11px] text-slate-400">Power</div>
                  <div className="font-mono-num text-lg font-bold text-white sm:text-xl">
                    {tuned.horsepower} <span className="text-xs font-medium text-slate-400">HP</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Top Speed</div>
                  <div className="font-mono-num text-lg font-bold text-white sm:text-xl">
                    {tuned.topSpeedKmh} <span className="text-xs font-medium text-slate-400">km/h</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Engine</div>
                  <div className="font-mono-num text-lg font-bold text-white sm:text-xl">
                    {activeSpec.displacement}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Weight</div>
                  <div className="font-mono-num text-lg font-bold text-white sm:text-xl">
                    {activeSpec.weightKg} <span className="text-xs font-medium text-slate-400">kg</span>
                  </div>
                </div>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{activeSpec.summary}</p>
            </div>
          </div>

          {/* Scrollable horizontal fleet strip */}
          <div className="studio-scroll flex gap-2.5 overflow-x-auto pb-1">
            {filteredVehicles.map((v) => {
              const selected = v.id === save.selectedVehicle;
              const vSave = save.vehicles[v.id];
              const vLivery = v.liveries.find((l) => l.id === vSave?.liveryId) || v.liveries[0];
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick(560);
                    onSelectVehicle(v.id);
                  }}
                  className={`group flex w-[138px] shrink-0 flex-col overflow-hidden rounded-xl border p-2 text-left transition ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                      : 'border-white/10 bg-[#141922]/85 hover:border-white/25 hover:bg-[#1a202c]'
                  }`}
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md bg-[#090b10]">
                    <VehiclePreview spec={v} livery={vLivery} mode="thumb" />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <span className="font-display truncate text-base font-bold leading-none text-white">
                      {v.shortName}
                    </span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                  </div>
                  <div className="font-mono-num mt-0.5 flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-amber-300">{v.priceLabel}</span>
                    <span className="text-slate-400">{v.horsepower} HP</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="studio-scroll flex flex-col gap-5 lg:overflow-y-auto lg:pr-1">
          <section className="rounded-2xl border border-white/10 bg-[#12161e]/90 p-5">
            <h3 className="font-display text-xl font-bold tracking-tight text-white">
              Paint & Livery
            </h3>
            <div className="mt-3.5 flex flex-col gap-2.5">
              {activeSpec.liveries.map((liv) => {
                const unlocked = activeSave.unlockedLiveries.includes(liv.id);
                const equipped = activeSave.liveryId === liv.id;
                const canAfford = save.coins >= liv.cost;

                return (
                  <button
                    key={liv.id}
                    type="button"
                    onClick={() => {
                      if (equipped) return;
                      soundEngine.playClick(620);
                      onLiveryAction(activeSpec.id, liv.id);
                    }}
                    disabled={!unlocked && !canAfford}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                      equipped
                        ? 'border-amber-400/80 bg-amber-500/12'
                        : unlocked
                          ? 'border-white/10 bg-white/[0.03] hover:border-white/25'
                          : canAfford
                            ? 'border-white/10 bg-white/[0.03] hover:border-amber-400/50'
                            : 'cursor-not-allowed border-white/5 bg-white/[0.02] opacity-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-white/20">
                        <span className="h-full w-1/2" style={{ backgroundColor: liv.primary }} />
                        <span className="h-full w-1/2" style={{ backgroundColor: liv.accent }} />
                      </div>
                      <span className="truncate text-sm font-semibold text-white">{liv.name}</span>
                    </div>
                    <span className="font-mono-num ml-2 shrink-0 text-xs font-bold">
                      {equipped ? (
                        <span className="text-amber-400">Equipped</span>
                      ) : unlocked ? (
                        <span className="text-slate-300">Select</span>
                      ) : (
                        <span className={canAfford ? 'text-amber-300' : 'text-slate-500'}>
                          {liv.cost} coins
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#12161e]/90 p-5">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-xl font-bold tracking-tight text-white">
                Performance Upgrades
              </h3>
            </div>

            <div className="mt-4 flex flex-col gap-4">
              {UPGRADE_KEYS.map((key) => {
                const meta = UPGRADE_META[key];
                const lvl = activeSave.upgrades[key] || 0;
                const maxed = lvl >= 5;
                const cost = getUpgradeCost(key, lvl);
                const canAfford = save.coins >= cost && !maxed;

                return (
                  <div key={key} className="border-b border-white/10 pb-3.5 last:border-b-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-white">{meta.label}</div>
                        <div className="mt-0.5 text-xs text-slate-400">{meta.desc}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          soundEngine.playFlip(1);
                          onUpgrade(activeSpec.id, key);
                        }}
                        className={`font-mono-num shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                          maxed
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : canAfford
                              ? 'bg-amber-500 text-[#0b0d11] hover:bg-amber-400'
                              : 'cursor-not-allowed bg-white/5 text-slate-500'
                        }`}
                      >
                        {maxed ? 'MAX' : `${cost}`}
                      </button>
                    </div>
                    <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                      {[0, 1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-2 rounded-sm transition-colors ${
                            step < lvl ? 'bg-amber-400' : 'bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
