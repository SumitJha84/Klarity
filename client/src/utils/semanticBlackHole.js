/**
 * "Semantic Black Hole" — high-weight misconceptions pull fixed/gap nodes and tint them void-purple.
 * Runs after layout (layoutstop). Uses absolute positions for compound graphs.
 */

const MAX_PULL_PX = 88;
const HOLE_WEIGHT_FLOOR = 8; // align with weighting "high" tier

function misconceptions(cy) {
  return cy.nodes().filter((n) => n.data('status') === 'misconception' && !n.isParent());
}

function pickBlackHoles(cy, fragilityMap) {
  const fmap = fragilityMap || {};
  const candidates = [];

  misconceptions(cy).forEach((ele) => {
    const id = ele.id();
    const fm = fmap[id];
    const w = fm != null ? Number(fm.weight) : Number(ele.data('weight')) || 0;
    const label = fm?.label;
    const rank = fm?.rank != null ? Number(fm.rank) : 999;
    const isHeavy =
      label === 'critical' ||
      label === 'high' ||
      w >= HOLE_WEIGHT_FLOOR ||
      rank <= 2;
    if (isHeavy) {
      candidates.push({ ele, score: w + (label === 'critical' ? 50 : label === 'high' ? 25 : 0) - rank * 0.5 });
    }
  });

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, 3).map((c) => ({ ele: c.ele, w: Math.max(c.score, HOLE_WEIGHT_FLOOR) }));
  }

  // Fallback: strongest misconception by fragility weight / node.weight so the effect is still demoable
  let best = null;
  misconceptions(cy).forEach((ele) => {
    const id = ele.id();
    const w = Number(fmap[id]?.weight) || Number(ele.data('weight')) || 0;
    if (!best || w > best.w) best = { ele, w };
  });
  if (best && best.w >= 3) return [{ ele: best.ele, w: Math.max(best.w, 6) }];
  if (best) return [{ ele: best.ele, w: 8 }];

  return [];
}

/**
 * @param {import('cytoscape').Core} cy
 * @param {Record<string, { weight?: number, label?: string, rank?: number }>} fragilityMap
 */
export function applySemanticBlackHole(cy, fragilityMap) {
  if (!cy) return;
  try {
    if (typeof cy.destroyed === 'function' && cy.destroyed()) return;
  } catch {
    return;
  }

  const bhEles = pickBlackHoles(cy, fragilityMap);

  cy.batch(() => {
    cy.nodes().removeClass(
      'semantic-void-light semantic-void-medium semantic-void-heavy semantic-black-hole'
    );

    if (bhEles.length === 0) return;

    bhEles.forEach(({ ele }) => ele.addClass('semantic-black-hole'));

    const victims = cy.nodes().filter((n) => {
      if (n.isParent() || !n.data('status')) return false;
      const s = n.data('status');
      return (s === 'fixed' || s === 'gap') && !n.hasClass('semantic-black-hole');
    });

    victims.forEach((v) => {
      if (typeof v.absolutePosition !== 'function') return;

      const vAbs = v.absolutePosition();
      let accX = 0;
      let accY = 0;
      let tw = 0;

      for (const { ele: h, w: hw } of bhEles) {
        if (typeof h.absolutePosition !== 'function') continue;
        const hAbs = h.absolutePosition();
        const dx = hAbs.x - vAbs.x;
        const dy = hAbs.y - vAbs.y;
        const dist = Math.hypot(dx, dy) + 45;
        const g = (hw / dist) * (hw / dist);
        accX += (dx / dist) * g;
        accY += (dy / dist) * g;
        tw += g;
      }

      if (tw < 1e-10) return;

      const pullX = (accX / tw) * 140;
      const pullY = (accY / tw) * 140;
      const mag = Math.hypot(pullX, pullY);
      const scale = mag > MAX_PULL_PX ? MAX_PULL_PX / mag : 1;
      v.absolutePosition({
        x: vAbs.x + pullX * scale,
        y: vAbs.y + pullY * scale,
      });

      v.removeClass('semantic-void-light semantic-void-medium semantic-void-heavy');
      const s = Math.min(mag * scale, MAX_PULL_PX);
      if (s > 38) v.addClass('semantic-void-heavy');
      else if (s > 16) v.addClass('semantic-void-medium');
      else v.addClass('semantic-void-light');
    });
  });
}
