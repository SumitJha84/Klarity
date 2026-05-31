import { useRef, useCallback } from 'react';
import useGraphStore from '../store/useGraphStore';
import useSessionStore from '../store/useSessionStore';
import useComboStore from '../store/useComboStore';
import { useCascadeAnimation } from '../hooks/useCascadeAnimation';
import KDGGraph from '../components/graph/KDGGraph';
import NodeDrawer from '../components/graph/NodeDrawer';
import ParticleCanvas from '../components/graph/ParticleCanvas';
import TimeMachineSlider from '../components/graph/TimeMachineSlider';
import CascadeHUD from '../components/graph/CascadeHUD';
import BrainExport from '../components/exotic/BrainExport';
import BrainGraft from '../components/exotic/BrainGraft';
import { useParams } from 'react-router-dom';
import { useToast } from '../components/gamification/XPToast';
import { playFixSound } from '../utils/sonification';
import { getApiBase } from '../lib/apiBase';

export default function GraphView() {
  const { journeyId } = useParams();
  const cyRef = useRef(null);
  const particleRef = useRef(null);
  const selectedNode = useGraphStore(s => s.selectedNode);
  const selectNode = useGraphStore(s => s.selectNode);
  const closeDrawer = useGraphStore(s => s.closeDrawer);
  const updateNodeStatus = useGraphStore(s => s.updateNodeStatus);
  const setFragilityMap = useGraphStore(s => s.setFragilityMap);
  const addXP = useSessionStore(s => s.addXP);
  const registerFix = useComboStore(s => s.registerFix);
  const { addToast } = useToast();
  const { animateCascade } = useCascadeAnimation(cyRef, particleRef);

  const API = getApiBase();

  const handleNodeClick = useCallback((nodeData) => {
    selectNode(nodeData);
  }, [selectNode]);

  const handleFix = useCallback(async (node) => {
    const nodeId = node._id || node.id;
    const wasMisconception = node.status === 'misconception';

    // Visual: particle burst at node position
    if (cyRef.current && particleRef.current) {
      const cyNode = cyRef.current.getElementById(nodeId);
      if (cyNode && cyNode.length > 0) {
        const pos = cyNode.renderedPosition();
        particleRef.current.burst(pos.x, pos.y);
        playFixSound();
      }
    }

    // Update local state immediately (optimistic)
    updateNodeStatus(nodeId, 'fixed', 100);

    // Combo
    const { combo, multiplier, changed } = registerFix();
    if (changed && multiplier > 1) {
      addToast({ type: 'combo', message: `${multiplier}` });
    }

    // XP for the direct fix
    const xpGain = (wasMisconception ? 50 : 25) * multiplier;
    addXP(xpGain);
    addToast({ type: 'xp_gain', message: `${xpGain} XP — ${wasMisconception ? 'Misconception' : 'Gap'} fixed!` });

    // Server sync
    try {
      const res = await fetch(`${API}/api/graph/node/${nodeId}/fix`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();

      // Update fragility map
      if (data.fragility_map) {
        setFragilityMap(data.fragility_map);
      }

      if (data.cascade?.cascaded?.length > 0) {
        const cascadeXP = data.cascade_xp ?? 0;
        const totalXP = data.total_xp ?? xpGain + cascadeXP;

        if (cascadeXP > 0) {
          addXP(cascadeXP);
          addToast({
            type: 'xp_gain',
            message: `+${cascadeXP} XP — ${data.cascade.totalResolved} nodes cascaded!`
          });
        }

        const storeNodes = useGraphStore.getState().nodes;
        const domainsCleared = new Set(
          data.cascade.cascaded.map((c) => {
            const n = storeNodes.find(
              (x) => String(x._id || x.id) === String(c.id)
            );
            return n?.domain || 'General';
          })
        ).size;

        animateCascade(data.cascade, {
          originNodeId: nodeId,
          cascadeXP,
          totalXP,
          domainsCleared,
        });
      }
    } catch (err) {
      /* offline-safe */
    }

    closeDrawer();
  }, [
    updateNodeStatus,
    setFragilityMap,
    registerFix,
    addXP,
    addToast,
    closeDrawer,
    API,
    animateCascade,
  ]);

  return (
    <div className="relative flex min-h-0 min-w-0 h-full w-full flex-1 flex-col overflow-hidden">
      {/* Particle Overlay */}
      <ParticleCanvas ref={particleRef} />

      {/* Graph — flex-1 + min-h-0/min-w-0 + relative so the canvas can absolute-fill (avoids 600×600 frame). */}
      <div className="relative min-h-0 min-w-0 w-full flex-1 overflow-hidden">
        <KDGGraph onNodeClick={handleNodeClick} cyRef={cyRef} />
      </div>

      {/* Time Machine */}
      <TimeMachineSlider />

      {/* Cascade HUD */}
      <CascadeHUD cyRef={cyRef} />

      {/* Export buttons — top right */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
        <BrainGraft journeyId={journeyId} />
        <BrainExport cyRef={cyRef} />
      </div>

      {/* Node Drawer */}
      {selectedNode && (
        <NodeDrawer
          node={selectedNode}
          onClose={closeDrawer}
          onFix={handleFix}
          cyRef={cyRef}
        />
      )}
    </div>
  );
}
