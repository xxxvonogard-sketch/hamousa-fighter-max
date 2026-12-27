import type { MusicState } from './types';

interface MusicTheme {
  tempoMs: number;
  notes: number[];
  bass: number[];
  wave: OscillatorType;
  bassWave: OscillatorType;
  brightness: number;
}

const MUSIC_THEMES: Record<MusicState, MusicTheme> = {
  kingdom_building: {
    tempoMs: 920,
    notes: [293.66, 349.23, 440, 392, 329.63, 392, 440, 523.25],
    bass: [146.83, 146.83, 174.61, 130.81],
    wave: 'sine',
    bassWave: 'triangle',
    brightness: 0.9,
  },
  exploration: {
    tempoMs: 820,
    notes: [329.63, 392, 493.88, 440, 392, 523.25, 493.88, 392],
    bass: [164.81, 146.83, 130.81, 146.83],
    wave: 'triangle',
    bassWave: 'sine',
    brightness: 1.0,
  },
  espionage: {
    tempoMs: 740,
    notes: [220, 233.08, 261.63, 246.94, 220, 207.65, 220, 261.63],
    bass: [110, 103.83, 110, 98],
    wave: 'sine',
    bassWave: 'triangle',
    brightness: 0.65,
  },
  siege: {
    tempoMs: 520,
    notes: [146.83, 174.61, 146.83, 220, 196, 174.61, 146.83, 130.81],
    bass: [73.42, 73.42, 87.31, 65.41],
    wave: 'sawtooth',
    bassWave: 'sawtooth',
    brightness: 0.85,
  },
  combat: {
    tempoMs: 420,
    notes: [220, 261.63, 293.66, 261.63, 329.63, 293.66, 261.63, 220],
    bass: [110, 110, 130.81, 98],
    wave: 'sawtooth',
    bassWave: 'triangle',
    brightness: 1.0,
  },
  victory: {
    tempoMs: 600,
    notes: [392, 493.88, 587.33, 783.99, 659.25, 783.99, 987.77, 783.99],
    bass: [196, 246.94, 196, 146.83],
    wave: 'triangle',
    bassWave: 'sine',
    brightness: 1.15,
  },
  defeat: {
    tempoMs: 1120,
    notes: [293.66, 261.63, 233.08, 220, 196, 174.61, 164.81, 146.83],
    bass: [146.83, 130.81, 110, 73.42],
    wave: 'triangle',
    bassWave: 'sine',
    brightness: 0.6,
  },
  royal_palace: {
    tempoMs: 880,
    notes: [349.23, 440, 523.25, 587.33, 523.25, 440, 392, 440],
    bass: [174.61, 174.61, 196, 130.81],
    wave: 'triangle',
    bassWave: 'sine',
    brightness: 1.05,
  },
  night_ambience: {
    tempoMs: 1250,
    notes: [261.63, 311.13, 392, 349.23, 293.66, 311.13, 261.63, 196],
    bass: [130.81, 116.54, 130.81, 98],
    wave: 'sine',
    bassWave: 'sine',
    brightness: 0.55,
  },
};

/**
 * Adaptive Dynamic Music Manager with smooth crossfading between 9 kingdom states,
 * zero abrupt cuts, low CPU usage, and intensity modulation during combat/siege.
 */
export class MusicManager {
  private ctx: AudioContext | null = null;
  private bus: AudioNode | null = null;
  private themeFilter: BiquadFilterNode | null = null;
  private layerGain: GainNode | null = null;
  private state: MusicState = 'kingdom_building';
  private timer: number | null = null;
  private step = 0;
  private intensity = 0.25;
  private enabled = true;
  private crossfading = false;

  attach(ctx: AudioContext, musicBus: AudioNode) {
    this.ctx = ctx;
    this.bus = musicBus;
    this.themeFilter = ctx.createBiquadFilter();
    this.themeFilter.type = 'lowpass';
    this.themeFilter.frequency.value = 1800;

    this.layerGain = ctx.createGain();
    this.layerGain.gain.value = 0.85;
    this.themeFilter.connect(this.layerGain);
    this.layerGain.connect(musicBus);
  }

  setState(next: MusicState, intensity = this.intensity) {
    this.intensity = Math.max(0, Math.min(1, intensity));
    if (next === this.state) {
      this.applyFilter();
      return;
    }
    this.state = next;
    this.crossfadeToCurrent();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stop();
    } else if (this.ctx && this.ctx.state === 'running') {
      this.start();
    }
  }

  getState(): MusicState {
    return this.state;
  }

  private applyFilter() {
    if (!this.ctx || !this.themeFilter) return;
    const theme = MUSIC_THEMES[this.state];
    const cutoff = Math.min(4800, Math.max(600, (900 + this.intensity * 1900) * theme.brightness));
    this.themeFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.35);
  }

  private crossfadeToCurrent() {
    if (!this.ctx || !this.layerGain) return;
    if (this.crossfading) return;
    this.crossfading = true;
    const now = this.ctx.currentTime;
    this.layerGain.gain.cancelScheduledValues(now);
    this.layerGain.gain.setTargetAtTime(0.08, now, 0.25);

    window.setTimeout(() => {
      this.crossfading = false;
      this.step = 0;
      this.restartScheduler();
      if (this.ctx && this.layerGain) {
        this.applyFilter();
        this.layerGain.gain.setTargetAtTime(0.88, this.ctx.currentTime, 0.38);
      }
    }, 320);
  }

  start() {
    if (!this.enabled || !this.ctx || !this.themeFilter) return;
    if (this.timer !== null) return;
    this.restartScheduler();
  }

  private restartScheduler() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (!this.enabled || !this.ctx || !this.themeFilter) return;
    const theme = MUSIC_THEMES[this.state];
    this.timer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.themeFilter || this.ctx.state !== 'running') return;
      this.playBeat(theme);
    }, theme.tempoMs);
  }

  private playBeat(theme: MusicTheme) {
    if (!this.ctx || !this.themeFilter) return;
    const now = this.ctx.currentTime;
    const note = theme.notes[this.step % theme.notes.length];
    const leadDur = (theme.tempoMs / 1000) * 1.15;

    // Lead voice
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = theme.wave;
    osc.frequency.setValueAtTime(note, now);
    const vol = (0.042 + this.intensity * 0.025) * (theme.wave === 'sawtooth' ? 0.55 : 1);
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0006, now + leadDur);
    osc.connect(g);
    g.connect(this.themeFilter);
    osc.start(now);
    osc.stop(now + leadDur + 0.03);

    // Bass drone every 2 beats
    if (this.step % 2 === 0) {
      const bassNote = theme.bass[Math.floor(this.step / 2) % theme.bass.length];
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      const bDur = (theme.tempoMs / 1000) * 2.1;
      bOsc.type = theme.bassWave;
      bOsc.frequency.setValueAtTime(bassNote, now);
      bGain.gain.setValueAtTime(0.0008, now);
      bGain.gain.linearRampToValueAtTime(0.048 * (theme.bassWave === 'sawtooth' ? 0.5 : 1), now + 0.06);
      bGain.gain.exponentialRampToValueAtTime(0.0006, now + bDur);
      bOsc.connect(bGain);
      bGain.connect(this.themeFilter);
      bOsc.start(now);
      bOsc.stop(now + bDur + 0.04);
    }

    // Subtle percussive drum pulse in siege/combat
    if ((this.state === 'siege' || this.state === 'combat') && this.step % 2 === 0) {
      const dOsc = this.ctx.createOscillator();
      const dGain = this.ctx.createGain();
      dOsc.type = 'triangle';
      dOsc.frequency.setValueAtTime(this.state === 'siege' ? 92 : 112, now);
      dOsc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
      dGain.gain.setValueAtTime(0.001, now);
      dGain.gain.linearRampToValueAtTime(0.06 + this.intensity * 0.04, now + 0.008);
      dGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.18);
      dOsc.connect(dGain);
      dGain.connect(this.themeFilter);
      dOsc.start(now);
      dOsc.stop(now + 0.2);
    }

    this.step++;
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  dispose() {
    this.stop();
    try {
      this.themeFilter?.disconnect();
      this.layerGain?.disconnect();
    } catch {
      // ignore
    }
    this.themeFilter = null;
    this.layerGain = null;
    this.bus = null;
    this.ctx = null;
  }
}
