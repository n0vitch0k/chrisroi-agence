// ─── Publication site : détail d'un profil candidat ───────────────────────
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
  Image,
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
import {
  deleteSiteProfil,
  getSiteFileUrl,
  getSiteProfil,
  type SiteProfil,
} from '../database/siteService';

type Props = NativeStackScreenProps<RootStackParamList, 'SiteProfilDetail'>;

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Icon name={icon as any} size={17} color={Colors.iconLight} style={styles.infoIcon} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={3}>{value || '-'}</Text>
    </View>
  );
}

export default function SiteProfilDetailScreen({ navigation, route }: Props) {
  const profilId = route.params.id;
  const [profil, setProfil] = useState<SiteProfil | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [imgError, setImgError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProfil(await getSiteProfil(profilId));
    } catch (e: any) {
      Alert.alert('Publication site', e?.message || 'Impossible de charger le profil.');
    } finally {
      setLoading(false);
    }
  }, [profilId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const handleDelete = () => {
    Alert.alert(
      'Supprimer la publication ?',
      'Le profil sera retiré du site public. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteSiteProfil(profilId);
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

  const photoUrl = profil
    ? getSiteFileUrl('profils_candidats', profil.id, profil.photo, '300x300')
    : null;
  const cvUrl = profil ? getSiteFileUrl('profils_candidats', profil.id, profil.cv) : null;
  const initials = profil
    ? `${profil.prenom?.charAt(0) || ''}${profil.nom?.charAt(0) || ''}`.toUpperCase()
    : '';

  return (
    <View style={styles.container}>
      <AppHeader
        title="Profil publié"
        subtitle="chrisroiagence.com"
        showBack
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
        ) : !profil ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Profil introuvable.</Text>
          </View>
        ) : (
          <>
            <View style={styles.heroCard}>
              {photoUrl && !imgError ? (
                <Image source={{ uri: photoUrl }} style={styles.photo} onError={() => setImgError(true)} />
              ) : (
                <View style={[styles.photo, styles.photoPlaceholder]}>
                  <Text style={styles.photoInitials}>{initials || '?'}</Text>
                </View>
              )}
              <Text style={styles.heroTitle}>
                {`${profil.prenom || ''} ${profil.nom || ''}`.trim() || '(sans nom)'}
              </Text>
              <View style={styles.badges}>
                {!!profil.poste_recherche && <Text style={styles.badge}>{profil.poste_recherche}</Text>}
                {!!profil.zone_de_residence && <Text style={styles.badge}>{profil.zone_de_residence}</Text>}
                {profil.age > 0 && <Text style={styles.badge}>{profil.age} ans</Text>}
              </View>
              {profil.salaire_souhaite > 0 && (
                <Text style={styles.salary}>{formatMoney(profil.salaire_souhaite)} souhaité</Text>
              )}
              <Text style={styles.heroDate}>Publié le {formatDate(profil.created)}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Détails</Text>
              <InfoRow icon="account-outline" label="Prénom" value={profil.prenom} />
              <InfoRow icon="account-outline" label="Nom" value={profil.nom} />
              <InfoRow icon="briefcase-outline" label="Poste" value={profil.poste_recherche} />
              <InfoRow icon="map-marker-outline" label="Résidence" value={profil.zone_de_residence} />
              <InfoRow icon="file-document-outline" label="Contrat" value={profil.type_de_contrat_recherche} />
              <InfoRow icon="cash" label="Salaire" value={profil.salaire_souhaite > 0 ? formatMoney(profil.salaire_souhaite) : ''} />
              <InfoRow icon="update" label="Dernière modif." value={formatDate(profil.updated)} />
            </View>

            {!!profil.experience && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Expérience</Text>
                <Text style={styles.paragraph}>{profil.experience}</Text>
              </View>
            )}

            {!!cvUrl && (
              <TouchableOpacity
                style={styles.cvRow}
                onPress={() => Linking.openURL(cvUrl)}
                activeOpacity={0.7}
              >
                <Icon name="file-pdf-box" size={28} color={Colors.danger} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cvTitle} numberOfLines={1}>{profil.cv}</Text>
                  <Text style={styles.cvHint}>Ouvrir le CV</Text>
                </View>
                <Icon name="open-in-new" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            )}

            <View style={styles.actions}>
              <SafeButton onPress={() => navigation.navigate('SiteProfilForm', { id: profilId })}>
                Modifier
              </SafeButton>
              <SafeButton mode="outlined" onPress={handleDelete} loading={deleting} disabled={deleting} color={Colors.danger}>
                Supprimer la publication
              </SafeButton>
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
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.lg,
    ...Shadows.card,
  },
  photo: { width: 88, height: 88, borderRadius: 44, backgroundColor: Colors.surfaceAlt, marginBottom: Spacing.sm },
  photoPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  photoInitials: { fontSize: 28, fontWeight: '800', color: Colors.primary },
  heroTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: Spacing.sm },
  badge: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primaryDark,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  salary: { fontSize: 15, fontWeight: '800', color: Colors.success, marginTop: Spacing.sm },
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

  cvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.md,
    marginTop: Spacing.md,
    ...Shadows.soft,
  },
  cvTitle: { fontSize: 13, fontWeight: '600', color: Colors.text },
  cvHint: { fontSize: 11, color: Colors.textTertiary },

  actions: { gap: Spacing.sm, marginTop: Spacing.lg },
});
