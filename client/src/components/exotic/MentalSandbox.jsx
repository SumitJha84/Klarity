import { useState } from 'react';
import { motion } from 'framer-motion';
import useGraphStore from '../../store/useGraphStore';
import SystemIntegrityBar from '../shared/SystemIntegrityBar';

export default function MentalSandbox() {
  const [sandboxMode, setSandboxMode] = useState(false);
  const [originalNodes, setOriginalNodes] = useState(null);
  const nodes = useGraphStore(s => s.nodes);
  const setNodes = useGraphStore(s => s.setNodes);

  const enterSandbox = () => {
    setOriginalNodes([...nodes]);
    setSandboxMode(true);
  };

  const exitSandbox = () => {
    if (originalNodes) setNodes(originalNodes);
    setOriginalNodes(null);
    setSandboxMode(false);
  };

  const chaosMode = () => {
    const count = Math.max(1, Math.floor(nodes.length * 0.05));
    const newNodes = [...nodes];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * newNodes.length);
      newNodes[idx] = { ...newNodes[idx], status: 'misconception', confidence: Math.max(0, newNodes[idx].confidence - 30) };
    }
    setNodes(newNodes);
  };

  return (
    <div className="rounded-xl p-4" style={{ background: 'rgba(245, 158, 11, 0.05)', border: '1px solid rgba(245, 158, 11, 0.15)' }}>
      <h3 className="text-sm font-bold mb-2" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
        🧪 Mental Sandbox
      </h3>
      <p className="text-[10px] mb-3" style={{ color: '#475569' }}>
        Test your dependency structure — no DB writes
      </p>

      {!sandboxMode ? (
        <button
          onClick={enterSandbox}
          className="w-full py-2 rounded-lg text-xs font-medium"
          style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.2)' }}
        >
          Enter Sandbox Mode
        </button>
      ) : (
        <div className="space-y-2">
          <div className="p-2 rounded-lg" style={{ background: 'rgba(245, 158, 11, 0.08)' }}>
            <SystemIntegrityBar />
          </div>
          <div className="flex gap-2">
            <button
              onClick={chaosMode}
              className="flex-1 py-2 rounded-lg text-xs font-medium"
              style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)' }}
            >
              💥 Chaos Mode
            </button>
            <button
              onClick={exitSandbox}
              className="flex-1 py-2 rounded-lg text-xs font-medium"
              style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.2)' }}
            >
              ↩ Restore
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
