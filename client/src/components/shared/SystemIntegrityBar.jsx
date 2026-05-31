import { motion } from 'framer-motion';
import useGraphStore from '../../store/useGraphStore';

export default function SystemIntegrityBar() {
  const nodes = useGraphStore(s => s.nodes);
  const nonGhost = nodes.filter(n => n.status !== 'ghost');
  const fixed = nonGhost.filter(n => n.status === 'fixed').length;
  const misconceptions = nonGhost.filter(n => n.status === 'misconception').length;
  const total = nonGhost.length;

  const integrity = total > 0
    ? Math.max(0, Math.min(100, Math.round((fixed / total) * 100 - misconceptions * 5)))
    : 100;

  const getColor = () => {
    if (integrity >= 70) return '#10b981';
    if (integrity >= 40) return '#f59e0b';
    return '#ef4444';
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-1">
        <span className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>
          System Integrity
        </span>
        <span className="text-xs font-bold" style={{ color: getColor(), fontFamily: "'JetBrains Mono', monospace" }}>
          {integrity}%
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: getColor(), boxShadow: `0 0 8px ${getColor()}40` }}
          initial={{ width: 0 }}
          animate={{ width: `${integrity}%` }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </div>
      {integrity < 40 && (
        <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>
          ⚠ Mental shield too weak for Battle Mode
        </p>
      )}
    </div>
  );
}
