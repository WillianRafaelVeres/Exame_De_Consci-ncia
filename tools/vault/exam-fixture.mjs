// Test-only storage. The app does not import this module.
export function createExamFixtureStorage(initial = null) {
  let payload = initial ? JSON.stringify(initial) : null;
  let intentions = null;
  let phase = 'open';
  let writes = 0;
  let sealed = false;
  const cycleId = 'test-only-cycle';
  return {
    inspect: () => ({ payload, phase, writes }),
    inspectIntentions: () => intentions,
    async authenticate(signal, purpose) {
      let closed = false;
      const ensure = (activeSignal, required) => {
        if (closed || signal.aborted || signal !== activeSignal || purpose !== required) throw new Error('fixture-closed');
        if (required === 'access' && phase !== 'open') throw new Error('fixture-sealed');
      };
      return {
        cycle: { id: cycleId, phase },
        close() { closed = true; },
        async readExamJournal(activeSignal) {
          ensure(activeSignal, 'access');
          return payload;
        },
        async replaceExamJournal(expected, next, activeSignal) {
          ensure(activeSignal, 'access');
          if (payload !== expected) return false;
          payload = next;
          writes++;
          return true;
        },
        async readRosaryIntentions(activeSignal) {
          ensure(activeSignal, 'access');
          return intentions;
        },
        async replaceRosaryIntentions(expected, replacement, activeSignal) {
          ensure(activeSignal, 'access');
          if (intentions !== expected) return false;
          intentions = replacement;
          return true;
        },
        async sealCycleForDiscard(activeSignal) {
          ensure(activeSignal, 'discard');
          phase = 'discard-pending';
          sealed = true;
        },
        async completeCycleDiscard(activeSignal) {
          ensure(activeSignal, 'discard');
          if (!sealed) throw new Error('fixture-not-sealed');
          phase = 'discarded';
          payload = null;
          intentions = null;
        },
        async verifyCycleDiscard(activeSignal) {
          ensure(activeSignal, 'discard');
          return phase === 'discarded' && payload === null && intentions === null
            ? { cycleId, keyUnavailable: true, artifactsCleared: true } : null;
        },
      };
    },
  };
}
