import { useCallback } from 'react';
import { initializeDatabase as initializeLocalDatabase } from '../db';
import { useAppStore } from '../store/appStore';

export function useDatabase() {
  const {
    setActiveSinCount,
    setTodayExamDone,
    setLastConfessionDate,
    setLoaded,
    loaded,
  } = useAppStore();

  const refreshAppState = useCallback(async (): Promise<void> => {
    setActiveSinCount(0);
    setTodayExamDone(false);
    setLastConfessionDate(null);
    setLoaded(true);
  }, [setActiveSinCount, setTodayExamDone, setLastConfessionDate, setLoaded]);

  const initializeDatabase = useCallback(async (): Promise<void> => {
    await initializeLocalDatabase();
    await refreshAppState();
  }, [refreshAppState]);

  return { initializeDatabase, refreshAppState, loaded };
}
