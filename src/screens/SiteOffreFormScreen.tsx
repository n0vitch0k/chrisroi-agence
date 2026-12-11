// ─── Publication site : formulaire offre d'emploi ─────────────────────────
// Crée ou modifie une offre dans offres_emploi (PocketBase du site).
// Champs alignés sur le frontend du site.
//
// UX : header fixe + fil d'Ariane, sections numérotées, erreurs affichées
// DANS l'écran (Alert.alert est muet sur le web) et écran de confirmation
// après publication — plus besoin de ressortir pour vérifier.
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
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
import { CATEGORIES_EMPLOI } from '../utils/constants';
import type { RootStackParamList } from '../types/navigation';
import { SITE_PUBLIC_URL, isSiteAuthenticated } from '../database/sitePocketBase';
import {
  createSiteOffre,
  getSiteOffre,
  updateSiteOffre,
  type SiteOffre,
  type SiteOffreInput,
} from '../database/siteService';

type Props = NativeStackScreenProps<RootStackParamList, 'SiteOffreForm'>;

interface FormState {
  titre: string;
  metier: string;
  lieu: string;
  type_contrat: string;
  salaire: string;
  age: string;
  age_max: string;
  description: string;
  avantages: string;
  conditions_particulieres: string;
}

interface FormIssue {
  title: string;
  message: string;
}

interface PublishedState {
  record: SiteOffre;
  mode: 'created' | 'updated';
}

const EMPTY_FORM: FormState = {
  titre: '',
  metier: '',
  lieu: '',
  type_contrat: '',
  salaire: '',
  age: '',
  age_max: '',
  description: '',
  avantages: '',
  conditions_particulieres: '',
};

const TYPES_CONTRAT_SITE = ['hébergé', 'non hébergé', 'personnalisée'];

const toInt = (value: string): number => {
  const n = parseInt(value.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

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

export default function SiteOffreFormScreen({ navigation, route }: Props) {
  const offreId = route.params?.id;
  const prefill = route.params?.prefill;
  const isEditing = !!offreId;
  const scrollRef = useRef<ScrollView>(null);

  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY_FORM,
    titre: prefill?.titre ? String(prefill.titre) : '',
    metier: prefill?.metier ? String(prefill.metier) : '',
    lieu: prefill?.lieu ? String(prefill.lieu) : '',
    description: prefill?.description ? String(prefill.description) : '',
  }));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [issue, setIssue] = useState<FormIssue | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [published, setPublished] = useState<PublishedState | null>(null);
  const [, setAuthTick] = useState(0);

  useEffect(() => {
    if (!offreId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const offre = await getSiteOffre(offreId);
        if (cancelled) return;
        setForm({
          titre: offre.titre || '',
          metier: offre.metier || '',
          lieu: offre.lieu || '',
          type_contrat: offre.type_contrat || '',
          salaire: offre.salaire ? String(offre.salaire) : '',
          age: offre.age ? String(offre.age) : '',
          age_max: offre.age_max ? String(offre.age_max) : '',
          description: offre.description || '',
          avantages: offre.avantages || '',
          conditions_particulieres: offre.conditions_particulieres || '',
        });
      } catch (e: any) {
        if (!cancelled) {
          setLoadError(e?.message || "Impossible de charger l'offre.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [offreId, reloadKey]);

  const scrollTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  const setField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (issue) setIssue(null);
  };

  /** Libellés des champs obligatoires encore vides. */
  const missingFields = (): string[] => {
    const missing: string[] = [];
    if (!form.titre.trim()) missing.push('le titre');
    if (!form.metier.trim()) missing.push('le métier');
    if (!form.lieu.trim()) missing.push('le lieu');
    if (!form.type_contrat.trim()) missing.push('le type de contrat');
    if (!form.description.trim()) missing.push('la description');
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
      const data: SiteOffreInput = {
        titre: form.titre.trim(),
        metier: form.metier.trim(),
        lieu: form.lieu.trim(),
        type_contrat: form.type_contrat.trim(),
        salaire: toInt(form.salaire),
        age: toInt(form.age),
        age_max: toInt(form.age_max),
        description: form.description.trim(),
        avantages: form.avantages.trim(),
        conditions_particulieres: form.conditions_particulieres.trim(),
      };
      const record = isEditing && offreId
        ? await updateSiteOffre(offreId, data)
        : await createSiteOffre(data);
      setPublished({ record, mode: isEditing ? 'updated' : 'created' });
      setSaving(false);
      scrollTop();
    } catch (e: any) {
      setIssue({
        title: 'Publication impossible',
        message: e?.message || "L'offre n'a pas pu être enregistrée. Réessayez.",
      });
      setSaving(false);
      scrollTop();
    }
  };

  const publishAnother = () => {
    setForm({ ...EMPTY_FORM });
    setSubmitted(false);
    setIssue(null);
    setPublished(null);
    scrollTop();
  };

  const openSite = () => {
    Linking.openURL(SITE_PUBLIC_URL).catch(() => {});
  };

  const crumbs = [
    { label: 'Publication', onPress: () => navigation.navigate('Site') },
    { label: 'Offres', onPress: () => navigation.navigate('Site') },
    { label: isEditing ? "Modifier l'offre" : 'Nouvelle offre' },
  ];

  return (
    <View style={styles.container}>
      <AppHeader
        title={isEditing ? "Modifier l'offre" : 'Nouvelle offre'}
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
              kind="offre"
              mode={published.mode}
              title={published.record.titre}
              subtitle={[published.record.metier, published.record.lieu]
                .filter(Boolean)
                .join(' · ')}
              onView={() => navigation.replace('SiteOffreDetail', { id: published.record.id })}
              onAnother={publishAnother}
              onBack={() => navigation.goBack()}
            />
          ) : (
            <View style={styles.form}>
              <SiteNotice
                tone="info"
                title="Publication immédiate"
                message="Cette offre sera visible publiquement sur chrisroiagence.com dès l'enregistrement."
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

              <SiteSection
                index="1"
                title="L'essentiel"
                hint="Ce que les candidats verront en premier"
              >
                <FormField
                  label="Titre de l'offre"
                  value={form.titre}
                  onChangeText={(v) => setField('titre', v)}
                  required
                  error={submitted && !form.titre.trim() ? 'Le titre est requis' : undefined}
                  placeholder="Ex : Besoin d'une cuisinière"
                />

                <FormField
                  label="Métier"
                  value={form.metier}
                  onChangeText={(v) => setField('metier', v)}
                  required
                  error={submitted && !form.metier.trim() ? 'Requis' : undefined}
                  placeholder="Ex : cuisinière"
                />
                <Text style={styles.suggestLabel}>Suggestions</Text>
                <SuggestionChips
                  values={CATEGORIES_EMPLOI.map((c) => c.label)}
                  selected={form.metier}
                  onSelect={(v) => setField('metier', v)}
                />

                <FormField
                  label="Lieu"
                  value={form.lieu}
                  onChangeText={(v) => setField('lieu', v)}
                  required
                  error={submitted && !form.lieu.trim() ? 'Requis' : undefined}
                  placeholder="Quartier / commune"
                />

                <FormField
                  label="Type de contrat"
                  value={form.type_contrat}
                  onChangeText={(v) => setField('type_contrat', v)}
                  required
                  error={submitted && !form.type_contrat.trim() ? 'Requis' : undefined}
                  placeholder="hébergé, non hébergé…"
                />
                <SuggestionChips
                  values={TYPES_CONTRAT_SITE}
                  selected={form.type_contrat}
                  onSelect={(v) => setField('type_contrat', v)}
                />
              </SiteSection>

              <SiteSection
                index="2"
                title="Détails du poste"
                hint="Salaire, âge et description du besoin"
              >
                <FormField
                  label="Salaire (FCFA)"
                  value={form.salaire}
                  onChangeText={(v) => setField('salaire', v)}
                  keyboardType="numeric"
                  placeholder="Ex : 75000"
                />

                <View style={styles.row}>
                  <View style={styles.rowItem}>
                    <FormField
                      label="Âge min"
                      value={form.age}
                      onChangeText={(v) => setField('age', v)}
                      keyboardType="numeric"
                      placeholder="18"
                    />
                  </View>
                  <View style={styles.rowItem}>
                    <FormField
                      label="Âge max"
                      value={form.age_max}
                      onChangeText={(v) => setField('age_max', v)}
                      keyboardType="numeric"
                      placeholder="40"
                    />
                  </View>
                </View>

                <FormField
                  label="Description"
                  value={form.description}
                  onChangeText={(v) => setField('description', v)}
                  required
                  error={submitted && !form.description.trim() ? 'Requise' : undefined}
                  multiline
                  numberOfLines={4}
                  placeholder="Décrivez le besoin, les tâches…"
                />
              </SiteSection>

              <SiteSection
                index="3"
                title="Compléments"
                hint="Facultatif — ce qui peut faire la différence"
              >
                <FormField
                  label="Avantages"
                  value={form.avantages}
                  onChangeText={(v) => setField('avantages', v)}
                  multiline
                  numberOfLines={2}
                  placeholder="Ex : augmentation après 3 mois"
                />
                <FormField
                  label="Conditions particulières"
                  value={form.conditions_particulieres}
                  onChangeText={(v) => setField('conditions_particulieres', v)}
                  multiline
                  numberOfLines={2}
                  placeholder="Ex : logé, nourri…"
                />
              </SiteSection>

              <Text style={styles.requiredNote}>
                * Champs obligatoires : titre, métier, lieu, type de contrat et description.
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
                    : "Publier l'offre"}
              </SafeButton>

              <Text style={styles.footnote}>
                L'offre apparaîtra immédiatement sur le site public.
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
  suggestLabel: {
    fontSize: 11,
    color: Colors.textTertiary,
    marginTop: -Spacing.sm,
    marginBottom: Spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: Spacing.md,
  },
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
