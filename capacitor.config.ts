/**
 * Capacitor 跨端原生封装预置配置
 * 后续执行 `npm install @capacitor/core @capacitor/cli && npx cap add android ios` 即可直接启用。
 * 为保持 Web 阶段零冗余依赖，此处使用兼容 CapacitorConfig 的轻量本地接口。
 */
export interface ContinueCapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  backgroundColor: string;
  server?: {
    androidScheme?: 'https' | 'http';
    cleartext?: boolean;
  };
  plugins?: {
    StatusBar?: {
      style?: 'DARK' | 'LIGHT' | 'DEFAULT';
      overlaysWebView?: boolean;
      backgroundColor?: string;
    };
    SplashScreen?: {
      launchShowDuration?: number;
      backgroundColor?: string;
      showSpinner?: boolean;
    };
    LocalNotifications?: {
      smallIcon?: string;
      iconColor?: string;
    };
  };
}

const config: ContinueCapacitorConfig = {
  appId: 'com.continuefocus.app',
  appName: 'Continue',
  webDir: 'dist',
  backgroundColor: '#111110',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      overlaysWebView: true,
      backgroundColor: '#111110',
    },
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: '#111110',
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_continue',
      iconColor: '#E55B34',
    },
  },
};

export default config;
