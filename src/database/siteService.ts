// ─── CRUD du site public (PocketBase api.chrisroiagence.com) ──────────────
// Collections alignées sur le frontend du site :
//   offres_emploi     : titre, metier, lieu, description, salaire, type_contrat,
//                       age, age_max, avantages, conditions_particulieres,
//                       date_publication
//   profils_candidats : nom, prenom, photo, poste_recherche, age,
//                       salaire_souhaite, zone_de_residence,
//                       type_de_contrat_recherche, experience, cv
// Champ obligatoire = exigé par les règles de validation du serveur.
import { getSitePocketBase, trySilentSiteAuth, SITE_PB_URL } from './sitePocketBase';
import { safeLocalUri } from './service';

// ─── Types ────────────────────────────────────────────────

export interface SiteOffre {
  id: string;
  titre: string;
  metier: string;
  lieu: string;
  description: string;
  salaire: number;
  type_contrat: string;
  age: number;
  age_max: number;
  avantages: string;
  conditions_particulieres: string;
  date_publication: string;
  created: string;
  updated: string;
}

export interface SiteOffreInput {
  titre: string;
  metier: string;
  lieu: string;
  description: string;
  salaire: number;
  type_contrat: string;
  age: number;
  age_max: number;
  avantages: string;
  conditions_particulieres: string;
}

export interface SiteProfil {
  id: string;
  nom: string;
  prenom: string;
  photo: string;
  poste_recherche: string;
  age: number;
  salaire_souhaite: number;
  zone_de_residence: string;
  type_de_contrat_recherche: string;
  experience: string;
  cv: string;
  created: string;
  updated: string;
}

export interface SiteProfilInput {
  nom: string;
  prenom: string;
  poste_recherche: string;
  age: number;
  salaire_souhaite: number;
  zone_de_residence: string;
  type_de_contrat_recherche: string;
  experience: string;
}

/** Message envoyé par un visiteur via le site public (collection contact_messages). */
export interface SiteMessage {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  type_demande: string;
  /** Champ `editor` PocketBase : contient du HTML, à convertir via siteMessageHtmlToText. */
  message: string;
  date_envoi: string;
  traite: boolean;
  reference_id: string;
  reference_type: string;
  source: string;
  created: string;
  updated: string;
}

export interface SiteListResult<T> {
  items: T[];
  totalItems: number;
  page: number;
  totalPages: number;
}

/** Fichier à uploader : URI locale (natif) ou File (web), + métadonnées. */
export interface SiteUploadFile {
  source: string | File;
  name?: string;
  mimeType?: string;
}

// ─── Helpers ─────────────────────────────────────────────

/** Échappe une valeur interpolée dans un filtre PocketBase. */
const escapeFilter = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/** Traduit les erreurs PocketBase du site en messages lisibles (FR). */
const translateSiteError = (e: any): Error => {
  const status = e?.status || 0;
  if (status === 401 || status === 403) {
    return new Error('Accès refusé par le site : connectez-vous dans « Publication site ».');
  }
  if (status === 400 && e?.data?.data) {
    const fields = Object.keys(e.data.data);
    return new Error(
      fields.length
        ? `Champs invalides ou manquants : ${fields.join(', ')}`
        : 'Données invalides pour le site.',
    );
  }
  if (status === 404) return new Error('Publication introuvable sur le site.');
  if (status === 0 || /network|failed to fetch/i.test(String(e?.message || ''))) {
    return new Error('Site injoignable. Vérifiez votre connexion internet.');
  }
  return e instanceof Error ? e : new Error(String(e?.message || e));
};

const withSiteErrors = async <T,>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (e: any) {
    throw translateSiteError(e);
  }
};

/** Convertit une source fichier en valeur acceptée par le SDK PocketBase. */
const toUploadValue = async (
  file: SiteUploadFile,
  fallbackName: string,
  fallbackMime: string,
) => {
  if (typeof file.source === 'string') {
    const name = file.name || fallbackName;
    const uri = await safeLocalUri(file.source, name);
    return { uri, name, type: file.mimeType || fallbackMime };
  }
  return file.source;
};

/** URL publique d'un fichier stocké sur le PocketBase du site. */
export const getSiteFileUrl = (
  collection: 'offres_emploi' | 'profils_candidats',
  recordId: string,
  filename: string | null | undefined,
  thumb?: string,
): string | null => {
  if (!recordId || !filename) return null;
  const base = `${SITE_PB_URL}/api/files/${collection}/${recordId}/${filename}`;
  return thumb ? `${base}?thumb=${thumb}` : base;
};

// ─── Offres d'emploi ─────────────────────────────────────

export const listSiteOffres = async (
  page = 1,
  perPage = 50,
  search = '',
): Promise<SiteListResult<SiteOffre>> =>
  withSiteErrors(async () => {
    const pb = getSitePocketBase();
    const q = escapeFilter(search.trim());
    const options: { sort: string; filter?: string } = { sort: '-created' };
    if (q) options.filter = `(titre ~ "${q}" || metier ~ "${q}" || lieu ~ "${q}")`;
    const res = await pb.collection('offres_emploi').getList<SiteOffre>(page, perPage, options);
    return {
      items: res.items,
      totalItems: res.totalItems,
      page: res.page,
      totalPages: res.totalPages,
    };
  });

export const getSiteOffre = async (id: string): Promise<SiteOffre> =>
  withSiteErrors(async () => getSitePocketBase().collection('offres_emploi').getOne<SiteOffre>(id));

export const createSiteOffre = async (data: SiteOffreInput): Promise<SiteOffre> =>
  withSiteErrors(async () =>
    getSitePocketBase().collection('offres_emploi').create<SiteOffre>({
      ...data,
      // Le site affiche « urgent » quand date_publication a moins de 3 jours.
      date_publication: new Date().toISOString(),
    }),
  );

export const updateSiteOffre = async (id: string, data: SiteOffreInput): Promise<SiteOffre> =>
  withSiteErrors(async () =>
    getSitePocketBase().collection('offres_emploi').update<SiteOffre>(id, data),
  );

export const deleteSiteOffre = async (id: string): Promise<void> =>
  withSiteErrors(async () => {
    await getSitePocketBase().collection('offres_emploi').delete(id);
  });

// ─── Profils candidats ───────────────────────────────────

export const listSiteProfils = async (
  page = 1,
  perPage = 50,
  search = '',
): Promise<SiteListResult<SiteProfil>> =>
  withSiteErrors(async () => {
    const pb = getSitePocketBase();
    const q = escapeFilter(search.trim());
    const options: { sort: string; filter?: string } = { sort: '-created' };
    if (q) {
      options.filter =
        `(nom ~ "${q}" || prenom ~ "${q}" || poste_recherche ~ "${q}" || zone_de_residence ~ "${q}")`;
    }
    const res = await pb.collection('profils_candidats').getList<SiteProfil>(page, perPage, options);
    return {
      items: res.items,
      totalItems: res.totalItems,
      page: res.page,
      totalPages: res.totalPages,
    };
  });

export const getSiteProfil = async (id: string): Promise<SiteProfil> =>
  withSiteErrors(async () =>
    getSitePocketBase().collection('profils_candidats').getOne<SiteProfil>(id),
  );

export const createSiteProfil = async (
  data: SiteProfilInput,
  photo?: SiteUploadFile | null,
  cv?: SiteUploadFile | null,
): Promise<SiteProfil> =>
  withSiteErrors(async () => {
    const payload: Record<string, any> = { ...data };
    if (photo) payload.photo = await toUploadValue(photo, 'photo.jpg', 'image/jpeg');
    if (cv) payload.cv = await toUploadValue(cv, 'cv.pdf', 'application/pdf');
    return getSitePocketBase().collection('profils_candidats').create<SiteProfil>(payload);
  });

export const updateSiteProfil = async (
  id: string,
  data: SiteProfilInput,
  photo?: SiteUploadFile | null,
  cv?: SiteUploadFile | null,
): Promise<SiteProfil> =>
  withSiteErrors(async () => {
    const payload: Record<string, any> = { ...data };
    if (photo) payload.photo = await toUploadValue(photo, 'photo.jpg', 'image/jpeg');
    if (cv) payload.cv = await toUploadValue(cv, 'cv.pdf', 'application/pdf');
    return getSitePocketBase().collection('profils_candidats').update<SiteProfil>(id, payload);
  });

export const deleteSiteProfil = async (id: string): Promise<void> =>
  withSiteErrors(async () => {
    await getSitePocketBase().collection('profils_candidats').delete(id);
  });

// ─── Messages des visiteurs du site (contact_messages) ───
// Règles serveur live : création publique (formulaire du site), lecture /
// modification / suppression réservées aux comptes `admins` authentifiés.
// La connexion est assurée en arrière-plan (compte dédié APK) par
// trySilentSiteAuth() avant chaque appel.

const ensureSiteSession = async (): Promise<void> => {
  if (!getSitePocketBase().authStore.isValid) await trySilentSiteAuth();
};

const MESSAGE_TYPE_LABELS: Record<string, string> = {
  candidat: 'Candidat',
  recruteur: 'Recruteur',
  contact: 'Contact',
  interet_offre: 'Intérêt offre',
  interet_candidat: 'Intérêt profil',
};

export const getSiteMessageTypeLabel = (type?: string | null): string =>
  MESSAGE_TYPE_LABELS[type || ''] || type || 'Message';

const MESSAGE_SOURCE_LABELS: Record<string, string> = {
  contact_form: 'Formulaire de contact',
  offre_modal: 'Modale offre',
  candidat_modal: 'Modale profil candidat',
  other: 'Autre',
};

export const getSiteMessageSourceLabel = (source?: string | null): string =>
  MESSAGE_SOURCE_LABELS[source || ''] || source || '-';

/** Le champ `message` est un éditeur riche (HTML) : on le rend en texte lisible. */
export const siteMessageHtmlToText = (html?: string | null): string => {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const listSiteMessages = async (
  page = 1,
  perPage = 50,
  search = '',
  unreadOnly = false,
): Promise<SiteListResult<SiteMessage>> =>
  withSiteErrors(async () => {
    await ensureSiteSession();
    const pb = getSitePocketBase();
    const parts: string[] = [];
    if (unreadOnly) parts.push('traite = false');
    const q = escapeFilter(search.trim());
    if (q) {
      parts.push(
        `(nom ~ "${q}" || prenom ~ "${q}" || email ~ "${q}" || telephone ~ "${q}" || message ~ "${q}")`,
      );
    }
    const options: { sort: string; filter?: string } = { sort: '-created' };
    if (parts.length) options.filter = parts.join(' && ');
    const res = await pb.collection('contact_messages').getList<SiteMessage>(page, perPage, options);
    return {
      items: res.items,
      totalItems: res.totalItems,
      page: res.page,
      totalPages: res.totalPages,
    };
  });

/** Nombre de messages non traités (badge Dashboard / onglet Messages). */
export const countUnreadSiteMessages = async (): Promise<number> =>
  withSiteErrors(async () => {
    await ensureSiteSession();
    const res = await getSitePocketBase()
      .collection('contact_messages')
      .getList<SiteMessage>(1, 1, { filter: 'traite = false' });
    return res.totalItems;
  });

/** Ids (et expéditeur/type) des messages non traités — base de la surveillance d'arrivée. */
export const listUnreadSiteMessages = async (perPage = 50): Promise<SiteMessage[]> =>
  withSiteErrors(async () => {
    await ensureSiteSession();
    const res = await getSitePocketBase()
      .collection('contact_messages')
      .getList<SiteMessage>(1, perPage, {
        filter: 'traite = false',
        sort: '-created',
        fields: 'id,nom,prenom,type_demande',
      });
    return res.items;
  });

export const getSiteMessage = async (id: string): Promise<SiteMessage> =>
  withSiteErrors(async () => {
    await ensureSiteSession();
    return getSitePocketBase().collection('contact_messages').getOne<SiteMessage>(id);
  });

/** Bascule le statut « traité » (pris en charge par l'agence — pas juste lu). */
export const setSiteMessageTraite = async (id: string, traite: boolean): Promise<SiteMessage> =>
  withSiteErrors(async () => {
    await ensureSiteSession();
    return getSitePocketBase()
      .collection('contact_messages')
      .update<SiteMessage>(id, { traite });
  });

export const deleteSiteMessage = async (id: string): Promise<void> =>
  withSiteErrors(async () => {
    await ensureSiteSession();
    await getSitePocketBase().collection('contact_messages').delete(id);
  });
