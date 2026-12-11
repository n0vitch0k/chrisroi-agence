// ─── Carte de connexion au PocketBase du site ──────────────────────────────
// Arrière-plan : tentative automatique sans saisie (compte dédié APK
// configuré dans sitePocketBase.ts, repli identifiants du login APK).
// Repli manuel : email + mot de passe du compte `admins` du site.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import FormField from './FormField';
import SafeButton from './SafeButton';
import { Colors, Spacing, Radius, Shadows } from '../theme';
import {
  isSiteAuthenticated,
  siteLogin,
  trySilentSiteAuth,
} from '../database/sitePocketBase';

interface SiteAuthCardProps {
  onAuthenticated: () => void;
}

export default function SiteAuthCard({ onAuthenticated }: SiteAuthCardProps) {
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [silent, setSilent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Au montage : session déjà valide ? sinon connexion automatique en
  // arrière-plan (une seule tentative, cf. trySilentSiteAuth), sans exiger
  // les identifiants du login APK (restauration de session comprise).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (isSiteAuthenticated()) {
        onAuthenticated();
        return;
      }
      setSilent(true);
      const ok = await trySilentSiteAuth();
      if (cancelled) return;
      setSilent(false);
      if (ok) onAuthenticated();
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async () => {
    if (!identity.trim() || !password) {
      setError('Renseignez votre email et votre mot de passe.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await siteLogin(identity, password);
      setPassword('');
      onAuthenticated();
    } catch (e: any) {
      if (e?.status === 400 || e?.status === 401 || e?.status === 403) {
        setError('Identifiants refusés par le site.');
      } else {
        setError(e?.message || 'Connexion au site impossible.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card]}>
      <Text style={styles.title}>Connexion au site</Text>
      <Text style={styles.subtitle}>chrisroiagence.com</Text>

      {silent ? (
        <View style={styles.silentRow}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.silentText}>Connexion automatique au site…</Text>
        </View>
      ) : (
        <>
          <FormField
            label="Email ou identifiant"
            value={identity}
            onChangeText={setIdentity}
            autoCapitalize="none"
            placeholder="admin@christroi.com"
          />
          <FormField
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            placeholder="••••••••"
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <SafeButton onPress={handleLogin} loading={busy} disabled={busy}>
            Se connecter au site
          </SafeButton>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    ...Shadows.card,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: Spacing.md,
  },
  silentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  silentText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  error: {
    fontSize: 12,
    color: Colors.danger,
    marginBottom: Spacing.sm,
  },
});
