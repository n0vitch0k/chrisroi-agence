// ─── Client PocketBase dédié au site public chrisroiagence.com ────────────
// Instance SÉPARÉE de celle de l'APK (src/database/pocketbase.ts) :
//   - URL différente (api.chrisroiagence.com vs pb2.chrisroiagence.com)
//   - auth différente (collection `admins` du site)
//   - stockage du token sur une clé dédiée, pour ne jamais écraser la
//     session de l'APK quand les deux tournent sur la même origine web.
import PocketBase, { LocalAuthStore } from 'pocketbase';

export const SITE_PB_URL = 'https://api.chrisroiagence.com';
export const SITE_PUBLIC_URL = 'https://chrisroiagence.com';

const SITE_AUTH_STORAGE_KEY = 'chrisroi_site_auth_v1';

// ─── Connexion automatique en arrière-plan (config interne APK) ───────────
// Compte DÉDIÉ à l'APK dans la collection `admins` du site (rôle « admin »,
// PAS le compte superadmin principal) : il sert uniquement à ouvrir une
// session site automatiquement, sans saisie, à l'ouverture de l'écran
// Publication. Il peut être révoqué/mot de passe changé à tout moment dans
// l'Admin UI du site (https://api.chrisroiagence.com/_/) ; le repli manuel
// de l'écran Publication reste possible.
// ⚠️ Ces identifiants sont présents dans le code de l'APK : ne pas diffuser
// l'APK hors de l'agence, et garder le dépôt de code privé.
export const SITE_BACKGROUND_AUTH = {
  identity: 'apk@chrisroiagence.com',
  password: 'qDQpXWw2d4qQYxMTfbpieXTNRtPB',
} as const;

let _sitePb: PocketBase | null = null;

// Identifiants du login APK gardés UNIQUEMENT en mémoire (jamais persistés) :
// ils servent à tenter la connexion silencieuse au site (option A).
let _credentials: { identity: string; password: string } | null = null;
// Évite de rejouer indéfiniment une connexion silencieuse déjà refusée.
let _silentAttempted = false;

export const getSitePocketBase = (): PocketBase => {
  if (!_sitePb) {
    _sitePb = new PocketBase(SITE_PB_URL, new LocalAuthStore(SITE_AUTH_STORAGE_KEY));
    _sitePb.autoCancellation(false);
  }
  return _sitePb;
};

/** Mémorise les identifiants du login APK (mémoire seulement, jamais sur disque). */
export const setSiteCredentials = (identity: string, password: string): void => {
  _credentials = { identity: identity.trim(), password };
  _silentAttempted = false;
};

export const hasSiteCredentials = (): boolean => !!_credentials;

export const clearSiteCredentials = (): void => {
  _credentials = null;
};

/** Session site valide ? (token présent et non expiré) */
export const isSiteAuthenticated = (): boolean => getSitePocketBase().authStore.isValid;

/** Email / nom du compte site connecté, pour l'afficher dans l'interface. */
export const getSiteAuthLabel = (): string => {
  const record = getSitePocketBase().authStore.record as any;
  return record?.email || record?.username || record?.name || '';
};

/**
 * Connexion silencieuse en arrière-plan, sans saisie utilisateur :
 *   1. compte dédié APK configuré ci-dessus (SITE_BACKGROUND_AUTH) ;
 *   2. à défaut, identifiants du login APK gardés en mémoire.
 * Ne jette jamais : renvoie false si le site refuse tout.
 * Un seul essai par session/jeu d'identifiants (anti-boucle).
 */
export const trySilentSiteAuth = async (): Promise<boolean> => {
  const pb = getSitePocketBase();
  if (pb.authStore.isValid) return true;
  if (_silentAttempted) return false;
  _silentAttempted = true;

  const attempts: { identity: string; password: string }[] = [SITE_BACKGROUND_AUTH];
  if (_credentials && _credentials.identity !== SITE_BACKGROUND_AUTH.identity) {
    attempts.push(_credentials);
  }

  for (const creds of attempts) {
    try {
      await pb.collection('admins').authWithPassword(creds.identity, creds.password);
      return true;
    } catch {
      // Essai suivant (repli), sinon l'écran propose la connexion manuelle.
    }
  }
  return false;
};

/** Connexion manuelle (option B) depuis l'écran Publication site. */
export const siteLogin = async (identity: string, password: string): Promise<void> => {
  const pb = getSitePocketBase();
  await pb.collection('admins').authWithPassword(identity.trim(), password);
  _credentials = { identity: identity.trim(), password };
  _silentAttempted = true;
};

export const siteLogout = (): void => {
  getSitePocketBase().authStore.clear();
  _credentials = null;
  _silentAttempted = false;
};
