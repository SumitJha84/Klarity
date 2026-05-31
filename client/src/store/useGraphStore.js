import { create } from 'zustand';

const useGraphStore = create((set, get) => ({
  nodes: [],
  edges: [],
  selectedNode: null,
  snapshots: [],
  currentSnapshotIndex: -1,
  integrity: 100,
  loading: false,
  drawerOpen: false,

  // Cascade state
  cascadeActive: false,
  cascadeQueue: [],
  cascadeStats: null,
  /** Frozen summary for CascadeHUD after animation ends (cascadeStats is cleared). */
  cascadeHudSnapshot: null,
  /** Node ids in cascade order for "View cascade path" focus. */
  cascadePathIds: [],
  fragilityMap: {},

  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),
  setLoading: (loading) => set({ loading }),

  selectNode: (node) => set({ selectedNode: node, drawerOpen: !!node }),
  closeDrawer: () => set({ selectedNode: null, drawerOpen: false }),

  setGraph: (nodes, edges) => set({ nodes, edges }),

  updateNodeStatus: (nodeId, status, confidence) => {
    set(state => ({
      nodes: state.nodes.map(n =>
        (n._id === nodeId || n.id === nodeId) ? { ...n, status: status || n.status, confidence: confidence ?? n.confidence } : n
      )
    }));
  },

  addSnapshot: (snapshot) => {
    set(state => ({
      snapshots: [...state.snapshots, snapshot],
      currentSnapshotIndex: state.snapshots.length
    }));
  },

  setSnapshots: (snapshots) => set({ snapshots, currentSnapshotIndex: snapshots.length - 1 }),
  setSnapshotIndex: (index) => set({ currentSnapshotIndex: index }),
  setIntegrity: (integrity) => set({ integrity }),

  getNodeById: (id) => get().nodes.find(n => n._id === id || n.id === id),

  getDomains: () => {
    const nodes = get().nodes;
    const domains = new Set(nodes.map(n => n.domain || 'General'));
    return Array.from(domains);
  },

  getNodesByStatus: (status) => get().nodes.filter(n => n.status === status),

  getStats: () => {
    const nodes = get().nodes;
    return {
      total: nodes.length,
      gaps: nodes.filter(n => n.status === 'gap').length,
      misconceptions: nodes.filter(n => n.status === 'misconception').length,
      fixed: nodes.filter(n => n.status === 'fixed').length,
      ghosts: nodes.filter(n => n.status === 'ghost').length,
    };
  },

  // Cascade methods
  startCascade: (cascadeData, meta = {}) =>
    set({
      cascadeActive: true,
      cascadeQueue: cascadeData.cascaded || [],
      cascadeHudSnapshot: null,
      cascadeStats: {
        totalResolved: cascadeData.totalResolved || 0,
        maxDepth: cascadeData.maxDepth ?? 0,
        levels: cascadeData.levels || {},
        startTime: Date.now(),
        resolved: 0,
        cascadeXP: meta.cascadeXP ?? 0,
        totalXP: meta.totalXP ?? 0,
        domainsCleared: meta.domainsCleared ?? 0,
      },
    }),

  advanceCascade: (nodeId) => {
    set(state => {
      const newQueue = state.cascadeQueue.filter(c => c.id !== nodeId);
      const resolved = (state.cascadeStats?.resolved || 0) + 1;
      return {
        cascadeQueue: newQueue,
        cascadeStats: state.cascadeStats ? { ...state.cascadeStats, resolved } : null,
      };
    });
  },

  endCascade: () =>
    set((state) => {
      const cs = state.cascadeStats;
      const snapshot =
        cs && cs.totalResolved > 0
          ? {
              totalResolved: cs.totalResolved,
              maxDepth: cs.maxDepth,
              resolved: cs.totalResolved,
              startTime: cs.startTime,
              cascadeXP: cs.cascadeXP ?? 0,
              totalXP: cs.totalXP ?? 0,
              domainsCleared: cs.domainsCleared ?? 0,
            }
          : null;
      return {
        cascadeActive: false,
        cascadeQueue: [],
        cascadeStats: null,
        cascadeHudSnapshot: snapshot,
      };
    }),

  clearCascadeHud: () =>
    set({ cascadeHudSnapshot: null, cascadePathIds: [] }),

  setFragilityMap: (fragilityMap) => set({ fragilityMap }),

  setCascadePathIds: (ids) => set({ cascadePathIds: ids }),

  reset: () => set({
    nodes: [], edges: [], selectedNode: null,
    snapshots: [], currentSnapshotIndex: -1,
    integrity: 100, loading: false, drawerOpen: false,
    cascadeActive: false,
    cascadeQueue: [],
    cascadeStats: null,
    cascadeHudSnapshot: null,
    cascadePathIds: [],
    fragilityMap: {},
  }),
}));

export default useGraphStore;
