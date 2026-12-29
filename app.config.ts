import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Housemate',
  slug: 'housemate',
  version: '1.0.0',
  scheme: 'housemate',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    supportsTablet: false,
    bundleIdentifier: process.env.IOS_BUNDLE_IDENTIFIER ?? 'app.housemate',
    usesAppleSignIn: true,
    associatedDomains: process.env.DOMAIN
      ? [`applinks:${process.env.DOMAIN}`]
      : [],
  },
  android: {
    package: process.env.ANDROID_PACKAGE ?? 'app.housemate',
    adaptiveIcon: {
      backgroundColor: '#0B6E5F',
      foregroundImage: './assets/android-icon-foreground.png',
    },
    intentFilters: process.env.DOMAIN
      ? [{
          action: 'VIEW',
          autoVerify: true,
          data: [{ scheme: 'https', host: process.env.DOMAIN, pathPrefix: '/join' }],
          category: ['BROWSABLE', 'DEFAULT'],
        }]
      : [],
  },
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    easProjectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID,
  },
});
