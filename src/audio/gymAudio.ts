/**
 * Procedural Web Audio synthesizer for Sruthika Reddy's Gym.
 * Off by default; unlocks cleanly on user click.
 * - Low 5 AM dark concrete room tone (warm filtered brown/pink hum + distant ventilation)
 * - Authentic cast-iron barbell plate clink (inharmonic metallic modal partials)
 */

export class GymAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private roomToneGain: GainNode | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (!this.ctx) {
      this.init();
    }
    this.enabled = !this.enabled;
    if (this.ctx && this.masterGain) {
      if (this.enabled) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.85, now, 0.25);
        this.playClink(0.32, 0.92);
      } else {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0, now, 0.18);
      }
    }
    return this.enabled;
  }

  private init(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // 1. Low 5 AM architectural room tone (dark filtered noise + warm 48 Hz sub hum)
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Brownian noise integration for heavy concrete room warmth
      data[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 145;
    lowpass.Q.value = 1.2;

    const toneGain = ctx.createGain();
    toneGain.gain.value = 0.28;

    noiseSrc.connect(lowpass);
    lowpass.connect(toneGain);
    toneGain.connect(master);
    noiseSrc.start();

    // Subtle 50 Hz mains / transformer resonance heard in quiet gyms at 5 AM
    const humOsc = ctx.createOscillator();
    humOsc.type = 'sine';
    humOsc.frequency.value = 50;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.032;
    humOsc.connect(humGain);
    humGain.connect(master);
    humOsc.start();

    // Secondary soft harmonic overtone
    const humOsc2 = ctx.createOscillator();
    humOsc2.type = 'triangle';
    humOsc2.frequency.value = 100.4;
    const humGain2 = ctx.createGain();
    humGain2.gain.value = 0.012;
    humOsc2.connect(humGain2);
    humGain2.connect(master);
    humOsc2.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.roomToneGain = toneGain;
  }

  /** Plays a heavy cast-iron metallic clink when loading plates or pressing key actions. */
  public playClink(volume = 0.22, pitchScale = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Inharmonic bell/plate modes (realistic calibrated steel plate ringing)
    const freqs = [312, 745, 1388, 2240, 3190];
    const decays = [0.65, 0.42, 0.26, 0.16, 0.09];
    const amps = [0.45, 0.35, 0.22, 0.12, 0.06];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(f * pitchScale * 0.992, now + decays[idx]);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amps[idx] * volume, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decays[idx]);

      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + decays[idx] + 0.02);
    });

    // Low iron thud transient
    const thudOsc = ctx.createOscillator();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(118 * pitchScale, now);
    thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(volume * 0.55, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    thudOsc.connect(thudGain);
    thudGain.connect(this.masterGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.16);
  }

  /** Modulates room tone slightly when the steel glows in Stop 4 (The Fire). */
  public setForgeHeat(heat: number): void {
    if (!this.ctx || !this.roomToneGain || !this.enabled) return;
    const target = 0.26 + Math.min(Math.max(heat, 0), 1) * 0.22;
    this.roomToneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.roomToneGain = null;
      this.enabled = false;
    }
  }
}
