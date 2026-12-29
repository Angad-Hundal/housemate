import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';
import { stylesFor } from '../src/lib/theme-style';
import { useTheme } from '../src/theme';
import { useHousehold } from '../src/household-context';

export default function Join() {
  const params = useLocalSearchParams<{ mode?: string; code?: string }>();
  const creating = params.mode === 'create';
  const { colors } = useTheme();
  const { setHouseholdId } = useHousehold();
  const styles = stylesFor(colors);
  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [code, setCode] = useState(typeof params.code === 'string' ? params.code : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      if (creating) {
        if (name.trim().length < 1 || displayName.trim().length < 1) throw new Error('Enter a house name and display name.');
        const { data, error: rpcError } = await supabase.rpc('create_household', {
          p_name: name.trim(),
          p_display: displayName.trim(),
        });
        if (rpcError) throw rpcError;
        setHouseholdId(String(data));
        router.replace(`/(tabs)/house?householdId=${data}`);
      } else {
        if (code.trim().length < 1 || displayName.trim().length < 1) throw new Error('Enter the invite code and display name.');
        const { data, error: rpcError } = await supabase.rpc('join_household', {
          p_code: code.trim(),
          p_display: displayName.trim(),
        });
        if (rpcError) throw rpcError;
        setHouseholdId(String(data));
        router.replace(`/(tabs)/house?householdId=${data}`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      <Text style={styles.title}>{creating ? 'Create a house' : 'Join a house'}</Text>
      <View style={{ gap: 14, marginTop: 24 }}>
        {creating ? (
          <View>
            <Text style={styles.label}>House name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Maple House"
              placeholderTextColor={colors.muted}
              maxLength={60}
              autoFocus
            />
          </View>
        ) : (
          <View>
            <Text style={styles.label}>Invite code</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              placeholder="MAPLE-7K3P"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              autoFocus
            />
          </View>
        )}
        <View>
          <Text style={styles.label}>Display name</Text>
          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Alex"
            placeholderTextColor={colors.muted}
            maxLength={40}
          />
        </View>
        {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
        <Pressable accessibilityRole="button" disabled={busy} style={styles.primary} onPress={submit}>
          <Text style={styles.primaryText}>{busy ? 'Please wait…' : creating ? 'Create house' : 'Join house'}</Text>
        </Pressable>
      </View>
    </View>
  );
}
