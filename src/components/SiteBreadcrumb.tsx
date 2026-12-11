// ─── Fil d'Ariane des écrans « Publication site » ─────────────────────────
// Répond à « où suis-je ? » : Publication site › Offres › Nouvelle offre.
// Les éléments parents sont cliquables, le dernier (écran courant) est en gras.
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import { Colors, Spacing } from '../theme';

export interface SiteCrumb {
  label: string;
  onPress?: () => void;
}

interface SiteBreadcrumbProps {
  items: SiteCrumb[];
}

export default function SiteBreadcrumb({ items }: SiteBreadcrumbProps) {
  return (
    <View style={styles.row}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const label = (
          <Text
            style={[styles.text, isLast && styles.current]}
            numberOfLines={1}
          >
            {item.label}
          </Text>
        );
        return (
          <React.Fragment key={`${item.label}-${index}`}>
            {index > 0 && (
              <Icon
                name="chevron-right"
                size={13}
                color={Colors.textDim}
                style={styles.separator}
              />
            )}
            {item.onPress && !isLast ? (
              <TouchableOpacity onPress={item.onPress} hitSlop={8} activeOpacity={0.7}>
                {label}
              </TouchableOpacity>
            ) : (
              label
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: 2,
    gap: 4,
  },
  text: { fontSize: 12, fontWeight: '600', color: Colors.textMuted },
  current: { color: Colors.primaryDark },
  separator: { marginHorizontal: 1 },
});
