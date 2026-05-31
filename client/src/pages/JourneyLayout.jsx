import { useEffect } from 'react';
import { Outlet, useParams, useNavigate } from 'react-router-dom';
import useJourneyStore from '../store/useJourneyStore';
import useGraphStore from '../store/useGraphStore';
import { getApiBase } from '../lib/apiBase';

export default function JourneyLayout() {
  const { journeyId } = useParams();
  const navigate = useNavigate();
  const setActiveJourney = useJourneyStore(s => s.setActiveJourney);
  const clearActiveJourney = useJourneyStore(s => s.clearActiveJourney);
  const setNodes = useGraphStore(s => s.setNodes);
  const setEdges = useGraphStore(s => s.setEdges);
  const setSnapshots = useGraphStore(s => s.setSnapshots);
  const setIntegrity = useGraphStore(s => s.setIntegrity);
  const setFragilityMap = useGraphStore(s => s.setFragilityMap);
  const setLoading = useGraphStore(s => s.setLoading);
  const reset = useGraphStore(s => s.reset);

  const API = getApiBase();

  // On mount: set active journey and fetch graph data
  useEffect(() => {
    if (!journeyId) return;

    setActiveJourney(journeyId);
    setLoading(true);

    fetch(`${API}/api/graph/${journeyId}`)
      .then(r => r.json())
      .then(data => {
        if (data.nodes) setNodes(data.nodes);
        if (data.edges) setEdges(data.edges);
        if (data.snapshots) setSnapshots(data.snapshots);
        if (data.integrity !== undefined) setIntegrity(data.integrity);
        if (data.fragility_map) setFragilityMap(data.fragility_map);
      })
      .catch(err => {
        console.error('Failed to load journey graph:', err);
      })
      .finally(() => setLoading(false));

    // Cleanup: reset graph state on unmount (context isolation)
    return () => {
      reset();
      clearActiveJourney();
    };
  }, [journeyId, API, setActiveJourney, clearActiveJourney, setNodes, setEdges, setSnapshots, setIntegrity, setFragilityMap, setLoading, reset]);

  return (
    <div className="flex h-full min-h-0 min-w-0 w-full flex-1 flex-col">
      <Outlet />
    </div>
  );
}
