import { useCallback } from 'react';
import useGraphStore from '../store/useGraphStore';

export default function useTimeMachine() {
  const snapshots = useGraphStore(s => s.snapshots);
  const currentIndex = useGraphStore(s => s.currentSnapshotIndex);
  const setSnapshotIndex = useGraphStore(s => s.setSnapshotIndex);
  const setGraph = useGraphStore(s => s.setGraph);

  const scrubTo = useCallback((index) => {
    if (index >= 0 && index < snapshots.length) {
      const snapshot = snapshots[index];
      setSnapshotIndex(index);
      // Restore graph from snapshot
      if (snapshot.nodes) {
        setGraph(snapshot.nodes, snapshot.edges || []);
      }
    }
  }, [snapshots, setSnapshotIndex, setGraph]);

  const getLabel = useCallback((index) => {
    if (!snapshots[index]) return '';
    const date = new Date(snapshots[index].captured_at);
    const now = new Date();
    const diff = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    const nodeCount = snapshots[index].nodes?.length || 0;
    if (diff === 0) return `Today — ${nodeCount} concepts`;
    if (diff === 1) return `Yesterday — ${nodeCount} concepts`;
    return `${diff} days ago — ${nodeCount} concepts`;
  }, [snapshots]);

  return {
    snapshots,
    currentIndex,
    scrubTo,
    getLabel,
    total: snapshots.length
  };
}
