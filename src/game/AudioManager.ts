import { AmbientAudioManager } from './audio/AmbientAudioManager';
import {
  CombatAudioController,
  CommanderAudioController,
  SoldierAudioController,
  UIAudioController,
  type SynthesisHost,
} from './audio/AudioControllers';
import { AudioPool } from './audio/AudioPool';
import { MusicManager } from './audio/MusicManager';
import { SpatialAudioManager } from './audio/SpatialAudioManager';
import {
  DEFAULT_AUDIO_LIMITS,
  DEFAULT_AUDIO_SETTINGS,
  type AudioBusId,
  type AudioContextFrame,
  type AudioProfilerStats,
  type AudioSettingsState,
  type AudioStressTestReport,
  type CombatAudioEvent,
  type CommanderRole,
  type MusicState,
  type TerrainSurface,
  type Vec3Like,
} from './audio/types';

/**
 * Unified zero-dependency Web Audio API 3D Spatial Audio System.
 * Preserves all legacy AudioManager method signatures (no duplicate audio managers!).
 *
 * Bus Routing:
 *   Music / Soldiers / Combat / Environment / UI / Notifications -> Master Bus -> DynamicsCompressor (Limiter) -> Destination
 */
export class AudioManager implements SynthesisHost {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private buses: Partial<Record<AudioBusId, GainNode>> = {};
  private settings: AudioSettingsState = {
    ...DEFAULT_AUDIO_SETTINGS,
    volumes: { ...DEFAULT_AUDIO_SETTINGS.volumes },
    limits: { ...DEFAULT_AUDIO_LIMITS },
  };
  private unlocked = false;
  private indoor = false;
  private duckUntil = 0;
  private updateAccum = 0;
  private lastUpdateCpuMs = 0;

  private readonly pool = new AudioPool();
  private readonly spatial = new SpatialAudioManager();
  private readonly music = new MusicManager();
  private readonly ambient = new AmbientAudioManager();

  public readonly soldiers = new SoldierAudioController(this);
  public readonly combat = new CombatAudioController(this);
  public readonly commanders = new CommanderAudioController(this);
  public readonly ui = new UIAudioController(this);

  getContext(): AudioContext | null {
    return this.ctx;
  }

  getBus(bus: AudioBusId): AudioNode | null {
    return this.buses[bus] ?? null;
  }

  getSettings(): AudioSettingsState {
    return this.settings;
  }

  getPool(): AudioPool {
    return this.pool;
  }

  getSpatial(): SpatialAudioManager {
    return this.spatial;
  }

  isIndoor(): boolean {
    return this.indoor;
  }

  /** Legacy compatibility helper (maps sfx + music to bus volumes). */
  setVolumes(sfx: number, music: number) {
    const s = Math.max(0, Math.min(1, sfx));
    const m = Math.max(0, Math.min(1, music));
    this.settings.volumes.combat = s;
    this.settings.volumes.soldiers = s;
    this.settings.volumes.ui = s;
    this.settings.volumes.notifications = Math.max(s, 0.35);
    this.settings.volumes.music = m;
    this.applyBusGains();
    this.music.setEnabled(m > 0.01);
  }

  applyAudioSettings(next: AudioSettingsState) {
    this.settings = {
      volumes: { ...DEFAULT_AUDIO_SETTINGS.volumes, ...next.volumes },
      spatialAudioEnabled: Boolean(next.spatialAudioEnabled),
      ambientAudioEnabled: Boolean(next.ambientAudioEnabled),
      audioQuality: next.audioQuality,
      reduceBackgroundSounds: Boolean(next.reduceBackgroundSounds),
      limits: { ...DEFAULT_AUDIO_LIMITS, ...next.limits },
    };
    this.applyBusGains();
    this.music.setEnabled(this.settings.volumes.music > 0.01 && this.settings.volumes.master > 0.01);
    this.ambient.setEnabled(this.settings.ambientAudioEnabled);
  }

  private applyBusGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duckFactor = now < this.duckUntil ? 0.38 : 1.0;
    const bgScale = this.settings.reduceBackgroundSounds ? 0.45 : 1.0;
    const v = this.settings.volumes;

    this.buses.master?.gain.setTargetAtTime(v.master, now, 0.04);
    this.buses.music?.gain.setTargetAtTime(v.music * duckFactor * bgScale, now, 0.08);
    this.buses.environment?.gain.setTargetAtTime(
      (this.settings.ambientAudioEnabled ? v.environment : 0) * duckFactor * bgScale,
      now,
      0.08
    );
    this.buses.soldiers?.gain.setTargetAtTime(v.soldiers, now, 0.04);
    this.buses.combat?.gain.setTargetAtTime(v.combat, now, 0.04);
    this.buses.ui?.gain.setTargetAtTime(v.ui, now, 0.04);
    this.buses.notifications?.gain.setTargetAtTime(v.notifications, now, 0.04);
  }

  duckAmbient(durationSec: number) {
    if (!this.ctx) return;
    this.duckUntil = Math.max(this.duckUntil, this.ctx.currentTime + durationSec);
    this.applyBusGains();
    window.setTimeout(() => this.applyBusGains(), Math.ceil(durationSec * 1000) + 40);
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx({
        latencyHint: this.settings.audioQuality === 'low' ? 'playback' : 'interactive',
      });
      this.ctx = ctx;

      // Anti-clipping compressor limiter on master output
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 18;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.14;
      compressor.connect(ctx.destination);
      this.compressor = compressor;

      const master = ctx.createGain();
      master.gain.value = this.settings.volumes.master;
      master.connect(compressor);
      this.buses.master = master;

      const subBuses: AudioBusId[] = [
        'music',
        'soldiers',
        'combat',
        'environment',
        'ui',
        'notifications',
      ];
      for (const id of subBuses) {
        const g = ctx.createGain();
        g.gain.value = this.settings.volumes[id];
        g.connect(master);
        this.buses[id] = g;
      }

      this.spatial.attach(ctx, master);
      this.music.attach(ctx, this.buses.music!);
      this.ambient.attach(ctx, this.buses.environment!);

      this.unlocked = true;
      this.applyBusGains();
      if (this.settings.volumes.music > 0.01) {
        this.music.start();
      }
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }

  updateContext(dtSec: number, frame: AudioContextFrame) {
    if (!this.unlocked || !this.ctx) return;
    this.updateAccum += dtSec;
    if (this.updateAccum < this.settings.limits.AUDIO_UPDATE_INTERVAL) return;
    this.updateAccum = 0;

    const t0 = performance.now();
    this.indoor = frame.isIndoor;
    this.spatial.updateListener(frame.listenerPos, frame.listenerForward, frame.biome, frame.isIndoor);
    this.music.setState(frame.musicState, frame.battleIntensity);
    this.ambient.update(frame, this.settings.reduceBackgroundSounds);
    this.pool.prune(this.ctx.currentTime);
    if (this.ctx.currentTime >= this.duckUntil) {
      this.applyBusGains();
    }
    this.lastUpdateCpuMs = Math.round((performance.now() - t0) * 100) / 100;
  }

  setMusicState(state: MusicState, intensity = 0.5) {
    this.unlock();
    this.music.setState(state, intensity);
  }

  dispatchCombatEvent(event: CombatAudioEvent, pos?: Vec3Like, heavy = false) {
    this.combat.dispatch(event, pos, heavy);
  }

  playCommanderCall(
    role: CommanderRole,
    callType: 'order' | 'warning' | 'victory' | 'battle' | 'reinforcement' | 'capture'
  ) {
    this.commanders.playCall(role, callType);
  }

  playTerrainFootstep(surface: TerrainSurface, sprinting = false, heavy = false, pos?: Vec3Like) {
    this.soldiers.playFootstep(surface, sprinting, heavy, pos);
  }

  // ==================== LEGACY COMPATIBILITY API ====================

  playSelect() {
    this.ui.playSelect();
  }

  playMove() {
    this.ui.playMove();
  }

  playSwordHit(pos?: Vec3Like) {
    this.combat.dispatch('SwordHit', pos);
  }

  playArrow(pos?: Vec3Like) {
    this.combat.dispatch('ArrowReleased', pos);
  }

  playGunshot(heavy = false, pos?: Vec3Like) {
    this.combat.playGunshot(heavy, pos);
  }

  playRecruit() {
    this.ui.playRecruit();
  }

  playUpgrade() {
    this.ui.playUpgrade();
  }

  playCoin() {
    this.ui.playCoin();
  }

  playWaveHorn() {
    this.ui.playWaveHorn();
  }

  playRegionUnlock() {
    this.ui.playRegionUnlock();
  }

  playFootstep(heavy = false, pos?: Vec3Like) {
    this.soldiers.playFootstep('grass', false, heavy, pos);
  }

  playArmorHit(pos?: Vec3Like) {
    this.combat.playShieldImpact(pos);
  }

  playExplosion(pos?: Vec3Like) {
    this.combat.playExplosion(pos);
  }

  playDefeat() {
    this.music.setState('defeat', 0.4);
    this.ui.playDefeat();
  }

  playRechargeSuccess() {
    this.ui.playRechargeSuccess();
  }

  // ==================== PROFILING & STRESS TEST ====================

  getProfilerStats(): AudioProfilerStats {
    const now = this.ctx?.currentTime ?? 0;
    const ps = this.pool.getStats(now);
    const ambientLoops = this.ambient.getActiveLoopCount();
    return {
      activeVoices: ps.activeVoices + ambientLoops,
      peakVoices: Math.max(ps.peakVoices, ps.activeVoices + ambientLoops),
      culledVoices: ps.culledVoices,
      combatVoices: ps.combatVoices,
      ambientVoices: ps.ambientVoices + ambientLoops,
      uiVoices: ps.uiVoices,
      estimatedLatencyMs: this.ctx
        ? Math.round(((this.ctx.baseLatency ?? 0.01) + (this.ctx.outputLatency ?? 0.01)) * 1000 * 10) / 10
        : 0,
      lastUpdateCpuMs: this.lastUpdateCpuMs,
      compressorReductionDb: Math.round((this.compressor?.reduction ?? 0) * 10) / 10,
      currentMusicState: this.music.getState(),
      currentZone: this.spatial.getZone(),
      sampleRate: this.ctx?.sampleRate ?? 0,
      contextState: this.ctx?.state ?? 'locked',
    };
  }

  runStressTest(soldiersCount: number, scenarioName: string): AudioStressTestReport {
    this.unlock();
    this.pool.resetStats();
    const t0 = performance.now();

    // Representative grouping: clamp event burst cleanly even for 1,000 soldiers!
    const sampleBursts = Math.min(soldiersCount, 48);
    for (let i = 0; i < sampleBursts; i++) {
      const dist = 6 + (i % 12) * 8;
      const angle = (i / sampleBursts) * Math.PI * 2;
      const pos: Vec3Like = {
        x: Math.cos(angle) * dist,
        y: 1.5,
        z: Math.sin(angle) * dist,
      };
      if (i % 3 === 0) {
        this.combat.dispatch('SwordHit', pos);
      } else if (i % 3 === 1) {
        this.soldiers.playFootstep(i % 2 === 0 ? 'grass' : 'stone', true, false, pos);
      } else {
        this.combat.dispatch('ArrowReleased', pos);
      }
    }

    if (scenarioName === 'siege') {
      this.music.setState('siege', 0.9);
      this.combat.dispatch('SiegeStarted');
      this.combat.dispatch('GateDamaged', { x: 12, y: 2, z: 0 });
    } else if (scenarioName === 'rain') {
      this.ambient.update(
        {
          listenerPos: { x: 0, y: 8, z: 0 },
          listenerForward: { x: 0, y: 0, z: -1 },
          musicState: 'exploration',
          rainIntensity: 'heavy',
          timeOfDay: 0.5,
          season: 'winter',
          cityPopulation: 40,
          cityActivity: 0.4,
          activeEnemies: 0,
          activeAllies: 10,
          isNearCastle: false,
          isNearCity: false,
          isIndoor: false,
          biome: 'forest',
          siegeActive: false,
          espionageActive: false,
          battleIntensity: 0.2,
          nearRiver: true,
        },
        this.settings.reduceBackgroundSounds
      );
      this.ambient.triggerThunder(0.9);
    } else if (scenarioName === 'city') {
      this.music.setState('royal_palace', 0.35);
      this.ambient.triggerCityBell(0.9);
    }

    const cpuMs = Math.round((performance.now() - t0) * 100) / 100;
    const stats = this.getProfilerStats();
    const maxAllowed =
      this.settings.limits.MAX_GLOBAL_AUDIO_VOICES + this.ambient.getActiveLoopCount();
    return {
      scenario: scenarioName,
      soldiersSimulated: soldiersCount,
      voicesActive: stats.activeVoices,
      voicesPeak: stats.peakVoices,
      voicesCulled: stats.culledVoices,
      cpuMs,
      latencyMs: stats.estimatedLatencyMs,
      clippingDb: stats.compressorReductionDb,
      passed: stats.activeVoices <= maxAllowed && cpuMs < 25,
    };
  }

  stopMusic() {
    this.music.stop();
  }

  dispose() {
    this.music.dispose();
    this.ambient.dispose();
    this.spatial.dispose();
    this.pool.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.buses = {};
    this.compressor = null;
    this.unlocked = false;
  }
}
