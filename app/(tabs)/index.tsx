import NetInfo from '@react-native-community/netinfo';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../../src/auth-context';
import { useHousehold } from '../../src/household-context';
import { formatCents } from '../../src/lib/money';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

type Turn = { id: string; due_on: string; member_id: string; chores: { title: string } };

export default function Home() {
  const { householdId } = useHousehold();
  const { session } = useAuth();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => setOnline(Boolean(state.isConnected)));
    return unsubscribe;
  }, []);

  const query = useQuery({
    queryKey: ['home', householdId, session?.user.id],
    enabled: Boolean(householdId),
    queryFn: async () => {
      if (!householdId) throw new Error('Choose a house first');
      const [turnResult, supplyResult, memberResult, balanceResult] = await Promise.all([
        supabase
          .from('chore_turns')
          .select('id,due_on,member_id,chores(title)')
          .eq('household_id', householdId)
          .is('done_at', null)
          .order('due_on'),
        supabase
          .from('supplies')
          .select('id,name')
          .eq('household_id', householdId)
          .eq('is_low', true),
        supabase
          .from('members')
          .select('id,display_name,user_id')
          .eq('household_id', householdId)
          .is('left_at', null),
        supabase
          .from('balances')
          .select('member_id,net_cents')
          .eq('household_id', householdId),
      ]);
      const error = turnResult.error ?? supplyResult.error ?? memberResult.error ?? balanceResult.error;
      if (error) throw error;
      return {
        turns: (turnResult.data ?? []) as unknown as Turn[],
        supplies: (supplyResult.data ?? []) as { id: string; name: string }[],
        members: (memberResult.data ?? []) as { id: string; display_name: string; user_id: string | null }[],
        balances: (balanceResult.data ?? []) as { member_id: string; net_cents: number }[],
      };
    },
  });

  if (!householdId) {
    return <View style={[styles.page, { justifyContent: 'center' }]}><Text style={styles.title}>Home</Text><Text style={styles.subtitle}>Choose or create a house first.</Text></View>;
  }
  if (query.isLoading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;
  if (query.error) return <View style={styles.page}><Text style={styles.title}>Home</Text><Text style={[styles.error, { marginTop: 20 }]}>{query.error instanceof Error ? query.error.message : 'Could not load Home.'}</Text><Pressable style={[styles.secondary, { marginTop: 12 }]} onPress={() => void query.refetch()}><Text style={styles.secondaryText}>Retry</Text></Pressable></View>;

  const homeData = query.data ?? {
    turns: [] as Turn[],
    supplies: [] as { id: string; name: string }[],
    members: [] as { id: string; display_name: string; user_id: string | null }[],
    balances: [] as { member_id: string; net_cents: number }[],
  };
  const ownMember = homeData.members.find(member => member.user_id === session?.user.id);
  const ownBalance = homeData.balances.find(balance => balance.member_id === ownMember?.id)?.net_cents ?? 0;
  const ownTurns = homeData.turns.filter(turn => turn.member_id === ownMember?.id);

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={query.isFetching} onRefresh={() => void query.refetch()} tintColor={colors.accent} />}
    >
      <Text style={styles.title}>Home</Text>
      {!online ? <Text style={[styles.error, { marginTop: 12 }]}>You are offline. Displaying the last loaded information.</Text> : null}
      <Text style={{ color: colors.muted, marginTop: 20, fontWeight: '800' }}>NEEDS YOU TODAY</Text>

      {ownTurns.length === 0 && ownBalance === 0 && homeData.supplies.length === 0 ? (
        <View style={[styles.card, { marginTop: 8 }]}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>You are all caught up</Text>
        </View>
      ) : (
        <>
          {ownTurns.map(turn => (
            <Pressable key={turn.id} accessibilityRole="button" style={[styles.card, { marginTop: 8 }]} onPress={() => router.push('/(tabs)/chores')}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{turn.chores.title}</Text>
              <Text style={[styles.subtitle, { marginTop: 4 }]}>Due {turn.due_on}</Text>
            </Pressable>
          ))}
          {ownBalance !== 0 ? (
            <Pressable accessibilityRole="button" style={[styles.card, { marginTop: 8 }]} onPress={() => router.push('/(tabs)/money')}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{ownBalance < 0 ? 'You owe' : 'You are owed'}</Text>
              <Text style={{ color: ownBalance < 0 ? colors.danger : colors.accent, marginTop: 4, fontWeight: '800' }}>{formatCents(Math.abs(ownBalance))}</Text>
            </Pressable>
          ) : null}
          {homeData.supplies.map(supply => (
            <Pressable key={supply.id} accessibilityRole="button" style={[styles.card, { marginTop: 8 }]} onPress={() => router.push('/(tabs)/house')}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{supply.name} is low</Text>
            </Pressable>
          ))}
        </>
      )}

      <Pressable accessibilityRole="button" style={[styles.primary, { marginTop: 16 }]} onPress={() => router.push('/(tabs)/money')}>
        <Text style={styles.primaryText}>Open Money</Text>
      </Pressable>
    </ScrollView>
  );
}
