/**
 * Capacitor 跨端原生封装配置
 * Android 工程与本配置对应的原生插件已随仓库交付；修改后执行 `npm run build && npx cap sync android`。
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
