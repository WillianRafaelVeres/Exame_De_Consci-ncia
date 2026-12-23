// Test-only storage. The app does not import this module.
// Self-contained on purpose: private-exam-flow.mjs injects its source into the disposable tab.
export function createExamFixtureStorage(initial = null, { intentions = null, persistKey = null } = {}) {
  // With persistKey the "disk" survives a page reload, like a killed and reopened app.
  const saved = persistKey ? sessionStorage.getItem(persistKey) : null;
  const disk = saved ? JSON.parse(saved) : {
    payload: initial ? JSON.stringify(initial) : null, legacyIntentions: intentions, openIntentions: null,
    deposits: {}, phase: 'open', cycle: 1, writes: 0, stamps: 0, prompts: 0, failDeposits: false,
  };
  const persist = () => { if (persistKey) sessionStorage.setItem(persistKey, JSON.stringify(disk)); };
  let protectedScreen = false;
  return {
    inspect: () => ({ ...disk, deposits: { ...disk.deposits }, protectedScreen }),
    inspectIntentions: () => disk.openIntentions,
    update(change) { Object.assign(disk, change); persist(); },
    protectScreen() { protectedScreen = true; },
    hasLegacyIntentions: () => disk.legacyIntentions !== null,
    async deposit(key, payload) {
      if (disk.failDeposits) throw new Error('fixture-full');
      disk.deposits[key] = { payload, stamp: String(++disk.stamps) };
      persist();
    },
    open: {
      readIntentions: async () => disk.openIntentions,
      async replaceIntentions(expected, replacement) {
        if (disk.openIntentions !== expected) return false;
        disk.openIntentions = replacement;
        persist();
        return true;
      },
    },
    async authenticate(signal, purpose) {
      disk.prompts++;
      if (purpose === 'access' && disk.phase === 'retired') {
        disk.phase = 'open';
        disk.cycle++;
      }
      persist();
      const cycleId = 'test-only-cycle-' + disk.cycle;
      let closed = false;
      const ensure = (activeSignal, required) => {
        if (closed || signal.aborted || signal !== activeSignal) throw new Error('fixture-closed');
        if (required === 'access' && (purpose !== 'access' || disk.phase !== 'open')) throw new Error('fixture-sealed');
      };
      return {
        cycle: { id: cycleId, phase: disk.phase === 'retired' ? 'discarded' : disk.phase },
        close() { closed = true; },
        async readExamJournal(activeSignal) {
          ensure(activeSignal, 'access');
          return disk.payload;
        },
        async replaceExamJournal(expected, next, activeSignal) {
          ensure(activeSignal, 'access');
          if (disk.payload !== expected) return false;
          disk.payload = next;
          disk.writes++;
          persist();
          return true;
        },
        async readDeposits(activeSignal) {
          ensure(activeSignal, 'access');
          return Object.entries(disk.deposits).map(([key, { stamp, payload }]) => ({ key, stamp, payload }));
        },
        async removeDeposit(key, stamp, activeSignal) {
          ensure(activeSignal, 'access');
          if (disk.deposits[key]?.stamp !== stamp) return false;
          delete disk.deposits[key];
          persist();
          return true;
        },
        async readRosaryIntentions(activeSignal) {
          ensure(activeSignal, 'access');
          return disk.legacyIntentions;
        },
        async clearRosaryIntentions(activeSignal) {
          ensure(activeSignal, 'access');
          disk.legacyIntentions = null;
          persist();
        },
        async sealCycleForDiscard(activeSignal) {
          ensure(activeSignal, 'discard');
          if (disk.phase === 'open') {
            disk.deposits = {};
            disk.phase = 'discard-pending';
          }
          persist();
        },
        async completeCycleDiscard(activeSignal) {
          ensure(activeSignal, 'discard');
          if (disk.phase !== 'discard-pending') throw new Error('fixture-not-sealed');
          disk.phase = 'discarded';
          disk.payload = null;
          disk.legacyIntentions = null;
          persist();
        },
        async verifyCycleDiscard(activeSignal) {
          ensure(activeSignal, 'discard');
          if (disk.payload !== null || !['discarded', 'retired'].includes(disk.phase)) return null;
          disk.phase = 'retired';
          persist();
          return { cycleId, keyUnavailable: true, artifactsCleared: true };
        },
      };
    },
  };
}
