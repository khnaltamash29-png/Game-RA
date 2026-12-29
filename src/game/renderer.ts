import { BIOME_PALETTES, sampleLevelY } from './levels';
import { SurfaceSample } from './engine';
import { getProcessedSprite } from './sprites';
import { InputState, LevelDef, LevelProp, LiveryOption, VehicleSpec } from './types';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'smoke' | 'flame' | 'debris' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  sub?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export interface RenderVehicleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  rearWheelAngle: number;
  frontWheelAngle: number;
  rearComp: number;
  frontComp: number;
  riderLean: number;
  crashed: boolean;
  nitroActive: boolean;
  exhaustPop: number;
}

export interface RenderSceneParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  level: LevelDef;
  props: LevelProp[];
  vehicle: VehicleSpec;
  livery: LiveryOption;
  state: RenderVehicleState;
  input: InputState;
  cameraX: number;
  cameraY: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
  time: number;
  particles: Particle[];
  callouts: FloatingText[];
  skidMarks: SkidMark[];
  sampleGround: (x: number) => SurfaceSample;
  shadowQuality?: 'high' | 'performance';
}

// Cached offscreen procedural asphalt aggregate pattern for realistic road grain
let asphaltPatternCache: CanvasPattern | null = null;
let rockPatternCache: CanvasPattern | null = null;

function getAsphaltPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (asphaltPatternCache) return asphaltPatternCache;
  const off = document.createElement('canvas');
  off.width = 192;
  off.height = 192;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.fillStyle = 'rgba(0,0,0,0)';
  octx.fillRect(0, 0, 192, 192);
  // Realistic mineral aggregate speckles (crushed basalt + quartz flecks)
  for (let i = 0; i < 1150; i++) {
    const x = (i * 73 + (i % 7) * 11) % 192;
    const y = (i * 41 + (i % 5) * 17) % 192;
    const light = i % 3 === 0;
    const warm = i % 11 === 0;
    octx.fillStyle = warm
      ? 'rgba(180,170,155,0.08)'
      : light
        ? 'rgba(255,255,255,0.075)'
        : 'rgba(0,0,0,0.28)';
    octx.fillRect(x, y, i % 6 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
  }
  // Subtle horizontal tire wear bands & micro tar seam
  octx.fillStyle = 'rgba(0,0,0,0.16)';
  octx.fillRect(0, 34, 192, 4);
  octx.fillRect(0, 122, 192, 3);
  octx.strokeStyle = 'rgba(10,12,16,0.35)';
  octx.lineWidth = 1;
  octx.beginPath();
  octx.moveTo(42, 0);
  octx.lineTo(48, 38);
  octx.lineTo(39, 96);
  octx.lineTo(44, 192);
  octx.stroke();
  asphaltPatternCache = ctx.createPattern(off, 'repeat');
  return asphaltPatternCache;
}

function getRockPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (rockPatternCache) return rockPatternCache;
  const off = document.createElement('canvas');
  off.width = 128;
  off.height = 128;
  const octx = off.getContext('2d');
  if (!octx) return null;
  for (let i = 0; i < 60; i++) {
    const x = (i * 47) % 128;
    const y = (i * 71) % 128;
    const w = 10 + (i % 18);
    const h = 4 + (i % 8);
    octx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.04)';
    octx.fillRect(x, y, w, h);
  }
  rockPatternCache = ctx.createPattern(off, 'repeat');
  return rockPatternCache;
}

export function renderScene(p: RenderSceneParams): void {
  const { ctx, width, height, level, cameraX, cameraY, zoom, shakeX, shakeY, time } = p;
  const pal = BIOME_PALETTES[level.biome];

  // 1. Rich multi-stop sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.54, pal.skyMid);
  sky.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // 2. Celestial body + sun shafts / stadium glow
  const sunX = width * (level.biome === 'stadium' ? 0.5 : 0.76) - ((cameraX * 0.012) % 180);
  const sunY = height * (level.biome === 'stadium' ? 0.16 : 0.24);
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(width, height) * 0.42);
  glow.addColorStop(0, pal.sunGlow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  if (level.biome !== 'stadium') {
    // Diagonal volumetric god-ray light shafts
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = pal.sunColor;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(sunX - 20 + i * 28, sunY);
      ctx.lineTo(sunX + 20 + i * 38, sunY);
      ctx.lineTo(sunX - 380 + i * 160, height);
      ctx.lineTo(sunX - 500 + i * 160, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.min(58, width * 0.048), 0, Math.PI * 2);
    ctx.fillStyle = pal.sunColor;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    for (let i = 0; i < 32; i++) {
      const sx = (((i * 197.3 - cameraX * 0.025) % (width + 60)) + (width + 60)) % (width + 60) - 30;
      const sy = (i * 53.7) % (height * 0.4);
      const r = (i % 3 === 0 ? 1.8 : 1.0) * (0.75 + Math.sin(time * 2.2 + i) * 0.25);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft drifting parallax clouds
  drawClouds(ctx, width, height, cameraX * 0.03 + time * 8, pal.cloudColor);

  // 3. Far & near parallax silhouettes with atmospheric depth
  drawParallaxLayer(ctx, width, height, cameraX * 0.07, height * 0.62, 118, 0.0036, pal.mountainFar, 22);
  if (level.biome === 'harbor') {
    drawHarborCranes(ctx, width, height, cameraX * 0.14);
  } else if (level.biome === 'stadium') {
    drawStadiumTowers(ctx, width, height, cameraX * 0.18);
  } else if (level.biome === 'highway') {
    drawHighwayGantries(ctx, width, height, cameraX * 0.14);
  }
  drawParallaxLayer(ctx, width, height, cameraX * 0.17, height * 0.72, 74, 0.006, pal.mountainNear, 48);

  const haze = ctx.createLinearGradient(0, height * 0.42, 0, height);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(1, pal.atmosphere);
  ctx.fillStyle = haze;
  ctx.fillRect(0, height * 0.42, width, height * 0.58);

  // 4. World-space camera transform
  ctx.save();
  ctx.translate(width * 0.36 + shakeX, height * 0.56 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-cameraX, -cameraY);

  const viewLeft = cameraX - (width * 0.58) / zoom - 280;
  const viewRight = cameraX + (width * 0.92) / zoom + 280;

  // Back guardrails, bridge steel & light poles behind road surface
  drawRoadsideScenery(ctx, level, viewLeft, viewRight, pal.sunDirX, time);

  // Back halves of fire rings
  drawFireRingBack(ctx, p.props, viewLeft, viewRight, time);

  // Textured Terrain with highway steel guardrail, bridge truss piers, concrete retaining wall & asphalt grain
  drawTerrain(ctx, level, pal, viewLeft, viewRight, cameraY + height / zoom + 520, time);

  // Painted tire skid marks on asphalt
  drawSkidMarks(ctx, p.skidMarks);

  // Directional cast shadows for ALL props (shadow mapping pass!)
  if (p.shadowQuality !== 'performance') {
    drawPropShadows(ctx, p.props, level.points, viewLeft, viewRight, pal.sunDirX, pal.shadowColor);
  }

  // Start & Finish Gates (with cast shadows!)
  drawStartGate(ctx, level.points, pal.sunDirX, pal.shadowColor);
  drawFinishGate(ctx, level.distance, level.points, time, pal.sunDirX, pal.shadowColor);

  // Foreground physical props
  drawForegroundProps(ctx, p.props, viewLeft, viewRight, time);

  // Tire smoke behind vehicle
  drawParticles(ctx, p.particles, 'smoke');

  // === REALISTIC VEHICLE DYNAMIC SHADOW MAPPING ===
  if (p.shadowQuality !== 'performance') {
    drawVehicleShadowMap(ctx, p.vehicle, p.state, p.sampleGround, pal.sunDirX, pal.shadowColor);
  }

  // Sculpted, lit articulated vehicle & leaning stunt rider
  drawVehicle(ctx, p.vehicle, p.livery, p.state, p.input, time);

  // Bright FX particles (flames, sparks, debris, rings)
  drawParticles(ctx, p.particles, 'fg');

  // Front halves of fire rings
  drawFireRingFronts(ctx, p.props, viewLeft, viewRight, time);

  // Floating stunt callouts
  drawCallouts(ctx, p.callouts);

  ctx.restore();

  // 5. High-speed screen-space wind motion streaks when flying fast or firing nitro!
  const speed = Math.hypot(p.state.vx, p.state.vy);
  if (speed > 520 || p.state.nitroActive) {
    drawSpeedLines(ctx, width, height, speed, p.state.nitroActive, time);
  }
}

function drawClouds(ctx: CanvasRenderingContext2D, w: number, h: number, scrollX: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const cx = (((i * 340 - scrollX) % (w + 320)) + (w + 320)) % (w + 320) - 160;
    const cy = h * (0.14 + (i % 3) * 0.08);
    const rw = 120 + (i % 3) * 55;
    const rh = 20 + (i % 2) * 10;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - rw * 0.35, cy + 5, rw * 0.65, rh * 0.85, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + rw * 0.38, cy + 4, rw * 0.6, rh * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParallaxLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scrollX: number,
  baseY: number,
  amp: number,
  freq: number,
  color: string,
  phase: number
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  const step = 34;
  for (let sx = 0; sx <= w + step; sx += step) {
    const wx = sx + scrollX;
    const y =
      baseY -
      Math.abs(Math.sin(wx * freq + phase)) * amp * 0.72 -
      Math.sin(wx * freq * 2.1 + phase * 1.4) * amp * 0.28;
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawHarborCranes(ctx: CanvasRenderingContext2D, w: number, h: number, scrollX: number) {
  const spacing = 460;
  ctx.save();
  ctx.strokeStyle = 'rgba(18, 30, 44, 0.85)';
  ctx.lineWidth = 4;
  const startIdx = Math.floor(scrollX / spacing) - 1;
  for (let i = startIdx; i < startIdx + Math.ceil(w / spacing) + 3; i++) {
    const x = i * spacing - scrollX;
    const baseY = h * 0.76;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + 26, baseY - 210);
    ctx.lineTo(x + 68, baseY - 210);
    ctx.lineTo(x + 92, baseY);
    ctx.moveTo(x - 40, baseY - 195);
    ctx.lineTo(x + 175, baseY - 235);
    ctx.moveTo(x + 48, baseY - 210);
    ctx.lineTo(x + 48, baseY - 255);
    ctx.lineTo(x + 175, baseY - 235);
    ctx.lineTo(x + 48, baseY - 255);
    ctx.lineTo(x - 40, baseY - 195);
    ctx.stroke();
    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.arc(x + 48, baseY - 258, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHighwayGantries(ctx: CanvasRenderingContext2D, w: number, h: number, scrollX: number) {
  const spacing = 420;
  ctx.save();
  const startIdx = Math.floor(scrollX / spacing) - 1;
  for (let i = startIdx; i < startIdx + Math.ceil(w / spacing) + 3; i++) {
    const x = i * spacing - scrollX;
    const baseY = h * 0.74;
    ctx.fillStyle = 'rgba(20, 22, 32, 0.72)';
    ctx.fillRect(x, baseY - 118, 7, 118);
    ctx.fillRect(x - 28, baseY - 118, 63, 5);
    const lGlow = ctx.createRadialGradient(x + 3, baseY - 108, 2, x + 3, baseY - 108, 34);
    lGlow.addColorStop(0, 'rgba(255, 206, 120, 0.5)');
    lGlow.addColorStop(1, 'rgba(255, 206, 120, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(x + 3, baseY - 108, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStadiumTowers(ctx: CanvasRenderingContext2D, w: number, h: number, scrollX: number) {
  const spacing = 390;
  ctx.save();
  const startIdx = Math.floor(scrollX / spacing) - 1;
  for (let i = startIdx; i < startIdx + Math.ceil(w / spacing) + 3; i++) {
    const x = i * spacing - scrollX;
    const baseY = h * 0.72;
    ctx.fillStyle = '#182233';
    ctx.fillRect(x, baseY - 230, 10, 230);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 26, baseY - 252, 62, 26);
    const cone = ctx.createLinearGradient(x + 5, baseY - 230, x + 5, baseY + 120);
    cone.addColorStop(0, 'rgba(254, 249, 195, 0.28)');
    cone.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(x - 20, baseY - 230);
    ctx.lineTo(x + 30, baseY - 230);
    ctx.lineTo(x + 125, baseY + 140);
    ctx.lineTo(x - 115, baseY + 140);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    for (let b = 0; b < 4; b++) {
      ctx.fillRect(x - 20 + b * 14, baseY - 246, 10, 14);
    }
  }
  ctx.restore();
}

function drawRoadsideScenery(
  ctx: CanvasRenderingContext2D,
  level: LevelDef,
  viewLeft: number,
  viewRight: number,
  sunDirX: number,
  time: number
) {
  const startX = Math.floor(viewLeft / 220) * 220;
  ctx.save();
  for (let gx = startX; gx <= viewRight; gx += 220) {
    if (gx < 200 || gx > level.distance - 100) continue;
    const gy = sampleLevelY(level.points, gx);
    const gNext = sampleLevelY(level.points, gx + 40);
    const slope = gNext - gy;

    // Steel crash-guardrail post every 220px
    ctx.fillStyle = '#334155';
    ctx.fillRect(gx - 3, gy - 26, 6, 26);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(gx - 2, gy - 25, 2, 24);

    // Subtle light pole every 440px
    if (Math.abs(gx) % 440 === 0) {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(gx - 3.5, gy - 126, 7, 126);
      ctx.fillStyle = '#475569';
      ctx.fillRect(gx - 22, gy - 130, 44, 7);
      const bulb = ctx.createRadialGradient(gx, gy - 124, 2, gx, gy - 124, 34);
      bulb.addColorStop(0, level.biome === 'stadium' ? 'rgba(255,250,205,0.9)' : 'rgba(255,214,150,0.48)');
      bulb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bulb;
      ctx.beginPath();
      ctx.arc(gx, gy - 124, 34, 0, Math.PI * 2);
      ctx.fill();
      // Pole cast shadow onto terrain
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.moveTo(gx - 2, gy);
      ctx.lineTo(gx + 3, gy);
      ctx.lineTo(gx + sunDirX * 72, gy + 16);
      ctx.closePath();
      ctx.fill();
    }

    // Distance marker board + fluttering checkered motorsport flag every 880px
    if (Math.abs(gx) % 880 === 0) {
      const meters = Math.round((gx / level.distance) * 100);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(gx - 2, gy - 68, 4, 68);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(gx - 24, gy - 88, 48, 22);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx - 24, gy - 88, 48, 22);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${meters}%`, gx, gy - 73);
      ctx.textAlign = 'start';

      // Tall fluttering trackside pennant flag
      const wave = Math.sin(time * 7 + gx * 0.01) * 5;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx + 34, gy);
      ctx.lineTo(gx + 34, gy - 92);
      ctx.stroke();
      ctx.fillStyle = meters >= 75 ? '#10b981' : '#dc2626';
      ctx.beginPath();
      ctx.moveTo(gx + 34, gy - 92);
      ctx.lineTo(gx + 68, gy - 84 + wave);
      ctx.lineTo(gx + 34, gy - 74);
      ctx.closePath();
      ctx.fill();
    }

    // Yellow warning arrow sign & tire stack barrier right before upward stunt ramps!
    if (slope < -9) {
      ctx.fillStyle = '#111317';
      ctx.fillRect(gx + 18, gy - 12, 20, 12);
      ctx.fillStyle = '#1f242c';
      ctx.fillRect(gx + 18, gy - 23, 20, 10);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(gx + 18, gy - 14, 20, 2.5);

      ctx.fillStyle = '#334155';
      ctx.fillRect(gx - 2, gy - 58, 4, 58);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gx - 15, gy - 72, 30, 23);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(gx - 6, gy - 55);
      ctx.lineTo(gx + 5, gy - 63);
      ctx.moveTo(gx - 2, gy - 63);
      ctx.lineTo(gx + 5, gy - 63);
      ctx.lineTo(gx + 5, gy - 56);
      ctx.stroke();
    } else if (Math.abs(gx) % 660 === 0) {
      // Concrete highway jersey barrier with crisp reflectors
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(gx - 28, gy);
      ctx.lineTo(gx - 22, gy - 22);
      ctx.lineTo(gx + 22, gy - 22);
      ctx.lineTo(gx + 28, gy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(gx - 19, gy - 15, 11, 4.5);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(gx - 4, gy - 15, 11, 4.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(gx + 11, gy - 15, 9, 4.5);
    }
  }
  ctx.restore();
}

function drawTerrain(
  ctx: CanvasRenderingContext2D,
  level: LevelDef,
  pal: (typeof BIOME_PALETTES)[keyof typeof BIOME_PALETTES],
  viewLeft: number,
  viewRight: number,
  bottomY: number,
  time: number
) {
  const pts = level.points;
  let firstIdx = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pts[i + 1].x >= viewLeft) {
      firstIdx = Math.max(0, i);
      break;
    }
  }
  let lastIdx = pts.length - 1;
  for (let i = firstIdx; i < pts.length; i++) {
    if (pts[i].x > viewRight) {
      lastIdx = i;
      break;
    }
  }

  // 0. Continuous corrugated steel W-beam highway guardrail behind road surface
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y - 16);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y - 16);
  }
  ctx.stroke();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y - 17);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y - 17);
  }
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y - 19);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y - 19);
  }
  ctx.stroke();
  ctx.restore();

  // 1. Deep earthen rock stratum fill + procedural rock texture
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, bottomY);
  for (let i = firstIdx; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y + 26);
  }
  ctx.lineTo(pts[lastIdx].x, bottomY);
  ctx.closePath();

  const earthGrad = ctx.createLinearGradient(0, 260, 0, bottomY);
  earthGrad.addColorStop(0, pal.earthTop);
  earthGrad.addColorStop(1, pal.earthBottom);
  ctx.fillStyle = earthGrad;
  ctx.fill();

  const rockPat = getRockPattern(ctx);
  if (rockPat) {
    ctx.fillStyle = rockPat;
    ctx.fill();
  }

  // Steel diagonal bridge cross-truss ribs along elevated retaining sections!
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let i = firstIdx; i < lastIdx; i += 3) {
    const a = pts[i];
    const b = pts[Math.min(lastIdx, i + 3)];
    if (a.y < 360 || b.y < 360) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 42);
      ctx.lineTo(b.x, b.y + 132);
      ctx.moveTo(b.x, b.y + 42);
      ctx.lineTo(a.x, a.y + 132);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 2. Concrete retaining wall fascia band with expansion joints & drainage holes
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y + 22);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y + 22);
  }
  for (let i = lastIdx; i >= firstIdx; i--) {
    ctx.lineTo(pts[i].x, pts[i].y + 48);
  }
  ctx.closePath();
  ctx.fillStyle = pal.concrete;
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = firstIdx; i < lastIdx; i += 2) {
    const a = pts[i];
    ctx.moveTo(a.x, a.y + 22);
    ctx.lineTo(a.x, a.y + 48);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let i = firstIdx; i < lastIdx; i += 4) {
    const a = pts[i];
    ctx.beginPath();
    ctx.arc(a.x + 12, a.y + 39, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Thick realistic asphalt highway driving ribbon
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  for (let i = lastIdx; i >= firstIdx; i--) {
    ctx.lineTo(pts[i].x, pts[i].y + 24);
  }
  ctx.closePath();
  ctx.fillStyle = pal.asphalt;
  ctx.fill();

  const asphaltPat = getAsphaltPattern(ctx);
  if (asphaltPat) {
    ctx.fillStyle = asphaltPat;
    ctx.fill();
  }

  // Painted yellow highway shoulder stripe along bottom of tarmac edge
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y + 20);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y + 20);
  }
  ctx.stroke();

  // Crisp dashed center lane stripe
  ctx.strokeStyle = pal.stripe;
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 22]);
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y + 11);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y + 11);
  }
  ctx.stroke();
  ctx.restore();

  // Sunlit top road bevel highlight (razor-sharp tire contact line!)
  ctx.strokeStyle = pal.asphaltEdge;
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();

  // Subtle recessed shadow bevel right underneath top edge
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[firstIdx].x, pts[firstIdx].y + 3);
  for (let i = firstIdx + 1; i <= lastIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y + 3);
  }
  ctx.stroke();

  // 4. Red/white motorsport rumble curbs + glowing ramp launch chevrons on steep jumps!
  const pulse = 0.65 + Math.sin(time * 9) * 0.35;
  for (let i = firstIdx; i < lastIdx; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = Math.max(1, b.x - a.x);
    const dy = b.y - a.y;
    const absSlope = Math.abs(dy) / dx;
    const upwardSlope = -dy / dx;
    if (absSlope > 0.15) {
      ctx.strokeStyle = i % 2 === 0 ? '#dc2626' : '#f1f5f9';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 1);
      ctx.lineTo(b.x, b.y + 1);
      ctx.stroke();
    }
    if (upwardSlope > 0.19 && i % 2 === 0) {
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5 + 11;
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-6, -5);
      ctx.lineTo(4, 0);
      ctx.lineTo(-6, 5);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSkidMarks(ctx: CanvasRenderingContext2D, marks: SkidMark[]) {
  if (marks.length === 0) return;
  ctx.save();
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.strokeStyle = `rgba(10, 10, 12, ${m.alpha})`;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPropShadows(
  ctx: CanvasRenderingContext2D,
  props: LevelProp[],
  points: { x: number; y: number }[],
  viewLeft: number,
  viewRight: number,
  sunDirX: number,
  shadowColor: string
) {
  ctx.save();
  for (const pr of props) {
    if (pr.x + pr.w < viewLeft || pr.x - pr.w > viewRight) continue;
    if ((pr.kind === 'crate' || pr.kind === 'barrel') && !pr.broken) {
      const gy = sampleLevelY(points, pr.x);
      ctx.fillStyle = shadowColor;
      ctx.beginPath();
      ctx.ellipse(pr.x + sunDirX * 14, gy + 2, pr.w * 0.65, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'seesaw') {
      const gy = sampleLevelY(points, pr.x);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(pr.x + sunDirX * 18, gy + 2, pr.w * 0.45, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'ring') {
      const gy = sampleLevelY(points, pr.x);
      const dist = Math.max(0, gy - pr.y);
      const scale = Math.max(0.35, 1 - dist / 480);
      ctx.fillStyle = `rgba(0,0,0,${0.32 * scale})`;
      ctx.beginPath();
      ctx.ellipse(pr.x + sunDirX * dist * 0.25, gy + 2, 42 * scale, 8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawVehicleShadowMap(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  state: RenderVehicleState,
  sampleGround: (x: number) => SurfaceSample,
  sunDirX: number,
  shadowColor: string
) {
  const halfWB = spec.wheelbase * 0.5;
  const cos = Math.cos(state.angle);

  // Sample exact terrain surface under chassis center, rear wheel & front wheel
  const midGround = sampleGround(state.x);
  const rearWorldX = state.x - cos * halfWB;
  const frontWorldX = state.x + cos * halfWB;
  const rearGround = sampleGround(rearWorldX);
  const frontGround = sampleGround(frontWorldX);

  const heightAboveGround = Math.max(0, midGround.y - state.y - spec.suspensionRest - spec.wheelRadius);
  const atten = Math.max(0.16, Math.exp(-heightAboveGround / 210));
  const spread = 1 + Math.min(1.1, heightAboveGround / 240);

  // 1. Directional projected full-body cast shadow following sun angle & road slope!
  ctx.save();
  const castOffsetX = sunDirX * (16 + heightAboveGround * 0.34);
  const castX = state.x + castOffsetX;
  const castGround = sampleGround(castX);
  ctx.translate(castX, castGround.y + 3);
  ctx.rotate(castGround.slopeAngle);

  const shadowW =
    (spec.kind === 'car'
      ? Math.max(98, spec.wheelbase * 0.92)
      : 66) * spread;
  const shadowH = (spec.kind === 'car' ? 14 : 11) * (0.9 + spread * 0.25);

  const grad = ctx.createRadialGradient(0, 0, shadowW * 0.12, 0, 0, shadowW);
  grad.addColorStop(0, shadowColor);
  grad.addColorStop(0.55, `rgba(0,0,0,${0.32 * atten})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = atten;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, shadowW, shadowH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Tight dark ambient-occlusion contact shadows directly under EACH tire!
  const rearH = Math.max(0, rearGround.y - (state.y + spec.suspensionRest + spec.wheelRadius));
  const frontH = Math.max(0, frontGround.y - (state.y + spec.suspensionRest + spec.wheelRadius));

  if (rearH < 90) {
    const a = (1 - rearH / 90) * 0.72;
    ctx.save();
    ctx.translate(rearWorldX, rearGround.y + 2);
    ctx.rotate(rearGround.slopeAngle);
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, spec.wheelRadius * (1.1 + rearH / 120), 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (frontH < 90) {
    const a = (1 - frontH / 90) * 0.72;
    ctx.save();
    ctx.translate(frontWorldX, frontGround.y + 2);
    ctx.rotate(frontGround.slopeAngle);
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, spec.wheelRadius * (1.1 + frontH / 120), 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFireRingBack(
  ctx: CanvasRenderingContext2D,
  props: LevelProp[],
  viewLeft: number,
  viewRight: number,
  time: number
) {
  for (const prop of props) {
    if (prop.kind !== 'ring') continue;
    if (prop.x < viewLeft || prop.x > viewRight) continue;
    ctx.save();
    ctx.translate(prop.x, prop.y);
    const rx = prop.w * 0.24;
    const ry = prop.h * 0.56;
    const hit = !!prop.triggered;
    ctx.strokeStyle = hit ? '#34d399' : '#fb923c';
    ctx.lineWidth = 9;
    ctx.shadowColor = hit ? '#10b981' : '#f97316';
    ctx.shadowBlur = hit ? 14 : 24;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();

    if (!hit) {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * 0.55 + (i / 5) * Math.PI * 0.9;
        const fx = Math.cos(a) * rx;
        const fy = Math.sin(a) * ry;
        const fh = 12 + Math.sin(time * 18 + i * 2) * 5;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f97316';
        ctx.beginPath();
        ctx.arc(fx, fy - fh * 0.35, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawFireRingFronts(
  ctx: CanvasRenderingContext2D,
  props: LevelProp[],
  viewLeft: number,
  viewRight: number,
  time: number
) {
  for (const prop of props) {
    if (prop.kind !== 'ring') continue;
    if (prop.x < viewLeft || prop.x > viewRight) continue;
    ctx.save();
    ctx.translate(prop.x, prop.y);
    const rx = prop.w * 0.24;
    const ry = prop.h * 0.56;
    const hit = !!prop.triggered;
    ctx.strokeStyle = hit ? '#6ee7b7' : '#fbbf24';
    ctx.lineWidth = 8;
    ctx.shadowColor = hit ? '#10b981' : '#f97316';
    ctx.shadowBlur = hit ? 10 : 22;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    if (!hit) {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.45 + (i / 4) * Math.PI * 0.9;
        const fx = Math.cos(a) * rx;
        const fy = Math.sin(a) * ry;
        const fh = 11 + Math.cos(time * 20 + i * 3) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#ea580c';
        ctx.beginPath();
        ctx.arc(fx, fy - fh * 0.3, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawForegroundProps(
  ctx: CanvasRenderingContext2D,
  props: LevelProp[],
  viewLeft: number,
  viewRight: number,
  time: number
) {
  for (const prop of props) {
    if (prop.x + prop.w < viewLeft || prop.x - prop.w > viewRight) continue;

    if (prop.kind === 'container') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      const cg = ctx.createLinearGradient(0, -prop.h / 2, 0, prop.h / 2);
      cg.addColorStop(0, prop.color || '#334155');
      cg.addColorStop(1, '#11161f');
      ctx.fillStyle = cg;
      ctx.fillRect(-prop.w / 2, -prop.h / 2, prop.w, prop.h);
      // Corrugated steel vertical ribs with sunlit side highlight
      for (let rx = -prop.w / 2 + 12; rx < prop.w / 2 - 8; rx += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(rx, -prop.h / 2 + 6, 6, prop.h - 12);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(rx + 6, -prop.h / 2 + 6, 2, prop.h - 12);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-prop.w / 2, -prop.h / 2, prop.w, prop.h);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-prop.w / 2, -prop.h / 2, prop.w, 6);
      ctx.restore();
    } else if (prop.kind === 'seesaw') {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-24, 62);
      ctx.lineTo(24, 62);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.rotate(prop.angle || 0);
      const pg = ctx.createLinearGradient(0, -prop.h / 2, 0, prop.h / 2);
      pg.addColorStop(0, '#d97706');
      pg.addColorStop(0.28, '#92400e');
      pg.addColorStop(1, '#451a03');
      ctx.fillStyle = pg;
      ctx.fillRect(-prop.w / 2, -prop.h / 2, prop.w, prop.h);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(-prop.w / 2, -prop.h / 2, 18, prop.h);
      ctx.fillRect(prop.w / 2 - 18, -prop.h / 2, 18, prop.h);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (prop.kind === 'boost') {
      ctx.save();
      ctx.translate(prop.x, prop.y - 4);
      ctx.rotate(prop.angle || 0);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-prop.w / 2, -6, prop.w, 12);
      const pulse = 0.72 + Math.sin(time * 14) * 0.28;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 3.5;
      for (let i = -3; i <= 3; i++) {
        const cx = i * 16 + ((time * 52) % 16) - 8;
        if (Math.abs(cx) > prop.w / 2 - 10) continue;
        ctx.beginPath();
        ctx.moveTo(cx - 5, -4);
        ctx.lineTo(cx + 3, 0);
        ctx.lineTo(cx - 5, 4);
        ctx.stroke();
      }
      ctx.restore();
    } else if (prop.kind === 'crate' && !prop.broken) {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.angle || 0);
      const cg = ctx.createLinearGradient(0, -prop.h / 2, 0, prop.h / 2);
      cg.addColorStop(0, '#b45309');
      cg.addColorStop(1, '#78350f');
      ctx.fillStyle = cg;
      ctx.fillRect(-prop.w / 2, -prop.h / 2, prop.w, prop.h);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-prop.w / 2, -prop.h / 2, prop.w, prop.h);
      ctx.beginPath();
      ctx.moveTo(-prop.w / 2, -prop.h / 2);
      ctx.lineTo(prop.w / 2, prop.h / 2);
      ctx.moveTo(prop.w / 2, -prop.h / 2);
      ctx.lineTo(-prop.w / 2, prop.h / 2);
      ctx.stroke();
      ctx.restore();
    } else if (prop.kind === 'barrel' && !prop.broken) {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.angle || 0);
      const bg = ctx.createLinearGradient(-prop.w / 2, 0, prop.w / 2, 0);
      bg.addColorStop(0, '#7f1d1d');
      bg.addColorStop(0.35, '#ef4444');
      bg.addColorStop(1, '#450a0a');
      ctx.fillStyle = bg;
      ctx.fillRect(-prop.w * 0.42, -prop.h / 2, prop.w * 0.84, prop.h);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-prop.w * 0.42, -5, prop.w * 0.84, 9);
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(-prop.w * 0.46, -prop.h / 2 + 2, prop.w * 0.92, 5);
      ctx.fillRect(-prop.w * 0.46, prop.h / 2 - 7, prop.w * 0.92, 5);
      ctx.restore();
    } else if (prop.kind === 'coin' && !prop.collected) {
      const bob = Math.sin(time * 5 + prop.x * 0.03) * 4;
      const spinW = Math.max(0.28, Math.abs(Math.cos(time * 4 + prop.x * 0.02)));
      ctx.save();
      ctx.translate(prop.x, prop.y + bob);
      ctx.fillStyle = '#f59e0b';
      ctx.shadowColor = 'rgba(245, 158, 11, 0.65)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11 * spinW, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawStartGate(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[], sunDirX: number, shadowColor: string) {
  const y = sampleLevelY(points, 85);
  ctx.save();
  ctx.translate(85, y);
  // Cast ground shadow
  ctx.fillStyle = shadowColor;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(6, 0);
  ctx.lineTo(sunDirX * 84, 16);
  ctx.lineTo(sunDirX * 72, 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-6, -112, 12, 112);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-10, -118, 96, 22);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 14px "Barlow Condensed", sans-serif';
  ctx.fillText('START', 22, -102);
  ctx.restore();
}

function drawFinishGate(
  ctx: CanvasRenderingContext2D,
  finishX: number,
  points: { x: number; y: number }[],
  time: number,
  sunDirX: number,
  shadowColor: string
) {
  const y = sampleLevelY(points, finishX);
  ctx.save();
  ctx.translate(finishX, y);
  // Cast ground shadow
  ctx.fillStyle = shadowColor;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(8, 0);
  ctx.lineTo(sunDirX * 120, 22);
  ctx.lineTo(sunDirX * 102, 22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-8, -168, 16, 168);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(-8, -168, 16, 168);

  const bw = 34;
  const bh = 160;
  ctx.save();
  ctx.translate(0, -168);
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(-bw / 2 + col * (bw / 2), row * (bh / 10), bw / 2, bh / 10);
    }
  }
  ctx.restore();

  const glow = 0.65 + Math.sin(time * 7) * 0.35;
  ctx.fillStyle = `rgba(16, 185, 129, ${glow})`;
  ctx.shadowColor = '#10b981';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, -175, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#09090b';
    ctx.fillRect(-30 + i * 10, -2, 10, 6);
  }
  ctx.restore();
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  ctx.save();
  ctx.translate(state.x, state.y);
  ctx.rotate(state.angle);

  // 1. REAL PHOTOREALISTIC CUTOUT SPRITE (Bugatti Chiron, Jesko, Pagani, Revuelto, SF90, Rolls-Royce!)
  if (spec.cutoutMode === 'white' && spec.image) {
    const sprite = getProcessedSprite(spec.image, !!spec.flipImageX);
    if (sprite) {
      drawPhotorealisticCarSprite(ctx, spec, livery, state, input, time, sprite);
      ctx.restore();
      return;
    }
  }

  // 2. Upgraded authentic multi-pass silhouettes for every other world vehicle!
  if (spec.id === 'gtr_r35') {
    drawNissanGTR(ctx, spec, livery, state, input, time);
  } else if (spec.id === 'nsx_types') {
    drawHondaNSX(ctx, spec, livery, state, input, time);
  } else if (spec.id === 'civic_type_r') {
    drawHondaCivic(ctx, spec, livery, state, input, time);
  } else if (spec.bodyStyle === 'suv' || spec.bodyStyle === 'thar') {
    drawHeavySUV(ctx, spec, livery, state, input, time);
  } else if (spec.bodyStyle === 'luxury') {
    drawLuxurySedan(ctx, spec, livery, state, input, time);
  } else if (spec.bodyStyle === 'muscle') {
    drawMuscleCar(ctx, spec, livery, state, input, time);
  } else if (spec.bodyStyle === 'hypercar' || spec.bodyStyle === 'supercar') {
    drawExoticHypercar(ctx, spec, livery, state, input, time);
  } else if (spec.bodyStyle === 'coupe') {
    drawNissanGTR(ctx, spec, livery, state, input, time);
  } else if (spec.kind === 'scooter') {
    drawActivaScooter(ctx, spec, livery, state, input, time);
  } else if (spec.bodyStyle === 'naked' || spec.bodyStyle === 'cruiser' || spec.bodyStyle === 'commuter') {
    drawStreetOrCruiserBike(ctx, spec, livery, state, input, time);
  } else {
    drawSuperbike(ctx, spec, livery, state, input, time);
  }

  ctx.restore();
}

function drawPhotorealisticCarSprite(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number,
  sprite: NonNullable<ReturnType<typeof getProcessedSprite>>
) {
  const halfWB = spec.wheelbase * 0.5;
  const spanNorm = Math.max(0.42, sprite.frontWheelX - sprite.rearWheelX);
  const drawW = spec.wheelbase / spanNorm;
  const drawH = drawW / sprite.aspect;

  const avgComp = (state.rearComp + state.frontComp) * 0.5;
  const compLift = avgComp * 4.5;
  const tireBottomWorldY = spec.suspensionRest + spec.wheelRadius + 1;

  // Align horizontal center so detected rear & front wheels sit squarely on -halfWB and +halfWB
  const wheelMidNorm = (sprite.rearWheelX + sprite.frontWheelX) * 0.5;
  const drawX = -wheelMidNorm * drawW;
  const drawY = tireBottomWorldY - sprite.tireBottomY * drawH + compLift;

  // Exhaust flame emerging straight from actual tailpipe position
  if (state.nitroActive || state.exhaustPop > 0.05) {
    const [exX, exY] = spec.exhaustPos || [0.02, 0.65];
    const fx = drawX + exX * drawW;
    const fy = drawY + exY * drawH;
    const fLen = state.nitroActive ? 92 : 44 * state.exhaustPop;
    drawExhaustFlame(ctx, fx, fy, fLen, 0.02, state.nitroActive, time);
  }

  // Headlight volumetric projection cone
  if (!state.crashed) {
    const [hxN, hyN] = spec.headLightPos || [0.96, 0.5];
    const hx = drawX + hxN * drawW;
    const hy = drawY + hyN * drawH;
    const beam = ctx.createLinearGradient(hx, hy, hx + 240, hy + 18);
    beam.addColorStop(0, 'rgba(240, 249, 255, 0.38)');
    beam.addColorStop(1, 'rgba(240, 249, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 5);
    ctx.lineTo(hx + 240, hy - 48);
    ctx.lineTo(hx + 240, hy + 54);
    ctx.lineTo(hx, hy + 6);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle underbody ambient shadow darkening beneath chassis skirts
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, tireBottomWorldY - 4, drawW * 0.36, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Draw the REAL photorealistic cutout photograph!
  ctx.save();
  // Slight pitch micro-reaction under suspension imbalance
  const tiltDelta = (state.rearComp - state.frontComp) * 0.05;
  ctx.rotate(tiltDelta);
  ctx.drawImage(sprite.canvas, drawX, drawY, drawW, drawH);

  // Subtle color tint glaze only when player switches to an alternate custom livery
  if (livery.id !== spec.liveries[0].id) {
    ctx.save();
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = livery.primary;
    ctx.fillRect(drawX + drawW * 0.05, drawY + drawH * 0.08, drawW * 0.9, drawH * 0.65);
    ctx.restore();
  }

  // Subtle spinning wheel motion-blur arc overlay when rolling fast (keeps real rims crisp!)
  const speed = Math.hypot(state.vx, state.vy);
  if (speed > 75) {
    const blurAlpha = Math.min(0.45, ((speed - 75) / 560) * 0.45);
    const wheelCenters: [number, number, number][] = [
      [-halfWB, tireBottomWorldY - spec.wheelRadius + compLift * 0.5, state.rearWheelAngle],
      [halfWB, tireBottomWorldY - spec.wheelRadius + compLift * 0.5, state.frontWheelAngle],
    ];
    for (const [wx, wy, ang] of wheelCenters) {
      const r = Math.min(spec.wheelRadius * 0.64, drawH * sprite.wheelR * 0.62);
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(ang);
      ctx.strokeStyle = `rgba(226, 232, 240, ${blurAlpha})`;
      ctx.lineWidth = 2.4;
      for (let s = 0; s < 4; s++) {
        const a0 = (s * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, a0, a0 + 0.52);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Active glowing brake light bloom on real taillight location
  if (input.brake) {
    const [txN, tyN] = spec.tailLightPos || [0.025, 0.46];
    const tx = drawX + txN * drawW;
    const ty = drawY + tyN * drawH;
    const glow = ctx.createRadialGradient(tx, ty, 2, tx, ty, 24);
    glow.addColorStop(0, 'rgba(255, 38, 70, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 25, 50, 0.55)');
    glow.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, ty, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawExoticHypercar(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    drawExhaustFlame(ctx, -104, 8, state.nitroActive ? 92 : 42 * state.exhaustPop, 0.02, state.nitroActive, time);
  }

  if (!state.crashed) {
    const beam = ctx.createLinearGradient(96, -4, 320, 12);
    beam.addColorStop(0, 'rgba(240, 249, 255, 0.36)');
    beam.addColorStop(1, 'rgba(240, 249, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(96, -8);
    ctx.lineTo(320, -48);
    ctx.lineTo(320, 44);
    ctx.lineTo(96, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Ground-effect carbon diffuser & side skirt
  ctx.fillStyle = '#0a0c10';
  ctx.fillRect(-102, 8, 206, 6);

  // Sleek low-slung sculpted hypercar wedge body
  const carGrad = ctx.createLinearGradient(0, -38, 0, 12);
  carGrad.addColorStop(0, livery.primary);
  carGrad.addColorStop(0.5, livery.primary);
  carGrad.addColorStop(1, '#090b10');
  ctx.fillStyle = carGrad;
  ctx.beginPath();
  ctx.moveTo(-102, 10);
  ctx.lineTo(-104, -10);
  ctx.quadraticCurveTo(-84, -22, -46, -24);
  ctx.quadraticCurveTo(-18, -40, 24, -36);
  ctx.quadraticCurveTo(60, -20, 104, -4);
  ctx.lineTo(106, 10);
  ctx.closePath();
  ctx.fill();

  // Signature carbon aero intake cavity
  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.moveTo(-36, -18);
  ctx.lineTo(2, -16);
  ctx.lineTo(-14, 6);
  ctx.lineTo(-42, 6);
  ctx.closePath();
  ctx.fill();

  // Accent pinstripe along shoulder
  ctx.strokeStyle = livery.accent;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-88, -12);
  ctx.quadraticCurveTo(-20, -22, 84, -4);
  ctx.stroke();

  // Teardrop glass cockpit canopy with crisp sky reflection
  const glass = ctx.createLinearGradient(0, -35, 0, -14);
  glass.addColorStop(0, '#0f172a');
  glass.addColorStop(0.5, '#1e293b');
  glass.addColorStop(1, '#020617');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.quadraticCurveTo(-4, -35, 22, -32);
  ctx.lineTo(54, -14);
  ctx.lineTo(-16, -14);
  ctx.closePath();
  ctx.fill();

  // Swan-neck active carbon wing (extra tall on GT3 RS!)
  const wingH = spec.id === 'porsche_gt3rs' ? -44 : -32;
  ctx.fillStyle = '#0f1218';
  ctx.fillRect(-94, wingH + 2, 5, Math.abs(wingH) - 10);
  ctx.beginPath();
  ctx.moveTo(-110, wingH);
  ctx.lineTo(-76, wingH + 4);
  ctx.lineTo(-78, wingH + 9);
  ctx.lineTo(-108, wingH + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = livery.accent;
  ctx.fillRect(-110, wingH, 4, 8);

  // Specular metallic roof highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, -32);
  ctx.quadraticCurveTo(10, -36, 36, -24);
  ctx.stroke();

  // Headlight DRL & brake bar
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(88, -6, 13, 4);
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#b91c1c';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 18;
  }
  ctx.fillRect(-104, -14, 8, 5);
  ctx.shadowBlur = 0;

  // Recessed dark wheel arches
  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.arc(rearX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(frontX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, true);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, true);
}

function drawHeavySUV(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);
  const isThar = spec.bodyStyle === 'thar';
  const isUrus = spec.id === 'lambo_urus';

  if (state.nitroActive || state.exhaustPop > 0.05) {
    drawExhaustFlame(ctx, -96, 10, state.nitroActive ? 80 : 38 * state.exhaustPop, 0.02, state.nitroActive, time);
  }

  // Long-travel coilover shock struts
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(rearX, -8);
  ctx.lineTo(rearX, rearY);
  ctx.moveTo(frontX, -8);
  ctx.lineTo(frontX, frontY);
  ctx.stroke();

  const bodyGrad = ctx.createLinearGradient(0, -64, 0, 14);
  bodyGrad.addColorStop(0, livery.primary);
  bodyGrad.addColorStop(0.65, livery.primary);
  bodyGrad.addColorStop(1, '#111827');
  ctx.fillStyle = bodyGrad;

  ctx.beginPath();
  if (isUrus) {
    ctx.moveTo(-98, 12);
    ctx.lineTo(-98, -22);
    ctx.lineTo(-68, -48);
    ctx.lineTo(14, -50);
    ctx.lineTo(54, -22);
    ctx.lineTo(96, -12);
    ctx.lineTo(99, 12);
  } else {
    // Classic commanding boxy SUV / G-Wagon / Thar / Fortuner stance
    ctx.moveTo(-92, 12);
    ctx.lineTo(-94, -56);
    ctx.lineTo(20, -56);
    ctx.lineTo(38, -22);
    ctx.lineTo(92, -20);
    ctx.lineTo(96, 12);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Matte black rock-slider cladding & wheel flares
  ctx.fillStyle = '#0f1218';
  ctx.fillRect(-94, 6, 190, 7);

  // Tailgate-mounted spare wheel for Thar & G-Wagon
  if (isThar || spec.id === 'amg_g63') {
    ctx.fillStyle = '#111317';
    ctx.fillRect(-106, -42, 13, 38);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(-106, -42, 13, 38);
  }

  // Side windows
  ctx.fillStyle = '#0f172a';
  if (isUrus) {
    ctx.beginPath();
    ctx.moveTo(-64, -24);
    ctx.lineTo(-42, -43);
    ctx.lineTo(12, -43);
    ctx.lineTo(42, -22);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(-82, -49, 44, 24);
    ctx.fillRect(-30, -49, 42, 24);
    ctx.fillRect(18, -49, 16, 24);
  }

  // Top metallic highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-88, -55);
  ctx.lineTo(isUrus ? 14 : 20, isUrus ? -49 : -55);
  ctx.stroke();

  // Lights
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(88, -14, 7, 8);
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#b91c1c';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 14;
  }
  ctx.fillRect(-95, -20, 6, 14);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.arc(rearX, 11, spec.wheelRadius + 6, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(frontX, 11, spec.wheelRadius + 6, Math.PI, 0);
  ctx.fill();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, true);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, true);
}

function drawLuxurySedan(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  drawHeavySUV(ctx, spec, livery, state, input, time);
}

function drawMuscleCar(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    drawExhaustFlame(ctx, -100, 12, state.nitroActive ? 88 : 40 * state.exhaustPop, 0.02, state.nitroActive, time);
  }

  const grad = ctx.createLinearGradient(0, -40, 0, 14);
  grad.addColorStop(0, livery.primary);
  grad.addColorStop(0.6, livery.primary);
  grad.addColorStop(1, '#090b10');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-98, 12);
  ctx.lineTo(-100, -14);
  ctx.lineTo(-78, -22);
  ctx.lineTo(-42, -40);
  ctx.lineTo(14, -40);
  ctx.lineTo(48, -20);
  ctx.lineTo(98, -14);
  ctx.lineTo(100, 12);
  ctx.closePath();
  ctx.fill();

  // Hood supercharger scoop
  ctx.fillStyle = livery.secondary;
  ctx.fillRect(50, -23, 30, 5);

  // Racing side stripe
  ctx.fillStyle = livery.accent;
  ctx.fillRect(-94, 4, 190, 3.5);

  // Fastback glass cabin
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-66, -21);
  ctx.lineTo(-38, -36);
  ctx.lineTo(12, -36);
  ctx.lineTo(42, -20);
  ctx.closePath();
  ctx.fill();

  // Rear ducktail lip spoiler
  ctx.fillStyle = '#0f1218';
  ctx.fillRect(-102, -24, 14, 7);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(92, -11, 8, 6);
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#b91c1c';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 16;
  }
  ctx.fillRect(-100, -14, 6, 8);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.arc(rearX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(frontX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, true);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, true);
}

function drawStreetOrCruiserBike(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);

  ctx.strokeStyle = spec.bodyStyle === 'naked' ? livery.frame : '#94a3b8';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(rearX, rearY);
  ctx.moveTo(26, -24);
  ctx.lineTo(frontX, frontY);
  ctx.stroke();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, false);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, false);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    drawExhaustFlame(ctx, -44, 8, state.nitroActive ? 56 : 26 * state.exhaustPop, -0.08, state.nitroActive, time);
  }

  // Exposed engine block & fins
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-16, -12, 34, 22);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-10, -8, 22, 3);
  ctx.fillRect(-10, -2, 22, 3);

  // Sculpted tank & slim seat
  const tg = ctx.createLinearGradient(0, -32, 0, -10);
  tg.addColorStop(0, livery.primary);
  tg.addColorStop(1, '#0f172a');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.quadraticCurveTo(6, -34, 28, -22);
  ctx.lineTo(24, -10);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#111317';
  ctx.beginPath();
  ctx.roundRect(-42, -19, 36, 9, 4);
  ctx.fill();

  // Trellis exposed frame on KTM Duke
  if (spec.id === 'ktm_duke_390') {
    ctx.strokeStyle = livery.frame;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-22, -14);
    ctx.lineTo(14, -22);
    ctx.lineTo(20, -4);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.stroke();
  }

  // Chrome exhaust pipe
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-8, 10);
  ctx.lineTo(-42, 8);
  ctx.stroke();

  // Round/sharp headlight & tail lamp
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(36, -24, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#991b1b';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 12;
  }
  ctx.beginPath();
  ctx.arc(-44, -16, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  drawRider(ctx, state.riderLean, livery.accent, state.crashed);
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  r: number,
  spinAngle: number,
  rimColor: string,
  accentColor: string,
  isCar: boolean
) {
  ctx.save();
  ctx.translate(wx, wy);

  // Outer rubber tire with sidewall sheen
  const tireGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.3, 0, 0, r);
  tireGrad.addColorStop(0, '#2a2f3a');
  tireGrad.addColorStop(0.7, '#111317');
  tireGrad.addColorStop(1, '#090a0d');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = tireGrad;
  ctx.fill();
  ctx.lineWidth = isCar ? 3.2 : 2.6;
  ctx.strokeStyle = '#252932';
  ctx.stroke();

  const rimR = r * (isCar ? 0.68 : 0.66);
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fillStyle = '#171b22';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, rimR - 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = isCar ? 1.6 : 2;
  ctx.stroke();

  ctx.save();
  ctx.rotate(spinAngle);
  // Subtle rotating tire tread grooves
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  // Brushed stainless brake rotor + drilled vents
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = '#a1a1aa';
  ctx.fill();
  ctx.fillStyle = '#18181b';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rimR * 0.56, Math.sin(a) * rimR * 0.56, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = '#1f242c';
  ctx.fill();

  const spokeCount = isCar ? 7 : 5;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = isCar ? 2.4 : 2.8;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
    ctx.lineTo(Math.cos(a) * rimR, Math.sin(a) * rimR);
    ctx.stroke();
  }
  ctx.restore();

  // Brembo crimson caliper
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(isCar ? -rimR * 0.48 : -rimR * 0.52, -2, isCar ? 4.2 : 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f1f5f9';
  ctx.fill();
  ctx.restore();
}

function drawExhaustFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  angle: number,
  nitro: boolean,
  time: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const flicker = 0.8 + Math.sin(time * 62) * 0.28;
  const L = length * flicker;

  const grad = ctx.createLinearGradient(0, 0, -L, 0);
  if (nitro) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, '#38bdf8');
    grad.addColorStop(0.65, '#f97316');
    grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.45, '#f97316');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -4.5);
  ctx.lineTo(-L, 0);
  ctx.lineTo(0, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSuperbike(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);

  ctx.strokeStyle = spec.id === 'panigale_v4' ? '#27272a' : '#64748b';
  ctx.lineWidth = spec.id === 'panigale_v4' ? 7 : 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 3);
  ctx.lineTo(rearX, rearY);
  ctx.stroke();

  ctx.strokeStyle = spec.id === 'ninja_h2r' ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.lineTo(rearX + 18, rearY - 6);
  ctx.stroke();

  ctx.strokeStyle = spec.id === 's1000rr' || spec.id === 'panigale_v4' ? '#eab308' : '#cbd5e1';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(28, -22);
  ctx.lineTo(frontX, frontY);
  ctx.stroke();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, false);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, false);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    const fLen = state.nitroActive ? 58 : 28 * state.exhaustPop;
    drawExhaustFlame(ctx, -45, 5, fLen, -0.26, state.nitroActive, time);
  }

  if (!state.crashed) {
    const beam = ctx.createLinearGradient(44, -22, 240, -8);
    beam.addColorStop(0, 'rgba(224, 242, 254, 0.32)');
    beam.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(46, -24);
    ctx.lineTo(240, -64);
    ctx.lineTo(240, 32);
    ctx.lineTo(44, -14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#181c22';
  ctx.beginPath();
  ctx.roundRect(-18, -14, 42, 24, 5);
  ctx.fill();

  if (spec.id === 'ninja_h2r') {
    ctx.strokeStyle = livery.frame;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -14);
    ctx.lineTo(14, -20);
    ctx.lineTo(24, -4);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-22, -14);
    ctx.stroke();
  }

  // Sculpted 3D metallic bodywork gradient!
  const bodyGrad = ctx.createLinearGradient(0, -34, 0, 14);
  bodyGrad.addColorStop(0, livery.primary);
  bodyGrad.addColorStop(0.7, livery.primary);
  bodyGrad.addColorStop(1, '#0b0d11');

  ctx.save();
  if (spec.id === 'hayabusa') {
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-48, -14);
    ctx.quadraticCurveTo(-36, -27, -14, -18);
    ctx.quadraticCurveTo(2, -36, 28, -26);
    ctx.quadraticCurveTo(50, -28, 56, -12);
    ctx.lineTo(44, 5);
    ctx.lineTo(-12, 12);
    ctx.lineTo(-22, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = livery.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(46, -12);
    ctx.quadraticCurveTo(22, -6, 6, 4);
    ctx.moveTo(-40, -18);
    ctx.lineTo(16, -24);
    ctx.stroke();
  } else if (spec.id === 'ninja_h2r') {
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-50, -24);
    ctx.lineTo(-14, -14);
    ctx.lineTo(10, -32);
    ctx.lineTo(36, -26);
    ctx.lineTo(54, -15);
    ctx.lineTo(34, 8);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-20, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = livery.accent;
    ctx.beginPath();
    ctx.moveTo(30, -16);
    ctx.lineTo(48, -19);
    ctx.lineTo(44, -12);
    ctx.closePath();
    ctx.fill();
  } else if (spec.id === 's1000rr') {
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-49, -22);
    ctx.lineTo(-14, -13);
    ctx.lineTo(6, -32);
    ctx.lineTo(34, -27);
    ctx.lineTo(53, -14);
    ctx.lineTo(38, 10);
    ctx.lineTo(-10, 10);
    ctx.lineTo(-18, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = livery.secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.lineTo(22, -4);
    ctx.stroke();
    ctx.strokeStyle = livery.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(8, -19);
    ctx.lineTo(30, -7);
    ctx.stroke();
  } else {
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-50, -25);
    ctx.quadraticCurveTo(-24, -12, -12, -14);
    ctx.quadraticCurveTo(8, -36, 32, -25);
    ctx.lineTo(54, -15);
    ctx.quadraticCurveTo(36, 8, -8, 10);
    ctx.lineTo(-18, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(30, -16);
    ctx.lineTo(50, -20);
    ctx.lineTo(44, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = livery.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-40, -20);
    ctx.lineTo(-18, -14);
    ctx.stroke();
  }
  ctx.restore();

  // Top metallic rim specular highlight across tank/nose
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, -30);
  ctx.quadraticCurveTo(22, -31, 44, -20);
  ctx.stroke();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(26, -27);
  ctx.quadraticCurveTo(34, -40, 44, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = spec.id === 'hayabusa' ? 6.5 : 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.lineTo(-43, 2);
  ctx.stroke();
  if (spec.id === 'hayabusa') {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, 12);
    ctx.lineTo(-40, 8);
    ctx.stroke();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(50, -16, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#991b1b';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 12;
  }
  ctx.beginPath();
  ctx.arc(-47, -20, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  drawRider(ctx, state.riderLean, livery.accent, state.crashed);
}

function drawRider(ctx: CanvasRenderingContext2D, lean: number, accent: string, crashed: boolean) {
  ctx.save();
  const hipX = -14 + lean * 7;
  const hipY = -20;
  const torsoAngle = 0.48 + lean * 0.32 + (crashed ? 0.4 : 0);

  ctx.strokeStyle = '#181c23';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(hipX + 16, -8);
  ctx.lineTo(hipX + 6, 4);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(hipX + 16, -8, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoAngle);
  ctx.fillStyle = '#1e232d';
  ctx.beginPath();
  ctx.roundRect(-8, -28, 17, 30, 7);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(-5, -24, 12, 5);

  ctx.translate(4, -36);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(2, 0, 11.5, 10.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(3, -5);
  ctx.lineTo(13, -2);
  ctx.lineTo(11, 5);
  ctx.lineTo(3, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, 9.2, Math.PI * 0.9, Math.PI * 1.65);
  ctx.stroke();
  // Gloss highlight on helmet crown
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-1, -1, 7.2, Math.PI * 1.15, Math.PI * 1.65);
  ctx.stroke();
  ctx.restore();

  const shoulderX = hipX + Math.sin(torsoAngle) * 20;
  const shoulderY = hipY - Math.cos(torsoAngle) * 20;
  ctx.strokeStyle = '#242936';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(28, -24);
  ctx.stroke();
  ctx.restore();
}

function drawHondaCivic(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    const fLen = state.nitroActive ? 74 : 36 * state.exhaustPop;
    drawExhaustFlame(ctx, -92, 10, fLen, 0.02, state.nitroActive, time);
  }

  if (!state.crashed) {
    const beam = ctx.createLinearGradient(86, -8, 290, 10);
    beam.addColorStop(0, 'rgba(224, 242, 254, 0.34)');
    beam.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(88, -12);
    ctx.lineTo(290, -52);
    ctx.lineTo(290, 46);
    ctx.lineTo(88, 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(rearX, -14);
  ctx.lineTo(rearX, rearY);
  ctx.moveTo(frontX, -14);
  ctx.lineTo(frontX, frontY);
  ctx.stroke();

  // Widebody sculpted clearcoat gradient!
  const carGrad = ctx.createLinearGradient(0, -45, 0, 14);
  carGrad.addColorStop(0, livery.primary);
  carGrad.addColorStop(0.55, livery.primary);
  carGrad.addColorStop(1, '#334155');
  ctx.fillStyle = carGrad;
  ctx.beginPath();
  ctx.moveTo(-88, 12);
  ctx.lineTo(-92, -6);
  ctx.lineTo(-82, -24);
  ctx.lineTo(-48, -44);
  ctx.lineTo(12, -45);
  ctx.lineTo(54, -21);
  ctx.lineTo(90, -10);
  ctx.lineTo(95, 10);
  ctx.lineTo(-88, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Clearcoat shoulder highlight line
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-78, -18);
  ctx.lineTo(76, -8);
  ctx.stroke();

  // Carbon hood
  ctx.fillStyle = livery.secondary;
  ctx.beginPath();
  ctx.moveTo(48, -22);
  ctx.lineTo(89, -11);
  ctx.lineTo(82, -8);
  ctx.lineTo(44, -18);
  ctx.closePath();
  ctx.fill();

  // Red Type R aero lower skirt
  ctx.fillStyle = livery.accent;
  ctx.fillRect(-88, 9, 184, 4.5);

  // Dark tinted glass with diagonal sky reflection!
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-64, -22);
  ctx.lineTo(-42, -39);
  ctx.lineTo(8, -40);
  ctx.lineTo(44, -21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(-30, -39);
  ctx.lineTo(-10, -39);
  ctx.lineTo(4, -21);
  ctx.lineTo(-18, -21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-10, -40, 5, 19);

  // Driver helmet inside cabin
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(4, -29, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#09090b';
  ctx.fillRect(6, -32, 6, 4);

  // Rear Wing Spoiler
  ctx.fillStyle = '#111317';
  ctx.fillRect(-86, -46, 8, 26);
  ctx.beginPath();
  ctx.moveTo(-102, -49);
  ctx.lineTo(-70, -45);
  ctx.lineTo(-74, -40);
  ctx.lineTo(-100, -44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = livery.accent;
  ctx.fillRect(-101, -49, 4, 9);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(83, -10, 10, 5);
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#b91c1c';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 14;
  }
  ctx.fillRect(-91, -18, 6, 12);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.arc(rearX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(frontX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, true);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, true);
}

function drawActivaScooter(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55) + 4;
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55) + 4;

  // Fork & rear CVT swingarm
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 12);
  ctx.lineTo(rearX, rearY);
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(26, -12);
  ctx.lineTo(frontX, frontY);
  ctx.stroke();

  // Compact Activa alloy wheels
  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, false);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, false);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    drawExhaustFlame(ctx, -40, 14, state.nitroActive ? 54 : 26 * state.exhaustPop, -0.05, state.nitroActive, time);
  }

  // Headlight beam
  if (!state.crashed) {
    const beam = ctx.createLinearGradient(34, -28, 220, -10);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.3)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(34, -30);
    ctx.lineTo(220, -56);
    ctx.lineTo(220, 26);
    ctx.lineTo(34, -20);
    ctx.closePath();
    ctx.fill();
  }

  // Signature step-through floorboard
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-16, 6, 36, 8);

  // Curved Honda Activa rear side body & front apron!
  const bodyGrad = ctx.createLinearGradient(0, -24, 0, 18);
  bodyGrad.addColorStop(0, livery.primary);
  bodyGrad.addColorStop(0.65, livery.secondary);
  bodyGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bodyGrad;

  // Rear scooter fairing bulge
  ctx.beginPath();
  ctx.moveTo(-46, -8);
  ctx.quadraticCurveTo(-30, -20, -6, -12);
  ctx.lineTo(-10, 14);
  ctx.lineTo(-42, 10);
  ctx.closePath();
  ctx.fill();

  // Front shield apron + headlamp cowl
  ctx.beginPath();
  ctx.moveTo(16, 12);
  ctx.lineTo(26, -34);
  ctx.lineTo(38, -32);
  ctx.quadraticCurveTo(44, -8, 38, 12);
  ctx.closePath();
  ctx.fill();

  // Chrome grab rail
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-46, -12);
  ctx.quadraticCurveTo(-48, -22, -32, -18);
  ctx.stroke();

  // Wide comfortable scooter seat
  ctx.fillStyle = '#111317';
  ctx.beginPath();
  ctx.roundRect(-38, -22, 34, 12, 5);
  ctx.fill();

  // Exhaust muffler
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-40, 11, 28, 7);

  // Headlamp & Tail brake lamp
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(36, -30, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#991b1b';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 12;
  }
  ctx.beginPath();
  ctx.arc(-44, -10, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Upright street rider posture on Activa!
  ctx.save();
  const torsoA = 0.08 + state.riderLean * 0.28 + (state.crashed ? 0.35 : 0);
  // Legs tucked on floorboard
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -20);
  ctx.lineTo(6, -12);
  ctx.lineTo(10, 6);
  ctx.stroke();
  // Jacket
  ctx.translate(-16, -22);
  ctx.rotate(torsoA);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-8, -28, 17, 30, 6);
  ctx.fill();
  ctx.fillStyle = livery.accent;
  ctx.fillRect(-5, -24, 12, 5);
  // Helmet
  ctx.translate(2, -36);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#09090b';
  ctx.fillRect(3, -4, 9, 6);
  ctx.restore();
  // Arms reaching scooter handlebar
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-14, -44);
  ctx.lineTo(24, -36);
  ctx.stroke();
}

function drawNissanGTR(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    drawExhaustFlame(ctx, -96, 12, state.nitroActive ? 80 : 38 * state.exhaustPop, 0.02, state.nitroActive, time);
  }

  if (!state.crashed) {
    const beam = ctx.createLinearGradient(88, -8, 300, 10);
    beam.addColorStop(0, 'rgba(224, 242, 254, 0.36)');
    beam.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(90, -12);
    ctx.lineTo(300, -52);
    ctx.lineTo(300, 48);
    ctx.lineTo(90, 2);
    ctx.closePath();
    ctx.fill();
  }

  // Sculpted muscular R35 GT-R coupe body
  const carGrad = ctx.createLinearGradient(0, -44, 0, 14);
  carGrad.addColorStop(0, livery.primary);
  carGrad.addColorStop(0.58, livery.primary);
  carGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = carGrad;
  ctx.beginPath();
  ctx.moveTo(-94, 12);
  ctx.lineTo(-96, -12);
  ctx.lineTo(-82, -22);
  ctx.lineTo(-42, -40);
  ctx.lineTo(14, -42);
  ctx.lineTo(48, -19);
  ctx.lineTo(92, -12);
  ctx.lineTo(98, 10);
  ctx.lineTo(-94, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Carbon side skirt & fender vent
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-94, 9, 192, 5);
  ctx.fillRect(36, -12, 6, 16);

  // Specular hood/roof line
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-80, -18);
  ctx.lineTo(84, -10);
  ctx.stroke();

  // Low coupe cabin glass
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-58, -22);
  ctx.lineTo(-36, -37);
  ctx.lineTo(12, -37);
  ctx.lineTo(40, -19);
  ctx.closePath();
  ctx.fill();

  // Carbon GT-R rear wing
  ctx.fillStyle = '#111317';
  ctx.fillRect(-90, -40, 8, 22);
  ctx.fillRect(-105, -42, 34, 6);
  ctx.fillStyle = livery.accent;
  ctx.fillRect(-105, -42, 4, 8);

  // Iconic dual round Godzilla taillights
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#b91c1c';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 16;
  }
  ctx.beginPath();
  ctx.arc(-93, -10, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(85, -11, 11, 4.5);

  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.arc(rearX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(frontX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, true);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, true);
}

function drawHondaNSX(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  livery: LiveryOption,
  state: RenderVehicleState,
  input: InputState,
  time: number
) {
  const halfWB = spec.wheelbase * 0.5;
  const rearX = -halfWB;
  const frontX = halfWB;
  const rearY = spec.suspensionRest * (1 - state.rearComp * 0.55);
  const frontY = spec.suspensionRest * (1 - state.frontComp * 0.55);

  if (state.nitroActive || state.exhaustPop > 0.05) {
    drawExhaustFlame(ctx, -96, 10, state.nitroActive ? 84 : 40 * state.exhaustPop, 0.02, state.nitroActive, time);
  }

  if (!state.crashed) {
    const beam = ctx.createLinearGradient(88, -6, 310, 12);
    beam.addColorStop(0, 'rgba(224, 242, 254, 0.36)');
    beam.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(92, -10);
    ctx.lineTo(310, -48);
    ctx.lineTo(310, 44);
    ctx.lineTo(92, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Ultra-low aerodynamic mid-engine NSX Type S wedge!
  const carGrad = ctx.createLinearGradient(0, -38, 0, 12);
  carGrad.addColorStop(0, livery.primary);
  carGrad.addColorStop(0.6, livery.primary);
  carGrad.addColorStop(1, '#111827');
  ctx.fillStyle = carGrad;
  ctx.beginPath();
  ctx.moveTo(-96, 12);
  ctx.lineTo(-98, -8);
  ctx.lineTo(-78, -20);
  ctx.lineTo(-22, -36);
  ctx.lineTo(22, -35);
  ctx.lineTo(62, -14);
  ctx.lineTo(98, -4);
  ctx.lineTo(100, 10);
  ctx.lineTo(-96, 12);
  ctx.closePath();
  ctx.fill();

  // Matte carbon roof & rear intake scoop
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-36, -34);
  ctx.lineTo(20, -34);
  ctx.lineTo(28, -24);
  ctx.lineTo(-44, -22);
  ctx.closePath();
  ctx.fill();

  // Side intake vent blade
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(-28, -16);
  ctx.lineTo(-10, -16);
  ctx.lineTo(-18, 4);
  ctx.lineTo(-34, 4);
  ctx.closePath();
  ctx.fill();

  // Razor specular line
  ctx.strokeStyle = 'rgba(255,255,255,0.52)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-82, -14);
  ctx.lineTo(90, -2);
  ctx.stroke();

  // Low supercar windshield canopy
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.moveTo(-28, -19);
  ctx.lineTo(16, -31);
  ctx.lineTo(54, -14);
  ctx.lineTo(-20, -14);
  ctx.closePath();
  ctx.fill();

  // Active low ducktail carbon wing
  ctx.fillStyle = '#111317';
  ctx.fillRect(-102, -26, 26, 5);
  ctx.fillStyle = livery.accent;
  ctx.fillRect(-102, -26, 4, 7);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(86, -6, 12, 4);
  ctx.fillStyle = input.brake ? '#ff1f4b' : '#b91c1c';
  if (input.brake) {
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 16;
  }
  ctx.fillRect(-97, -14, 7, 6);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.arc(rearX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(frontX, 11, spec.wheelRadius + 5, Math.PI, 0);
  ctx.fill();

  drawWheel(ctx, rearX, rearY, spec.wheelRadius, state.rearWheelAngle, livery.rim, livery.accent, true);
  drawWheel(ctx, frontX, frontY, spec.wheelRadius, state.frontWheelAngle, livery.rim, livery.accent, true);
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[], pass: 'smoke' | 'fg') {
  for (const pt of particles) {
    const isSmoke = pt.kind === 'smoke';
    if ((pass === 'smoke') !== isSmoke) continue;
    const t = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = isSmoke ? t * 0.42 : t;
    if (pt.kind === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3 * t;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.8 - t), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'spark') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.032, pt.y - pt.vy * 0.032);
      ctx.stroke();
    } else if (pt.kind === 'debris') {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.life * 10);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.55);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isSmoke ? pt.size * (1.7 - t * 0.7) : pt.size * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  speed: number,
  nitro: boolean,
  time: number
) {
  const intensity = Math.min(1, nitro ? 0.85 : (speed - 520) / 420);
  ctx.save();
  ctx.strokeStyle = nitro ? `rgba(56, 189, 248, ${0.18 * intensity})` : `rgba(255,255,255,${0.12 * intensity})`;
  ctx.lineWidth = nitro ? 2.2 : 1.4;
  for (let i = 0; i < 14; i++) {
    const y = (i * 97.3 + time * 120) % h;
    const x = (((w - time * (1600 + i * 90) + i * 240) % (w + 300)) + (w + 300)) % (w + 300) - 150;
    const len = 70 + (i % 4) * 45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCallouts(ctx: CanvasRenderingContext2D, callouts: FloatingText[]) {
  for (const c of callouts) {
    const t = Math.max(0, c.life / c.maxLife);
    ctx.save();
    ctx.translate(c.x, c.y);
    const pop = t > 0.82 ? 1 + (1 - t) * 1.4 : 1;
    ctx.scale(c.scale * pop, c.scale * pop);
    ctx.globalAlpha = Math.min(1, t * 2.2);
    ctx.textAlign = 'center';
    ctx.font = '800 32px "Barlow Condensed", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    if (c.sub) {
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.strokeText(c.sub, 0, 22);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(c.sub, 0, 22);
    }
    ctx.restore();
  }
}

/**
 * Renders a crisp dark-studio showroom preview for any vehicle (live canvas fallback
 * for vehicles that don't have a separate generated photo).
 */
export function renderShowroomVehicle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: VehicleSpec,
  livery: LiveryOption
): void {
  ctx.clearRect(0, 0, width, height);

  // Moody showroom radial spotlight
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.62, 10, width * 0.5, height * 0.62, Math.max(width, height) * 0.65);
  bg.addColorStop(0, `${livery.accent}28`);
  bg.addColorStop(0.55, '#0f131b');
  bg.addColorStop(1, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const floorY = height * 0.78;
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
  floorGrad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);

  // Subtle floor shadow under tires
  const scale = spec.kind === 'car' ? Math.min(width / 255, height / 138) : Math.min(width / 170, height / 128);
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.beginPath();
  ctx.ellipse(width * 0.5, floorY + 2, (spec.kind === 'car' ? 96 : 58) * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const dummyState: RenderVehicleState = {
    x: width * 0.5,
    y: floorY - (spec.suspensionRest + spec.wheelRadius) * scale,
    vx: 0,
    vy: 0,
    angle: 0,
    rearWheelAngle: 0,
    frontWheelAngle: 0,
    rearComp: 0,
    frontComp: 0,
    riderLean: 0,
    crashed: false,
    nitroActive: false,
    exhaustPop: 0,
  };

  ctx.save();
  ctx.translate(dummyState.x, dummyState.y);
  ctx.scale(scale, scale);
  const localState = { ...dummyState, x: 0, y: 0 };
  const idleInput: InputState = { gas: false, brake: false, rotLeft: false, rotRight: false, nitro: false };
  drawVehicle(ctx, spec, livery, localState, idleInput, 0);
  ctx.restore();
}
