export type SoundChannelId =
  | 'rain'
  | 'wind'
  | 'ocean'
  | 'brownNoise'
  | 'fireplace'
  | 'binaural';

export interface SoundChannelMeta {
  id: SoundChannelId;
  name: string;
  subtitle: string;
  defaultVolume: number;
}

export type SoundLevels = Record<SoundChannelId, number>;

export interface SoundPreset {
  id: string;
  name: string;
  description: string;
  levels: SoundLevels;
}
