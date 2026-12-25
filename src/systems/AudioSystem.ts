/**
 * Harici MP3/WAV dosyası gerektirmeyen prosedürel Web Audio API 8-bit ses motoru.
 */
class AudioSystem {
  private ctx: AudioContext | null = null;
  private muted = false;

  public get isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') {
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return;
    }
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private readyContext(): AudioContext | null {
    if (this.muted) {
      return null;
    }
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') {
      return null;
    }
    return this.ctx;
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    gainPeak: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(ctx: AudioContext, startTime: number, duration: number, gainPeak: number): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, startTime);
    filter.frequency.exponentialRampToValueAtTime(280, startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(startTime);
    source.stop(startTime + duration + 0.02);
  }

  public playJump(isHighPitch = false): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = isHighPitch ? 300 : 230;
    const peak = isHighPitch ? 680 : 520;
    this.playTone(ctx, 'square', base, peak, now, 0.14, 0.09);
  }

  public playDoubleJump(isHighPitch = false): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = isHighPitch ? 560 : 480;
    this.playTone(ctx, 'triangle', base, base * 1.45, now, 0.09, 0.095);
    this.playTone(ctx, 'sine', base * 1.25, base * 1.85, now + 0.055, 0.12, 0.08);
  }

  public playBouncePad(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'triangle', 180, 640, now, 0.14, 0.13);
    this.playTone(ctx, 'sine', 640, 520, now + 0.13, 0.14, 0.09);
  }

  public playHighFive(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'triangle', 1046.5, 1046.5, now, 0.11, 0.075);
    this.playTone(ctx, 'triangle', 1318.51, 1318.51, now + 0.05, 0.13, 0.075);
    this.playTone(ctx, 'sine', 1567.98, 1567.98, now + 0.1, 0.2, 0.08);
  }

  public playSpeedRing(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 830.61, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, 'sine', freq, freq * 1.04, now + idx * 0.045, 0.14, 0.085);
      this.playTone(ctx, 'triangle', freq * 0.5, freq * 0.5, now + idx * 0.045, 0.12, 0.04);
    });
  }

  public playPowerUp(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, 'triangle', freq, freq * 1.03, now + idx * 0.055, 0.16, 0.095);
      this.playTone(ctx, 'sine', freq * 0.5, freq * 0.5, now + idx * 0.055, 0.14, 0.045);
    });
  }

  public playShieldBreak(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'sine', 980, 320, now, 0.2, 0.11);
    this.playNoise(ctx, now, 0.1, 0.09);
  }

  public playCheckpoint(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'sine', 587.33, 587.33, now, 0.22, 0.085);
    this.playTone(ctx, 'sine', 880, 880, now + 0.08, 0.28, 0.085);
    this.playTone(ctx, 'triangle', 1174.66, 1174.66, now + 0.16, 0.36, 0.08);
  }

  public playCrumble(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoise(ctx, now, 0.18, 0.12);
    this.playTone(ctx, 'square', 140, 62, now, 0.16, 0.08);
  }

  public playBossHit(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'sawtooth', 220, 70, now, 0.22, 0.13);
    this.playTone(ctx, 'square', 520, 260, now + 0.05, 0.14, 0.09);
  }

  public playBossDefeat(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoise(ctx, now, 0.3, 0.15);
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, 'triangle', freq, freq, now + 0.12 + idx * 0.08, 0.28, 0.095);
    });
  }

  public playCoin(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'square', 987.77, 987.77, now, 0.07, 0.08);
    this.playTone(ctx, 'square', 1318.51, 1318.51, now + 0.065, 0.16, 0.08);
  }

  public playBrickBreak(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoise(ctx, now, 0.13, 0.16);
    this.playTone(ctx, 'square', 190, 72, now, 0.12, 0.11);
  }

  public playEnemyStomp(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'square', 360, 120, now, 0.09, 0.11);
    this.playTone(ctx, 'triangle', 460, 680, now + 0.07, 0.08, 0.09);
  }

  public playHurt(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'sawtooth', 320, 110, now, 0.22, 0.11);
    this.playTone(ctx, 'square', 180, 95, now + 0.09, 0.15, 0.07);
  }

  public playBubbleTeleport(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, 'sine', freq, freq * 1.08, now + idx * 0.045, 0.1, 0.09);
    });
  }

  public playLevelClear(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody: Array<[number, number, number]> = [
      [523.25, 0.0, 0.12],
      [659.25, 0.11, 0.12],
      [783.99, 0.22, 0.12],
      [1046.5, 0.34, 0.28],
      [783.99, 0.56, 0.12],
      [1046.5, 0.68, 0.36],
    ];
    for (const [freq, offset, dur] of melody) {
      this.playTone(ctx, 'square', freq, freq, now + offset, dur, 0.085);
    }
  }

  public playVictoryFanfare(): void {
    const ctx = this.readyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody: Array<[number, number, number]> = [
      [523.25, 0.0, 0.11],
      [523.25, 0.12, 0.11],
      [523.25, 0.24, 0.11],
      [659.25, 0.36, 0.24],
      [587.33, 0.62, 0.12],
      [659.25, 0.76, 0.14],
      [783.99, 0.92, 0.26],
      [659.25, 1.2, 0.12],
      [783.99, 1.34, 0.14],
      [1046.5, 1.5, 0.38],
      [987.77, 1.9, 0.14],
      [1046.5, 2.06, 0.52],
    ];
    for (const [freq, offset, dur] of melody) {
      this.playTone(ctx, 'square', freq, freq, now + offset, dur, 0.08);
      this.playTone(ctx, 'triangle', freq * 0.5, freq * 0.5, now + offset, dur, 0.05);
    }
  }
}

export const audioSystem = new AudioSystem();
