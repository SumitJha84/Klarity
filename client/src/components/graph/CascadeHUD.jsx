import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useGraphStore from '../../store/useGraphStore';

/**
 * Glass cascade summary: live progress while rippling, frozen snapshot after complete.
 */
export default function CascadeHUD({ cyRef }) {
  const cascadeActive = useGraphStore((s) => s.cascadeActive);
  const cascadeStats = useGraphStore((s) => s.cascadeStats);
  const cascadeHudSnapshot = useGraphStore((s) => s.cascadeHudSnapshot);
  const cascadePathIds = useGraphStore((s) => s.cascadePathIds);
  const clearCascadeHud = useGraphStore((s) => s.clearCascadeHud);

  const [dismissed, setDismissed] = useState(false);

  const stats = cascadeActive ? cascadeStats : cascadeHudSnapshot;
  const totalResolved = stats?.totalResolved ?? 0;

  useEffect(() => {
    if (cascadeActive && totalResolved > 0) {
      setDismissed(false);
    }
  }, [cascadeActive, totalResolved]);

  useEffect(() => {
    if (cascadeActive || dismissed || !cascadeHudSnapshot) return;
    const t = setTimeout(() => {
      setDismissed(true);
      clearCascadeHud();
    }, 4000);
    return () => clearTimeout(t);
  }, [cascadeActive, cascadeHudSnapshot, dismissed, clearCascadeHud]);

  const visible = !dismissed && stats && totalResolved > 0;

  const handleDismiss = () => {
    setDismissed(true);
    clearCascadeHud();
  };

  const handleViewPath = (e) => {
    e.stopPropagation();
    const api = cyRef?.current;
    if (!api || !cascadePathIds?.length) return;
    if (typeof api.fitToIds === 'function') {
      api.fitToIds(cascadePathIds);
    }
  };

  if (!visible) return null;

  const {
    maxDepth = 0,
    resolved = 0,
    cascadeXP = 0,
    totalXP = 0,
    domainsCleared = 0,
  } = stats;
  const progress =
    totalResolved > 0 ? Math.min(100, (resolved / totalResolved) * 100) : 0;
  const isComplete = !cascadeActive;

  return (
    <AnimatePresence>
      <motion.div
        key="cascade-hud"
        initial={{ opacity: 0, y: -20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="absolute top-4 left-1/2 -translate-x-1/2 z-40"
        style={{ minWidth: 320, maxWidth: 440 }}
      >
        <div
          className="rounded-2xl p-4 relative overflow-hidden cursor-pointer"
          onClick={handleDismiss}
          role="dialog"
          aria-label="Resolution cascade summary"
          style={{
            background: 'rgba(10, 10, 20, 0.88)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: `1px solid ${
              isComplete ? 'rgba(16, 185, 129, 0.45)' : 'rgba(251, 191, 36, 0.45)'
            }`,
            boxShadow: isComplete
              ? '0 8px 40px rgba(16, 185, 129, 0.2), inset 0 1px 0 rgba(16, 185, 129, 0.12)'
              : '0 8px 40px rgba(251, 191, 36, 0.18), inset 0 1px 0 rgba(251, 191, 36, 0.1)',
          }}
        >
          {!isComplete && (
            <motion.div
              className="absolute inset-0 rounded-2xl pointer-events-none"
              animate={{ opacity: [0.25, 0.55, 0.25] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              style={{
                boxShadow: 'inset 0 0 24px rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
              }}
            />
          )}

          <div className="flex items-center justify-between mb-3 relative z-10">
            <div className="flex items-center gap-2">
              <motion.span
                animate={isComplete ? {} : { rotate: [0, 12, -12, 0] }}
                transition={{
                  duration: 0.55,
                  repeat: isComplete ? 0 : Infinity,
                  repeatDelay: 1.1,
                }}
                className="text-lg"
              >
                ⚡
              </motion.span>
              <span
                className="text-xs font-bold uppercase tracking-widest"
                style={{
                  color: isComplete ? '#34d399' : '#fbbf24',
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                {isComplete ? 'CASCADE COMPLETE' : 'RESOLUTION CASCADE'}
              </span>
            </div>
            <span
              className="text-[10px] uppercase tracking-wider"
              style={{ color: '#64748b' }}
            >
              tap to dismiss
            </span>
          </div>

          <div
            className="w-full h-2 rounded-full overflow-hidden mb-3 relative z-10"
            style={{ background: 'rgba(255, 255, 255, 0.06)' }}
          >
            <motion.div
              className="h-full rounded-full"
              initial={{ width: '0%' }}
              animate={{ width: `${isComplete ? 100 : progress}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              style={{
                background: isComplete
                  ? 'linear-gradient(90deg, #059669, #34d399, #6ee7b7)'
                  : 'linear-gradient(90deg, #fbbf24, #f59e0b)',
                boxShadow: isComplete
                  ? '0 0 14px rgba(52, 211, 153, 0.55)'
                  : '0 0 12px rgba(251, 191, 36, 0.45)',
              }}
            />
          </div>

          <div
            className="text-[11px] mb-3 relative z-10"
            style={{ color: '#94a3b8', fontFamily: "'JetBrains Mono', monospace" }}
          >
            <span style={{ color: '#e2e8f0' }}>
              {isComplete ? totalResolved : resolved}/{totalResolved}
            </span>{' '}
            nodes · Depth {maxDepth + 1}
            {domainsCleared > 0 && (
              <>
                {' '}
                · {domainsCleared} domain{domainsCleared === 1 ? '' : 's'} cleared
              </>
            )}
          </div>

          {(isComplete && (totalXP > 0 || cascadeXP > 0)) && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm font-bold mb-3 relative z-10"
              style={{ color: '#fbbf24', fontFamily: "'JetBrains Mono', monospace" }}
            >
              +{totalXP || cascadeXP} XP earned
              {cascadeXP > 0 && totalXP > cascadeXP && (
                <span className="text-[10px] font-normal ml-2" style={{ color: '#64748b' }}>
                  ({cascadeXP} cascade)
                </span>
              )}
            </motion.div>
          )}

          <div className="relative z-10">
            <button
              type="button"
              onClick={handleViewPath}
              className="w-full text-[11px] font-semibold uppercase tracking-wide py-2 rounded-lg transition-colors"
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#34d399',
                border: '1px solid rgba(16, 185, 129, 0.35)',
              }}
            >
              View cascade path
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
