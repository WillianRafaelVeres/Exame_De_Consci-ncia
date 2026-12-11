import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useBrisaPreferences } from '../services/brisaPreferences';

export function useReducedMotion() {
  const { preferences } = useBrisaPreferences();
  const [systemEnabled, setSystemEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      receivedChange = true;
      setSystemEnabled(enabled);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => { if (active && !receivedChange) setSystemEnabled(enabled); },
      () => { if (active && !receivedChange) setSystemEnabled(false); },
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return { ready: systemEnabled !== null, reduced: preferences.reduceMotion || systemEnabled === true };
}
