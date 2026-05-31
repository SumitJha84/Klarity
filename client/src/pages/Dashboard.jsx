import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import useSessionStore from '../store/useSessionStore';
import useGraphStore from '../store/useGraphStore';
import useJourneyStore from '../store/useJourneyStore';
import HealthRing from '../components/shared/HealthRing';
import VoiceInput from '../components/exotic/VoiceInput';
import ConceptRadio from '../components/exotic/ConceptRadio';
import MentalSandbox from '../components/exotic/MentalSandbox';
import { useToast } from '../components/gamification/XPToast';
import GlitchText from '../components/shared/GlitchText';
import { getApiBase } from '../lib/apiBase';

export default function Dashboard() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const uuid = useSessionStore(s => s.uuid);
  const addXP = useSessionStore(s => s.addXP);
  const setNodes = useGraphStore(s => s.setNodes);
  const setEdges = useGraphStore(s => s.setEdges);
  const addSnapshot = useGraphStore(s => s.addSnapshot);
  const stats = useGraphStore(s => s.getStats);
  const nodes = useGraphStore(s => s.nodes);
  const activeJourneyId = useJourneyStore(s => s.activeJourneyId);
  const activeJourney = useJourneyStore(s => s.getActiveJourney)();
  const updateJourney = useJourneyStore(s => s.updateJourney);
  const navigate = useNavigate();
  const { addToast } = useToast();

  const API = getApiBase();

  const handleUpload = useCallback(async (inputText, type = 'paste') => {
    if (!inputText?.trim() || !activeJourneyId) return;
    setLoading(true);

    try {
      const res = await fetch(`${API}/api/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText, uuid, journeyId: activeJourneyId, type })
      });
      const data = await res.json();

      if (data.nodes) {
        // Merge with existing nodes
        const existingIds = new Set(nodes.map(n => n._id));
        const newNodes = data.nodes.filter(n => !existingIds.has(n._id));
        const updatedExisting = nodes.map(n => {
          const updated = data.nodes.find(u => u._id === n._id);
          return updated || n;
        });
        const allNodes = [...updatedExisting, ...newNodes];
        setNodes(allNodes);

        if (data.edges) {
          setEdges(data.edges);
        }

        // Add to Time Machine
        addSnapshot({ captured_at: new Date(), nodes: allNodes, edges: data.edges || [] });

        setResult(data.summary);
        addXP(data.xp_gained || 10);
        addToast({
          type: 'xp_gain',
          message: `${data.xp_gained || 10} XP — Content analyzed!`
        });

        // Update journey card stats
        const nonGhost = allNodes.filter(n => n.status !== 'ghost');
        updateJourney(activeJourneyId, {
          node_count: nonGhost.length,
          gap_count: nonGhost.filter(n => n.status === 'gap').length,
          misconception_count: nonGhost.filter(n => n.status === 'misconception').length,
          fixed_count: nonGhost.filter(n => n.status === 'fixed').length,
        });

        // Show misconception warnings
        const misconceptions = data.nodes.filter(n => n.status === 'misconception');
        misconceptions.forEach(m => {
          setTimeout(() => {
            addToast({
              type: 'misconception',
              message: `${m.concept} — learned wrong!`,
              duration: 4000
            });
          }, 1000);
        });
      }
    } catch (err) {
      addToast({ type: 'damage', message: 'Failed to analyze content' });
      console.error('Upload error:', err);
    }

    setLoading(false);
  }, [uuid, activeJourneyId, nodes, API, setNodes, setEdges, addSnapshot, addXP, addToast, updateJourney]);

  const currentStats = stats();
  const integrity = currentStats.total > 0
    ? Math.max(0, Math.min(100, Math.round((currentStats.fixed / currentStats.total) * 100 - currentStats.misconceptions * 5)))
    : 100;

  return (
    <div className="h-full overflow-y-auto p-4 pb-20 md:pb-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <button
            onClick={() => navigate('/')}
            className="text-[10px] uppercase tracking-wider mb-1 flex items-center gap-1 hover:opacity-80 transition-opacity"
            style={{ color: '#475569' }}
          >
            ← Hub
          </button>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
            {activeJourney?.emoji || '📚'} {activeJourney?.title || 'Journey'}
          </h1>
          <p className="text-sm" style={{ color: '#475569' }}>
            {activeJourney?.domain || 'General'} — Brain Repair Kit
          </p>
        </div>
        <HealthRing value={integrity} size={60} label="Integrity" />
      </div>

      {/* Paste Area */}
      <div
        className="rounded-2xl p-4 mb-4"
        style={{
          background: `linear-gradient(135deg, ${activeJourney?.color || '#7c3aed'}08, ${activeJourney?.color || '#06b6d4'}03)`,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold" style={{ color: '#f1f5f9' }}>
            Update your progress
          </h2>
          <VoiceInput onTranscript={(t) => { setText(t); handleUpload(t, 'voice'); }} />
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your notes, answers, or explanations here...&#10;&#10;The AI will analyze your text and update this journey's knowledge graph."
          className="w-full h-32 rounded-xl p-3 text-sm resize-none outline-none"
          style={{
            backgroundColor: '#111118',
            border: '1px solid rgba(255,255,255,0.08)',
            color: '#f1f5f9',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '12px',
          }}
        />
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={() => handleUpload(text)}
          disabled={loading || !text.trim()}
          className="w-full py-3 rounded-xl text-sm font-bold mt-2 transition-all"
          style={{
            background: loading ? `${activeJourney?.color || '#7c3aed'}33` : `linear-gradient(135deg, ${activeJourney?.color || '#7c3aed'}, ${activeJourney?.color || '#6d28d9'}cc)`,
            boxShadow: loading ? 'none' : `0 4px 15px ${activeJourney?.color || '#7c3aed'}4d`,
            color: '#fff',
            opacity: loading || !text.trim() ? 0.6 : 1,
          }}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>⚙</motion.span>
              Analyzing...
            </span>
          ) : '🧠 Analyse'}
        </motion.button>
      </div>

      {/* Results */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl p-4 mb-4"
          style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
        >
          <h3 className="text-sm font-bold mb-3" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
            Analysis Complete
          </h3>
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Concepts', value: result.total_concepts, color: '#06b6d4' },
              { label: 'Gaps', value: result.gaps, color: '#f59e0b' },
              { label: 'Misconceptions', value: result.misconceptions, color: '#ef4444' },
              { label: 'Relationships', value: result.relationships, color: '#7c3aed' },
            ].map(s => (
              <div key={s.label} className="text-center p-2 rounded-lg" style={{ background: `${s.color}08` }}>
                <div className="text-xl font-bold" style={{ color: s.color, fontFamily: "'JetBrains Mono', monospace" }}>
                  {s.value}
                </div>
                <div className="text-[9px] uppercase tracking-widest" style={{ color: '#475569' }}>{s.label}</div>
              </div>
            ))}
          </div>

          {result.misconceptions > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-3 p-3 rounded-xl"
              style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.15)' }}
            >
              <p className="text-xs" style={{ color: '#ef4444' }}>
                ⚠ <GlitchText>{result.misconceptions} misconception{result.misconceptions > 1 ? 's' : ''} detected</GlitchText>
                <span style={{ color: '#94a3b8' }}> — These are more dangerous than gaps. You learned them <strong>wrong</strong>.</span>
              </p>
            </motion.div>
          )}

          <button
            onClick={() => navigate(`/journey/${activeJourneyId}/graph`)}
            className="w-full py-2.5 rounded-xl text-sm font-medium mt-3"
            style={{
              background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.15), rgba(6, 182, 212, 0.05))',
              border: '1px solid rgba(6, 182, 212, 0.2)',
              color: '#06b6d4',
            }}
          >
            🕸️ View Knowledge Graph →
          </button>
        </motion.div>
      )}

      {/* Quick Stats */}
      {currentStats.total > 0 && (
        <div
          className="rounded-2xl p-4 mb-4"
          style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
        >
          <h3 className="text-[10px] uppercase tracking-widest mb-3" style={{ color: '#475569' }}>Your Brain at a Glance</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'rgba(16, 185, 129, 0.05)' }}>
              <HealthRing value={currentStats.total > 0 ? (currentStats.fixed / currentStats.total) * 100 : 0} size={48} />
              <div>
                <div className="text-sm font-bold" style={{ color: '#10b981' }}>{currentStats.fixed}</div>
                <div className="text-[9px]" style={{ color: '#475569' }}>Fixed nodes</div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'rgba(239, 68, 68, 0.05)' }}>
              <HealthRing value={currentStats.total > 0 ? (currentStats.misconceptions / currentStats.total) * 100 : 0} size={48} />
              <div>
                <div className="text-sm font-bold" style={{ color: '#ef4444' }}>{currentStats.misconceptions}</div>
                <div className="text-[9px]" style={{ color: '#475569' }}>Broken nodes</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Exotic Features */}
      <div className="space-y-3">
        <ConceptRadio />
        <MentalSandbox />
      </div>
    </div>
  );
}
