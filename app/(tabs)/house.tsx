import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../src/auth-context';
import { supabase } from '../../src/lib/supabase';
import { stylesFor } from '../../src/lib/theme-style';
import { Choice, useTheme } from '../../src/theme';
import { useHousehold } from '../../src/household-context';
type Household = { id: string; name: string; rules: string };
type Supply = { id: string; name: string; is_low: boolean };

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
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [rules, setRules] = useState('');
  const [supplyName, setSupplyName] = useState('');
  const [editingRules, setEditingRules] = useState(false);

  useEffect(() => {
    if (!householdId) return;
    setHouseholdId(householdId);
    void Promise.all([
      supabase.from('households').select('id,name,rules').eq('id', householdId).single(),
      supabase.from('members').select('id,display_name,role').eq('household_id', householdId).is('left_at', null),
      supabase.from('supplies').select('id,name,is_low').eq('household_id', householdId).order('name'),
    ]).then(([houseResult, memberResult, supplyResult]) => {
      if (houseResult.error) setError(houseResult.error.message);
      if (memberResult.error) setError(memberResult.error.message);
      if (supplyResult.error) setError(supplyResult.error.message);
      if (houseResult.data) {
        setHousehold(houseResult.data);
        setRules(houseResult.data.rules);
      }
      setMembers(memberResult.data ?? []);
      setSupplies((supplyResult.data ?? []) as Supply[]);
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

  const saveRules = async () => {
    if (!householdId) return;
    const { error: rpcError } = await supabase.rpc('update_house_rules', {
      h: householdId,
      p_rules: rules,
    });
    if (rpcError) setError(rpcError.message);
    else setEditingRules(false);
  };

  const addSupply = async () => {
    if (!householdId || !supplyName.trim()) return;
    const { error: rpcError } = await supabase.rpc('add_supply', {
      h: householdId,
      p_name: supplyName.trim(),
    });
    if (rpcError) setError(rpcError.message);
    else {
      setSupplyName('');
      const { data } = await supabase
        .from('supplies')
        .select('id,name,is_low')
        .eq('household_id', householdId)
        .order('name');
      setSupplies((data ?? []) as Supply[]);
    }
  };

  const setSupplyLow = async (supply: Supply) => {
    const { error: rpcError } = await supabase.rpc('set_supply_low', {
      p_supply: supply.id,
      p_low: !supply.is_low,
    });
    if (rpcError) setError(rpcError.message);
    else setSupplies(current => current.map(item => item.id === supply.id ? { ...item, is_low: !item.is_low } : item));
  };

  const buySupply = async (supply: Supply) => {
    const { error: rpcError } = await supabase.rpc('buy_supply', { p_id: supply.id });
    if (rpcError) setError(rpcError.message);
    else setSupplies(current => current.map(item => item.id === supply.id ? { ...item, is_low: false } : item));
  };

  const deleteSupply = async (supply: Supply) => {
    const { error: rpcError } = await supabase.rpc('delete_supply', { p_supply: supply.id });
    if (rpcError) setError(rpcError.message);
    else setSupplies(current => current.filter(item => item.id !== supply.id));
  };

  const themeOptions: Choice[] = ['system', 'light', 'dark'];
  if (loading) return <View style={[styles.page, { justifyContent: 'center' }]}><ActivityIndicator color={colors.accent} /></View>;

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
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
          <Text style={{ color: colors.text, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>House rules</Text>
          {editingRules ? (
            <View style={[styles.card, { gap: 10 }]}>
              <TextInput
                style={[styles.input, { minHeight: 96, textAlignVertical: 'top', paddingVertical: 10 }]}
                value={rules}
                onChangeText={setRules}
                multiline
                maxLength={5000}
                placeholder="Quiet hours, cleaning expectations..."
                placeholderTextColor={colors.muted}
              />
              <Pressable accessibilityRole="button" style={styles.primary} onPress={() => void saveRules()}>
                <Text style={styles.primaryText}>Save rules</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable accessibilityRole="button" style={[styles.card, { marginTop: 8 }]} onPress={() => setEditingRules(true)}>
              <Text style={{ color: colors.text }}>{rules || 'Add house rules'}</Text>
            </Pressable>
          )}

          <Text style={{ color: colors.text, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>Supplies</Text>
          {supplies.map(supply => (
            <View key={supply.id} style={[styles.card, { marginTop: 8 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{supply.name}</Text>
                <Text style={{ color: supply.is_low ? colors.danger : colors.accent, fontWeight: '800' }}>
                  {supply.is_low ? 'Low' : 'OK'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Pressable accessibilityRole="button" style={[styles.secondary, { flex: 1 }]} onPress={() => void setSupplyLow(supply)}>
                  <Text style={styles.secondaryText}>{supply.is_low ? 'Mark stocked' : 'Mark low'}</Text>
                </Pressable>
                {supply.is_low ? (
                  <Pressable accessibilityRole="button" style={[styles.secondary, { flex: 1 }]} onPress={() => void buySupply(supply)}>
                    <Text style={styles.secondaryText}>Bought</Text>
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" style={[styles.secondary, { flex: 1 }]} onPress={() => void deleteSupply(supply)}>
                  <Text style={[styles.secondaryText, { color: colors.danger }]}>Remove</Text>
                </Pressable>
              </View>
            </View>
          ))}
          <View style={[styles.card, { marginTop: 8, gap: 10 }]}>
            <TextInput style={styles.input} value={supplyName} onChangeText={setSupplyName} placeholder="Dish soap" placeholderTextColor={colors.muted} maxLength={60} />
            <Pressable accessibilityRole="button" style={styles.primary} onPress={() => void addSupply()}>
              <Text style={styles.primaryText}>+ Add supply</Text>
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
        onPress={() => router.push('/settings')}
      >
        <Text style={styles.secondaryText}>Settings</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        style={[styles.secondary, { marginTop: 8 }]}
        onPress={() => void signOut()}
      >
        <Text style={styles.secondaryText}>Sign out</Text>
      </Pressable>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      {dark ? null : null}
    </ScrollView>
  );
}
