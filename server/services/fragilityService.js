/**
 * Fragility Score Engine
 *
 * Calculates how "fragile" a fixed node is based on its misconception history.
 * Uses exponential time decay with frequency amplification.
 *
 * Formula per misconception entry m:
 *   active_weight(m) = base_weight × frequency × e^(-λ × days_since_resolved)
 *
 * Total fragilityScore = Σ active_weight(m)
 *
 * λ = 0.03 → half-life ≈ 23 days
 *   7 days  → 81% retained
 *   23 days → 50% retained
 *   60 days → 17% retained
 *   90 days → 7%  retained
 */

const LAMBDA = 0.03;
const FRAGILE_THRESHOLD = 0.3;
const THIN_ICE_THRESHOLD = 0.8;

/**
 * Calculate the fragility score for a single node.
 * Returns 0 if the node has no past misconceptions.
 */
function calculateFragilityScore(node) {
  const history = node.past_misconceptions;
  if (!history || history.length === 0) return 0;

  const now = Date.now();
  let totalWeight = 0;

  for (const m of history) {
    // If last_resolved_at is null, the misconception is currently active (unresolved relapse)
    // Treat as 0 days ago → full weight
    const resolvedAt = m.last_resolved_at ? new Date(m.last_resolved_at).getTime() : now;
    const daysSince = Math.max(0, (now - resolvedAt) / (1000 * 60 * 60 * 24));
    totalWeight += (m.base_weight || 1) * (m.frequency || 1) * Math.exp(-LAMBDA * daysSince);
  }

  return Math.round(totalWeight * 100) / 100;
}

/**
 * Map a numeric fragility score to a human-readable label.
 */
function getFragilityLabel(score) {
  if (score >= THIN_ICE_THRESHOLD) return 'thin_ice';
  if (score >= FRAGILE_THRESHOLD) return 'fragile';
  return 'stable';
}

/**
 * Enrich an array of Mongoose node documents with fragility_score and fragility_label.
 * Returns plain objects (calls toObject() on each document).
 */
function enrichNodesWithFragility(nodes) {
  return nodes.map(n => {
    const obj = typeof n.toObject === 'function' ? n.toObject() : n;
    const score = calculateFragilityScore(obj);
    return {
      ...obj,
      fragility_score: score,
      fragility_label: getFragilityLabel(score)
    };
  });
}

module.exports = {
  LAMBDA,
  FRAGILE_THRESHOLD,
  THIN_ICE_THRESHOLD,
  calculateFragilityScore,
  getFragilityLabel,
  enrichNodesWithFragility
};
