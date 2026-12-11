// ─── Publication site : détail d'une offre ────────────────────────────────
// Fil d'Ariane, statut « En ligne », erreurs intégrées (Alert muet sur web)
// et confirmation de suppression compatible navigateur + mobile.
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Linking,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import AppHeader from '../components/AppHeader';
import SafeButton from '../components/SafeButton';
import SiteBreadcrumb from '../components/SiteBreadcrumb';
import SiteNotice from '../components/SiteNotice';
import { Colors, Spacing, Radius, Shadows } from '../theme';
import { formatDate, formatMoney } from '../utils/constants';
import type { RootStackParamList } from '../types/navigation';
import { SITE_PUBLIC_URL } from '../database/sitePocketBase';
import { deleteSiteOffre, getSiteOffre, type SiteOffre } from '../database/siteService';
import { confirmAction } from '../utils/dialogs';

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
  const scrollRef = useRef<ScrollView>(null);
  const [offre, setOffre] = useState<SiteOffre | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setOffre(await getSiteOffre(offreId));
    } catch (e: any) {
      setLoadError(e?.message || "Impossible de charger l'offre.");
    } finally {
      setLoading(false);
    }
  }, [offreId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const handleDelete = async () => {
    const confirmed = await confirmAction({
      title: 'Supprimer la publication ?',
      message: "L'offre sera retirée du site public. Cette action est irréversible.",
      confirmLabel: 'Supprimer',
      destructive: true,
    });
    if (!confirmed) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteSiteOffre(offreId);
      navigation.goBack();
    } catch (e: any) {
      setActionError(e?.message || 'Suppression impossible.');
      setDeleting(false);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const openSite = () => {
    Linking.openURL(SITE_PUBLIC_URL).catch(() => {});
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Offre publiée"
        subtitle="chrisroiagence.com"
        showBack
        onBack={() => navigation.goBack()}
      />
      <SiteBreadcrumb
        items={[
          { label: 'Publication', onPress: () => navigation.navigate('Site') },
          { label: 'Offres', onPress: () => navigation.navigate('Site') },
          { label: 'Détail de l\u2019offre' },
        ]}
      />
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
        ) : loadError ? (
          <SiteNotice
            tone="error"
            title="Chargement impossible"
            message={loadError}
            action={{ label: 'Réessayer', onPress: () => void load() }}
          />
        ) : !offre ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Offre introuvable.</Text>
          </View>
        ) : (
          <>
            {actionError && (
              <SiteNotice
                tone="error"
                title="Action impossible"
                message={actionError}
                style={styles.notice}
              />
            )}

            <View style={styles.heroCard}>
              <View style={styles.liveRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>En ligne sur le site public</Text>
              </View>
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
                Modifier l'offre
              </SafeButton>
              <SafeButton mode="outlined" onPress={handleDelete} loading={deleting} disabled={deleting} color={Colors.danger}>
                Supprimer la publication
              </SafeButton>
              <TouchableOpacity
                style={styles.linkRow}
                onPress={openSite}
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
  notice: { marginBottom: Spacing.md },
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
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: Spacing.xs },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.success },
  liveText: { fontSize: 10, fontWeight: '700', color: Colors.successDark, textTransform: 'uppercase', letterSpacing: 0.4 },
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
