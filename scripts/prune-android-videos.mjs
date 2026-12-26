import { readdirSync, unlinkSync, existsSync } from 'node:fs';
import path from 'node:path';

/**
 * Android 客户端瘦身钩子：
 * `npx cap sync android` 会把 `dist/videos/*.mp4`（约 78 MB）复制到 Android assets。
 * 执行本脚本保留轻量 1080p 海报图（.jpg，约 2.16 MB），仅剔除 .mp4，
 * 让 Android 端改为首次切换时按需远端缓存，APK 从 ~83.5 MB 降至 ~6–8 MB。
 */
const videosDir = path.resolve(process.cwd(), 'android/app/src/main/assets/public/videos');
if (existsSync(videosDir)) {
  let removed = 0;
  for (const name of readdirSync(videosDir)) {
    if (name.endsWith('.mp4')) {
      unlinkSync(path.join(videosDir, name));
      removed += 1;
    }
  }
  console.log(`[prune-android-videos] Pruned ${removed} bundled .mp4 files from Android assets (kept .jpg posters).`);
}
