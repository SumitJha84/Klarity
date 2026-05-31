import { useState } from 'react';
import useJourneyStore from '../store/useJourneyStore';
import ChallengeMode from '../components/gamification/ChallengeMode';

export default function Missions() {
  const [view, setView] = useState('missions'); // missions | challenge
  const activeJourneyId = useJourneyStore(s => s.activeJourneyId);

  if (view === 'challenge') {
    return <ChallengeMode onClose={() => setView('missions')} journeyId={activeJourneyId} />;
  }

  const missions = [
    { id: 1, title: 'Fix 3 misconceptions', xp: 150, progress: 0, total: 3, icon: '🎯' },
    { id: 2, title: 'Maintain 7-day streak', xp: 100, progress: 0, total: 7, icon: '🔥' },
    { id: 3, title: 'Complete a Challenge', xp: 75, progress: 0, total: 1, icon: '⚡' },
    { id: 4, title: 'Export your brain', xp: 25, progress: 0, total: 1, icon: '📸' },
    { id: 5, title: 'Fix 10 knowledge gaps', xp: 200, progress: 0, total: 10, icon: '🧠' },
    { id: 6, title: 'Defeat the Boss Node', xp: 500, progress: 0, total: 1, icon: '💀' },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 pb-20 md:pb-4">
      <h1 className="text-2xl font-bold mb-1" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
        🎯 Missions
      </h1>
      <p className="text-sm mb-4" style={{ color: '#475569' }}>Complete missions to earn XP and badges</p>

      <button
        onClick={() => setView('challenge')}
        className="w-full py-4 rounded-2xl text-sm font-bold mb-4 transition-all hover:scale-[1.01]"
        style={{
          background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.15), rgba(6, 182, 212, 0.1))',
          border: '1px solid rgba(124, 58, 237, 0.25)',
          color: '#a78bfa',
        }}
      >
        ⚡ Start Challenge Mode — 5 AI Questions
      </button>

      <div className="space-y-2">
        {missions.map(m => (
          <div
            key={m.id}
            className="flex items-center gap-3 p-3 rounded-xl"
            style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <span className="text-2xl">{m.icon}</span>
            <div className="flex-1">
              <p className="text-sm font-medium" style={{ color: '#f1f5f9' }}>{m.title}</p>
              <div className="flex items-center gap-2 mt-1">
                <div className="flex-1 h-1 rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
                  <div className="h-full rounded-full" style={{
                    width: `${(m.progress / m.total) * 100}%`,
                    backgroundColor: '#7c3aed',
                  }} />
                </div>
                <span className="text-[9px] font-mono" style={{ color: '#475569' }}>
                  {m.progress}/{m.total}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold" style={{ color: '#fbbf24', fontFamily: "'JetBrains Mono', monospace" }}>
                +{m.xp}
              </span>
              <span className="text-[9px] block" style={{ color: '#475569' }}>XP</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
