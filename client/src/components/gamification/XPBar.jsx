import { motion } from 'framer-motion';
import useSessionStore from '../../store/useSessionStore';

export default function XPBar() {
  const xp = useSessionStore(s => s.xp);
  const level = useSessionStore(s => s.level);
  const levelTitle = useSessionStore(s => s.levelTitle);
  const getProgress = useSessionStore(s => s.getProgress);
  const progress = getProgress();
  const LEVELS = useSessionStore(s => s.LEVELS);
  const nextLevel = LEVELS[level] || null;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
            style={{
              background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
              boxShadow: '0 2px 8px rgba(124, 58, 237, 0.4)',
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {level}
          </div>
          <div>
            <span className="text-xs font-medium" style={{ color: '#f1f5f9' }}>{levelTitle}</span>
            <span className="text-[10px] ml-2" style={{ color: '#475569', fontFamily: "'JetBrains Mono', monospace" }}>
              {xp} XP
            </span>
          </div>
        </div>
        {nextLevel && (
          <span className="text-[10px]" style={{ color: '#475569' }}>
            {nextLevel.xp - xp} XP to next
          </span>
        )}
      </div>
      <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(124, 58, 237, 0.15)' }}>
        <motion.div
          className="h-full rounded-full"
          style={{
            background: 'linear-gradient(90deg, #7c3aed, #a78bfa)',
            boxShadow: '0 0 10px rgba(124, 58, 237, 0.5)',
          }}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
}
