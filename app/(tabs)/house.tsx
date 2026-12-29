import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useAuth } from '../../src/auth-context';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { Choice, useTheme } from '../../src/theme';
import { useHousehold } from '../../src/household-context';

type Household = { id: string; name: string; rules: string };

export default function House() {
  const { householdId } = useLocalSearchParams<{ householdId?: string }>();
  const { colors, choice, setChoice, dark } = useTheme();
  const { signOut } = useAuth();
  const { setHouseholdId } = useHousehold();
  const styles = stylesFor(colors);
  const [household, setHousehold] = useState<Household | null>(null);
  const [members, setMembers] = useState<{ id: string; display_name: string; role: string }[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(householdId));

  useEffect(() => {
    if (!householdId) return;
    setHouseholdId(householdId);
    void Promise.all([
      supabase.from('households').select('id,name,rules').eq('id', householdId).single(),
      supabase.from('members').select('id,display_name,role').eq('household_id', householdId).is('left_at', null),
    ]).then(([houseResult, memberResult]) => {
      if (houseResult.error) setError(houseResult.error.message);
      if (memberResult.error) setError(memberResult.error.message);
      if (houseResult.data) setHousehold(houseResult.data);
      setMembers(memberResult.data ?? []);
      setLoading(false);
    });
  }, [householdId, setHouseholdId]);

  const leave = async () => {
    const current = members.find(member => member.role === 'owner');
    if (!current && members.length) return;
    if (householdId) {
      const { data: ownMember } = await supabase
        .from('members')
        .select('id')
        .eq('household_id', householdId)
        .is('left_at', null)
        .maybeSingle();
      if (ownMember?.id) {
        const { error: rpcError } = await supabase.rpc('remove_member', { p_member: ownMember.id });
        if (rpcError) setError(rpcError.message);
        else router.replace('/start');
      }
    }
  };

  const themeOptions: Choice[] = ['system', 'light', 'dark'];
  if (loading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;

  return (
    <View style={styles.page}>
      <Text style={styles.title}>{household?.name ?? 'Your house'}</Text>
      {householdId ? (
        <>
          <View style={[styles.card, { marginTop: 20 }]}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>Members ({members.length})</Text>
            {members.map(member => (
              <Text key={member.id} style={[styles.subtitle, { marginTop: 8 }]}>
                {member.display_name} · {member.role}
              </Text>
            ))}
          </View>
          <View style={{ gap: 8, marginTop: 12 }}>
            <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => router.push('/join')}>
              <Text style={styles.secondaryText}>Invite a housemate</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.secondary} onPress={leave}>
              <Text style={[styles.secondaryText, { color: colors.danger }]}>Leave house</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Pressable accessibilityRole="button" style={[styles.primary, { marginTop: 20 }]} onPress={() => router.push('/start')}>
          <Text style={styles.primaryText}>Choose or create a house</Text>
        </Pressable>
      )}

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>Appearance</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {themeOptions.map(option => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === option }}
            onPress={() => setChoice(option)}
            style={[
              styles.secondary,
              { flex: 1 },
              choice === option ? { borderColor: colors.accent, borderWidth: 2 } : null,
            ]}
          >
            <Text style={[styles.secondaryText, choice === option ? { color: colors.accent } : null]}>
              {option[0].toUpperCase() + option.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        style={[styles.secondary, { marginTop: 20 }]}
        onPress={() => void signOut()}
      >
        <Text style={styles.secondaryText}>Sign out</Text>
      </Pressable>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      {dark ? null : null}
    </View>
  );
}
