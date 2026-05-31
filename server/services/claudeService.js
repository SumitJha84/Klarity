const OpenAI = require('openai');
const { jsonrepair } = require('jsonrepair');

const client = new OpenAI({
  baseURL: process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
  apiKey: process.env.NVIDIA_API_KEY,
});

const MODEL = 'openai/gpt-oss-20b';

const XP_TABLE = {
  paste_content: 10,
  fix_gap: 25,
  fix_misconception: 50,
  complete_mission: 75,
  seven_day_streak_bonus: 100,
  challenge_correct: 20,
  beat_boss: 500,
  export_brain: 5,
  voice_input: 15,
};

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

/**
 * Helper: call GPT-OSS-20B via NVIDIA NIM (OpenAI-compatible).
 * @param {import('openai').ChatCompletionMessageParam[]} messages
 * @param {number | { max_tokens?: number; maxTokens?: number; temperature?: number; response_format?: { type: string } }} [maxTokensOrOpts]
 */
async function callModel(messages, maxTokensOrOpts = 4096) {
  let max_tokens = 4096;
  let temperature = 0.7;
  let response_format;
  if (typeof maxTokensOrOpts === 'number') {
    max_tokens = maxTokensOrOpts;
  } else if (maxTokensOrOpts && typeof maxTokensOrOpts === 'object') {
    max_tokens = maxTokensOrOpts.max_tokens ?? maxTokensOrOpts.maxTokens ?? 4096;
    temperature = maxTokensOrOpts.temperature ?? 0.7;
    response_format = maxTokensOrOpts.response_format;
  }

  const params = {
    model: MODEL,
    messages,
    temperature,
    top_p: 1,
    max_tokens,
    stream: false,
  };
  if (response_format) params.response_format = response_format;

  const completion = await client.chat.completions.create(params);
  return completion.choices[0].message.content;
}

/** Strip ```json ... ``` wrappers the model sometimes adds. */
function stripMarkdownCodeFence(text) {
  const s = String(text || '').trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  return s;
}

/**
 * Extract first `{ ... }` with brace depth, respecting JSON string escapes.
 * Greedy `/\{[\s\S]*\}/` breaks when strings contain `}` or when prose follows JSON.
 */
function extractBalancedJsonObject(text) {
  const s = String(text || '');
  const start = s.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      continue;
    }
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

function stripTrailingCommas(json) {
  let out = json;
  let prev;
  do {
    prev = out;
    out = out.replace(/,\s*([\]}])/g, '$1');
  } while (out !== prev);
  return out;
}

/**
 * Parse model output that should be one JSON object (handles fences, bad commas, minor LLM damage).
 */
function parseModelJsonObject(content, context = 'model') {
  const cleaned = stripMarkdownCodeFence(content);
  let candidate = extractBalancedJsonObject(cleaned);
  if (!candidate) {
    const greedy = cleaned.match(/\{[\s\S]*\}/);
    candidate = greedy ? greedy[0] : cleaned;
  }
  if (!candidate || !candidate.trim()) {
    throw new Error(`No JSON object found (${context})`);
  }

  const attempts = [candidate, stripTrailingCommas(candidate)];
  for (const body of attempts) {
    try {
      return JSON.parse(body);
    } catch {
      /* try next */
    }
  }
  try {
    return JSON.parse(jsonrepair(candidate));
  } catch (e1) {
    try {
      return JSON.parse(jsonrepair(stripTrailingCommas(candidate)));
    } catch (e2) {
      throw new Error(`${context}: ${e2.message}`);
    }
  }
}

async function analyzeContent(text) {
  const systemPrompt = `You output a single JSON object only. No markdown, no commentary.
Rules:
- Use double quotes for all keys and string values.
- Inside string values, escape any " as \\" and use \\n for newlines — never raw line breaks inside a string.
- No trailing commas.
- "nodes" is an array of objects with: concept, domain, status (gap|misconception|fixed), confidence (0-100), optional misconception_text, optional fix_explanation, dependencies (string array), blocks (string array).
- "edges" is an array of { "from": "...", "to": "...", "type": "dependency" }.
- "summary" has total_concepts, gaps, misconceptions, fixed, relationships (numbers).`;

  const userPrompt = `Analyze this student-written content and return JSON in the agreed shape.

Student content:
${text}`;

  let content;
  try {
    content = await callModel(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { max_tokens: 16384, temperature: 0.25, response_format: { type: 'json_object' } }
    );
  } catch (e) {
    // Some OpenAI-compatible hosts reject response_format — retry without it.
    console.warn('analyzeContent: retry without response_format:', e.message);
    content = await callModel(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { max_tokens: 16384, temperature: 0.25 }
    );
  }

  try {
    const parsed = parseModelJsonObject(content, 'analyzeContent');
    if (!parsed || !Array.isArray(parsed.nodes)) {
      throw new Error('Invalid shape: expected { nodes: [...] }');
    }
    if (!Array.isArray(parsed.edges)) parsed.edges = [];
    if (!parsed.summary || typeof parsed.summary !== 'object') {
      parsed.summary = {
        total_concepts: parsed.nodes.length,
        gaps: parsed.nodes.filter((n) => n.status === 'gap').length,
        misconceptions: parsed.nodes.filter((n) => n.status === 'misconception').length,
        fixed: parsed.nodes.filter((n) => n.status === 'fixed').length,
        relationships: parsed.edges.length,
      };
    }
    return parsed;
  } catch (e) {
    console.error('GPT-OSS parse error:', e.message);
    console.error('Raw (first 800 chars):', String(content).slice(0, 800));
    throw new Error('Failed to parse GPT-OSS response');
  }
}

async function explainNode(node, relatedNodes) {
  const content = await callModel([{
    role: 'user',
    content: `You are a cognitive repair engine. A student has a broken concept node in their knowledge graph.

Node: "${node.concept}" (${node.domain})
Status: ${node.status}
${node.misconception_text ? `Misconception: ${node.misconception_text}` : ''}
Confidence: ${node.confidence}%
Dependencies: ${node.dependencies?.join(', ') || 'none'}
Blocks: ${node.blocks?.join(', ') || 'none'}
Related nodes in their graph: ${relatedNodes.map(n => `${n.concept} (${n.status})`).join(', ')}

Provide:
1. A clear explanation of WHY this node is broken (2-3 sentences)
2. The MINIMUM fix path — what exactly they need to understand
3. Which downstream concepts will be repaired once this is fixed
4. A danger assessment: how much damage this broken node causes to their overall understanding

Return JSON: { "why_broken": "...", "fix_path": "...", "cascade_impact": ["concept1", "concept2"], "danger_level": "critical|high|medium|low" }`
  }], 1024);

  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    return { why_broken: 'Analysis unavailable', fix_path: 'Review the concept fundamentals', cascade_impact: [], danger_level: 'medium' };
  }
}

async function generateChallenge(brokenNodes) {
  const content = await callModel([{
    role: 'user',
    content: `You are a diagnostic quiz engine. The user has these broken concept nodes:
${JSON.stringify(brokenNodes.map(n => ({ concept: n.concept, status: n.status, domain: n.domain, misconception_text: n.misconception_text })))}

Generate 5 multiple choice questions that specifically test whether these misconceptions/gaps are active.
For each question, identify WHICH node it targets.

Return ONLY valid JSON:
{ "questions": [{ "q": "question text", "options": ["A) ...", "B) ...", "C) ...", "D) ..."], "correct": 0, "targetNodeId": "mongo_id_here", "targetConcept": "concept name", "explanation": "why this is correct" }] }`
  }], 2048);

  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    return { questions: [] };
  }
}

async function generateExam(brokenNodes, allNodes) {
  const content = await callModel([{
    role: 'user',
    content: `Generate a 10-question mock exam targeting the student's weak areas.
Broken nodes: ${JSON.stringify(brokenNodes.map(n => ({ concept: n.concept, domain: n.domain, status: n.status })))}
All nodes: ${JSON.stringify(allNodes.map(n => ({ concept: n.concept, domain: n.domain })))}

Return JSON: {
  "title": "Brain Diagnostic Exam",
  "questions": [{
    "q": "question",
    "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
    "correct": 0,
    "targetConcept": "concept",
    "difficulty": "easy|medium|hard",
    "explanation": "why"
  }]
}`
  }]);

  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    return { title: 'Brain Diagnostic Exam', questions: [] };
  }
}

async function generateGhostNodes(existingNodes) {
  const content = await callModel([{
    role: 'user',
    content: `Analyze this knowledge graph and predict PREREQUISITE concepts that are missing but logically required.
Existing nodes: ${JSON.stringify(existingNodes.map(n => ({ concept: n.concept, domain: n.domain, dependencies: n.dependencies })))}

Return JSON: { "ghost_nodes": [{ "concept": "name", "domain": "domain", "required_by": ["concept1", "concept2"], "reason": "why this is needed" }] }`
  }], 2048);

  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    return { ghost_nodes: [] };
  }
}

/**
 * Pass 1 — Gateway Prompt.
 * AI sees question + graph summary (with fragility tags) ONLY.
 * If the question is factual/strategic → answers directly.
 * If diagnostic or about a fragile node → outputs [FETCH_EXPERIENCE: ConceptName].
 */
async function gatewayAsk(question, nodes) {
  const graphSummary = nodes.map(n => {
    let line = `${n.concept} (${n.status}, ${n.confidence}% confidence, ${n.domain})`;
    if (n.fragility_label === 'fragile') {
      line += ` ⚠ FRAGILE (past misconceptions, fragility score: ${n.fragility_score})`;
    } else if (n.fragility_label === 'thin_ice') {
      line += ` 🧊 THIN ICE (high relapse risk, fragility score: ${n.fragility_score})`;
    }
    return line;
  }).join('; ');

  const content = await callModel([{
    role: 'system',
    content: `You are a cognitive advisor for a student's knowledge graph.

Graph nodes: ${graphSummary}

RULES:
- If the question is factual, strategic, or answerable from the graph alone → answer directly (3-4 paragraphs max). Reference specific nodes by name.
- If the question is diagnostic AND would benefit from reading the student's actual writing (e.g. "why am I struggling?", "what am I misunderstanding?", "what do my notes say about X?", "where did I go wrong?") → do NOT answer yet. Instead output EXACTLY ONE line:
  [FETCH_EXPERIENCE: ConceptName]
  where ConceptName is the single most relevant concept to investigate from the graph.
- If a node is marked ⚠ FRAGILE or 🧊 THIN ICE, ALWAYS use [FETCH_EXPERIENCE] for any question about that concept — even if it shows status "fixed" and 100% confidence. The fragility score indicates the student has a history of relapsing on this concept and their understanding cannot be trusted.
- Never output the trigger AND an answer together. It's one or the other.`
  }, {
    role: 'user',
    content: question
  }], 1024);

  return content;
}

/**
 * Pure parser — detects the [FETCH_EXPERIENCE: ...] trigger in the gateway response.
 * Returns the concept name string, or null if no trigger found.
 */
function interceptJournalTrigger(text) {
  const match = text.match(/\[FETCH_EXPERIENCE:\s*(.+?)\]/);
  return match ? match[1].trim() : null;
}

/**
 * Pass 2 — Deep Reason Prompt.
 * AI sees question + graph + raw journal entries.
 * Returns structured JSON with root-cause analysis and optional graph updates.
 */
async function deepReasonAsk(question, nodes, journalEntries) {
  const graphSummary = nodes.map(n =>
    `${n.concept} (${n.status}, ${n.confidence}%, ${n.domain})${n.misconception_text ? ' — misconception: ' + n.misconception_text : ''}`
  ).join('\n');

  const journalText = journalEntries.length > 0
    ? journalEntries.map((e, i) =>
        `--- Entry ${i + 1} (${new Date(e.created_at).toLocaleDateString()}, ${e.source_type}) ---\n${e.raw_text}`
      ).join('\n\n')
    : '(No journal entries found for this concept)';

  const content = await callModel([{
    role: 'system',
    content: `You are a cognitive repair engine performing deep diagnosis.

Student's knowledge graph:
${graphSummary}

Raw journal entries from this student (oldest → newest):
${journalText}

Using BOTH the graph summary AND the student's own written words, answer their question.
Specifically:
1. Identify the exact phrase or wording in their journal that reveals the root misconception or confusion.
2. Explain why this wording reveals a deeper problem.
3. Suggest concrete fixes.
4. If any graph nodes should change status based on what you found, include them in graph_updates.

Return ONLY valid JSON:
{
  "answer": "Your detailed answer here (3-4 paragraphs)",
  "root_cause": "Student wrote '...' which reveals they believe...",
  "graph_updates": [
    { "concept": "ConceptName", "suggested_status": "misconception", "new_misconception_text": "what they got wrong", "new_fix_explanation": "the correct understanding" }
  ],
  "source_entries": ["2026-04-08", "2026-04-09"]
}

If no graph changes are needed, return graph_updates as an empty array.
If no journal entries were available, still provide your best analysis from the graph alone.`
  }, {
    role: 'user',
    content: question
  }], 2048);

  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) return JSON.parse(jsonMatch[0]);
    return JSON.parse(content);
  } catch (e) {
    // Graceful fallback — return the raw text as the answer
    return {
      answer: content,
      root_cause: null,
      graph_updates: [],
      source_entries: []
    };
  }
}

module.exports = { analyzeContent, explainNode, generateChallenge, generateExam, generateGhostNodes, gatewayAsk, interceptJournalTrigger, deepReasonAsk, XP_TABLE, LEVELS, getLevel };
