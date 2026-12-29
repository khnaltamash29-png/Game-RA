export type VehicleCategory = 'hypercar' | 'supercar' | 'suv' | 'bike';

export type VehicleBodyStyle =
  | 'hypercar'
  | 'supercar'
  | 'coupe'
  | 'hatch'
  | 'luxury'
  | 'suv'
  | 'thar'
  | 'muscle'
  | 'superbike'
  | 'naked'
  | 'cruiser'
  | 'scooter'
  | 'commuter';

export type VehicleId =
  // Hypercars (₹9–50 Cr)
  | 'bugatti_chiron'
  | 'koenigsegg_jesko'
  | 'pagani_utopia'
  | 'lambo_revuelto'
  | 'ferrari_sf90'
  | 'rolls_phantom'
  | 'bugatti_tourbillon'
  | 'mclaren_w1'
  // Supercars & JDM
  | 'porsche_gt3rs'
  | 'gtr_r35'
  | 'nsx_types'
  | 'civic_type_r'
  | 'supra_mk4'
  | 'mustang_gt500'
  | 'audi_r8'
  | 'bmw_m4_csl'
  // Luxury, SUVs & Muscle
  | 'amg_g63'
  | 'lambo_urus'
  | 'mahindra_thar'
  | 'toyota_fortuner'
  | 'range_rover'
  | 'dodge_hellcat'
  // Bikes & Scooters
  | 'ninja_h2r'
  | 'hayabusa'
  | 's1000rr'
  | 'panigale_v4'
  | 'yamaha_r1m'
  | 'ktm_duke_390'
  | 're_continental_gt'
  | 'triumph_rocket3'
  | 'activa_6g'
  | 'hero_splendor';

export type BiomeId = 'highway' | 'harbor' | 'quarry' | 'stadium';

export type GameScreen = 'TITLE' | 'LEVELS' | 'GARAGE' | 'PLAYING';

export type PlayPhase = 'READY' | 'ACTIVE' | 'CRASHED' | 'FINISHED';

export type UpgradeKey = 'engine' | 'suspension' | 'rotation' | 'nitro';

export type ScreenRotationMode = 0 | 90 | -90;

export interface GameSettings {
  screenRotation: ScreenRotationMode;
  flipSensitivity: number; // 0.6 .. 1.6
  swapControls: boolean;
  buttonSize: 'normal' | 'large';
  shadowQuality: 'high' | 'performance';
}

export interface LiveryOption {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  rim: string;
  frame: string;
  cost: number;
}

export interface VehicleSpec {
  id: VehicleId;
  kind: 'bike' | 'scooter' | 'car';
  category: VehicleCategory;
  bodyStyle: VehicleBodyStyle;
  brand: string;
  name: string;
  shortName: string;
  priceLabel: string;
  engineLabel: string;
  displacement: string;
  horsepower: number;
  weightKg: number;
  topSpeedKmh: number;
  image?: string;
  flipImageX?: boolean;
  cutoutMode?: 'white';
  spriteRealScale?: number;
  spriteYOffset?: number;
  tailLightPos?: [number, number]; // normalized inside cropped sprite (0..1)
  headLightPos?: [number, number];
  exhaustPos?: [number, number];
  wheelRadius: number;
  wheelbase: number;
  chassisHeight: number;
  headClearance: number;
  suspensionRest: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  accelForce: number;
  brakeForce: number;
  maxSpeed: number;
  airTorque: number;
  groundTiltTorque: number;
  nitroThrust: number;
  grip: number;
  audioProfile:
    | 'hayabusa'
    | 'ninja'
    | 'bmw'
    | 'ducati'
    | 'activa'
    | 'civic'
    | 'gtr'
    | 'nsx'
    | 'w16'
    | 'v12'
    | 'v8'
    | 'luxury'
    | 'cruiser';
  summary: string;
  liveries: LiveryOption[];
}

export interface VehicleSaveData {
  upgrades: Record<UpgradeKey, number>;
  liveryId: string;
  unlockedLiveries: string[];
}

export interface LevelProgress {
  stars: number;
  bestTime: number | null;
  bestScore: number;
  completed: boolean;
}

export interface GameSaveData {
  coins: number;
  selectedVehicle: VehicleId;
  highestUnlockedLevel: number; // 1..30
  vehicles: Record<VehicleId, VehicleSaveData>;
  levels: Record<number, LevelProgress>;
  muted: boolean;
  settings: GameSettings;
  totalFlips: number;
  totalWheelieSec: number;
}

export interface TerrainPoint {
  x: number;
  y: number;
}

export type PropKind = 'container' | 'crate' | 'barrel' | 'seesaw' | 'boost' | 'ring' | 'coin';

export interface LevelProp {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  color?: string;
  broken?: boolean;
  collected?: boolean;
  vx?: number;
  vy?: number;
  vAngle?: number;
  triggered?: boolean;
}

export interface LevelDef {
  id: number;
  name: string;
  biome: BiomeId;
  tierLabel: string;
  distance: number;
  parTime: number;
  targetScore: number;
  rewardCoins: number;
  points: TerrainPoint[];
  props: LevelProp[];
  rampLabel?: string;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
  rotLeft: boolean;
  rotRight: boolean;
  nitro: boolean;
}

export interface HudSnapshot {
  phase: PlayPhase;
  levelId: number;
  speedKmh: number;
  rpmRatio: number;
  nitroRatio: number;
  progress: number;
  timeSec: number;
  score: number;
  flips: number;
  backflips: number;
  frontflips: number;
  ringsHit: number;
  coinsEarned: number;
  wheelieTime: number;
  comboText: string | null;
  airAngleDeg: number;
  crashReason: string | null;
  starsEarned: number;
  isNewBest: boolean;
  isGrounded: boolean;
  frontWheelUp: boolean;
  rearWheelUp: boolean;
  rpmGear: number;
}
