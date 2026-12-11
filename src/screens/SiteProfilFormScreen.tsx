// ─── Publication site : formulaire profil candidat ────────────────────────
// Crée ou modifie un profil dans profils_candidats (PocketBase du site),
// avec upload de la photo et du CV depuis l'APK.
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import AppHeader from '../components/AppHeader';
import FormField from '../components/FormField';
import SafeButton from '../components/SafeButton';
import SiteAuthCard from '../components/SiteAuthCard';
import { Colors, Spacing, Radius } from '../theme';
import type { RootStackParamList } from '../types/navigation';
import { isSiteAuthenticated } from '../database/sitePocketBase';
import {
  createSiteProfil,
  getSiteFileUrl,
  getSiteProfil,
  updateSiteProfil,
  type SiteProfilInput,
  type SiteUploadFile,
} from '../database/siteService';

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
  const [, setAuthTick] = useState(0);

  useEffect(() => {
    if (!profilId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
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
        Alert.alert('Publication site', e?.message || 'Impossible de charger le profil.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profilId]);

  const setField = (key: keyof FormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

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
      Alert.alert('Photo', e?.message || 'Impossible de choisir une photo.');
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
      Alert.alert('CV', e?.message || 'Impossible de choisir un CV.');
    }
  };

  const handleSubmit = async () => {
    setSubmitted(true);
    // Champs obligatoires côté site (validation serveur PocketBase).
    const valid =
      !!form.nom.trim() &&
      !!form.prenom.trim() &&
      !!form.poste_recherche.trim() &&
      toInt(form.age) > 0 &&
      !!form.salaire_souhaite.trim() &&
      !!form.zone_de_residence.trim() &&
      !!form.experience.trim();
    if (!valid) return;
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
      if (isEditing && profilId) {
        await updateSiteProfil(profilId, data, toUpload(photo), toUpload(cv));
      } else {
        await createSiteProfil(data, toUpload(photo), toUpload(cv));
      }
      Alert.alert(
        'Publication site',
        isEditing ? 'Profil mis à jour.' : 'Profil publié sur le site.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (e: any) {
      Alert.alert('Erreur', e?.message || 'Publication impossible.');
    } finally {
      setSaving(false);
    }
  };

  const photoPreview = photo?.uri || existingPhoto;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <AppHeader
          title="Profil candidat"
          subtitle={isEditing ? 'Modifier sur le site' : 'Publier sur le site'}
          showBack
          onBack={() => navigation.goBack()}
        />

        {!isSiteAuthenticated() && (
          <SiteAuthCard onAuthenticated={() => setAuthTick((t) => t + 1)} />
        )}

        {loading ? (
          <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
        ) : (
          <View style={styles.form}>
            {/* ── Photo & CV ── */}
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

            <SafeButton
              onPress={handleSubmit}
              loading={saving}
              disabled={saving}
              style={styles.submit}
            >
              {isEditing ? 'Enregistrer le profil' : 'Publier le profil'}
            </SafeButton>
          </View>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scrollContent: { paddingBottom: 20 },
  form: { padding: Spacing.lg },
  loader: { marginTop: Spacing.xxl },
  filesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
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
  submit: { marginTop: Spacing.sm },
});
