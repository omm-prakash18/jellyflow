import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import {
  ZoomIn, ZoomOut, RotateCcw, Move, Maximize2, Minimize2, Focus,
  PlayCircle, CheckCircle2, AlertTriangle, Layers, Cpu, Database, X, Copy, GitBranch,
} from 'lucide-react';
import {
  jsonToFlow, flowBounds, fitToView, zoomAt,
  NODE_WIDTH, NODE_HEIGHT, type FlowNode,
} from '../lib/flow';

interface InfiniteCanvasFlowProps {
  jsonInput: string;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

type View = { scale: number; x: number; y: number };

const MIN_SCALE = 0.1;
const MAX_SCALE = 4;
const DRAG_THRESHOLD = 4;

const TYPE_ICON: Record<string, React.ReactNode> = {
  start: <PlayCircle size={14} className="node-icon node-icon-start" aria-hidden />,
  api: <Cpu size={14} className="node-icon node-icon-api" aria-hidden />,
  database: <Database size={14} className="node-icon node-icon-database" aria-hidden />,
  decision: <AlertTriangle size={14} className="node-icon node-icon-decision" aria-hidden />,
  end: <CheckCircle2 size={14} className="node-icon node-icon-end" aria-hidden />,
};
const typeIcon = (type?: string) => TYPE_ICON[type ?? ''] ?? <Layers size={14} className="node-icon" aria-hidden />;

export default function InfiniteCanvasFlow({ jsonInput, onToast }: InfiniteCanvasFlowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const flow = useMemo(() => jsonToFlow(jsonInput), [jsonInput]);

  // User-dragged positions override the computed layout (parent remounts us via `key` on new input).
  const [moved, setMoved] = useState<Record<string, { x: number; y: number }>>({});
  const nodes = useMemo(
    () => flow.nodes.map(n => (moved[n.id] ? { ...n, ...moved[n.id] } : n)),
    [flow.nodes, moved],
  );
  const nodeMap = useMemo(() => new Map(nodes.map(n => [n.id, n])), [nodes]);

  const [view, setView] = useState<View>({ scale: 1, x: 40, y: 40 });
  const viewRef = useRef(view);
  useLayoutEffect(() => { viewRef.current = view; }, [view]);
  const [animate, setAnimate] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const selected = selectedId ? nodeMap.get(selectedId) ?? null : null;
  const focusId = hoverId ?? selectedId;

  /* ── View helpers ─────────────────────────────────────── */
  const animateTo = useCallback((next: View | ((v: View) => View)) => {
    setAnimate(true);
    setView(next);
    window.setTimeout(() => setAnimate(false), 260);
  }, []);

  const fit = useCallback((smooth = true) => {
    const el = containerRef.current;
    const b = flowBounds(nodes);
    if (!el || !b) return;
    const next = fitToView(b, { width: el.clientWidth, height: el.clientHeight }, { maxScale: 1.1 });
    if (smooth) animateTo(next); else setView(next);
  }, [nodes, animateTo]);

  const zoomBy = useCallback((factor: number) => {
    const el = containerRef.current;
    if (!el) return;
    animateTo(v => zoomAt(v, factor, { x: el.clientWidth / 2, y: el.clientHeight / 2 }, { min: MIN_SCALE, max: MAX_SCALE }));
  }, [animateTo]);

  const resetView = useCallback(() => animateTo({ scale: 1, x: 40, y: 40 }), [animateTo]);

  // Fit the whole graph on first paint (and when the graph itself changes).
  const fitRef = useRef(fit);
  useLayoutEffect(() => { fitRef.current = fit; }, [fit]);
  useEffect(() => {
    const raf = requestAnimationFrame(() => fitRef.current(false));
    return () => cancelAnimationFrame(raf);
  }, [flow]);

  // Re-fit once when entering/leaving fullscreen so the graph uses the new space.
  useEffect(() => {
    const raf = requestAnimationFrame(() => fitRef.current(true));
    return () => cancelAnimationFrame(raf);
  }, [isFullscreen]);

  /* ── Wheel zoom: React's onWheel is passive, so attach a native listener ── */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const point = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        // Pinch-to-zoom on trackpads arrives as ctrl+wheel with small deltas.
        const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
        setView(v => zoomAt(v, factor, point, { min: MIN_SCALE, max: MAX_SCALE }));
      } else {
        setView(v => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  /* ── Pointer interactions (mouse, pen and touch) ──────── */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { kind: 'pan'; startX: number; startY: number; viewX: number; viewY: number; moved: boolean }
    | { kind: 'node'; id: string; offsetX: number; offsetY: number; startX: number; startY: number; moved: boolean }
    | { kind: 'pinch'; dist: number; scale: number }
    | null
  >(null);

  const toCanvas = (clientX: number, clientY: number) => {
    const rect = containerRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - rect.left - v.x) / v.scale, y: (clientY - rect.top - v.y) / v.scale };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.canvas-ui')) return; // dock, details panel
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    try { containerRef.current?.setPointerCapture(e.pointerId); } catch { /* synthetic / already released pointer */ }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), scale: viewRef.current.scale };
      setIsPanning(false);
      return;
    }

    const nodeEl = (e.target as HTMLElement).closest<HTMLElement>('[data-node-id]');
    if (nodeEl) {
      const id = nodeEl.dataset.nodeId!;
      const n = nodeMap.get(id);
      if (!n) return;
      const p = toCanvas(e.clientX, e.clientY);
      gesture.current = { kind: 'node', id, offsetX: p.x - n.x, offsetY: p.y - n.y, startX: e.clientX, startY: e.clientY, moved: false };
    } else {
      gesture.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, viewX: viewRef.current.x, viewY: viewRef.current.y, moved: false };
      setIsPanning(true);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;

    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const rect = containerRef.current!.getBoundingClientRect();
      const mid = { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top };
      const target = g.scale * (Math.hypot(a.x - b.x, a.y - b.y) / Math.max(g.dist, 1));
      setView(v => zoomAt(v, target / v.scale, mid, { min: MIN_SCALE, max: MAX_SCALE }));
    } else if (g.kind === 'pan') {
      const dx = e.clientX - g.startX, dy = e.clientY - g.startY;
      if (!g.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      g.moved = true;
      setView(v => ({ ...v, x: g.viewX + dx, y: g.viewY + dy }));
    } else if (g.kind === 'node') {
      if (!g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < DRAG_THRESHOLD) return;
      g.moved = true;
      const p = toCanvas(e.clientX, e.clientY);
      setMoved(m => ({ ...m, [g.id]: { x: p.x - g.offsetX, y: p.y - g.offsetY } }));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g && pointers.current.size === 0) {
      if (g.kind === 'node' && !g.moved) setSelectedId(id => (id === g.id ? null : g.id));
      if (g.kind === 'pan' && !g.moved) setSelectedId(null);
      gesture.current = null;
    } else if (g?.kind === 'pinch' && pointers.current.size === 1) {
      gesture.current = null; // lift one finger: stop gesture, avoid a jump
    }
    setIsPanning(false);
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.canvas-ui, [data-node-id]')) return;
    fit();
  };

  /* ── Keyboard shortcuts (canvas must have focus) ──────── */
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('.canvas-details')) return;
    const PAN = e.shiftKey ? 160 : 60;
    const k = e.key;
    let handled = true;
    if (k === '+' || k === '=') zoomBy(1.2);
    else if (k === '-' || k === '_') zoomBy(1 / 1.2);
    else if (k === '0') resetView();
    else if (k === 'f' || k === 'F') fit();
    else if (k === 'ArrowLeft') animateTo(v => ({ ...v, x: v.x + PAN }));
    else if (k === 'ArrowRight') animateTo(v => ({ ...v, x: v.x - PAN }));
    else if (k === 'ArrowUp') animateTo(v => ({ ...v, y: v.y + PAN }));
    else if (k === 'ArrowDown') animateTo(v => ({ ...v, y: v.y - PAN }));
    else if (k === 'Escape') {
      if (selectedId) setSelectedId(null);
      else if (isFullscreen) setIsFullscreen(false);
      else handled = false;
    } else if ((k === 'Enter' || k === ' ') && (e.target as HTMLElement).dataset.nodeId) {
      const id = (e.target as HTMLElement).dataset.nodeId!;
      setSelectedId(cur => (cur === id ? null : id));
    } else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const centerOn = (n: FlowNode) => {
    const el = containerRef.current;
    if (!el) return;
    animateTo(v => ({
      ...v,
      x: el.clientWidth / 2 - (n.x + NODE_WIDTH / 2) * v.scale,
      y: el.clientHeight / 2 - (n.y + NODE_HEIGHT / 2) * v.scale,
    }));
  };

  const copyPath = (path?: string) => {
    if (!path) return;
    navigator.clipboard?.writeText(path).then(
      () => onToast?.('✓ Path copied'),
      () => onToast?.('Clipboard unavailable', 'error'),
    );
  };

  const { parents, childCounts } = useMemo(() => {
    const parents = new Map<string, Set<string>>();
    const childCounts = new Map<string, number>();
    for (const e of flow.edges) {
      if (!parents.has(e.target)) parents.set(e.target, new Set());
      parents.get(e.target)!.add(e.source);
      childCounts.set(e.source, (childCounts.get(e.source) ?? 0) + 1);
    }
    return { parents, childCounts };
  }, [flow.edges]);
  const childCount = (id: string) => childCounts.get(id) ?? 0;
  const linked = (a: string, b: string) => !!parents.get(a)?.has(b) || !!parents.get(b)?.has(a);

  const gridSize = 24 * view.scale;

  return (
    <div
      ref={containerRef}
      className={`infinite-canvas-viewport${isFullscreen ? ' fullscreen-active' : ''}${isPanning ? ' panning' : ''}`}
      tabIndex={0}
      role="application"
      aria-label="Interactive flowchart canvas. Use plus and minus to zoom, arrow keys to pan, F to fit, Tab to move between nodes."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
    >
      <div
        className="canvas-bg-grid"
        style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${gridSize}px ${gridSize}px` }}
      />

      {nodes.length === 0 ? (
        <div className="empty-state canvas-empty">
          <div className="empty-state-box"><GitBranch size={22} /></div>
          <div className="empty-state-title">Nothing to draw</div>
          <div className="empty-state-hint">The JSON is empty or has no structure to visualise.</div>
        </div>
      ) : (
        <div
          className={`infinite-canvas-content${animate ? ' animating' : ''}`}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        >
          <svg className="canvas-svg-layer" aria-hidden>
            <defs>
              <marker id="ic-arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" className="edge-arrow" />
              </marker>
              <marker id="ic-arrowhead-selected" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" className="edge-arrow-active" />
              </marker>
              <linearGradient id="ic-edge-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#00d4ff" stopOpacity="0.8" />
              </linearGradient>
            </defs>

            {flow.edges.map(edge => {
              const s = nodeMap.get(edge.source);
              const t = nodeMap.get(edge.target);
              if (!s || !t) return null;
              const startX = s.x + NODE_WIDTH, startY = s.y + NODE_HEIGHT / 2;
              const endX = t.x, endY = t.y + NODE_HEIGHT / 2;
              const dx = Math.max(Math.abs(endX - startX) * 0.5, 40);
              const d = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;
              const active = focusId === edge.source || focusId === edge.target;
              return (
                <g key={edge.id} className={`canvas-edge${active ? ' active' : ''}${focusId && !active ? ' dimmed' : ''}`}>
                  <path d={d} className="edge-halo" />
                  <path
                    d={d}
                    className={`edge-path${edge.animated ? ' animated' : ''}`}
                    markerEnd={active ? 'url(#ic-arrowhead-selected)' : 'url(#ic-arrowhead)'}
                  />
                  {edge.label && (
                    <g transform={`translate(${(startX + endX) / 2}, ${(startY + endY) / 2 - 8})`}>
                      <rect x="-38" y="-10" width="76" height="18" rx="4" className="edge-label-bg" />
                      <text x="0" y="3" textAnchor="middle" className="edge-label-text">{edge.label}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {nodes.map(node => {
            const isSelected = selectedId === node.id;
            const dimmed = focusId !== null && focusId !== node.id && !linked(node.id, focusId);
            return (
              <div
                key={node.id}
                data-node-id={node.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`${node.type} node ${node.label}${node.sublabel ? `: ${node.sublabel}` : ''}`}
                title={node.path}
                className={`canvas-node-card node-type-${node.type}${isSelected ? ' selected' : ''}${dimmed ? ' dimmed' : ''}`}
                style={{ left: node.x, top: node.y, width: NODE_WIDTH, minHeight: NODE_HEIGHT }}
                onPointerEnter={() => setHoverId(node.id)}
                onPointerLeave={() => setHoverId(h => (h === node.id ? null : h))}
                onFocus={() => setHoverId(node.id)}
                onBlur={() => setHoverId(h => (h === node.id ? null : h))}
              >
                <div className="node-handle handle-left" />
                <div className="node-handle handle-right" />
                <div className="node-card-header">
                  <div className="node-card-header-left">
                    {typeIcon(node.type)}
                    <span className="node-card-badge">{node.valueType && node.valueType !== 'node' ? node.valueType : node.type}</span>
                  </div>
                  {node.status && <div className={`node-status-dot ${node.status}`} title={`Status: ${node.status}`} />}
                </div>
                <div className="node-card-body">
                  <div className="node-card-title">{node.label}</div>
                  {node.sublabel && <div className="node-card-sublabel">{node.sublabel}</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {flow.truncated && (
        <div className="canvas-ui canvas-banner" role="status">
          <AlertTriangle size={12} /> Large input — showing the first {nodes.length} nodes. Nodes marked with an orange dot have hidden children.
        </div>
      )}

      {/* ── Selection details ───────────────────────────── */}
      {selected && (
        <aside className="canvas-ui canvas-details" aria-label="Node details">
          <div className="canvas-details-head">
            {typeIcon(selected.type)}
            <strong className="canvas-details-title">{selected.label}</strong>
            <button className="dock-icon-btn" onClick={() => setSelectedId(null)} aria-label="Close details" title="Close (Esc)">
              <X size={14} />
            </button>
          </div>
          <dl className="canvas-details-list">
            {selected.path && (<><dt>Path</dt><dd><code>{selected.path}</code></dd></>)}
            <dt>Type</dt><dd>{selected.valueType ?? selected.type}</dd>
            {selected.preview !== undefined && (<><dt>Value</dt><dd><code className="canvas-details-value">{selected.preview}</code></dd></>)}
            <dt>Children</dt><dd>{childCount(selected.id)}{selected.truncatedChildren ? ` (+${selected.truncatedChildren} hidden)` : ''}</dd>
          </dl>
          <div className="canvas-details-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => centerOn(selected)}><Focus size={12} /> Center</button>
            {selected.path && (
              <button className="btn btn-ghost btn-sm" onClick={() => copyPath(selected.path)}><Copy size={12} /> Copy path</button>
            )}
          </div>
        </aside>
      )}

      {/* ── Floating control dock ───────────────────────── */}
      <div className="canvas-ui floating-canvas-dock" role="toolbar" aria-label="Canvas controls">
        <div className="dock-hint-text">
          <Move size={12} aria-hidden />
          <span>Drag to pan · Scroll to zoom · <kbd className="kbd">F</kbd> fit</span>
        </div>
        <div className="dock-vr" />
        <div className="dock-controls">
          <button className="dock-icon-btn" onClick={() => zoomBy(1 / 1.2)} title="Zoom out (−)" aria-label="Zoom out"><ZoomOut size={14} /></button>
          <span className="dock-scale-text" aria-live="polite">{Math.round(view.scale * 100)}%</span>
          <button className="dock-icon-btn" onClick={() => zoomBy(1.2)} title="Zoom in (+)" aria-label="Zoom in"><ZoomIn size={14} /></button>
          <button className="dock-icon-btn" onClick={resetView} title="Reset to 100% (0)" aria-label="Reset zoom"><RotateCcw size={14} /></button>
          <button className="dock-icon-btn" onClick={() => fit()} title="Fit to view (F)" aria-label="Fit to view"><Focus size={14} /></button>
          <button
            className={`dock-icon-btn${isFullscreen ? ' active' : ''}`}
            onClick={() => setIsFullscreen(f => !f)}
            title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
