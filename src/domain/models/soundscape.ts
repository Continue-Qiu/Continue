export type SoundChannelId =
  | 'rain'
  | 'thunder'
  | 'forest'
  | 'ocean'
  | 'fireplace'
  | 'cafe'
  | 'train'
  | 'stream'
  | 'brownNoise'
  | 'binaural';

export type SoundTempo = 'slow' | 'tide' | 'glide' | 'flicker';

export interface SoundScenePalette {
  /** 深色材质主题（墨石 / 松烟）下的 3 层低饱和电影感色值 */
  dark: [string, string, string];
  /** 素纸浅色材质主题下的 3 层温润水彩感色值 */
  light: [string, string, string];
  tempo: SoundTempo;
}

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
  english: string;
  description: string;
  palette: SoundScenePalette;
  levels: SoundLevels;
  isSilent?: boolean;
}
