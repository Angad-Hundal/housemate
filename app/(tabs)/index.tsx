import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/theme';
import { stylesFor } from '../../src/lib/theme-style';

export default function Home() {
  const { householdId } = useLocalSearchParams<{ householdId?: string }>();
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  return (
    <View style={styles.page}>
      <Text style={styles.title}>Home</Text>
      <View style={[styles.card, { marginTop: 20 }]}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>You are all caught up</Text>
        <Text style={[styles.subtitle, { marginTop: 6 }]}>Your household activity will appear here.</Text>
      </View>
      {householdId ? null : null}
    </View>
  );
}
