import NetInfo from '@react-native-community/netinfo';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../src/auth-context';
import { useHousehold } from '../../src/household-context';
import { parseCents } from '../../src/lib/money';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

type Member = { id: string; display_name: string; user_id: string | null };

export default function Settle() {
  const params = useLocalSearchParams<{ from?: string; to?: string; amount?: string; void?: string }>();
  const { householdId } = useHousehold();
  const { session } = useAuth();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [online, setOnline] = useState(true);
  const [from, setFrom] = useState(typeof params.from === 'string' ? params.from : '');
  const [to, setTo] = useState(typeof params.to === 'string' ? params.to : '');
  const [amount, setAmount] = useState(
    typeof params.amount === 'string' ? (Number(params.amount) / 100).toFixed(2) : '',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const voidId = typeof params.void === 'string' ? params.void : undefined;

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => setOnline(Boolean(state.isConnected)));
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!householdId) {
      return;
    }
    void supabase
      .from('members')
      .select('id,display_name,user_id')
      .eq('household_id', householdId)
      .is('left_at', null)
      .order('joined_at')
      .then(({ data, error: queryError }) => {
        if (queryError) setError(queryError.message);
        const rows = (data ?? []) as Member[];
        setMembers(rows);
        if (!params.from) {
          setFrom(rows.find(member => member.user_id === session?.user.id)?.id ?? rows[0]?.id ?? '');
        }
        if (!params.to) {
          const payerId = typeof params.from === 'string'
            ? params.from
            : rows.find(member => member.user_id === session?.user.id)?.id ?? rows[0]?.id;
          setTo(rows.find(member => member.id !== payerId)?.id ?? '');
        }
        setLoading(false);
      });
  }, [householdId, session?.user.id, params.from, params.to]);

  const save = async () => {
    setError('');
    if (!online) return setError('You are offline.');
    if (!householdId) return setError('Choose a house first.');
    const cents = parseCents(amount);
    if (!cents) return setError('Enter a valid amount.');
    if (!from || !to || from === to) return setError('Choose two different members.');
    setBusy(true);
    try {
      const { error: rpcError } = await supabase.rpc('add_settlement', {
        h: householdId,
        p_from: from,
        p_to: to,
        p_amount: cents,
      });
      if (rpcError) throw rpcError;
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not record the payment.');
    } finally {
      setBusy(false);
    }
  };

  const voidSettlement = async () => {
    if (!voidId || !online) return;
    setBusy(true);
    setError('');
    const { error: rpcError } = await supabase.rpc('void_settlement', { p_id: voidId });
    if (rpcError) setError(rpcError.message);
    else router.back();
    setBusy(false);
  };

  if (loading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <Text style={styles.title}>{voidId ? 'Settlement' : 'Settle up'}</Text>
      {!online ? <Text style={styles.error}>You are offline. Saving is unavailable.</Text> : null}
      <View style={{ marginTop: 20, gap: 12 }}>
        <View>
          <Text style={styles.label}>Paid by</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {members.map(member => (
              <Pressable
                key={member.id}
                accessibilityRole="button"
                onPress={() => setFrom(member.id)}
                style={[styles.secondary, { paddingHorizontal: 12 }, from === member.id ? { borderColor: colors.accent, borderWidth: 2 } : null]}
              >
                <Text style={[styles.secondaryText, from === member.id ? { color: colors.accent } : null]}>{member.display_name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View>
          <Text style={styles.label}>Paid to</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {members.map(member => (
              <Pressable
                key={member.id}
                accessibilityRole="button"
                onPress={() => setTo(member.id)}
                style={[styles.secondary, { paddingHorizontal: 12 }, to === member.id ? { borderColor: colors.accent, borderWidth: 2 } : null]}
              >
                <Text style={[styles.secondaryText, to === member.id ? { color: colors.accent } : null]}>{member.display_name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View>
          <Text style={styles.label}>Amount</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="24.50"
            placeholderTextColor={colors.muted}
          />
        </View>
        <Text style={styles.subtitle}>Paid outside app</Text>
        {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
        {voidId ? (
          <Pressable accessibilityRole="button" disabled={!online || busy} style={styles.secondary} onPress={() => void voidSettlement()}>
            <Text style={[styles.secondaryText, { color: colors.danger }]}>Void settlement</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" disabled={!online || busy} style={styles.primary} onPress={() => void save()}>
            <Text style={styles.primaryText}>{busy ? 'Recording…' : 'Record payment'}</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}
