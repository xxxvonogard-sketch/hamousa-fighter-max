export type HamoosaGraphicsLevel = 'ultra_low' | 'low' | 'medium' | 'high' | 'cinematic';

export interface HamoosaGraphicsPreset {
  shadows: boolean;
  reflections: boolean;
  particles: number;
  textureQuality: number;
  renderScale: number;
}

export const HAMOOSA_GRAPHICS_CHANGE_EVENT = 'hamoosa:graphics-change';

export const HamoosaGraphics: {
  presets: Record<HamoosaGraphicsLevel, HamoosaGraphicsPreset>;
  current: HamoosaGraphicsLevel;
  setQuality: (level: HamoosaGraphicsLevel) => HamoosaGraphicsPreset;
} = {
  presets: {
    ultra_low: {
      shadows: false,
      reflections: false,
      particles: 0.1,
      textureQuality: 0.35,
      renderScale: 0.6,
    },
    low: {
      shadows: false,
      reflections: false,
      particles: 0.25,
      textureQuality: 0.5,
      renderScale: 0.75,
    },
    medium: {
      shadows: true,
      reflections: false,
      particles: 0.5,
      textureQuality: 0.75,
      renderScale: 0.9,
    },
    high: {
      shadows: true,
      reflections: true,
      particles: 0.8,
      textureQuality: 1,
      renderScale: 1,
    },
    cinematic: {
      shadows: true,
      reflections: true,
      particles: 1,
      textureQuality: 1,
      renderScale: 1.25,
    },
  },
  current: 'high',
  setQuality(level: HamoosaGraphicsLevel): HamoosaGraphicsPreset {
    const settings = this.presets[level];
    if (!settings) {
      throw new Error('مستوى الجودة غير معروف');
    }
    this.current = level;
    window.dispatchEvent(
      new CustomEvent<HamoosaGraphicsPreset>(HAMOOSA_GRAPHICS_CHANGE_EVENT, {
        detail: settings,
      })
    );
    return settings;
  },
};
