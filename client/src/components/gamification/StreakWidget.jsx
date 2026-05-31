import { motion } from 'framer-motion';
import useSessionStore from '../../store/useSessionStore';

export default function StreakWidget() {
  const streak = useSessionStore(s => s.streak);
  const freezeTokens = useSessionStore(s => s.freezeTokens);

  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: streak > 0
          ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(251, 191, 36, 0.05))'
          : 'rgba(255,255,255,0.02)',
        border: `1px solid ${streak > 0 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255,255,255,0.06)'}`,
      }}
    >
      <div className="flex items-center gap-2">
        <motion.span
          className="text-2xl"
          animate={streak > 0 ? {
            scale: [1, 1.2, 1],
            rotate: [0, -5, 5, 0],
          } : {}}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          🔥
        </motion.span>
        <div>
          <div className="flex items-baseline gap-1">
            <span
              className="text-xl font-bold"
              style={{ color: '#fbbf24', fontFamily: "'JetBrains Mono', monospace" }}
            >
              {streak}
            </span>
            <span className="text-[10px] uppercase tracking-wider" style={{ color: '#475569' }}>
              day streak
            </span>
          </div>
          {freezeTokens > 0 && (
            <span className="text-[9px]" style={{ color: '#475569' }}>
              ❄ {freezeTokens} freeze{freezeTokens > 1 ? 's' : ''} left
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
