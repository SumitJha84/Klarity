import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import useSessionStore from '../../store/useSessionStore';
import { getApiBase } from '../../lib/apiBase';

export default function BossNode() {
  const [boss, setBoss] = useState(null);
  const [hp, setHp] = useState(0);
  const uuid = useSessionStore(s => s.uuid);
  const API = getApiBase();

  useEffect(() => {
    if (!uuid) return;
    fetch(`${API}/api/gamify/boss?uuid=${uuid}`)
      .then(r => r.json())
      .then(data => {
        if (data.boss) {
          setBoss(data.boss);
          setHp(data.hp);
        }
      })
      .catch(() => {});
  }, [uuid, API]);

  if (!boss) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="rounded-xl p-3 relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.08), rgba(239, 68, 68, 0.03))',
        border: '1px solid rgba(239, 68, 68, 0.25)',
      }}
    >
      {/* Animated border pulse */}
      <div
        className="absolute inset-0 rounded-xl pointer-events-none"
        style={{
          border: '1px solid rgba(239, 68, 68, 0.4)',
          animation: 'boss-pulse 2s ease-in-out infinite',
        }}
      />

      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">💀</span>
        <div>
          <span className="text-[10px] uppercase tracking-widest" style={{ color: '#ef4444' }}>
            Weekly Boss
          </span>
          <p className="text-sm font-semibold" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
            {boss.concept}
          </p>
        </div>
      </div>

      {/* HP Bar */}
      <div className="w-full h-2 rounded-full" style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)' }}>
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: '#ef4444', boxShadow: '0 0 8px rgba(239, 68, 68, 0.5)' }}
          initial={{ width: 0 }}
          animate={{ width: `${hp}%` }}
          transition={{ duration: 1 }}
        />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-[9px]" style={{ color: '#475569' }}>Boss HP</span>
        <span className="text-[9px] font-mono" style={{ color: '#ef4444' }}>{hp}/100</span>
      </div>

      <style>{`
        @keyframes boss-pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.8; }
        }
      `}</style>
    </motion.div>
  );
}
