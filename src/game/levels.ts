import { BiomeId, LevelDef, LevelProp, TerrainPoint } from './types';

function smoothCurve(
  startX: number,
  startY: number,
  len: number,
  deltaY: number,
  steps = 8,
  curve: 'easeIn' | 'easeOut' | 'smooth' = 'smooth'
): TerrainPoint[] {
  const pts: TerrainPoint[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    let k = t;
    if (curve === 'easeIn') k = t * t;
    else if (curve === 'easeOut') k = 1 - (1 - t) * (1 - t);
    else k = t * t * (3 - 2 * t);
    pts.push({
      x: Math.round(startX + len * t),
      y: Math.round(startY + deltaY * k),
    });
  }
  return pts;
}

export function sampleLevelY(points: TerrainPoint[], x: number): number {
  if (x <= points[0].x) return points[0].y;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / Math.max(0.001, b.x - a.x);
      return a.y + (b.y - a.y) * t;
    }
  }
  return points[points.length - 1].y;
}

function buildCoinArc(
  idPrefix: string,
  startX: number,
  endX: number,
  baseY: number,
  arcHeight: number,
  count = 5
): LevelProp[] {
  const coins: LevelProp[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = Math.round(startX + (endX - startX) * t);
    const y = Math.round(baseY - Math.sin(t * Math.PI) * arcHeight);
    coins.push({
      id: `${idPrefix}_${i}`,
      kind: 'coin',
      x,
      y,
      w: 26,
      h: 26,
    });
  }
  return coins;
}

interface LevelBlueprint {
  id: number;
  name: string;
  biome: BiomeId;
  tierLabel: string;
  seed: number;
  segments: number;
  intensity: number; // 0.45 -> 1.18 (tougher, bigger, longer!)
  hasSeesaw?: boolean;
  hasContainers?: boolean;
  hasBoosts?: boolean;
  rings: number;
  crates: number;
  rampLabel: string;
}

const BLUEPRINTS: LevelBlueprint[] = [
  // Tier 1: Highway Yard (1-5) — Longer warmup with real ramps!
  { id: 1, name: 'Yard Ignition', biome: 'highway', tierLabel: '01. Highway Yard', seed: 11, segments: 7, intensity: 0.46, hasBoosts: true, rings: 3, crates: 4, rampLabel: 'Long Kickers' },
  { id: 2, name: 'Flip Alley Pro', biome: 'highway', tierLabel: '01. Highway Yard', seed: 23, segments: 8, intensity: 0.54, hasBoosts: true, rings: 4, crates: 5, rampLabel: 'Twin Boosters' },
  { id: 3, name: 'Steel Deck Run', biome: 'highway', tierLabel: '01. Highway Yard', seed: 37, segments: 8, intensity: 0.58, hasContainers: true, hasBoosts: true, rings: 4, crates: 5, rampLabel: 'Container Decks' },
  { id: 4, name: 'Overpass Rollers', biome: 'highway', tierLabel: '01. Highway Yard', seed: 49, segments: 9, intensity: 0.64, hasSeesaw: true, hasBoosts: true, rings: 4, crates: 6, rampLabel: 'Teeter Decks' },
  { id: 5, name: 'Dusk Mega Drop', biome: 'highway', tierLabel: '01. Highway Yard', seed: 61, segments: 10, intensity: 0.68, hasContainers: true, hasBoosts: true, rings: 5, crates: 7, rampLabel: 'Highway Boss' },

  // Tier 2: Harbor Docks (6-10)
  { id: 6, name: 'Cargo Pier Jump', biome: 'harbor', tierLabel: '02. Harbor Docks', seed: 73, segments: 9, intensity: 0.68, hasContainers: true, hasBoosts: true, rings: 5, crates: 6, rampLabel: 'Stacked Cargo' },
  { id: 7, name: 'Crane Shadow', biome: 'harbor', tierLabel: '02. Harbor Docks', seed: 89, segments: 10, intensity: 0.72, hasSeesaw: true, hasBoosts: true, rings: 5, crates: 7, rampLabel: 'Twin Seesaw' },
  { id: 8, name: 'Container Canyon', biome: 'harbor', tierLabel: '02. Harbor Docks', seed: 101, segments: 10, intensity: 0.76, hasContainers: true, hasBoosts: true, rings: 6, crates: 7, rampLabel: 'Steel Drop' },
  { id: 9, name: 'Breakwater Gaps', biome: 'harbor', tierLabel: '02. Harbor Docks', seed: 113, segments: 11, intensity: 0.79, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 6, crates: 8, rampLabel: 'Chained Air' },
  { id: 10, name: 'Dockyard Showdown', biome: 'harbor', tierLabel: '02. Harbor Docks', seed: 127, segments: 12, intensity: 0.82, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 7, crates: 8, rampLabel: 'Harbor Boss' },

  // Tier 3: Quarry Pass (11-15)
  { id: 11, name: 'Red Rock Ridge', biome: 'quarry', tierLabel: '03. Quarry Pass', seed: 139, segments: 11, intensity: 0.8, hasBoosts: true, rings: 6, crates: 7, rampLabel: 'Canyon Spine' },
  { id: 12, name: 'Quarry Bowl', biome: 'quarry', tierLabel: '03. Quarry Pass', seed: 151, segments: 12, intensity: 0.84, hasSeesaw: true, hasBoosts: true, rings: 6, crates: 8, rampLabel: 'Deep Compression' },
  { id: 13, name: 'Crusher Drops', biome: 'quarry', tierLabel: '03. Quarry Pass', seed: 163, segments: 12, intensity: 0.88, hasContainers: true, hasBoosts: true, rings: 7, crates: 8, rampLabel: 'Cliff Steppers' },
  { id: 14, name: 'Mesa Double-Flip', biome: 'quarry', tierLabel: '03. Quarry Pass', seed: 179, segments: 13, intensity: 0.9, hasSeesaw: true, hasBoosts: true, rings: 7, crates: 9, rampLabel: 'Big Air Mesa' },
  { id: 15, name: 'Apex Cliffline', biome: 'quarry', tierLabel: '03. Quarry Pass', seed: 191, segments: 14, intensity: 0.94, hasContainers: true, hasSeesaw: true, hasBoosts: true, rings: 8, crates: 9, rampLabel: 'Quarry Boss' },

  // Tier 4: Night Arena (16-20)
  { id: 16, name: 'Floodlight Opener', biome: 'stadium', tierLabel: '04. Night Arena', seed: 211, segments: 12, intensity: 0.88, hasBoosts: true, rings: 7, crates: 8, rampLabel: 'Arena Kickers' },
  { id: 17, name: 'Fire Ring Gauntlet', biome: 'stadium', tierLabel: '04. Night Arena', seed: 229, segments: 13, intensity: 0.92, hasContainers: true, hasBoosts: true, rings: 8, crates: 9, rampLabel: 'Ring Gauntlet' },
  { id: 18, name: 'Turbo Supercross', biome: 'stadium', tierLabel: '04. Night Arena', seed: 241, segments: 14, intensity: 0.96, hasSeesaw: true, hasBoosts: true, rings: 8, crates: 9, rampLabel: 'Triple Boost' },
  { id: 19, name: 'Crowdbreaker', biome: 'stadium', tierLabel: '04. Night Arena', seed: 257, segments: 14, intensity: 0.98, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 9, crates: 10, rampLabel: 'Heavy Air' },
  { id: 20, name: 'Arena Finale', biome: 'stadium', tierLabel: '04. Night Arena', seed: 277, segments: 15, intensity: 1.0, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 9, crates: 10, rampLabel: 'Stadium Boss' },

  // Tier 5: Hardcore Overdrive (21-25) — Longer, steeper, tougher combos!
  { id: 21, name: 'Overdrive Ridge', biome: 'quarry', tierLabel: '05. Hardcore Overdrive', seed: 307, segments: 14, intensity: 1.02, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 9, crates: 10, rampLabel: 'Double-Flip Hills' },
  { id: 22, name: 'Blackwater Run', biome: 'harbor', tierLabel: '05. Hardcore Overdrive', seed: 331, segments: 15, intensity: 1.04, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 9, crates: 11, rampLabel: 'Steel Gauntlet' },
  { id: 23, name: 'Midnight Express', biome: 'highway', tierLabel: '05. Hardcore Overdrive', seed: 353, segments: 15, intensity: 1.06, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 10, crates: 11, rampLabel: 'Highway Storm' },
  { id: 24, name: 'Redline Canyon', biome: 'quarry', tierLabel: '05. Hardcore Overdrive', seed: 379, segments: 16, intensity: 1.08, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 10, crates: 12, rampLabel: 'Extreme Bowl' },
  { id: 25, name: 'Hellfire Dock', biome: 'harbor', tierLabel: '05. Hardcore Overdrive', seed: 401, segments: 16, intensity: 1.1, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 11, crates: 12, rampLabel: 'Overdrive Boss' },

  // Tier 6: Rawach Master Series (26-30) — Marathon Championship Tracks!
  { id: 26, name: 'Nitro Spine', biome: 'stadium', tierLabel: '06. Rawach Masters', seed: 431, segments: 16, intensity: 1.1, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 11, crates: 12, rampLabel: 'Sky Launch' },
  { id: 27, name: 'Iron Seesaw Run', biome: 'harbor', tierLabel: '06. Rawach Masters', seed: 457, segments: 17, intensity: 1.12, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 11, crates: 13, rampLabel: 'Triple Teeter' },
  { id: 28, name: 'Titan Quarry', biome: 'quarry', tierLabel: '06. Rawach Masters', seed: 487, segments: 17, intensity: 1.14, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 12, crates: 13, rampLabel: 'Marathon Drops' },
  { id: 29, name: 'Shadow Highway', biome: 'highway', tierLabel: '06. Rawach Masters', seed: 509, segments: 18, intensity: 1.16, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 12, crates: 14, rampLabel: 'Endurance Run' },
  { id: 30, name: 'Grand Rawach 30', biome: 'stadium', tierLabel: '06. Rawach Masters', seed: 547, segments: 19, intensity: 1.18, hasSeesaw: true, hasContainers: true, hasBoosts: true, rings: 14, crates: 15, rampLabel: 'Ultimate Finale' },
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateLevel(bp: LevelBlueprint): LevelDef {
  const rand = mulberry32(bp.seed);
  const points: TerrainPoint[] = [
    { x: -380, y: 420 },
    { x: 0, y: 420 },
    { x: 460, y: 420 },
  ];
  const props: LevelProp[] = [];
  let cursorX = 460;
  let cursorY = 420;
  let ringBudget = bp.rings;
  let crateBudget = bp.crates;

  for (let i = 0; i < bp.segments; i++) {
    const roll = rand();
    const isFirst = i === 0;
    const scale = 0.78 + bp.intensity * 0.44;

    if (isFirst || roll < 0.36) {
      const boostBefore = bp.hasBoosts && (isFirst || i % 2 === 0 || bp.intensity > 0.7);
      if (boostBefore) {
        props.push({
          id: `boost_${bp.id}_${i}`,
          kind: 'boost',
          x: cursorX - 95,
          y: cursorY,
          w: 112,
          h: 16,
          angle: 0,
        });
      }

      const rampLen = Math.round(285 + rand() * 90);
      const rampRise = Math.round((96 + rand() * 62) * scale); // Taller, juicier airtime ramps!
      points.push(...smoothCurve(cursorX, cursorY, rampLen, -rampRise, 8, 'easeIn'));
      const peakX = cursorX + rampLen;
      const peakY = cursorY - rampRise;

      // Smooth bowl valley — steep enough for real challenge, smooth enough never to stall!
      const valleyLeft = Math.round(145 + rand() * 55);
      const valleyMid = Math.round(170 + rand() * 80);
      const valleyRight = Math.round(175 + rand() * 55);
      const bowlDepth = Math.round((78 + rand() * 52) * scale);
      const nextY = Math.min(520, Math.max(260, cursorY + Math.round((rand() - 0.42) * 85)));

      points.push(...smoothCurve(peakX, peakY, valleyLeft, bowlDepth, 5, 'smooth'));
      points.push({ x: peakX + valleyLeft + valleyMid, y: peakY + bowlDepth });
      const landPeakX = peakX + valleyLeft + valleyMid + valleyRight;
      const landPeakY = Math.min(peakY + 18, nextY - Math.round(32 + rand() * 28));
      points.push(
        ...smoothCurve(peakX + valleyLeft + valleyMid, peakY + bowlDepth, valleyRight, landPeakY - (peakY + bowlDepth), 6, 'smooth')
      );

      const catcherLen = Math.round(270 + rand() * 85);
      points.push(...smoothCurve(landPeakX, landPeakY, catcherLen, nextY - landPeakY, 6, 'easeOut'));

      if (ringBudget > 0) {
        props.push({
          id: `ring_${bp.id}_${i}`,
          kind: 'ring',
          x: peakX + Math.round((valleyLeft + valleyMid) * 0.55),
          y: peakY - Math.round(86 + rand() * 34 * scale),
          w: 118,
          h: 118,
        });
        ringBudget--;
      }

      props.push(
        ...buildCoinArc(
          `c_${bp.id}_${i}`,
          peakX + 15,
          landPeakX - 15,
          peakY - 40,
          Math.round(88 + rand() * 38),
          6
        )
      );

      cursorX = landPeakX + catcherLen;
      cursorY = nextY;
    } else if (bp.hasContainers && roll < 0.58) {
      const upLen = 280;
      const height = Math.round(92 + rand() * 44 * scale);
      points.push(...smoothCurve(cursorX, cursorY, upLen, -height, 8, 'smooth'));
      const topX = cursorX + upLen;
      const topY = cursorY - height;
      const deckLen = Math.round(330 + rand() * 160);
      points.push({ x: topX + deckLen, y: topY });

      props.push({
        id: `cont_${bp.id}_${i}`,
        kind: 'container',
        x: topX + deckLen * 0.5,
        y: topY + 62,
        w: deckLen - 14,
        h: 120,
        color: bp.biome === 'harbor' ? (i % 2 === 0 ? '#1d4f6e' : '#8c3526') : '#384152',
      });

      if (crateBudget > 0) {
        const cx = topX + Math.round(deckLen * 0.52);
        props.push({
          id: `crate_${bp.id}_${i}a`,
          kind: i % 2 === 0 ? 'crate' : 'barrel',
          x: cx,
          y: topY - 19,
          w: 36,
          h: 36,
        });
        props.push({
          id: `crate_${bp.id}_${i}b`,
          kind: i % 2 === 0 ? 'crate' : 'barrel',
          x: cx + 42,
          y: topY - 19,
          w: 36,
          h: 36,
        });
        props.push({
          id: `crate_${bp.id}_${i}c`,
          kind: i % 2 === 0 ? 'barrel' : 'crate',
          x: cx + 21,
          y: topY - 56,
          w: 36,
          h: 36,
        });
        crateBudget--;
      }

      const dropLen = 300;
      const nextY = Math.min(510, Math.max(290, cursorY + Math.round((rand() - 0.5) * 65)));
      points.push(...smoothCurve(topX + deckLen, topY, dropLen, nextY - topY, 7, 'smooth'));
      props.push(...buildCoinArc(`cc_${bp.id}_${i}`, topX + 40, topX + deckLen + 115, topY - 50, 50, 5));

      cursorX = topX + deckLen + dropLen;
      cursorY = nextY;
    } else if (bp.hasSeesaw && roll < 0.78) {
      const lead = 140;
      const bridgeLen = 340;
      points.push({ x: cursorX + lead, y: cursorY });
      points.push(...smoothCurve(cursorX + lead, cursorY, 60, 72, 3, 'smooth'));
      points.push({ x: cursorX + lead + bridgeLen - 60, y: cursorY + 72 });
      points.push(...smoothCurve(cursorX + lead + bridgeLen - 60, cursorY + 72, 60, -72, 3, 'smooth'));

      props.push({
        id: `see_${bp.id}_${i}`,
        kind: 'seesaw',
        x: cursorX + lead + bridgeLen * 0.5,
        y: cursorY + 5,
        w: bridgeLen - 12,
        h: 18,
        angle: -0.05,
        vAngle: 0,
      });

      if (ringBudget > 0 && rand() > 0.3) {
        props.push({
          id: `ring_s_${bp.id}_${i}`,
          kind: 'ring',
          x: cursorX + lead + bridgeLen + 135,
          y: cursorY - 98,
          w: 118,
          h: 118,
        });
        ringBudget--;
      }

      const exitLen = 260;
      points.push({ x: cursorX + lead + bridgeLen + exitLen, y: cursorY });
      cursorX += lead + bridgeLen + exitLen;
    } else {
      const hillW = Math.round(315 + rand() * 110);
      const hillH = Math.round((86 + rand() * 58) * scale);
      points.push(...smoothCurve(cursorX, cursorY, hillW, -hillH, 7, 'smooth'));
      const apexX = cursorX + hillW;
      const apexY = cursorY - hillH;

      const downW = Math.round(295 + rand() * 95);
      const valleyY = Math.min(520, Math.max(290, cursorY + Math.round(40 + rand() * 40)));
      points.push(...smoothCurve(apexX, apexY, downW, valleyY - apexY, 7, 'smooth'));

      if (crateBudget > 0) {
        props.push({
          id: `br_${bp.id}_${i}`,
          kind: rand() > 0.45 ? 'barrel' : 'crate',
          x: apexX + 20,
          y: apexY - 20,
          w: 36,
          h: 38,
        });
        crateBudget--;
      }

      props.push(...buildCoinArc(`ch_${bp.id}_${i}`, apexX - 90, apexX + 150, apexY - 40, 52, 5));
      cursorX = apexX + downW;
      cursorY = valleyY;
    }

    const flatLen = Math.round(190 + rand() * 110);
    if (bp.hasBoosts && rand() > 0.5) {
      props.push({
        id: `bst2_${bp.id}_${i}`,
        kind: 'boost',
        x: cursorX + 90,
        y: cursorY,
        w: 112,
        h: 16,
        angle: 0,
      });
    }
    points.push({ x: cursorX + flatLen, y: cursorY });
    cursorX += flatLen;
  }

  const finishX = cursorX + 320;
  points.push({ x: finishX + 640, y: cursorY });

  while (crateBudget > 0) {
    const px = cursorX - 240 + crateBudget * 48;
    if (px > 540 && px < finishX - 110) {
      const py = sampleLevelY(points, px);
      props.push({
        id: `crate_end_${bp.id}_${crateBudget}`,
        kind: crateBudget % 2 === 0 ? 'crate' : 'barrel',
        x: px,
        y: py - 19,
        w: 36,
        h: 38,
      });
    }
    crateBudget--;
  }

  if (ringBudget > 0) {
    const rx = Math.round(finishX - 120);
    props.push({
      id: `ring_fin_${bp.id}`,
      kind: 'ring',
      x: rx,
      y: sampleLevelY(points, rx) - 72,
      w: 118,
      h: 118,
    });
  }

  const parTime = Math.round((finishX / 480) * 10) / 10;

  return {
    id: bp.id,
    name: bp.name,
    biome: bp.biome,
    tierLabel: bp.tierLabel,
    distance: finishX,
    parTime: Math.max(15, parTime),
    targetScore: 1800 + bp.id * 340,
    rewardCoins: 300 + bp.id * 80,
    points,
    props,
    rampLabel: bp.rampLabel,
  };
}

export const LEVELS: LevelDef[] = BLUEPRINTS.map(generateLevel);

export const BIOME_LABELS: Record<BiomeId, string> = {
  highway: 'Highway Yard',
  harbor: 'Harbor Docks',
  quarry: 'Quarry Pass',
  stadium: 'Night Arena',
};

export const BIOME_PALETTES: Record<
  BiomeId,
  {
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    sunColor: string;
    sunGlow: string;
    sunDirX: number;
    mountainFar: string;
    mountainNear: string;
    earthTop: string;
    earthBottom: string;
    asphalt: string;
    asphaltEdge: string;
    concrete: string;
    stripe: string;
    atmosphere: string;
    shadowColor: string;
    cloudColor: string;
  }
> = {
  highway: {
    skyTop: '#101828',
    skyMid: '#3a3248',
    skyBottom: '#d98448',
    sunColor: '#ffe0a3',
    sunGlow: 'rgba(251, 165, 82, 0.38)',
    sunDirX: -0.65,
    mountainFar: '#272438',
    mountainNear: '#1a1a25',
    earthTop: '#2c221b',
    earthBottom: '#0e0c0a',
    asphalt: '#242830',
    asphaltEdge: '#596270',
    concrete: '#3b3733',
    stripe: '#f59e0b',
    atmosphere: 'rgba(251, 146, 60, 0.11)',
    shadowColor: 'rgba(5, 6, 10, 0.56)',
    cloudColor: 'rgba(255, 204, 153, 0.14)',
  },
  harbor: {
    skyTop: '#0d1b2c',
    skyMid: '#244666',
    skyBottom: '#8fb4c9',
    sunColor: '#e8f5ff',
    sunGlow: 'rgba(125, 211, 252, 0.32)',
    sunDirX: -0.45,
    mountainFar: '#1c3045',
    mountainNear: '#13202f',
    earthTop: '#252e38',
    earthBottom: '#0e1318',
    asphalt: '#1f262f',
    asphaltEdge: '#576578',
    concrete: '#333d47',
    stripe: '#38bdf8',
    atmosphere: 'rgba(125, 211, 252, 0.09)',
    shadowColor: 'rgba(5, 10, 18, 0.54)',
    cloudColor: 'rgba(219, 240, 255, 0.16)',
  },
  quarry: {
    skyTop: '#1c1b2c',
    skyMid: '#6e3f38',
    skyBottom: '#e39362',
    sunColor: '#ffe3b8',
    sunGlow: 'rgba(249, 115, 22, 0.34)',
    sunDirX: -0.72,
    mountainFar: '#54322b',
    mountainNear: '#36201a',
    earthTop: '#4e2e20',
    earthBottom: '#190f0a',
    asphalt: '#2e2520',
    asphaltEdge: '#7a5a48',
    concrete: '#4a382c',
    stripe: '#fb923c',
    atmosphere: 'rgba(251, 146, 60, 0.11)',
    shadowColor: 'rgba(12, 5, 3, 0.58)',
    cloudColor: 'rgba(255, 210, 165, 0.14)',
  },
  stadium: {
    skyTop: '#060a13',
    skyMid: '#0f1b30',
    skyBottom: '#26344d',
    sunColor: '#ffffff',
    sunGlow: 'rgba(255, 250, 220, 0.22)',
    sunDirX: -0.25,
    mountainFar: '#101827',
    mountainNear: '#0b0f18',
    earthTop: '#1f252e',
    earthBottom: '#090b10',
    asphalt: '#1c222b',
    asphaltEdge: '#4c5666',
    concrete: '#29303b',
    stripe: '#facc15',
    atmosphere: 'rgba(250, 204, 21, 0.08)',
    shadowColor: 'rgba(0, 0, 0, 0.65)',
    cloudColor: 'rgba(200, 218, 255, 0.08)',
  },
};
