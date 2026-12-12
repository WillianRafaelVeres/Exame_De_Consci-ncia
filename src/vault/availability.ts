import type { VaultStatus } from './operations';

// The Expo preview has no authenticated, backup-excluded private storage adapter.
export const VAULT_PERSISTENCE_AVAILABLE: boolean = false;

export const VAULT_UNAVAILABLE_MESSAGE =
  'O armazenamento protegido está indisponível nesta prévia. Seus registros privados ficam fora desta versão.';

export function getVaultPreviewNotice(status: VaultStatus): { title: string; message: string } {
  if (status === 'error') {
    return {
      title: 'Falha ao verificar o Cofre',
      message: 'O Cofre continua bloqueado.',
    };
  }
  if (status === 'unavailable') {
    return { title: 'Cofre indisponível', message: VAULT_UNAVAILABLE_MESSAGE };
  }
  return {
    title: 'Cofre bloqueado',
    message: status === 'suspended'
      ? 'O Cofre fica bloqueado quando o app sai do primeiro plano.'
      : VAULT_UNAVAILABLE_MESSAGE,
  };
}

const publicStorageKeys = new Set([
  'brisa:preferences',
  'custodia:breviario:db',
  'custodia:breviario:prefs',
  'custodia:prayers',
]);

export function isPublicStorageKey(key: string): boolean {
  return publicStorageKeys.has(key);
}
