// ─── Bandeau d'information des écrans « Publication site » ─────────────────
// Remplace les Alert.alert (invisibles sur le web) par un retour intégré :
// info, succès, erreur ou avertissement, avec action facultative.
import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import { Colors, Radius, Spacing } from '../theme';

export type SiteNoticeTone = 'info' | 'success' | 'error' | 'warning';

const TONES = {
  info: {
    background: Colors.infoDim,
    border: '#bfdede',
    icon: 'information-outline',
    color: Colors.infoDark,
  },
  success: {
    background: Colors.successDim,
    border: '#cfe0bc',
    icon: 'check-circle-outline',
    color: Colors.successDark,
  },
  error: {
    background: Colors.dangerLight,
    border: '#f3cfcf',
    icon: 'alert-circle-outline',
    color: Colors.dangerDark,
  },
  warning: {
    background: Colors.warningDim,
    border: '#ecdfa6',
    icon: 'alert-outline',
    color: Colors.warningDark,
  },
} as const;

interface SiteNoticeProps {
  tone?: SiteNoticeTone;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}

export default function SiteNotice({
  tone = 'info',
  title,
  message,
  action,
  style,
}: SiteNoticeProps) {
  const t = TONES[tone];
  return (
    <View
      style={[
        styles.box,
        { backgroundColor: t.background, borderColor: t.border },
        style,
      ]}
      accessibilityLiveRegion="polite"
    >
      <Icon name={t.icon as any} size={19} color={t.color} style={styles.icon} />
      <View style={styles.body}>
        <Text style={[styles.title, { color: t.color }]}>{title}</Text>
        {!!message && <Text style={styles.message}>{message}</Text>}
        {action && (
          <TouchableOpacity
            style={styles.action}
            onPress={action.onPress}
            hitSlop={6}
            activeOpacity={0.7}
          >
            <Text style={[styles.actionText, { color: t.color }]}>{action.label}</Text>
            <Icon name="arrow-right" size={13} color={t.color} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.md,
  },
  icon: { marginTop: 1 },
  body: { flex: 1 },
  title: { fontSize: 13, fontWeight: '700', lineHeight: 18 },
  message: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
    marginTop: 2,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  actionText: { fontSize: 12, fontWeight: '700' },
});
