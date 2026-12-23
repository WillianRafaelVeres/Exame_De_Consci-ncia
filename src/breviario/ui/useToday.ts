/** Breviário — hooks da virada do dia (regras em dayRollover.ts). */
import { useCallback, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { activeSelection, isOfficeStale, localTodayISO, selectDay } from './dayRollover';

type NextDay = string | null | ((previous: string | null) => string | null);

/** Como useState, para o dia escolhido na lista; a escolha perde a validade quando `today` muda. */
export function useSelectedDay(
  today: string,
  initial: () => string | null,
): [string | null, (next: NextDay) => void] {
  const [selection, setSelection] = useState(() => selectDay(initial()));
  const setSelectedDate = useCallback((next: NextDay) => {
    setSelection((previous) => selectDay(
      typeof next === 'function' ? next(activeSelection(previous, localTodayISO())) : next,
    ));
  }, []);
  return [activeSelection(selection, today), setSelectedDate];
}

/** Chama `onStale` quando o app volta, noutro dia, com uma hora antiga ainda aberta na tela. */
export function useStaleOffice(date: string, hour: number, onStale: () => void): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a data de abertura muda com a hora exibida
  const openedOn = useMemo(() => localTodayISO(), [date, hour]);
  useFocusEffect(useCallback(() => {
    let leftAt: Date | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt = new Date();
      if (state !== 'active' || !leftAt) return;
      const stale = isOfficeStale({ date, openedOn, leftAt, backAt: new Date() });
      leftAt = null;
      if (stale) onStale();
    });
    return () => subscription.remove();
  }, [date, openedOn, onStale]));
}
