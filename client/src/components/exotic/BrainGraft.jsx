import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useSessionStore from '../../store/useSessionStore';
import useGraphStore from '../../store/useGraphStore';
import { useToast } from '../gamification/XPToast';
import { getApiBase } from '../../lib/apiBase';

const API = getApiBase();

import { PERSONA_CARD_FORMAT } from '../../utils/buildPersonaCardBundle';

export default function BrainGraft({ journeyId }) {
  const [open, setOpen] = useState(false);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [grafting, setGrafting] = useState(null);
  const [personaImporting, setPersonaImporting] = useState(false);
  const [pitch, setPitch] = useState('');
  const personaFileRef = useRef(null);
  const uuid = useSessionStore((s) => s.uuid);
  const { addToast } = useToast();
  const setNodes = useGraphStore((s) => s.setNodes);
  const setEdges = useGraphStore((s) => s.setEdges);
  const setIntegrity = useGraphStore((s) => s.setIntegrity);
  const setFragilityMap = useGraphStore((s) => s.setFragilityMap);

  const refreshGraph = useCallback(async () => {
    if (!journeyId) return;
    const res = await fetch(`${API}/api/graph/${journeyId}`);
    const data = await res.json();
    if (data.nodes) setNodes(data.nodes);
    if (data.edges) setEdges(data.edges);
    if (data.integrity !== undefined) setIntegrity(data.integrity);
    if (data.fragility_map) setFragilityMap(data.fragility_map);
  }, [journeyId, setNodes, setEdges, setIntegrity, setFragilityMap]);

  const loadSources = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/graft/sources`);
      const data = await res.json();
      setSources(data.sources || []);
      if (data.pitch) setPitch(data.pitch);
    } catch {
      addToast({ type: 'damage', message: 'Could not load Hive Mind mentors' });
    }
    setLoading(false);
  }, [addToast]);

  const handlePersonaFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uuid || !journeyId) return;
    setPersonaImporting(true);
    try {
      const text = await file.text();
      let bundle;
      try {
        bundle = JSON.parse(text);
      } catch {
        addToast({ type: 'damage', message: 'Invalid JSON — Persona Card must be valid .json from export.' });
        setPersonaImporting(false);
        return;
      }
      if (bundle?.format !== PERSONA_CARD_FORMAT) {
        addToast({
          type: 'damage',
          message: 'Not a Persona Card — use the .json from Graph → 🪪 Persona Card export.',
        });
        setPersonaImporting(false);
        return;
      }
      const res = await fetch(`${API}/api/graft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuid, targetJourneyId: journeyId, bundle }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({ type: 'damage', message: data.error || 'Persona import failed' });
        setPersonaImporting(false);
        return;
      }
      if (data.grafted > 0) {
        addToast({
          type: 'xp_gain',
          message: `Persona Card: +${data.grafted} blueprint nodes from ${data.credit || 'expert'}`,
        });
        await refreshGraph();
        setOpen(false);
      } else {
        addToast({ type: 'combo', message: data.message || 'Nothing new to overlay' });
      }
    } catch {
      addToast({ type: 'damage', message: 'Could not read Persona Card file' });
    }
    setPersonaImporting(false);
  };

  useEffect(() => {
    if (open) loadSources();
  }, [open, loadSources]);

  const handleGraft = async (source) => {
    if (!uuid || !journeyId) return;
    setGrafting(source.journey_id);
    try {
      const res = await fetch(`${API}/api/graft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uuid,
          targetJourneyId: journeyId,
          sourceJourneyId: source.journey_id
        })
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({ type: 'damage', message: data.error || 'Graft failed' });
        return;
      }
      if (data.grafted > 0) {
        addToast({
          type: 'xp_gain',
          message: `Hive Mind: +${data.grafted} ghost nodes from ${data.credit || source.nickname}`
        });
        await refreshGraph();
        setOpen(false);
      } else {
        addToast({ type: 'combo', message: data.message || 'Nothing new to add' });
      }
    } catch {
      addToast({ type: 'damage', message: 'Network error' });
    }
    setGrafting(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3 py-2 rounded-xl text-xs font-bold transition-all"
        style={{
          background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.25), rgba(6, 182, 212, 0.15))',
          border: '1px solid rgba(167, 139, 250, 0.35)',
          color: '#e9d5ff',
          fontFamily: "'JetBrains Mono', monospace"
        }}
        title="Cognitive Grafting — Hive Mind or Persona Card (.json) blueprint overlay"
      >
        🧬 Graft
      </button>

      <input
        ref={personaFileRef}
        type="file"
        accept=".json,application/json,.kdg"
        className="hidden"
        onChange={handlePersonaFile}
      />

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-end md:items-center justify-center p-4"
            style={{ background: 'rgba(5, 5, 8, 0.85)' }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[85vh] overflow-hidden rounded-2xl flex flex-col"
              style={{
                background: '#0c0c12',
                border: '1px solid rgba(167, 139, 250, 0.2)',
                boxShadow: '0 24px 80px rgba(0,0,0,0.6)'
              }}
            >
              <div
                className="p-4 border-b"
                style={{ borderColor: 'rgba(255,255,255,0.06)' }}
              >
                <h2
                  className="text-lg font-bold"
                  style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}
                >
                  🧬 Cognitive Grafting
                </h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: '#64748b' }}>
                  {pitch ||
                    'Hive Mind: live mentors who opted in. Persona Card: download an expert’s Persona .json (summary opens in app) and graft their dependency map onto yours as semi-transparent blueprint ghosts — same engine, portable file.'}
                </p>
              </div>

              <div className="px-3 pb-2">
                <div
                  className="rounded-xl p-3 flex flex-col gap-2"
                  style={{
                    background: 'rgba(14, 165, 233, 0.06)',
                    border: '1px solid rgba(125, 211, 252, 0.22)',
                  }}
                >
                  <p className="text-[10px] uppercase tracking-widest" style={{ color: '#38bdf8' }}>
                    Persona Card (.json)
                  </p>
                  <p className="text-[11px] leading-relaxed" style={{ color: '#64748b' }}>
                    Import a secure portable bundle (structure + mastery order only). Blueprint nodes
                    render lighter than Hive Mind ghosts so you can read your graph underneath.
                  </p>
                  <button
                    type="button"
                    disabled={personaImporting || !uuid || !journeyId}
                    onClick={() => personaFileRef.current?.click()}
                    className="w-full py-2 rounded-lg text-xs font-bold transition-opacity"
                    style={{
                      background: 'rgba(125, 211, 252, 0.12)',
                      border: '1px solid rgba(125, 211, 252, 0.35)',
                      color: '#7dd3fc',
                      opacity: personaImporting ? 0.65 : 1,
                    }}
                  >
                    {personaImporting ? 'Importing…' : 'Choose Persona .json → graft blueprint'}
                  </button>
                </div>
              </div>

              <div className="px-3 pb-1">
                <p className="text-[10px] uppercase tracking-widest" style={{ color: '#475569' }}>
                  Hive Mind (this week)
                </p>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {loading && (
                  <p className="text-center text-sm py-8" style={{ color: '#475569' }}>
                    Scanning the hive…
                  </p>
                )}
                {!loading && sources.length === 0 && (
                  <div className="text-center py-8 px-4">
                    <p className="text-sm mb-2" style={{ color: '#94a3b8' }}>
                      No shared minds this week yet.
                    </p>
                    <p className="text-xs" style={{ color: '#475569' }}>
                      Learners can opt in on the Leaderboard under “Share mind (Hive Mind)”.
                    </p>
                  </div>
                )}
                {!loading &&
                  sources.map((s) => (
                    <div
                      key={`${s.session_uuid}-${s.journey_id}`}
                      className="rounded-xl p-3 flex flex-col gap-2"
                      style={{
                        background: 'rgba(255,255,255,0.03)',
                        border: `1px solid ${s.is_legend ? 'rgba(251, 191, 36, 0.25)' : 'rgba(255,255,255,0.06)'}`
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold" style={{ color: '#f1f5f9' }}>
                              {s.journey_emoji} {s.nickname}
                            </span>
                            {s.is_legend && (
                              <span
                                className="text-[9px] px-2 py-0.5 rounded-full font-bold"
                                style={{
                                  background: 'rgba(251, 191, 36, 0.15)',
                                  color: '#fbbf24'
                                }}
                              >
                                LEGEND
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] mt-0.5" style={{ color: '#64748b' }}>
                            {s.journey_title} · {s.domain} · integrity {s.integrity ?? '—'}
                          </p>
                        </div>
                        <span className="text-[10px] shrink-0" style={{ color: '#7c3aed' }}>
                          #{s.rank}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!!grafting}
                        onClick={() => handleGraft(s)}
                        className="w-full py-2 rounded-lg text-xs font-bold transition-opacity"
                        style={{
                          background: 'rgba(16, 185, 129, 0.15)',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          color: '#34d399',
                          opacity: grafting ? 0.6 : 1
                        }}
                      >
                        {grafting === s.journey_id ? 'Grafting…' : 'Graft blueprint → ghost overlay'}
                      </button>
                    </div>
                  ))}
              </div>

              <div className="p-3 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-full py-2 rounded-lg text-xs"
                  style={{ background: 'rgba(255,255,255,0.05)', color: '#94a3b8' }}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
