// The Expo preview has no authenticated, backup-excluded private storage adapter.
export const VAULT_PERSISTENCE_AVAILABLE: boolean = false;

export const VAULT_UNAVAILABLE_MESSAGE =
  'O armazenamento protegido está indisponível nesta prévia. Seus registros privados ficam fora desta versão.';

const publicStorageKeys = new Set([
  'brisa:preferences',
  'custodia:breviario:db',
  'custodia:breviario:prefs',
  'custodia:prayers',
]);

export function isPublicStorageKey(key: string): boolean {
  return publicStorageKeys.has(key);
}
