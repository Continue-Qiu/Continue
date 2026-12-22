import { useEffect, useRef, useState } from 'react';
import { readCurrentDeviceProfile, type DeviceProfile } from '@/platform/viewport';

/**
 * 响应窗口尺寸、横竖屏旋转及安卓软键盘（visualViewport）变化
 */
export function useDeviceProfile(): DeviceProfile {
  const baseHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 800,
  );
  const [profile, setProfile] = useState<DeviceProfile>(() =>
    readCurrentDeviceProfile(baseHeightRef.current),
  );

  useEffect(() => {
    const update = () => {
      // 横竖屏切换或非键盘状态时更新基准高度
      if (window.innerWidth !== profile.width) {
        baseHeightRef.current = window.innerHeight;
      } else if (window.innerHeight > baseHeightRef.current) {
        baseHeightRef.current = window.innerHeight;
      }
      setProfile(readCurrentDeviceProfile(baseHeightRef.current));
    };

    const handleOrientation = () => {
      window.setTimeout(() => {
        baseHeightRef.current = window.innerHeight;
        setProfile(readCurrentDeviceProfile(baseHeightRef.current));
      }, 120);
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', handleOrientation);
    window.visualViewport?.addEventListener('resize', update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', handleOrientation);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [profile.width]);

  return profile;
}
