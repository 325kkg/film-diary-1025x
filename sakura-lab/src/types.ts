export type TimeOfDay = 'day' | 'dusk' | 'night';
export type WeatherMode = 'clear' | 'rain' | 'mist';
export type QualityTier = 'cinema' | 'smooth';
export type CameraPresetKey = 'overview' | 'bridge' | 'torii' | 'pet';

export interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

export interface PetalBurstEvent {
  id: number;
  origin: [number, number, number];
  colors?: number[];
  count?: number;
}

export type GlbSlotKey = 'sakura' | 'bridge' | 'torii' | 'lantern' | 'shrine' | 'kangkang';
