import { useState, useCallback, useEffect, createContext, useContext } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const TOAST_TYPES = {
  xp_gain:       { color: '#10b981', icon: '⬆', prefix: '+' },
  misconception: { color: '#ef4444', icon: '⚠', prefix: 'LOGIC ROT: ' },
  streak:        { color: '#f59e0b', icon: '🔥', prefix: '' },
  level_up:      { color: '#7c3aed', icon: '★', prefix: 'LEVEL UP! ' },
  combo:         { color: '#06b6d4', icon: '⚡', prefix: 'COMBO x' },
  listening:     { color: '#06b6d4', icon: '◉', prefix: '' },
  damage:        { color: '#ef4444', icon: '↓', prefix: 'INTEGRITY -' },
  success:       { color: '#10b981', icon: '✓', prefix: '' },
  info:          { color: '#94a3b8', icon: 'ℹ', prefix: '' },
};

const ToastContext = createContext(null);

let globalAddToast = () => {};

export function useToast() {
  return { addToast: globalAddToast };
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((toast) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, toast.duration || 2500);
  }, []);

  useEffect(() => {
    globalAddToast = addToast;
  }, [addToast]);

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none max-w-sm">
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast }) {
  const config = TOAST_TYPES[toast.type] || TOAST_TYPES.info;
  const isCombo = toast.type === 'combo';

  const variants = isCombo ? {
    initial: { x: '-100vw', opacity: 0 },
    animate: { x: 0, opacity: 1, transition: { type: 'spring', stiffness: 200, damping: 20 } },
    exit: { x: '100vw', opacity: 0, transition: { duration: 0.3 } }
  } : {
    initial: { y: 50, opacity: 0, scale: 0.8 },
    animate: { y: 0, opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 300, damping: 25 } },
    exit: { y: -20, opacity: 0, scale: 0.8, transition: { duration: 0.2 } }
  };

  return (
    <motion.div
      layout
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="pointer-events-auto"
      style={{
        background: `linear-gradient(135deg, ${config.color}15, ${config.color}08)`,
        border: `1px solid ${config.color}40`,
        borderRadius: '12px',
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        backdropFilter: 'blur(12px)',
        boxShadow: `0 4px 20px ${config.color}20, inset 0 1px 0 rgba(255,255,255,0.05)`,
      }}
    >
      <span className="text-lg" style={{ filter: `drop-shadow(0 0 4px ${config.color})` }}>
        {config.icon}
      </span>
      <span
        className="text-sm font-semibold"
        style={{
          color: config.color,
          fontFamily: "'JetBrains Mono', monospace",
          textShadow: `0 0 10px ${config.color}60`,
        }}
      >
        {config.prefix}{toast.message}
      </span>
    </motion.div>
  );
}

export default function XPToast() {
  return null; // Rendering handled by ToastProvider
}
