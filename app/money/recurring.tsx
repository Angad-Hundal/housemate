import NetInfo from '@react-native-community/netinfo';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useHousehold } from '../../src/household-context';
import { parseCents } from '../../src/lib/money';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

type Member = { id: string; display_name: string; user_id: string | null };
type Recurring = { id: string; description: string; amount_cents: number; day_of_month: number; active: boolean };

export default function RecurringCosts() {
  const { householdId } = useHousehold();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const [members, setMembers] = useState<Member[]>([]);
  const [recurring, setRecurring] = useState<Recurring[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [online, setOnline] = useState(true);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('1');
  const [payer, setPayer] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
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
    void Promise.all([
      supabase.from('members').select('id,display_name,user_id').eq('household_id', householdId).is('left_at', null).order('joined_at'),
      supabase.from('recurring_expenses').select('id,description,amount_cents,day_of_month,active').eq('household_id', householdId).order('day_of_month'),
    ]).then(([memberResult, recurringResult]) => {
      if (memberResult.error) setError(memberResult.error.message);
      if (recurringResult.error) setError(recurringResult.error.message);
      const rows = (memberResult.data ?? []) as Member[];
      setMembers(rows);
      setSelected(rows.map(member => member.id));
      setPayer(rows[0]?.id ?? '');
      setRecurring((recurringResult.data ?? []) as Recurring[]);
      setLoading(false);
    });
  }, [householdId]);

  const toggleMember = (id: string) => {
    setSelected(current =>
      current.includes(id) ? current.filter(memberId => memberId !== id) : [...current, id],
    );
  };

  const add = async () => {
    setError('');
    if (!online) return setError('You are offline.');
    if (!householdId) return setError('Choose a house first.');
    const cents = parseCents(amount);
    const dayNumber = Number(day);
    if (!cents) return setError('Enter a valid amount.');
    if (!description.trim()) return setError('Enter a description.');
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 28) return setError('Choose a day from 1 to 28.');
    if (!payer) return setError('Choose who pays.');
    if (!selected.length) return setError('Select at least one member.');
    setBusy(true);
    try {
      const { error: rpcError } = await supabase.rpc('add_recurring_expense', {
        h: householdId,
        p_payer: payer,
        p_amount: cents,
        p_desc: description.trim(),
        p_day: dayNumber,
        p_members: selected,
      });
      if (rpcError) throw rpcError;
      setDescription('');
      setAmount('');
      const { data } = await supabase
        .from('recurring_expenses')
        .select('id,description,amount_cents,day_of_month,active')
        .eq('household_id', householdId)
        .order('day_of_month');
      setRecurring((data ?? []) as Recurring[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not add the monthly cost.');
    } finally {
      setBusy(false);
    }
  };

  const stop = async (id: string) => {
    if (!online) return;
    const { error: rpcError } = await supabase.rpc('void_recurring_expense', { p_id: id });
    if (rpcError) setError(rpcError.message);
    else setRecurring(current => current.map(cost => cost.id === id ? { ...cost, active: false } : cost));
  };

  if (loading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <Text style={styles.title}>Monthly costs</Text>
      {!online ? <Text style={styles.error}>You are offline. Saving is unavailable.</Text> : null}
      {recurring.map(cost => (
        <View key={cost.id} style={[styles.card, { marginTop: 12, opacity: cost.active ? 1 : 0.6 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{cost.description}</Text>
            <Text style={{ color: colors.text, fontWeight: '800' }}>{`$${(cost.amount_cents / 100).toFixed(2)}`}</Text>
          </View>
          <Text style={[styles.subtitle, { marginTop: 4 }]}>Day {cost.day_of_month} · {cost.active ? 'Active' : 'Stopped'}</Text>
          {cost.active ? (
            <Pressable accessibilityRole="button" style={[styles.secondary, { marginTop: 10 }]} onPress={() => void stop(cost.id)}>
              <Text style={[styles.secondaryText, { color: colors.danger }]}>Stop</Text>
            </Pressable>
          ) : null}
        </View>
      ))}

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>Add monthly cost</Text>
      <View style={{ gap: 12 }}>
        <TextInput style={styles.input} value={description} onChangeText={setDescription} placeholder="Internet" placeholderTextColor={colors.muted} maxLength={100} />
        <TextInput style={styles.input} value={amount} onChangeText={setAmount} placeholder="45.00" placeholderTextColor={colors.muted} keyboardType="decimal-pad" />
        <TextInput style={styles.input} value={day} onChangeText={setDay} placeholder="Day of month" placeholderTextColor={colors.muted} keyboardType="number-pad" />
        <Text style={styles.label}>Paid by</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {members.map(member => (
            <Pressable
              key={member.id}
              accessibilityRole="button"
              onPress={() => setPayer(member.id)}
              style={[styles.secondary, { paddingHorizontal: 12 }, payer === member.id ? { borderColor: colors.accent, borderWidth: 2 } : null]}
            >
              <Text style={[styles.secondaryText, payer === member.id ? { color: colors.accent } : null]}>{member.display_name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Split equally between</Text>
        {members.map(member => (
          <Pressable
            key={member.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected.includes(member.id) }}
            onPress={() => toggleMember(member.id)}
            style={{ minHeight: 48, justifyContent: 'center' }}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>{selected.includes(member.id) ? '✓ ' : '○ '}{member.display_name}</Text>
          </Pressable>
        ))}
        {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
        <Pressable accessibilityRole="button" disabled={!online || busy} style={styles.primary} onPress={() => void add()}>
          <Text style={styles.primaryText}>{busy ? 'Adding…' : 'Add monthly cost'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => router.back()}>
          <Text style={styles.secondaryText}>Done</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
