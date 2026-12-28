import { Text, View } from 'react-native';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

export default function Money() {
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  return (
    <View style={styles.page}>
      <Text style={styles.title}>Money</Text>
      <View style={[styles.card, { marginTop: 20 }]}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>Add your first shared cost</Text>
        <Text style={[styles.subtitle, { marginTop: 6 }]}>Expenses and balances will appear here.</Text>
      </View>
    </View>
  );
}
