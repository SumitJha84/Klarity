import { useLocation, useNavigate } from 'react-router-dom';
import useJourneyStore from '../../store/useJourneyStore';

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeJourneyId = useJourneyStore(s => s.activeJourneyId);
  const activeJourney = useJourneyStore(s => s.getActiveJourney)();

  const base = activeJourneyId ? `/journey/${activeJourneyId}` : '';
  const accentColor = activeJourney?.color || '#7c3aed';

  const NAV_ITEMS = [
    { path: `${base}/graph`, icon: '🕸️', label: 'Graph' },
    { path: `${base}/ask`, icon: '🤖', label: 'Ask AI' },
    { path: `${base}`, icon: '📊', label: 'Home' },
    { path: '/', icon: '🏠', label: 'Hub' },
    { path: `${base}/missions`, icon: '🎯', label: 'Missions' },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around py-2 px-1"
      style={{
        backgroundColor: 'rgba(10, 10, 15, 0.95)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      {NAV_ITEMS.map(item => {
        const isActive = location.pathname === item.path;
        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg transition-all"
            style={{
              color: isActive ? accentColor : '#475569',
            }}
          >
            <span className="text-lg">{item.icon}</span>
            <span className="text-[9px] font-medium">{item.label}</span>
            {isActive && (
              <div className="w-1 h-1 rounded-full mt-0.5" style={{ backgroundColor: accentColor, boxShadow: `0 0 6px ${accentColor}80` }} />
            )}
          </button>
        );
      })}
    </nav>
  );
}
