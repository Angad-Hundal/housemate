import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../src/auth-context';
import { HouseholdProvider } from '../src/household-context';
import { ThemeProvider, useTheme } from '../src/theme';
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

const sentryDsn = (Constants.expoConfig?.extra as { sentryDsn?: string } | undefined)?.sentryDsn;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    enabled: !__DEV__,
    sendDefaultPii: false,
    beforeSend(event) {
      event.user = undefined;
      event.request = undefined;
      event.breadcrumbs = undefined;
      event.extra = undefined;
      event.contexts = undefined;
      return event;
    },
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function RootStack() {
  const { dark } = useTheme();
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(() => {
      router.replace('/(tabs)');
    });
    return () => subscription.remove();
  }, []);
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="start" />
        <Stack.Screen name="join" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" options={{ presentation: 'modal', title: 'Settings' }} />
        <Stack.Screen name="money/new" options={{ presentation: 'modal', title: 'Add expense' }} />
        <Stack.Screen name="money/settle" options={{ presentation: 'modal', title: 'Settle up' }} />
        <Stack.Screen name="money/recurring" options={{ presentation: 'modal', title: 'Monthly costs' }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HouseholdProvider>
          <QueryClientProvider client={queryClient}>
            <RootStack />
          </QueryClientProvider>
        </HouseholdProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
