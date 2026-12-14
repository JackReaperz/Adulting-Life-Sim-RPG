// Lightweight synthesized retro sound board using Web Audio API (zero external audio files).
// Distinct cues for chat pings, stamps, coins, shields, sleep, rank-ups, and warnings.

const SOUND_KEY = "adulting-v11-sound";

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    try {
      const saved = localStorage.getItem(SOUND_KEY);
      if (saved === "off") this.enabled = false;
    } catch {
      // ignore storage restrictions
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(SOUND_KEY, this.enabled ? "on" : "off");
    } catch {
      // ignore
    }
    if (this.enabled) this.play("click");
    return this.enabled;
  }

  _ensureCtx() {
    if (!this.enabled || typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _tone(freq, startOffset, duration, type = "triangle", gainPeak = 0.075) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(kind) {
    if (!this.enabled) return;
    switch (kind) {
      case "click":
        this._tone(540, 0, 0.05, "triangle", 0.042);
        break;
      case "chat":
        this._tone(740, 0, 0.07, "sine", 0.06);
        this._tone(988, 0.07, 0.11, "sine", 0.065);
        break;
      case "stamp":
        this._tone(190, 0, 0.09, "square", 0.055);
        this._tone(420, 0.06, 0.11, "triangle", 0.065);
        break;
      case "payday":
        this._tone(180, 0, 0.09, "square", 0.06);
        this._tone(659, 0.08, 0.09, "triangle", 0.075);
        this._tone(880, 0.16, 0.1, "sine", 0.08);
        this._tone(1175, 0.25, 0.14, "sine", 0.085);
        this._tone(1319, 0.36, 0.22, "sine", 0.08);
        break;
      case "coin":
        this._tone(880, 0, 0.08, "sine", 0.065);
        this._tone(1175, 0.075, 0.14, "sine", 0.07);
        break;
      case "sleep":
        this._tone(392, 0, 0.22, "sine", 0.05);
        this._tone(330, 0.18, 0.26, "sine", 0.045);
        this._tone(523, 0.55, 0.25, "triangle", 0.06);
        this._tone(659, 0.72, 0.3, "triangle", 0.065);
        break;
      case "rankup":
        this._tone(523, 0, 0.1, "triangle", 0.075);
        this._tone(659, 0.09, 0.1, "triangle", 0.075);
        this._tone(784, 0.18, 0.12, "triangle", 0.08);
        this._tone(1046, 0.29, 0.28, "triangle", 0.085);
        break;
      case "shield":
        this._tone(440, 0, 0.12, "sine", 0.07);
        this._tone(659, 0.1, 0.14, "sine", 0.075);
        this._tone(880, 0.22, 0.24, "sine", 0.07);
        break;
      case "warn":
        this._tone(240, 0, 0.13, "sawtooth", 0.045);
        this._tone(195, 0.13, 0.19, "sawtooth", 0.045);
        break;
      default:
        this._tone(480, 0, 0.06, "triangle", 0.04);
    }
  }
}

export const sound = new SoundEngine();
