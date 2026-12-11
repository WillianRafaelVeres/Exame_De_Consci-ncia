/** Breviário — preferências de leitura (idioma, tamanho da letra, marcas), salvas no aparelho. */
import { useEffect, useState } from 'react';
import { getJson, setJson } from '../../services/storage';

export type ReadingMode = 'pt' | 'bilingual' | 'la';

export interface BreviarioPrefs {
  mode: ReadingMode;
  /** multiplicador do tamanho da letra (0.85 a 1.6) */
  fontScale: number;
  /** destacar as linhas que são rascunho de tradução por IA */
  markDrafts: boolean;
  /** modo de aprendizado: explica cada parte da hora */
  learn: boolean;
}

/** Opções de idioma do Ofício, na ordem em que aparecem na tela. */
export const READING_MODES: { key: ReadingMode; label: string; a11y: string }[] = [
  { key: 'pt', label: 'Português', a11y: 'Só português' },
  { key: 'bilingual', label: 'Os dois', a11y: 'Português e latim' },
  { key: 'la', label: 'Latim', a11y: 'Só latim' },
];

export const DEFAULT_PREFS: BreviarioPrefs = { mode: 'bilingual', fontScale: 1, markDrafts: true, learn: false };
export const FONT_SCALE_MIN = 0.85;
export const FONT_SCALE_MAX = 1.6;

const KEY = 'custodia:breviario:prefs';
let current: BreviarioPrefs = DEFAULT_PREFS;
let loaded: Promise<void> | null = null;
let writes = Promise.resolve();
const listeners = new Set<(p: BreviarioPrefs) => void>();

function load(): Promise<void> {
  if (!loaded) {
    loaded = getJson<Partial<BreviarioPrefs>>(KEY)
      .then((saved) => {
        if (saved) current = sanitize({ ...DEFAULT_PREFS, ...saved });
        listeners.forEach((l) => l(current));
      })
      .catch((error: unknown) => {
        loaded = null;
        throw error;
      });
  }
  return loaded;
}

function sanitize(p: BreviarioPrefs): BreviarioPrefs {
  const mode: ReadingMode = p.mode === 'pt' || p.mode === 'la' ? p.mode : 'bilingual';
  const fontScale = Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, Number(p.fontScale) || 1));
  return {
    mode,
    fontScale: Math.round(fontScale * 100) / 100,
    markDrafts: p.markDrafts !== false,
    learn: p.learn === true,
  };
}

export function updatePrefs(patch: Partial<BreviarioPrefs>): void {
  void load()
    .then(() => {
      const next = sanitize({ ...current, ...patch });
      current = next;
      listeners.forEach((l) => l(next));
      writes = writes.then(() => setJson(KEY, next)).catch(() => undefined);
    })
    .catch(() => undefined);
}

/** Preferências compartilhadas entre as telas do Breviário. */
export function useBreviarioPrefs(): [BreviarioPrefs, (patch: Partial<BreviarioPrefs>) => void] {
  const [prefs, setPrefs] = useState<BreviarioPrefs>(current);
  useEffect(() => {
    listeners.add(setPrefs);
    void load().catch(() => undefined);
    setPrefs(current);
    return () => {
      listeners.delete(setPrefs);
    };
  }, []);
  return [prefs, updatePrefs];
}
