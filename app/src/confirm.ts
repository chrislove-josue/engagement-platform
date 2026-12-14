import { Alert, Platform } from 'react-native';

/**
 * Confirmation compatible mobile et web.
 *
 * `Alert.alert` est une fonction vide dans React Native Web : sans ce relais,
 * les boutons « Se déconnecter », « Valider » et « Rejeter » n’auraient aucun
 * effet dans un navigateur.
 */
export function confirmAction({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Annuler',
  destructive = false,
}: {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || typeof window.confirm !== 'function') {
      return Promise.resolve(false);
    }
    return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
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
