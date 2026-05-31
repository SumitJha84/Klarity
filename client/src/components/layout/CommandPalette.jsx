import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const COMMANDS = [
  { id: 'dashboard', label: 'Go to Dashboard', icon: '📊', path: '/' },
  { id: 'graph', label: 'Open Graph View', icon: '🕸️', path: '/graph' },
  { id: 'ask', label: 'Ask AI', icon: '🤖', path: '/ask' },
  { id: 'missions', label: 'View Missions', icon: '🎯', path: '/missions' },
  { id: 'leaderboard', label: 'Leaderboard', icon: '🏆', path: '/leaderboard' },
  { id: 'battle', label: 'Battle Mode', icon: '⚔️', path: '/battle' },
  { id: 'export', label: 'Export Brain', icon: '📸', action: 'export' },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
      }
      if (e.key === 'Escape') setOpen(false);
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  const filtered = COMMANDS.filter(c => c.label.toLowerCase().includes(query.toLowerCase()));

  const execute = (cmd) => {
    if (cmd.path) navigate(cmd.path);
    setOpen(false);
    setQuery('');
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100]"
            style={{ backgroundColor: 'rgba(5, 5, 8, 0.7)', backdropFilter: 'blur(4px)' }}
            onClick={() => setOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            className="fixed top-[20%] left-1/2 -translate-x-1/2 z-[101] w-[90%] max-w-lg"
            style={{
              backgroundColor: '#111118',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '16px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
            }}
          >
            <div className="p-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command..."
                className="w-full bg-transparent outline-none text-sm"
                style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}
              />
            </div>
            <div className="p-1 max-h-64 overflow-y-auto">
              {filtered.map(cmd => (
                <button
                  key={cmd.id}
                  onClick={() => execute(cmd)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all hover:bg-white/5 text-left"
                  style={{ color: '#94a3b8' }}
                >
                  <span>{cmd.icon}</span>
                  <span>{cmd.label}</span>
                </button>
              ))}
            </div>
            <div className="p-2 text-center" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <span className="text-[10px]" style={{ color: '#475569' }}>⌘K to toggle · ESC to close</span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
