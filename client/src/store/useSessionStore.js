import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const LEVELS = [
  { level: 1, title: 'Novice', xp: 0 },
  { level: 2, title: 'Apprentice', xp: 150 },
  { level: 3, title: 'Scholar', xp: 350 },
  { level: 4, title: 'Expert', xp: 600 },
  { level: 5, title: 'Master', xp: 1000 },
  { level: 6, title: 'Legend', xp: 2000 },
];

function getLevel(xp) {
  let current = LEVELS[0];
  for (const l of LEVELS) {
    if (xp >= l.xp) current = l;
    else break;
  }
  return current;
}

function getNextLevel(xp) {
  for (const l of LEVELS) {
    if (xp < l.xp) return l;
  }
  return null;
}

/** v4 UUID; works on http://LAN (randomUUID() needs HTTPS or localhost). */
function createSessionUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = (i, j) =>
    [...bytes.subarray(i, j)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h(0, 4)}-${h(4, 6)}-${h(6, 8)}-${h(8, 10)}-${h(10, 16)}`;
}

const useSessionStore = create(
  persist(
    (set, get) => ({
      uuid: null,
      nickname: null,
      xp: 0,
      level: 1,
      levelTitle: 'Novice',
      streak: 0,
      freezeTokens: 1,
      misconceptionsFixed: 0,
      badges: [],
      onboarded: false,
      examType: null,
      subjects: [],
      integrity: 100,

      initSession: () => {
        const state = get();
        if (!state.uuid) {
          set({ uuid: createSessionUuid() });
        }
      },

      setNickname: (nickname) => set({ nickname }),

      addXP: (amount) => {
        const state = get();
        const newXP = state.xp + amount;
        const newLevelData = getLevel(newXP);
        const leveled = newLevelData.level > state.level;
        set({
          xp: newXP,
          level: newLevelData.level,
          levelTitle: newLevelData.title
        });
        return { leveled, newLevel: newLevelData };
      },

      setStreak: (streak) => set({ streak }),
      setIntegrity: (integrity) => set({ integrity }),
      setOnboarded: (val) => set({ onboarded: val }),
      setExamType: (type) => set({ examType: type }),
      setSubjects: (subjects) => set({ subjects }),
      incrementMisconceptionsFixed: () => set(s => ({ misconceptionsFixed: s.misconceptionsFixed + 1 })),
      addBadge: (badge) => set(s => ({ badges: [...s.badges, { id: badge, earned_at: new Date() }] })),

      getProgress: () => {
        const { xp } = get();
        const current = getLevel(xp);
        const next = getNextLevel(xp);
        if (!next) return 100;
        const range = next.xp - current.xp;
        const progress = xp - current.xp;
        return Math.round((progress / range) * 100);
      },

      LEVELS,
    }),
    { name: 'kdg-session' }
  )
);

export default useSessionStore;
