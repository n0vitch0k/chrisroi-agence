// ─── Publication site : détail d'une offre ────────────────────────────────
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import AppHeader from '../components/AppHeader';
import SafeButton from '../components/SafeButton';
import { Colors, Spacing, Radius, Shadows } from '../theme';
import { formatDate, formatMoney } from '../utils/constants';
import type { RootStackParamList } from '../types/navigation';
import { SITE_PUBLIC_URL } from '../database/sitePocketBase';
import { deleteSiteOffre, getSiteOffre, type SiteOffre } from '../database/siteService';

type Props = NativeStackScreenProps<RootStackParamList, 'SiteOffreDetail'>;

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Icon name={icon as any} size={17} color={Colors.iconLight} style={styles.infoIcon} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={3}>{value || '-'}</Text>
    </View>
  );
}

export default function SiteOffreDetailScreen({ navigation, route }: Props) {
  const offreId = route.params.id;
  const [offre, setOffre] = useState<SiteOffre | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOffre(await getSiteOffre(offreId));
    } catch (e: any) {
      Alert.alert('Publication site', e?.message || "Impossible de charger l'offre.");
    } finally {
      setLoading(false);
    }
  }, [offreId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const handleDelete = () => {
    Alert.alert(
      'Supprimer la publication ?',
      "L'offre sera retirée du site public. Cette action est irréversible.",
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteSiteOffre(offreId);
              navigation.goBack();
            } catch (e: any) {
              Alert.alert('Erreur', e?.message || 'Suppression impossible.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Offre publiée"
        subtitle="chrisroiagence.com"
        showBack
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
        ) : !offre ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Offre introuvable.</Text>
          </View>
        ) : (
          <>
            <View style={styles.heroCard}>
              <Text style={styles.heroTitle}>{offre.titre || '(sans titre)'}</Text>
              <View style={styles.badges}>
                {!!offre.metier && <Text style={styles.badge}>{offre.metier}</Text>}
                {!!offre.lieu && <Text style={styles.badge}>{offre.lieu}</Text>}
                {!!offre.type_contrat && <Text style={styles.badge}>{offre.type_contrat}</Text>}
              </View>
              {offre.salaire > 0 && <Text style={styles.salary}>{formatMoney(offre.salaire)}</Text>}
              <Text style={styles.heroDate}>
                Publiée le {formatDate(offre.date_publication || offre.created)}
              </Text>
            </View>

            {!!offre.description && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Description</Text>
                <Text style={styles.paragraph}>{offre.description}</Text>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Détails</Text>
              <InfoRow icon="briefcase-outline" label="Métier" value={offre.metier} />
              <InfoRow icon="map-marker-outline" label="Lieu" value={offre.lieu} />
              <InfoRow icon="cash" label="Salaire" value={offre.salaire > 0 ? formatMoney(offre.salaire) : ''} />
              <InfoRow icon="file-document-outline" label="Contrat" value={offre.type_contrat} />
              <InfoRow
                icon="account-clock-outline"
                label="Âge"
                value={offre.age || offre.age_max ? `${offre.age || '?'} – ${offre.age_max || '?'} ans` : ''}
              />
              <InfoRow icon="thumb-up-outline" label="Avantages" value={offre.avantages} />
              <InfoRow icon="alert-circle-outline" label="Conditions" value={offre.conditions_particulieres} />
              <InfoRow icon="update" label="Dernière modif." value={formatDate(offre.updated)} />
            </View>

            <View style={styles.actions}>
              <SafeButton onPress={() => navigation.navigate('SiteOffreForm', { id: offreId })}>
                Modifier
              </SafeButton>
              <SafeButton mode="outlined" onPress={handleDelete} loading={deleting} disabled={deleting} color={Colors.danger}>
                Supprimer la publication
              </SafeButton>
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => Linking.openURL(SITE_PUBLIC_URL)}
                activeOpacity={0.7}
              >
                <Icon name="open-in-new" size={16} color={Colors.textMuted} />
                <Text style={styles.linkText}>Voir le site public</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scrollContent: { padding: Spacing.lg, paddingBottom: 40 },
  loader: { marginTop: Spacing.xxl },
  emptyBox: { alignItems: 'center', paddingVertical: Spacing.xxl },
  emptyText: { fontSize: 14, color: Colors.textMuted },

  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.lg,
    ...Shadows.card,
  },
  heroTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, lineHeight: 27 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm },
  badge: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primaryDark,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  salary: { fontSize: 18, fontWeight: '800', color: Colors.success, marginTop: Spacing.sm },
  heroDate: { fontSize: 11, color: Colors.textTertiary, marginTop: 4 },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.md,
    marginTop: Spacing.md,
    ...Shadows.soft,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing.sm,
  },
  paragraph: { fontSize: 14, color: Colors.text, lineHeight: 21 },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  infoIcon: { marginRight: Spacing.sm },
  infoLabel: { width: 110, fontSize: 12, color: Colors.textMuted },
  infoValue: { flex: 1, fontSize: 13, color: Colors.text, textAlign: 'right' },

  actions: { gap: Spacing.sm, marginTop: Spacing.lg },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
  },
  linkText: { fontSize: 13, color: Colors.textMuted, fontWeight: '600' },
});
