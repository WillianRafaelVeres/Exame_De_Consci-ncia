import * as Updates from 'expo-updates';

export type UpdateCheckResult =
  | { status: 'unavailable' } // Expo Go / dev / updates desativado
  | { status: 'up-to-date' }
  | { status: 'downloaded' } // baixada, aguardando reinicio
  | { status: 'error'; message: string };

/**
 * OTA updates (EAS Update) so funcionam em builds nativos (APK/AAB) com
 * `updates.url` configurado. Em desenvolvimento e no Expo Go ficam desativados.
 */
export function areUpdatesAvailable(): boolean {
  return !__DEV__ && Updates.isEnabled;
}

let inFlight: Promise<UpdateCheckResult> | null = null;

/** Verifica e baixa uma atualizacao, sem reiniciar o app. */
export function checkAndDownloadUpdate(): Promise<UpdateCheckResult> {
  if (!areUpdatesAvailable()) return Promise.resolve({ status: 'unavailable' });
  if (inFlight) return inFlight;

  inFlight = (async (): Promise<UpdateCheckResult> => {
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) return { status: 'up-to-date' };

      const fetched = await Updates.fetchUpdateAsync();
      return fetched.isNew ? { status: 'downloaded' } : { status: 'up-to-date' };
    } catch (error) {
      return {
        status: 'error',
        message: error instanceof Error ? error.message : String(error),
      };
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

/** Reinicia o app aplicando a atualizacao ja baixada. */
export async function applyDownloadedUpdate(): Promise<void> {
  await Updates.reloadAsync();
}

export function getUpdateInfo() {
  return {
    enabled: areUpdatesAvailable(),
    updateId: Updates.updateId,
    channel: Updates.channel,
    runtimeVersion: Updates.runtimeVersion,
    createdAt: Updates.createdAt,
    isEmbedded: Updates.isEmbeddedLaunch,
  };
}
