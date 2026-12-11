// ─── Dialogues compatibles web + natif ─────────────────────────────────────
// Sur le web, `Alert.alert` de react-native-web est une fonction VIDE : les
// succès, erreurs et confirmations ne s'affichaient jamais (formulaires
// « silencieux »). On passe donc par window.alert / window.confirm dans le
// navigateur, et par Alert.alert sur Android/iOS.
import { Alert, Platform } from 'react-native';

const isWeb = Platform.OS === 'web';

const joinText = (title: string, message?: string): string =>
  [title, message].filter(Boolean).join('\n\n');

/** Alerte simple, visible sur web comme sur mobile. */
export function showAlert(title: string, message?: string): void {
  if (isWeb) {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(joinText(title, message));
    }
    return;
  }
  Alert.alert(title, message);
}

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

/** Confirmation Oui/Non qui renvoie une promesse, web + natif. */
export function confirmAction({
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  if (isWeb) {
    if (typeof window === 'undefined' || typeof window.confirm !== 'function') {
      return Promise.resolve(false);
    }
    return Promise.resolve(window.confirm(joinText(title, message)));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        {
          text: confirmLabel,
          style: destructive ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
