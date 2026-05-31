import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PERSONA_CARD_FORMAT } from '../../utils/buildPersonaCardBundle';

/**
 * In-app summary of a Persona Card bundle right after export (or anytime bundle is set).
 */
export default function PersonaCardViewerModal({ open, onClose, bundle }) {
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    if (!open) setShowRaw(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const valid = bundle && bundle.format === PERSONA_CARD_FORMAT;
  const p = bundle?.persona || {};
  const topology = bundle?.topology || [];
  const seq = bundle?.mastery_sequence || [];

  return (
    <AnimatePresence>
      {open && valid && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-end md:items-center justify-center p-4"
          style={{ background: 'rgba(5, 5, 8, 0.88)' }}
          onClick={onClose}
          role="presentation"
        >
          <motion.div
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88vh] overflow-hidden rounded-2xl flex flex-col"
            style={{
              background: '#0c0c12',
              border: '1px solid rgba(125, 211, 252, 0.28)',
              boxShadow: '0 24px 80px rgba(0,0,0,0.65)',
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="persona-viewer-title"
          >
            <div
              className="p-4 border-b shrink-0"
              style={{ borderColor: 'rgba(255,255,255,0.06)' }}
            >
              <p
                className="text-[10px] uppercase tracking-widest mb-1"
                style={{ color: '#38bdf8' }}
              >
                Persona Card — in app
              </p>
              <h2
                id="persona-viewer-title"
                className="text-lg font-bold flex items-center gap-2 flex-wrap"
                style={{ color: '#f1f5f9', fontFamily: "'JetBrains Mono', monospace" }}
              >
                <span>{p.emoji || '🧠'}</span>
                <span>{p.display_name || 'Persona'}</span>
              </h2>
              <p className="text-xs mt-1" style={{ color: '#64748b' }}>
                {p.domain || 'General'}
                {p.tagline ? ` · ${p.tagline}` : ''}
              </p>
              <div className="flex flex-wrap gap-3 mt-3 text-[11px]" style={{ color: '#94a3b8' }}>
                <span>
                  <strong style={{ color: '#e2e8f0' }}>{topology.length}</strong> concepts
                </span>
                <span>
                  v<strong style={{ color: '#e2e8f0' }}>{bundle.version ?? '—'}</strong>
                </span>
                {bundle.exportedAt && (
                  <span className="truncate max-w-full" title={bundle.exportedAt}>
                    {new Date(bundle.exportedAt).toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              <div>
                <p
                  className="text-[10px] uppercase tracking-widest mb-2"
                  style={{ color: '#64748b' }}
                >
                  Mastery order
                </p>
                <ol
                  className="list-decimal list-inside space-y-1 text-sm rounded-xl p-3 max-h-48 overflow-y-auto"
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.06)',
                    color: '#cbd5e1',
                  }}
                >
                  {seq.length === 0 && (
                    <li className="list-none text-xs" style={{ color: '#64748b' }}>
                      (empty)
                    </li>
                  )}
                  {seq.map((concept, i) => (
                    <li key={`${concept}-${i}`} className="font-mono text-[13px]">
                      {concept}
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <p
                  className="text-[10px] uppercase tracking-widest mb-2"
                  style={{ color: '#64748b' }}
                >
                  Dependencies (summary)
                </p>
                <ul
                  className="space-y-1.5 text-xs rounded-xl p-3 max-h-40 overflow-y-auto"
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.06)',
                    color: '#94a3b8',
                  }}
                >
                  {topology.slice(0, 40).map((row) => (
                    <li key={row.concept} className="font-mono leading-relaxed">
                      <span style={{ color: '#e2e8f0' }}>{row.concept}</span>
                      {(row.dependencies || []).length > 0 ? (
                        <span>
                          {' '}
                          ← {row.dependencies.join(', ')}
                        </span>
                      ) : (
                        <span style={{ color: '#475569' }}> (roots)</span>
                      )}
                    </li>
                  ))}
                  {topology.length > 40 && (
                    <li style={{ color: '#64748b' }}>
                      … and {topology.length - 40} more (see raw JSON)
                    </li>
                  )}
                </ul>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowRaw((v) => !v)}
                  className="text-[11px] font-bold mb-2"
                  style={{ color: '#7dd3fc' }}
                >
                  {showRaw ? '▼ Hide raw JSON' : '▶ Show raw JSON'}
                </button>
                {showRaw && (
                  <pre
                    className="text-[10px] leading-relaxed p-3 rounded-xl overflow-x-auto max-h-52 overflow-y-auto font-mono"
                    style={{
                      background: 'rgba(0,0,0,0.45)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      color: '#a5b4fc',
                    }}
                  >
                    {JSON.stringify(bundle, null, 2)}
                  </pre>
                )}
              </div>
            </div>

            <div
              className="p-3 border-t shrink-0"
              style={{ borderColor: 'rgba(255,255,255,0.06)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-lg text-xs font-bold"
                style={{ background: 'rgba(125, 211, 252, 0.12)', color: '#7dd3fc' }}
              >
                Close
              </button>
              <p className="text-[10px] text-center mt-2" style={{ color: '#475569' }}>
                File also saved to your Downloads. Import via Graph → 🧬 Graft.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
