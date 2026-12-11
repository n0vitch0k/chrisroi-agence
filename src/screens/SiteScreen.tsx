// ─── Publication site : hub ────────────────────────────────────────────────
// Liste les offres d'emploi et profils candidats publiés sur
// chrisroiagence.com (PocketBase api), avec création / édition / suppression.
// La lecture est publique ; l'écriture demande une session (carte de connexion).
//
// UX : bandeau de contexte (site public + compteurs), onglets avec icônes,
// en-tête de liste avec bouton de création visible, états vides actionnables.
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
  Linking,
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
  SITE_PUBLIC_URL,
  getSiteAuthLabel,
  isSiteAuthenticated,
  siteLogout,
} from '../database/sitePocketBase';
import {
  countUnreadSiteMessages,
  getSiteFileUrl,
  getSiteMessageTypeLabel,
  listSiteMessages,
  listSiteOffres,
  listSiteProfils,
  siteMessageHtmlToText,
  type SiteMessage,
  type SiteOffre,
  type SiteProfil,
} from '../database/siteService';

type Props = NativeStackScreenProps<RootStackParamList, 'Site'>;
type TabKey = 'offres' | 'profils' | 'messages';

const TAB_META: Record<TabKey, { label: string; icon: string }> = {
  offres: { label: 'Offres', icon: 'briefcase-outline' },
  profils: { label: 'Profils', icon: 'account-group-outline' },
  messages: { label: 'Messages', icon: 'email-outline' },
};

const plural = (count: number, one: string, many: string) =>
  `${count} ${count > 1 ? many : one}`;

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

// ─── Ligne message ──────────────────────────────────────────
function MessageRow({ message, onPress }: { message: SiteMessage; onPress: () => void }) {
  const initials = `${message.prenom?.charAt(0) || ''}${message.nom?.charAt(0) || ''}`.toUpperCase();
  const excerpt = siteMessageHtmlToText(message.message);
  return (
    <TouchableOpacity
      style={[styles.item, !message.traite && styles.itemUnread]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.avatar, message.traite && styles.avatarTraite]}>
        <Text style={[styles.avatarInitials, message.traite && styles.avatarInitialsTraite]}>
          {initials || '?'}
        </Text>
      </View>
      <View style={styles.itemBody}>
        <Text style={styles.itemTitle} numberOfLines={1}>
          {`${message.prenom || ''} ${message.nom || ''}`.trim() || '(sans nom)'}
        </Text>
        <Text style={styles.itemSub} numberOfLines={2}>{excerpt || '(message vide)'}</Text>
        <View style={styles.itemMeta}>
          <Text style={styles.metaPill}>{getSiteMessageTypeLabel(message.type_demande)}</Text>
          {message.traite ? (
            <Text style={[styles.metaPill, styles.metaPillTraite]}>Traité</Text>
          ) : (
            <Text style={[styles.metaPill, styles.metaPillNonTraite]}>Non traité</Text>
          )}
          <Text style={styles.metaDate}>{formatDate(message.date_envoi || message.created)}</Text>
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
  const [messages, setMessages] = useState<SiteMessage[]>([]);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totals, setTotals] = useState({ offres: 0, profils: 0 });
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
        setTotals((prev) => ({ ...prev, offres: res.totalItems }));
      } else if (tab === 'profils') {
        const res = await listSiteProfils(1, 50, debouncedSearch);
        setProfils(res.items);
        setTotals((prev) => ({ ...prev, profils: res.totalItems }));
      } else {
        const res = await listSiteMessages(1, 50, debouncedSearch, onlyUnread);
        setMessages(res.items);
      }
    } catch (e: any) {
      setError(e?.message || 'Impossible de charger les publications du site.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    // Badge « Messages » : compteur des non traités, quel que soit l'onglet visible.
    if (authed) {
      countUnreadSiteMessages()
        .then(setUnreadCount)
        .catch(() => {});
    }
  }, [tab, debouncedSearch, onlyUnread, authed]);

  // Compteurs du bandeau : chargés à chaque retour sur l'écran (publication,
  // modification ou suppression faite ailleurs).
  const loadTotals = useCallback(async () => {
    const [offresRes, profilsRes] = await Promise.allSettled([
      listSiteOffres(1, 1),
      listSiteProfils(1, 1),
    ]);
    setTotals({
      offres: offresRes.status === 'fulfilled' ? offresRes.value.totalItems : 0,
      profils: profilsRes.status === 'fulfilled' ? profilsRes.value.totalItems : 0,
    });
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useFocusEffect(useCallback(() => { void loadTotals(); }, [loadTotals]));

  useEffect(() => {
    if (!authed) setUnreadCount(0);
  }, [authed]);

  const onRefresh = () => { setRefreshing(true); void load(false); void loadTotals(); };

  const openForm = () => {
    if (tab === 'offres') navigation.navigate('SiteOffreForm');
    else if (tab === 'profils') navigation.navigate('SiteProfilForm');
  };

  const openSite = () => {
    Linking.openURL(SITE_PUBLIC_URL).catch(() => {});
  };

  const listTitle =
    tab === 'offres' ? "Offres d'emploi" : tab === 'profils' ? 'Profils candidats' : 'Messages du site';
  const listSub = debouncedSearch
    ? `Résultats pour « ${debouncedSearch} »`
    : tab === 'offres'
      ? `${plural(totals.offres, 'offre en ligne', 'offres en ligne')}`
      : tab === 'profils'
        ? `${plural(totals.profils, 'profil en ligne', 'profils en ligne')}`
        : `${plural(unreadCount, 'message non traité', 'messages non traités')}`;

  const tabs: TabKey[] = ['offres', 'profils', 'messages'];
  const tabCount: Record<TabKey, number> = {
    offres: totals.offres,
    profils: totals.profils,
    messages: unreadCount,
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
        {/* ── Contexte : site public + compteurs ── */}
        <View style={styles.siteCard}>
          <View style={styles.siteTop}>
            <View style={styles.siteIcon}>
              <Icon name="web" size={21} color={Colors.primary} />
            </View>
            <View style={styles.siteTextWrap}>
              <Text style={styles.siteTitle}>chrisroiagence.com</Text>
              <View style={styles.siteSubRow}>
                <View style={styles.liveDot} />
                <Text style={styles.siteSub}>Site public · publication immédiate</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.openSiteBtn}
              onPress={openSite}
              activeOpacity={0.7}
              accessibilityLabel="Ouvrir le site public"
            >
              <Icon name="open-in-new" size={14} color={Colors.primary} />
              <Text style={styles.openSiteText}>Ouvrir</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.siteDivider} />

          <View style={styles.statsRow}>
            {tabs.map((key) => {
              const active = tab === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.stat, active && styles.statActive]}
                  onPress={() => setTab(key)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.statValue, active && styles.statValueActive]}>
                    {tabCount[key]}
                  </Text>
                  <Text style={[styles.statLabel, active && styles.statLabelActive]}>
                    {key === 'offres' ? 'Offres' : key === 'profils' ? 'Profils' : 'À traiter'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {!authed && (
          <>
            <SiteAuthCard onAuthenticated={() => setAuthTick((t) => t + 1)} />
            <Text style={styles.authHint}>
              La publication fonctionne sans compte ; la modification et la suppression demandent une connexion.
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

        {/* ── Onglets Offres / Profils / Messages ── */}
        <View style={styles.tabs}>
          {tabs.map((key) => {
            const active = tab === key;
            const count = tabCount[key];
            return (
              <TouchableOpacity
                key={key}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setTab(key)}
                activeOpacity={0.8}
              >
                <Icon
                  name={TAB_META[key].icon as any}
                  size={15}
                  color={active ? Colors.primary : Colors.textMuted}
                />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {TAB_META[key].label}
                </Text>
                {count > 0 && (
                  <View style={[styles.tabCount, active && styles.tabCountActive]}>
                    <Text style={[styles.tabCountText, active && styles.tabCountTextActive]}>
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <TextInput
          mode="outlined"
          value={search}
          onChangeText={setSearch}
          placeholder={tab === 'offres' ? 'Rechercher une offre…' : tab === 'profils' ? 'Rechercher un profil…' : 'Rechercher un message…'}
          left={<TextInput.Icon icon="magnify" />}
          right={search ? <TextInput.Icon icon="close" onPress={() => setSearch('')} /> : undefined}
          style={styles.search}
          outlineStyle={styles.searchOutline}
          theme={{ colors: { primary: Colors.primary, outline: Colors.border, onSurfaceVariant: Colors.textTertiary } }}
        />

        {tab === 'messages' && (
          <TouchableOpacity
            style={[styles.filterChip, onlyUnread && styles.filterChipActive]}
            onPress={() => setOnlyUnread((v) => !v)}
            activeOpacity={0.8}
          >
            <Icon name={onlyUnread ? 'check-circle' : 'circle-outline'} size={15} color={onlyUnread ? Colors.primaryDark : Colors.textMuted} />
            <Text style={[styles.filterChipText, onlyUnread && styles.filterChipTextActive]}>
              Non traités uniquement
            </Text>
          </TouchableOpacity>
        )}

        {/* ── En-tête de section + action ── */}
        <View style={styles.listHead}>
          <View style={styles.listHeadText}>
            <Text style={styles.listTitle}>{listTitle}</Text>
            <Text style={styles.listSub}>{listSub}</Text>
          </View>
          {tab !== 'messages' && (
            <TouchableOpacity style={styles.newBtn} onPress={openForm} activeOpacity={0.8}>
              <Icon name="plus" size={17} color="#fff" />
              <Text style={styles.newBtnText}>
                {tab === 'offres' ? 'Nouvelle offre' : 'Nouveau profil'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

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
                {debouncedSearch
                  ? 'Aucun résultat pour cette recherche.'
                  : 'Publiez la première offre depuis l\u2019APK.'}
              </Text>
              {!debouncedSearch && (
                <TouchableOpacity style={styles.emptyCta} onPress={openForm} activeOpacity={0.8}>
                  <Icon name="plus" size={17} color="#fff" />
                  <Text style={styles.emptyCtaText}>Publier la première offre</Text>
                </TouchableOpacity>
              )}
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
        ) : tab === 'profils' ? (
          profils.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>👤</Text>
              <Text style={styles.emptyTitle}>Aucun profil</Text>
              <Text style={styles.emptyText}>
                {debouncedSearch
                  ? 'Aucun résultat pour cette recherche.'
                  : 'Publiez le premier profil candidat depuis l\u2019APK.'}
              </Text>
              {!debouncedSearch && (
                <TouchableOpacity style={styles.emptyCta} onPress={openForm} activeOpacity={0.8}>
                  <Icon name="plus" size={17} color="#fff" />
                  <Text style={styles.emptyCtaText}>Publier le premier profil</Text>
                </TouchableOpacity>
              )}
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
        ) : messages.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>✉️</Text>
            <Text style={styles.emptyTitle}>Aucun message</Text>
            <Text style={styles.emptyText}>
              {debouncedSearch || onlyUnread
                ? 'Aucun résultat pour ce filtre.'
                : 'Les messages envoyés depuis le site apparaîtront ici.'}
            </Text>
          </View>
        ) : (
          messages.map((m) => (
            <MessageRow
              key={m.id}
              message={m}
              onPress={() => navigation.navigate('SiteMessageDetail', { id: m.id })}
            />
          ))
        )}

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

  // Contexte site
  siteCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    padding: Spacing.md,
    ...Shadows.card,
  },
  siteTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  siteIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  siteTextWrap: { flex: 1 },
  siteTitle: { fontSize: 15, fontWeight: '800', color: Colors.text },
  siteSubRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.success },
  siteSub: { fontSize: 11, color: Colors.textMuted },
  openSiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryDim,
  },
  openSiteText: { fontSize: 11, fontWeight: '700', color: Colors.primaryDark },
  siteDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.separator,
    marginVertical: Spacing.sm,
  },
  statsRow: { flexDirection: 'row', gap: 6 },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  statActive: { backgroundColor: Colors.primaryDim, borderColor: Colors.primaryFaded },
  statValue: { fontSize: 18, fontWeight: '800', color: Colors.text },
  statValueActive: { color: Colors.primaryDark },
  statLabel: { fontSize: 10, fontWeight: '600', color: Colors.textMuted, marginTop: 1 },
  statLabelActive: { color: Colors.primaryDark },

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
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  tabActive: { backgroundColor: Colors.surface, ...Shadows.soft },
  tabText: { fontSize: 12, fontWeight: '600', color: Colors.textMuted },
  tabTextActive: { color: Colors.primary },
  tabCount: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Colors.borderSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountActive: { backgroundColor: Colors.primaryDim },
  tabCountText: { fontSize: 9, fontWeight: '800', color: Colors.textMuted },
  tabCountTextActive: { color: Colors.primaryDark },

  search: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    fontSize: 14,
  },
  searchOutline: { borderRadius: Radius.md, borderWidth: 1 },

  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
  },
  filterChipActive: { backgroundColor: Colors.primaryDim, borderColor: Colors.primaryFaded },
  filterChipText: { fontSize: 12, fontWeight: '600', color: Colors.textMuted },
  filterChipTextActive: { color: Colors.primaryDark },

  listHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  listHeadText: { flex: 1 },
  listTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  listSub: { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  newBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },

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
  itemUnread: { borderColor: Colors.primaryFaded },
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
  metaPillTraite: { color: Colors.successDark, backgroundColor: Colors.successDim },
  metaPillNonTraite: { color: Colors.warningDark, backgroundColor: Colors.warningDim },
  metaDate: { fontSize: 10, color: Colors.textTertiary },

  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.surfaceAlt },
  avatarPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  avatarTraite: { backgroundColor: Colors.successDim },
  avatarInitialsTraite: { color: Colors.successDark },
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
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
  },
  emptyCtaText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  retryBtn: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryDim,
  },
  retryText: { fontSize: 13, fontWeight: '700', color: Colors.primaryDark },
});
