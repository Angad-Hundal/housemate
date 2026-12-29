import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useAuth } from '../src/auth-context';
import { supabase, supabaseConfigured } from '../src/lib/supabase';
import { stylesFor } from '../src/lib/theme-style';
import { useTheme } from '../src/theme';
import { useHousehold } from '../src/household-context';

export default function Start() {
  const { session } = useAuth();
  const { colors } = useTheme();
  const { setHouseholdId } = useHousehold();
  const styles = stylesFor(colors);
  const [households, setHouseholds] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session) return;
    if (!supabaseConfigured) return;
    void supabase
      .from('members')
      .select('household_id, households(name)')
      .is('left_at', null)
      .then(({ data, error: queryError }) => {
        if (queryError) setError(queryError.message);
        setHouseholds(
          (data ?? []).map(row => ({
            id: String(row.household_id),
            name: (row.households as unknown as { name: string }).name,
          })),
        );
        setLoading(false);
      });
  }, [session]);

  if (!session) return <Redirect href="/sign-in" />;

  return (
    <View style={styles.page}>
      <Text style={styles.title}>Your house</Text>
      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      ) : households.length ? (
        <View style={{ gap: 10, marginTop: 24 }}>
          {households.map(household => (
            <Pressable
              key={household.id}
              style={styles.card}
              accessibilityRole="button"
              onPress={() => {
                setHouseholdId(household.id);
                router.replace(`/(tabs)/house?householdId=${household.id}`);
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{household.name}</Text>
              <Text style={[styles.subtitle, { marginTop: 4 }]}>Open house</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={[styles.subtitle, { marginTop: 12 }]}>Create a house or join with an invite code.</Text>
      )}
      {!supabaseConfigured ? (
        <Text style={styles.error}>Configure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.</Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={{ gap: 10, marginTop: 24 }}>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => router.push('/join?mode=create')}>
          <Text style={styles.primaryText}>Create a house</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => router.push('/join')}>
          <Text style={styles.secondaryText}>Join with invite code</Text>
        </Pressable>
      </View>
    </View>
  );
}
