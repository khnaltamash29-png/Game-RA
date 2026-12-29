import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Coins,
  Home,
  RotateCcw,
  Settings,
  Star,
  Volume2,
  VolumeX,
  Warehouse,
} from 'lucide-react';
import { StuntGameEngine } from './game/engine';
import { BIOME_LABELS, LEVELS } from './game/levels';
import {
  createDefaultSave,
  getTunedVehicle,
  getUpgradeCost,
  loadSave,
  persistSave,
  VEHICLE_MAP,
} from './game/vehicles';
import { soundEngine } from './game/audio';
import {
  GameSaveData,
  GameScreen,
  GameSettings,
  HudSnapshot,
  InputState,
  UpgradeKey,
  VehicleId,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import { GarageScreen } from './components/GarageScreen';
import { KadakControls } from './components/KadakControls';
import { SettingsModal } from './components/SettingsModal';

const INITIAL_INPUT: InputState = {
  gas: false,
  brake: false,
  rotLeft: false,
  rotRight: false,
  nitro: false,
};

const INITIAL_HUD: HudSnapshot = {
  phase: 'ACTIVE',
  levelId: 1,
  speedKmh: 0,
  rpmRatio: 0.1,
  nitroRatio: 1,
  progress: 0,
  timeSec: 0,
  score: 0,
  flips: 0,
  backflips: 0,
  frontflips: 0,
  ringsHit: 0,
  coinsEarned: 0,
  wheelieTime: 0,
  comboText: null,
  airAngleDeg: 0,
  crashReason: null,
  starsEarned: 0,
  isNewBest: false,
  isGrounded: true,
  frontWheelUp: false,
  rearWheelUp: false,
  rpmGear: 1,
};

export default function App() {
  const [save, setSave] = useState<GameSaveData>(() => {
    const loaded = loadSave();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [activeLevelId, setActiveLevelId] = useState<number>(1);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [input, setInput] = useState<InputState>(INITIAL_INPUT);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StuntGameEngine | null>(null);
  const saveRef = useRef<GameSaveData>(save);

  useEffect(() => {
    saveRef.current = save;
    persistSave(save);
    soundEngine.setMuted(save.muted);
    engineRef.current?.updateSettings(
      save.settings.flipSensitivity,
      save.settings.shadowQuality
    );
  }, [save]);

  const updateControl = useCallback((key: keyof InputState, active: boolean) => {
    setInput((prev) => {
      if (prev[key] === active) return prev;
      const next = { ...prev, [key]: active };
      engineRef.current?.setInput(next);
      return next;
    });
  }, []);

  const clearInputs = useCallback(() => {
    setInput(INITIAL_INPUT);
    engineRef.current?.setInput(INITIAL_INPUT);
  }, []);

  const handleLevelFinish = useCallback((snap: HudSnapshot) => {
    setSave((prev) => {
      const existing = prev.levels[snap.levelId];
      const bestStars = Math.max(existing?.stars || 0, snap.starsEarned);
      const bestTime =
        existing?.bestTime != null
          ? Math.min(existing.bestTime, snap.timeSec)
          : snap.timeSec;
      const bestScore = Math.max(existing?.bestScore || 0, snap.score);
      const nextUnlocked = Math.min(30, Math.max(prev.highestUnlockedLevel, snap.levelId + 1));
      return {
        ...prev,
        coins: prev.coins + snap.coinsEarned,
        highestUnlockedLevel: nextUnlocked,
        totalFlips: prev.totalFlips + snap.flips,
        totalWheelieSec: prev.totalWheelieSec + snap.wheelieTime,
        levels: {
          ...prev.levels,
          [snap.levelId]: {
            stars: bestStars,
            bestTime,
            bestScore,
            completed: true,
          },
        },
      };
    });
  }, []);

  useEffect(() => {
    if (screen !== 'PLAYING') {
      engineRef.current?.stop();
      engineRef.current = null;
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const currentSave = saveRef.current;
    const level = LEVELS.find((l) => l.id === activeLevelId) || LEVELS[0];
    const baseSpec = VEHICLE_MAP[currentSave.selectedVehicle];
    const vSave = currentSave.vehicles[currentSave.selectedVehicle];
    const tuned = getTunedVehicle(baseSpec, vSave.upgrades);
    const livery =
      baseSpec.liveries.find((l) => l.id === vSave.liveryId) || baseSpec.liveries[0];

    soundEngine.unlock();
    const engine = new StuntGameEngine(
      canvas,
      level,
      tuned,
      livery,
      (snap) => setHud(snap),
      handleLevelFinish
    );
    engine.updateSettings(
      currentSave.settings.flipSensitivity,
      currentSave.settings.shadowQuality
    );
    engineRef.current = engine;
    clearInputs();
    engine.start();

    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, [screen, activeLevelId, handleLevelFinish, clearInputs]);

  useEffect(() => {
    if (screen !== 'PLAYING' || settingsOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.code === 'KeyR' || e.code === 'Escape')) return;
      soundEngine.unlock();
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          updateControl('gas', true);
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          updateControl('brake', true);
          break;
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          updateControl('rotLeft', true);
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          updateControl('rotRight', true);
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyN':
          e.preventDefault();
          updateControl('nitro', true);
          break;
        case 'KeyR':
          e.preventDefault();
          soundEngine.playClick(500);
          clearInputs();
          engineRef.current?.reset();
          break;
        case 'Escape':
          e.preventDefault();
          clearInputs();
          setScreen('LEVELS');
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          updateControl('gas', false);
          break;
        case 'ArrowDown':
        case 'KeyS':
          updateControl('brake', false);
          break;
        case 'ArrowLeft':
        case 'KeyA':
          updateControl('rotLeft', false);
          break;
        case 'ArrowRight':
        case 'KeyD':
          updateControl('rotRight', false);
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyN':
          updateControl('nitro', false);
          break;
      }
    };

    const onBlur = () => clearInputs();

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, settingsOpen, updateControl, clearInputs]);

  const handleRestart = () => {
    soundEngine.unlock();
    soundEngine.playClick(520);
    clearInputs();
    engineRef.current?.reset();
  };

  const handleStartLevel = (levelId: number) => {
    soundEngine.unlock();
    setActiveLevelId(levelId);
    setScreen('PLAYING');
  };

  const handleSelectVehicle = (id: VehicleId) => {
    setSave((prev) => ({ ...prev, selectedVehicle: id }));
  };

  const handleUpgrade = (vehicleId: VehicleId, key: UpgradeKey) => {
    setSave((prev) => {
      const vData = prev.vehicles[vehicleId];
      const current = vData.upgrades[key] || 0;
      if (current >= 5) return prev;
      const cost = getUpgradeCost(key, current);
      if (prev.coins < cost) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        vehicles: {
          ...prev.vehicles,
          [vehicleId]: {
            ...vData,
            upgrades: {
              ...vData.upgrades,
              [key]: current + 1,
            },
          },
        },
      };
    });
  };

  const handleLiveryAction = (vehicleId: VehicleId, liveryId: string) => {
    setSave((prev) => {
      const spec = VEHICLE_MAP[vehicleId];
      const liv = spec.liveries.find((l) => l.id === liveryId);
      if (!liv) return prev;
      const vData = prev.vehicles[vehicleId];
      const owned = vData.unlockedLiveries.includes(liveryId);
      if (owned) {
        return {
          ...prev,
          vehicles: {
            ...prev.vehicles,
            [vehicleId]: { ...vData, liveryId },
          },
        };
      }
      if (prev.coins < liv.cost) return prev;
      return {
        ...prev,
        coins: prev.coins - liv.cost,
        vehicles: {
          ...prev.vehicles,
          [vehicleId]: {
            ...vData,
            liveryId,
            unlockedLiveries: [...vData.unlockedLiveries, liveryId],
          },
        },
      };
    });
  };

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const handleToggleMute = () => {
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleResetProgress = () => {
    setSave((prev) => ({
      ...createDefaultSave(),
      settings: prev.settings,
      muted: prev.muted,
    }));
    setScreen('TITLE');
  };

  const handleOpenSettings = () => {
    clearInputs();
    setSettingsOpen(true);
  };

  // Compute CSS rotation shell so players can literally play rotated +90° or -90°!
  const rot = save.settings.screenRotation;
  const isSideways = rot === 90 || rot === -90;
  const shellStyle = isSideways
    ? {
        position: 'fixed' as const,
        top: '50%',
        left: '50%',
        width: '100vh',
        height: '100vw',
        transform: `translate(-50%, -50%) rotate(${rot}deg)`,
        transformOrigin: 'center center',
        overflow: 'hidden',
      }
    : {
        position: 'fixed' as const,
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      };

  const levelDef = LEVELS.find((l) => l.id === activeLevelId) || LEVELS[0];
  const vehicleSpec = VEHICLE_MAP[save.selectedVehicle];

  return (
    <div style={shellStyle} className="bg-[#0b0d11]">
      {screen === 'TITLE' && (
        <TitleScreen
          save={save}
          onPlay={handleStartLevel}
          onOpenLevels={() => setScreen('LEVELS')}
          onOpenGarage={() => setScreen('GARAGE')}
          onOpenSettings={handleOpenSettings}
          onQuickSelectVehicle={handleSelectVehicle}
        />
      )}

      {screen === 'LEVELS' && (
        <LevelSelectScreen
          save={save}
          onSelectLevel={handleStartLevel}
          onOpenGarage={() => setScreen('GARAGE')}
          onOpenSettings={handleOpenSettings}
          onBack={() => setScreen('TITLE')}
        />
      )}

      {screen === 'GARAGE' && (
        <GarageScreen
          save={save}
          onSelectVehicle={handleSelectVehicle}
          onUpgrade={handleUpgrade}
          onLiveryAction={handleLiveryAction}
          onOpenSettings={handleOpenSettings}
          onBack={() => setScreen('TITLE')}
          onPlayNow={() => handleStartLevel(Math.min(30, save.highestUnlockedLevel))}
        />
      )}

      {screen === 'PLAYING' && (
        <div className="relative h-full w-full overflow-hidden bg-[#0b0d11] select-none">
          <canvas ref={canvasRef} className="block h-full w-full" />

          {/* Top unobtrusive motorsport HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 px-4 pt-3 sm:px-6 sm:pt-4">
            <div className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-[#0b0d11]/72 px-3.5 py-2 backdrop-blur-md">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-xl font-extrabold leading-none text-white sm:text-2xl">
                  L{levelDef.id} · {levelDef.name}
                </span>
                <span className="hidden text-xs font-medium text-amber-300/90 sm:inline">
                  {BIOME_LABELS[levelDef.biome]}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="relative h-2 w-32 overflow-hidden rounded-full bg-white/15 sm:w-44">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-[width] duration-75"
                    style={{ width: `${Math.round(hud.progress * 100)}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-bold text-slate-200">
                  {Math.round(hud.progress * 100)}%
                </span>
              </div>
            </div>

            <div className="hidden items-center gap-5 rounded-xl border border-white/10 bg-[#0b0d11]/72 px-4 py-2 backdrop-blur-md md:flex">
              <div className="text-center">
                <div className="font-mono-num text-xl font-bold leading-none text-white">
                  {hud.speedKmh}
                </div>
                <div className="text-[10px] text-slate-400">KM/H · G{hud.rpmGear}</div>
              </div>
              <div className="h-7 w-px bg-white/12" />
              <div className="text-center">
                <div className="font-mono-num text-xl font-bold leading-none text-amber-300">
                  {hud.score.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400">SCORE</div>
              </div>
              <div className="h-7 w-px bg-white/12" />
              <div className="text-center">
                <div className="font-mono-num text-xl font-bold leading-none text-sky-300">
                  {hud.flips}
                </div>
                <div className="text-[10px] text-slate-400">FLIPS</div>
              </div>
              <div className="h-7 w-px bg-white/12" />
              <div className="text-center">
                <div className="font-mono-num text-xl font-bold leading-none text-white">
                  {hud.timeSec.toFixed(1)}s
                </div>
                <div className="text-[10px] text-slate-400">{vehicleSpec.shortName}</div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <span className="font-mono-num hidden items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b0d11]/72 px-3 py-2 text-xs font-bold text-amber-300 backdrop-blur-md sm:flex">
                <Coins className="h-3.5 w-3.5 text-amber-400" />
                {(save.coins + hud.coinsEarned).toLocaleString()}
              </span>
              <button
                type="button"
                onClick={handleRestart}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0d11]/75 text-white backdrop-blur-md transition hover:bg-white/15"
                aria-label="Restart level"
                title="Restart (R)"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  clearInputs();
                  setScreen('GARAGE');
                }}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0d11]/75 text-amber-300 backdrop-blur-md transition hover:bg-white/15"
                aria-label="Open garage"
                title="Garage"
              >
                <Warehouse className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  clearInputs();
                  setScreen('LEVELS');
                }}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0d11]/75 text-slate-200 backdrop-blur-md transition hover:bg-white/15"
                aria-label="Exit to level map"
                title="Levels (Esc)"
              >
                <Home className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0d11]/75 text-slate-200 backdrop-blur-md transition hover:bg-white/15"
                aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
                title={save.muted ? 'Unmute' : 'Mute'}
              >
                {save.muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
              </button>
              <button
                type="button"
                onClick={handleOpenSettings}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0d11]/75 text-slate-200 backdrop-blur-md transition hover:bg-white/15"
                aria-label="Open settings"
                title="Settings"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>

          {hud.comboText && hud.phase === 'ACTIVE' && (
            <div className="pointer-events-none absolute left-1/2 top-20 z-20 -translate-x-1/2 sm:top-24">
              <div className="font-display whitespace-nowrap rounded-xl border border-amber-400/40 bg-[#0b0d11]/80 px-4 py-1 text-2xl font-extrabold tracking-wide text-amber-300 shadow-xl backdrop-blur-sm sm:text-3xl">
                {hud.comboText}
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-[106px] left-4 z-10 flex items-baseline gap-2 md:hidden">
            <span className="font-mono-num text-2xl font-bold text-white drop-shadow">
              {hud.speedKmh}
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-amber-300 drop-shadow">
              KM/H · {hud.score}
            </span>
          </div>

          <KadakControls
            input={input}
            nitroRatio={hud.nitroRatio}
            swapControls={save.settings.swapControls}
            buttonSize={save.settings.buttonSize}
            disabled={settingsOpen || (hud.phase !== 'ACTIVE' && hud.phase !== 'READY')}
            onControlChange={updateControl}
          />

          {hud.phase === 'CRASHED' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-[#12151c] p-6 text-center shadow-2xl">
                <h2 className="font-display text-5xl font-extrabold tracking-tight text-rose-400">
                  Wipeout
                </h2>
                <p className="mt-1 text-sm text-slate-300">{hud.crashReason || 'Hard landing'}</p>
                <div className="font-mono-num mt-5 grid grid-cols-3 gap-2 rounded-xl bg-white/[0.04] p-3">
                  <div>
                    <div className="text-[11px] text-slate-400">Progress</div>
                    <div className="text-lg font-bold text-white">{Math.round(hud.progress * 100)}%</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Score</div>
                    <div className="text-lg font-bold text-amber-300">{hud.score}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Flips</div>
                    <div className="text-lg font-bold text-sky-300">{hud.flips}</div>
                  </div>
                </div>
                <div className="mt-6 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      clearInputs();
                      setScreen('GARAGE');
                    }}
                    className="flex-1 rounded-xl border border-white/15 bg-white/8 py-3 text-sm font-semibold text-white transition hover:bg-white/14"
                  >
                    Garage
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex flex-[1.6] items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-[#0b0d11] transition hover:bg-amber-400"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Retry Level
                  </button>
                </div>
              </div>
            </div>
          )}

          {hud.phase === 'FINISHED' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-2xl border border-emerald-400/35 bg-[#12161e] p-6 text-center shadow-2xl">
                <p className="text-xs font-semibold text-emerald-300">
                  Level {levelDef.id} · {BIOME_LABELS[levelDef.biome]}
                </p>
                <h2 className="font-display mt-1 text-5xl font-extrabold tracking-tight text-white">
                  {levelDef.id === 30 ? 'Master Champion' : 'Stage Clear'}
                </h2>

                <div className="mt-3 flex items-center justify-center gap-2">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-9 w-9 transition-transform ${
                        s <= hud.starsEarned
                          ? 'scale-110 fill-amber-400 text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>

                <div className="font-mono-num mt-5 grid grid-cols-2 gap-3 rounded-xl bg-white/[0.04] p-4 text-left">
                  <div>
                    <div className="text-[11px] text-slate-400">Final Score</div>
                    <div className="text-xl font-bold text-white">{hud.score.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Finish Time</div>
                    <div className="text-xl font-bold text-white">{hud.timeSec.toFixed(1)}s</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Flips · Rings</div>
                    <div className="text-lg font-bold text-sky-300">
                      {hud.flips} · {hud.ringsHit}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Coins Earned</div>
                    <div className="text-lg font-bold text-amber-300">+{hud.coinsEarned}</div>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 py-3 text-sm font-semibold text-white transition hover:bg-white/14"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Replay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearInputs();
                      setScreen('GARAGE');
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 py-3 text-sm font-semibold text-amber-300 transition hover:bg-white/14"
                  >
                    <Warehouse className="h-4 w-4" />
                    Garage
                  </button>
                  {levelDef.id < 30 ? (
                    <button
                      type="button"
                      onClick={() => handleStartLevel(levelDef.id + 1)}
                      className="flex flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-3 text-sm font-bold text-[#0b0d11] transition hover:bg-amber-400"
                    >
                      Next Level
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        clearInputs();
                        setScreen('LEVELS');
                      }}
                      className="flex flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-[#0b0d11] transition hover:bg-emerald-400"
                    >
                      All Levels
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Unified Settings Modal rendered inside rotated shell so it stays upright too! */}
      {settingsOpen && (
        <SettingsModal
          settings={save.settings}
          muted={save.muted}
          onUpdateSettings={handleUpdateSettings}
          onToggleMute={handleToggleMute}
          onResetProgress={handleResetProgress}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
