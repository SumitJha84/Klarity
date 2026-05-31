import { motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import useJourneyStore from '../../store/useJourneyStore';
import XPBar from '../gamification/XPBar';
import StreakWidget from '../gamification/StreakWidget';
import BossNode from '../gamification/BossNode';
import SystemIntegrityBar from '../shared/SystemIntegrityBar';
import AchievementBadges from '../gamification/AchievementBadges';

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeJourneyId = useJourneyStore(s => s.activeJourneyId);
  const activeJourney = useJourneyStore(s => s.getActiveJourney)();

  const base = activeJourneyId ? `/journey/${activeJourneyId}` : '';

  const NAV_ITEMS = [
    { path: `${base}`, icon: '📊', label: 'Dashboard' },
    { path: `${base}/graph`, icon: '🕸️', label: 'Graph' },
    { path: `${base}/ask`, icon: '🤖', label: 'Ask AI' },
    { path: `${base}/missions`, icon: '🎯', label: 'Missions' },
  ];

  return (
    <motion.aside
      initial={{ x: -280 }}
      animate={{ x: 0 }}
      className="hidden md:flex flex-col w-64 h-screen shrink-0 overflow-y-auto"
      style={{
        backgroundColor: '#0a0a0f',
        borderRight: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      {/* Logo + Back to Hub */}
      <div className="p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-[10px] uppercase tracking-wider mb-2 hover:opacity-80 transition-opacity"
          style={{ color: '#475569' }}
        >
          ← Back to Hub
        </button>
        <div className="flex items-center gap-3">
          <span className="text-2xl">{activeJourney?.emoji || '📚'}</span>
          <div>
            <h1 className="text-sm font-bold truncate" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
              {activeJourney?.title || 'Journey'}
            </h1>
            <p className="text-[9px]" style={{ color: '#475569' }}>{activeJourney?.domain || 'General'}</p>
          </div>
        </div>
      </div>

      {/* XP Bar */}
      <div className="p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <XPBar />
      </div>

      {/* Navigation */}
      <nav className="p-2 flex-1">
        {NAV_ITEMS.map(item => {
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg mb-0.5 text-sm transition-all text-left"
              style={{
                backgroundColor: isActive ? `${activeJourney?.color || '#7c3aed'}15` : 'transparent',
                color: isActive ? (activeJourney?.color || '#a78bfa') : '#94a3b8',
                border: isActive ? `1px solid ${activeJourney?.color || '#7c3aed'}33` : '1px solid transparent',
              }}
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Stats section */}
      <div className="p-4 space-y-3" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <SystemIntegrityBar />
        <StreakWidget />
        <BossNode />
      </div>
    </motion.aside>
  );
}
