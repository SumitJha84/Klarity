import useSessionStore from '../../store/useSessionStore';

const BADGE_DEFS = {
  first_brain_map: { icon: '🧠', name: 'First Brain Map', desc: 'Created your first knowledge graph' },
  boss_slayer: { icon: '💀', name: 'Boss Slayer', desc: 'Defeated your weekly nemesis node' },
  streak_7: { icon: '🔥', name: 'Week Warrior', desc: '7-day learning streak' },
  misconception_hunter: { icon: '🎯', name: 'Misconception Hunter', desc: 'Fixed 10 misconceptions' },
  node_captured: { icon: '⚔️', name: 'Node Captured', desc: 'Won a Battle Mode round' },
  voice_pioneer: { icon: '🎙️', name: 'Voice Pioneer', desc: 'Used voice input for the first time' },
  export_brain: { icon: '📸', name: 'Brain Snapshot', desc: 'Exported your brain graph' },
  combo_master: { icon: '⚡', name: 'Combo Master', desc: 'Achieved a 3x combo multiplier' },
};

export default function AchievementBadges() {
  const badges = useSessionStore(s => s.badges);

  return (
    <div className="space-y-3">
      <h3 className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>
        Achievements
      </h3>
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(BADGE_DEFS).map(([key, badge]) => {
          const earned = badges.find(b => b.id === key);
          return (
            <div
              key={key}
              className="flex flex-col items-center gap-1 p-2 rounded-lg transition-all"
              style={{
                background: earned ? 'rgba(251, 191, 36, 0.08)' : 'rgba(255,255,255,0.02)',
                border: `1px solid ${earned ? 'rgba(251, 191, 36, 0.2)' : 'rgba(255,255,255,0.04)'}`,
                opacity: earned ? 1 : 0.4,
              }}
              title={badge.desc}
            >
              <span className="text-xl">{badge.icon}</span>
              <span className="text-[8px] text-center leading-tight" style={{ color: earned ? '#fbbf24' : '#475569' }}>
                {badge.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
