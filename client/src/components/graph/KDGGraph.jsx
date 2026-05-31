import {
  useRef,
  useMemo,
  useCallback,
  useState,
  useEffect,
  useLayoutEffect,
  useImperativeHandle,
} from 'react';
import * as THREE from 'three';
import ForceGraph3D from 'react-force-graph-3d';
import useGraphStore from '../../store/useGraphStore';
import { playNodeTone } from '../../utils/sonification';

/** Must match `nodeRelSize` on ForceGraph3D (used for sphere radius and bbox padding). */
const GRAPH_NODE_REL_SIZE = 6;

function linkKey(source, target) {
  return `${String(source)}|${String(target)}`;
}

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Avoid collapsing every node to id "undefined" when _id/id are missing after JSON merge. */
function canonicalNodeId(node, index = 0) {
  const raw = node?._id ?? node?.id;
  if (raw != null && typeof raw === 'object') {
    if (raw.$oid != null) return String(raw.$oid);
    if (typeof raw.toString === 'function') {
      const ts = raw.toString();
      if (ts && ts !== '[object Object]') return ts;
    }
  }
  const s = raw != null && raw !== '' ? String(raw) : '';
  if (s && s !== 'undefined' && s !== '[object Object]') return s;
  const concept = node?.concept != null ? String(node.concept) : '';
  return `local-${index}-${concept.slice(0, 48) || 'node'}`;
}

function canonicalLinkEndpoint(v) {
  if (v == null) return null;
  if (typeof v === 'object') {
    if (v.$oid != null) return String(v.$oid);
    const inner = v._id ?? v.id;
    if (inner != null && typeof inner === 'object' && inner.$oid != null) return String(inner.$oid);
    if (inner != null && inner !== '') return String(inner);
    return null;
  }
  const s = String(v);
  if (!s || s === 'undefined' || s === '[object Object]') return null;
  return s;
}

function dataUrlToBlob(dataUrl) {
  const [header, b64] = dataUrl.split(',');
  const mime = header?.match(/:(.*?);/)?.[1] || 'image/png';
  const binary = atob(b64 || '');
  const u8 = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) u8[i] = binary.charCodeAt(i);
  return new Blob([u8], { type: mime });
}

function maxNodeRadiusWorld(nodes) {
  let m = GRAPH_NODE_REL_SIZE;
  for (const n of nodes) {
    const v = Math.max(0, n.val ?? 1);
    m = Math.max(m, Math.cbrt(v) * GRAPH_NODE_REL_SIZE * 1.25);
  }
  return m;
}

/** Same radius as three-forcegraph default spheres (`nodeVal` + `nodeRelSize`). */
function nodeSphereRadius(val) {
  return Math.cbrt(Math.max(0, val ?? 1)) * GRAPH_NODE_REL_SIZE;
}

/**
 * Canvas used as a Sprite texture: filled disc + centered white label (readable from any orbit angle).
 */
function createLabeledNodeSprite(label, fillHex) {
  const w = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = w;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = w / 2;
  const cy = w / 2;
  const discR = w * 0.43;

  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.fillStyle = fillHex;
  ctx.globalAlpha = 0.96;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(2, w * 0.006);
  ctx.stroke();

  const raw = String(label ?? '').trim() || '·';
  const maxW = discR * 1.62;
  const maxH = discR * 1.52;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';

  const wrapToFont = (fs) => {
    ctx.font = `600 ${fs}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
    const words = raw.split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width <= maxW) {
        line = trial;
      } else {
        if (line) lines.push(line);
        if (ctx.measureText(word).width > maxW) {
          let acc = '';
          for (const ch of word) {
            const t2 = acc + ch;
            if (ctx.measureText(t2).width <= maxW) acc = t2;
            else {
              if (acc) lines.push(acc);
              acc = ch;
            }
          }
          line = acc;
        } else {
          line = word;
        }
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  let fontPx = Math.round(discR * 0.36);
  let lines = [];
  while (fontPx >= 11) {
    lines = wrapToFont(fontPx);
    const lh = fontPx * 1.14;
    const tall = lines.length * lh;
    let wideOk = true;
    for (const ln of lines) {
      if (ctx.measureText(ln).width > maxW) {
        wideOk = false;
        break;
      }
    }
    if (wideOk && tall <= maxH) break;
    fontPx -= 1;
  }

  ctx.font = `600 ${fontPx}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
  const lineHeight = fontPx * 1.14;
  const blockH = lines.length * lineHeight;
  let y = cy - blockH / 2 + lineHeight / 2;
  for (const ln of lines) {
    ctx.fillText(ln, cx, y);
    y += lineHeight;
  }

  const tex = new THREE.CanvasTexture(canvas);
  if ('colorSpace' in tex) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: true,
  });
  const sprite = new THREE.Sprite(mat);
  return { sprite, tex, mat };
}

/** BBox of simulated node centers (ignores label sprites so fit is not skewed). */
function bboxFromSimulatedNodes(nodes) {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const n of nodes) {
    if (n.x == null || n.y == null || n.z == null) continue;
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y);
    minZ = Math.min(minZ, n.z);
    maxZ = Math.max(maxZ, n.z);
  }
  if (!Number.isFinite(minX)) return null;
  const pad = maxNodeRadiusWorld(nodes);
  return {
    x: [minX - pad, maxX + pad],
    y: [minY - pad, maxY + pad],
    z: [minZ - pad, maxZ + pad],
  };
}

/**
 * Aim orbit at the graph cluster center. Default zoomToFit always uses world origin as
 * lookAt, so a layout drifted off (0,0,0) sits in a corner of the canvas.
 */
function fitCameraToCluster(fg, bbox, paddingPx, viewHeight, transitionMs = 0) {
  if (!fg?.cameraPosition || !fg.camera || !bbox || bbox.x == null) return false;
  const cx = (bbox.x[0] + bbox.x[1]) / 2;
  const cy = (bbox.y[0] + bbox.y[1]) / 2;
  const cz = (bbox.z[0] + bbox.z[1]) / 2;
  const sx = Math.max(bbox.x[1] - bbox.x[0], 1e-3);
  const sy = Math.max(bbox.y[1] - bbox.y[0], 1e-3);
  const sz = Math.max(bbox.z[1] - bbox.z[0], 1e-3);
  const maxSpan = Math.max(sx, sy, sz, 48);

  const camera = fg.camera();
  const h = Math.max(viewHeight || 400, 200);
  const pad = Math.max(6, paddingPx ?? 50);
  const vFovRad = ((camera.fov * Math.PI) / 180) * Math.max(0.4, 1 - (2 * pad) / h);
  const tanHalf = Math.tan(vFovRad / 2);
  const distY = maxSpan / (2 * tanHalf);
  const distX = maxSpan / (2 * tanHalf * Math.max(camera.aspect || 1, 0.35));
  const distance = Math.max(distX, distY, 90) * 1.05;

  const center = { x: cx, y: cy, z: cz };
  fg.cameraPosition(
    { x: cx, y: cy, z: cz + distance },
    center,
    transitionMs
  );
  return true;
}

/**
 * 3D force-directed graph (react-force-graph-3d).
 * Exposes a Cytoscape-shaped ref on `cyRef` for cascade, particles, export, HUD fit.
 */
export default function KDGGraph({ onNodeClick, cyRef }) {
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const fragilityMap = useGraphStore((s) => s.fragilityMap);
  const journeySig = nodes[0]?.journey_id ?? '';

  const fgRef = useRef();
  const containerRef = useRef(null);
  const posRef = useRef(new Map());
  const needsCameraFitRef = useRef(true);
  const layoutGenRef = useRef(0);
  const cascadeRef = useRef({
    nodeClasses: new Map(),
    linkClass: new Map(),
  });

  const [dims, setDims] = useState(() =>
    typeof window !== 'undefined'
      ? { width: Math.max(200, window.innerWidth), height: Math.max(200, window.innerHeight) }
      : { width: 800, height: 600 }
  );
  const dimsRef = useRef(dims);
  dimsRef.current = dims;

  const [renderTick, setRenderTick] = useState(0);
  const bump = useCallback(() => setRenderTick((t) => t + 1), []);

  const measureContainer = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let w = Math.floor(r.width) || el.clientWidth || 0;
    let h = Math.floor(r.height) || el.clientHeight || 0;
    if (w < 8 || h < 8) {
      w = Math.max(200, Math.floor((typeof window !== 'undefined' && window.innerWidth) || 800));
      h = Math.max(200, Math.floor((typeof window !== 'undefined' && window.innerHeight) || 600));
    } else {
      w = Math.max(200, w);
      h = Math.max(200, h);
    }
    setDims((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
  }, []);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    measureContainer();
    const ro = new ResizeObserver(() => measureContainer());
    ro.observe(el);
    const raf = requestAnimationFrame(() => measureContainer());
    const t1 = window.setTimeout(measureContainer, 60);
    const t2 = window.setTimeout(measureContainer, 220);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
    };
  }, [measureContainer]);

  useEffect(() => {
    cascadeRef.current.nodeClasses.clear();
    cascadeRef.current.linkClass.clear();
    needsCameraFitRef.current = true;
    fgRef.current?.refresh?.();
    bump();
  }, [journeySig, bump]);

  useEffect(() => {
    needsCameraFitRef.current = true;
  }, [nodes, edges]);

  const graphData = useMemo(() => {
    const seen = new Set();
    const n = nodes.map((node, index) => {
      const id = canonicalNodeId(node, index);
      const fm = fragilityMap[id];
      let val = node.is_boss ? 14 : node.status === 'misconception' ? 9 : 5;
      if (fm?.label === 'critical') val *= 1.45;
      else if (fm?.label === 'high') val *= 1.2;
      const graftOrigin =
        node.graft_origin ||
        (node.status === 'ghost' && node.graft_batch_id ? 'hive' : null);
      if (node.status === 'ghost' && graftOrigin === 'persona') {
        val = Math.min(val, 3.4);
      } else if (node.status === 'ghost') {
        val = Math.min(val, 4.6);
      }
      return {
        id,
        name: node.concept,
        status: node.status,
        domain: node.domain || 'General',
        val,
        graftOrigin,
      };
    });
    const idSet = new Set(n.map((nd) => nd.id));
    const l = [];
    edges.forEach((e) => {
      const src = canonicalLinkEndpoint(e.source);
      const tgt = canonicalLinkEndpoint(e.target);
      if (!src || !tgt || src === tgt) return;
      if (!idSet.has(src) || !idSet.has(tgt)) return;
      const k = linkKey(src, tgt);
      if (seen.has(k)) return;
      seen.add(k);
      l.push({ source: src, target: tgt });
    });
    return { nodes: n, links: l };
  }, [nodes, edges, fragilityMap]);

  const neighborNamesByNodeId = useMemo(() => {
    const idSet = new Set(graphData.nodes.map((nd) => String(nd.id)));
    const idToName = new Map(graphData.nodes.map((nd) => [String(nd.id), nd.name ?? '']));
    const nbr = new Map();
    for (const nd of graphData.nodes) nbr.set(String(nd.id), new Set());
    for (const link of graphData.links) {
      const s = typeof link.source === 'object' ? link.source.id : link.source;
      const t = typeof link.target === 'object' ? link.target.id : link.target;
      const a = String(s);
      const b = String(t);
      if (!idSet.has(a) || !idSet.has(b)) continue;
      const nameB = idToName.get(b);
      const nameA = idToName.get(a);
      if (nameB) nbr.get(a).add(nameB);
      if (nameA) nbr.get(b).add(nameA);
    }
    const out = new Map();
    for (const [id, set] of nbr) {
      out.set(id, [...set].sort((x, y) => String(x).localeCompare(String(y))));
    }
    return out;
  }, [graphData]);

  const nodeLabelHtml = useCallback(
    (node) => {
      const id = String(node.id);
      const title = escHtml(node.name || id);
      const blueprint =
        node.status === 'ghost' && node.graftOrigin === 'persona'
          ? '<div style="margin-top:3px;font-size:10px;opacity:0.75;color:#7dd3fc;font-weight:600;">Persona Card · blueprint overlay</div>'
          : '';
      const linked = neighborNamesByNodeId.get(id) || [];
      if (linked.length === 0) {
        return `<div style="font-family:system-ui,sans-serif;"><b>${title}</b>${blueprint}</div>`;
      }
      const lines = linked.map((n) => escHtml(n)).join('<br/>');
      return `<div style="font-family:system-ui,sans-serif;"><b>${title}</b>${blueprint}<div style="margin-top:4px;opacity:0.92;font-weight:500;font-size:11px;line-height:1.35;">${lines}</div></div>`;
    },
    [neighborNamesByNodeId]
  );

  /** Force-graph mutates these node objects in place; ref stays current for onEngineTick. */
  const graphDataRef = useRef(graphData);
  graphDataRef.current = graphData;

  // react-force-graph-3d ref does NOT expose .graphData() (see package methodNames).
  const syncPositions = useCallback(() => {
    for (const nd of graphDataRef.current.nodes) {
      if (nd.x != null && nd.id != null) {
        posRef.current.set(String(nd.id), { x: nd.x, y: nd.y, z: nd.z });
      }
    }
  }, []);

  /** Re-measure + refresh WebGL after hard refresh / flex layout (avoids persistent black canvas). */
  useEffect(() => {
    if (nodes.length === 0) return;
    const kick = () => {
      measureContainer();
      fgRef.current?.refresh?.();
      needsCameraFitRef.current = true;
      requestAnimationFrame(() => {
        const fg = fgRef.current;
        if (!fg) return;
        syncPositions();
        let bbox = bboxFromSimulatedNodes(graphDataRef.current.nodes);
        if (!bbox) {
          try {
            bbox = fg.getGraphBbox?.();
          } catch {
            bbox = null;
          }
        }
        const h = dimsRef.current.height;
        if (bbox && fitCameraToCluster(fg, bbox, 55, h, 0)) return;
        try {
          fg.zoomToFit?.(500, 55);
        } catch {
          /* ignore */
        }
      });
    };
    kick();
    const a = window.setTimeout(kick, 90);
    const b = window.setTimeout(kick, 280);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [journeySig, nodes.length, measureContainer, syncPositions]);

  useEffect(() => {
    fgRef.current?.refresh?.();
  }, [dims.width, dims.height]);

  const runCameraFit = useCallback(() => {
    const fg = fgRef.current;
    if (!fg || !needsCameraFitRef.current || graphData.nodes.length === 0) return;
    needsCameraFitRef.current = false;
    syncPositions();
    let bbox = bboxFromSimulatedNodes(graphDataRef.current.nodes);
    if (!bbox) {
      try {
        bbox = fg.getGraphBbox?.();
      } catch {
        bbox = null;
      }
    }
    const fitted = bbox && fitCameraToCluster(fg, bbox, 55, dims.height, 520);
    if (!fitted) {
      try {
        fg.zoomToFit(700, 55);
      } catch (e) {
        console.warn('zoomToFit', e);
      }
    }
  }, [graphData.nodes.length, dims.height, syncPositions]);

  const handleEngineStop = useCallback(() => {
    requestAnimationFrame(() => runCameraFit());
  }, [runCameraFit]);

  /** Backup frame — ref/camera sometimes miss the first engine stop or bbox is still degenerate. */
  useEffect(() => {
    if (nodes.length === 0) return;
    layoutGenRef.current += 1;
    const gen = layoutGenRef.current;
    const t = window.setTimeout(() => {
      if (layoutGenRef.current !== gen) return;
      const fg = fgRef.current;
      if (!fg) return;
      syncPositions();
      let bbox = bboxFromSimulatedNodes(graphDataRef.current.nodes);
      if (!bbox) {
        try {
          bbox = fg.getGraphBbox?.();
        } catch {
          bbox = null;
        }
      }
      if (bbox && fitCameraToCluster(fg, bbox, 50, dims.height, 0)) return;
      try {
        fg.zoomToFit(900, 50);
      } catch (_) {
        /* ignore */
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [journeySig, nodes.length, edges.length, dims.height, syncPositions]);

  const ensureNodeClasses = (id) => {
    if (!cascadeRef.current.nodeClasses.has(id)) {
      cascadeRef.current.nodeClasses.set(id, new Set());
    }
    return cascadeRef.current.nodeClasses.get(id);
  };

  const ensureLinkClasses = (k) => {
    if (!cascadeRef.current.linkClass.has(k)) {
      cascadeRef.current.linkClass.set(k, new Set());
    }
    return cascadeRef.current.linkClass.get(k);
  };

  const nodeColor = useCallback(
    (node) => {
      void renderTick;
      const cls = cascadeRef.current.nodeClasses.get(node.id);
      if (cls?.has('cascade-resolved')) return '#34d399';
      if (cls?.has('cascade-resolving')) return '#fbbf24';
      switch (node.status) {
        case 'misconception':
          return '#ef4444';
        case 'gap':
          return '#64748b';
        case 'fixed':
          return '#10b981';
        case 'ghost':
          if (node.graftOrigin === 'persona') {
            return '#7dd3fc';
          }
          return '#22d3ee';
        default:
          return '#94a3b8';
      }
    },
    [renderTick]
  );

  /** Billboards with concept name on a colored disc (visible without hover). */
  const nodeThreeObject = useCallback(
    (node) => {
      const r = nodeSphereRadius(node.val);
      const hex = nodeColor(node);
      const built = createLabeledNodeSprite(node.name, hex);
      if (!built) return undefined;
      const { sprite } = built;
      const d = r * 2.42;
      sprite.scale.set(d, d, 1);
      const g = new THREE.Group();
      g.add(sprite);
      return g;
    },
    [nodeColor]
  );

  const linkColor = useCallback(
    (link) => {
      void renderTick;
      const s = typeof link.source === 'object' ? link.source.id : link.source;
      const t = typeof link.target === 'object' ? link.target.id : link.target;
      const k = linkKey(s, t);
      const lc = cascadeRef.current.linkClass.get(k);
      if (lc?.has('cascade-edge-resolved')) return 'rgba(52, 211, 153, 0.9)';
      if (lc?.has('cascade-edge')) return 'rgba(251, 191, 36, 0.95)';
      const sourceNode = graphData.nodes.find((n) => n.id === String(s));
      const targetNode = graphData.nodes.find((n) => n.id === String(t));
      if (targetNode?.status === 'misconception') return 'rgba(239, 68, 68, 0.5)';
      if (sourceNode?.graftOrigin === 'persona' || targetNode?.graftOrigin === 'persona') {
        return 'rgba(125, 211, 252, 0.22)';
      }
      return 'rgba(6, 182, 212, 0.35)';
    },
    [renderTick, graphData.nodes]
  );

  const handleNodeClick = useCallback(
    (node) => {
      const full = nodes.find((n, i) => canonicalNodeId(n, i) === node.id);
      if (full && onNodeClick) {
        onNodeClick({ ...full });
      }
      if (node.domain && node.status) {
        playNodeTone(node.domain, node.status);
      }
    },
    [nodes, onNodeClick]
  );

  const emptyIncomers = () => ({
    length: 0,
    addClass() {},
    removeClass() {},
  });

  useImperativeHandle(
    cyRef,
    () => ({
      getElementById(nodeId) {
        const id = String(nodeId);
        if (!graphData.nodes.some((n) => n.id === id)) {
          return {
            length: 0,
            renderedPosition: () => ({ x: 0, y: 0 }),
            addClass() {},
            removeClass() {},
            incomers: () => emptyIncomers(),
            data() {},
          };
        }

        return {
          length: 1,
          id: () => id,
          renderedPosition: () => {
            const p = posRef.current.get(id);
            const fg = fgRef.current;
            if (!p || !fg || typeof fg.graph2ScreenCoords !== 'function') {
              return { x: dims.width / 2, y: dims.height / 2 };
            }
            try {
              const scr = fg.graph2ScreenCoords(p.x, p.y, p.z);
              return { x: scr.x, y: scr.y };
            } catch {
              return { x: 0, y: 0 };
            }
          },
          addClass(c) {
            ensureNodeClasses(id).add(c);
            fgRef.current?.refresh?.();
            bump();
          },
          removeClass(c) {
            ensureNodeClasses(id).delete(c);
            fgRef.current?.refresh?.();
            bump();
          },
          incomers() {
            const incoming = edges.filter((e) => canonicalLinkEndpoint(e.target) === id);
            return {
              length: incoming.length,
              addClass(c) {
                incoming.forEach((e) => {
                  const s = canonicalLinkEndpoint(e.source);
                  const t = canonicalLinkEndpoint(e.target);
                  if (s && t) ensureLinkClasses(linkKey(s, t)).add(c);
                });
                fgRef.current?.refresh?.();
                bump();
              },
              removeClass(c) {
                incoming.forEach((e) => {
                  const s = canonicalLinkEndpoint(e.source);
                  const t = canonicalLinkEndpoint(e.target);
                  if (s && t) ensureLinkClasses(linkKey(s, t)).delete(c);
                });
                fgRef.current?.refresh?.();
                bump();
              },
            };
          },
          data() {},
        };
      },

      fitToIds(nodeIds) {
        const fg = fgRef.current;
        if (!fg || !nodeIds?.length) return;
        const set = new Set(nodeIds.map(String));
        syncPositions();
        const sub = graphDataRef.current.nodes.filter((n) => set.has(String(n.id)));
        let bbox = bboxFromSimulatedNodes(sub);
        if (!bbox) {
          try {
            bbox = fg.getGraphBbox?.((n) => set.has(String(n.id)));
          } catch {
            bbox = null;
          }
        }
        if (bbox && fitCameraToCluster(fg, bbox, 90, dims.height, 450)) return;
        try {
          fg.zoomToFit(500, 90, (n) => set.has(n.id));
        } catch (e) {
          console.warn('zoomToFit', e);
        }
      },

      /** Cytoscape-compatible: returns Blob when opts.output === 'blob', else data URL string. */
      png(opts = {}) {
        const fg = fgRef.current;
        const r = fg?.renderer?.();
        const canvas = r?.domElement;
        if (!canvas) {
          if (opts.output === 'blob') {
            return new Blob([], { type: 'image/png' });
          }
          return '';
        }
        try {
          const dataUrl = canvas.toDataURL('image/png');
          if (opts.output === 'blob') {
            return dataUrlToBlob(dataUrl);
          }
          return dataUrl;
        } catch {
          if (opts.output === 'blob') {
            return new Blob([], { type: 'image/png' });
          }
          return '';
        }
      },

      json() {
        return {
          format: 'force-graph-3d',
          graphData,
        };
      },
    }),
    [graphData, edges, dims.width, dims.height, bump]
  );

  if (nodes.length === 0) {
    return (
      <div
        className="absolute inset-0 min-h-0 min-w-0 flex items-center justify-center"
        style={{ backgroundColor: '#050508' }}
      >
        <div className="text-center">
          <p className="text-5xl mb-4">🧠</p>
          <p className="text-sm" style={{ color: '#475569' }}>
            No concepts yet. Paste some content to start mapping.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 min-h-0 min-w-0 z-0"
      style={{ backgroundColor: '#050508' }}
    >
      <ForceGraph3D
        ref={fgRef}
        width={dims.width}
        height={dims.height}
        graphData={graphData}
        backgroundColor="#050508"
        nodeLabel={nodeLabelHtml}
        nodeThreeObject={nodeThreeObject}
        nodeVal="val"
        nodeRelSize={GRAPH_NODE_REL_SIZE}
        nodeColor={nodeColor}
        nodeOpacity={0.95}
        nodeResolution={16}
        linkColor={linkColor}
        linkWidth={0.55}
        linkOpacity={0.55}
        linkDirectionalParticles={1}
        linkDirectionalParticleWidth={1.2}
        linkDirectionalParticleSpeed={0.006}
        linkDirectionalParticleColor={() => 'rgba(148, 163, 184, 0.6)'}
        showNavInfo={false}
        controlType="orbit"
        enablePointerInteraction
        enableNavigationControls
        enableNodeDrag={true}
        onNodeClick={handleNodeClick}
        onEngineTick={syncPositions}
        onEngineStop={handleEngineStop}
        warmupTicks={100}
        cooldownTicks={100}
        d3AlphaDecay={0.022}
        d3VelocityDecay={0.35}
        rendererConfig={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      />
      <div
        className="absolute bottom-3 left-3 text-[10px] pointer-events-none select-none"
        style={{ color: '#475569', fontFamily: "'JetBrains Mono', monospace" }}
      >
        3D · drag to orbit · scroll zoom
      </div>
    </div>
  );
}
