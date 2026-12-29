import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../src/auth-context';
import { useHousehold } from '../src/household-context';
import { exportHousehold } from '../src/lib/export';
import { disableReminders, enableReminders } from '../src/lib/notifications';
import { supabase } from '../src/lib/supabase';
import { stylesFor } from '../src/lib/theme-style';
import { Choice, useTheme } from '../src/theme';

type Profile = {
  theme: Choice;
  notify_chores: boolean;
  notify_supplies: boolean;
  quiet_start: string;
  quiet_end: string;
};

export default function Settings() {
  const { session, signOut } = useAuth();
  const { householdId, setHouseholdId } = useHousehold();
  const { colors, choice, setChoice } = useTheme();
  const styles = stylesFor(colors);
  const [profile, setProfile] = useState<Profile>({
    theme: choice,
    notify_chores: true,
    notify_supplies: true,
    quiet_start: '22:00',
    quiet_end: '08:00',
  });
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    void supabase
      .from('profiles')
      .select('theme,notify_chores,notify_supplies,quiet_start,quiet_end')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error: queryError }) => {
        if (queryError) setError(queryError.message);
        if (data) setProfile({
          theme: data.theme as Choice,
          notify_chores: data.notify_chores,
          notify_supplies: data.notify_supplies,
          quiet_start: data.quiet_start.slice(0, 5),
          quiet_end: data.quiet_end.slice(0, 5),
        });
        if (data && (data.theme === 'system' || data.theme === 'light' || data.theme === 'dark')) {
          setChoice(data.theme);
        }
      });
  }, [session, setChoice]);

  const saveProfile = async (next: Partial<Profile>) => {
    if (!session) return;
    const updated = { ...profile, ...next };
    setProfile(updated);
    if (next.theme) setChoice(next.theme);
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        theme: updated.theme,
        notify_chores: updated.notify_chores,
        notify_supplies: updated.notify_supplies,
        quiet_start: updated.quiet_start,
        quiet_end: updated.quiet_end,
      })
      .eq('id', session.user.id);
    if (updateError) setError(updateError.message);
  };

  const turnOnReminders = async () => {
    setError('');
    setBusy(true);
    try {
      const token = await enableReminders();
      setPushToken(token);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not enable reminders.');
    } finally {
      setBusy(false);
    }
  };

  const turnOffReminders = async () => {
    setBusy(true);
    try {
      await disableReminders(pushToken);
      setPushToken(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not disable reminders.');
    } finally {
      setBusy(false);
    }
  };

  const exportData = async () => {
    if (!householdId) return setError('Choose a house first.');
    setBusy(true);
    setError('');
    try {
      await exportHousehold(householdId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not export data.');
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async () => {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      let appleCode: string | undefined;
      const appleIdentity = session.user.identities?.find(identity => identity.provider === 'apple');
      if (appleIdentity) {
        if (Platform.OS !== 'ios') {
          throw new Error('Apple account deletion requires an iPhone or the web deletion page.');
        }
        const nonce = Crypto.randomUUID();
        const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME],
          nonce: hashedNonce,
        });
        appleCode = credential.authorizationCode ?? undefined;
        if (!appleCode) throw new Error('Apple sign-in did not return an authorization code.');
      }
      const { error: deleteError } = await supabase.functions.invoke('delete-account', {
        body: { appleCode },
      });
      if (deleteError) throw deleteError;
      await disableReminders(pushToken);
      setHouseholdId(null);
      await AsyncStorage.clear();
      await signOut();
      router.replace('/sign-in');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the account.');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete account?',
      'This permanently removes your account and household records where you are the last member.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void deleteAccount() },
      ],
    );
  };

  const themeOptions: Choice[] = ['system', 'light', 'dark'];
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <Text style={styles.title}>Settings</Text>
      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>Appearance</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {themeOptions.map(option => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === option }}
            style={[styles.secondary, { flex: 1 }, choice === option ? { borderColor: colors.accent, borderWidth: 2 } : null]}
            onPress={() => void saveProfile({ theme: option })}
          >
            <Text style={[styles.secondaryText, choice === option ? { color: colors.accent } : null]}>
              {option[0].toUpperCase() + option.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>Notifications</Text>
      {[
        { key: 'notify_chores' as const, label: 'Chore reminders' },
        { key: 'notify_supplies' as const, label: 'Supply reminders' },
      ].map(item => (
        <Pressable
          key={item.key}
          accessibilityRole="switch"
          accessibilityState={{ checked: profile[item.key] }}
          style={[styles.card, { marginTop: 8 }]}
          onPress={() => void saveProfile({ [item.key]: !profile[item.key] })}
        >
          <Text style={{ color: colors.text, fontWeight: '800' }}>{item.label}: {profile[item.key] ? 'On' : 'Off'}</Text>
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Quiet start</Text>
          <TextInput
            style={styles.input}
            value={profile.quiet_start}
            onChangeText={value => setProfile(current => ({ ...current, quiet_start: value }))}
            onBlur={() => void saveProfile({ quiet_start: profile.quiet_start })}
            placeholder="22:00"
            placeholderTextColor={colors.muted}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Quiet end</Text>
          <TextInput
            style={styles.input}
            value={profile.quiet_end}
            onChangeText={value => setProfile(current => ({ ...current, quiet_end: value }))}
            onBlur={() => void saveProfile({ quiet_end: profile.quiet_end })}
            placeholder="08:00"
            placeholderTextColor={colors.muted}
          />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        style={[styles.secondary, { marginTop: 8 }]}
        onPress={() => pushToken ? void turnOffReminders() : void turnOnReminders()}
      >
        <Text style={styles.secondaryText}>{pushToken ? 'Turn off reminders' : 'Turn on reminders'}</Text>
      </Pressable>

      <Pressable accessibilityRole="button" disabled={busy} style={[styles.secondary, { marginTop: 24 }]} onPress={() => void exportData()}>
        <Text style={styles.secondaryText}>Export data</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={[styles.secondary, { marginTop: 8 }]} onPress={() => void signOut()}>
        <Text style={styles.secondaryText}>Sign out</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} style={[styles.secondary, { marginTop: 8, borderColor: colors.danger }]} onPress={confirmDelete}>
        <Text style={[styles.secondaryText, { color: colors.danger }]}>Delete account</Text>
      </Pressable>
      {error ? <Text style={[styles.error, { marginTop: 12 }]} accessibilityRole="alert">{error}</Text> : null}
    </ScrollView>
  );
}
