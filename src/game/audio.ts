import { VehicleSpec } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private whineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private whineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;
  private activeProfile: VehicleSpec['audioProfile'] = 'hayabusa';

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.24, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.24;
      this.masterGain.connect(this.ctx.destination);

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 340;
      this.engineFilter.Q.value = 1.6;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.whineGain = this.ctx.createGain();
      this.whineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.whineOsc = this.ctx.createOscillator();

      this.engineOsc1.type = 'triangle';
      this.engineOsc2.type = 'sine';
      this.whineOsc.type = 'sine';

      this.engineOsc1.frequency.value = 58;
      this.engineOsc2.frequency.value = 116;
      this.whineOsc.frequency.value = 480;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.whineOsc.connect(this.whineGain);
      this.whineGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.whineOsc.start();
      this.unlocked = true;
    } catch {
      // Ignore audio init errors on restricted environments
    }
  }

  public setProfile(profile: VehicleSpec['audioProfile']) {
    this.activeProfile = profile;
    if (!this.engineOsc1 || !this.engineOsc2) return;
    if (profile === 'ducati' || profile === 'gtr') {
      this.engineOsc1.type = 'triangle';
      this.engineOsc2.type = 'triangle';
    } else if (profile === 'civic' || profile === 'nsx') {
      this.engineOsc1.type = 'triangle';
      this.engineOsc2.type = 'sine';
    } else if (profile === 'activa') {
      this.engineOsc1.type = 'sine';
      this.engineOsc2.type = 'triangle';
    } else {
      this.engineOsc1.type = 'triangle';
      this.engineOsc2.type = 'sine';
    }
  }

  public updateEngine(active: boolean, rpmRatio: number, throttle: boolean, nitro: boolean) {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.whineOsc || !this.whineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.whineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const r = Math.max(0, Math.min(1.15, rpmRatio));
    let baseFreq = 52;
    let maxFreq = 195;
    let harmonic = 2.0;

    switch (this.activeProfile) {
      case 'hayabusa':
        baseFreq = 48;
        maxFreq = 185;
        harmonic = 2.0;
        break;
      case 'ninja':
        baseFreq = 58;
        maxFreq = 240;
        harmonic = 1.98;
        break;
      case 'bmw':
        baseFreq = 54;
        maxFreq = 218;
        harmonic = 2.0;
        break;
      case 'ducati':
        baseFreq = 44;
        maxFreq = 175;
        harmonic = 1.5;
        break;
      case 'activa':
        baseFreq = 72;
        maxFreq = 158;
        harmonic = 2.0;
        break;
      case 'civic':
        baseFreq = 42;
        maxFreq = 160;
        harmonic = 1.5;
        break;
      case 'gtr':
        baseFreq = 38;
        maxFreq = 142;
        harmonic = 1.49;
        break;
      case 'nsx':
        baseFreq = 48;
        maxFreq = 198;
        harmonic = 1.52;
        break;
      case 'w16':
        baseFreq = 34;
        maxFreq = 132;
        harmonic = 2.0;
        break;
      case 'v12':
        baseFreq = 52;
        maxFreq = 228;
        harmonic = 1.5;
        break;
      case 'v8':
        baseFreq = 36;
        maxFreq = 128;
        harmonic = 1.33;
        break;
      case 'luxury':
        baseFreq = 32;
        maxFreq = 104;
        harmonic = 1.5;
        break;
      case 'cruiser':
        baseFreq = 34;
        maxFreq = 112;
        harmonic = 1.25;
        break;
    }

    const f1 = baseFreq + (maxFreq - baseFreq) * r + (nitro ? 24 : 0);
    this.engineOsc1.frequency.setTargetAtTime(f1, now, 0.045);
    this.engineOsc2.frequency.setTargetAtTime(f1 * harmonic, now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(throttle ? 240 + r * 680 + (nitro ? 260 : 0) : 160 + r * 260, now, 0.05);
    this.engineGain.gain.setTargetAtTime(throttle ? 0.11 + r * 0.05 : 0.03 + r * 0.02, now, 0.05);

    const hasWhine =
      this.activeProfile === 'ninja' ||
      this.activeProfile === 'civic' ||
      this.activeProfile === 'gtr' ||
      this.activeProfile === 'nsx' ||
      this.activeProfile === 'w16' ||
      this.activeProfile === 'v12' ||
      nitro;
    if (hasWhine && (throttle || nitro)) {
      const wf =
        this.activeProfile === 'ninja' || this.activeProfile === 'nsx' || this.activeProfile === 'v12'
          ? 520 + r * 980
          : 420 + r * 780;
      this.whineOsc.frequency.setTargetAtTime(wf + (nitro ? 180 : 0), now, 0.05);
      this.whineGain.gain.setTargetAtTime(nitro ? 0.024 : 0.01 * r, now, 0.06);
    } else {
      this.whineGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  public playClick(pitch = 520) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.35, now + 0.045);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playFlip(comboCount: number) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base = 240 + comboCount * 85;
    [base, base * 1.5, base * 2].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t0 + 0.14);
      gain.gain.setValueAtTime(0.18 / (idx + 1), t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  public playCoin() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1320, now + 0.045);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playRing() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [330, 495, 660, 990].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      const t = now + i * 0.035;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playBoost() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.22);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playLanding(intensity: number) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const vol = Math.min(0.28, 0.06 + intensity * 0.18);
    osc.frequency.setValueAtTime(125 + intensity * 30, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playSmash() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.16;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  public playCrash() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.35;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.24));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 440;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    og.gain.setValueAtTime(0.28, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playVictory() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }
}

export const soundEngine = new SoundEngine();
