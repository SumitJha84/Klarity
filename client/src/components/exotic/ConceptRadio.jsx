import { useState } from 'react';
import { motion } from 'framer-motion';
import useGraphStore from '../../store/useGraphStore';
import useSessionStore from '../../store/useSessionStore';
import { getApiBase } from '../../lib/apiBase';

export default function ConceptRadio() {
  const [playing, setPlaying] = useState(false);
  const [script, setScript] = useState('');
  const [loading, setLoading] = useState(false);
  const nodes = useGraphStore(s => s.nodes);
  const uuid = useSessionStore(s => s.uuid);
  const API = getApiBase();

  const generateAndPlay = async () => {
    setLoading(true);
    const brokenNodes = nodes.filter(n => n.status === 'misconception' || n.status === 'gap').slice(0, 3);

    try {
      const res = await fetch(`${API}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uuid,
          question: `Create a 3-minute conversational briefing about these broken concepts as if you're a friendly tutor talking to a student: ${brokenNodes.map(n => n.concept).join(', ')}. Be specific about what's wrong and how to fix each one.`
        })
      });
      const data = await res.json();
      setScript(data.answer);

      // Use Web Speech Synthesis
      const utterance = new SpeechSynthesisUtterance(data.answer);
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.onend = () => setPlaying(false);
      window.speechSynthesis.speak(utterance);
      setPlaying(true);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const stop = () => {
    window.speechSynthesis.cancel();
    setPlaying(false);
  };

  return (
    <div className="rounded-xl p-4" style={{ background: 'rgba(124, 58, 237, 0.05)', border: '1px solid rgba(124, 58, 237, 0.15)' }}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
            📻 Concept Radio
          </h3>
          <p className="text-[10px]" style={{ color: '#475569' }}>AI-generated briefing on your gaps</p>
        </div>
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={playing ? stop : generateAndPlay}
          disabled={loading}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          style={{
            background: playing ? 'rgba(239, 68, 68, 0.2)' : 'rgba(124, 58, 237, 0.2)',
            color: playing ? '#ef4444' : '#a78bfa',
          }}
        >
          {loading ? '···' : playing ? '⏹' : '▶'}
        </motion.button>
      </div>

      {playing && (
        <div className="flex items-center gap-1">
          {[...Array(8)].map((_, i) => (
            <motion.div
              key={i}
              className="w-1 rounded-full"
              style={{ backgroundColor: '#7c3aed' }}
              animate={{ height: [4, 16, 4] }}
              transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.08 }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
