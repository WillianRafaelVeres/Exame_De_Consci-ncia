import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import {
  applyDownloadedUpdate,
  areUpdatesAvailable,
  checkAndDownloadUpdate,
} from '../services/appUpdates';

const MIN_CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 min entre verificacoes

/**
 * Verifica atualizacoes (EAS Update) ao abrir o app e ao voltar do segundo
 * plano. A atualizacao e baixada em silencio; quando pronta, o usuario escolhe
 * reiniciar agora ou aplicar na proxima abertura (nunca interrompe sem aviso).
 */
export function useAutoUpdate() {
  const lastCheckRef = useRef(0);
  const promptedRef = useRef(false);

  useEffect(() => {
    if (!areUpdatesAvailable()) return;

    let cancelled = false;

    const run = async () => {
      const now = Date.now();
      if (promptedRef.current) return;
      if (now - lastCheckRef.current < MIN_CHECK_INTERVAL_MS) return;
      lastCheckRef.current = now;

      const result = await checkAndDownloadUpdate();
      if (cancelled || result.status !== 'downloaded') return;

      promptedRef.current = true;
      Alert.alert(
        'Atualizacao disponivel',
        'Uma nova versao do Custodia foi baixada. Reiniciar agora para aplicar?',
        [
          {
            text: 'Depois',
            style: 'cancel',
            // Fica baixada e e aplicada automaticamente na proxima abertura.
          },
          {
            text: 'Reiniciar',
            onPress: () => {
              applyDownloadedUpdate().catch((error) =>
                console.error('Erro ao aplicar atualizacao:', error)
              );
            },
          },
        ],
        { cancelable: true }
      );
    };

    run();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);
}
