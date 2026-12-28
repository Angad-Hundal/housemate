import { Text, View } from 'react-native';
import { stylesFor } from '../../src/lib/theme-style';
import { useTheme } from '../../src/theme';

export default function Shopping() {
  const { colors } = useTheme();
  const styles = stylesFor(colors);
  return (
    <View style={styles.page}>
      <Text style={styles.title}>Shopping</Text>
      <View style={[styles.card, { marginTop: 20 }]}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>Nothing to buy</Text>
        <Text style={[styles.subtitle, { marginTop: 6 }]}>Add your household shopping list here.</Text>
      </View>
    </View>
  );
}
