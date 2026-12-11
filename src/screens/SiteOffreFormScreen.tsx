// ─── Publication site : formulaire offre d'emploi ─────────────────────────
// Crée ou modifie une offre dans offres_emploi (PocketBase du site).
// Champs alignés sur le frontend du site.
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import AppHeader from '../components/AppHeader';
import FormField from '../components/FormField';
import SafeButton from '../components/SafeButton';
import SiteAuthCard from '../components/SiteAuthCard';
import { Colors, Spacing, Radius } from '../theme';
import { CATEGORIES_EMPLOI } from '../utils/constants';
import type { RootStackParamList } from '../types/navigation';
import { isSiteAuthenticated } from '../database/sitePocketBase';
import {
  createSiteOffre,
  getSiteOffre,
  updateSiteOffre,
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
  const [, setAuthTick] = useState(0);

  useEffect(() => {
    if (!offreId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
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
        Alert.alert('Publication site', e?.message || "Impossible de charger l'offre.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [offreId]);

  const setField = (key: keyof FormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    setSubmitted(true);
    // Champs obligatoires côté site (validation serveur PocketBase).
    const valid =
      !!form.titre.trim() &&
      !!form.metier.trim() &&
      !!form.lieu.trim() &&
      !!form.description.trim() &&
      !!form.type_contrat.trim();
    if (!valid) return;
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
      if (isEditing && offreId) {
        await updateSiteOffre(offreId, data);
      } else {
        await createSiteOffre(data);
      }
      Alert.alert(
        'Publication site',
        isEditing ? 'Offre mise à jour.' : 'Offre publiée sur le site.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (e: any) {
      Alert.alert('Erreur', e?.message || 'Publication impossible.');
    } finally {
      setSaving(false);
    }
  };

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
          title="Offre d'emploi"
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

            <SafeButton
              onPress={handleSubmit}
              loading={saving}
              disabled={saving}
              style={styles.submit}
            >
              {isEditing ? "Enregistrer l'offre" : "Publier l'offre"}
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
  submit: { marginTop: Spacing.sm },
});
