export class SoundSystem {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  public init() {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.engineOsc && this.ctx) {
        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 48;
        this.engineGain.gain.value = 0.0;
        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }
    } catch {
      // Ignore audio errors when blocked by browser autoplay policy
    }
  }

  public updateEngine(speedRatio: number, active: boolean, hasFuel: boolean, time: number) {
    if (!this.engineOsc || !this.engineGain || !this.ctx) return;
    const targetGain =
      this.enabled && active ? (hasFuel ? 0.032 + speedRatio * 0.028 : 0.012) : 0;
    const targetFreq = hasFuel ? 44 + speedRatio * 95 : 32 + Math.sin(time * 12) * 8;
    this.engineGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.06);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.06);
  }

  public tone(freq: number, type: OscillatorType, dur: number, vol = 0.12, endFreq: number | null = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), this.ctx.currentTime + dur);
      }
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + dur);
    } catch {
      // Ignore
    }
  }

  public jump() {
    this.tone(210, 'sine', 0.2, 0.14, 540);
  }
  public coin() {
    this.tone(987, 'sine', 0.07, 0.1);
    setTimeout(() => this.tone(1318, 'sine', 0.14, 0.1), 55);
  }
  public fuel() {
    this.tone(280, 'triangle', 0.1, 0.12, 440);
    setTimeout(() => this.tone(440, 'triangle', 0.14, 0.12, 660), 90);
  }
  public sword() {
    this.tone(520, 'triangle', 0.13, 0.13, 120);
  }
  public laser() {
    this.tone(880, 'sawtooth', 0.11, 0.08, 220);
  }
  public boom() {
    this.tone(110, 'sawtooth', 0.35, 0.18, 28);
  }
  public stomp() {
    this.tone(300, 'square', 0.12, 0.11, 95);
  }
  public hit() {
    this.tone(140, 'sawtooth', 0.25, 0.15, 45);
  }
  public stunt() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 'triangle', 0.16, 0.12), i * 65));
  }
  public buy() {
    this.tone(587, 'triangle', 0.08, 0.12);
    setTimeout(() => this.tone(880, 'triangle', 0.16, 0.12), 75);
  }
  public wheelTick() {
    this.tone(720, 'triangle', 0.035, 0.08, 420);
  }
  public wheelWin() {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) =>
      setTimeout(() => this.tone(f, 'triangle', 0.22, 0.14), i * 75)
    );
  }
  public bossSpawn() {
    this.tone(160, 'sawtooth', 0.45, 0.16, 65);
    setTimeout(() => this.tone(120, 'square', 0.4, 0.14, 55), 180);
  }
  public win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 'triangle', 0.22, 0.14), i * 95));
  }
}

export const sfx = new SoundSystem();
