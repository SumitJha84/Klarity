import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useSessionStore from '../../store/useSessionStore';
import useGraphStore from '../../store/useGraphStore';
import { useToast } from './XPToast';
import { getApiBase } from '../../lib/apiBase';

export default function ChallengeMode({ onClose, journeyId }) {
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const uuid = useSessionStore(s => s.uuid);
  const addXP = useSessionStore(s => s.addXP);
  const updateNodeStatus = useGraphStore(s => s.updateNodeStatus);
  const { addToast } = useToast();

  const API = getApiBase();

  const startChallenge = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/challenge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ journeyId })
      });
      const data = await res.json();
      setQuestions(data.questions || []);
      setCurrent(0);
      setResults([]);
      setDone(false);
    } catch (err) {
      addToast({ type: 'damage', message: 'Failed to load challenge' });
    }
    setLoading(false);
  };

  const submitAnswer = (answerIndex) => {
    setSelected(answerIndex);
    const q = questions[current];
    const correct = answerIndex === q.correct;

    const result = { ...q, userAnswer: answerIndex, correct };
    setResults(prev => [...prev, result]);

    if (correct) {
      addXP(20);
      addToast({ type: 'xp_gain', message: '20 XP — Challenge correct!' });
      if (q.targetNodeId) {
        updateNodeStatus(q.targetNodeId, undefined, undefined); // confidence updated server-side
      }
    } else {
      addToast({ type: 'damage', message: `Wrong — ${q.targetConcept}` });
    }

    setTimeout(() => {
      setSelected(null);
      if (current + 1 < questions.length) {
        setCurrent(current + 1);
      } else {
        setDone(true);
      }
    }, 1500);
  };

  if (questions.length === 0) {
    return (
      <div className="p-6 text-center" style={{ color: '#f1f5f9' }}>
        <h2 className="text-xl font-bold mb-3" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
          ⚡ Challenge Mode
        </h2>
        <p className="text-sm mb-4" style={{ color: '#94a3b8' }}>
          Test your broken concepts with AI-generated questions
        </p>
        <button
          onClick={startChallenge}
          disabled={loading}
          className="px-6 py-3 rounded-xl font-semibold text-sm transition-all"
          style={{
            background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
            boxShadow: '0 4px 15px rgba(124, 58, 237, 0.4)',
            opacity: loading ? 0.5 : 1,
          }}
        >
          {loading ? 'Generating...' : 'Start Challenge'}
        </button>
      </div>
    );
  }

  if (done) {
    const correctCount = results.filter(r => r.correct).length;
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-6">
        <h2 className="text-xl font-bold text-center mb-4" style={{ fontFamily: "'JetBrains Mono', monospace", color: '#f1f5f9' }}>
          Brain Report
        </h2>
        <div className="text-center mb-4">
          <span className="text-4xl font-bold" style={{ color: correctCount >= 3 ? '#10b981' : '#ef4444' }}>
            {correctCount}/{questions.length}
          </span>
        </div>
        {results.map((r, i) => (
          <div key={i} className="flex items-center gap-2 py-2 border-b" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <span>{r.correct ? '✅' : '❌'}</span>
            <span className="text-sm" style={{ color: '#94a3b8' }}>{r.targetConcept}</span>
          </div>
        ))}
        <button onClick={onClose} className="w-full mt-4 py-2 rounded-lg text-sm" style={{ background: 'rgba(255,255,255,0.06)', color: '#94a3b8' }}>
          Close
        </button>
      </motion.div>
    );
  }

  const q = questions[current];

  return (
    <div className="p-6">
      <div className="flex justify-between mb-4">
        <span className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>
          Question {current + 1}/{questions.length}
        </span>
        <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: 'rgba(124, 58, 237, 0.15)', color: '#a78bfa' }}>
          {q.targetConcept}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={current} initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }}>
          <p className="text-sm font-medium mb-4" style={{ color: '#f1f5f9' }}>{q.q}</p>
          <div className="space-y-2">
            {q.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => selected === null && submitAnswer(i)}
                className="w-full text-left p-3 rounded-lg text-sm transition-all"
                style={{
                  background: selected === null
                    ? 'rgba(255,255,255,0.04)'
                    : i === q.correct
                      ? 'rgba(16, 185, 129, 0.15)'
                      : selected === i
                        ? 'rgba(239, 68, 68, 0.15)'
                        : 'rgba(255,255,255,0.02)',
                  border: `1px solid ${
                    selected === null
                      ? 'rgba(255,255,255,0.08)'
                      : i === q.correct
                        ? 'rgba(16, 185, 129, 0.3)'
                        : selected === i
                          ? 'rgba(239, 68, 68, 0.3)'
                          : 'rgba(255,255,255,0.04)'
                  }`,
                  color: '#f1f5f9',
                  cursor: selected === null ? 'pointer' : 'default',
                }}
              >
                {opt}
              </button>
            ))}
          </div>
          {selected !== null && (
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-xs" style={{ color: '#94a3b8' }}>
              {q.explanation}
            </motion.p>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
