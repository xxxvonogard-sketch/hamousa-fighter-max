import type { AudioPool } from './AudioPool';
import type { SpatialAudioManager } from './SpatialAudioManager';
import type {
  AudioBusId,
  AudioSettingsState,
  CombatAudioEvent,
  CommanderRole,
  TerrainSurface,
  Vec3Like,
} from './types';

export interface SynthesisHost {
  getContext(): AudioContext | null;
  getBus(bus: AudioBusId): AudioNode | null;
  getSettings(): AudioSettingsState;
  getPool(): AudioPool;
  getSpatial(): SpatialAudioManager;
  duckAmbient(durationSec: number): void;
  unlock(): void;
  isIndoor(): boolean;
}

function playSynthTone(
  host: SynthesisHost,
  bus: AudioBusId,
  tag: string,
  priority: number,
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType,
  baseVolume: number,
  pos?: Vec3Like,
  minCooldownSec = 0
): boolean {
  const ctx = host.getContext();
  const busNode = host.getBus(bus);
  if (!ctx || !busNode || ctx.state !== 'running' || baseVolume <= 0.002) return false;

  const settings = host.getSettings();
  const now = ctx.currentTime;
  const pool = host.getPool();

  if (minCooldownSec > 0 && !pool.canPlayWithCooldown(tag, minCooldownSec, now)) {
    return false;
  }

  // Distance culling before even allocating Web Audio nodes!
  const spatial = host.getSpatial();
  const dist = pos ? spatial.computeDistance(pos) : 0;
  if (pos && dist >= settings.limits.AUDIO_DISTANCE_LIMIT) {
    return false;
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const stopFn = () => {
    try {
      osc.stop();
      osc.disconnect();
      gain.disconnect();
    } catch {
      // ignore
    }
  };

  if (!pool.acquire(bus, tag, durationSec, priority, now, settings.limits, stopFn)) {
    return false;
  }

  const chain = spatial.connectSpatial(
    gain,
    busNode,
    pos,
    settings.spatialAudioEnabled,
    settings.audioQuality,
    settings.limits.AUDIO_DISTANCE_LIMIT,
    host.isIndoor()
  );
  const finalVol = baseVolume * chain.gainFactor;
  if (finalVol <= 0.001) {
    chain.cleanupNodes.forEach((n) => n.disconnect());
    return false;
  }

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(22, freqStart), now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
  }
  gain.gain.setValueAtTime(0.0008, now);
  gain.gain.linearRampToValueAtTime(finalVol, now + Math.min(0.02, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0005, now + durationSec);

  osc.connect(gain);
  osc.onended = () => {
    try {
      osc.disconnect();
      gain.disconnect();
      chain.cleanupNodes.forEach((n) => n.disconnect());
    } catch {
      // ignore
    }
  };
  osc.start(now);
  osc.stop(now + durationSec + 0.025);
  return true;
}

/**
 * Soldier movement, armor, horse, falling & vocal reactions with anti-repeat variations.
 */
export class SoldierAudioController {
  constructor(private host: SynthesisHost) {}

  playFootstep(surface: TerrainSurface = 'grass', sprinting = false, heavy = false, pos?: Vec3Like) {
    const pitchTable = {
      grass: [125, 142, 158, 172],
      stone: [215, 240, 268, 295],
      sand: [95, 112, 126, 140],
    }[surface];
    const idx = this.host.getPool().pickNonRepeatingIndex(`step_${surface}`, pitchTable.length);
    const freq = (heavy ? 0.65 : 1.0) * pitchTable[idx] * (0.96 + Math.random() * 0.08);
    const vol = (heavy ? 0.085 : sprinting ? 0.055 : 0.036) * (0.9 + Math.random() * 0.2);
    playSynthTone(
      this.host,
      'soldiers',
      `step_${surface}`,
      heavy ? 3 : 1,
      freq,
      Math.max(32, freq * 0.34),
      heavy ? 0.095 : 0.055,
      surface === 'stone' ? 'square' : 'triangle',
      vol,
      pos,
      heavy ? 0.14 : 0.09
    );
  }

  playHorseMovement(gallop = false, pos?: Vec3Like) {
    const base = gallop ? 195 : 165;
    playSynthTone(this.host, 'soldiers', 'horse', 2, base, 65, 0.07, 'triangle', 0.06, pos, 0.14);
  }

  playArmorMove(pos?: Vec3Like) {
    playSynthTone(this.host, 'soldiers', 'armor', 1, 520 + Math.random() * 90, 310, 0.06, 'square', 0.025, pos, 0.22);
  }

  playSoldierFall(pos?: Vec3Like) {
    playSynthTone(this.host, 'soldiers', 'fall', 2, 140, 42, 0.18, 'triangle', 0.065, pos, 0.12);
  }

  playVocal(kind: 'cry' | 'pain' | 'victory' | 'retreat', pos?: Vec3Like) {
    const profiles = {
      cry: [330, 420, 0.22, 0.065] as const,
      pain: [260, 140, 0.15, 0.055] as const,
      victory: [440, 660, 0.28, 0.075] as const,
      retreat: [310, 210, 0.26, 0.07] as const,
    };
    const [f1, f2, dur, vol] = profiles[kind];
    playSynthTone(
      this.host,
      'soldiers',
      `vocal_${kind}`,
      kind === 'victory' || kind === 'retreat' ? 5 : 3,
      f1 * (0.92 + Math.random() * 0.16),
      f2 * (0.92 + Math.random() * 0.16),
      dur,
      'sawtooth',
      vol * 0.65,
      pos,
      0.35
    );
  }
}

/**
 * Event-based dynamic combat audio controller.
 * Enforces priority rules, distance attenuation, and grouped playback for large battles.
 */
export class CombatAudioController {
  constructor(private host: SynthesisHost) {}

  dispatch(event: CombatAudioEvent, pos?: Vec3Like, heavy = false) {
    switch (event) {
      case 'BattleStarted':
        this.host.duckAmbient(1.2);
        playSynthTone(this.host, 'combat', 'battle_horn', 9, 146.8, 196, 0.62, 'sawtooth', 0.12, pos, 2.5);
        break;
      case 'SwordHit': {
        const idx = this.host.getPool().pickNonRepeatingIndex('sword', 4);
        const f = [195, 225, 255, 280][idx];
        playSynthTone(this.host, 'combat', 'sword', 4, f, 72, 0.085, 'sawtooth', heavy ? 0.11 : 0.08, pos, 0.05);
        break;
      }
      case 'ArrowReleased':
        playSynthTone(this.host, 'combat', 'arrow_rel', 3, 820 + Math.random() * 90, 310, 0.09, 'triangle', 0.075, pos, 0.06);
        break;
      case 'ArrowImpact':
        playSynthTone(this.host, 'combat', 'arrow_hit', 4, 340, 120, 0.07, 'square', 0.055, pos, 0.07);
        break;
      case 'SiegeStarted':
        this.host.duckAmbient(1.8);
        playSynthTone(this.host, 'combat', 'siege_horn', 10, 110, 146.8, 0.85, 'sawtooth', 0.15, pos, 1.5);
        break;
      case 'GateDamaged':
        playSynthTone(this.host, 'combat', 'gate_dmg', 8, 130, 34, 0.34, 'sawtooth', 0.16, pos, 0.25);
        break;
      case 'WallDestroyed':
        this.host.duckAmbient(1.5);
        playSynthTone(this.host, 'combat', 'wall_break', 10, 96, 24, 0.55, 'sawtooth', 0.19, pos, 0.5);
        break;
      case 'TowerAttacked':
        playSynthTone(this.host, 'combat', 'tower_hit', 5, 290, 110, 0.11, 'square', 0.065, pos, 0.14);
        break;
      case 'CastleCaptured':
        this.host.duckAmbient(2.2);
        [392, 494, 587, 784].forEach((n, i) => {
          window.setTimeout(() => {
            playSynthTone(this.host, 'notifications', 'castle_cap', 10, n, n, 0.38, 'triangle', 0.15);
          }, i * 110);
        });
        break;
      case 'ArmyRetreating':
        playSynthTone(this.host, 'notifications', 'retreat_horn', 9, 293.66, 174.61, 0.52, 'sawtooth', 0.11, pos, 1.8);
        break;
    }
  }

  playGunshot(heavy = false, pos?: Vec3Like) {
    playSynthTone(
      this.host,
      'combat',
      heavy ? 'gun_heavy' : 'gun_light',
      heavy ? 5 : 3,
      heavy ? 185 : 310 + Math.random() * 55,
      48,
      heavy ? 0.13 : 0.075,
      'sawtooth',
      heavy ? 0.11 : 0.068,
      pos,
      heavy ? 0.09 : 0.045
    );
  }

  playShieldImpact(pos?: Vec3Like) {
    playSynthTone(this.host, 'combat', 'shield', 4, 420 + Math.random() * 140, 165, 0.065, 'square', 0.052, pos, 0.08);
  }

  playExplosion(pos?: Vec3Like) {
    playSynthTone(this.host, 'combat', 'exp_a', 8, 125, 28, 0.36, 'sawtooth', 0.16, pos, 0.15);
    window.setTimeout(() => {
      playSynthTone(this.host, 'combat', 'exp_b', 7, 72, 24, 0.28, 'triangle', 0.14, pos, 0.1);
    }, 65);
  }
}

/**
 * Dedicated King & Commander audio profiles.
 * Higher priority than ambient crowd; automatically ducks background ambience briefly.
 */
export class CommanderAudioController {
  constructor(private host: SynthesisHost) {}

  playCall(
    role: CommanderRole,
    callType: 'order' | 'warning' | 'victory' | 'battle' | 'reinforcement' | 'capture'
  ) {
    this.host.unlock();
    this.host.duckAmbient(1.1);

    const rolePitch: Record<CommanderRole, number> = {
      king: 196,
      army_commander: 220,
      infantry_commander: 174.61,
      cavalry_commander: 246.94,
      archer_commander: 293.66,
    };
    const base = rolePitch[role];
    const intervals =
      callType === 'victory' || callType === 'capture'
        ? [1, 1.25, 1.5]
        : callType === 'warning'
          ? [1.15, 0.92]
          : callType === 'reinforcement'
            ? [1, 1.33, 1.5]
            : [1, 1.18];

    intervals.forEach((mult, idx) => {
      window.setTimeout(() => {
        playSynthTone(
          this.host,
          'notifications',
          `cmd_${role}_${callType}`,
          10,
          base * mult,
          base * mult * (callType === 'warning' ? 0.9 : 1.03),
          0.22,
          role === 'king' ? 'triangle' : 'sawtooth',
          role === 'king' ? 0.14 : 0.085
        );
      }, idx * 105);
    });
  }
}

/**
 * UI & Notification audio controller on dedicated UI / Notifications buses.
 */
export class UIAudioController {
  constructor(private host: SynthesisHost) {}

  playSelect() {
    this.host.unlock();
    playSynthTone(this.host, 'ui', 'select', 6, 520, 660, 0.09, 'triangle', 0.15, undefined, 0.03);
  }

  playMove() {
    this.host.unlock();
    playSynthTone(this.host, 'ui', 'move', 6, 340, 480, 0.11, 'sine', 0.13, undefined, 0.04);
  }

  playCoin() {
    playSynthTone(this.host, 'ui', 'coin_a', 5, 988, 988, 0.1, 'sine', 0.085, undefined, 0.06);
    window.setTimeout(() => {
      playSynthTone(this.host, 'ui', 'coin_b', 5, 1319, 1319, 0.18, 'sine', 0.085);
    }, 55);
  }

  playRecruit() {
    this.host.unlock();
    [440, 554, 659].forEach((n, i) => {
      window.setTimeout(() => {
        playSynthTone(this.host, 'ui', 'recruit', 7, n, n, i === 2 ? 0.24 : 0.14, 'triangle', 0.14);
      }, i * 70);
    });
  }

  playUpgrade() {
    this.host.unlock();
    [523, 659, 784, 1046].forEach((n, i) => {
      window.setTimeout(() => {
        playSynthTone(this.host, 'notifications', 'upgrade', 8, n, n, i === 3 ? 0.34 : 0.16, i === 3 ? 'triangle' : 'sine', 0.15);
      }, i * 90);
    });
  }

  playWaveHorn() {
    this.host.unlock();
    this.host.duckAmbient(1.4);
    playSynthTone(this.host, 'notifications', 'wave_a', 10, 146.8, 138, 0.72, 'sawtooth', 0.12);
    window.setTimeout(() => {
      playSynthTone(this.host, 'notifications', 'wave_b', 10, 196, 185, 0.85, 'sawtooth', 0.11);
    }, 250);
  }

  playRegionUnlock() {
    this.host.unlock();
    this.host.duckAmbient(1.8);
    [392, 494, 587, 784].forEach((n, i) => {
      window.setTimeout(() => {
        playSynthTone(this.host, 'notifications', 'region_unlock', 10, n, n, 0.35, 'triangle', 0.14);
      }, i * 110);
    });
  }

  playDefeat() {
    this.host.unlock();
    [293.66, 261.63, 220, 174.61].forEach((n, i) => {
      window.setTimeout(() => {
        playSynthTone(this.host, 'notifications', 'defeat', 10, n, n * 0.96, 0.42, 'sawtooth', 0.11);
      }, i * 170);
    });
  }

  playRechargeSuccess() {
    this.host.unlock();
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, i) => {
      window.setTimeout(() => {
        playSynthTone(this.host, 'notifications', 'recharge', 10, n, n, 0.28, 'triangle', 0.14);
      }, i * 75);
    });
  }
}
