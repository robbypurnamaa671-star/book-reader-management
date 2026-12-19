import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.bookreadermanagement.app',
  appName: 'Book Reader Management',
  webDir: 'dist',
  android: {
    // Everything ships inside the APK; no remote content is loaded.
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      // Edge-to-edge with correct env(safe-area-inset-*) values (Capacitor 8 core plugin).
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: '#203b32',
      showSpinner: false,
    },
    Keyboard: {
      resizeOnFullScreen: true,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_book',
      iconColor: '#203B32',
    },
  },
}

export default config
