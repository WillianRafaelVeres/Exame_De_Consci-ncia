/** Breviário — hooks de leitura do banco para as telas. */
import { useEffect, useState } from 'react';
import { BreviarioUnavailableError, getBreviario } from '../database';
import type { Day, DbInfo, HourIndex, OfficeHour } from '../repository';

export type Loadable<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T }
  | { state: 'out-of-range'; info: DbInfo }
  | { state: 'unavailable'; message: string }
  | { state: 'error'; message: string };

function errorState<T>(err: unknown): Loadable<T> {
  if (err instanceof BreviarioUnavailableError) return { state: 'unavailable', message: err.message };
  const detail = __DEV__ && err instanceof Error ? ` (${err.message})` : '';
  return { state: 'error', message: `Não foi possível abrir o Breviário.${detail}` };
}

/** O dia do calendário litúrgico. */
export function useBreviarioDay(date: string, retryKey = 0): Loadable<{ day: Day; info: DbInfo }> {
  const [value, setValue] = useState<Loadable<{ day: Day; info: DbInfo }>>({ state: 'loading' });
  useEffect(() => {
    let alive = true;
    setValue({ state: 'loading' });
    (async () => {
      try {
        const brev = await getBreviario();
        const info = await brev.getInfo();
        const day = await brev.getDay(date);
        if (!alive) return;
        setValue(day ? { state: 'ready', data: { day, info } } : { state: 'out-of-range', info });
      } catch (err) {
        if (alive) setValue(errorState(err));
      }
    })();
    return () => {
      alive = false;
    };
  }, [date, retryKey]);
  return value;
}

/** Uma hora do Ofício, com o dia do calendário. */
export function useOffice(
  date: string,
  hour: HourIndex,
  retryKey = 0,
): Loadable<{ office: OfficeHour; day: Day }> {
  const [value, setValue] = useState<Loadable<{ office: OfficeHour; day: Day }>>({ state: 'loading' });
  useEffect(() => {
    let alive = true;
    setValue({ state: 'loading' });
    (async () => {
      try {
        const brev = await getBreviario();
        const [office, day] = await Promise.all([brev.getOffice(date, hour), brev.getDay(date)]);
        if (!alive) return;
        if (!office || !day) setValue({ state: 'out-of-range', info: await brev.getInfo() });
        else setValue({ state: 'ready', data: { office, day } });
      } catch (err) {
        if (alive) setValue(errorState(err));
      }
    })();
    return () => {
      alive = false;
    };
  }, [date, hour, retryKey]);
  return value;
}
