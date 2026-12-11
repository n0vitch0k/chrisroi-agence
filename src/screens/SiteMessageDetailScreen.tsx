// ─── Publication site : détail d'un message visiteur ───────────────────────
// Message envoyé depuis chrisroiagence.com (contact_messages).
// Actions : appeler / écrire à l'expéditeur, ouvrir l'offre ou le profil
// concerné, marquer traité/non traité (bouton explicite), supprimer.
//
// UX : fil d'Ariane, retours intégrés (Alert.alert est muet sur le web),
// confirmation de suppression compatible navigateur + mobile.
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
import { formatDate } from '../utils/constants';
import type { RootStackParamList } from '../types/navigation';
import {
  deleteSiteMessage,
  getSiteMessage,
  getSiteMessageSourceLabel,
  getSiteMessageTypeLabel,
  setSiteMessageTraite,
  siteMessageHtmlToText,
  type SiteMessage,
} from '../database/siteService';
import { confirmAction, showAlert } from '../utils/dialogs';

type Props = NativeStackScreenProps<RootStackParamList, 'SiteMessageDetail'>;

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Icon name={icon as any} size={17} color={Colors.iconLight} style={styles.infoIcon} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>{value || '-'}</Text>
    </View>
  );
}

export default function SiteMessageDetailScreen({ navigation, route }: Props) {
  const messageId = route.params.id;
  const scrollRef = useRef<ScrollView>(null);
  const [message, setMessage] = useState<SiteMessage | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setMessage(await getSiteMessage(messageId));
    } catch (e: any) {
      setLoadError(e?.message || 'Impossible de charger le message.');
    } finally {
      setLoading(false);
    }
  }, [messageId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const handleToggleTraite = async () => {
    if (!message) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const updated = await setSiteMessageTraite(message.id, !message.traite);
      setMessage(updated);
      setNotice(
        updated.traite
          ? 'Message marqué comme traité.'
          : 'Message marqué comme non traité.',
      );
    } catch (e: any) {
      setActionError(e?.message || 'Mise à jour impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = await confirmAction({
      title: 'Supprimer le message ?',
      message: 'Le message sera définitivement supprimé du site. Cette action est irréversible.',
      confirmLabel: 'Supprimer',
      destructive: true,
    });
    if (!confirmed) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteSiteMessage(messageId);
      navigation.goBack();
    } catch (e: any) {
      setActionError(e?.message || 'Suppression impossible.');
      setDeleting(false);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const openPhone = () => {
    const phone = (message?.telephone || '').replace(/[^+\d]/g, '');
    if (!phone) { showAlert('Téléphone', 'Aucun numéro dans ce message.'); return; }
    Linking.openURL(`tel:${phone}`).catch(() => showAlert('Téléphone', 'Appel impossible.'));
  };

  const openEmail = () => {
    const email = (message?.email || '').trim();
    if (!email) { showAlert('Email', 'Aucun email dans ce message.'); return; }
    const body = message ? `Bonjour ${message.prenom || ''},\n\nSuite à votre message envoyé sur chrisroiagence.com :\n« ${siteMessageHtmlToText(message.message)} »\n\n` : '';
    Linking.openURL(
      `mailto:${email}?subject=${encodeURIComponent('Votre message à ChrisRoi Agence')}&body=${encodeURIComponent(body)}`,
    ).catch(() => showAlert('Email', 'Ouverture de la messagerie impossible.'));
  };

  const openReference = () => {
    if (!message?.reference_id) return;
    if (message.reference_type === 'offre_emploi') {
      navigation.navigate('SiteOffreDetail', { id: message.reference_id });
    } else if (message.reference_type === 'profil_candidat') {
      navigation.navigate('SiteProfilDetail', { id: message.reference_id });
    }
  };

  const senderName = message
    ? `${message.prenom || ''} ${message.nom || ''}`.trim() || '(sans nom)'
    : '';
  const initials = message
    ? `${message.prenom?.charAt(0) || ''}${message.nom?.charAt(0) || ''}`.toUpperCase()
    : '';
  const bodyText = message ? siteMessageHtmlToText(message.message) : '';
  const hasReference =
    !!message?.reference_id &&
    (message.reference_type === 'offre_emploi' || message.reference_type === 'profil_candidat');

  return (
    <View style={styles.container}>
      <AppHeader
        title="Message du site"
        subtitle="chrisroiagence.com"
        showBack
        onBack={() => navigation.goBack()}
      />
      <SiteBreadcrumb
        items={[
          { label: 'Publication', onPress: () => navigation.navigate('Site') },
          { label: 'Messages', onPress: () => navigation.navigate('Site') },
          { label: 'Message reçu' },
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
        ) : !message ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Message introuvable.</Text>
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
            {notice && (
              <SiteNotice
                tone="success"
                title={notice}
                style={styles.notice}
              />
            )}

            <View style={styles.heroCard}>
              <View style={[styles.avatar, message.traite && styles.avatarTraite]}>
                <Text style={styles.avatarInitials}>{initials || '?'}</Text>
              </View>
              <Text style={styles.heroTitle}>{senderName}</Text>
              <View style={styles.badges}>
                <Text style={styles.badge}>{getSiteMessageTypeLabel(message.type_demande)}</Text>
                <Text style={[styles.badge, message.traite ? styles.badgeTraite : styles.badgeNonTraite]}>
                  {message.traite ? 'Traité' : 'Non traité'}
                </Text>
              </View>
              <Text style={styles.heroDate}>
                Reçu le {formatDate(message.date_envoi || message.created)}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Contacter l'expéditeur</Text>
              <TouchableOpacity style={styles.contactRow} onPress={openPhone} activeOpacity={0.7}>
                <Icon name="phone-outline" size={18} color={Colors.primary} />
                <Text style={styles.contactText} numberOfLines={1}>{message.telephone || 'Aucun téléphone'}</Text>
                <Icon name="open-in-new" size={16} color={Colors.textDim} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.contactRow} onPress={openEmail} activeOpacity={0.7}>
                <Icon name="email-outline" size={18} color={Colors.primary} />
                <Text style={styles.contactText} numberOfLines={1}>{message.email || 'Aucun email'}</Text>
                <Icon name="open-in-new" size={16} color={Colors.textDim} />
              </TouchableOpacity>
            </View>

            {!!bodyText && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Message</Text>
                <Text style={styles.paragraph}>{bodyText}</Text>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Détails</Text>
              <InfoRow icon="tag-outline" label="Type" value={getSiteMessageTypeLabel(message.type_demande)} />
              <InfoRow icon="web" label="Source" value={getSiteMessageSourceLabel(message.source)} />
              <InfoRow icon="calendar-outline" label="Reçu le" value={formatDate(message.date_envoi || message.created)} />
              <InfoRow icon="check-circle-outline" label="Statut" value={message.traite ? 'Traité' : 'Non traité'} />
            </View>

            <View style={styles.actions}>
              {hasReference && (
                <SafeButton mode="outlined" onPress={openReference}>
                  {message.reference_type === 'offre_emploi' ? "Voir l'offre concernée" : 'Voir le profil concerné'}
                </SafeButton>
              )}
              {message.traite ? (
                <SafeButton mode="outlined" onPress={handleToggleTraite} loading={busy} disabled={busy}>
                  Marquer comme non traité
                </SafeButton>
              ) : (
                <SafeButton onPress={handleToggleTraite} loading={busy} disabled={busy}>
                  Marquer comme traité
                </SafeButton>
              )}
              <SafeButton mode="outlined" onPress={handleDelete} loading={deleting} disabled={deleting} color={Colors.danger}>
                Supprimer le message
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
  notice: { marginBottom: Spacing.md },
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
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  avatarTraite: { backgroundColor: Colors.successDim },
  avatarInitials: { fontSize: 24, fontWeight: '800', color: Colors.primaryDark },
  heroTitle: { fontSize: 19, fontWeight: '800', color: Colors.text, textAlign: 'center' },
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
  badgeTraite: { color: Colors.successDark, backgroundColor: Colors.successDim },
  badgeNonTraite: { color: Colors.warningDark, backgroundColor: Colors.warningDim },
  heroDate: { fontSize: 11, color: Colors.textTertiary, marginTop: Spacing.sm },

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

  contactRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 8 },
  contactText: { flex: 1, fontSize: 13, color: Colors.text },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  infoIcon: { marginRight: Spacing.sm },
  infoLabel: { width: 90, fontSize: 12, color: Colors.textMuted },
  infoValue: { flex: 1, fontSize: 13, color: Colors.text, textAlign: 'right' },

  actions: { gap: Spacing.sm, marginTop: Spacing.lg },
});
