/**
 * Breviário — horas já rezadas (pedido original: "acompanhar as horas já rezadas").
 *
 * Guardado só no aparelho: { "AAAA-MM-DD": máscara de bits das 8 horas }. Registros com mais de
 * 3 anos são descartados para o arquivo não crescer para sempre.
 */
import { useCallback, useEffect, useState } from 'react';
import { getJson, setJson } from '../../services/storage';
import type { HourIndex } from '../repository';

const KEY = 'custodia:breviario:rezadas';
const KEEP_DAYS = 3 * 366;

type Store = Record<string, number>;
let store: Store = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load(): Promise<void> {
  if (!loading) {
    loading = getJson<Store>(KEY)
      .then((s) => {
        if (s && typeof s === 'object') store = s;
        listeners.forEach((l) => l());
      })
      .catch(() => undefined);
  }
  return loading;
}

function prune(s: Store): Store {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const out: Store = {};
  for (const [d, m] of Object.entries(s)) if (d >= cutoff && m) out[d] = m;
  return out;
}

export function isPrayed(mask: number, hour: HourIndex): boolean {
  return (mask & (1 << hour)) !== 0;
}

export function countPrayed(mask: number): number {
  let n = 0;
  for (let h = 0; h < 8; h++) if (mask & (1 << h)) n++;
  return n;
}

export async function setPrayed(date: string, hour: HourIndex, prayed: boolean): Promise<void> {
  await load();
  const mask = store[date] ?? 0;
  const next = prayed ? mask | (1 << hour) : mask & ~(1 << hour);
  store = prune({ ...store, [date]: next });
  listeners.forEach((l) => l());
  await setJson(KEY, store).catch(() => undefined);
}

/** Máscara das horas rezadas numa data, atualizada quando muda em qualquer tela. */
export function usePrayedHours(date: string): [number, (hour: HourIndex, prayed: boolean) => void] {
  const [mask, setMask] = useState<number>(store[date] ?? 0);
  useEffect(() => {
    const update = () => setMask(store[date] ?? 0);
    listeners.add(update);
    load().then(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, [date]);
  const toggle = useCallback((hour: HourIndex, prayed: boolean) => {
    setPrayed(date, hour, prayed);
  }, [date]);
  return [mask, toggle];
}
