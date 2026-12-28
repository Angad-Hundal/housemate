import { Text, View } from 'react-native';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

export default function Chores() {
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  return (
    <View style={styles.page}>
      <Text style={styles.title}>Chores</Text>
      <View style={[styles.card, { marginTop: 20 }]}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>Create your first rotation</Text>
        <Text style={[styles.subtitle, { marginTop: 6 }]}>Shared chore turns will appear here.</Text>
      </View>
    </View>
  );
}
