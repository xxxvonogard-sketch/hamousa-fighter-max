import type { AudioBusId, AudioConfigLimits } from './types';

interface ActiveVoice {
  id: number;
  bus: AudioBusId;
  tag: string;
  priority: number; // higher = kept over lower priority
  endsAt: number; // AudioContext time
  stopFn?: () => void;
}

/**
 * Priority-based AudioPool & anti-repeat variation picker.
 * Prevents excessive simultaneous voices, avoids repeating identical samples back-to-back,
 * and enforces configurable global/combat/ambient/ui limits.
 */
export class AudioPool {
  private voices: ActiveVoice[] = [];
  private nextId = 1;
  private peakVoices = 0;
  private culledVoices = 0;
  private lastVariationByKey = new Map<string, number>();
  private lastTagTime = new Map<string, number>();

  prune(nowSec: number) {
    if (this.voices.length === 0) return;
    this.voices = this.voices.filter((v) => v.endsAt > nowSec);
  }

  canPlayWithCooldown(tag: string, minIntervalSec: number, nowSec: number): boolean {
    const prev = this.lastTagTime.get(tag) ?? -999;
    if (nowSec - prev < minIntervalSec) {
      this.culledVoices++;
      return false;
    }
    this.lastTagTime.set(tag, nowSec);
    return true;
  }

  pickNonRepeatingIndex(key: string, count: number): number {
    if (count <= 1) return 0;
    const prev = this.lastVariationByKey.get(key) ?? -1;
    let idx = Math.floor(Math.random() * count);
    if (idx === prev) {
      idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    this.lastVariationByKey.set(key, idx);
    return idx;
  }

  acquire(
    bus: AudioBusId,
    tag: string,
    durationSec: number,
    priority: number,
    nowSec: number,
    limits: AudioConfigLimits,
    stopFn?: () => void
  ): boolean {
    this.prune(nowSec);

    // Check category-specific voice caps
    const busLimit = this.getBusCap(bus, limits);
    const sameBus = this.voices.filter((v) => v.bus === bus);
    if (sameBus.length >= busLimit) {
      const lowest = this.findLowestPriority(sameBus);
      if (lowest && lowest.priority < priority) {
        this.evict(lowest);
      } else {
        this.culledVoices++;
        return false;
      }
    }

    // Check global voice cap
    if (this.voices.length >= limits.MAX_GLOBAL_AUDIO_VOICES) {
      const lowest = this.findLowestPriority(this.voices);
      if (lowest && lowest.priority < priority) {
        this.evict(lowest);
      } else {
        this.culledVoices++;
        return false;
      }
    }

    this.voices.push({
      id: this.nextId++,
      bus,
      tag,
      priority,
      endsAt: nowSec + Math.max(0.03, durationSec),
      stopFn,
    });
    if (this.voices.length > this.peakVoices) {
      this.peakVoices = this.voices.length;
    }
    return true;
  }

  private getBusCap(bus: AudioBusId, limits: AudioConfigLimits): number {
    switch (bus) {
      case 'combat':
      case 'soldiers':
        return limits.MAX_COMBAT_AUDIO_VOICES;
      case 'environment':
      case 'music':
        return limits.MAX_AMBIENT_AUDIO_VOICES;
      case 'ui':
      case 'notifications':
        return limits.MAX_UI_AUDIO_VOICES;
      default:
        return limits.MAX_GLOBAL_AUDIO_VOICES;
    }
  }

  private findLowestPriority(list: ActiveVoice[]): ActiveVoice | null {
    if (list.length === 0) return null;
    let best = list[0];
    for (let i = 1; i < list.length; i++) {
      if (
        list[i].priority < best.priority ||
        (list[i].priority === best.priority && list[i].endsAt < best.endsAt)
      ) {
        best = list[i];
      }
    }
    return best;
  }

  private evict(voice: ActiveVoice) {
    try {
      voice.stopFn?.();
    } catch {
      // ignore already stopped nodes
    }
    this.voices = this.voices.filter((v) => v.id !== voice.id);
    this.culledVoices++;
  }

  getStats(nowSec: number) {
    this.prune(nowSec);
    let combatVoices = 0;
    let ambientVoices = 0;
    let uiVoices = 0;
    for (const v of this.voices) {
      if (v.bus === 'combat' || v.bus === 'soldiers') combatVoices++;
      else if (v.bus === 'environment' || v.bus === 'music') ambientVoices++;
      else uiVoices++;
    }
    return {
      activeVoices: this.voices.length,
      peakVoices: this.peakVoices,
      culledVoices: this.culledVoices,
      combatVoices,
      ambientVoices,
      uiVoices,
    };
  }

  resetStats() {
    this.peakVoices = this.voices.length;
    this.culledVoices = 0;
  }

  clear() {
    for (const v of this.voices) {
      try {
        v.stopFn?.();
      } catch {
        // ignore
      }
    }
    this.voices = [];
  }
}
