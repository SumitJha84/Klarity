import { create } from 'zustand';

const useComboStore = create((set, get) => ({
  comboCount: 0,
  multiplier: 1,
  lastFixTime: null,
  sessionFixes: 0,

  registerFix: () => {
    const state = get();
    const now = Date.now();
    const timeSinceLast = state.lastFixTime ? now - state.lastFixTime : Infinity;

    // Combo window: 60 seconds
    const newCount = timeSinceLast < 60000 ? state.comboCount + 1 : 1;
    let newMultiplier = 1;
    if (newCount >= 5) newMultiplier = 3;
    else if (newCount >= 3) newMultiplier = 2;

    set({
      comboCount: newCount,
      multiplier: newMultiplier,
      lastFixTime: now,
      sessionFixes: state.sessionFixes + 1
    });

    return { combo: newCount, multiplier: newMultiplier, changed: newMultiplier !== state.multiplier };
  },

  resetCombo: () => set({ comboCount: 0, multiplier: 1 }),
  resetSession: () => set({ comboCount: 0, multiplier: 1, sessionFixes: 0, lastFixTime: null }),
}));

export default useComboStore;
