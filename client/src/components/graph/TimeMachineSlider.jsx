import { motion } from 'framer-motion';
import useTimeMachine from '../../hooks/useTimeMachine';

export default function TimeMachineSlider() {
  const { snapshots, currentIndex, scrubTo, getLabel, total } = useTimeMachine();

  if (total === 0) return null;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[90%] max-w-xl"
      style={{
        background: 'rgba(10, 10, 15, 0.85)',
        backdropFilter: 'blur(16px)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '16px',
        padding: '12px 20px',
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>
          ⏳ Your Learning History
        </span>
        <span className="text-[10px]" style={{ color: '#94a3b8', fontFamily: "'JetBrains Mono', monospace" }}>
          {getLabel(currentIndex)}
        </span>
      </div>

      <input
        type="range"
        min="0"
        max={total - 1}
        value={currentIndex >= 0 ? currentIndex : 0}
        onChange={(e) => scrubTo(parseInt(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
        style={{
          background: `linear-gradient(to right, #7c3aed ${((currentIndex + 1) / total) * 100}%, rgba(255,255,255,0.06) ${((currentIndex + 1) / total) * 100}%)`,
        }}
      />

      <div className="flex justify-between mt-1">
        <span className="text-[8px]" style={{ color: '#475569' }}>Start</span>
        <span className="text-[8px]" style={{ color: '#475569' }}>Today</span>
      </div>

      <style>{`
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #7c3aed;
          cursor: pointer;
          box-shadow: 0 0 10px rgba(124, 58, 237, 0.5);
        }
      `}</style>
    </motion.div>
  );
}
