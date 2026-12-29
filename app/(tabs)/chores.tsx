import NetInfo from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useHousehold } from '../../src/household-context';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

type Member = { id: string; display_name: string };
type Turn = {
  id: string;
  chore_id: string;
  member_id: string;
  due_on: string;
  done_at: string | null;
  chores: { title: string; every_days: number | null };
};

export default function Chores() {
  const { householdId } = useHousehold();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [frequency, setFrequency] = useState('7');
  const [rotation, setRotation] = useState<string[]>([]);
  const [awayFrom, setAwayFrom] = useState('');
  const [awayTo, setAwayTo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => setOnline(Boolean(state.isConnected)));
    return unsubscribe;
  }, []);

  const query = useQuery({
    queryKey: ['chores', householdId],
    enabled: Boolean(householdId),
    queryFn: async () => {
      if (!householdId) throw new Error('Choose a house first');
      const [turnResult, memberResult] = await Promise.all([
        supabase
          .from('chore_turns')
          .select('id,chore_id,member_id,due_on,done_at,chores(title,every_days)')
          .eq('household_id', householdId)
          .order('due_on'),
        supabase
          .from('members')
          .select('id,display_name')
          .eq('household_id', householdId)
          .is('left_at', null)
          .order('joined_at'),
      ]);
      if (turnResult.error) throw turnResult.error;
      if (memberResult.error) throw memberResult.error;
      return {
        turns: (turnResult.data ?? []) as unknown as Turn[],
        members: (memberResult.data ?? []) as Member[],
      };
    },
  });

  useEffect(() => {
    if (!householdId) return;
    const channel = supabase.channel(`chores:${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chore_turns', filter: `household_id=eq.${householdId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['chores', householdId] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chores', filter: `household_id=eq.${householdId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['chores', householdId] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [householdId, queryClient]);

  const toggleRotation = (id: string) => {
    setRotation(current => current.includes(id) ? current.filter(memberId => memberId !== id) : [...current, id]);
  };

  const createChore = async () => {
    setError('');
    if (!online) return setError('You are offline.');
    if (!householdId) return setError('Choose a house first.');
    if (!title.trim()) return setError('Enter a chore name.');
    if (!rotation.length) return setError('Select at least one person.');
    const every = frequency === 'one' ? null : Number(frequency);
    if (every !== null && (!Number.isInteger(every) || every < 1 || every > 365)) return setError('Choose a valid frequency.');
    const { error: rpcError } = await supabase.rpc('create_chore', {
      h: householdId,
      p_title: title.trim(),
      p_every: every,
      p_rotation: rotation,
      p_due: new Date().toISOString().slice(0, 10),
    });
    if (rpcError) setError(rpcError.message);
    else {
      setTitle('');
      setRotation([]);
      setShowCreate(false);
      await queryClient.invalidateQueries({ queryKey: ['chores', householdId] });
    }
  };

  const complete = async (turn: Turn) => {
    if (!online) return;
    const rpcName = turn.done_at ? 'undo_turn' : 'complete_turn';
    const { error: rpcError } = await supabase.rpc(rpcName, { p_turn: turn.id });
    if (rpcError) setError(rpcError.message);
    else await queryClient.invalidateQueries({ queryKey: ['chores', householdId] });
  };

  const deleteChore = async (turn: Turn) => {
    if (!online) return;
    const { error: rpcError } = await supabase.rpc('delete_chore', { p_chore: turn.chore_id });
    if (rpcError) setError(rpcError.message);
    else await queryClient.invalidateQueries({ queryKey: ['chores', householdId] });
  };

  const setAway = async () => {
    setError('');
    if (!online) return setError('You are offline.');
    if (!householdId) return setError('Choose a house first.');
    if (!awayFrom || !awayTo) return setError('Choose both away dates.');
    const { error: rpcError } = await supabase.rpc('set_away', {
      h: householdId,
      p_from: awayFrom,
      p_to: awayTo,
    });
    if (rpcError) setError(rpcError.message);
    else {
      setAwayFrom('');
      setAwayTo('');
      await queryClient.invalidateQueries({ queryKey: ['chores', householdId] });
    }
  };

  if (!householdId) {
    return <View style={[styles.page, { justifyContent: 'center' }]}><Text style={styles.title}>Chores</Text><Text style={styles.subtitle}>Choose or create a house first.</Text></View>;
  }
  if (query.isLoading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;
  if (query.error) {
    return <View style={styles.page}><Text style={styles.title}>Chores</Text><Text style={[styles.error, { marginTop: 20 }]}>{query.error instanceof Error ? query.error.message : 'Could not load chores.'}</Text><Pressable style={[styles.secondary, { marginTop: 12 }]} onPress={() => void query.refetch()}><Text style={styles.secondaryText}>Retry</Text></Pressable></View>;
  }

  const choreData = query.data ?? { turns: [] as Turn[], members: [] as Member[] };
  const names = new Map(choreData.members.map(member => [member.id, member.display_name]));
  const openTurns = choreData.turns.filter(turn => turn.done_at === null);

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={query.isFetching} onRefresh={() => void query.refetch()} tintColor={colors.accent} />}
    >
      <Text style={styles.title}>Chores</Text>
      {!online ? <Text style={[styles.error, { marginTop: 12 }]}>You are offline. Saving is unavailable.</Text> : null}
      {openTurns.length === 0 ? (
        <View style={[styles.card, { marginTop: 20 }]}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>Create your first rotation</Text>
        </View>
      ) : openTurns.map(turn => (
        <View key={turn.id} style={[styles.card, { marginTop: 10 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{turn.chores.title}</Text>
              <Text style={[styles.subtitle, { marginTop: 4 }]}>{names.get(turn.member_id) ?? 'Housemate'} · Due {turn.due_on}</Text>
            </View>
            <Pressable accessibilityRole="button" disabled={!online} style={styles.primary} onPress={() => void complete(turn)}>
              <Text style={[styles.primaryText, { paddingHorizontal: 12 }]}>Done</Text>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" disabled={!online} onPress={() => void deleteChore(turn)} style={{ marginTop: 12 }}>
            <Text style={{ color: colors.danger }}>Delete rotation</Text>
          </Pressable>
        </View>
      ))}

      {choreData.turns.filter(turn => turn.done_at).slice(0, 5).map(turn => (
        <Pressable key={turn.id} accessibilityRole="button" disabled={!online} style={[styles.card, { marginTop: 10, opacity: 0.72 }]} onPress={() => void complete(turn)}>
          <Text style={{ color: colors.muted, textDecorationLine: 'line-through' }}>{turn.chores.title}</Text>
          <Text style={{ color: colors.accent, marginTop: 4 }}>Undo</Text>
        </Pressable>
      ))}

      <Pressable accessibilityRole="button" disabled={!online} style={[styles.secondary, { marginTop: 16 }]} onPress={() => setShowCreate(current => !current)}>
        <Text style={styles.secondaryText}>{showCreate ? 'Cancel' : '+ Add chore'}</Text>
      </Pressable>
      {showCreate ? (
        <View style={[styles.card, { marginTop: 10, gap: 12 }]}>
          <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Recycling" placeholderTextColor={colors.muted} maxLength={80} />
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[
              { value: 'one', label: 'One-time' },
              { value: '7', label: 'Every 7d' },
              { value: '14', label: 'Every 14d' },
            ].map(option => (
              <Pressable key={option.value} accessibilityRole="button" onPress={() => setFrequency(option.value)} style={[styles.secondary, { flex: 1 }, frequency === option.value ? { borderColor: colors.accent, borderWidth: 2 } : null]}>
                <Text style={[styles.secondaryText, frequency === option.value ? { color: colors.accent } : null]}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
          {choreData.members.map(member => (
            <Pressable key={member.id} accessibilityRole="checkbox" accessibilityState={{ checked: rotation.includes(member.id) }} onPress={() => toggleRotation(member.id)} style={{ minHeight: 48, justifyContent: 'center' }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{rotation.includes(member.id) ? '✓ ' : '○ '}{member.display_name}</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" style={styles.primary} onPress={() => void createChore()}>
            <Text style={styles.primaryText}>Create rotation</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={{ color: colors.muted, marginTop: 24, fontWeight: '800' }}>AWAY DATES</Text>
      <View style={[styles.card, { marginTop: 8, gap: 10 }]}>
        <TextInput style={styles.input} value={awayFrom} onChangeText={setAwayFrom} placeholder="Start YYYY-MM-DD" placeholderTextColor={colors.muted} />
        <TextInput style={styles.input} value={awayTo} onChangeText={setAwayTo} placeholder="End YYYY-MM-DD" placeholderTextColor={colors.muted} />
        <Pressable accessibilityRole="button" disabled={!online} style={styles.secondary} onPress={() => void setAway()}>
          <Text style={styles.secondaryText}>Set away dates</Text>
        </Pressable>
      </View>
      {error ? <Text style={[styles.error, { marginTop: 12 }]} accessibilityRole="alert">{error}</Text> : null}
    </ScrollView>
  );
}
