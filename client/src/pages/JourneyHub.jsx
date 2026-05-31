import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Download, Swords, Trophy, Flame,
  Trash2, Sparkles,
} from 'lucide-react';
import useSessionStore from '../store/useSessionStore';
import useJourneyStore from '../store/useJourneyStore';
import HealthRing from '../components/shared/HealthRing';
import CognitiveNetwork3D from '../components/shared/CognitiveNetwork3D';
import { useToast } from '../components/gamification/XPToast';
import { getApiBase } from '../lib/apiBase';

/* ── Constants ──────────────────────────────────────────────────────────── */

const EMOJI_OPTIONS = ['📚', '⚛️', '🤖', '🧬', '🧪', '📐', '🌍', '💻', '🎵', '📊', '🔬', '🧠', '⚡', '🔥', '🎯', '💡'];
const COLOR_OPTIONS = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1', '#14b8a6'];

/* ── Floating Card wrapper ──────────────────────────────────────────────── */

function FloatingCard({ children, className = '', glowColor, onClick, ...props }) {
  const defaultGlow = 'rgba(99, 102, 241, 0.25)';
  const glow = glowColor || defaultGlow;

  return (
    <motion.div
      initial={{ y: 0, scale: 1 }}
      whileHover={{
        y: -8,
        scale: 1.02,
        boxShadow: `0 20px 50px ${glow}, 0 0 30px ${glow}`,
      }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={`cursor-pointer ${className}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/* ── Main Component ─────────────────────────────────────────────────────── */

export default function JourneyHub() {
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('📚');
  const [domain, setDomain] = useState('');
  const [color, setColor] = useState('#7c3aed');
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const importInputRef = useRef(null);

  const uuid = useSessionStore(s => s.uuid);
  const xp = useSessionStore(s => s.xp);
  const levelTitle = useSessionStore(s => s.levelTitle);
  const streak = useSessionStore(s => s.streak);
  const journeys = useJourneyStore(s => s.journeys);
  const setJourneys = useJourneyStore(s => s.setJourneys);
  const addJourney = useJourneyStore(s => s.addJourney);
  const removeJourney = useJourneyStore(s => s.removeJourney);
  const navigate = useNavigate();
  const { addToast } = useToast();

  const API = getApiBase();

  // Fetch journeys on mount
  useEffect(() => {
    if (!uuid) return;
    fetch(`${API}/api/journey/${uuid}`)
      .then(r => r.json())
      .then(data => {
        if (data.journeys) setJourneys(data.journeys);
      })
      .catch(() => {});
  }, [uuid, API, setJourneys]);

  const handleCreate = async () => {
    if (!title.trim()) return;
    setCreating(true);
    try {
      const res = await fetch(`${API}/api/journey`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuid, title, emoji, domain: domain || 'General', color })
      });
      const data = await res.json();
      if (data.journey) {
        addJourney(data.journey);
        setShowCreate(false);
        setTitle('');
        setEmoji('📚');
        setDomain('');
        setColor('#7c3aed');
        navigate(`/journey/${data.journey.journey_id}`);
      }
    } catch (err) {
      console.error('Create journey error:', err);
    }
    setCreating(false);
  };

  const handleDelete = async (e, journeyId) => {
    e.stopPropagation();
    if (!confirm('Delete this journey and all its data?')) return;
    try {
      await fetch(`${API}/api/journey/${journeyId}`, { method: 'DELETE' });
      removeJourney(journeyId);
    } catch (err) {
      console.error('Delete journey error:', err);
    }
  };

  const openJourney = async (journeyId) => {
    try {
      await fetch(`${API}/api/journey/${journeyId}/open`, { method: 'PATCH' });
    } catch {}
    navigate(`/journey/${journeyId}`);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uuid) return;
    setImporting(true);
    try {
      const text = await file.text();
      const pack = JSON.parse(text);
      if (pack?.format === 'kdg-persona-card') {
        addToast({
          type: 'combo',
          message:
            'That file is a Persona Card (.json). Open any journey → Graph → 🧬 Graft → "Choose Persona .json" to overlay the blueprint on your graph.',
        });
        setImporting(false);
        return;
      }
      const res = await fetch(`${API}/api/journey/import-pack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuid, pack }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      addJourney(data.journey);
      addToast({
        type: 'success',
        message: `Imported "${data.journey.title}" (${data.importedNodes} concepts)`,
      });
      navigate(`/journey/${data.journey.journey_id}`);
    } catch (err) {
      const netFail =
        err?.name === 'TypeError' ||
        String(err?.message || '').toLowerCase().includes('failed to fetch');
      addToast({
        type: 'damage',
        message: netFail
          ? 'Can\'t reach API — run `npm run dev` from the project root so the server and Vite start together.'
          : err.message || 'Invalid file — use a KDG share pack (.json from 📦 Share pack), not a Persona Card',
      });
    }
    setImporting(false);
  };

  /* ─── RENDER ──────────────────────────────────────────────────────────── */

  return (
    <div className="h-screen overflow-y-auto" style={{ backgroundColor: '#050510' }}>
      {/* 3D Animated Network Background */}
      <CognitiveNetwork3D />

      {/* Main content container */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-8">

        {/* ─── Header ───────────────────────────────────────────────────── */}
        <header className="flex items-center justify-between mb-10">
          <div>
            <h1
              className="text-3xl font-extrabold tracking-tight"
              style={{
                background: 'linear-gradient(135deg, #a78bfa, #6366f1, #38bdf8)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              KDG
            </h1>
            <p className="text-sm" style={{ color: '#64748b' }}>
              Knowledge Dependency Graph
            </p>
          </div>

          {/* Gamification Widget Pill */}
          <div
            className="rounded-full px-5 py-2.5 flex items-center gap-4"
            style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {/* Streak */}
            <div className="flex items-center gap-1.5">
              <Flame size={16} className="text-orange-400" />
              <span className="text-xs font-bold" style={{ color: '#e2e8f0' }}>
                {streak} DAY STREAK
              </span>
            </div>
            {/* Separator */}
            <div className="w-px h-4" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }} />
            {/* XP & Level */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold" style={{ color: '#a78bfa' }}>{xp} XP</span>
              <span className="text-xs" style={{ color: '#64748b' }}>{levelTitle}</span>
            </div>
          </div>
        </header>

        {/* ─── Primary Action Buttons ───────────────────────────────────── */}
        <input
          ref={importInputRef}
          type="file"
          accept="application/json,.json,.kdg"
          className="hidden"
          onChange={handleImportFile}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
          {/* + New Journey */}
          <FloatingCard
            onClick={() => setShowCreate(true)}
            className="rounded-2xl px-6 py-5 flex items-center gap-4"
            style={{
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.25), rgba(124, 58, 237, 0.15))',
              border: '1px solid rgba(99, 102, 241, 0.3)',
              backdropFilter: 'blur(12px)',
            }}
            glowColor="rgba(99, 102, 241, 0.3)"
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                boxShadow: '0 0 20px rgba(99, 102, 241, 0.4)',
              }}
            >
              <Plus size={22} className="text-white" />
            </div>
            <div>
              <div className="text-base font-bold" style={{ color: '#e2e8f0' }}>
                New Journey
              </div>
              <div className="text-xs" style={{ color: '#818cf8' }}>
                Start a knowledge graph
              </div>
            </div>
          </FloatingCard>

          {/* Import shared journey */}
          <FloatingCard
            onClick={() => !importing && uuid && importInputRef.current?.click()}
            className={`rounded-2xl px-6 py-5 flex items-center gap-4 ${importing || !uuid ? 'opacity-50' : ''}`}
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(12px)',
            }}
            glowColor="rgba(20, 184, 166, 0.3)"
            title="Import a full-journey share pack (.json)."
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(20, 184, 166, 0.15)', border: '1px solid rgba(20, 184, 166, 0.25)' }}
            >
              <Download size={22} style={{ color: '#2dd4bf' }} />
            </div>
            <div>
              <div className="text-base font-bold" style={{ color: '#e2e8f0' }}>
                {importing ? 'Importing…' : 'Import Shared Journey'}
              </div>
              <div className="text-xs" style={{ color: '#64748b' }}>
                Load a .json share pack
              </div>
            </div>
          </FloatingCard>
        </div>

        {/* ─── Your Journeys Section ────────────────────────────────────── */}
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider uppercase" style={{ color: '#64748b' }}>
            Your Journeys
          </h2>
          <span className="text-xs" style={{ color: '#475569' }}>{journeys.length} total</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
          <AnimatePresence>
            {journeys.map((j) => (
              <FloatingCard
                key={j.journey_id}
                layout
                onClick={() => openJourney(j.journey_id)}
                className="rounded-xl overflow-hidden group"
                glowColor={`${j.color}40`}
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                  backdropFilter: 'blur(12px)',
                }}
              >
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="p-5"
                >
                  {/* Delete button */}
                  <button
                    onClick={(e) => handleDelete(e, j.journey_id)}
                    className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity w-7 h-7 rounded-full flex items-center justify-center"
                    style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171' }}
                  >
                    <Trash2 size={13} />
                  </button>

                  {/* Card Header: Icon + Title + Domain Tag */}
                  <div className="flex items-start gap-3 mb-4">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0"
                      style={{ backgroundColor: `${j.color}20` }}
                    >
                      {j.emoji || '📚'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        className="text-lg font-bold truncate leading-tight"
                        style={{ color: '#f1f5f9' }}
                      >
                        {j.title}
                      </h3>
                      <span
                        className="inline-block mt-1 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${j.color}20`,
                          color: j.color,
                        }}
                      >
                        {j.domain || 'General'}
                      </span>
                    </div>
                  </div>

                  {/* Card Body: Stats Row + Health Ring */}
                  <div className="flex items-center justify-between">
                    <div className="flex gap-4">
                      {[
                        { label: 'NODES', value: j.node_count || 0, color: '#94a3b8' },
                        { label: 'GAPS', value: j.gap_count || 0, color: '#f43f5e' },
                        { label: 'WRONG', value: j.misconception_count || 0, color: '#f59e0b' },
                        { label: 'FIXED', value: j.fixed_count || 0, color: '#10b981' },
                      ].map(s => (
                        <div key={s.label} className="text-center">
                          <div
                            className="text-xl font-bold"
                            style={{ color: s.color, fontFamily: "'JetBrains Mono', monospace" }}
                          >
                            {s.value}
                          </div>
                          <div
                            className="text-[10px] uppercase tracking-wider font-medium"
                            style={{ color: '#475569' }}
                          >
                            {s.label}
                          </div>
                        </div>
                      ))}
                    </div>
                    <HealthRing value={j.integrity ?? 100} size={56} strokeWidth={5} />
                  </div>

                  {/* Card Footer */}
                  <div
                    className="mt-3 pt-3"
                    style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
                  >
                    <span className="text-xs" style={{ color: '#475569' }}>
                      {j.last_opened_at
                        ? `Opened ${new Date(j.last_opened_at).toLocaleDateString()}`
                        : 'Never opened'}
                    </span>
                  </div>
                </motion.div>
              </FloatingCard>
            ))}
          </AnimatePresence>
        </div>

        {/* Empty State */}
        {journeys.length === 0 && (
          <div className="text-center py-20 mb-10">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-5"
                style={{
                  background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.1))',
                  border: '1px solid rgba(99, 102, 241, 0.2)',
                }}
              >
                <Sparkles size={32} style={{ color: '#818cf8' }} />
              </div>
              <h3 className="text-xl font-bold mb-2" style={{ color: '#e2e8f0' }}>
                No journeys yet
              </h3>
              <p className="text-sm max-w-xs mx-auto" style={{ color: '#64748b' }}>
                Create your first knowledge graph journey to start mapping your understanding
              </p>
            </motion.div>
          </div>
        )}

        {/* ─── Secondary Action Buttons ─────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FloatingCard
            onClick={() => navigate('/battle')}
            className="rounded-2xl px-6 py-5 flex items-center gap-4"
            glowColor="rgba(99, 102, 241, 0.25)"
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(99, 102, 241, 0.15)', border: '1px solid rgba(99, 102, 241, 0.25)' }}
            >
              <Swords size={22} style={{ color: '#a78bfa' }} />
            </div>
            <div>
              <div className="text-base font-bold" style={{ color: '#c4b5fd' }}>
                Battle Mode
              </div>
              <div className="text-xs" style={{ color: '#64748b' }}>
                Challenge your knowledge
              </div>
            </div>
          </FloatingCard>

          <FloatingCard
            onClick={() => navigate('/leaderboard')}
            className="rounded-2xl px-6 py-5 flex items-center gap-4"
            glowColor="rgba(245, 158, 11, 0.25)"
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.25)' }}
            >
              <Trophy size={22} style={{ color: '#fbbf24' }} />
            </div>
            <div>
              <div className="text-base font-bold" style={{ color: '#fcd34d' }}>
                Leaderboard
              </div>
              <div className="text-xs" style={{ color: '#64748b' }}>
                See how you rank
              </div>
            </div>
          </FloatingCard>
        </div>

        {/* Bottom spacer */}
        <div className="h-8" />
      </div>

      {/* ─── Create Journey Modal ───────────────────────────────────────── */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(8px)' }}
            onClick={() => setShowCreate(false)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="w-full max-w-md rounded-2xl shadow-2xl p-6"
              style={{
                background: 'rgba(15, 15, 25, 0.95)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                backdropFilter: 'blur(20px)',
              }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="text-xl font-bold mb-5 flex items-center gap-2" style={{ color: '#f1f5f9' }}>
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    boxShadow: '0 0 15px rgba(99,102,241,0.4)',
                  }}
                >
                  <Plus size={16} className="text-white" />
                </div>
                New Journey
              </h2>

              {/* Title */}
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Quantum Physics, AI Ethics..."
                className="w-full px-4 py-3 rounded-xl text-sm outline-none mb-3 transition-all"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: '#f1f5f9',
                }}
                onFocus={e => e.target.style.borderColor = 'rgba(99,102,241,0.5)'}
                onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.08)'}
                autoFocus
              />

              {/* Domain */}
              <input
                type="text"
                value={domain}
                onChange={e => setDomain(e.target.value)}
                placeholder="Domain (e.g. Physics, CS, Biology)"
                className="w-full px-4 py-3 rounded-xl text-sm outline-none mb-4 transition-all"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: '#f1f5f9',
                }}
                onFocus={e => e.target.style.borderColor = 'rgba(99,102,241,0.5)'}
                onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.08)'}
              />

              {/* Emoji Picker */}
              <p className="text-[10px] uppercase tracking-widest mb-2 font-semibold" style={{ color: '#64748b' }}>
                Icon
              </p>
              <div className="flex flex-wrap gap-2 mb-4">
                {EMOJI_OPTIONS.map(em => (
                  <button
                    key={em}
                    onClick={() => setEmoji(em)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-lg transition-all"
                    style={{
                      backgroundColor: emoji === em ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255,255,255,0.03)',
                      border: emoji === em ? '1px solid rgba(99, 102, 241, 0.5)' : '1px solid rgba(255,255,255,0.06)',
                      transform: emoji === em ? 'scale(1.1)' : 'scale(1)',
                    }}
                  >
                    {em}
                  </button>
                ))}
              </div>

              {/* Color Picker */}
              <p className="text-[10px] uppercase tracking-widest mb-2 font-semibold" style={{ color: '#64748b' }}>
                Accent Color
              </p>
              <div className="flex gap-2 mb-5">
                {COLOR_OPTIONS.map(c => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className="w-8 h-8 rounded-full transition-all"
                    style={{
                      backgroundColor: c,
                      border: color === c ? '3px solid #e2e8f0' : '3px solid transparent',
                      transform: color === c ? 'scale(1.15)' : 'scale(1)',
                      boxShadow: color === c ? `0 0 16px ${c}60` : 'none',
                    }}
                  />
                ))}
              </div>

              {/* Create Button */}
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleCreate}
                disabled={creating || !title.trim()}
                className="w-full py-3.5 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50"
                style={{
                  background: creating
                    ? 'rgba(100,100,120,0.3)'
                    : `linear-gradient(135deg, ${color}, ${color}cc)`,
                  boxShadow: creating ? 'none' : `0 4px 20px ${color}40`,
                }}
              >
                {creating ? 'Creating...' : `${emoji} Create Journey`}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
