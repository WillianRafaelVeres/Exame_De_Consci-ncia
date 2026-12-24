import type { VaultStatus } from './operations';

export type VaultAvailability = 'available' | 'android-version' | 'screen-lock' | 'authentication' | 'native-unavailable';

export const VAULT_UNAVAILABLE_MESSAGE =
  'O Cofre requer Android 11 ou posterior, bloqueio de tela e autenticação compatível.';

export function vaultAvailabilityMessage(reason: VaultAvailability): string {
  if (reason === 'android-version') return 'O Cofre requer Android 11 ou posterior.';
  if (reason === 'screen-lock') return 'Ative o PIN, a senha ou o padrão de bloqueio do Android e abra o Brisa novamente.';
  if (reason === 'authentication') return 'Configure uma credencial de tela ou biometria forte compatível e abra o Brisa novamente.';
  return VAULT_UNAVAILABLE_MESSAGE;
}

export function getVaultPreviewNotice(status: VaultStatus, reason: VaultAvailability = 'native-unavailable'): { title: string; message: string } {
  if (status === 'error') {
    return { title: 'Falha ao verificar o Cofre', message: 'O Cofre continua bloqueado.' };
  }
  if (status === 'unavailable') {
    return { title: 'Cofre indisponível', message: vaultAvailabilityMessage(reason) };
  }
  return {
    title: 'Cofre bloqueado',
    message: status === 'suspended'
      ? 'O Cofre fica bloqueado quando o app sai do primeiro plano.'
      : 'Use a senha ou a biometria do celular para ler os registros.',
  };
}

const publicStorageKeys = new Set([
  'brisa:exam',
  'brisa:preferences',
  'custodia:breviario:db',
  'custodia:breviario:prefs',
  // Quais Horas foram marcadas como rezadas em cada dia; sem texto pessoal.
  'custodia:breviario:rezadas',
  'custodia:prayers',
]);

export function isPublicStorageKey(key: string): boolean {
  return publicStorageKeys.has(key);
}
