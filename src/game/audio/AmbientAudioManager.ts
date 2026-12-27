import type { AudioContextFrame } from './types';

/**
 * Dynamic AmbientAudioManager:
 * Reuses persistent looping filtered-noise & subtle harmonic nodes (minimal CPU & voices!)
 * to synthesize Wind, Rain, River/Waterfall, City Market Crowd, Castle Torch/Hall, and Night Insects.
 * Smoothly adapts to weather, time of day, city population, biome, and player location.
 */
export class AmbientAudioManager {
  private ctx: AudioContext | null = null;
  private bus: AudioNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private riverGain: GainNode | null = null;
  private cityGain: GainNode | null = null;
  private torchGain: GainNode | null = null;
  private nightGain: GainNode | null = null;
  private sources: AudioBufferSourceNode[] = [];
  private oscillators: OscillatorNode[] = [];
  private active = false;
  private enabled = true;
  private lastThunderAt = 0;
  private lastBirdAt = 0;
  private lastBellAt = 0;
  private lastAnvilAt = 0;

  attach(ctx: AudioContext, envBus: AudioNode) {
    this.ctx = ctx;
    this.bus = envBus;
    this.buildLoops();
  }

  private createNoiseBuffer(ctx: AudioContext, kind: 'pink' | 'white' | 'brown'): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === 'white') {
        out[i] = white * 0.45;
      } else if (kind === 'pink') {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1) * 1.4));
      } else {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        out[i] = lastOut * 2.2;
      }
    }
    return buffer;
  }

  private makeLoop(buffer: AudioBuffer, filterType: BiquadFilterType, freq: number, q: number): {
    gain: GainNode;
    filter: BiquadFilterNode;
  } | null {
    if (!this.ctx || !this.bus) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bus);
    src.start();
    this.sources.push(src);
    return { gain, filter };
  }

  private buildLoops() {
    if (!this.ctx || !this.bus || this.active) return;
    const pink = this.createNoiseBuffer(this.ctx, 'pink');
    const white = this.createNoiseBuffer(this.ctx, 'white');
    const brown = this.createNoiseBuffer(this.ctx, 'brown');

    const wind = this.makeLoop(pink, 'bandpass', 360, 0.7);
    if (wind) {
      this.windGain = wind.gain;
      this.windFilter = wind.filter;
    }
    const rain = this.makeLoop(white, 'bandpass', 1800, 0.5);
    if (rain) {
      this.rainGain = rain.gain;
      this.rainFilter = rain.filter;
    }
    const river = this.makeLoop(brown, 'lowpass', 620, 0.8);
    if (river) this.riverGain = river.gain;
    const city = this.makeLoop(pink, 'bandpass', 580, 0.9);
    if (city) this.cityGain = city.gain;
    const torch = this.makeLoop(brown, 'bandpass', 920, 1.4);
    if (torch) this.torchGain = torch.gain;

    // Night crickets subtle harmonic oscillator
    const cricket = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    cricket.type = 'sine';
    cricket.frequency.value = 3950;
    cGain.gain.value = 0;
    cricket.connect(cGain);
    cGain.connect(this.bus);
    cricket.start();
    this.oscillators.push(cricket);
    this.nightGain = cGain;

    this.active = true;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled && this.ctx) {
      const now = this.ctx.currentTime;
      this.windGain?.gain.setTargetAtTime(0, now, 0.2);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.2);
      this.riverGain?.gain.setTargetAtTime(0, now, 0.2);
      this.cityGain?.gain.setTargetAtTime(0, now, 0.2);
      this.torchGain?.gain.setTargetAtTime(0, now, 0.2);
      this.nightGain?.gain.setTargetAtTime(0, now, 0.2);
    }
  }

  update(frame: AudioContextFrame, reduceBackground: boolean) {
    if (!this.ctx || !this.bus || !this.enabled || !this.active) return;
    const now = this.ctx.currentTime;
    const bgScale = reduceBackground ? 0.35 : 1.0;
    const isNight = frame.timeOfDay < 0.22 || frame.timeOfDay > 0.78;

    // Wind varies by biome, season & indoor damping
    const baseWind =
      frame.biome === 'mountain'
        ? 0.085
        : frame.biome === 'desert'
          ? 0.068
          : frame.biome === 'forest'
            ? 0.055
            : 0.042;
    const seasonWind = frame.season === 'winter' || frame.season === 'autumn' ? 1.35 : 1.0;
    const windVol = (frame.isIndoor ? baseWind * 0.22 : baseWind * seasonWind) * bgScale;
    this.windGain?.gain.setTargetAtTime(windVol, now, 0.5);
    this.windFilter?.frequency.setTargetAtTime(
      frame.biome === 'mountain' ? 520 : frame.season === 'winter' ? 480 : 340,
      now,
      0.6
    );

    // Rain intensity
    const rainTarget =
      frame.rainIntensity === 'heavy'
        ? 0.14
        : frame.rainIntensity === 'medium'
          ? 0.08
          : frame.rainIntensity === 'light'
            ? 0.035
            : 0;
    this.rainGain?.gain.setTargetAtTime(
      (frame.isIndoor ? rainTarget * 0.35 : rainTarget) * bgScale,
      now,
      0.45
    );
    this.rainFilter?.frequency.setTargetAtTime(
      frame.rainIntensity === 'heavy' ? 2300 : 1650,
      now,
      0.4
    );

    // River / waterfall
    this.riverGain?.gain.setTargetAtTime(frame.nearRiver ? 0.065 * bgScale : 0, now, 0.5);

    // City crowd scales with cityPopulation & time of day
    const popFactor = Math.min(1, frame.cityPopulation / 260);
    const cityTarget =
      frame.isNearCity && !isNight
        ? (0.025 + popFactor * 0.055) * Math.max(0.4, frame.cityActivity) * bgScale
        : 0;
    this.cityGain?.gain.setTargetAtTime(cityTarget, now, 0.5);

    // Castle torches / hall hum
    this.torchGain?.gain.setTargetAtTime(
      (frame.isNearCastle || frame.isIndoor ? 0.048 : 0.008) * bgScale,
      now,
      0.5
    );

    // Night insects (soft pulse)
    const insectBase = isNight && !frame.isIndoor && frame.rainIntensity === 'none' ? 0.0055 * bgScale : 0;
    const pulse = 0.55 + 0.45 * Math.sin(now * 9.5);
    this.nightGain?.gain.setTargetAtTime(insectBase * pulse, now, 0.15);

    // Occasional one-shot environmental details (low rate = zero spam)
    if (frame.rainIntensity === 'heavy' && now - this.lastThunderAt > 11 && Math.random() < 0.08) {
      this.lastThunderAt = now;
      this.triggerThunder(bgScale);
    }
    if (!isNight && !frame.isIndoor && frame.rainIntensity === 'none' && now - this.lastBirdAt > 6.5 && Math.random() < 0.12) {
      this.lastBirdAt = now;
      this.triggerBirdChirp(bgScale);
    }
    if (frame.isNearCity && !isNight && now - this.lastBellAt > 19 && Math.random() < 0.05) {
      this.lastBellAt = now;
      this.triggerCityBell(bgScale);
    }
    if (frame.isNearCity && !isNight && now - this.lastAnvilAt > 4.2 && Math.random() < 0.14) {
      this.lastAnvilAt = now;
      this.triggerBlacksmithAnvil(bgScale);
    }
  }

  triggerThunder(scale = 1) {
    if (!this.ctx || !this.bus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 1.4);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 * scale, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.5);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.bus);
    osc.start(now);
    osc.stop(now + 1.6);
  }

  private triggerBirdChirp(scale = 1) {
    if (!this.ctx || !this.bus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1850 + Math.random() * 750;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(base * 0.94, now + 0.15);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.015 * scale, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 0.17);
    osc.connect(g);
    g.connect(this.bus);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  triggerCityBell(scale = 1) {
    if (!this.ctx || !this.bus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.026 * scale, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 1.3);
    osc.connect(g);
    g.connect(this.bus);
    osc.start(now);
    osc.stop(now + 1.35);
  }

  private triggerBlacksmithAnvil(scale = 1) {
    if (!this.ctx || !this.bus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1420 + Math.random() * 220, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.012 * scale, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 0.11);
    osc.connect(g);
    g.connect(this.bus);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  getActiveLoopCount(): number {
    return this.active && this.enabled ? 6 : 0;
  }

  dispose() {
    for (const s of this.sources) {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // ignore
      }
    }
    for (const o of this.oscillators) {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore
      }
    }
    this.sources = [];
    this.oscillators = [];
    this.active = false;
    this.ctx = null;
    this.bus = null;
  }
}
