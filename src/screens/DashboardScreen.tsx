import React, { useCallback, useEffect, useState } from 'react';
import type { GlobalNavigationProp } from '../types/navigation';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
} from 'react-native';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getRegistreCounts,
  createFinContratAlertes,
  createCommissionDueAlertes,
  countCahierRappelsDue,
} from '../database/service';
import { Colors, Shadows, Radius } from '../theme';
import { getSetting, setSetting } from '../database/localSettings';
import { FORMATS_CONTRAT } from '../utils/constants';
import { countUnreadSiteMessages } from '../database/siteService';
import {
  getSiteMessageUnreadSnapshot,
  subscribeSiteMessageUnread,
} from '../utils/siteMessageAlerts';

// Génération auto des alertes une seule fois par session (au premier passage
// sur le Dashboard, donc à chaque ouverture de l'app).
let alertesAutoGenerees = false;

// ─── Thème unique (Warm Earth V5) ─────────────────────────────────
const M = { ...Colors, shadow: Shadows.card.shadowColor } as const;

// ─── Types ──────────────────────────────────────────────────────
interface DashboardScreenProps {
  user: { id: string; nom: string; prenom: string; username: string; role: string };
}

// ─── Composant : QuickAction (maquette V1) ──────────────────────
const QuickAction = ({
  icon,
  iconBg,
  iconColor,
  title,
  sub,
  badgeText,
  badgeBg,
  badgeColor,
  alertCount = 0,
  highlight,
  onPress,
}: {
  icon: string;
  iconBg: string;
  iconColor: string;
  title: string;
  sub: string;
  badgeText?: string;
  badgeBg?: string;
  badgeColor?: string;
  /** Rappels en retard (cahier) — pastille absolue en haut à droite. */
  alertCount?: number;
  /** Met la carte en avant (nouvelle fonctionnalité pas encore ouverte). */
  highlight?: boolean;
  onPress: () => void;
}) => {
  // Chromebook/large : 4 cartes par ligne au lieu de 2
  const { width } = useWindowDimensions();
  const cardStyle = width >= 900 ? styles.quickActionWide : undefined;
  return (
  <TouchableOpacity style={[styles.quickAction, cardStyle, highlight && styles.quickActionNew]} onPress={onPress} activeOpacity={0.7}>
    <View style={[styles.quickIcon, { backgroundColor: iconBg }]}>
      <Text style={[styles.quickIconText, { color: iconColor }]}>{icon}</Text>
    </View>
    <Text style={styles.quickTitle} numberOfLines={2}>{title}</Text>
    <Text style={styles.quickSub} numberOfLines={1}>{sub}</Text>
    {badgeText && badgeBg && badgeColor && (
      <View style={[styles.quickBadge, { backgroundColor: badgeBg }]}>
        <Text style={[styles.quickBadgeText, { color: badgeColor }]} numberOfLines={1}>{badgeText}</Text>
      </View>
    )}
    {/* Pastille de rappel en retard, absolue : ne doit pas pousser la carte
        (elle doit rester alignée avec les 4 autres de la grille). */}
    {alertCount > 0 && (
      <View style={styles.quickAlert}>
        <Icon name="bell-alert" size={11} color="#fff" />
        <Text style={styles.quickAlertText}>{alertCount}</Text>
      </View>
    )}
  </TouchableOpacity>
  );
};

// ─── Composant : DossierRow ─────────────────────────────────────
const DossierRow = ({
  icon,
  iconBg,
  iconColor,
  label,
  count,
  onPress,
}: {
  icon: string;
  iconBg: string;
  iconColor: string;
  label: string;
  count: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={styles.dossierRow} onPress={onPress} activeOpacity={0.7}>
    <View style={[styles.dossierRowIcon, { backgroundColor: iconBg }]}>
      <Icon name={icon as any} size={18} color={iconColor} />
    </View>
    <View style={styles.dossierRowInfo}>
      <Text style={styles.dossierRowLabel}>{label}</Text>
      <Text style={styles.dossierRowCount}>{count}</Text>
    </View>
    <Icon name="chevron-right" size={18} color={M.textDim} />
  </TouchableOpacity>
);

// ─── Screen ─────────────────────────────────────────────────────
export default function DashboardScreen({ user }: DashboardScreenProps) {
  const navigation = useNavigation<GlobalNavigationProp>();
  const insets = useSafeAreaInsets();
  const tabNavigation = navigation.getParent();
  const rootNavigation = tabNavigation?.getParent();
  const navigateTab = (screen: string, params?: any) => tabNavigation?.navigate(screen as any, params as any);
  const navigateRoot = (screen: string, params?: any) => rootNavigation?.navigate(screen as any, params as any);
  
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [registreCounts, setRegistreCounts] = useState({ fiches: 0, contrats: 0, employeurs: 0 });
  const [rappelsCahier, setRappelsCahier] = useState(0);
  const [showFormatModal, setShowFormatModal] = useState(false);
  // Carte « Publier » mise en avant tant que la fonctionnalité n'a jamais été ouverte.
  const [siteNew, setSiteNew] = useState(false);
  // Messages du site non traités (pastille sur la carte Publier).
  const [siteUnread, setSiteUnread] = useState(() => getSiteMessageUnreadSnapshot());

  useEffect(() => {
    let cancelled = false;
    getSetting('site_publier_seen')
      .then((v) => { if (!cancelled) setSiteNew(!v); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Arrivées de messages du site en direct (surveillance démarrée par AuthContext).
  useEffect(() => subscribeSiteMessageUnread((count) => setSiteUnread(count)), []);

  const openSite = () => {
    setSiteNew(false);
    setSetting('site_publier_seen', '1').catch(() => {});
    navigateRoot('Site');
  };

  const goNewContrat = (format: string) => {
    setShowFormatModal(false);
    navigateTab('EmployesStack', { screen: 'ContratDocument', params: { format_document: format } });
  };

  const loadData = useCallback(async () => {
      try {
        // PERF (05/10) : le registre n'a besoin que de TROIS NOMBRES. On ne
        // télécharge plus les 41 fiches + 28 employeurs + 22 contrats avec
        // leur `expand` (~91 ko et 3 tableaux en mémoire) pour en faire un
        // `.length` : getRegistreCounts() demande 3 lignes de 24 octets.
        const [counts, rappelsCahierData, siteUnreadData] = await Promise.all([
          getRegistreCounts(),
          countCahierRappelsDue(),
          countUnreadSiteMessages().catch(() => 0),
        ]);
        setRegistreCounts(counts);
        // Pastille de rappel : « rappel du jour ou dépassé », pas « rappel à
        // venir dans la semaine » — sinon le badge serait tout le temps rouge
        // et l'agent ne le regarderait plus. Le compte vient du serveur (COUNT),
        // pas d'un chargement complet du cahier.
        setRappelsCahier(rappelsCahierData || 0);
        setSiteUnread(siteUnreadData || 0);
      } catch (error) {
        console.error('Error loading dashboard data:', error);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    }, []);

  useEffect(() => {
    loadData();
    if (!alertesAutoGenerees) {
      alertesAutoGenerees = true;
      (async () => {
        try {
          await createFinContratAlertes();
          await createCommissionDueAlertes();
        } catch (e) {
          console.warn('[alertes-auto] génération impossible:', e);
        }
      })();
    }
  }, [loadData]);

  const onRefresh = useCallback(() => { setRefreshing(true); loadData(); }, [loadData]);

  const totalRegistre = registreCounts.fiches + registreCounts.contrats + registreCounts.employeurs;

  return (
    <>
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={M.primary} />}
    >
      {/* ── Header gradient orange (maquette V1) ── */}
      <View style={[styles.header, { paddingTop: insets.top + 50 }]}>
        {/* Cercles décoratifs */}
        <View style={styles.headerCircleTop} />
        <View style={styles.headerCircleBottom} />

        <View style={styles.headerInner}>
        <View style={styles.headerTop}>
          <View style={styles.brand}>
            <View style={styles.brandLogo}>
              <Text style={styles.brandText}>CR</Text>
            </View>
            <Text style={styles.brandName}>ChrisRoi Agence</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigateRoot('AlertesModal')} activeOpacity={0.7}>
              <Icon name="bell-outline" size={22} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigateRoot('JournalModal')} activeOpacity={0.7}>
              <Icon name="text-box-outline" size={22} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigateRoot('SettingsModal')} activeOpacity={0.7}>
              <Icon name="cog-outline" size={22} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.greeting}>Bonjour,</Text>
        <Text style={styles.userName}>{user.prenom} {user.nom}</Text>
        </View>
      </View>

      <View style={styles.content}>

        {/* ── Quick Actions (grille 2x2, maquette V1) ── */}
        <Text style={styles.sectionTitle}>Actions rapides</Text>
        <View style={styles.quickGrid}>
          <QuickAction
            icon="👤"
            iconBg="#fdebd8"
            iconColor="#c45a2a"
            title="Inscrire"
            sub="Nouvelle fiche"
            badgeText={registreCounts.fiches > 0 ? `${registreCounts.fiches} fiches` : undefined}
            badgeBg="#fdebd8"
            badgeColor="#c45a2a"
            onPress={() => navigateRoot('FicheInscriptionModal')}
          />
          <QuickAction
            icon="📄"
            iconBg="#e8f0dc"
            iconColor="#5a7c3a"
            title="Contrat"
            sub="Placement"
            badgeText={registreCounts.contrats > 0 ? `${registreCounts.contrats} actifs` : undefined}
            badgeBg="#e8f0dc"
            badgeColor="#5a7c3a"
            onPress={() => setShowFormatModal(true)}
          />
          <QuickAction
            icon="📸"
            iconBg="#faf3d1"
            iconColor="#b8860b"
            title="Scanner"
            sub="OCR / Photo"
            onPress={() => navigateRoot('Scan')}
          />
          <QuickAction
            icon="🏢"
            iconBg="#d8ecec"
            iconColor="#2a7a7a"
            title="Employeur"
            sub="Entreprise"
            badgeText={registreCounts.employeurs > 0 ? `${registreCounts.employeurs} inscrits` : undefined}
            badgeBg="#d8ecec"
            badgeColor="#2a7a7a"
            onPress={() => navigateTab('EmployesStack', { screen: 'EmployeurForm' })}
          />
          {/* Cahier : notes d'appels. 5e carte → sur téléphone elle passe
              seule sur une 2e ligne (largeur 48 %), sur large les 5 se
              répartissent en 4 + 1 centrée par flexWrap. */}
          <QuickAction
            icon="📓"
            iconBg="#f0e6f0"
            iconColor="#8b5a8b"
            title="Cahier"
            sub="Notes d'appels"
            alertCount={rappelsCahier}
            onPress={() => navigateRoot('CahierModal')}
          />
          {/* Publication sur le site public (offres + profils candidats). */}
          <QuickAction
            icon="🌐"
            iconBg="#e8eef7"
            iconColor="#0C1F3F"
            title="Publier"
            sub="Site web"
            highlight={siteNew}
            alertCount={siteUnread}
            badgeText={siteUnread === 0 && siteNew ? 'Nouveau' : undefined}
            badgeBg={Colors.primary}
            badgeColor="#fff"
            onPress={openSite}
          />
        </View>

        {/* ── Dossiers (carte unifiée, maquette V1) ── */}
        <Text style={styles.sectionTitle}>Dossiers</Text>
        <TouchableOpacity
          style={styles.dossierCard}
          onPress={() => navigateTab('EmployesStack', { screen: 'EmployesList' })}
          activeOpacity={0.7}
        >
          <View style={styles.dossierIcon}>
            <Text style={styles.dossierIconText}>📁</Text>
          </View>
          <View style={styles.dossierText}>
            <Text style={styles.dossierName}>Tous les dossiers</Text>
            <Text style={styles.dossierSub}>{totalRegistre} dossier{totalRegistre !== 1 ? 's' : ''} actif{totalRegistre !== 1 ? 's' : ''}</Text>
          </View>
          <Icon name="chevron-right" size={20} color={M.textDim} />
        </TouchableOpacity>

        {totalRegistre === 0 && !loading && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📁</Text>
            <Text style={styles.emptyTitle}>Aucun dossier</Text>
            <Text style={styles.emptyText}>Ajoutez des candidats, contrats ou employeurs pour commencer.</Text>
          </View>
        )}
      </View>
    </ScrollView>

    {/* ── Modal choix du format de contrat ── */}
    <Modal visible={showFormatModal} transparent animationType="fade" onRequestClose={() => setShowFormatModal(false)}>
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowFormatModal(false)}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Nouveau contrat</Text>
          <Text style={styles.modalSub}>Quel format créer ? (définitif)</Text>
          {FORMATS_CONTRAT.map((f) => (
            <TouchableOpacity
              key={f.value}
              style={[styles.formatOption, f.value === 'agence' ? styles.formatOptionAgence : styles.formatOptionPrestation]}
              onPress={() => goNewContrat(f.value)}
              activeOpacity={0.7}
            >
              <Text style={styles.formatIcon}>{f.value === 'agence' ? '📋' : '📄'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.formatLabel}>{f.label}</Text>
                <Text style={styles.formatDesc}>
                  {f.value === 'agence' ? 'Recto-verso Employé / Employeur' : 'Prestation de service — 10 articles'}
                </Text>
              </View>
              <Icon name="chevron-right" size={20} color={M.textDim} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.modalCancel} onPress={() => setShowFormatModal(false)} activeOpacity={0.7}>
            <Text style={styles.modalCancelText}>Annuler</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
    </>
  );
}

// ─── Styles ─────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf8f3' },

  // ── Header gradient orange (V1) ──
  header: {
    backgroundColor: '#c45a2a',
    paddingHorizontal: 24,
    paddingBottom: 24,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    position: 'relative',
    overflow: 'hidden',
  },
  headerCircleTop: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  headerCircleBottom: {
    position: 'absolute',
    bottom: 20,
    left: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  headerInner: { width: '100%', maxWidth: 1100, alignSelf: 'center' },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    position: 'relative',
    zIndex: 1,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLogo: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: { fontSize: 16, fontWeight: '800', color: '#fff' },
  brandName: { fontSize: 19, fontWeight: '700', color: '#fff' },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  greeting: { fontSize: 14, color: 'rgba(255,255,255,0.75)', fontStyle: 'italic' },
  userName: { fontSize: 24, fontWeight: '700', color: '#fff', marginTop: 2, letterSpacing: -0.3 },

  // ── Contenu (centré, largeur contenue sur grand écran) ──
  content: { padding: 20, paddingBottom: 40, width: '100%', maxWidth: 1100, alignSelf: 'center' },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8a7d72',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 20,
    marginBottom: 12,
    marginLeft: 4,
  },

  // ── Quick Actions (grille 2x2, V1) ──
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickAction: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#eedec9',
    shadowColor: 'rgba(61,53,48,0.04)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  // Chromebook/large : 4 cartes par ligne
  quickActionWide: { width: '23.5%' },
  // Mise en avant « nouvelle fonctionnalité » (maquette v2 : carte surlignée).
  quickActionNew: {
    borderWidth: 2,
    borderColor: Colors.primary,
    shadowColor: 'rgba(196,90,42,0.18)',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 4,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  quickIconText: { fontSize: 22 },
  quickTitle: { fontSize: 14, fontWeight: '700', color: '#3d3530' },
  quickSub: { fontSize: 11, color: '#b8a99e', marginTop: 2 },
  quickBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    // Pilule comme tous les autres badges (StatusBadge, modalEventBadge,
    // userRoleBadge). borderRadius 8 sur un texte de 10 px de haut rendait un
    // rectangle, et ca eliminait la ligne de base commune a toute la carte :
    // d ou l aspect « casse ». flexShrink + maxWidth empechent le texte de
    // déborder sur une carte a 48 % (ou 23,5 % en large) du contenu.
    borderRadius: Radius.pill,
    marginTop: 8,
    flexShrink: 1,
    maxWidth: '100%',
  },
  quickBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    flexShrink: 1,
  },
  // Pastille de rappel : absolue pour ne pas déformer la hauteur de la carte
  // (elle doit rester alignée avec les autres de la même ligne).
  quickAlert: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#b85454',
    borderRadius: Radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  quickAlertText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  // ── Dossier Card (V1) ──
  dossierCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#eedec9',
    shadowColor: 'rgba(61,53,48,0.04)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
    paddingHorizontal: 18,
    paddingVertical: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dossierIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#e8f0dc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dossierIconText: { fontSize: 22 },
  dossierText: { flex: 1 },
  dossierName: { fontSize: 17, fontWeight: '800', color: '#3d3530' },
  dossierSub: { fontSize: 12, color: '#5a7c3a', fontWeight: '600' },
  dossierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  dossierRowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  dossierRowInfo: { flex: 1 },
  dossierRowLabel: { fontSize: 15, fontWeight: '600', color: '#3d3530' },
  dossierRowCount: { fontSize: 12, color: '#b8a99e' },
  dossierDivider: { height: 1, backgroundColor: '#f5ebe0', marginHorizontal: 18 },

  // ── Empty state ──
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 20 },
  emptyIcon: { fontSize: 56, marginBottom: 16, opacity: 0.3 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#8a7d72', marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#b8a99e', textAlign: 'center', lineHeight: 20 },

  // ── Modal choix format contrat ──
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32,
  },
  modalCard: {
    width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 20, padding: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 8,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#3d3530', textAlign: 'center' },
  modalSub: { fontSize: 12, color: '#b8a99e', textAlign: 'center', marginTop: 4, marginBottom: 14 },
  formatOption: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10,
  },
  formatOptionPrestation: { borderColor: '#0C1F3F', backgroundColor: '#E8EEF7' },
  formatOptionAgence: { borderColor: '#c9a227', backgroundColor: '#FDF3E3' },
  formatIcon: { fontSize: 26 },
  formatLabel: { fontSize: 15, fontWeight: '800', color: '#3d3530' },
  formatDesc: { fontSize: 11, color: '#8a7d72', marginTop: 2 },
  modalCancel: { alignItems: 'center', paddingVertical: 8, marginTop: 2 },
  modalCancelText: { fontSize: 14, fontWeight: '600', color: '#b8a99e' },
});
