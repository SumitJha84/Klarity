import { motion } from 'framer-motion';

export default function GlitchText({ children, className = '' }) {
  return (
    <motion.span
      className={`relative inline-block ${className}`}
      style={{ fontFamily: "'JetBrains Mono', monospace" }}
    >
      <span className="relative z-10">{children}</span>
      <span
        className="absolute top-0 left-0 z-0 opacity-70"
        style={{
          color: '#ef4444',
          clipPath: 'inset(20% 0 30% 0)',
          animation: 'glitch-1 2s infinite linear alternate',
          textShadow: '2px 0 #ef4444',
        }}
        aria-hidden
      >
        {children}
      </span>
      <span
        className="absolute top-0 left-0 z-0 opacity-70"
        style={{
          color: '#06b6d4',
          clipPath: 'inset(60% 0 10% 0)',
          animation: 'glitch-2 2s infinite linear alternate-reverse',
          textShadow: '-2px 0 #06b6d4',
        }}
        aria-hidden
      >
        {children}
      </span>
      <style>{`
        @keyframes glitch-1 {
          0% { transform: translate(0); }
          20% { transform: translate(-2px, 1px); }
          40% { transform: translate(2px, -1px); }
          60% { transform: translate(-1px, 2px); }
          80% { transform: translate(1px, -2px); }
          100% { transform: translate(0); }
        }
        @keyframes glitch-2 {
          0% { transform: translate(0); }
          20% { transform: translate(2px, -1px); }
          40% { transform: translate(-2px, 1px); }
          60% { transform: translate(1px, -2px); }
          80% { transform: translate(-1px, 2px); }
          100% { transform: translate(0); }
        }
      `}</style>
    </motion.span>
  );
}
