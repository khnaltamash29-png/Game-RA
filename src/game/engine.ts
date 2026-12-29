import { soundEngine } from './audio';
import { FloatingText, Particle, renderScene, SkidMark } from './renderer';
import { HudSnapshot, InputState, LevelDef, LevelProp, LiveryOption, PlayPhase, VehicleSpec } from './types';

export interface SurfaceSample {
  y: number;
  normalX: number;
  normalY: number;
  slopeAngle: number;
  seesaw?: LevelProp;
}

export class StuntGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private lastTs = 0;
  private accumulator = 0;
  private elapsedRender = 0;
  private hitStop = 0;

  private level: LevelDef;
  private props: LevelProp[] = [];
  private vehicle: VehicleSpec;
  private livery: LiveryOption;
  private input: InputState = { gas: false, brake: false, rotLeft: false, rotRight: false, nitro: false };
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onLevelFinish: (snap: HudSnapshot) => void;
  private flipSensitivity = 1.0;
  private shadowQuality: 'high' | 'performance' = 'high';

  // Physics state — clean velocity-projected contact solver (zero sink/wall bugs!)
  private phase: PlayPhase = 'ACTIVE';
  private x = 140;
  private y = 340;
  private vx = 0;
  private vy = 0;
  private angle = 0;
  private angVel = 0;
  private rearWheelAngle = 0;
  private frontWheelAngle = 0;
  private rearComp = 0;
  private frontComp = 0;
  private rearGrounded = false;
  private frontGrounded = false;
  private riderLean = 0;
  private exhaustPop = 0;
  private nitro = 1.0;

  // Scoring & Stunt tracking
  private timeSec = 0;
  private score = 0;
  private flips = 0;
  private backflips = 0;
  private frontflips = 0;
  private ringsHit = 0;
  private coinsEarned = 0;
  private wheelieTime = 0;
  private currentWheelieStreak = 0;
  private currentStoppieStreak = 0;
  private airAccumAngle = 0;
  private airFlipsThisJump = 0;
  private comboText: string | null = null;
  private comboTimer = 0;
  private crashReason: string | null = null;
  private hudEmitTimer = 0;
  private smokeTimer = 0;
  private skidTimer = 0;

  // Camera
  private cameraX = 280;
  private cameraY = 300;
  private shakeMag = 0;

  // FX
  private particles: Particle[] = [];
  private callouts: FloatingText[] = [];
  private skidMarks: SkidMark[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    level: LevelDef,
    vehicle: VehicleSpec,
    livery: LiveryOption,
    onHudUpdate: (snap: HudSnapshot) => void,
    onLevelFinish: (snap: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context');
    this.ctx = ctx;
    this.level = level;
    this.vehicle = vehicle;
    this.livery = livery;
    this.onHudUpdate = onHudUpdate;
    this.onLevelFinish = onLevelFinish;

    this.reset();
  }

  public setInput(partial: Partial<InputState>) {
    this.input = { ...this.input, ...partial };
  }

  public updateSettings(flipSensitivity: number, shadowQuality: 'high' | 'performance') {
    this.flipSensitivity = Math.max(0.6, Math.min(1.6, flipSensitivity));
    this.shadowQuality = shadowQuality;
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.elapsedRender += dt;
      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - dt);
      } else {
        this.accumulator += dt;
        const fixedDt = 1 / 120;
        while (this.accumulator >= fixedDt) {
          this.stepPhysics(fixedDt);
          this.accumulator -= fixedDt;
        }
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    soundEngine.updateEngine(false, 0, false, false);
  }

  public reset() {
    this.props = this.level.props.map((pr) => ({
      ...pr,
      broken: false,
      collected: false,
      triggered: false,
      vAngle: 0,
    }));

    const groundY = this.sampleTerrain(160).y;
    const restHeight = this.vehicle.suspensionRest + this.vehicle.wheelRadius;
    this.x = 160;
    this.y = groundY - restHeight;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.angVel = 0;
    this.rearWheelAngle = 0;
    this.frontWheelAngle = 0;
    this.rearComp = 0.08;
    this.frontComp = 0.08;
    this.rearGrounded = true;
    this.frontGrounded = true;
    this.riderLean = 0;
    this.exhaustPop = 0;
    this.nitro = 1.0;

    this.phase = 'ACTIVE';
    this.timeSec = 0;
    this.score = 0;
    this.flips = 0;
    this.backflips = 0;
    this.frontflips = 0;
    this.ringsHit = 0;
    this.coinsEarned = 0;
    this.wheelieTime = 0;
    this.currentWheelieStreak = 0;
    this.currentStoppieStreak = 0;
    this.airAccumAngle = 0;
    this.airFlipsThisJump = 0;
    this.comboText = null;
    this.comboTimer = 0;
    this.crashReason = null;
    this.hitStop = 0;
    this.shakeMag = 0;
    this.particles = [];
    this.callouts = [];
    this.skidMarks = [];

    this.cameraX = this.x + 170;
    this.cameraY = this.y - 44;
    soundEngine.setProfile(this.vehicle.audioProfile);
    this.emitHud();
  }

  public sampleTerrain = (x: number): SurfaceSample => {
    const pts = this.level.points;
    let best: SurfaceSample = { y: pts[0].y, normalX: 0, normalY: -1, slopeAngle: 0 };
    if (x <= pts[0].x) {
      best.y = pts[0].y;
    } else if (x >= pts[pts.length - 1].x) {
      best.y = pts[pts.length - 1].y;
    } else {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (x >= a.x && x <= b.x) {
          const dx = Math.max(0.001, b.x - a.x);
          const dy = b.y - a.y;
          const t = (x - a.x) / dx;
          const y = a.y + dy * t;
          const len = Math.hypot(dx, dy);
          best = {
            y,
            normalX: dy / len,
            normalY: -dx / len,
            slopeAngle: Math.atan2(dy, dx),
          };
          break;
        }
      }
    }

    // Dynamic tilting seesaw decks ride above recessed pits
    for (const pr of this.props) {
      if (pr.kind !== 'seesaw') continue;
      const dx = x - pr.x;
      if (Math.abs(dx) <= pr.w * 0.5) {
        const ang = pr.angle || 0;
        const deckY = pr.y + Math.tan(ang) * dx - pr.h * 0.5;
        if (deckY < best.y) {
          best = {
            y: deckY,
            normalX: Math.sin(ang),
            normalY: -Math.cos(ang),
            slopeAngle: ang,
            seesaw: pr,
          };
        }
      }
    }

    return best;
  };

  private stepPhysics(dt: number) {
    this.updateFX(dt);

    if (this.phase === 'CRASHED' || this.phase === 'FINISHED') {
      this.vx *= Math.pow(0.22, dt);
      this.vy += 980 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const g = this.sampleTerrain(this.x);
      if (this.y > g.y - 26) {
        this.y = g.y - 26;
        this.vy = 0;
      }
      soundEngine.updateEngine(false, 0, false, false);
      this.updateCamera(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer > 0.05) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    this.timeSec += dt;
    this.exhaustPop = Math.max(0, this.exhaustPop - dt * 2.8);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboText = null;
    }

    const v = this.vehicle;
    const gravity = 1140;
    const restHeight = v.suspensionRest + v.wheelRadius;
    const halfWB = v.wheelbase * 0.5;

    // 1. Apply gravity
    this.vy += gravity * dt;

    // 2. Update seesaw spring restoration
    for (const pr of this.props) {
      if (pr.kind !== 'seesaw') continue;
      const a = pr.angle || 0;
      let va = pr.vAngle || 0;
      va += -a * 2.8 * dt;
      va *= Math.pow(0.25, dt);
      let nextA = a + va * dt;
      if (nextA > 0.24) {
        nextA = 0.24;
        va = Math.min(0, va);
      } else if (nextA < -0.24) {
        nextA = -0.24;
        va = Math.max(0, va);
      }
      pr.angle = nextA;
      pr.vAngle = va;
    }

    // 3. Apply Nitro thrust anytime (air or ground!)
    const useNitro = this.input.nitro && this.nitro > 0.02;
    if (useNitro) {
      this.nitro = Math.max(0, this.nitro - dt * 0.3);
      const tx = Math.cos(this.angle);
      const ty = Math.sin(this.angle);
      this.vx += tx * v.nitroThrust * dt;
      this.vy += ty * v.nitroThrust * 0.45 * dt;
      this.shakeMag = Math.max(this.shakeMag, 2.2);
      if (Math.random() < 0.85) this.spawnFlameTrail();
    } else {
      this.nitro = Math.min(1, this.nitro + dt * 0.065);
    }

    // 4. Advance position
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle += this.angVel * dt;

    // Keep behind start wall
    if (this.x < 50) {
      this.x = 50;
      if (this.vx < 0) this.vx = 0;
    }

    // 5. Query exact terrain heights beneath Rear Wheel, Front Wheel & Center
    const wasGrounded = this.rearGrounded || this.frontGrounded;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);

    const rearX = this.x - cos * halfWB;
    const frontX = this.x + cos * halfWB;
    const rearGround = this.sampleTerrain(rearX);
    const frontGround = this.sampleTerrain(frontX);
    const midGround = this.sampleTerrain(this.x);

    // Distance from wheel hub bottom to terrain
    const rearHubY = this.y - sin * halfWB + v.suspensionRest;
    const frontHubY = this.y + sin * halfWB + v.suspensionRest;
    const rearBottomY = rearHubY + v.wheelRadius;
    const frontBottomY = frontHubY + v.wheelRadius;

    const rearPen = rearBottomY - rearGround.y;
    const frontPen = frontBottomY - frontGround.y;

    this.rearGrounded = rearPen >= -2.5;
    this.frontGrounded = frontPen >= -2.5;
    const isGrounded = this.rearGrounded || this.frontGrounded;

    // Compute smooth suspension visual compression
    if (this.rearGrounded) {
      this.rearComp += (Math.min(1, Math.max(0.06, (rearPen + 6) / 28)) - this.rearComp) * Math.min(1, dt * 18);
    } else {
      this.rearComp *= Math.pow(0.05, dt);
    }
    if (this.frontGrounded) {
      this.frontComp += (Math.min(1, Math.max(0.06, (frontPen + 6) / 28)) - this.frontComp) * Math.min(1, dt * 18);
    } else {
      this.frontComp *= Math.pow(0.05, dt);
    }

    // 6. Clean, solid ground resolution (NO velocity buildup, NO getting stuck!)
    if (isGrounded) {
      const targetSlope =
        this.rearGrounded && this.frontGrounded
          ? Math.atan2(frontGround.y - rearGround.y, Math.max(10, frontX - rearX))
          : this.rearGrounded
            ? rearGround.slopeAngle
            : frontGround.slopeAngle;

      const maxPen = Math.max(
        this.rearGrounded ? Math.max(0, rearPen) : 0,
        this.frontGrounded ? Math.max(0, frontPen) : 0
      );

      // Push chassis smoothly above ground & project velocity strictly along the road tangent!
      if (maxPen > 0) {
        this.y -= maxPen * 0.92;
      }

      // Compute exact unit normal & tangent along the slope
      const nx = Math.sin(targetSlope);
      const ny = -Math.cos(targetSlope);
      const tx = Math.cos(targetSlope);
      const ty = Math.sin(targetSlope);

      // Cancel ONLY inward velocity into the slope (preserves 100% forward speed up ramps!)
      const vn = this.vx * nx + this.vy * ny;
      const impactSpeed = vn < 0 ? -vn : 0;

      if (!wasGrounded && impactSpeed > 150) {
        const normAngle = Math.abs(this.normalizeAngle(this.angle - targetSlope));
        if (normAngle > 1.48 && impactSpeed > 235) {
          this.triggerCrash(v.kind === 'car' ? 'Hard roof / nose slam!' : 'Slammed off balance!');
          return;
        }
        if (this.airFlipsThisJump > 0 && normAngle < 0.56) {
          this.score += 250;
          this.exhaustPop = 1;
          if (impactSpeed > 260) this.hitStop = 0.032;
          this.spawnBurst(this.x, this.y + 30, 'spark', 10, '#34d399');
          this.spawnCallout(this.x, this.y - 108, 'CLEAN LANDING', '+250', '#34d399', 1.0);
        }
        const imp = Math.min(1.4, impactSpeed / 560);
        soundEngine.playLanding(imp);
        this.shakeMag = Math.max(this.shakeMag, imp * 8);
        this.spawnBurst(this.x, this.y + 34, 'smoke', Math.round(5 + imp * 6), '#cbd5e1');
        if (imp > 0.62) {
          this.spawnBurst(this.x, this.y + 34, 'spark', Math.round(9 + imp * 9), '#fbbf24');
        }
        this.airAccumAngle = 0;
        this.airFlipsThisJump = 0;
      }

      if (vn < 0) {
        this.vx -= nx * vn;
        this.vy -= ny * vn;
      }

      // Keep both wheels glued nicely over crest transitions unless launching fast
      if (this.rearGrounded && this.frontGrounded) {
        const idealY = (rearGround.y + frontGround.y) * 0.5 - restHeight;
        if (this.y > idealY) {
          this.y = idealY;
        }
      }

      // Seesaw tilting reaction under vehicle weight
      if (rearGround.seesaw && this.rearGrounded) {
        const lever = (rearX - rearGround.seesaw.x) / (rearGround.seesaw.w * 0.5);
        rearGround.seesaw.vAngle = (rearGround.seesaw.vAngle || 0) + lever * 1.45 * dt;
      }
      if (frontGround.seesaw && this.frontGrounded) {
        const lever = (frontX - frontGround.seesaw.x) / (frontGround.seesaw.w * 0.5);
        frontGround.seesaw.vAngle = (frontGround.seesaw.vAngle || 0) + lever * 1.45 * dt;
      }

      // Tangent forward drive velocity
      let vt = this.vx * tx + this.vy * ty;

      // Throttle / Gas — CRISP INSTANT FORWARD ACCELERATION!
      if (this.input.gas) {
        const accel = vt < v.maxSpeed ? v.accelForce * v.grip * 1.18 : v.accelForce * 0.12;
        vt += accel * dt;
        // Gentle launch tire smoke & skid mark
        if (vt < 360 && this.smokeTimer <= 0) {
          this.smokeTimer = 0.045;
          this.spawnSmokeAt(rearX, rearGround.y - 3);
        }
        if (vt < 290 && this.skidTimer <= 0 && this.rearGrounded) {
          this.skidTimer = 0.025;
          this.skidMarks.push({ x1: rearX - 10, y1: rearGround.y - 1, x2: rearX + 4, y2: rearGround.y - 1, alpha: 0.48 });
          if (this.skidMarks.length > 260) this.skidMarks.shift();
        }
      }

      // Brake / Reverse
      if (this.input.brake) {
        if (vt > 22) {
          vt = Math.max(0, vt - v.brakeForce * 1.25 * dt);
          if (vt > 150 && this.skidTimer <= 0) {
            this.skidTimer = 0.02;
            const markX = this.rearGrounded ? rearX : frontX;
            const markY = this.rearGrounded ? rearGround.y : frontGround.y;
            this.skidMarks.push({ x1: markX - 10, y1: markY - 1, x2: markX + 4, y2: markY - 1, alpha: 0.55 });
            if (this.skidMarks.length > 260) this.skidMarks.shift();
          }
          if (vt > 160 && this.smokeTimer <= 0) {
            this.smokeTimer = 0.05;
            this.spawnSmokeAt(frontX, frontGround.y - 3);
          }
        } else {
          vt = Math.max(-240, vt - v.brakeForce * 0.55 * dt);
        }
      }

      // Smooth rolling drag (gentle so vehicle glides with real momentum!)
      if (!this.input.gas && !this.input.brake) {
        vt *= Math.pow(0.62, dt);
      } else {
        vt *= Math.pow(0.92, dt);
      }

      // Clamp speed
      vt = Math.max(-260, Math.min(v.maxSpeed * 1.28, vt));

      // Reconstruct world velocity along ramp tangent (keeps speed launching smoothly skyward!)
      const vnAfter = Math.max(0, this.vx * nx + this.vy * ny);
      this.vx = tx * vt + nx * vnAfter;
      this.vy = ty * vt + ny * vnAfter;

      // Ground pitch & WHEELIE / STOPPIE control using Rotate buttons!
      if (this.input.rotLeft) {
        this.angVel -= v.groundTiltTorque * 1.75 * this.flipSensitivity * dt;
        this.exhaustPop = Math.min(1, this.exhaustPop + dt * 5);
        this.y -= 0.05;
      } else if (this.input.rotRight) {
        this.angVel += v.groundTiltTorque * 1.55 * this.flipSensitivity * dt;
      } else {
        // Automatically align smoothly to the road slope when riding normally
        const diff = this.normalizeAngle(targetSlope - this.angle);
        this.angVel += diff * 34 * dt;
        this.angVel *= Math.pow(0.015, dt);
      }

      // Clamp wheelie tilt on ground slightly so normal throttle never accidentally backflips flat
      this.angVel = Math.max(-6.8, Math.min(6.8, this.angVel));

      // Track Wheelie & Stoppie combos
      const tiltRel = this.normalizeAngle(this.angle - targetSlope);
      if (tiltRel < -0.22 && Math.abs(vt) > 120) {
        this.currentWheelieStreak += dt;
        this.wheelieTime += dt;
        this.currentStoppieStreak = 0;
        if (this.currentWheelieStreak > 0.3) {
          this.score += Math.round(dt * 260);
          this.nitro = Math.min(1, this.nitro + dt * 0.09);
          this.comboText = `WHEELIE · ${this.currentWheelieStreak.toFixed(1)}s`;
          this.comboTimer = 0.38;
        }
      } else if (tiltRel > 0.22 && Math.abs(vt) > 110) {
        this.currentStoppieStreak += dt;
        this.currentWheelieStreak = 0;
        if (this.currentStoppieStreak > 0.28) {
          this.score += Math.round(dt * 290);
          this.comboText = `STOPPIE · ${this.currentStoppieStreak.toFixed(1)}s`;
          this.comboTimer = 0.38;
        }
      } else {
        this.currentWheelieStreak = 0;
        this.currentStoppieStreak = 0;
      }

      // Prevent chassis bottoming through floor at any angle
      const minY = midGround.y - v.wheelRadius - 6;
      if (this.y > minY) {
        this.y = minY;
      }
    } else {
      // Airborne — buttery ultra-responsive Backflip / Frontflip rotation!
      this.currentWheelieStreak = 0;
      this.currentStoppieStreak = 0;

      if (this.input.rotLeft) {
        this.angVel -= v.airTorque * 2.25 * this.flipSensitivity * dt;
      } else if (this.input.rotRight) {
        this.angVel += v.airTorque * 2.25 * this.flipSensitivity * dt;
      } else {
        this.angVel *= Math.pow(0.42, dt);
      }

      if (this.input.gas && this.vx < v.maxSpeed * 0.95) {
        this.vx += 85 * dt;
      }

      this.angVel = Math.max(-9.6, Math.min(9.6, this.angVel));

      // Count full 360° flips mid-air!
      this.airAccumAngle += this.angVel * dt;
      const flipThreshold = Math.PI * 1.72;
      if (Math.abs(this.airAccumAngle) >= flipThreshold) {
        const isBackflip = this.airAccumAngle < 0;
        this.airAccumAngle += isBackflip ? Math.PI * 2 : -Math.PI * 2;
        this.airFlipsThisJump++;
        this.flips++;
        if (isBackflip) this.backflips++;
        else this.frontflips++;

        const pts = 500 * this.airFlipsThisJump;
        this.score += pts;
        this.coinsEarned += 40 * this.airFlipsThisJump;
        this.nitro = Math.min(1, this.nitro + 0.38);
        this.exhaustPop = 1;
        this.hitStop = 0.032;
        this.shakeMag = Math.max(this.shakeMag, 6.5);
        soundEngine.playFlip(this.airFlipsThisJump);
        this.spawnBurst(this.x, this.y, 'ring', 1, isBackflip ? '#fbbf24' : '#38bdf8');

        const prefix =
          this.airFlipsThisJump === 1
            ? ''
            : this.airFlipsThisJump === 2
              ? 'DOUBLE '
              : `${this.airFlipsThisJump}X `;
        const label = `${prefix}${isBackflip ? 'BACKFLIP!' : 'FRONTFLIP!'}`;
        this.spawnCallout(this.x, this.y - 80, label, `+${pts}`, isBackflip ? '#fbbf24' : '#38bdf8', 1.18);
        this.comboText = `${label} +${pts}`;
        this.comboTimer = 1.4;
      }
    }

    // Head / roof inverted crash check
    const headX = this.x + Math.sin(this.angle) * v.headClearance;
    const headY = this.y - Math.cos(this.angle) * v.headClearance;
    const headGround = this.sampleTerrain(headX);
    if (headY > headGround.y - 4 && Math.cos(this.angle) < -0.25) {
      this.triggerCrash(v.kind === 'car' ? 'Roof impact!' : 'Rider wiped out!');
      return;
    }

    // Spin wheel visuals
    const wheelRate = this.vx / Math.max(10, v.wheelRadius);
    this.rearWheelAngle += (this.input.gas && !isGrounded ? wheelRate * 1.4 : wheelRate) * dt;
    this.frontWheelAngle += wheelRate * dt;

    // Smooth leaning stunt rider
    const targetLean = this.input.rotLeft
      ? -0.95
      : this.input.rotRight
        ? 0.95
        : this.input.gas
          ? 0.52
          : this.input.brake
            ? -0.45
            : 0;
    this.riderLean += (targetLean - this.riderLean) * Math.min(1, dt * 10);

    this.checkProps();

    if (this.smokeTimer > 0) this.smokeTimer -= dt;
    if (this.skidTimer > 0) this.skidTimer -= dt;

    const speedRatio = Math.min(1, Math.hypot(this.vx, this.vy) / v.maxSpeed);
    const revRpm = this.input.gas ? Math.min(1.05, 0.25 + speedRatio * 0.78) : 0.1 + speedRatio * 0.45;
    soundEngine.updateEngine(true, revRpm, this.input.gas || useNitro, useNitro);

    if (this.x >= this.level.distance) {
      this.phase = 'FINISHED';
      const timeBonus = Math.max(0, Math.round((this.level.parTime * 1.6 - this.timeSec) * 90));
      this.score += 600 + timeBonus;
      this.coinsEarned += this.level.rewardCoins;
      soundEngine.playVictory();
      this.spawnBurst(this.x, this.y - 40, 'spark', 32, '#fbbf24');
      this.spawnBurst(this.x, this.y - 40, 'ring', 2, '#10b981');
      this.spawnCallout(this.x, this.y - 108, 'FINISH!', `+${this.level.rewardCoins} COINS`, '#34d399', 1.35);
      const snap = this.buildHudSnapshot();
      this.onHudUpdate(snap);
      this.onLevelFinish(snap);
      return;
    }

    this.updateCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.04) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private checkProps() {
    for (const pr of this.props) {
      if (pr.kind === 'coin' && !pr.collected) {
        if (Math.hypot(this.x - pr.x, this.y - pr.y) < 54) {
          pr.collected = true;
          this.coinsEarned += 20;
          this.score += 50;
          soundEngine.playCoin();
          this.spawnBurst(pr.x, pr.y, 'spark', 7, '#fde047');
        }
      } else if (pr.kind === 'ring' && !pr.triggered) {
        if (Math.hypot(this.x - pr.x, this.y - pr.y) < 80) {
          pr.triggered = true;
          this.ringsHit++;
          this.score += 450;
          this.coinsEarned += 55;
          this.nitro = Math.min(1, this.nitro + 0.48);
          this.shakeMag = Math.max(this.shakeMag, 5);
          soundEngine.playRing();
          this.spawnBurst(pr.x, pr.y, 'flame', 18, '#fb923c');
          this.spawnBurst(pr.x, pr.y, 'ring', 1, '#fbbf24');
          this.spawnCallout(pr.x, pr.y - 54, 'FIRE RING!', '+450', '#fb923c', 1.15);
        }
      } else if (pr.kind === 'boost' && !pr.triggered) {
        if (Math.abs(this.x - pr.x) < pr.w * 0.6 && Math.abs(this.y - (pr.y - 36)) < 68) {
          pr.triggered = true;
          this.vx += 440;
          this.nitro = Math.min(1, this.nitro + 0.25);
          this.exhaustPop = 1;
          this.shakeMag = Math.max(this.shakeMag, 5.5);
          soundEngine.playBoost();
          this.spawnBurst(pr.x, pr.y - 8, 'flame', 14, '#38bdf8');
          this.spawnCallout(this.x, this.y - 68, 'TURBO PAD!', 'BOOST', '#38bdf8', 1.0);
        }
      } else if ((pr.kind === 'crate' || pr.kind === 'barrel') && !pr.broken) {
        if (Math.hypot(this.x - pr.x, this.y - pr.y) < 62) {
          pr.broken = true;
          this.vx *= pr.kind === 'barrel' ? 0.89 : 0.94;
          this.score += 120;
          this.coinsEarned += 15;
          this.shakeMag = Math.max(this.shakeMag, pr.kind === 'barrel' ? 6.5 : 4.5);
          soundEngine.playSmash();
          this.spawnBurst(pr.x, pr.y, 'debris', 12, pr.kind === 'crate' ? '#d97706' : '#dc2626');
          if (pr.kind === 'barrel') {
            this.spawnBurst(pr.x, pr.y, 'flame', 14, '#f97316');
          }
        }
      }
    }
  }

  private triggerCrash(reason: string) {
    this.phase = 'CRASHED';
    this.crashReason = reason;
    this.hitStop = 0.08;
    this.shakeMag = 16;
    soundEngine.playCrash();
    this.spawnBurst(this.x, this.y, 'spark', 28, '#fbbf24');
    this.spawnBurst(this.x, this.y, 'smoke', 16, '#9ca3af');
    this.spawnBurst(this.x, this.y, 'flame', 12, '#f97316');
    this.spawnCallout(this.x, this.y - 68, 'WIPEOUT!', reason, '#fb7185', 1.25);
    this.emitHud();
  }

  private updateCamera(dt: number) {
    const lookAheadX = Math.max(150, Math.min(310, this.vx * 0.36));
    const lookAheadY = Math.max(-90, Math.min(55, this.vy * 0.14 - 42));
    this.cameraX += (this.x + lookAheadX - this.cameraX) * Math.min(1, dt * 7.8);
    this.cameraY += (this.y + lookAheadY - this.cameraY) * Math.min(1, dt * 6.0);
    this.shakeMag *= Math.pow(0.02, dt);
    if (this.shakeMag < 0.1) this.shakeMag = 0;
  }

  private spawnBurst(x: number, y: number, kind: Particle['kind'], count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'ring' ? 0 : kind === 'smoke' ? 40 + Math.random() * 90 : 120 + Math.random() * 340;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'smoke' ? 50 : 90),
        size: kind === 'ring' ? 68 : kind === 'smoke' ? 14 + Math.random() * 14 : kind === 'debris' ? 10 + Math.random() * 6 : 4 + Math.random() * 4,
        life: kind === 'smoke' ? 0.65 : kind === 'ring' ? 0.42 : 0.45 + Math.random() * 0.35,
        maxLife: kind === 'smoke' ? 0.65 : kind === 'ring' ? 0.42 : 0.65,
        color,
        kind,
      });
    }
  }

  private spawnSmokeAt(x: number, y: number) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 10,
      y,
      vx: -40 - Math.random() * 60,
      vy: -20 - Math.random() * 40,
      size: 11 + Math.random() * 8,
      life: 0.48,
      maxLife: 0.48,
      color: '#cbd5e1',
      kind: 'smoke',
    });
  }

  private spawnFlameTrail() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const backDist = this.vehicle.kind === 'car' ? 92 : 48;
    const fx = this.x - cos * backDist;
    const fy = this.y - sin * backDist;
    this.particles.push({
      x: fx,
      y: fy,
      vx: -cos * 260 + (Math.random() - 0.5) * 60,
      vy: -sin * 260 + (Math.random() - 0.5) * 60,
      size: 8 + Math.random() * 5,
      life: 0.22,
      maxLife: 0.22,
      color: Math.random() > 0.4 ? '#f97316' : '#38bdf8',
      kind: 'flame',
    });
  }

  private spawnCallout(x: number, y: number, text: string, sub: string, color: string, scale = 1) {
    this.callouts.push({
      x,
      y,
      vy: -56,
      text,
      sub,
      color,
      life: 1.25,
      maxLife: 1.25,
      scale,
    });
  }

  private updateFX(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'spark' || pt.kind === 'debris') {
        pt.vy += 680 * dt;
      }
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= 0.94;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private normalizeAngle(a: number): number {
    let n = a % (Math.PI * 2);
    if (n > Math.PI) n -= Math.PI * 2;
    if (n < -Math.PI) n += Math.PI * 2;
    return n;
  }

  private buildHudSnapshot(): HudSnapshot {
    const speedRatio = Math.hypot(this.vx, this.vy) / Math.max(1, this.vehicle.maxSpeed);
    const speedKmh = Math.min(this.vehicle.topSpeedKmh + 50, Math.round(speedRatio * this.vehicle.topSpeedKmh));
    const rpmGear = Math.min(6, Math.max(1, Math.ceil(speedRatio * 6)));
    const rpmRatio = this.input.gas ? Math.min(1, ((speedRatio * 6) % 1) * 0.65 + 0.35) : Math.min(0.4, speedRatio * 0.5 + 0.08);
    const progress = Math.max(0, Math.min(1, this.x / this.level.distance));

    let starsEarned = 0;
    if (this.phase === 'FINISHED') {
      starsEarned = 1;
      if (this.score >= this.level.targetScore * 0.72 || this.timeSec <= this.level.parTime * 1.25) starsEarned = 2;
      if (this.score >= this.level.targetScore || (this.timeSec <= this.level.parTime && this.flips >= 1)) starsEarned = 3;
    }

    return {
      phase: this.phase,
      levelId: this.level.id,
      speedKmh,
      rpmRatio,
      nitroRatio: this.nitro,
      progress,
      timeSec: this.timeSec,
      score: this.score,
      flips: this.flips,
      backflips: this.backflips,
      frontflips: this.frontflips,
      ringsHit: this.ringsHit,
      coinsEarned: this.coinsEarned,
      wheelieTime: this.wheelieTime,
      comboText: this.comboText,
      airAngleDeg: Math.round((this.angle * 180) / Math.PI),
      crashReason: this.crashReason,
      starsEarned,
      isNewBest: false,
      isGrounded: this.rearGrounded || this.frontGrounded,
      frontWheelUp: this.rearGrounded && !this.frontGrounded,
      rearWheelUp: this.frontGrounded && !this.rearGrounded,
      rpmGear,
    };
  }

  private emitHud() {
    this.onHudUpdate(this.buildHudSnapshot());
  }

  private render() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const speedRatio = Math.min(1, Math.hypot(this.vx, this.vy) / this.vehicle.maxSpeed);
    const baseZoom = Math.min(1.04, Math.max(0.66, w / 1280));
    const groundDist = Math.max(0, this.sampleTerrain(this.x).y - this.y - this.vehicle.wheelRadius);
    const airZoom = Math.min(0.24, groundDist / 1150);
    const zoom = baseZoom * (1.02 - speedRatio * 0.14 - airZoom);

    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;

    renderScene({
      ctx: this.ctx,
      width: w,
      height: h,
      level: this.level,
      props: this.props,
      vehicle: this.vehicle,
      livery: this.livery,
      state: {
        x: this.x,
        y: this.y,
        vx: this.vx,
        vy: this.vy,
        angle: this.angle,
        rearWheelAngle: this.rearWheelAngle,
        frontWheelAngle: this.frontWheelAngle,
        rearComp: this.rearComp,
        frontComp: this.frontComp,
        riderLean: this.riderLean,
        crashed: this.phase === 'CRASHED',
        nitroActive: this.input.nitro && this.nitro > 0.02 && this.phase === 'ACTIVE',
        exhaustPop: this.exhaustPop,
      },
      input: this.input,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      zoom,
      shakeX,
      shakeY,
      time: this.elapsedRender,
      particles: this.particles,
      callouts: this.callouts,
      skidMarks: this.skidMarks,
      sampleGround: this.sampleTerrain,
      shadowQuality: this.shadowQuality,
    });
  }
}
