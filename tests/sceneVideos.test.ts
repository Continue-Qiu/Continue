import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOUND_PRESETS } from '@/domain/constants/presets';
import { SCENE_VIDEOS, getSceneVideo } from '@/domain/constants/sceneVideos';

describe('实景视频与声景映射', () => {
  it('每个内置声景都有本地短片与封面，且文件非空', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    for (const preset of SOUND_PRESETS) {
      const asset = SCENE_VIDEOS[preset.id];
      expect(asset, preset.id).toBeDefined();
      expect(asset.presetId).toBe(preset.id);
      for (const url of [asset.src, asset.poster]) {
        expect(url.startsWith('/videos/')).toBe(true);
        const file = path.join(publicDir, url.replace(/^\//, ''));
        expect(existsSync(file), file).toBe(true);
        expect(statSync(file).size).toBeGreaterThan(url.endsWith('.mp4') ? 100_000 : 2_000);
      }
      expect(['Mixkit Stock Video Free License', 'Pexels License']).toContain(asset.license);
      expect(asset.sourceUrl).toMatch(/^https:\/\/(mixkit\.co\/free-stock-video\/|www\.pexels\.com\/video\/)/);
    }
  });

  it('未知或空声景安全返回空值', () => {
    expect(getSceneVideo(null)).toBeNull();
    expect(getSceneVideo('not-a-scene')).toBeNull();
    expect(getSceneVideo('rainy-study')?.src).toBe('/videos/rainy-study.mp4');
  });
});
