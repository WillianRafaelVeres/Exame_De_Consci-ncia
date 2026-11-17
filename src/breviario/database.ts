/**
 * Breviário — abre o banco do Ofício no aparelho (Etapa 8).
 *
 * O banco vem dentro do app (assets/breviario/breviario.db, ~16 MB) e é copiado, na primeira vez,
 * para a pasta de bancos do expo-sqlite com o nome do manifesto (breviario-<sha256>.db). Quando
 * uma atualização do app traz um banco novo, o nome muda: o novo é importado e o antigo, apagado.
 * O banco é só de leitura: o app nunca escreve nele.
 */
import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { getString, setString } from '../services/storage';
import { BREVIARIO_DB } from './dbManifest';
import { BreviarioRepository, type SqlAdapter } from './repository';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const DB_ASSET: number = require('../../assets/breviario/breviario.db');
const INSTALLED_KEY = 'custodia:breviario:db';

export class BreviarioUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BreviarioUnavailableError';
  }
}

let opening: Promise<BreviarioRepository> | null = null;

/** O repositório do Breviário (abre o banco na primeira chamada; as seguintes reutilizam). */
export function getBreviario(): Promise<BreviarioRepository> {
  if (!opening) {
    opening = openBreviario().catch((err) => {
      opening = null; // permite tentar de novo
      throw err;
    });
  }
  return opening;
}

async function openBreviario(): Promise<BreviarioRepository> {
  if (Platform.OS === 'web') {
    throw new BreviarioUnavailableError('O Breviário está disponível no aplicativo para Android e iOS.');
  }
  const name = BREVIARIO_DB.file;
  await SQLite.importDatabaseFromAssetAsync(name, { assetId: DB_ASSET });
  let db = await SQLite.openDatabaseAsync(name);
  if (!(await matchesManifest(db))) {
    // arquivo incompleto ou de outra versão com o mesmo nome: importa de novo
    await db.closeAsync();
    await SQLite.importDatabaseFromAssetAsync(name, { assetId: DB_ASSET, forceOverwrite: true });
    db = await SQLite.openDatabaseAsync(name);
    if (!(await matchesManifest(db))) {
      throw new BreviarioUnavailableError('O banco do Breviário instalado não confere com esta versão do app.');
    }
  }
  await removePreviousVersion(name);
  return new BreviarioRepository(adapter(db));
}

function adapter(db: SQLite.SQLiteDatabase): SqlAdapter {
  return {
    getFirst: <T>(sql: string, params: readonly (string | number)[]) => db.getFirstAsync<T>(sql, [...params]),
    getAll: <T>(sql: string, params: readonly (string | number)[]) => db.getAllAsync<T>(sql, [...params]),
  };
}

async function matchesManifest(db: SQLite.SQLiteDatabase): Promise<boolean> {
  try {
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      "SELECT key, value FROM meta WHERE key IN ('schema_version', 'range_start', 'range_end', 'pt_layer_built_at')",
    );
    const m = new Map(rows.map((r) => [r.key, r.value]));
    return (
      Number(m.get('schema_version')) === BREVIARIO_DB.schemaVersion &&
      m.get('range_start') === BREVIARIO_DB.rangeStart &&
      m.get('range_end') === BREVIARIO_DB.rangeEnd &&
      (m.get('pt_layer_built_at') ?? '') === BREVIARIO_DB.ptLayerBuiltAt
    );
  } catch {
    return false;
  }
}

async function removePreviousVersion(current: string): Promise<void> {
  try {
    const previous = await getString(INSTALLED_KEY);
    if (previous && previous !== current) {
      await SQLite.deleteDatabaseAsync(previous).catch(() => undefined);
    }
    if (previous !== current) await setString(INSTALLED_KEY, current);
  } catch {
    // limpeza é opcional: nunca impede abrir o Breviário
  }
}
