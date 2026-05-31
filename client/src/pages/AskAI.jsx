import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useSessionStore from '../store/useSessionStore';
import useGraphStore from '../store/useGraphStore';
import useJourneyStore from '../store/useJourneyStore';
import { getApiBase } from '../lib/apiBase';

export default function AskAI() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [mode, setMode] = useState(null);          // 'standard' | 'deep' | null
  const [rootCause, setRootCause] = useState(null);
  const [graphUpdates, setGraphUpdates] = useState([]);
  const [sourceEntries, setSourceEntries] = useState([]);
  const [fetchedConcept, setFetchedConcept] = useState(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);

  const uuid = useSessionStore(s => s.uuid);
  const nodes = useGraphStore(s => s.nodes);
  const updateNodeStatus = useGraphStore(s => s.updateNodeStatus);
  const activeJourneyId = useJourneyStore(s => s.activeJourneyId);
  const API = getApiBase();

  const SUGGESTIONS = [
    'Why am I struggling with this?',
    'What should I fix first?',
    'Which misconceptions are most dangerous?',
    'Where did I go wrong?',
    'What will fixing this unlock?',
  ];

  const ask = async (q) => {
    const actualQuestion = q || question;
    if (!actualQuestion.trim() || !activeJourneyId) return;
    setLoading(true);
    setAnswer('');
    setMode(null);
    setRootCause(null);
    setGraphUpdates([]);
    setSourceEntries([]);
    setFetchedConcept(null);

    try {
      const res = await fetch(`${API}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ journeyId: activeJourneyId, question: actualQuestion })
      });
      const data = await res.json();

      setAnswer(data.answer);
      setMode(data.mode || 'standard');
      setRootCause(data.root_cause || null);
      setGraphUpdates(data.graph_updates || []);
      setSourceEntries(data.source_entries || []);
      setFetchedConcept(data.fetched_concept || null);
      setHistory(prev => [...prev, {
        q: actualQuestion,
        a: data.answer,
        mode: data.mode || 'standard'
      }]);
    } catch (err) {
      setAnswer('Failed to reach AI. Check your connection.');
      setMode('standard');
    }
    setLoading(false);
    setQuestion('');
  };

  const applyGraphUpdates = async () => {
    for (const update of graphUpdates) {
      // Find the node by concept name
      const node = nodes.find(n => n.concept === update.concept);
      if (!node) continue;

      try {
        await fetch(`${API}/api/graph/node/${node._id}/confidence`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            confidence: update.suggested_status === 'misconception' ? 20 : 50,
            status: update.suggested_status
          })
        });
        updateNodeStatus(node._id, update.suggested_status);
      } catch (err) {
        console.error('Failed to apply graph update:', err);
      }
    }
    setGraphUpdates([]); // Clear after applying
  };

  return (
    <div className="h-full overflow-y-auto p-4 pb-20 md:pb-4">
      <h1 className="text-2xl font-bold mb-1" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
        🤖 Ask AI
      </h1>
      <p className="text-sm mb-4" style={{ color: '#475569' }}>
        Your AI advisor knows this journey's graph — {nodes.length} nodes loaded
      </p>

      {/* Suggestions */}
      <div className="flex flex-wrap gap-2 mb-4">
        {SUGGESTIONS.map(s => (
          <button
            key={s}
            onClick={() => { setQuestion(s); ask(s); }}
            className="px-3 py-1.5 rounded-full text-[10px] transition-all hover:scale-105"
            style={{
              background: 'rgba(124, 58, 237, 0.08)',
              border: '1px solid rgba(124, 58, 237, 0.15)',
              color: '#a78bfa',
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="flex gap-2 mb-6">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ask()}
          placeholder="Ask about your knowledge graph..."
          className="flex-1 px-4 py-3 rounded-xl text-sm outline-none"
          style={{
            backgroundColor: '#111118',
            border: '1px solid rgba(255,255,255,0.08)',
            color: '#f1f5f9',
            fontFamily: "'JetBrains Mono', monospace",
          }}
        />
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => ask()}
          disabled={loading}
          className="px-5 py-3 rounded-xl text-sm font-bold"
          style={{
            background: loading ? 'rgba(124, 58, 237, 0.2)' : 'linear-gradient(135deg, #7c3aed, #6d28d9)',
            color: '#fff',
          }}
        >
          {loading ? '...' : '→'}
        </motion.button>
      </div>

      {/* Answer */}
      <AnimatePresence>
        {(answer || loading) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl p-5 mb-4"
            style={{
              background: mode === 'deep'
                ? 'linear-gradient(135deg, rgba(6, 182, 212, 0.06), rgba(124, 58, 237, 0.04))'
                : 'linear-gradient(135deg, rgba(124, 58, 237, 0.05), rgba(6, 182, 212, 0.03))',
              border: mode === 'deep'
                ? '1px solid rgba(6, 182, 212, 0.2)'
                : '1px solid rgba(124, 58, 237, 0.15)',
            }}
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>🧠</motion.span>
                <span className="text-sm" style={{ color: '#94a3b8' }}>Thinking...</span>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Mode badge */}
                {mode === 'deep' && (
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                      style={{ background: 'rgba(6, 182, 212, 0.15)', color: '#22d3ee', border: '1px solid rgba(6, 182, 212, 0.3)' }}>
                      🔬 Deep Analysis
                    </span>
                    {fetchedConcept && (
                      <span className="text-[10px]" style={{ color: '#64748b' }}>
                        Investigated: {fetchedConcept}
                      </span>
                    )}
                  </div>
                )}

                {/* Source pills — only in deep mode */}
                {sourceEntries.length > 0 && (
                  <div className="flex gap-2 flex-wrap mb-2">
                    {sourceEntries.map((date, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-full text-[10px]"
                        style={{ background: 'rgba(124, 58, 237, 0.1)', color: '#a78bfa', border: '1px solid rgba(124, 58, 237, 0.2)' }}>
                        📖 Journal: {date}
                      </span>
                    ))}
                  </div>
                )}

                {/* Root cause callout — only in deep mode */}
                {rootCause && (
                  <div className="rounded-xl p-3 mb-2" style={{
                    background: 'rgba(251, 146, 60, 0.06)',
                    border: '1px solid rgba(251, 146, 60, 0.15)'
                  }}>
                    <p className="text-[10px] uppercase tracking-widest mb-1" style={{ color: '#fb923c' }}>🔍 Root Cause</p>
                    <p className="text-sm leading-relaxed" style={{ color: '#f1f5f9' }}>{rootCause}</p>
                  </div>
                )}

                {/* Main answer */}
                <div className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: '#f1f5f9' }}>
                  {answer}
                </div>

                {/* Graph update suggestions */}
                {graphUpdates.length > 0 && (
                  <div className="rounded-xl p-3 mt-3" style={{
                    background: 'rgba(124, 58, 237, 0.06)',
                    border: '1px solid rgba(124, 58, 237, 0.2)'
                  }}>
                    <p className="text-[10px] uppercase tracking-widest mb-2" style={{ color: '#a78bfa' }}>
                      📊 AI found {graphUpdates.length} graph update{graphUpdates.length > 1 ? 's' : ''}
                    </p>
                    <div className="space-y-1 mb-3">
                      {graphUpdates.map((u, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs" style={{ color: '#cbd5e1' }}>
                          <span style={{ color: u.suggested_status === 'misconception' ? '#fb923c' : '#22c55e' }}>
                            {u.suggested_status === 'misconception' ? '🟠' : '🟢'}
                          </span>
                          <span>{u.concept} → {u.suggested_status}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={applyGraphUpdates}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:scale-105"
                      style={{
                        background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
                        color: '#fff'
                      }}
                    >
                      Apply to Graph
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* History */}
      {history.length > 1 && (
        <div className="space-y-3">
          <h3 className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>Previous Questions</h3>
          {history.slice(0, -1).reverse().map((h, i) => (
            <div key={i} className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
              <div className="flex items-center gap-2 mb-1">
                <p className="text-xs font-medium" style={{ color: '#a78bfa' }}>Q: {h.q}</p>
                {h.mode === 'deep' && (
                  <span className="px-1.5 py-0.5 rounded text-[8px]"
                    style={{ background: 'rgba(6, 182, 212, 0.1)', color: '#22d3ee' }}>deep</span>
                )}
              </div>
              <p className="text-xs" style={{ color: '#94a3b8' }}>{h.a?.slice(0, 150)}...</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
