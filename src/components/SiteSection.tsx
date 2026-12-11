// ─── Section numérotée d'un formulaire de publication ─────────────────────
// Regroupe les champs en cartes lisibles : « 1 · L'essentiel », etc.
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Colors, Radius, Shadows, Spacing } from '../theme';

interface SiteSectionProps {
  index: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export default function SiteSection({
  index,
  title,
  hint,
  children,
  style,
}: SiteSectionProps) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.head}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{index}</Text>
        </View>
        <View style={styles.headText}>
          <Text style={styles.title}>{title}</Text>
          {!!hint && <Text style={styles.hint}>{hint}</Text>}
        </View>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.soft,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 13, fontWeight: '800', color: Colors.primaryDark },
  headText: { flex: 1, paddingTop: 1 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.text },
  hint: { fontSize: 11, color: Colors.textTertiary, marginTop: 1 },
  body: { marginTop: 2 },
});
