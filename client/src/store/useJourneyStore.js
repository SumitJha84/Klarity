import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useJourneyStore = create(
  persist(
    (set, get) => ({
      journeys: [],
      activeJourneyId: null,

      setJourneys: (journeys) => set({ journeys }),

      setActiveJourney: (journeyId) => set({ activeJourneyId: journeyId }),

      clearActiveJourney: () => set({ activeJourneyId: null }),

      addJourney: (journey) => set(s => ({
        journeys: [journey, ...s.journeys]
      })),

      removeJourney: (journeyId) => set(s => ({
        journeys: s.journeys.filter(j => j.journey_id !== journeyId),
        activeJourneyId: s.activeJourneyId === journeyId ? null : s.activeJourneyId
      })),

      updateJourney: (journeyId, updates) => set(s => ({
        journeys: s.journeys.map(j =>
          j.journey_id === journeyId ? { ...j, ...updates } : j
        )
      })),

      getActiveJourney: () => {
        const { journeys, activeJourneyId } = get();
        return journeys.find(j => j.journey_id === activeJourneyId) || null;
      },
    }),
    { name: 'kdg-journeys' }
  )
);

export default useJourneyStore;
