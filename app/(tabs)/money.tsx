import NetInfo from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useHousehold } from '../../src/household-context';
import { formatCents, suggestPayments } from '../../src/lib/money';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

type Member = { id: string; display_name: string; role: string };
type Balance = { member_id: string; net_cents: number };
type Expense = {
  id: string;
  description: string;
  amount_cents: number;
  spent_on: string;
  paid_by: string;
  voided_at: string | null;
};
type Settlement = {
  id: string;
  from_member: string;
  to_member: string;
  amount_cents: number;
  voided_at: string | null;
};

export default function Money() {
  const { householdId } = useHousehold();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => setOnline(Boolean(state.isConnected)));
    return unsubscribe;
  }, []);

  const moneyQuery = useQuery({
    queryKey: ['money', householdId],
    enabled: Boolean(householdId),
    queryFn: async () => {
      if (!householdId) throw new Error('Choose a house first');
      const [membersResult, balancesResult, expensesResult, settlementsResult, recurringResult] =
        await Promise.all([
          supabase.from('members').select('id,display_name,role').eq('household_id', householdId).is('left_at', null),
          supabase.from('balances').select('member_id,net_cents').eq('household_id', householdId),
          supabase.from('expenses').select('id,description,amount_cents,spent_on,paid_by,voided_at').eq('household_id', householdId).order('spent_on', { ascending: false }),
          supabase.from('settlements').select('id,from_member,to_member,amount_cents,voided_at').eq('household_id', householdId).order('created_at', { ascending: false }),
          supabase.from('recurring_expenses').select('id,description,amount_cents,day_of_month,active').eq('household_id', householdId).order('day_of_month'),
        ]);
      const error = membersResult.error ?? balancesResult.error ?? expensesResult.error ?? settlementsResult.error ?? recurringResult.error;
      if (error) throw error;
      return {
        members: (membersResult.data ?? []) as Member[],
        balances: (balancesResult.data ?? []) as Balance[],
        expenses: (expensesResult.data ?? []) as Expense[],
        settlements: (settlementsResult.data ?? []) as Settlement[],
        recurring: (recurringResult.data ?? []) as { id: string; description: string; amount_cents: number; day_of_month: number; active: boolean }[],
      };
    },
  });

  useEffect(() => {
    if (!householdId) return;
    const channel = supabase.channel(`money:${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses', filter: `household_id=eq.${householdId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['money', householdId] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements', filter: `household_id=eq.${householdId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['money', householdId] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recurring_expenses', filter: `household_id=eq.${householdId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['money', householdId] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [householdId, queryClient]);

  if (!householdId) {
    return (
      <View style={[styles.page, { justifyContent: 'center' }]}>
        <Text style={styles.title}>Money</Text>
        <Text style={[styles.subtitle, { marginTop: 8 }]}>Choose or create a house first.</Text>
      </View>
    );
  }

  if (moneyQuery.isLoading) {
    return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;
  }

  if (moneyQuery.error) {
    return (
      <View style={styles.page}>
        <Text style={styles.title}>Money</Text>
        <Text style={[styles.error, { marginTop: 20 }]}>{moneyQuery.error instanceof Error ? moneyQuery.error.message : 'Could not load money.'}</Text>
        <Pressable accessibilityRole="button" style={[styles.secondary, { marginTop: 12 }]} onPress={() => void moneyQuery.refetch()}>
          <Text style={styles.secondaryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const data = moneyQuery.data;
  const membersById = new Map((data?.members ?? []).map(member => [member.id, member.display_name]));
  const activeBalances = (data?.balances ?? []).filter(balance => balance.net_cents !== 0);
  const suggested = suggestPayments(activeBalances);

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.page}
      refreshControl={
        <RefreshControl
          refreshing={moneyQuery.isFetching}
          onRefresh={() => void moneyQuery.refetch()}
          tintColor={colors.accent}
        />
      }
    >
      <Text style={styles.title}>Money</Text>
      {!online ? <View style={[styles.card, { marginTop: 12 }]}><Text style={{ color: colors.danger, fontWeight: '800' }}>You are offline. Saving is unavailable.</Text></View> : null}

      <Text style={{ color: colors.muted, marginTop: 20, fontWeight: '800' }}>BALANCES</Text>
      {activeBalances.length === 0 ? (
        <View style={[styles.card, { marginTop: 8 }]}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>Everyone is settled</Text>
        </View>
      ) : activeBalances.map(balance => (
        <View key={balance.member_id} style={[styles.card, { marginTop: 8 }]}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{membersById.get(balance.member_id) ?? 'Housemate'}</Text>
          <Text style={{ color: balance.net_cents > 0 ? colors.accent : colors.danger, marginTop: 4 }}>
            {balance.net_cents > 0 ? 'is owed ' : 'owes '}
            {formatCents(Math.abs(balance.net_cents))}
          </Text>
        </View>
      ))}

      {suggested.length > 0 ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <Text style={{ color: colors.muted, fontWeight: '800' }}>SUGGESTED PAYMENTS</Text>
          {suggested.map((payment, index) => (
            <Pressable
              key={`${payment.from}-${payment.to}-${index}`}
              accessibilityRole="button"
              disabled={!online}
              style={styles.secondary}
              onPress={() => router.push(`/money/settle?from=${payment.from}&to=${payment.to}&amount=${payment.cents}`)}
            >
              <Text style={styles.secondaryText}>
                {membersById.get(payment.from)} → {membersById.get(payment.to)} · {formatCents(payment.cents)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        <Pressable accessibilityRole="button" disabled={!online} style={[styles.primary, { flex: 1 }]} onPress={() => router.push('/money/new')}>
          <Text style={styles.primaryText}>+ Expense</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={!online} style={[styles.secondary, { flex: 1 }]} onPress={() => router.push('/money/settle')}>
          <Text style={styles.secondaryText}>Settle up</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" style={[styles.secondary, { marginTop: 8 }]} onPress={() => router.push('/money/recurring')}>
        <Text style={styles.secondaryText}>Monthly costs</Text>
      </Pressable>

      <Text style={{ color: colors.muted, marginTop: 20, fontWeight: '800' }}>RECENT</Text>
      {(data?.expenses ?? []).filter(expense => !expense.voided_at).length === 0 ? (
        <View style={[styles.card, { marginTop: 8 }]}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>Add your first shared cost</Text>
        </View>
      ) : (data?.expenses ?? []).filter(expense => !expense.voided_at).map(expense => (
        <Pressable
          key={expense.id}
          accessibilityRole="button"
          style={[styles.card, { marginTop: 8 }]}
          onPress={() => router.push(`/money/new?replace=${expense.id}&amount=${expense.amount_cents}&description=${encodeURIComponent(expense.description)}`)}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{expense.description}</Text>
            <Text style={{ color: colors.text, fontWeight: '800' }}>{formatCents(expense.amount_cents)}</Text>
          </View>
          <Text style={[styles.subtitle, { marginTop: 4 }]}>{expense.spent_on} · Paid by {membersById.get(expense.paid_by) ?? 'Housemate'}</Text>
        </Pressable>
      ))}
      {(data?.settlements ?? []).filter(settlement => !settlement.voided_at).length > 0 ? (
        <>
          <Text style={{ color: colors.muted, marginTop: 20, fontWeight: '800' }}>SETTLEMENTS</Text>
          {(data?.settlements ?? []).filter(settlement => !settlement.voided_at).map(settlement => (
            <Pressable
              key={settlement.id}
              accessibilityRole="button"
              style={[styles.card, { marginTop: 8 }]}
              onPress={() => router.push(`/money/settle?void=${settlement.id}&amount=${settlement.amount_cents}`)}
            >
              <Text style={{ color: colors.text, fontWeight: '800' }}>
                {membersById.get(settlement.from_member)} → {membersById.get(settlement.to_member)}
              </Text>
              <Text style={[styles.subtitle, { marginTop: 4 }]}>{formatCents(settlement.amount_cents)} paid outside app</Text>
            </Pressable>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}
