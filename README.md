# KDG — Knowledge Dependency Graph
### *Brain Repair Kit*

> **Repair your mental model. Fix misconceptions, not just gaps.**

KDG is a full-stack AI-powered learning platform that scans what you *think* you know, maps knowledge dependencies as an interactive graph, pinpoints misconceptions (things you learned *wrong*) vs gaps (things you never learned), and gives you a gamified path to fix them.

---

## Project Status

### Multi-Journey Hub Refactoring — ✅ Complete

| Phase | Status |
|-------|--------|
| **Phase 1 — Data Layer** (Journey model, Node/Session schema updates, all routes scoped by `journeyId`) | ✅ Done |
| **Phase 2 — Client State** (`useJourneyStore`, `useGraphStore.reset()`) | ✅ Done |
| **Phase 3 — Routing & Pages** (`JourneyHub`, `JourneyLayout`, nested routes, journey-aware nav) | ✅ Done |
| **Phase 4 — Verification** (server/client compile, Journey CRUD API tested) | ✅ Done |

---

### Foundation — Graph Engine · **PHASE 1** — ✅ Complete

> **Commit:** `PHASE 1` · 14 files changed, 990 insertions, 72 deletions

| Component | Status |
|-----------|--------|
| **Data Model** — `weight`, `recurrence_count`, `domain_cross_factor` on Node; `fragility_map` on Journey | ✅ Done |
| **Kahn's Topological Sort** — replaced simple BFS cascade with O(V+E) topological sweep in `graphService.js` | ✅ Done |
| **Conflict Weighting Engine** — new `weightingService.js`; weight = `\|downstream\| × recurrence × domain_cross_factor` | ✅ Done |
| **Cascade XP** — 10 XP per cascade-resolved node (capped 200), awarded on fix | ✅ Done |
| **Real-time Resolution Cascade UI** — depth-aware ripple, golden glow → green resolve, `CascadeHUD`, particle trails | ✅ Done |
| **Cascade Audio** — `playCascadeTone(depth)` ascending tones + `playCascadeComplete()` arpeggio | ✅ Done |
| **Fragility Map** — journey-level `{ nodeId: { weight, label, rank } }` returned on every GET + fix | ✅ Done |

> **USP Unlocked — Real-time Resolution Cascade:** fix one node, watch the entire downstream graph turn green in a depth-by-depth ripple. Each cascade wave plays an ascending tone, fires particle trails along DAG edges, and ends with a victory arpeggio. The `CascadeHUD` shows live progress + XP earned.

---

## Table of Contents

- [Project Status](#project-status)
- [What It Does](#what-it-does)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Architecture Overview](#architecture-overview)
- [How Everything Connects](#how-everything-connects)
- [Backend — Server](#backend--server)
  - [Journey Routes](#journey-routes)
  - [API Routes](#api-routes)
  - [Data Models](#data-models)
  - [AI Services (GPT-OSS-20B)](#ai-services-gpt-oss-20b)
  - [Graph Logic](#graph-logic)
  - [Conflict Weighting Engine](#conflict-weighting-engine)
  - [Real-time: Battle Mode (Socket.io)](#real-time-battle-mode-socketio)
- [Frontend — Client](#frontend--client)
  - [Pages](#pages)
  - [Components](#components)
  - [State Management (Zustand)](#state-management-zustand)
  - [Hooks](#hooks)
  - [Utilities](#utilities)
- [Gamification System](#gamification-system)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [PWA Support](#pwa-support)

---

## What It Does

1. **Journey Hub** — create multiple independent knowledge graph journeys (e.g. "Quantum Physics", "AI Ethics"). Each is fully isolated — no data bleeds between journeys.
2. **Paste your notes / answers inside a journey** → GPT-OSS-20B AI (via NVIDIA NIM) analyses the text and updates that journey's graph
3. **Every concept becomes a node** in the journey's Knowledge Dependency Graph with one of 4 states:
   - 🔴 `gap` — you never learned it
   - 🟠 `misconception` — you learned it **wrong** (more dangerous than a gap)
   - 🟢 `fixed` — correctly understood
   - 👻 `ghost` — a prerequisite concept predicted by AI that you're missing
4. **Visualise the graph** — see which broken nodes block other concepts (cascade effect)
5. **Fix nodes** — when you fix a node, all downstream dependent concepts get a confidence boost automatically (BFS cascade)
6. **Gamify the repair** — earn XP, level up, maintain streaks, defeat Boss Nodes, compete on the Leaderboard
7. **Battle Mode** — real-time 2-player quiz battles via WebSocket (global, not journey-scoped)

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, Vite 7, TailwindCSS 4, Framer Motion, Zustand |
| **Graph Visualisation** | Cytoscape.js + react-cytoscapejs + cytoscape-cose-bilkent |
| **Real-time** | Socket.io (client + server) |
| **Backend** | Node.js, Express 5 |
| **Database** | MongoDB + Mongoose |
| **AI** | NVIDIA NIM — GPT-OSS-20B (`openai/gpt-oss-20b`) via OpenAI-compatible API |
| **PWA** | vite-plugin-pwa + Workbox |
| **Dev Runner** | concurrently (runs client + server together) |

---

## Project Structure

```
kdg/
├── package.json              # Root — runs both client & server via concurrently
│
├── client/                   # React frontend (Vite)
│   ├── index.html
│   ├── vite.config.js        # Vite + TailwindCSS + PWA config
│   ├── package.json
│   └── src/
│       ├── main.jsx          # App entry point
│       ├── App.jsx           # Router, layout wrapping, session init
│       ├── index.css         # Global styles
│       │
│       ├── pages/
│       │   ├── Dashboard.jsx     # Home: paste content, see results, quick stats
│       │   ├── GraphView.jsx     # Full-screen knowledge graph
│       │   ├── AskAI.jsx         # Chat with AI about your graph
│       │   ├── Missions.jsx      # Daily missions & challenges
│       │   └── BattleMode.jsx    # Real-time 2-player quiz battle
│       │
│       ├── components/
│       │   ├── layout/
│       │   │   ├── Sidebar.jsx         # Desktop nav sidebar
│       │   │   ├── BottomNav.jsx       # Mobile tab navigation
│       │   │   └── CommandPalette.jsx  # ⌘K quick-action palette
│       │   │
│       │   ├── graph/
│       │   │   ├── KDGGraph.jsx        # Cytoscape graph renderer
│       │   │   ├── NodeDrawer.jsx      # Node detail panel (fix, explain, history)
│       │   │   ├── ParticleCanvas.jsx  # Particle FX background
│       │   │   ├── TimeMachineSlider.jsx # Scrub through graph history
│       │   │   └── HeatmapOverlay.jsx  # Heatmap view (placeholder)
│       │   │
│       │   ├── gamification/
│       │   │   ├── XPBar.jsx           # XP progress bar
│       │   │   ├── XPToast.jsx         # Toast notifications (XP gain, level up, combo)
│       │   │   ├── StreakWidget.jsx     # Daily streak counter
│       │   │   ├── AchievementBadges.jsx # Badge display
│       │   │   ├── ChallengeMode.jsx   # AI-generated MCQ challenge
│       │   │   └── BossNode.jsx        # Weekly Boss Node display + HP bar
│       │   │
│       │   ├── exotic/
│       │   │   ├── VoiceInput.jsx      # Microphone → speech-to-text input
│       │   │   ├── ConceptRadio.jsx    # Random concept flashcard player
│       │   │   ├── MentalSandbox.jsx   # Free-form concept exploration
│       │   │   ├── BrainExport.jsx     # Export graph as JSON/PNG
│       │   │   ├── AnkiExport.jsx      # Export to Anki (placeholder)
│       │   │   ├── ExamSimulator.jsx   # Full exam simulator (placeholder)
│       │   │   └── SyllabusMapper.jsx  # Syllabus mapping (placeholder)
│       │   │
│       │   ├── leaderboard/
│       │   │   ├── Leaderboard.jsx     # Full leaderboard page
│       │   │   └── DomainLeaderboard.jsx # Per-domain view (placeholder)
│       │   │
│       │   └── shared/
│       │       ├── HealthRing.jsx      # SVG circular progress ring
│       │       ├── GlitchText.jsx      # CSS glitch text animation
│       │       └── SystemIntegrityBar.jsx # Brain integrity bar
│       │
│       ├── store/
│       │   ├── useSessionStore.js  # User session: UUID, XP, level, streak (persisted)
│       │   ├── useGraphStore.js    # Graph state: nodes, edges, snapshots, integrity
│       │   └── useComboStore.js    # Fix combo multiplier logic
│       │
│       ├── hooks/
│       │   ├── useXPEngine.js      # Award XP with combo multiplier + toast
│       │   ├── useVoiceInput.js    # Browser SpeechRecognition API wrapper
│       │   └── useTimeMachine.js   # Scrub graph snapshots by date
│       │
│       └── utils/
│           ├── particleEngine.js   # Canvas particle animation system
│           └── sonification.js     # Audio feedback (Web Audio API)
│
└── server/                   # Node.js + Express backend
    ├── index.js              # Server entry: Express, Socket.io, MongoDB connect
    ├── package.json
    │
    ├── models/
    │   ├── Journey.js        # Mongoose: journey schema (UUID-based, IndexedDB-portable)
    │   ├── Node.js           # Mongoose: knowledge node schema (journey_id field added)
    │   ├── Session.js        # Mongoose: user session schema (global XP/streak/badges)
    │   ├── Leaderboard.js    # Mongoose: weekly leaderboard schema
    │   └── JournalEntry.js   # Mongoose: raw experience store — queried by AskAI FETCH_EXPERIENCE
    │
    ├── routes/
    │   ├── journey.js        # CRUD /api/journey — list, create, update, delete, stats
    │   ├── upload.js         # POST /api/upload — analyse text, save nodes (journeyId-scoped)
    │   ├── graph.js          # GET/PATCH /api/graph/:journeyId — fetch & update graph
    │   ├── gamify.js         # GET/POST /api/gamify — XP, streak, Boss Node
    │   ├── challenge.js      # POST /api/challenge — AI MCQ generation (journeyId-scoped)
    │   ├── exam.js           # POST /api/exam — 10-question mock exam (journeyId-scoped)
    │   ├── leaderboard.js    # GET/POST /api/leaderboard — rankings
    │   └── export.js         # GET /api/export/brain — export graph data (journeyId-scoped)
    │
    └── services/
        ├── claudeService.js   # All GPT-OSS-20B AI calls via NVIDIA NIM (analysis, explain, quiz, ask)
        ├── graphService.js    # BFS cascade logic + integrity calculation (journeyId-scoped)
        └── fragilityService.js # Fragility Score engine — exponential decay over misconception history
```

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                      Browser (React)                     │
│                                                          │
│  JourneyHub (/)  ──► GET/POST /api/journey              │
│  JourneyLayout   ──► GET  /api/graph/:journeyId          │
│  Dashboard       ──► POST /api/upload  (journeyId)       │
│  AskAI           ──► POST /api/ask     (journeyId)       │
│  Missions        ──► POST /api/challenge (journeyId)     │
│  BattleMode      ──► WebSocket (socket.io) [global]      │
│  Leaderboard     ──► GET  /api/leaderboard [global]      │
│                                                          │
│  Zustand: Session | Journey | Graph | Combo              │
└──────────────────────────┬──────────────────────────────┘
                           │ HTTP + WebSocket
┌──────────────────────────▼──────────────────────────────┐
│                  Express Server (:5000)                  │
│                                                          │
│  journey.js    ──► Journey model (CRUD)                 │
│  claudeService ──► NVIDIA NIM API (GPT-OSS-20B)         │
│  graphService  ──► BFS cascade + integrity (per journey)│
│                                                          │
└──────────────────────────┬──────────────────────────────┘
                           │ Mongoose
┌──────────────────────────▼──────────────────────────────┐
│                       MongoDB                            │
│   Collections: journeys | nodes | sessions | leaderboards│
│                journalentries                            │
└─────────────────────────────────────────────────────────┘
```

---

## How Everything Connects

### Journey Navigation Flow

```
User opens app  →  JourneyHub (/)
  │  Fetches GET /api/journey/:uuid  →  list of Journey cards
  │
  │  Click a card
  ▼
/journey/:journeyId  →  JourneyLayout
  │  Sets activeJourneyId in useJourneyStore
  │  Fetches GET /api/graph/:journeyId
  │  Populates useGraphStore (nodes, edges, snapshots)
  │
  ├─  Dashboard  →  paste to update this journey
  ├─  GraphView  →  reads useGraphStore (already loaded)
  ├─  AskAI     →  POST /api/ask with journeyId
  └─  Missions  →  POST /api/challenge with journeyId

Navigate back to /
  →  JourneyLayout unmounts
  →  useGraphStore.reset() clears all graph state
  →  Context fully isolated from next journey opened
```

### The Core Upload Flow

```
User pastes text inside a journey
      │
      ▼
POST /api/upload  { text, uuid, journeyId, type }
      │
      ▼
claudeService.analyzeContent(text)
  → GPT-OSS-20B extracts concepts, detects gaps/misconceptions,
    maps dependencies and edges
      │
      ▼
Nodes saved to MongoDB (journey_id-scoped)
  → Relapse detection: if a 'fixed' node returns as 'misconception',
    past_misconceptions.frequency is incremented
      │
      ▼
JournalEntry saved to MongoDB
  → { journey_id, session_uuid, raw_text, concepts: [...extractedNames], source_type }
  → compound index on { journey_id, concepts } for fast FETCH_EXPERIENCE queries
      │
      ▼
Graph snapshot appended to Journey.graph_snapshots
Journey denormalized counts updated (node_count, gap_count, etc.)
XP awarded to session (global)
      │
      ▼
Response → React updates useGraphStore
  → KDGGraph re-renders with Cytoscape.js
  → XP toast fires
  → Misconception warning toasts fire
  → Journey card stats update in the Hub
```

### Fixing a Node

```
User clicks "Fix" on a node
      │
      ▼
PATCH /api/graph/node/:id/fix
      │
      ├─► Node.status = 'fixed', confidence = 100
      │
      ├─► graphService.calculateFixCascade(nodeId, journeyId)
      │     BFS through all nodes in *this journey*: if ALL
      │     dependencies of a blocked node are now fixed,
      │     boost its confidence by +20. If confidence ≥ 80,
      │     auto-mark as fixed.
      │
      ├─► Session.xp += 25 (gap) or 50 (misconception)  [global]
      │
      ├─► Journey denormalized counts refreshed
      │
      └─► If this node was the Boss Node:
            Session.xp += 500 bonus
            Badge 'boss_slayer' awarded
```

### Identity Model

- **Session UUID** — generated once, persisted in `localStorage`. Identifies the user globally across all journeys.
- **Journey ID** — a separate UUID per journey. All nodes, snapshots, and graphs belong to a `journey_id`.
- **No login required** — UUID is the identity. Journeys are stored per-UUID in MongoDB.

---

## Backend — Server

### Journey Routes

#### `GET /api/journey/:uuid`
List all journeys for a session, sorted by last opened.

#### `POST /api/journey`
Create a new journey.

**Body:** `{ uuid, title, emoji, domain, color, description }`

**Response:** `{ journey }` — includes `journey_id` (UUID), denormalized stats (all 0 initially), timestamps.

#### `PATCH /api/journey/:journeyId`
Update journey metadata (title, emoji, domain, color, description).

#### `DELETE /api/journey/:journeyId`
Delete a journey **and all its nodes**.

#### `GET /api/journey/:journeyId/stats`
Recalculate and return fresh node counts + integrity for a journey. Also updates the denormalized counts on the Journey document.

#### `PATCH /api/journey/:journeyId/open`
Mark a journey as last opened (updates `last_opened_at` timestamp for sorting).

---

### API Routes

#### `POST /api/upload`
Paste text or voice transcript for AI analysis within a journey.

**Body:** `{ text, uuid, journeyId, type: 'paste'|'voice' }`

**Response:**
```json
{
  "nodes": [...],
  "edges": [{ "source": "id1", "target": "id2", "type": "dependency" }],
  "summary": { "total_concepts": 14, "gaps": 5, "misconceptions": 3, "fixed": 6, "relationships": 9 },
  "xp_gained": 10
}
```

- Voice input awards `15 XP`, paste awards `10 XP`
- Saves a graph snapshot to `Journey.graph_snapshots` (max 50, per journey)
- Existing nodes within the journey are updated, new ones created
- Journey denormalized counts updated automatically

---

#### `GET /api/graph/:journeyId`
Fetch the full graph for a specific journey.

**Response:**
```json
{
  "nodes": [...],
  "edges": [{ "source": "...", "target": "...", "type": "dependency|logic_rot" }],
  "integrity": 78,
  "fragility_map": { "nodeId": { "weight": 12.5, "label": "critical", "rank": 1, "concept": "..." } },
  "snapshots": [...]
}
```

- Edge type `"logic_rot"` indicates a dependency edge where the source node is a misconception
- `fragility_map` is included on every graph fetch so the client has weighting data immediately

---

#### `PATCH /api/graph/node/:id/confidence`
Update confidence for a node (0–100).

---

#### `PATCH /api/graph/node/:id/fix`
Mark a node as fixed. Awards XP and triggers **Kahn's topological cascade**.

**Response includes:**
```json
{
  "node": {},
  "cascade": {
    "cascaded": [{"id": "...", "concept": "...", "oldStatus": "gap", "newStatus": "fixed", "depth": 0}],
    "levels": {"0": ["id1"], "1": ["id2"]},
    "totalResolved": 2,
    "maxDepth": 1
  },
  "fragility_map": {},
  "xp_gained": 50,
  "cascade_xp": 20,
  "total_xp": 70,
  "integrity": 84,
  "boss_killed": false
}
```

- `cascade_xp` = 10 XP × cascade-resolved nodes, capped at 200
- `total_xp` = `xp_gained` + `cascade_xp`
- `fragility_map` is rebuilt from scratch after every cascade

---

#### `GET /api/graph/node/:id/explain`
Ask GPT-OSS-20B to explain *why* a node is broken and what the fix path is.

**Response:**
```json
{
  "why_broken": "...",
  "fix_path": "...",
  "cascade_impact": ["concept1", "concept2"],
  "danger_level": "critical|high|medium|low"
}
```

---

#### `GET /api/gamify/streak?uuid=...`
Check/update daily streak. Awards 7-day streak bonus. Handles freeze tokens.

---

#### `POST /api/gamify/xp`
Award XP for a specific action.

**Body:** `{ uuid, action, amount }`

Valid actions: `paste_content (10)`, `fix_gap (25)`, `fix_misconception (50)`, `complete_mission (75)`, `seven_day_streak_bonus (100)`, `challenge_correct (20)`, `beat_boss (500)`, `export_brain (5)`, `voice_input (15)`

---

#### `GET /api/gamify/boss?uuid=...`
Returns the weekly Boss Node (the concept with lowest confidence). A new boss is set every Monday. Defeating the Boss awards +500 XP and the `boss_slayer` badge.

---

#### `POST /api/challenge`
GPT-OSS-20B generates 5 MCQs targeting your broken nodes.

---

#### `POST /api/exam`
GPT-OSS-20B generates a 10-question mock exam mixing all weak areas.

#### `POST /api/exam/submit`
Submit answers → updates node confidence (+15 correct, -10 wrong) → awards XP (`score × 20`).

---

#### `GET /api/leaderboard`
Query params: `filter`, `domain`, `type` (`xp`|`misconceptions`|`streak`)

#### `POST /api/leaderboard/register`
Opt-in with a nickname. Creates a weekly leaderboard entry (auto-expires after 7 days via MongoDB TTL index).

---

#### `GET /api/export/brain?journeyId=...`
Returns all nodes for a specific journey for client-side graph export (PNG/JSON).

---

#### `POST /api/ask`
Dual-stream graph-aware AI chat using the **Gateway + Interceptor** architecture with Fragility Scoring.

**Body:** `{ journeyId, question }`

**Flow:**
```
1. Enrich all nodes with Fragility Scores (fragilityService)

2. Thin-Ice fast-path check:
   If question mentions a node marked 🧊 THIN ICE (fragility_score ≥ 0.8)
   → skip gateway, query JournalEntry, run deepReasonAsk immediately
   → return { mode: 'deep', forced_reason: 'thin_ice', ... }

3. Pass 1 — Gateway:
   gatewayAsk(question, enrichedNodes)
   → AI sees graph with ⚠ FRAGILE / 🧊 THIN ICE annotations
   → Returns direct answer OR exactly: [FETCH_EXPERIENCE: ConceptName]

4. Standard answer path:
   interceptJournalTrigger → null
   → return { answer, mode: 'standard' }

5. Deep fetch path:
   interceptJournalTrigger → 'ConceptName'
   → JournalEntry.find({ journey_id, concepts: { $in: ['ConceptName'] } })
      .sort({ created_at: -1 }).limit(5)
   → Pass 2: deepReasonAsk(question, nodes, journalEntries)
   → return { answer, root_cause, graph_updates, source_entries, mode: 'deep' }
```

**Response (standard):**
```json
{ "answer": "...", "mode": "standard" }
```

**Response (deep):**
```json
{
  "answer": "...",
  "mode": "deep",
  "root_cause": "Student wrote '...' which reveals they believe...",
  "graph_updates": [{ "concept": "...", "suggested_status": "misconception", "new_misconception_text": "..." }],
  "source_entries": ["2026-04-08", "2026-04-09"],
  "fetched_concept": "ConceptName",
  "forced_reason": "thin_ice"  // only present on thin-ice fast-path
}
```

---

### Data Models

#### `Journey` *(updated — Phase 1)*
```js
{
  journey_id: String,         // crypto.randomUUID() — portable to IndexedDB
  session_uuid: String,       // links to parent session
  title: String,              // "Quantum Physics"
  description: String,
  emoji: String,              // card icon
  domain: String,             // "Physics", "CS", etc.
  color: String,              // accent hex color
  node_count: Number,         // denormalized for card display
  gap_count: Number,
  misconception_count: Number,
  fixed_count: Number,
  integrity: Number,          // cached 0–100
  fragility_map: Mixed,       // NEW (Phase 1): { nodeId: { weight, label, rank, concept } }
                              //   rebuilt on every upload + fix; used by AI for triage
  graph_snapshots: [{         // Time Machine history (max 50, per journey)
    captured_at: Date,
    nodes: Mixed,
    edges: Mixed
  }],
  created_at: Date,
  updated_at: Date,
  last_opened_at: Date
}
```

#### `Node` *(updated — Phase 1)*
```js
{
  session_uuid: String,         // links to session
  journey_id: String,           // links to journey — all queries scoped by this
  concept: String,              // e.g. "Newton's Third Law"
  domain: String,               // e.g. "Physics"
  status: 'gap' | 'misconception' | 'fixed' | 'ghost',
  confidence: Number,           // 0–100
  decay_rate: Number,           // default 0.05 (for future spaced repetition)
  // ── Conflict Weighting (Phase 1 — NEW) ──
  weight: Number,               // computed: |downstream| × recurrence_count × domain_cross_factor
  recurrence_count: Number,     // relapse cycles; starts at 1, incremented on each relapse
  domain_cross_factor: Number,  // 1.0 same-domain deps; 1.5 if deps span ≥2 domains
  // ────────────────────────────────────────
  dependencies: [String],       // concept names this node depends on
  blocks: [String],             // concept names this node blocks
  misconception_text: String,   // what the student got wrong (current)
  fix_explanation: String,      // correct understanding (current)
  past_misconceptions: [{       // full misconception history for Fragility Score
    text: String,               //   what they got wrong
    fix_text: String,           //   the correct understanding given at fix time
    frequency: Number,          //   relapse count (starts at 1, increments on relapse)
    base_weight: Number,        //   severity (1.0 = normal, 2.0 = critical)
    first_seen_at: Date,
    last_resolved_at: Date      //   null if currently unresolved (relapsed)
  }],
  is_boss: Boolean,             // is this the weekly Boss Node?
  focus_time_ms: Number,        // time spent studying this node
  created_at: Date,
  last_visited: Date
}
```

#### `Session` *(updated)*
```js
{
  uuid: String,               // unique session identifier (localStorage)
  nickname: String,
  xp: Number,                 // GLOBAL across all journeys
  level: Number,              // 1–6, GLOBAL
  streak: Number,             // daily login streak, GLOBAL
  last_active: Date,
  freeze_tokens: Number,      // protects streak for 1 missed day
  misconceptions_fixed: Number,
  domain_scores: Map,         // { "Physics": 80, "Math": 60 }
  primary_domain: String,
  badges: [{ id, earned_at }],
  boss_node_id: String,
  boss_expires_at: Date,
  active_journey_id: String,  // last opened journey (graph_snapshots moved to Journey)
  decay_rates: Map
}
```

#### `Leaderboard`
```js
{
  session_uuid: String,
  nickname: String,
  xp: Number,
  streak: Number,
  domain: String,
  misconceptions_fixed: Number,
  week_start: Date            // TTL index: auto-deletes after 7 days
}
```

#### `JournalEntry` *(NEW)*
```js
{
  journey_id:   String,    // links to Journey — all queries scoped here
  session_uuid: String,    // links to Session
  raw_text:     String,    // the full text pasted or transcribed by the user
  concepts:     [String],  // concept names extracted by AI during this upload session
  source_type:  String,    // 'paste' | 'voice'
  created_at:   Date
}
// Compound index: { journey_id: 1, concepts: 1 }
// → Powers the [FETCH_EXPERIENCE] query: find all entries in this journey
//   where the student has written about a given concept
```

---

### AI Services (GPT-OSS-20B)

All AI calls are in `server/services/claudeService.js` using **NVIDIA NIM** with model `openai/gpt-oss-20b` via an OpenAI-compatible endpoint (`https://integrate.api.nvidia.com/v1`).

| Function | Purpose |
|----------|---------|
| `analyzeContent(text)` | Extract concepts, classify status, map dependencies |
| `explainNode(node, relatedNodes)` | Explain why a node is broken + repair path |
| `generateChallenge(brokenNodes)` | Generate 5 targeted MCQs for broken nodes |
| `generateExam(brokenNodes, allNodes)` | Generate 10-question mock exam |
| `generateGhostNodes(existingNodes)` | Predict missing prerequisite concepts |
| `gatewayAsk(question, nodes)` | Pass 1 — answers directly or triggers `[FETCH_EXPERIENCE]` for journal retrieval |
| `interceptJournalTrigger(text)` | Parses the `[FETCH_EXPERIENCE: ConceptName]` trigger from gateway response |
| `deepReasonAsk(question, nodes, entries)` | Pass 2 — root-cause analysis using graph + raw journal text |

---

### Graph Logic

`server/services/graphService.js`

#### `calculateFixCascade(nodeId, journeyId)` *(rewritten — Kahn's Topological Sort)*

Replaced the old BFS confidence-boost approach with a true **Kahn's topological cascade** running in **O(V+E)**.

**Algorithm:**
1. Build adjacency list (concept → downstream node IDs) + in-degree map (unresolved dependency count per node)
2. Seed the queue with the just-fixed node
3. For each dequeued node, decrement in-degree of all its downstream children
4. When a child's in-degree reaches **0** (all upstream deps resolved) AND it is not already fixed → mark as `fixed`, confidence = 100
5. Batch-write all resolved nodes via a single `bulkWrite` call

Key differences from the old BFS:
- **Strict resolution**: a child only unlocks when ALL its upstream dependencies are fixed (no more +20 partial boosts)
- **Depth levels**: every cascade node is tagged with a depth (0 = direct child, 1 = grandchild, …) — this powers the ripple animation timing
- **O(V+E)** instead of the old O(V²) per-node dependency re-scan
- **Atomic batch write** via `Node.bulkWrite` instead of individual `findByIdAndUpdate` calls

**Return shape:**
```json
{
  "cascaded": [
    { "id": "...", "concept": "...", "oldStatus": "gap", "newStatus": "fixed", "newConfidence": 100, "depth": 0 },
    { "id": "...", "concept": "...", "oldStatus": "misconception", "newStatus": "fixed", "newConfidence": 100, "depth": 1 }
  ],
  "levels": { "0": ["id1", "id2"], "1": ["id3"] },
  "totalResolved": 3,
  "maxDepth": 1
}
```

#### `computeTopologicalOrder(journeyId)`
Returns the full topological ordering of all nodes in a journey. Used internally by the Weighting Engine to compute transitive downstream node counts.

#### `calculateIntegrity(journeyId)`
```
integrity = (fixed / total) × 100 − (misconceptions × 5)
```
Clamped to 0–100, calculated over nodes in the specified journey only.

---

### Conflict Weighting Engine

`server/services/weightingService.js` *(new)*

Computes the "danger weight" of every broken node and builds a journey-level fragility map that the AI uses to triage which warnings to surface first.

#### Weight Formula

```
weight = |downstream(node)| × recurrence_count × domain_cross_factor
```

| Variable | Meaning |
|----------|---------|
| `\|downstream\|` | Count of all **transitive** nodes that depend on this node (DFS through the DAG) |
| `recurrence_count` | How many times this node has cycled broken → fixed → broken. Starts at 1; incremented on each relapse detected in the upload route |
| `domain_cross_factor` | **1.0** if all dependencies share the same domain; **1.5×** if the node's dependency tree spans ≥ 2 distinct domains |

#### Weight → Label Mapping

| Weight | Label |
|--------|-------|
| 0 – 3 | `low` |
| 3 – 8 | `medium` |
| 8 – 15 | `high` |
| 15+ | `critical` |

#### Exports

| Function | Purpose |
|----------|---------|
| `calculateNodeWeight(node, allNodes)` | Compute weight for a single node |
| `buildFragilityMap(journeyId)` | Aggregate all non-fixed nodes, rank by weight, save `Journey.fragility_map`, return the map |
| `recalculateDomainCrossFactor(node, allNodes)` | Returns 1.0 or 1.5 based on cross-domain dependency spread |

#### Fragility Map Structure

```json
{
  "nodeId1": { "weight": 15.0, "label": "critical", "rank": 1, "concept": "Newton's Third Law" },
  "nodeId2": { "weight":  8.0, "label": "high",     "rank": 2, "concept": "Momentum" },
  "nodeId3": { "weight":  2.0, "label": "low",      "rank": 4, "concept": "Friction" }
}
```

Rebuilt automatically after every `POST /api/upload` and `PATCH /api/graph/node/:id/fix`. Returned in both the `GET /api/graph/:journeyId` and fix responses so the frontend always has the latest triage order.

#### Integration Points

- **Upload route** (`POST /api/upload`) — recalculates `domain_cross_factor` for all nodes after each upload; rebuilds the fragility map; increments `recurrence_count` on relapse
- **Fix route** (`PATCH /api/graph/node/:id/fix`) — rebuilds the fragility map after the cascade completes; injects `fragility_map`, `cascade_xp`, and `total_xp` into the response
- **Graph GET** (`GET /api/graph/:journeyId`) — returns `fragility_map` alongside nodes/edges so the frontend has weighting data on initial load

---

### Fragility Score Engine

`server/services/fragilityService.js`

Prevents "Knowledge Fragility Amnesia" — when a student fixes a misconception the node turns green, but the system remembers *how hard* it was to get there.

#### Formula

For each past misconception entry `m` on a node:

```
active_weight(m) = base_weight × frequency × e^(-λ × days_since_resolved)
```

| Variable | Meaning |
|----------|---------|
| `base_weight` | Initial severity (1.0–2.0) |
| `frequency` | Relapse count (starts at 1, increments each time the student re-makes the same error) |
| `λ` (lambda) | Decay constant = **0.03** (half-life ≈ 23 days) |
| `days_since_resolved` | Days since `last_resolved_at` (0 if currently relapsed) |

Total **Fragility Score** = `Σ active_weight(m)` across all `past_misconceptions`.

#### Decay Timeline

| Days Since Fix | Weight Retained |
|----------------|-----------------|
| 7 | 81% |
| 23 (half-life) | 50% |
| 60 | 17% |
| 90 | 7% |

#### Thresholds & AI Behaviour

| Score | Label | Effect |
|-------|-------|--------|
| 0–0.3 | **Stable** | Normal gateway behaviour |
| 0.3–0.8 | **Fragile** | `⚠ FRAGILE` tag in graph summary — AI biased toward `[FETCH_EXPERIENCE]` |
| 0.8+ | **Thin Ice** | Force-trigger: gateway is skipped entirely, deep journal analysis runs automatically |

#### Integration Points

- **Fix route** (`PATCH /api/graph/node/:id/fix`) — archives `misconception_text` into `past_misconceptions` before marking fixed
- **Upload route** (`POST /api/upload`) — detects relapses (fixed → misconception) and increments `frequency`
- **AskAI route** (`POST /api/ask`) — enriches nodes with fragility scores before the gateway prompt; force-triggers deep analysis for thin-ice nodes
- **Gateway prompt** — includes `⚠ FRAGILE` / `🧊 THIN ICE` tags so the AI is biased toward journal retrieval

---

### Real-time: Battle Mode (Socket.io)

Two-player quiz battles managed in-memory via `Map<roomId, room>`.

> **Note:** Battle Mode questions are currently **hardcoded** (5 preset general-knowledge questions covering physics, calculus, and chemistry). AI-generated battle questions are planned for a future iteration.

| Event (client → server) | Description |
|--------------------------|-------------|
| `join_room` | Join a battle room with a roomId |
| `answer_submitted` | Submit an answer for a question |
| `disconnect` | Auto-cleanup of empty rooms |

| Event (server → client) | Description |
|--------------------------|-------------|
| `player_joined` | Player count update |
| `player_left` | Notified when opponent disconnects mid-battle |
| `battle_start` | Game starts when 2 players join |
| `question_ready` | New question pushed to both players |
| `answer_result` | Score update after each answer |
| `battle_end` | Final scores + winner |

---

## Frontend — Client

### Pages

| Route | Page | Description |
|-------|------|-------------|
| `/` | `JourneyHub` | Journey cards grid — create, open, delete journeys |
| `/journey/:id` | `JourneyLayout > Dashboard` | Journey home: paste content, update graph, quick stats |
| `/journey/:id/graph` | `JourneyLayout > GraphView` | Full-screen Cytoscape graph (this journey's nodes only) |
| `/journey/:id/ask` | `JourneyLayout > AskAI` | Chat powered by graph-aware GPT-OSS-20B (this journey's context) |
| `/journey/:id/missions` | `JourneyLayout > Missions` | Daily missions, challenge mode, exam simulator |
| `/battle` | `BattleMode` | Real-time 2-player Socket.io quiz battle (global) |
| `/leaderboard` | `Leaderboard` | Weekly rankings filtered by XP, streak, or misconceptions fixed (global) |

---

### Components

#### Layout
- **`Sidebar`** — desktop navigation with journey title/emoji, journey-relative links, and "Back to Hub" button. Active link uses journey accent color. **Only rendered inside `/journey/:id` routes.**
- **`BottomNav`** — mobile tab bar with journey-relative links + Hub shortcut. **Only rendered inside `/journey/:id` routes.**
- **`CommandPalette`** — `⌘K` / `Ctrl+K` quick actions overlay. **Only rendered inside `/journey/:id` routes.**

#### Graph
- **`KDGGraph`** — Cytoscape.js graph. Node colours: red=gap, orange=misconception, green=fixed, purple=ghost. Clicking a node opens NodeDrawer. **Phase 1** adds cascade animation CSS classes (`.cascade-resolving` amber glow, `.cascade-resolved` green pulse, `.cascade-edge` edge highlight) with CSS transitions on border/background/size.
- **`NodeDrawer`** — Slide-in panel: node status, confidence, misconception text, fix explanation, cascade preview, "Fix" button, "Explain with AI" button
- **`ParticleCanvas`** — Canvas-based animated particles in the background. **Phase 1** adds `cascadeRipple(centerPos, targetPositions, delayMs)` — particles that travel from the fixed node outward toward each downstream child.
- **`TimeMachineSlider`** — Scrubs through saved graph snapshots chronologically
- **`CascadeHUD`** — **Phase 1 — NEW.** Glassmorphism overlay that appears when a cascade fires. Shows a live progress bar (gold while active, green on complete), resolved node count, cascade depth, and XP earned. Auto-dismisses after 5 seconds or on click.

#### Gamification
- **`XPBar`** — Animated XP progress bar with level title
- **`XPToast`** — Toast notification system: `xp_gain`, `level_up`, `combo`, `misconception`, `damage`
- **`StreakWidget`** — Flame streak counter + freeze token indicator
- **`AchievementBadges`** — Badge grid (boss_slayer, first_fix, etc.)
- **`ChallengeMode`** — Renders AI-generated MCQs, times answers, shows results
- **`BossNode`** — HP bar for the weekly Boss Node, defeat button

#### Exotic
- **`VoiceInput`** — Browser `webkitSpeechRecognition`, mic button, live transcript preview
- **`ConceptRadio`** — Randomly plays concepts from your graph like a radio station
- **`MentalSandbox`** — Free-form concept exploration scratchpad
- **`BrainExport`** — Exports your graph as JSON or triggers PNG download

#### Shared
- **`HealthRing`** — SVG circular arc showing a percentage value
- **`GlitchText`** — CSS animation that "glitches" text for misconception warnings
- **`SystemIntegrityBar`** — Linear bar showing brain integrity score

---

### State Management (Zustand)

#### `useSessionStore` (persisted to localStorage as `kdg-session`)
```js
{ uuid, nickname, xp, level, levelTitle, streak, freezeTokens,
  misconceptionsFixed, badges, onboarded, examType, subjects }
```
Global across all journeys. Methods: `initSession()`, `addXP(amount)`, `setStreak()`, `getProgress()`, `addBadge()`

#### `useJourneyStore` (persisted to localStorage as `kdg-journeys`)
```js
{ journeys, activeJourneyId }
```
Methods: `setJourneys()`, `setActiveJourney(id)`, `clearActiveJourney()`, `addJourney()`, `removeJourney()`, `updateJourney()`, `getActiveJourney()`

> **IndexedDB-ready**: all values are primitives/plain objects — no ObjectId references. Swap the persist storage adapter to IndexedDB with no schema changes.

#### `useGraphStore`
```js
{ nodes, edges, selectedNode, snapshots, currentSnapshotIndex,
  integrity, loading, drawerOpen,
  // Phase 1 — NEW
  cascadeActive, cascadeQueue, cascadeStats, fragilityMap }
```
Methods: `setGraph()`, `selectNode()`, `updateNodeStatus()`, `addSnapshot()`, `getStats()`, `reset()`

**Phase 1 cascade methods:**
- `startCascade(cascadeData)` — initialises cascade state with queue, stats, start time
- `advanceCascade(nodeId)` — removes a resolved node from the queue, increments resolved count
- `endCascade()` — clears all cascade state
- `setFragilityMap(map)` — stores the latest fragility map from the server

`reset()` also clears all cascade and fragility state — called by `JourneyLayout` on unmount to guarantee context isolation when switching journeys.

#### `useComboStore`
Tracks fix combos. Consecutive fixes increase the XP multiplier (1× → 2× → 3×...). Multiplier resets after a timeout.

---

### Hooks

| Hook | What it does |
|------|-------------|
| `useXPEngine` | Centralised XP awarding with combo multiplier + toast + server sync |
| `useVoiceInput` | Wraps browser SpeechRecognition with start/stop/reset controls |
| `useTimeMachine` | Lets you `scrubTo(index)` through saved graph snapshots |
| `useCascadeAnimation` | **Phase 1 — NEW.** Orchestrates the depth-by-depth cascade ripple on the Cytoscape graph. Applies `.cascade-resolving` (golden glow) → `.cascade-resolved` (green pulse) class transitions per depth level, fires particle bursts, plays ascending `playCascadeTone(depth)` audio, and triggers the completion arpeggio. Timing: 500ms per depth level. |

---

### Utilities

| File | What it does |
|------|-------------|
| `particleEngine.js` | Canvas particle system — spawns, moves, and fades particles |
| `sonification.js` | Web Audio API — plays tones based on node status (gap=low, fixed=high). **Phase 1** adds `playCascadeTone(depth)` (ascending tone per cascade depth, 400Hz + 50Hz/level) and `playCascadeComplete()` (C5→E5→G5→C6 arpeggio with sustained C4 pad) |

---

## Gamification System

### XP Table

| Action | XP |
|--------|----|
| Paste content | 10 |
| Voice input | 15 |
| Fix a gap | 25 |
| Fix a misconception | 50 |
| Complete a mission | 75 |
| 7-day streak bonus | 100 |
| Challenge correct answer | 20 |
| Defeat Boss Node | 500 |
| Export brain | 5 |

### Level Tiers

| Level | Title | XP Required |
|-------|-------|------------|
| 1 | Novice | 0 |
| 2 | Apprentice | 150 |
| 3 | Scholar | 350 |
| 4 | Expert | 600 |
| 5 | Master | 1,000 |
| 6 | Legend | 2,000 |

### Streak System
- Increment streak if returning the next day
- If a day is missed and `freeze_tokens > 0`, the freeze is consumed and the streak is preserved
- Every 7-day multiple triggers a +100 XP bonus

### Boss Node
- Weekly: the concept with the **lowest confidence** among broken nodes
- Displayed with an HP bar (HP = 100 − confidence)
- Expires and resets every Monday
- Defeating it awards +500 XP and the `boss_slayer` badge

### Combo Multiplier
Consecutive fixes within a time window multiply XP earned:
- 1 fix = 1× | 3 fixes = 2× | 5 fixes = 3× ...

---

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas URI)
- NVIDIA NIM API key (get one free at [build.nvidia.com](https://build.nvidia.com))

### Installation

```bash
# Clone the repo
git clone <repo-url>
cd kdg

# Install root dependencies (concurrently, nodemon)
npm install

# Install server dependencies
cd server && npm install && cd ..

# Install client dependencies
cd client && npm install && cd ..
```

### Run in Development

```bash
# From the root — starts both server (:5000) and client (:5173) together
npm run dev
```

Or run separately:
```bash
# Terminal 1 — backend
cd server && node index.js

# Terminal 2 — frontend
cd client && npm run dev
```

### Build for Production

```bash
npm run build
# Outputs to client/dist/
```

---

## Environment Variables

Create a `.env` file in the `server/` directory:

```env
NVIDIA_API_KEY=nvapi-...
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
MONGODB_URI=mongodb://localhost:27017/kdg
PORT=5000
```

Create a `.env` file in the `client/` directory (optional):

```env
VITE_API_URL=http://localhost:5000
```

> If `VITE_API_URL` is not set, the client defaults to `http://localhost:5000`.

---

## PWA Support

KDG is a **Progressive Web App**. Configured in `vite.config.js` via `vite-plugin-pwa`:

- **Install prompt** — add to home screen on mobile
- **Offline caching** — all JS/CSS/HTML/images cached via Workbox
- **API caching** — `/api/graph`, `/api/gamify`, `/api/leaderboard` use `NetworkFirst` strategy with 3-second timeout
- **Google Fonts** — cached with `StaleWhileRevalidate`
- **Theme** — dark (`#050508`), standalone display, portrait-primary orientation

---

## Key Design Decisions

| Decision | Reason |
|----------|--------|
| UUID identity (no auth) | Zero-friction onboarding — paste and go |
| Multi-journey hub (not single session) | Users study multiple subjects; isolation prevents data pollution |
| Journey UUID (not ObjectId) as primary key | String UUID is directly portable to IndexedDB — no schema migration needed later |
| Denormalized counts on Journey | Journey cards display stats without querying all nodes — fast Hub render |
| Graph snapshots on Journey (not Session) | Time Machine is per-journey; Session now holds only global XP/streak/badges |
| `useGraphStore.reset()` on unmount | Guarantees context isolation when switching journeys — no stale graph data |
| BFS cascade scoped to journeyId | Fixes in one journey never affect another journey's graph |
| MongoDB for graph data | Flexible schema for node status evolution |
| GPT-OSS-20B (NVIDIA NIM) over embeddings | Full natural language understanding of messy student writing; OpenAI-compatible API means easy model swaps |
| Misconceptions penalise integrity more | A wrong model is actively harmful, not just absent |
| Battle Mode / Leaderboard are global | These features have no journey context — they work across all knowledge |
| Zustand + localStorage | Session and journeys persist across refreshes without a login system |
| Cytoscape.js | Battle-tested graph layout; cose-bilkent handles complex dependency trees well |
| `JournalEntry` stores raw text per upload | The AskAI Gateway needs the student's *actual words* to diagnose root-cause misconceptions — the node graph only stores conclusions, not the evidence |
| Compound index on `{journey_id, concepts}` | Lets `[FETCH_EXPERIENCE]` do a single indexed query instead of a full collection scan |
| Dual-stream AskAI (Gateway → Deep) | Pass 1 is cheap (no DB read); Pass 2 only runs when the AI or Fragility Score decides journal context is needed — minimises unnecessary AI calls |
