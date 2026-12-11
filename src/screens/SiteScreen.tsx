// ─── Publication site : hub ────────────────────────────────────────────────
// Liste les offres d'emploi et profils candidats publiés sur
// chrisroiagence.com (PocketBase api), avec création / édition / suppression.
// La lecture est publique ; l'écriture demande une session (carte de connexion).
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { TextInput } from 'react-native-paper';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import AppHeader from '../components/AppHeader';
import SiteAuthCard from '../components/SiteAuthCard';
import { Colors, Spacing, Radius, Shadows } from '../theme';
import { formatDate, formatMoney } from '../utils/constants';
import type { RootStackParamList } from '../types/navigation';
import {
  getSiteAuthLabel,
  isSiteAuthenticated,
  siteLogout,
} from '../database/sitePocketBase';
import {
  getSiteFileUrl,
  listSiteOffres,
  listSiteProfils,
  type SiteOffre,
  type SiteProfil,
} from '../database/siteService';

type Props = NativeStackScreenProps<RootStackParamList, 'Site'>;
type TabKey = 'offres' | 'profils';

// ─── Ligne offre ────────────────────────────────────────────
function OffreRow({ offre, onPress }: { offre: SiteOffre; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.item} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.itemIcon}>
        <Icon name="briefcase-outline" size={20} color={Colors.primary} />
      </View>
      <View style={styles.itemBody}>
        <Text style={styles.itemTitle} numberOfLines={1}>{offre.titre || '(sans titre)'}</Text>
        <Text style={styles.itemSub} numberOfLines={1}>
          {[offre.metier, offre.lieu].filter(Boolean).join(' • ') || "Offre d'emploi"}
        </Text>
        <View style={styles.itemMeta}>
          {offre.salaire > 0 && <Text style={styles.metaPill}>{formatMoney(offre.salaire)}</Text>}
          {!!offre.type_contrat && <Text style={styles.metaPill}>{offre.type_contrat}</Text>}
          <Text style={styles.metaDate}>{formatDate(offre.date_publication || offre.created)}</Text>
        </View>
      </View>
      <Icon name="chevron-right" size={20} color={Colors.textDim} />
    </TouchableOpacity>
  );
}

// ─── Ligne profil ───────────────────────────────────────────
function ProfilRow({ profil, onPress }: { profil: SiteProfil; onPress: () => void }) {
  const [imgError, setImgError] = useState(false);
  const photoUrl = getSiteFileUrl('profils_candidats', profil.id, profil.photo, '100x100');
  const initials = `${profil.prenom?.charAt(0) || ''}${profil.nom?.charAt(0) || ''}`.toUpperCase();
  return (
    <TouchableOpacity style={styles.item} onPress={onPress} activeOpacity={0.7}>
      {photoUrl && !imgError ? (
        <Image source={{ uri: photoUrl }} style={styles.avatar} onError={() => setImgError(true)} />
      ) : (
        <View style={[styles.avatar, styles.avatarPlaceholder]}>
          <Text style={styles.avatarInitials}>{initials || '?'}</Text>
        </View>
      )}
      <View style={styles.itemBody}>
        <Text style={styles.itemTitle} numberOfLines={1}>
          {`${profil.prenom || ''} ${profil.nom || ''}`.trim() || '(sans nom)'}
        </Text>
        <Text style={styles.itemSub} numberOfLines={1}>
          {[profil.poste_recherche, profil.zone_de_residence].filter(Boolean).join(' • ') || 'Profil candidat'}
        </Text>
        <View style={styles.itemMeta}>
          {profil.age > 0 && <Text style={styles.metaPill}>{profil.age} ans</Text>}
          {profil.salaire_souhaite > 0 && <Text style={styles.metaPill}>{formatMoney(profil.salaire_souhaite)}</Text>}
          <Text style={styles.metaDate}>{formatDate(profil.created)}</Text>
        </View>
      </View>
      <Icon name="chevron-right" size={20} color={Colors.textDim} />
    </TouchableOpacity>
  );
}

// ─── Écran ─────────────────────────────────────────────────
export default function SiteScreen({ navigation }: Props) {
  const [tab, setTab] = useState<TabKey>('offres');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [offres, setOffres] = useState<SiteOffre[]>([]);
  const [profils, setProfils] = useState<SiteProfil[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, setAuthTick] = useState(0);

  const authed = isSiteAuthenticated();

  // Recherche différée pour ne pas interroger le serveur à chaque frappe.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      if (tab === 'offres') {
        const res = await listSiteOffres(1, 50, debouncedSearch);
        setOffres(res.items);
      } else {
        const res = await listSiteProfils(1, 50, debouncedSearch);
        setProfils(res.items);
      }
    } catch (e: any) {
      setError(e?.message || 'Impossible de charger les publications du site.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab, debouncedSearch]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const onRefresh = () => { setRefreshing(true); void load(false); };

  const openForm = () => {
    if (tab === 'offres') navigation.navigate('SiteOffreForm');
    else navigation.navigate('SiteProfilForm');
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Publication site"
        subtitle="chrisroiagence.com"
        right={authed ? (
          <TouchableOpacity
            hitSlop={10}
            onPress={() => { siteLogout(); setAuthTick((t) => t + 1); }}
            accessibilityLabel="Se déconnecter du site"
          >
            <Icon name="logout" size={21} color={Colors.primary} />
          </TouchableOpacity>
        ) : undefined}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
        keyboardShouldPersistTaps="handled"
      >
        {!authed && (
          <>
            <SiteAuthCard onAuthenticated={() => setAuthTick((t) => t + 1)} />
            <Text style={styles.authHint}>
              Connexion facultative : le site accepte actuellement la publication sans compte.
            </Text>
          </>
        )}

        {authed && (
          <View style={styles.connectedCard}>
            <Icon name="check-circle" size={18} color={Colors.success} />
            <Text style={styles.connectedText} numberOfLines={1}>
              Connecté{getSiteAuthLabel() ? ` : ${getSiteAuthLabel()}` : ''}
            </Text>
          </View>
        )}

        {/* ── Onglets Offres / Profils ── */}
        <View style={styles.tabs}>
          {(['offres', 'profils'] as TabKey[]).map((key) => (
            <TouchableOpacity
              key={key}
              style={[styles.tab, tab === key && styles.tabActive]}
              onPress={() => setTab(key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
                {key === 'offres' ? 'Offres' : 'Profils candidats'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          mode="outlined"
          value={search}
          onChangeText={setSearch}
          placeholder={tab === 'offres' ? 'Rechercher une offre…' : 'Rechercher un profil…'}
          left={<TextInput.Icon icon="magnify" />}
          right={search ? <TextInput.Icon icon="close" onPress={() => setSearch('')} /> : undefined}
          style={styles.search}
          outlineStyle={styles.searchOutline}
          theme={{ colors: { primary: Colors.primary, outline: Colors.border, onSurfaceVariant: Colors.textTertiary } }}
        />

        {loading ? (
          <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
        ) : error ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Chargement impossible</Text>
            <Text style={styles.emptyText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
              <Text style={styles.retryText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        ) : tab === 'offres' ? (
          offres.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>💼</Text>
              <Text style={styles.emptyTitle}>Aucune offre</Text>
              <Text style={styles.emptyText}>
                {debouncedSearch ? 'Aucun résultat pour cette recherche.' : 'Publiez la première offre depuis l\u2019APK.'}
              </Text>
            </View>
          ) : (
            offres.map((o) => (
              <OffreRow
                key={o.id}
                offre={o}
                onPress={() => navigation.navigate('SiteOffreDetail', { id: o.id })}
              />
            ))
          )
        ) : (
          profils.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>👤</Text>
              <Text style={styles.emptyTitle}>Aucun profil</Text>
              <Text style={styles.emptyText}>
                {debouncedSearch ? 'Aucun résultat pour cette recherche.' : 'Publiez le premier profil candidat depuis l\u2019APK.'}
              </Text>
            </View>
          ) : (
            profils.map((p) => (
              <ProfilRow
                key={p.id}
                profil={p}
                onPress={() => navigation.navigate('SiteProfilDetail', { id: p.id })}
              />
            ))
          )
        )}

        <TouchableOpacity style={styles.addBtn} onPress={openForm} activeOpacity={0.8}>
          <Icon name="plus" size={20} color="#fff" />
          <Text style={styles.addBtnText}>
            {tab === 'offres' ? 'Nouvelle offre' : 'Nouveau profil'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 20 },

  connectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successLight,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  connectedText: { flex: 1, fontSize: 13, fontWeight: '600', color: Colors.successDark },
  authHint: {
    fontSize: 11,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
  },

  tabs: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.pill,
    padding: 4,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: Radius.pill },
  tabActive: { backgroundColor: Colors.surface, ...Shadows.soft },
  tabText: { fontSize: 13, fontWeight: '600', color: Colors.textMuted },
  tabTextActive: { color: Colors.primary },

  search: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    fontSize: 14,
  },
  searchOutline: { borderRadius: Radius.md, borderWidth: 1 },

  loader: { marginTop: Spacing.xxl },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    ...Shadows.soft,
  },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: { flex: 1 },
  itemTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  itemSub: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  itemMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  metaPill: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.primaryDark,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  metaDate: { fontSize: 10, color: Colors.textTertiary },

  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.surfaceAlt },
  avatarPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { fontSize: 15, fontWeight: '800', color: Colors.primary },

  emptyBox: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
  },
  emptyIcon: { fontSize: 40, marginBottom: Spacing.sm, opacity: 0.5 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textMuted, marginBottom: 4 },
  emptyText: { fontSize: 13, color: Colors.textTertiary, textAlign: 'center', lineHeight: 18 },
  retryBtn: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryDim,
  },
  retryText: { fontSize: 13, fontWeight: '700', color: Colors.primaryDark },

  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
  },
  addBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
