import { useCallback, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useToast } from '../gamification/XPToast';
import useSessionStore from '../../store/useSessionStore';
import useJourneyStore from '../../store/useJourneyStore';
import useGraphStore from '../../store/useGraphStore';
import { getApiBase } from '../../lib/apiBase';
import {
  buildPersonaCardBundleFromNodes,
  PERSONA_CARD_FORMAT,
} from '../../utils/buildPersonaCardBundle';
import PersonaCardViewerModal from './PersonaCardViewerModal';

export default function BrainExport({ cyRef }) {
  const { addToast } = useToast();
  const addXP = useSessionStore((s) => s.addXP);
  const uuid = useSessionStore((s) => s.uuid);
  const activeJourneyId = useJourneyStore((s) => s.activeJourneyId);
  const { journeyId: routeJourneyId } = useParams();
  const [shareLoading, setShareLoading] = useState(false);
  const [personaLoading, setPersonaLoading] = useState(false);
  const [personaPreviewBundle, setPersonaPreviewBundle] = useState(null);

  const API = getApiBase();
  const journeyIdForExport = routeJourneyId || activeJourneyId;

  const exportPNG = () => {
    if (!cyRef?.current?.png) return;

    const png = cyRef.current.png({
      output: 'blob',
      bg: '#050508',
      scale: 2,
      full: true,
    });
    if (!(png instanceof Blob) || png.size === 0) {
      addToast({ type: 'damage', message: 'PNG capture failed — try again after the graph settles.' });
      return;
    }

    const url = URL.createObjectURL(png);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kdg-brain-${new Date().toISOString().split('T')[0]}.png`;
    a.click();
    URL.revokeObjectURL(url);

    addXP(5);
    addToast({ type: 'xp_gain', message: '5 XP — Brain exported!' });
  };

  /** Portable Persona Card: same URL as share pack + ?persona=1; if API fails, build from loaded graph. */
  const exportPersonaCard = useCallback(async () => {
    if (!uuid || !journeyIdForExport) {
      addToast({ type: 'damage', message: 'Open a journey first, then export.' });
      return;
    }
    setPersonaLoading(true);
    try {
      const personaApiUrl = `${API}/api/journey/export-pack/${encodeURIComponent(journeyIdForExport)}?uuid=${encodeURIComponent(uuid)}&persona=1`;
      let data = null;
      let builtLocal = false;
      try {
        const res = await fetch(personaApiUrl);
        const raw = await res.text();
        const parsed = JSON.parse(raw);
        if (res.ok && parsed?.format === PERSONA_CARD_FORMAT) {
          data = parsed;
        }
      } catch {
        data = null;
      }

      if (!data) {
        const nodes = useGraphStore.getState().nodes.filter((n) => n.status !== 'ghost');
        if (nodes.length < 2) {
          addToast({
            type: 'damage',
            message:
              'Need at least 2 concepts on the graph. Open the Graph tab, wait for it to load, then try again.',
          });
          setPersonaLoading(false);
          return;
        }
        const journey = useJourneyStore
          .getState()
          .journeys.find((j) => j.journey_id === journeyIdForExport);
        data = buildPersonaCardBundleFromNodes(nodes, {
          display_name: journey?.title?.trim() || 'My journey',
          domain: journey?.domain || nodes[0]?.domain || 'General',
          emoji: journey?.emoji || '🧠',
        });
        builtLocal = true;
      }

      const slug = (data.persona?.display_name || 'persona')
        .slice(0, 36)
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .toLowerCase();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `kdg-persona-${slug}-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(blobUrl);

      setPersonaPreviewBundle(data);

      addToast({
        type: 'success',
        message: builtLocal
          ? 'Persona Card saved (.json) — review the summary in the app, then Graft when ready.'
          : 'Persona Card saved (.json). Summary opened in app — use Graft to overlay.',
      });
    } catch (e) {
      addToast({ type: 'damage', message: e.message || 'Could not save Persona Card file' });
    }
    setPersonaLoading(false);
  }, [API, uuid, journeyIdForExport, addToast]);

  /** Portable pack: journey + nodes — another user can import in Hub. */
  const exportSharePack = useCallback(async () => {
    if (!uuid || !journeyIdForExport) {
      addToast({ type: 'damage', message: 'Open a journey first, then export.' });
      return;
    }
    setShareLoading(true);
    try {
      const res = await fetch(
        `${API}/api/journey/export-pack/${encodeURIComponent(journeyIdForExport)}?uuid=${encodeURIComponent(uuid)}`
      );
      const raw = await res.text();
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          res.ok
            ? 'Invalid JSON from server'
            : `Server error (${res.status}) — is the API running?`
        );
      }
      if (!res.ok) throw new Error(data.error || `Export failed (${res.status})`);

      const slug = (data.journey?.title || 'journey')
        .slice(0, 40)
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .toLowerCase();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kdg-share-${slug}-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      addToast({
        type: 'success',
        message: 'Share pack downloaded — send the .json file; they use Import on Hub.',
      });
    } catch (e) {
      addToast({ type: 'damage', message: e.message || 'Could not export share pack' });
    }
    setShareLoading(false);
  }, [API, uuid, journeyIdForExport, addToast]);

  const exportCytoscapeJSON = () => {
    if (!cyRef?.current) return;

    const data = cyRef.current.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kdg-layout-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      message: 'Graph JSON saved (3D layout snapshot — not for Share pack import).',
    });
  };

  return (
    <>
    <PersonaCardViewerModal
      open={!!personaPreviewBundle}
      onClose={() => setPersonaPreviewBundle(null)}
      bundle={personaPreviewBundle}
    />
    <div className="flex flex-wrap gap-2 justify-end">
      <button
        type="button"
        onClick={exportPNG}
        className="px-3 py-2 rounded-lg text-xs font-medium transition-all hover:scale-105"
        style={{
          background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.15), rgba(124, 58, 237, 0.05))',
          border: '1px solid rgba(124, 58, 237, 0.2)',
          color: '#a78bfa',
        }}
      >
        📸 PNG
      </button>
      <button
        type="button"
        onClick={exportPersonaCard}
        disabled={personaLoading}
        className="px-3 py-2 rounded-lg text-xs font-bold transition-all hover:scale-105 disabled:opacity-50"
        style={{
          background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(124, 58, 237, 0.08))',
          border: '1px solid rgba(125, 211, 252, 0.35)',
          color: '#7dd3fc',
        }}
        title="Persona Card — downloads .json, opens summary in app; juniors graft the file as blueprint overlay"
      >
        {personaLoading ? '…' : '🪪 Persona Card'}
      </button>
      <button
        type="button"
        onClick={exportSharePack}
        disabled={shareLoading}
        className="px-3 py-2 rounded-lg text-xs font-bold transition-all hover:scale-105 disabled:opacity-50"
        style={{
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(6, 182, 212, 0.1))',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          color: '#34d399',
        }}
        title="Full journey + graph nodes for a friend to import"
      >
        {shareLoading ? '…' : '📦 Share pack'}
      </button>
      <button
        type="button"
        onClick={exportCytoscapeJSON}
        className="px-3 py-2 rounded-lg text-xs font-medium transition-all hover:scale-105"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          color: '#94a3b8',
        }}
        title="Force-graph graphData JSON — debugging / backup"
      >
        📄 Graph JSON
      </button>
    </div>
    </>
  );
}
