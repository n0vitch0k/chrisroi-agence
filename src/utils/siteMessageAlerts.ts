// ─── Surveillance d'arrivée des messages du site ──────────────────────────
// Le site public reçoit des messages (contact_messages) que l'agence doit
// voir vite : pendant que l'app est ouverte, on interroge le PocketBase du
// site toutes les 45 s (et au retour au premier plan). Dès qu'un message
// non traité apparaît, on émet le nouveau compteur (badge Dashboard/onglet)
// et une notification locale immédiate.
// NB : app complètement fermée, ce mécanisme ne tourne pas — le push distant
// (relais serveur + token de l'appareil) est un chantier séparé.
import { AppState } from 'react-native';
import {
  getSiteMessageTypeLabel,
  listUnreadSiteMessages,
} from '../database/siteService';

const POLL_MS = 45000;
const CHANNEL_ID = 'site-messages';

type UnreadListener = (count: number) => void;

const listeners = new Set<UnreadListener>();
let timer: ReturnType<typeof setInterval> | null = null;
let appStateSub: { remove: () => void } | null = null;
let checking = false;
let knownUnreadIds: Set<string> | null = null;
let lastUnreadCount = 0;

export const getSiteMessageUnreadSnapshot = (): number => lastUnreadCount;

export const subscribeSiteMessageUnread = (cb: UnreadListener): (() => void) => {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
};

const emitCount = (count: number): void => {
  lastUnreadCount = count;
  listeners.forEach((cb) => {
    try { cb(count); } catch { /* un abonné cassé ne bloque pas les autres */ }
  });
};

async function chargerModule(): Promise<any | null> {
  try {
    const mod: any = await import('expo-notifications');
    return mod?.default ?? mod;
  } catch {
    return null;
  }
}

async function assurerCanalEtPermission(): Promise<boolean> {
  const Notifications = await chargerModule();
  if (!Notifications) return false;
  try {
    await Notifications.setNotificationChannelAsync?.(CHANNEL_ID, {
      name: 'Messages du site',
      importance: Notifications.AndroidImportance?.HIGH ?? 4,
    });
  } catch { /* canal déjà créé ou plateforme web */ }
  try {
    const existing = await Notifications.getPermissionsAsync?.();
    if (existing?.status === 'granted' || existing?.status === 'provisional') return true;
    const req = await Notifications.requestPermissionsAsync?.();
    return req?.status === 'granted' || req?.status === 'provisional';
  } catch {
    return false;
  }
}

async function notifierArrivee(nouveauxIds: string[], nomExpediteur: string, typeLabel: string): Promise<void> {
  const Notifications = await chargerModule();
  if (!Notifications?.scheduleNotificationAsync) return;
  try {
    Notifications.setNotificationHandler?.({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    const body = nouveauxIds.length > 1
      ? `${nouveauxIds.length} nouveaux messages non traités sur le site.`
      : `De ${nomExpediteur} (${typeLabel})`;
    await Notifications.scheduleNotificationAsync({
      identifier: `site_message_${nouveauxIds[0]}`,
      content: {
        title: nouveauxIds.length > 1 ? 'Nouveaux messages du site' : 'Nouveau message du site',
        body,
        data: { screen: 'Site', messageIds: nouveauxIds },
      },
      trigger: null,
    });
  } catch { /* notification locale indisponible : le badge reste à jour */ }
}

async function poll(): Promise<void> {
  if (checking) return;
  if (AppState.currentState !== 'active') return;
  checking = true;
  try {
    const unread = await listUnreadSiteMessages(50);
    const ids = unread.map((m) => m.id);
    emitCount(ids.length);

    if (knownUnreadIds !== null) {
      const nouveaux = unread.filter((m) => !knownUnreadIds!.has(m.id));
      if (nouveaux.length > 0) {
        const premier = nouveaux[0];
        const nom = `${premier.prenom || ''} ${premier.nom || ''}`.trim() || 'un visiteur du site';
        // On marque les ids comme connus AVANT de notifier : pas de doublon si l'envoi échoue.
        knownUnreadIds = new Set(ids);
        void notifierArrivee(
          nouveaux.map((m) => m.id),
          nom,
          getSiteMessageTypeLabel(premier.type_demande),
        );
        return;
      }
    }
    knownUnreadIds = new Set(ids);
  } catch {
    // Hors-ligne, session site en cours de reconnexion… : on réessaiera au prochain cycle.
  } finally {
    checking = false;
  }
}

/** Démarre la surveillance (idempotent). Appelée quand l'utilisateur est connecté à l'APK. */
export const startSiteMessageWatcher = (): void => {
  if (timer) return;
  void assurerCanalEtPermission();
  void poll();
  timer = setInterval(() => { void poll(); }, POLL_MS);
  appStateSub = AppState.addEventListener('change', (next) => {
    if (next === 'active') void poll();
  }) as unknown as { remove: () => void };
};

/** Arrête la surveillance et remet la base de comparaison à zéro (pas d'alerte fantôme au prochain démarrage). */
export const stopSiteMessageWatcher = (): void => {
  if (timer) { clearInterval(timer); timer = null; }
  appStateSub?.remove?.();
  appStateSub = null;
  knownUnreadIds = null;
};
