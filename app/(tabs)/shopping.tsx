import NetInfo from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useHousehold } from '../../src/household-context';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

type ShoppingItem = { id: string; name: string; bought_at: string | null };

export default function Shopping() {
  const { householdId } = useHousehold();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(true);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => setOnline(Boolean(state.isConnected)));
    return unsubscribe;
  }, []);

  const query = useQuery({
    queryKey: ['shopping', householdId],
    enabled: Boolean(householdId),
    queryFn: async () => {
      if (!householdId) throw new Error('Choose a house first');
      const { data, error: queryError } = await supabase
        .from('shopping_items')
        .select('id,name,bought_at')
        .eq('household_id', householdId)
        .order('created_at');
      if (queryError) throw queryError;
      return (data ?? []) as ShoppingItem[];
    },
  });

  useEffect(() => {
    if (!householdId) return;
    const channel = supabase.channel(`shopping:${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items', filter: `household_id=eq.${householdId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ['shopping', householdId] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [householdId, queryClient]);

  const addItem = async () => {
    setError('');
    if (!online) return setError('You are offline.');
    if (!householdId) return setError('Choose a house first.');
    if (!name.trim()) return setError('Enter an item name.');
    const { error: rpcError } = await supabase.rpc('add_shopping_item', {
      h: householdId,
      p_name: name.trim(),
    });
    if (rpcError) setError(rpcError.message);
    else {
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['shopping', householdId] });
    }
  };

  const toggleItem = async (item: ShoppingItem) => {
    if (!online) return;
    setError('');
    const { error: rpcError } = await supabase.rpc('toggle_shopping_item', { p_item: item.id });
    if (rpcError) setError(rpcError.message);
    else {
      await queryClient.invalidateQueries({ queryKey: ['shopping', householdId] });
      if (!item.bought_at) router.push(`/money/new?description=${encodeURIComponent(item.name)}`);
    }
  };

  const deleteItem = async (item: ShoppingItem) => {
    if (!online) return;
    const { error: rpcError } = await supabase.rpc('delete_shopping_item', { p_item: item.id });
    if (rpcError) setError(rpcError.message);
    else await queryClient.invalidateQueries({ queryKey: ['shopping', householdId] });
  };

  if (!householdId) return <View style={[styles.page, { justifyContent: 'center' }]}><Text style={styles.title}>Shopping</Text><Text style={styles.subtitle}>Choose or create a house first.</Text></View>;
  if (query.isLoading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;
  if (query.error) return <View style={styles.page}><Text style={styles.title}>Shopping</Text><Text style={[styles.error, { marginTop: 20 }]}>{query.error instanceof Error ? query.error.message : 'Could not load shopping.'}</Text><Pressable style={[styles.secondary, { marginTop: 12 }]} onPress={() => void query.refetch()}><Text style={styles.secondaryText}>Retry</Text></Pressable></View>;

  const items = query.data ?? [];
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={query.isFetching} onRefresh={() => void query.refetch()} tintColor={colors.accent} />}
    >
      <Text style={styles.title}>Shopping</Text>
      {!online ? <Text style={[styles.error, { marginTop: 12 }]}>You are offline. Saving is unavailable.</Text> : null}
      {items.length === 0 ? (
        <View style={[styles.card, { marginTop: 20 }]}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>Nothing to buy</Text>
        </View>
      ) : items.map(item => (
        <View key={item.id} style={[styles.card, { marginTop: 8 }]}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: Boolean(item.bought_at) }} disabled={!online} onPress={() => void toggleItem(item)} style={{ minHeight: 48, justifyContent: 'center' }}>
            <Text style={{ color: item.bought_at ? colors.muted : colors.text, fontWeight: '700', textDecorationLine: item.bought_at ? 'line-through' : 'none' }}>
              {item.bought_at ? '✓ ' : '○ '}{item.name}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!online} onPress={() => void deleteItem(item)}>
            <Text style={{ color: colors.danger, marginTop: 6 }}>Remove</Text>
          </Pressable>
        </View>
      ))}
      <View style={[styles.card, { marginTop: 12, gap: 10 }]}>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Add an item" placeholderTextColor={colors.muted} maxLength={80} />
        <Pressable accessibilityRole="button" disabled={!online} style={styles.primary} onPress={() => void addItem()}>
          <Text style={styles.primaryText}>+ Add item</Text>
        </Pressable>
      </View>
      {error ? <Text style={[styles.error, { marginTop: 12 }]} accessibilityRole="alert">{error}</Text> : null}
    </ScrollView>
  );
}
