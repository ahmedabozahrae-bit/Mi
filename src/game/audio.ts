import type { WeaponId } from './types';

export type WeaponFoleyType =
  | 'mag_out'
  | 'mag_in'
  | 'mag_tap'
  | 'bolt_lift'
  | 'bolt_pull'
  | 'bolt_release'
  | 'shell_insert'
  | 'pump_back'
  | 'pump_fwd'
  | 'selector'
  | 'draw'
  | 'holster'
  | 'dry_fire'
  | 'shell_bounce'
  | 'slide_whoosh'
  | 'hold_breath';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.7;
  private muted = false;
  private lastShellBounceTime = 0;

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 1.4);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ready(): AudioContext | null {
    if (this.muted || this.volume <= 0.01) return null;
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playShot(weaponId: WeaponId, distanceScale = 1, indoor = false): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const vol = this.volume * distanceScale;
    if (vol < 0.02) return;

    const pitchVar = 0.95 + Math.random() * 0.1;

    if (weaponId === 'knife') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1250 * pitchVar, now);
      bp.frequency.exponentialRampToValueAtTime(310, now + 0.15);
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.3, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.17);
      return;
    }

    const profiles: Record<
      Exclude<WeaponId, 'knife'>,
      {
        f0: number;
        f1: number;
        dur: number;
        bodyHz: number;
        mechHz: number;
        tailDur: number;
        gain: number;
        suppressed?: boolean;
      }
    > = {
      m4a1: { f0: 2500, f1: 380, dur: 0.135, bodyHz: 155, mechHz: 3100, tailDur: 0.42, gain: 0.42 },
      akm: { f0: 1750, f1: 230, dur: 0.175, bodyHz: 118, mechHz: 2400, tailDur: 0.52, gain: 0.5 },
      m4_shotgun: { f0: 1450, f1: 165, dur: 0.34, bodyHz: 78, mechHz: 1850, tailDur: 0.68, gain: 0.68 },
      mp5k: { f0: 1950, f1: 420, dur: 0.085, bodyHz: 190, mechHz: 3400, tailDur: 0.24, gain: 0.28, suppressed: true },
      arctic_wolf: { f0: 2350, f1: 180, dur: 0.46, bodyHz: 84, mechHz: 2200, tailDur: 0.92, gain: 0.72 },
      m9: { f0: 2600, f1: 430, dur: 0.11, bodyHz: 178, mechHz: 3300, tailDur: 0.32, gain: 0.35 },
      deagle: { f0: 1950, f1: 205, dur: 0.24, bodyHz: 108, mechHz: 2700, tailDur: 0.62, gain: 0.56 },
    };

    const p = profiles[weaponId];

    // Layer 1: High-pressure supersonic crack transient
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = p.suppressed ? 'bandpass' : 'lowpass';
    crackFilter.frequency.setValueAtTime(p.f0 * pitchVar, now);
    crackFilter.frequency.exponentialRampToValueAtTime(p.f1, now + p.dur);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(vol * p.gain, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + p.dur);
    crack.connect(crackFilter).connect(cg).connect(ctx.destination);
    crack.start(now);
    crack.stop(now + p.dur + 0.02);

    // Layer 2: Chamber pressure & bass chest punch
    const osc = ctx.createOscillator();
    osc.type = p.suppressed ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(p.bodyHz * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + Math.min(p.dur, 0.15));
    const og = ctx.createGain();
    og.gain.setValueAtTime(vol * p.gain * (p.suppressed ? 0.42 : 0.68), now);
    og.gain.exponentialRampToValueAtTime(0.001, now + Math.min(p.dur, 0.17));
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + Math.min(p.dur, 0.19));

    // Layer 3: Bolt / slide mechanical action metallic snap (delayed 8-14ms)
    if (distanceScale > 0.45) {
      const mTime = now + 0.01;
      const mech = ctx.createOscillator();
      mech.type = 'square';
      mech.frequency.setValueAtTime(p.mechHz * pitchVar, mTime);
      mech.frequency.exponentialRampToValueAtTime(p.mechHz * 0.45, mTime + 0.022);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1400;
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(vol * (p.suppressed ? 0.18 : 0.09), mTime);
      mg.gain.exponentialRampToValueAtTime(0.001, mTime + 0.026);
      mech.connect(hp).connect(mg).connect(ctx.destination);
      mech.start(mTime);
      mech.stop(mTime + 0.03);
    }

    // Layer 4: Environmental reflection tail (warehouse slapback vs outdoor canyon decay)
    if (distanceScale > 0.2 && (!p.suppressed || indoor)) {
      const tailDur = indoor ? p.tailDur * 1.45 : p.tailDur;
      const tailSrc = ctx.createBufferSource();
      tailSrc.buffer = this.noiseBuffer;
      const tailFilter = ctx.createBiquadFilter();
      tailFilter.type = 'bandpass';
      tailFilter.frequency.setValueAtTime(indoor ? 680 : 480, now);
      tailFilter.frequency.exponentialRampToValueAtTime(indoor ? 260 : 140, now + tailDur);
      tailFilter.Q.value = indoor ? 1.8 : 0.9;
      const tg = ctx.createGain();
      const tailStart = now + 0.035;
      tg.gain.setValueAtTime(0.001, now);
      tg.gain.linearRampToValueAtTime(vol * p.gain * (indoor ? 0.22 : 0.14), tailStart);
      tg.gain.exponentialRampToValueAtTime(0.001, now + tailDur);
      tailSrc.connect(tailFilter).connect(tg).connect(ctx.destination);
      tailSrc.start(now, Math.random() * 0.2);
      tailSrc.stop(now + tailDur + 0.02);
    }
  }

  public playWeaponFoley(type: WeaponFoleyType): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const v = this.volume;

    if (type === 'shell_bounce') {
      if (now - this.lastShellBounceTime < 0.045) return;
      this.lastShellBounceTime = now;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const base = 3600 + Math.random() * 1100;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.032);
      const g = ctx.createGain();
      g.gain.setValueAtTime(v * 0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.042);
      return;
    }

    if (type === 'dry_fire') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.02);
      const g = ctx.createGain();
      g.gain.setValueAtTime(v * 0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
      return;
    }

    if (type === 'selector') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1950, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.018);
      const g = ctx.createGain();
      g.gain.setValueAtTime(v * 0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.025);
      return;
    }

    if (type === 'slide_whoosh' || type === 'draw' || type === 'holster' || type === 'hold_breath') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      if (type === 'slide_whoosh') {
        bp.frequency.setValueAtTime(820, now);
        bp.frequency.exponentialRampToValueAtTime(220, now + 0.42);
      } else if (type === 'hold_breath') {
        bp.frequency.setValueAtTime(480, now);
        bp.frequency.linearRampToValueAtTime(760, now + 0.25);
      } else {
        bp.frequency.setValueAtTime(type === 'draw' ? 640 : 480, now);
        bp.frequency.exponentialRampToValueAtTime(type === 'draw' ? 1150 : 280, now + 0.12);
      }
      const dur = type === 'slide_whoosh' ? 0.44 : type === 'hold_breath' ? 0.28 : 0.14;
      const gainLevel = type === 'slide_whoosh' ? 0.22 : type === 'hold_breath' ? 0.08 : 0.14;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(v * gainLevel, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.02);
      return;
    }

    // Metallic mechanical steps: mag_out, mag_in, mag_tap, bolt_*, pump_*, shell_insert
    const map: Record<
      Exclude<
        WeaponFoleyType,
        'shell_bounce' | 'dry_fire' | 'selector' | 'slide_whoosh' | 'draw' | 'holster' | 'hold_breath'
      >,
      { f0: number; f1: number; dur: number; gain: number; wave: OscillatorType; noiseGain: number }
    > = {
      mag_out: { f0: 540, f1: 240, dur: 0.075, gain: 0.18, wave: 'sawtooth', noiseGain: 0.12 },
      mag_in: { f0: 360, f1: 720, dur: 0.085, gain: 0.22, wave: 'triangle', noiseGain: 0.14 },
      mag_tap: { f0: 190, f1: 85, dur: 0.065, gain: 0.25, wave: 'sine', noiseGain: 0.18 },
      bolt_lift: { f0: 1400, f1: 2100, dur: 0.045, gain: 0.17, wave: 'square', noiseGain: 0.08 },
      bolt_pull: { f0: 780, f1: 1220, dur: 0.07, gain: 0.2, wave: 'sawtooth', noiseGain: 0.12 },
      bolt_release: { f0: 1120, f1: 420, dur: 0.068, gain: 0.25, wave: 'square', noiseGain: 0.16 },
      shell_insert: { f0: 660, f1: 1180, dur: 0.055, gain: 0.2, wave: 'triangle', noiseGain: 0.12 },
      pump_back: { f0: 640, f1: 980, dur: 0.065, gain: 0.22, wave: 'sawtooth', noiseGain: 0.16 },
      pump_fwd: { f0: 940, f1: 520, dur: 0.065, gain: 0.24, wave: 'square', noiseGain: 0.16 },
    };

    const m = map[type];
    const osc = ctx.createOscillator();
    osc.type = m.wave;
    osc.frequency.setValueAtTime(m.f0 * (0.96 + Math.random() * 0.08), now);
    osc.frequency.exponentialRampToValueAtTime(m.f1, now + m.dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (m.f0 + m.f1) * 0.7;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(v * m.gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + m.dur);
    osc.connect(bp).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + m.dur + 0.015);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1600;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(v * m.noiseGain, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + m.dur * 0.9);
    n.connect(hp).connect(ng).connect(ctx.destination);
    n.start(now);
    n.stop(now + m.dur + 0.01);
  }

  public playHitMarker(headshot: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = headshot ? 'sine' : 'square';
    osc.frequency.setValueAtTime(headshot ? 1680 : 1120, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2360 : 620, now + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.volume * (headshot ? 0.24 : 0.14), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playKillChime(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.3, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(this.volume * 0.18, now + i * 0.055 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.24);
    });
  }

  public playReload(stage: 'start' | 'end'): void {
    this.playWeaponFoley(stage === 'start' ? 'mag_out' : 'mag_in');
  }

  public playEmptyClick(): void {
    this.playWeaponFoley('dry_fire');
  }

  public playHurt(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.volume * 0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playFootstep(sprint: boolean): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = sprint ? 420 : 280;
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.volume * (sprint ? 0.08 : 0.048), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(lp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.075);
  }

  public playBounce(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.volume * 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playExplosion(distanceScale = 1): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const vol = this.volume * distanceScale;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 0.85);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * 0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    noise.connect(lp).connect(g).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.95);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(vol * 0.72, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(sg).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.62);
  }

  public playZombieGroan(distanceScale = 0.5): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const base = 78 + Math.random() * 28;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.74, now + 0.42);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 340 + Math.random() * 140;
    lp.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(this.volume * distanceScale * 0.16, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(lp).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playWaveHorn(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [146.8, 220].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.linearRampToValueAtTime(980, now + 0.35);
      lp.frequency.linearRampToValueAtTime(320, now + 1.0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(this.volume * 0.18, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      osc.connect(lp).connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.1);
    });
  }

  public playPickup(type: 'medkit' | 'armor' | 'ammo'): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs =
      type === 'medkit'
        ? [523.25, 659.25, 783.99]
        : type === 'armor'
          ? [392.0, 587.33]
          : [440.0, 554.37, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = type === 'armor' ? 'triangle' : 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(this.volume * 0.18, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playQuickMelee(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(320, now + 0.16);
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(this.volume * 0.28, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playMatchEnd(victory: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = victory ? [392, 493.88, 587.33, 783.99] : [311.13, 277.18, 233.08];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(this.volume * 0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
}
