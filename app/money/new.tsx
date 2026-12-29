import NetInfo from '@react-native-community/netinfo';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../src/auth-context';
import { useHousehold } from '../../src/household-context';
import { equalSplit, parseCents, percentSplit } from '../../src/lib/money';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

type Member = { id: string; display_name: string; user_id: string | null };
type SplitMode = 'equal' | 'exact' | 'percent';

export default function NewExpense() {
  const params = useLocalSearchParams<{ replace?: string; amount?: string; description?: string }>();
  const { householdId } = useHousehold();
  const { session } = useAuth();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [online, setOnline] = useState(true);
  const replaceId = typeof params.replace === 'string' ? params.replace : undefined;
  const [amount, setAmount] = useState(
    typeof params.amount === 'string' ? (Number(params.amount) / 100).toFixed(2) : '',
  );
  const [description, setDescription] = useState(
    typeof params.description === 'string' ? params.description : '',
  );
  const [paidBy, setPaidBy] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<SplitMode>('equal');
  const [exact, setExact] = useState<Record<string, string>>({});
  const [percentages, setPercentages] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
        setSelected(rows.map(member => member.id));
        const own = rows.find(member => member.user_id === session?.user.id);
        setPaidBy(own?.id ?? rows[0]?.id ?? '');
        setLoading(false);
      });
  }, [householdId, session?.user.id]);

  const toggleMember = (id: string) => {
    setSelected(current =>
      current.includes(id) ? current.filter(memberId => memberId !== id) : [...current, id],
    );
  };

  const save = async () => {
    setError('');
    if (!online) return setError('You are offline.');
    if (!householdId) return setError('Choose a house first.');
    const cents = parseCents(amount);
    if (!cents) return setError('Enter a valid amount from $0.01 to $100,000.');
    if (description.trim().length < 1) return setError('Enter what the expense is for.');
    if (!paidBy) return setError('Choose who paid.');
    if (selected.length < 1) return setError('Select at least one person.');

    let shares: number[] | null = null;
    if (mode === 'equal') {
      const split = equalSplit(cents, selected.length);
      if (!split) return setError('Could not split the amount.');
      shares = split;
    } else if (mode === 'exact') {
      const exactShares = selected.map(memberId => parseCents(exact[memberId]));
      if (exactShares.some(share => share === null)) return setError('Enter a valid exact amount for every selected person.');
      shares = exactShares.map(share => share as number);
      if (shares.reduce((sum, share) => sum + share, 0) !== cents) return setError('Exact shares must add up to the total.');
    } else {
      const values = selected.map(memberId => Number(percentages[memberId]));
      if (values.some(value => !Number.isInteger(value) || value < 0)) return setError('Enter whole percentages for every selected person.');
      const split = percentSplit(cents, values);
      if (!split) return setError('Percentages must add up to 100.');
      shares = split;
    }

    setBusy(true);
    try {
      const { error: rpcError } = await supabase.rpc('add_expense', {
        h: householdId,
        p_payer: paidBy,
        p_amount: cents,
        p_desc: description.trim(),
        p_date: new Date().toISOString().slice(0, 10),
        p_members: selected,
        p_shares: mode === 'equal' ? null : shares,
        p_replaces: replaceId ?? null,
      });
      if (rpcError) throw rpcError;
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the expense.');
    } finally {
      setBusy(false);
    }
  };

  const voidExpense = async () => {
    if (!replaceId || !online) return;
    setBusy(true);
    setError('');
    const { error: rpcError } = await supabase.rpc('void_expense', { p_id: replaceId });
    if (rpcError) setError(rpcError.message);
    else router.back();
    setBusy(false);
  };

  if (loading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <Text style={styles.title}>{replaceId ? 'Edit expense' : 'Add expense'}</Text>
      {!online ? <Text style={styles.error}>You are offline. Saving is unavailable.</Text> : null}

      <View style={{ marginTop: 20, gap: 12 }}>
        <View>
          <Text style={styles.label}>Amount</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="60.00"
            placeholderTextColor={colors.muted}
          />
        </View>
        <View>
          <Text style={styles.label}>For</Text>
          <TextInput
            style={styles.input}
            value={description}
            onChangeText={setDescription}
            placeholder="Supplies"
            placeholderTextColor={colors.muted}
            maxLength={100}
          />
        </View>
        <View>
          <Text style={styles.label}>Paid by</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {members.map(member => (
              <Pressable
                key={member.id}
                accessibilityRole="button"
                onPress={() => setPaidBy(member.id)}
                style={[styles.secondary, { paddingHorizontal: 12 }, paidBy === member.id ? { borderColor: colors.accent, borderWidth: 2 } : null]}
              >
                <Text style={[styles.secondaryText, paidBy === member.id ? { color: colors.accent } : null]}>{member.display_name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View>
          <Text style={styles.label}>Split</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['equal', 'exact', 'percent'] as SplitMode[]).map(option => (
              <Pressable
                key={option}
                accessibilityRole="button"
                onPress={() => setMode(option)}
                style={[styles.secondary, { flex: 1 }, mode === option ? { borderColor: colors.accent, borderWidth: 2 } : null]}
              >
                <Text style={[styles.secondaryText, mode === option ? { color: colors.accent } : null]}>
                  {option[0].toUpperCase() + option.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={[styles.card, { gap: 10 }]}>
          {members.map(member => (
            <View key={member.id}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected.includes(member.id) }}
                onPress={() => toggleMember(member.id)}
                style={{ minHeight: 48, justifyContent: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>
                  {selected.includes(member.id) ? '✓ ' : '○ '}{member.display_name}
                </Text>
              </Pressable>
              {selected.includes(member.id) && mode === 'exact' ? (
                <TextInput
                  style={[styles.input, { marginTop: 4 }]}
                  value={exact[member.id] ?? ''}
                  onChangeText={value => setExact(current => ({ ...current, [member.id]: value }))}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={colors.muted}
                />
              ) : null}
              {selected.includes(member.id) && mode === 'percent' ? (
                <TextInput
                  style={[styles.input, { marginTop: 4 }]}
                  value={percentages[member.id] ?? ''}
                  onChangeText={value => setPercentages(current => ({ ...current, [member.id]: value }))}
                  keyboardType="number-pad"
                  placeholder="Percent"
                  placeholderTextColor={colors.muted}
                />
              ) : null}
            </View>
          ))}
        </View>
        {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
        <Pressable accessibilityRole="button" disabled={!online || busy} style={styles.primary} onPress={() => void save()}>
          <Text style={styles.primaryText}>{busy ? 'Saving…' : replaceId ? 'Save changes' : 'Save expense'}</Text>
        </Pressable>
        {replaceId ? (
          <Pressable accessibilityRole="button" disabled={!online || busy} style={styles.secondary} onPress={() => void voidExpense()}>
            <Text style={[styles.secondaryText, { color: colors.danger }]}>Void expense</Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}
