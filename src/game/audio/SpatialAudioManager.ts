import type { AcousticZone, AudioQualityTier, Vec3Like } from './types';

/**
 * Spatial 3D audio helper implementing:
 * - Listener positioning & orientation
 * - PannerNode (HRTF on high quality, equalpower on low/medium)
 * - Distance attenuation & distance culling
 * - Simple indoor/outdoor occlusion lowpass filter
 * - Procedural impulse-response ConvolverNode reverb zone
 */
export class SpatialAudioManager {
  private ctx: AudioContext | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private currentZone: AcousticZone = 'outdoor';
  private listenerPos: Vec3Like = { x: 0, y: 8, z: 0 };

  attach(ctx: AudioContext, masterBus: AudioNode) {
    this.ctx = ctx;
    this.reverbNode = ctx.createConvolver();
    this.reverbSendGain = ctx.createGain();
    this.reverbSendGain.gain.value = 0.08;
    this.reverbNode.buffer = this.buildImpulseResponse(ctx, 1.35, 2.8);
    this.reverbSendGain.connect(this.reverbNode);
    this.reverbNode.connect(masterBus);
  }

  private buildImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return buffer;
  }

  updateListener(pos: Vec3Like, forward: Vec3Like, zone: AcousticZone, isIndoor: boolean) {
    this.listenerPos = pos;
    this.currentZone = zone;
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(pos.x, now, 0.08);
      listener.positionY.setTargetAtTime(pos.y, now, 0.08);
      listener.positionZ.setTargetAtTime(pos.z, now, 0.08);
      listener.forwardX.setTargetAtTime(forward.x, now, 0.08);
      listener.forwardY.setTargetAtTime(forward.y, now, 0.08);
      listener.forwardZ.setTargetAtTime(forward.z, now, 0.08);
      listener.upX.setValueAtTime(0, now);
      listener.upY.setValueAtTime(1, now);
      listener.upZ.setValueAtTime(0, now);
    }

    if (this.reverbSendGain) {
      const targetWet = isIndoor
        ? 0.34
        : zone === 'mountain'
          ? 0.22
          : zone === 'forest'
            ? 0.14
            : zone === 'city_market'
              ? 0.12
              : 0.07;
      this.reverbSendGain.gain.setTargetAtTime(targetWet, now, 0.25);
    }
  }

  computeDistance(pos?: Vec3Like): number {
    if (!pos) return 0;
    const dx = pos.x - this.listenerPos.x;
    const dy = (pos.y - this.listenerPos.y) * 0.35;
    const dz = pos.z - this.listenerPos.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  computeAttenuation(distance: number, maxDist: number): number {
    if (distance >= maxDist) return 0;
    const norm = Math.max(0, 1 - distance / Math.max(1, maxDist));
    return norm * norm;
  }

  /**
   * Builds a spatial output chain (optional PannerNode + distance lowpass occlusion + reverb send)
   * connecting into the target audio bus.
   */
  connectSpatial(
    sourceNode: AudioNode,
    busDestination: AudioNode,
    pos: Vec3Like | undefined,
    spatialEnabled: boolean,
    quality: AudioQualityTier,
    maxDist: number,
    isIndoor = false
  ): { gainFactor: number; distance: number; cleanupNodes: AudioNode[] } {
    if (!this.ctx || !pos) {
      sourceNode.connect(busDestination);
      return { gainFactor: 1, distance: 0, cleanupNodes: [] };
    }

    const distance = this.computeDistance(pos);
    const att = this.computeAttenuation(distance, maxDist);
    if (att <= 0.015) {
      return { gainFactor: 0, distance, cleanupNodes: [] };
    }

    const cleanupNodes: AudioNode[] = [];
    let tail: AudioNode = sourceNode;

    // Distance-based lowpass filter for natural air absorption & indoor occlusion
    if (quality !== 'low') {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      const distFactor = Math.max(0, Math.min(1, distance / Math.max(1, maxDist)));
      const cutoff = isIndoor
        ? Math.max(900, 4200 - distFactor * 2600)
        : Math.max(1200, 14000 - distFactor * 11500);
      lp.frequency.value = cutoff;
      tail.connect(lp);
      tail = lp;
      cleanupNodes.push(lp);
    }

    if (spatialEnabled) {
      const panner = this.ctx.createPanner();
      panner.panningModel = quality === 'high' ? 'HRTF' : 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 8;
      panner.maxDistance = maxDist;
      panner.rolloffFactor = 1.15;
      panner.positionX.value = pos.x;
      panner.positionY.value = pos.y;
      panner.positionZ.value = pos.z;
      tail.connect(panner);
      tail = panner;
      cleanupNodes.push(panner);
    }

    tail.connect(busDestination);
    if (this.reverbSendGain && quality !== 'low') {
      tail.connect(this.reverbSendGain);
    }

    return { gainFactor: att, distance, cleanupNodes };
  }

  getZone(): AcousticZone {
    return this.currentZone;
  }

  dispose() {
    try {
      this.reverbSendGain?.disconnect();
      this.reverbNode?.disconnect();
    } catch {
      // ignore
    }
    this.reverbSendGain = null;
    this.reverbNode = null;
    this.ctx = null;
  }
}
