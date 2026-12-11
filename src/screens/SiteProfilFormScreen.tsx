// ─── Publication site : formulaire profil candidat ────────────────────────
// Crée ou modifie un profil dans profils_candidats (PocketBase du site),
// avec upload de la photo et du CV depuis l'APK.
//
// UX : header fixe + fil d'Ariane, sections numérotées, erreurs dans l'écran
// et confirmation de publication intégrée (Alert.alert est muet sur le web).
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import AppHeader from '../components/AppHeader';
import FormField from '../components/FormField';
import SafeButton from '../components/SafeButton';
import SiteAuthCard from '../components/SiteAuthCard';
import SiteBreadcrumb from '../components/SiteBreadcrumb';
import SiteNotice from '../components/SiteNotice';
import SitePublishSuccess from '../components/SitePublishSuccess';
import SiteSection from '../components/SiteSection';
import { Colors, Spacing, Radius } from '../theme';
import type { RootStackParamList } from '../types/navigation';
import { SITE_PUBLIC_URL, isSiteAuthenticated } from '../database/sitePocketBase';
import {
  createSiteProfil,
  getSiteFileUrl,
  getSiteProfil,
  updateSiteProfil,
  type SiteProfil,
  type SiteProfilInput,
  type SiteUploadFile,
} from '../database/siteService';
import { showAlert } from '../utils/dialogs';

type Props = NativeStackScreenProps<RootStackParamList, 'SiteProfilForm'>;

interface FormState {
  nom: string;
  prenom: string;
  poste_recherche: string;
  age: string;
  salaire_souhaite: string;
  zone_de_residence: string;
  type_de_contrat_recherche: string;
  experience: string;
}

interface PickedFile {
  /** URI d'aperçu / fichier natif. */
  uri: string;
  /** Fichier web (expo pickers renvoient un File sur le web). */
  file?: File;
  name: string;
  mimeType: string;
}

interface FormIssue {
  title: string;
  message: string;
}

interface PublishedState {
  record: SiteProfil;
  mode: 'created' | 'updated';
}

const EMPTY_FORM: FormState = {
  nom: '',
  prenom: '',
  poste_recherche: '',
  age: '',
  salaire_souhaite: '',
  zone_de_residence: '',
  type_de_contrat_recherche: '',
  experience: '',
};

const TYPES_CONTRAT_SITE = ['hébergé', 'non hébergé', 'personnalisée'];

const toInt = (value: string): number => {
  const n = parseInt(value.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

const toUpload = (picked: PickedFile | null): SiteUploadFile | null =>
  picked
    ? { source: (picked.file ?? picked.uri) as string | File, name: picked.name, mimeType: picked.mimeType }
    : null;

function SuggestionChips({
  values,
  selected,
  onSelect,
}: {
  values: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <View style={styles.chips}>
      {values.map((value) => (
        <TouchableOpacity
          key={value}
          style={[styles.chip, selected === value && styles.chipActive]}
          onPress={() => onSelect(value)}
          activeOpacity={0.7}
        >
          <Text style={[styles.chipText, selected === value && styles.chipTextActive]}>
            {value}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export default function SiteProfilFormScreen({ navigation, route }: Props) {
  const profilId = route.params?.id;
  const prefill = route.params?.prefill;
  const isEditing = !!profilId;
  const scrollRef = useRef<ScrollView>(null);

  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY_FORM,
    nom: prefill?.nom ? String(prefill.nom) : '',
    prenom: prefill?.prenom ? String(prefill.prenom) : '',
    poste_recherche: prefill?.poste_recherche ? String(prefill.poste_recherche) : '',
    age: prefill?.age ? String(prefill.age) : '',
    zone_de_residence: prefill?.zone_de_residence ? String(prefill.zone_de_residence) : '',
    experience: prefill?.experience ? String(prefill.experience) : '',
  }));
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [cv, setCv] = useState<PickedFile | null>(null);
  const [existingPhoto, setExistingPhoto] = useState<string | null>(null);
  const [existingCv, setExistingCv] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [issue, setIssue] = useState<FormIssue | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [published, setPublished] = useState<PublishedState | null>(null);
  const [, setAuthTick] = useState(0);

  useEffect(() => {
    if (!profilId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const profil = await getSiteProfil(profilId);
        if (cancelled) return;
        setForm({
          nom: profil.nom || '',
          prenom: profil.prenom || '',
          poste_recherche: profil.poste_recherche || '',
          age: profil.age ? String(profil.age) : '',
          salaire_souhaite: profil.salaire_souhaite ? String(profil.salaire_souhaite) : '',
          zone_de_residence: profil.zone_de_residence || '',
          type_de_contrat_recherche: profil.type_de_contrat_recherche || '',
          experience: profil.experience || '',
        });
        setExistingPhoto(getSiteFileUrl('profils_candidats', profil.id, profil.photo, '200x200'));
        setExistingCv(profil.cv || null);
      } catch (e: any) {
        if (!cancelled) {
          setLoadError(e?.message || 'Impossible de charger le profil.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profilId, reloadKey]);

  const scrollTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  const setField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (issue) setIssue(null);
  };

  const pickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setPhoto({
        uri: asset.uri,
        file: asset.file,
        name: asset.fileName || `photo_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    } catch (e: any) {
      showAlert('Photo', e?.message || 'Impossible de choisir une photo.');
    }
  };

  const pickCv = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setCv({
        uri: asset.uri,
        file: asset.file,
        name: asset.name || `cv_${Date.now()}.pdf`,
        mimeType: asset.mimeType || 'application/pdf',
      });
    } catch (e: any) {
      showAlert('CV', e?.message || 'Impossible de choisir un CV.');
    }
  };

  /** Libellés des champs obligatoires encore vides. */
  const missingFields = (): string[] => {
    const missing: string[] = [];
    if (!form.prenom.trim()) missing.push('le prénom');
    if (!form.nom.trim()) missing.push('le nom');
    if (!form.poste_recherche.trim()) missing.push('le poste recherché');
    if (toInt(form.age) <= 0) missing.push("l'âge");
    if (!form.salaire_souhaite.trim()) missing.push('le salaire souhaité');
    if (!form.zone_de_residence.trim()) missing.push('la zone de résidence');
    if (!form.experience.trim()) missing.push("l'expérience");
    return missing;
  };

  const handleSubmit = async () => {
    setSubmitted(true);
    const missing = missingFields();
    if (missing.length > 0) {
      setIssue({
        title: 'Formulaire incomplet',
        message: `Il manque ${missing.join(', ')}.`,
      });
      scrollTop();
      return;
    }
    setIssue(null);
    setSaving(true);
    try {
      const data: SiteProfilInput = {
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        poste_recherche: form.poste_recherche.trim(),
        age: toInt(form.age),
        salaire_souhaite: toInt(form.salaire_souhaite),
        zone_de_residence: form.zone_de_residence.trim(),
        type_de_contrat_recherche: form.type_de_contrat_recherche.trim(),
        experience: form.experience.trim(),
      };
      const record = isEditing && profilId
        ? await updateSiteProfil(profilId, data, toUpload(photo), toUpload(cv))
        : await createSiteProfil(data, toUpload(photo), toUpload(cv));
      setPublished({ record, mode: isEditing ? 'updated' : 'created' });
      setSaving(false);
      scrollTop();
    } catch (e: any) {
      setIssue({
        title: 'Publication impossible',
        message: e?.message || "Le profil n'a pas pu être enregistré. Réessayez.",
      });
      setSaving(false);
      scrollTop();
    }
  };

  const publishAnother = () => {
    setForm({ ...EMPTY_FORM });
    setPhoto(null);
    setCv(null);
    setExistingPhoto(null);
    setExistingCv(null);
    setSubmitted(false);
    setIssue(null);
    setPublished(null);
    scrollTop();
  };

  const openSite = () => {
    Linking.openURL(SITE_PUBLIC_URL).catch(() => {});
  };

  const photoPreview = photo?.uri || existingPhoto;

  const crumbs = [
    { label: 'Publication', onPress: () => navigation.navigate('Site') },
    { label: 'Profils', onPress: () => navigation.navigate('Site') },
    { label: isEditing ? 'Modifier le profil' : 'Nouveau profil' },
  ];

  return (
    <View style={styles.container}>
      <AppHeader
        title={isEditing ? 'Modifier le profil' : 'Nouveau profil'}
        subtitle="chrisroiagence.com"
        showBack
        onBack={() => navigation.goBack()}
      />
      <SiteBreadcrumb items={crumbs} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {!published && !isSiteAuthenticated() && (
            <View style={styles.authWrap}>
              <SiteAuthCard onAuthenticated={() => setAuthTick((t) => t + 1)} />
            </View>
          )}

          {loading ? (
            <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
          ) : loadError ? (
            <View style={styles.padded}>
              <SiteNotice
                tone="error"
                title="Chargement impossible"
                message={loadError}
                action={{ label: 'Réessayer', onPress: () => setReloadKey((k) => k + 1) }}
              />
            </View>
          ) : published ? (
            <SitePublishSuccess
              kind="profil"
              mode={published.mode}
              title={`${published.record.prenom || ''} ${published.record.nom || ''}`.trim()}
              subtitle={[published.record.poste_recherche, published.record.zone_de_residence]
                .filter(Boolean)
                .join(' · ')}
              onView={() => navigation.replace('SiteProfilDetail', { id: published.record.id })}
              onAnother={publishAnother}
              onBack={() => navigation.goBack()}
            />
          ) : (
            <View style={styles.form}>
              <SiteNotice
                tone="info"
                title="Publication immédiate"
                message="Ce profil sera visible publiquement sur chrisroiagence.com dès l'enregistrement."
                action={{ label: 'Voir le site public', onPress: openSite }}
                style={styles.notice}
              />

              {issue && (
                <SiteNotice
                  tone="error"
                  title={issue.title}
                  message={issue.message}
                  style={styles.notice}
                />
              )}

              <SiteSection index="1" title="Identité" hint="Photo, CV et nom du candidat">
                <View style={styles.filesCard}>
                  <View style={styles.photoBlock}>
                    <TouchableOpacity onPress={pickPhoto} activeOpacity={0.8}>
                      {photoPreview ? (
                        <Image source={{ uri: photoPreview }} style={styles.photo} />
                      ) : (
                        <View style={[styles.photo, styles.photoEmpty]}>
                          <Icon name="camera-plus-outline" size={26} color={Colors.primary} />
                        </View>
                      )}
                    </TouchableOpacity>
                    <Text style={styles.fileHint}>Photo (optionnel)</Text>
                  </View>

                  <View style={styles.cvBlock}>
                    <TouchableOpacity style={styles.cvRow} onPress={pickCv} activeOpacity={0.8}>
                      <Icon name="file-pdf-box" size={28} color={Colors.danger} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cvTitle} numberOfLines={1}>
                          {cv?.name || existingCv || 'Aucun CV'}
                        </Text>
                        <Text style={styles.fileHint}>
                          {cv || existingCv ? 'Appuyer pour remplacer' : 'Appuyer pour choisir un PDF'}
                        </Text>
                      </View>
                      <Icon name="upload" size={20} color={Colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.rowItem}>
                    <FormField
                      label="Prénom"
                      value={form.prenom}
                      onChangeText={(v) => setField('prenom', v)}
                      required
                      error={submitted && !form.prenom.trim() ? 'Requis' : undefined}
                      autoCapitalize="words"
                    />
                  </View>
                  <View style={styles.rowItem}>
                    <FormField
                      label="Nom"
                      value={form.nom}
                      onChangeText={(v) => setField('nom', v)}
                      required
                      error={submitted && !form.nom.trim() ? 'Requis' : undefined}
                      autoCapitalize="words"
                    />
                  </View>
                </View>
              </SiteSection>

              <SiteSection index="2" title="Recherche" hint="Ce que le candidat recherche">
                <FormField
                  label="Poste recherché"
                  value={form.poste_recherche}
                  onChangeText={(v) => setField('poste_recherche', v)}
                  required
                  error={submitted && !form.poste_recherche.trim() ? 'Requis' : undefined}
                  placeholder="Ex : Cuisinière, nounou…"
                />

                <View style={styles.row}>
                  <View style={styles.rowItem}>
                    <FormField
                      label="Âge"
                      value={form.age}
                      onChangeText={(v) => setField('age', v)}
                      keyboardType="numeric"
                      required
                      error={submitted && toInt(form.age) <= 0 ? 'Requis' : undefined}
                      placeholder="25"
                    />
                  </View>
                  <View style={styles.rowItem}>
                    <FormField
                      label="Salaire souhaité (FCFA)"
                      value={form.salaire_souhaite}
                      onChangeText={(v) => setField('salaire_souhaite', v)}
                      keyboardType="numeric"
                      required
                      error={submitted && !form.salaire_souhaite.trim() ? 'Requis' : undefined}
                      placeholder="75000"
                    />
                  </View>
                </View>

                <FormField
                  label="Zone de résidence"
                  value={form.zone_de_residence}
                  onChangeText={(v) => setField('zone_de_residence', v)}
                  required
                  error={submitted && !form.zone_de_residence.trim() ? 'Requise' : undefined}
                  placeholder="Quartier / commune"
                />

                <FormField
                  label="Type de contrat recherché"
                  value={form.type_de_contrat_recherche}
                  onChangeText={(v) => setField('type_de_contrat_recherche', v)}
                  placeholder="hébergé, non hébergé…"
                />
                <SuggestionChips
                  values={TYPES_CONTRAT_SITE}
                  selected={form.type_de_contrat_recherche}
                  onSelect={(v) => setField('type_de_contrat_recherche', v)}
                />
              </SiteSection>

              <SiteSection index="3" title="Expérience" hint="Parcours, diplômes, langues">
                <FormField
                  label="Expérience"
                  value={form.experience}
                  onChangeText={(v) => setField('experience', v)}
                  required
                  error={submitted && !form.experience.trim() ? 'Requise' : undefined}
                  multiline
                  numberOfLines={4}
                  placeholder="Expériences, diplômes, langues…"
                />
              </SiteSection>

              <Text style={styles.requiredNote}>
                * Champs obligatoires : prénom, nom, poste, âge, salaire, zone et expérience.
              </Text>

              <SafeButton
                onPress={handleSubmit}
                loading={saving}
                disabled={saving}
                style={styles.submit}
              >
                {saving
                  ? 'Publication en cours…'
                  : isEditing
                    ? 'Enregistrer les modifications'
                    : 'Publier le profil'}
              </SafeButton>

              <Text style={styles.footnote}>
                Le profil apparaîtra immédiatement sur le site public.
              </Text>
            </View>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  flex: { flex: 1 },
  scrollContent: { paddingBottom: 20 },
  form: { padding: Spacing.lg, paddingTop: Spacing.md },
  padded: { padding: Spacing.lg },
  authWrap: { marginBottom: Spacing.md },
  loader: { marginTop: Spacing.xxl },
  notice: { marginBottom: Spacing.md },
  filesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  photoBlock: { alignItems: 'center' },
  photo: { width: 76, height: 76, borderRadius: Radius.md, backgroundColor: Colors.surfaceAlt },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.border },
  fileHint: { fontSize: 10, color: Colors.textTertiary, marginTop: 4 },
  cvBlock: { flex: 1 },
  cvRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cvTitle: { fontSize: 13, fontWeight: '600', color: Colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.md },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.borderSoft,
  },
  chipActive: { backgroundColor: Colors.primaryDim, borderColor: Colors.primaryFaded },
  chipText: { fontSize: 11, color: Colors.textMuted, fontWeight: '600' },
  chipTextActive: { color: Colors.primaryDark },
  row: { flexDirection: 'row', gap: Spacing.md },
  rowItem: { flex: 1 },
  requiredNote: {
    fontSize: 11,
    color: Colors.textTertiary,
    marginBottom: Spacing.sm,
    lineHeight: 16,
  },
  submit: { marginTop: Spacing.xs },
  footnote: {
    fontSize: 11,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
