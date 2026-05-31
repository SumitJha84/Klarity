/** Matches server/services/personaCardService.js — used when API export is unavailable. */

export const PERSONA_CARD_FORMAT = 'kdg-persona-card';
const VERSION = 1;

function buildTopologyFromNodes(rawNodes) {
  const conceptSet = new Set(rawNodes.map((n) => n.concept));
  return rawNodes.map((n) => ({
    concept: n.concept,
    domain: n.domain || 'General',
    dependencies: [...new Set((n.dependencies || []).filter((d) => conceptSet.has(d)))],
  }));
}

function computeMasterySequence(topology) {
  const concepts = topology.map((t) => t.concept);
  const conceptSet = new Set(concepts);
  const indegree = new Map();
  const children = new Map();
  for (const c of concepts) {
    indegree.set(c, 0);
    children.set(c, []);
  }
  for (const n of topology) {
    const deps = [...new Set(n.dependencies || [])].filter((d) => conceptSet.has(d));
    for (const d of deps) {
      children.get(d).push(n.concept);
      indegree.set(n.concept, (indegree.get(n.concept) || 0) + 1);
    }
  }
  const q = concepts.filter((c) => indegree.get(c) === 0);
  q.sort((x, y) => String(x).localeCompare(String(y)));
  const out = [];
  const seen = new Set();
  while (q.length) {
    const c = q.shift();
    if (seen.has(c)) continue;
    seen.add(c);
    out.push(c);
    const downs = [...(children.get(c) || [])].sort((x, y) => String(x).localeCompare(String(y)));
    for (const down of downs) {
      indegree.set(down, indegree.get(down) - 1);
      if (indegree.get(down) === 0) q.push(down);
    }
  }
  for (const c of [...concepts].sort((x, y) => String(x).localeCompare(String(y)))) {
    if (!seen.has(c)) out.push(c);
  }
  return out;
}

/**
 * @param {Array<{ concept: string, domain?: string, dependencies?: string[], status?: string }>} nodes — full graph nodes (include ghost ok; caller usually strips ghosts)
 * @param {{ display_name: string, domain?: string, emoji?: string }} meta
 */
export function buildPersonaCardBundleFromNodes(nodes, meta) {
  const topology = buildTopologyFromNodes(nodes);
  const mastery_sequence = computeMasterySequence(topology);
  return {
    format: PERSONA_CARD_FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    persona: {
      display_name: meta.display_name || 'My journey',
      domain: meta.domain || 'General',
      emoji: meta.emoji || '🧠',
      tagline:
        'Portable cognitive blueprint — dependency structure and mastery order only. Built locally when the API was unavailable.',
    },
    topology,
    mastery_sequence,
    alg: 'none',
  };
}
