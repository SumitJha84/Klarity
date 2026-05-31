import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import useSessionStore from '../../store/useSessionStore';
import { getApiBase } from '../../lib/apiBase';

const DOMAINS = ['all', 'Physics', 'Chemistry', 'Math', 'Biology', 'Computer Science'];
const TYPES = [
  { key: 'xp', label: 'XP' },
  { key: 'misconceptions', label: 'Misconception Hunters' },
  { key: 'streak', label: 'Streak' },
];

export default function Leaderboard() {
  const [entries, setEntries] = useState([]);
  const [stats, setStats] = useState({});
  const [domain, setDomain] = useState('all');
  const [type, setType] = useState('xp');
  const [nickname, setNickname] = useState('');
  const [registered, setRegistered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shareMind, setShareMind] = useState(false);

  const uuid = useSessionStore(s => s.uuid);
  const API = getApiBase();

  useEffect(() => {
    fetchLeaderboard();
  }, [domain, type]);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/leaderboard?domain=${domain}&type=${type}`);
      const data = await res.json();
      const list = data.entries || [];
      setEntries(list);
      setStats(data.stats || {});
      const mine = list.find((e) => e.session_uuid === uuid);
      if (mine) {
        setRegistered(true);
        setShareMind(!!mine.share_mind);
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const register = async () => {
    if (!nickname.trim()) return;
    try {
      await fetch(`${API}/api/leaderboard/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uuid,
          nickname: nickname.trim(),
          domain,
          share_mind: shareMind
        })
      });
      setRegistered(true);
      fetchLeaderboard();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleShareMind = async (next) => {
    setShareMind(next);
    try {
      await fetch(`${API}/api/leaderboard/share-mind`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuid, share_mind: next })
      });
      fetchLeaderboard();
    } catch (err) {
      console.error(err);
      setShareMind(!next);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 pb-20 md:pb-4">
      <h1 className="text-2xl font-bold mb-1" style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}>
        🏆 Leaderboard
      </h1>
      <p className="text-sm mb-4" style={{ color: '#475569' }}>
        Weekly rankings reset every Monday. <span style={{ color: '#64748b' }}>Hive Mind: opt in below to let others graft your graph blueprint as ghost overlays.</span>
      </p>

      {/* Stats bar */}
      <div
        className="grid grid-cols-4 gap-2 mb-4 p-3 rounded-xl"
        style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
      >
        {[
          { label: 'Active', value: stats.active_learners || 0, color: '#06b6d4' },
          { label: 'Total XP', value: stats.total_xp || 0, color: '#7c3aed' },
          { label: 'Fixed', value: stats.total_misconceptions_fixed || 0, color: '#10b981' },
          { label: 'Max Streak', value: stats.max_streak || 0, color: '#f59e0b' },
        ].map(s => (
          <div key={s.label} className="text-center">
            <div className="text-lg font-bold" style={{ color: s.color, fontFamily: "'JetBrains Mono', monospace" }}>{s.value}</div>
            <div className="text-[9px] uppercase tracking-widest" style={{ color: '#475569' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
        {DOMAINS.map(d => (
          <button
            key={d} onClick={() => setDomain(d)}
            className="px-3 py-1.5 rounded-full text-[10px] whitespace-nowrap transition-all"
            style={{
              background: domain === d ? 'rgba(124, 58, 237, 0.15)' : 'rgba(255,255,255,0.04)',
              color: domain === d ? '#a78bfa' : '#475569',
              border: `1px solid ${domain === d ? 'rgba(124, 58, 237, 0.2)' : 'transparent'}`
            }}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="flex gap-2 mb-4">
        {TYPES.map(t => (
          <button
            key={t.key} onClick={() => setType(t.key)}
            className="px-3 py-1.5 rounded-lg text-[10px] transition-all"
            style={{
              background: type === t.key ? 'rgba(6, 182, 212, 0.1)' : 'transparent',
              color: type === t.key ? '#06b6d4' : '#475569',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Register */}
      {!registered && (
        <div className="space-y-3 mb-4">
          <label className="flex items-start gap-2 cursor-pointer text-xs" style={{ color: '#94a3b8' }}>
            <input
              type="checkbox"
              checked={shareMind}
              onChange={(e) => setShareMind(e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>
              <strong style={{ color: '#c4b5fd' }}>Share mind (Hive Mind)</strong> — top mentors can offer their{' '}
              <em>dependency structure</em> as graftable blueprints. No misconception text or private notes are shared.
            </span>
          </label>
          <div className="flex gap-2">
            <input
              type="text" value={nickname} onChange={e => setNickname(e.target.value)}
              placeholder="Set nickname to join..."
              className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
              style={{ backgroundColor: '#111118', border: '1px solid rgba(255,255,255,0.08)', color: '#f1f5f9' }}
            />
            <button onClick={register} className="px-4 py-2 rounded-lg text-sm font-medium" style={{ background: '#7c3aed', color: '#fff' }}>
              Join
            </button>
          </div>
        </div>
      )}

      {registered && (
        <label className="flex items-start gap-2 cursor-pointer text-xs mb-4 p-3 rounded-xl" style={{ background: 'rgba(124, 58, 237, 0.06)', border: '1px solid rgba(124, 58, 237, 0.12)' }}>
          <input
            type="checkbox"
            checked={shareMind}
            onChange={(e) => toggleShareMind(e.target.checked)}
            className="mt-0.5 rounded"
          />
          <span style={{ color: '#94a3b8' }}>
            <strong style={{ color: '#c4b5fd' }}>Hive Mind sharing</strong> — when on, your best journey structure can be grafted as ghost nodes by other learners (top shared minds only).
          </span>
        </label>
      )}

      {/* Entries */}
      <div className="space-y-1">
        {entries.map((entry, i) => (
          <motion.div
            key={entry._id || i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className="flex items-center gap-3 p-3 rounded-xl"
            style={{
              background: entry.session_uuid === uuid ? 'rgba(124, 58, 237, 0.08)' : 'rgba(255,255,255,0.02)',
              border: entry.session_uuid === uuid ? '1px solid rgba(124, 58, 237, 0.2)' : '1px solid transparent',
            }}
          >
            <span className="text-lg font-bold w-8 text-center" style={{
              color: i === 0 ? '#fbbf24' : i === 1 ? '#94a3b8' : i === 2 ? '#cd7f32' : '#475569',
              fontFamily: "'JetBrains Mono', monospace",
            }}>
              {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
            </span>
            <div className="flex-1">
              <span className="text-sm font-medium" style={{ color: '#f1f5f9' }}>
                {entry.nickname || 'Anonymous'}
              </span>
              {entry.session_uuid === uuid && <span className="text-[9px] ml-2" style={{ color: '#7c3aed' }}>← YOU</span>}
              {entry.share_mind && (
                <span className="text-[9px] ml-2" style={{ color: '#22d3ee' }} title="Hive Mind — graph blueprint can be grafted">
                  🧬
                </span>
              )}
            </div>
            <div className="text-right">
              <div className="text-sm font-bold" style={{ color: '#a78bfa', fontFamily: "'JetBrains Mono', monospace" }}>
                {type === 'xp' ? entry.xp : type === 'misconceptions' ? entry.misconceptions_fixed : entry.streak}
              </div>
              <div className="text-[9px]" style={{ color: '#475569' }}>
                {type === 'xp' ? 'XP' : type === 'misconceptions' ? 'fixed' : 'days'}
              </div>
            </div>
          </motion.div>
        ))}

        {entries.length === 0 && !loading && (
          <div className="text-center py-8" style={{ color: '#475569' }}>
            No entries yet. Be the first to join!
          </div>
        )}
      </div>
    </div>
  );
}
