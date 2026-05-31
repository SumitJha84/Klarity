import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useGraphStore from '../../store/useGraphStore';
import useSessionStore from '../../store/useSessionStore';
import { useToast } from '../gamification/XPToast';
import GlitchText from '../shared/GlitchText';
import { getApiBase } from '../../lib/apiBase';

export default function NodeDrawer({ node, onClose, onFix, cyRef }) {
  const [explanation, setExplanation] = useState(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [confidence, setConfidence] = useState(node?.confidence || 0);
  const { addToast } = useToast();
  const uuid = useSessionStore(s => s.uuid);
  const nodes = useGraphStore(s => s.nodes);

  const API = getApiBase();

  if (!node) return null;

  const fetchExplanation = async () => {
    setLoadingExplain(true);
    try {
      const res = await fetch(`${API}/api/graph/node/${node._id || node.id}/explain`);
      const data = await res.json();
      setExplanation(data);
    } catch (err) {
      addToast({ type: 'damage', message: 'Failed to get explanation' });
    }
    setLoadingExplain(false);
  };

  const updateConfidence = async (val) => {
    setConfidence(val);
    try {
      await fetch(`${API}/api/graph/node/${node._id || node.id}/confidence`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confidence: val })
      });
    } catch (e) { /* offline-safe */ }
  };

  const handleFix = () => {
    if (onFix) onFix(node);
  };

  const statusColors = {
    gap: { bg: 'rgba(245, 158, 11, 0.1)', border: '#f59e0b', text: 'KNOWLEDGE GAP' },
    misconception: { bg: 'rgba(239, 68, 68, 0.1)', border: '#ef4444', text: 'MISCONCEPTION' },
    fixed: { bg: 'rgba(16, 185, 129, 0.1)', border: '#10b981', text: 'FIXED' },
    ghost: { bg: 'rgba(6, 182, 212, 0.1)', border: '#06b6d4', text: 'GHOST / OVERLAY' },
  };

  const status = statusColors[node.status] || statusColors.gap;
  const blockedNodes = nodes.filter(n => (n.dependencies || []).includes(node.concept));

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed top-0 right-0 h-full z-50 overflow-y-auto w-full md:w-96"
        style={{
          backgroundColor: '#0a0a0f',
          borderLeft: '1px solid rgba(255,255,255,0.06)',
          boxShadow: '-20px 0 60px rgba(0,0,0,0.5)',
        }}
      >
        {/* Header */}
        <div className="p-4 flex items-start justify-between" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div>
            <span className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>{node.domain}</span>
            <h2 className="text-lg font-bold mt-0.5" style={{ fontFamily: "'JetBrains Mono', monospace", color: '#f1f5f9' }}>
              {node.status === 'misconception' ? <GlitchText>{node.concept}</GlitchText> : node.concept}
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 transition-colors" style={{ color: '#475569' }}>
            ✕
          </button>
        </div>

        <div className="p-4 space-y-4">
          {node.status === 'ghost' && node.graft_credit && (
            <div
              className="rounded-lg p-3 text-xs"
              style={{
                background:
                  node.graft_origin === 'persona'
                    ? 'rgba(14, 165, 233, 0.08)'
                    : 'rgba(124, 58, 237, 0.08)',
                border:
                  node.graft_origin === 'persona'
                    ? '1px solid rgba(125, 211, 252, 0.28)'
                    : '1px solid rgba(167, 139, 250, 0.25)',
                color: node.graft_origin === 'persona' ? '#bae6fd' : '#c4b5fd',
              }}
            >
              <p className="text-[10px] uppercase tracking-widest mb-1" style={{ color: '#a78bfa' }}>
                {node.graft_origin === 'persona'
                  ? 'Persona Card · cognitive graft'
                  : 'Cognitive graft (Hive Mind)'}
              </p>
              <p style={{ color: node.graft_origin === 'persona' ? '#e0f2fe' : '#e9d5ff' }}>
                Semi-transparent blueprint from <strong>{node.graft_credit}</strong>. The graph shows
                their dependency structure on top of yours — master concepts in order on your own
                nodes; these ghosts are scaffolding, not their private notes.
              </p>
            </div>
          )}

          {/* Status Badge */}
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
            style={{
              background: status.bg,
              border: `1px solid ${status.border}40`,
              color: status.border,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{
              backgroundColor: status.border,
              boxShadow: `0 0 6px ${status.border}`,
              animation: node.status === 'misconception' ? 'pulse-dot 1.5s infinite' : 'none',
            }} />
            {status.text}
          </div>

          {/* Misconception Detail */}
          {node.status === 'misconception' && node.misconception_text && (
            <div className="rounded-lg p-3" style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.15)' }}>
              <p className="text-[10px] uppercase tracking-widest mb-1" style={{ color: '#ef4444' }}>What you believe (WRONG)</p>
              <p className="text-sm" style={{ color: '#f1f5f9' }}>{node.misconception_text}</p>
            </div>
          )}

          {node.fix_explanation && (
            <div className="rounded-lg p-3" style={{ background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.15)' }}>
              <p className="text-[10px] uppercase tracking-widest mb-1" style={{ color: '#10b981' }}>Correct understanding</p>
              <p className="text-sm" style={{ color: '#f1f5f9' }}>{node.fix_explanation}</p>
            </div>
          )}

          {/* Confidence Slider */}
          {node.status !== 'ghost' && (
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>Confidence</span>
                <span className="text-xs font-mono" style={{ color: '#f1f5f9' }}>{confidence}%</span>
              </div>
              <input
                type="range" min="0" max="100" value={confidence}
                onChange={(e) => updateConfidence(parseInt(e.target.value, 10))}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, ${status.border} ${confidence}%, rgba(255,255,255,0.06) ${confidence}%)`,
                }}
              />
            </div>
          )}

          {/* Blocked Concepts */}
          {blockedNodes.length > 0 && (
            <div>
              <p className="text-[10px] uppercase tracking-widest mb-2" style={{ color: '#475569' }}>
                Blocks {blockedNodes.length} concept{blockedNodes.length > 1 ? 's' : ''}
              </p>
              <div className="space-y-1">
                {blockedNodes.map(bn => (
                  <div key={bn._id || bn.id} className="flex items-center gap-2 text-xs px-2 py-1.5 rounded" style={{ background: 'rgba(255,255,255,0.03)' }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColors[bn.status]?.border || '#475569' }} />
                    <span style={{ color: '#94a3b8' }}>{bn.concept}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Explanation */}
          {node.status !== 'ghost' && !explanation ? (
            <button
              onClick={fetchExplanation}
              disabled={loadingExplain}
              className="w-full py-2.5 rounded-lg text-sm font-medium transition-all"
              style={{
                background: 'rgba(124, 58, 237, 0.1)',
                border: '1px solid rgba(124, 58, 237, 0.2)',
                color: '#a78bfa',
                opacity: loadingExplain ? 0.5 : 1,
              }}
            >
              {loadingExplain ? '🧠 Analyzing...' : '🧠 Ask AI: Why is this broken?'}
            </button>
          ) : node.status !== 'ghost' && explanation ? (
            <div className="rounded-lg p-3 space-y-2" style={{ background: 'rgba(124, 58, 237, 0.06)', border: '1px solid rgba(124, 58, 237, 0.15)' }}>
              <p className="text-xs" style={{ color: '#a78bfa' }}><strong>Why broken:</strong> {explanation.why_broken}</p>
              <p className="text-xs" style={{ color: '#94a3b8' }}><strong>Fix path:</strong> {explanation.fix_path}</p>
              <p className="text-[10px]" style={{ color: '#475569' }}>
                Danger: <span style={{ color: explanation.danger_level === 'critical' ? '#ef4444' : '#f59e0b' }}>{explanation.danger_level}</span>
              </p>
            </div>
          ) : null}

          {/* Fix Button */}
          {node.status !== 'fixed' && node.status !== 'ghost' && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleFix}
              className="w-full py-3 rounded-xl text-sm font-bold transition-all"
              style={{
                background: 'linear-gradient(135deg, #10b981, #059669)',
                boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)',
                color: '#fff',
              }}
            >
              ⚡ Simulate Fix — Watch Cascade
            </motion.button>
          )}
        </div>

        <style>{`
          @keyframes pulse-dot {
            0%, 100% { transform: scale(1); opacity: 1; }
            50% { transform: scale(1.5); opacity: 0.5; }
          }
          input[type="range"]::-webkit-slider-thumb {
            -webkit-appearance: none;
            width: 14px;
            height: 14px;
            border-radius: 50%;
            background: #f1f5f9;
            cursor: pointer;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
          }
        `}</style>
      </motion.div>
    </AnimatePresence>
  );
}
