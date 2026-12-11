class QuizSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = "sine",
    gainPeak = 0.12,
    delaySec = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playClick() {
    this.playTone(540, 0.07, "triangle", 0.08);
  }

  playStart() {
    this.playTone(440, 0.12, "triangle", 0.1, 0);
    this.playTone(554.37, 0.12, "triangle", 0.1, 0.09);
    this.playTone(659.25, 0.2, "triangle", 0.12, 0.18);
  }

  playTick(urgent = false) {
    this.playTone(urgent ? 880 : 620, 0.05, "sine", urgent ? 0.08 : 0.04);
  }

  playCorrect() {
    this.playTone(523.25, 0.14, "triangle", 0.12, 0);
    this.playTone(659.25, 0.14, "triangle", 0.12, 0.08);
    this.playTone(783.99, 0.18, "triangle", 0.13, 0.16);
    this.playTone(1046.5, 0.28, "sine", 0.12, 0.24);
  }

  playWrong() {
    this.playTone(240, 0.18, "sawtooth", 0.06, 0);
    this.playTone(185, 0.28, "sawtooth", 0.06, 0.12);
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    const durations = [0.12, 0.12, 0.14, 0.18, 0.12, 0.45];
    notes.forEach((n, idx) => {
      this.playTone(n, durations[idx], "triangle", 0.12, delays[idx]);
    });
  }
}

export const soundEngine = new QuizSoundEngine();
