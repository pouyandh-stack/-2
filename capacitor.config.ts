import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ir.cardiag.obd',
  appName: 'کاردیاگ OBD',
  webDir: 'dist',
  backgroundColor: '#070c12',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#070c12',
  },
};

export default config;
