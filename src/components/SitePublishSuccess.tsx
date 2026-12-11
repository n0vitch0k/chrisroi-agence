// ─── Confirmation de publication ───────────────────────────────────────────
// Affiché DANS le formulaire après l'enregistrement : l'utilisateur voit
// immédiatement que c'est publié et choisit la suite, sans devoir ressortir.
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import SafeButton from './SafeButton';
import { Colors, Radius, Shadows, Spacing } from '../theme';

interface SitePublishSuccessProps {
  kind: 'offre' | 'profil';
  mode: 'created' | 'updated';
  title: string;
  subtitle?: string;
  onView: () => void;
  onAnother?: () => void;
  onBack: () => void;
}

export default function SitePublishSuccess({
  kind,
  mode,
  title,
  subtitle,
  onView,
  onAnother,
  onBack,
}: SitePublishSuccessProps) {
  const isOffre = kind === 'offre';
  const isCreated = mode === 'created';
  return (
    <View style={styles.wrap}>
      <View style={styles.checkCircle}>
        <Icon name="check" size={38} color="#fff" />
      </View>

      <Text style={styles.title}>
        {isCreated
          ? isOffre
            ? 'Offre publiée !'
            : 'Profil publié !'
          : 'Modifications enregistrées'}
      </Text>
      <Text style={styles.message}>
        {isCreated
          ? `Votre ${isOffre ? 'offre est maintenant visible' : 'profil est maintenant visible'} sur chrisroiagence.com.`
          : 'Vos changements sont déjà en ligne sur chrisroiagence.com.'}
      </Text>

      <View style={styles.preview}>
        <View style={styles.previewIcon}>
          <Icon
            name={isOffre ? 'briefcase-outline' : 'account-outline'}
            size={21}
            color={Colors.primary}
          />
        </View>
        <View style={styles.previewBody}>
          <Text style={styles.previewTitle} numberOfLines={2}>
            {title || (isOffre ? '(sans titre)' : '(sans nom)')}
          </Text>
          {!!subtitle && (
            <Text style={styles.previewSub} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        <Icon name="check-circle" size={19} color={Colors.success} />
      </View>

      <View style={styles.actions}>
        <SafeButton onPress={onView}>Voir la publication</SafeButton>
        {isCreated && onAnother && (
          <SafeButton mode="outlined" onPress={onAnother}>
            {isOffre ? 'Publier une autre offre' : 'Publier un autre profil'}
          </SafeButton>
        )}
        <TouchableOpacity style={styles.backLink} onPress={onBack} activeOpacity={0.7}>
          <Icon name="arrow-left" size={15} color={Colors.textMuted} />
          <Text style={styles.backText}>Retour à la liste</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.note}>
        Visible immédiatement par les visiteurs du site public.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.lg,
    margin: Spacing.lg,
    alignItems: 'center',
    ...Shadows.card,
  },
  checkCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    alignSelf: 'stretch',
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.md,
  },
  previewIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBody: { flex: 1 },
  previewTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  previewSub: { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  actions: { alignSelf: 'stretch', gap: Spacing.sm, marginTop: Spacing.lg },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: Spacing.sm,
  },
  backText: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  note: {
    fontSize: 11,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
