import { useCallback, useRef, useEffect } from 'react';
import useGraphStore from '../store/useGraphStore';
import { playCascadeTone, playCascadeComplete } from '../utils/sonification';

/** ms between cascade depth levels (ripple wave). */
const DEPTH_DELAY = 500;
/** Golden pulse duration before flipping to green. */
const RESOLVE_DELAY = 400;

function clearAllTimeouts(ref) {
  ref.current.forEach(clearTimeout);
  ref.current = [];
}

function schedule(ref, fn, ms) {
  ref.current.push(setTimeout(fn, ms));
}

/**
 * Cascade ripple: gold edges → green resolve, stream particles, rising tones, completion arpeggio.
 *
 * @param {React.RefObject} cyRef
 * @param {React.RefObject} particleRef
 */
export function useCascadeAnimation(cyRef, particleRef) {
  const updateNodeStatus = useGraphStore(s => s.updateNodeStatus);
  const startCascade = useGraphStore(s => s.startCascade);
  const advanceCascade = useGraphStore(s => s.advanceCascade);
  const endCascade = useGraphStore(s => s.endCascade);
  const setCascadePathIds = useGraphStore(s => s.setCascadePathIds);
  const timeoutIdsRef = useRef([]);

  useEffect(() => () => clearAllTimeouts(timeoutIdsRef), []);

  /**
   * @param {object} cascadeData — { cascaded, levels, totalResolved, maxDepth }
   * @param {object} [opts]
   * @param {string} [opts.originNodeId] — manually fixed node (ripple source for first wave)
   * @param {number} [opts.cascadeXP]
   * @param {number} [opts.totalXP]
   * @param {number} [opts.domainsCleared]
   */
  const animateCascade = useCallback(
    (cascadeData, opts = {}) => {
      if (!cascadeData?.cascaded?.length) return;

      clearAllTimeouts(timeoutIdsRef);

      const { originNodeId, cascadeXP = 0, totalXP = 0, domainsCleared = 0 } = opts;

      startCascade(cascadeData, { cascadeXP, totalXP, domainsCleared });
      setCascadePathIds(cascadeData.cascaded.map((c) => c.id));

      const cy = cyRef?.current;
      const { cascaded, maxDepth } = cascadeData;

      const depthGroups = {};
      for (const item of cascaded) {
        const d = item.depth ?? 0;
        if (!depthGroups[d]) depthGroups[d] = [];
        depthGroups[d].push(item);
      }

      const sortedDepths = Object.keys(depthGroups)
        .map(Number)
        .sort((a, b) => a - b);

      const depthPositions = (depth) => {
        const items = depthGroups[depth] || [];
        const positions = [];
        if (!cy) return positions;
        for (const item of items) {
          const cyNode = cy.getElementById(item.id);
          if (cyNode && cyNode.length > 0) {
            positions.push(cyNode.renderedPosition());
          }
        }
        return positions;
      };

      const centroid = (positions) => {
        if (!positions.length) return null;
        let x = 0;
        let y = 0;
        positions.forEach((p) => {
          x += p.x;
          y += p.y;
        });
        return { x: x / positions.length, y: y / positions.length };
      };

      let finishAt = 0;

      sortedDepths.forEach((depth, depthIndex) => {
        const items = depthGroups[depth];
        const depthDelay = depth * DEPTH_DELAY;

        let rippleFrom = null;
        if (depthIndex === 0) {
          if (cy && originNodeId) {
            const origin = cy.getElementById(originNodeId);
            if (origin && origin.length > 0) {
              rippleFrom = origin.renderedPosition();
            }
          }
        } else {
          const prevDepth = sortedDepths[depthIndex - 1];
          rippleFrom = centroid(depthPositions(prevDepth));
        }

        const targets = depthPositions(depth);

        schedule(timeoutIdsRef, () => {
          if (cy) {
            for (const item of items) {
              const cyNode = cy.getElementById(item.id);
              if (cyNode && cyNode.length > 0) {
                cyNode.addClass('cascade-resolving');
                cyNode.incomers('edge').addClass('cascade-edge');
              }
            }
          }

          if (particleRef?.current && rippleFrom && targets.length > 0) {
            particleRef.current.cascadeRipple(rippleFrom, targets, 70);
          }

          playCascadeTone(depth);
        }, depthDelay);

        schedule(timeoutIdsRef, () => {
          if (cy) {
            for (const item of items) {
              const cyNode = cy.getElementById(item.id);
              if (cyNode && cyNode.length > 0) {
                cyNode.removeClass('cascade-resolving');
                cyNode.addClass('cascade-resolved');

                const incoming = cyNode.incomers('edge');
                incoming.removeClass('cascade-edge');
                incoming.addClass('cascade-edge-resolved');

                cyNode.data('status', 'fixed');
                cyNode.data('confidence', 100);

                if (particleRef?.current) {
                  const pos = cyNode.renderedPosition();
                  particleRef.current.burstGreen(pos.x, pos.y);
                }
              }
            }
          }

          for (const item of items) {
            updateNodeStatus(item.id, 'fixed', 100);
            advanceCascade(item.id);
          }
        }, depthDelay + RESOLVE_DELAY);

        schedule(timeoutIdsRef, () => {
          if (!cy) return;
          for (const item of items) {
            const cyNode = cy.getElementById(item.id);
            if (cyNode && cyNode.length > 0) {
              cyNode.removeClass('cascade-resolved');
              cyNode.incomers('edge').removeClass('cascade-edge-resolved');
            }
          }
        }, depthDelay + DEPTH_DELAY + 250);

        finishAt = Math.max(
          finishAt,
          depthDelay + RESOLVE_DELAY + DEPTH_DELAY + 350
        );
      });

      const deepest = sortedDepths.length
        ? Math.max(...sortedDepths, maxDepth ?? 0)
        : maxDepth ?? 0;
      const tail = deepest * DEPTH_DELAY + RESOLVE_DELAY + 550;
      const endMs = Math.max(finishAt, tail);

      schedule(timeoutIdsRef, () => {
        playCascadeComplete();
        endCascade();
      }, endMs);
    },
    [
      cyRef,
      particleRef,
      updateNodeStatus,
      startCascade,
      advanceCascade,
      endCascade,
      setCascadePathIds,
    ]
  );

  const cancelCascade = useCallback(() => {
    clearAllTimeouts(timeoutIdsRef);
    endCascade();
  }, [endCascade]);

  return { animateCascade, cancelCascade };
}
