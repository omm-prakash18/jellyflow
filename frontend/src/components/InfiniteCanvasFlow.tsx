import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ZoomIn, ZoomOut, RotateCcw, Move, Maximize2, Minimize2, Focus,
  PlayCircle, CheckCircle2, AlertTriangle, Layers, Cpu, Database
} from 'lucide-react';

export interface FlowNode {
  id: string;
  type?: 'start' | 'process' | 'decision' | 'end' | 'api' | 'database' | string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  status?: 'active' | 'success' | 'warning' | 'idle';
  data?: Record<string, any>;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  animated?: boolean;
}

export interface FlowData {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

interface InfiniteCanvasFlowProps {
  data?: FlowData;
  jsonInput?: string;
}

const DEFAULT_FLOW_DATA: FlowData = {
  nodes: [
    { id: '1', type: 'start', label: 'HTTP Request', sublabel: 'POST /generate-flow', x: 80, y: 180, status: 'success' },
    { id: '2', type: 'process', label: 'Validate JSON', sublabel: 'Payload Size Check', x: 340, y: 180, status: 'success' },
    { id: '3', type: 'decision', label: 'Is Valid JSON?', sublabel: 'Syntax Verification', x: 600, y: 180, status: 'active' },
    { id: '4', type: 'api', label: 'Gemini LLM Parser', sublabel: 'Generates Mermaid Graph', x: 880, y: 100, status: 'active' },
    { id: '5', type: 'process', label: 'Fallback Engine', sublabel: 'Local AST Graphing', x: 880, y: 280, status: 'idle' },
    { id: '6', type: 'database', label: 'State & Job Store', sublabel: 'JOBS[job_id] Updated', x: 1160, y: 180, status: 'success' },
    { id: '7', type: 'end', label: 'Render Flowchart', sublabel: 'SVG Canvas Rendered', x: 1420, y: 180, status: 'success' },
  ],
  edges: [
    { id: 'e1-2', source: '1', target: '2', animated: true },
    { id: 'e2-3', source: '2', target: '3' },
    { id: 'e3-4', source: '3', target: '4', label: 'Yes (Valid)' },
    { id: 'e3-5', source: '3', target: '5', label: 'API Fallback' },
    { id: 'e4-6', source: '4', target: '6', animated: true },
    { id: 'e5-6', source: '5', target: '6' },
    { id: 'e6-7', source: '6', target: '7', animated: true },
  ],
};

const NODE_WIDTH = 240;
const NODE_HEIGHT = 85;

export function parseArbitraryJsonToFlow(jsonStr: string): FlowData {
  if (!jsonStr || !jsonStr.trim()) return DEFAULT_FLOW_DATA;

  try {
    const data = JSON.parse(jsonStr);
    if (!data || typeof data !== 'object') return DEFAULT_FLOW_DATA;

    // 1. Check if explicit nodes & edges structure is provided
    if (Array.isArray(data.nodes) && data.nodes.length > 0) {
      return {
        nodes: data.nodes.map((n: any, idx: number) => ({
          id: String(n.id || `node-${idx}`),
          type: n.type || 'process',
          label: String(n.label || n.name || `Node ${idx + 1}`),
          sublabel: n.sublabel || (n.value !== undefined ? String(n.value) : undefined),
          x: typeof n.x === 'number' ? n.x : 100 + (idx % 4) * 260,
          y: typeof n.y === 'number' ? n.y : 100 + Math.floor(idx / 4) * 160,
          status: n.status,
        })),
        edges: Array.isArray(data.edges) ? data.edges.map((e: any, idx: number) => ({
          id: String(e.id || `edge-${idx}`),
          source: String(e.source),
          target: String(e.target),
          label: e.label,
          animated: e.animated,
        })) : [],
      };
    }

    // 2. Tree structure & clean subtree height layout
    interface TreeNode {
      id: string;
      key: string;
      value: any;
      type: string;
      sublabel?: string;
      depth: number;
      children: TreeNode[];
      x: number;
      y: number;
      treeHeight: number;
    }

    function createTree(val: any, keyName: string, parentPath: string, depth: number): TreeNode {
      const currentPath = parentPath ? `${parentPath}.${keyName}` : keyName;
      let nodeType = 'process';
      let sublabel: string | undefined = undefined;
      const children: TreeNode[] = [];

      if (val === null || val === undefined) {
        nodeType = 'process';
        sublabel = 'null';
      } else if (typeof val !== 'object') {
        const isBool = typeof val === 'boolean';
        nodeType = isBool ? 'decision' : typeof val === 'number' ? 'api' : 'process';
        sublabel = String(val);
      } else if (Array.isArray(val)) {
        nodeType = 'database';
        sublabel = `Array [${val.length} items]`;
        if (depth < 5) {
          val.forEach((item, idx) => {
            children.push(createTree(item, `[${idx}]`, currentPath, depth + 1));
          });
        }
      } else {
        nodeType = depth === 0 ? 'start' : 'process';
        sublabel = `Object {${Object.keys(val).length} keys}`;
        if (depth < 5) {
          Object.entries(val).forEach(([k, v]) => {
            children.push(createTree(v, k, currentPath, depth + 1));
          });
        }
      }

      return {
        id: currentPath,
        key: keyName,
        value: val,
        type: nodeType,
        sublabel,
        depth,
        children,
        x: 0,
        y: 0,
        treeHeight: 1,
      };
    }

    const rootLabel = Array.isArray(data) ? 'JSON Array' : 'JSON Root';
    const rootTree = createTree(data, rootLabel, '', 0);

    // Calculate subtree heights for clean vertical spacing
    function calcTreeHeight(node: TreeNode): number {
      if (node.children.length === 0) {
        node.treeHeight = 1;
        return 1;
      }
      let h = 0;
      node.children.forEach(child => {
        h += calcTreeHeight(child);
      });
      node.treeHeight = Math.max(h, 1);
      return node.treeHeight;
    }

    calcTreeHeight(rootTree);

    // Assign positions cleanly without line overlaps
    const NODE_H_GAP = 320;
    const NODE_V_GAP = 135;
    const START_X = 60;
    const START_Y = 60;

    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];

    function positionTree(node: TreeNode, x: number, startY: number) {
      node.x = x;
      const totalSpan = node.treeHeight * NODE_V_GAP;
      node.y = startY + (totalSpan - NODE_V_GAP) / 2;

      nodes.push({
        id: node.id,
        type: node.type,
        label: node.key,
        sublabel: node.sublabel,
        x: node.x,
        y: node.y,
        status: node.depth === 0 ? 'success' : node.type === 'decision' ? 'active' : 'idle',
      });

      let currentChildY = startY;
      node.children.forEach(child => {
        const childSpan = child.treeHeight * NODE_V_GAP;
        positionTree(child, x + NODE_H_GAP, currentChildY);
        edges.push({
          id: `e-${node.id}-${child.id}`,
          source: node.id,
          target: child.id,
          animated: child.type === 'api' || child.type === 'database',
        });
        currentChildY += childSpan;
      });
    }

    positionTree(rootTree, START_X, START_Y);

    return { nodes, edges };
  } catch {
    return DEFAULT_FLOW_DATA;
  }
}

export default function InfiniteCanvasFlow({ data, jsonInput }: InfiniteCanvasFlowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Parse or compute nodes and edges
  const [flowData, setFlowData] = useState<FlowData>(() => data || DEFAULT_FLOW_DATA);

  // Transform state
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [scale, setScale] = useState(1);

  // Interaction states
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [nodeOffset, setNodeOffset] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Update nodes from jsonInput prop if provided
  useEffect(() => {
    if (jsonInput) {
      const parsedFlow = parseArbitraryJsonToFlow(jsonInput);
      setFlowData(parsedFlow);
    }
  }, [jsonInput]);

  /* ── 1. Pointer-Centered Mouse Wheel Zooming ──────────── */
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.88;
    const minScale = 0.2;
    const maxScale = 5;
    const newScale = Math.min(Math.max(scale * zoomFactor, minScale), maxScale);

    if (newScale === scale) return;

    // Adjust pan so the point under the mouse cursor remains static
    const newPanX = mouseX - (mouseX - pan.x) * (newScale / scale);
    const newPanY = mouseY - (mouseY - pan.y) * (newScale / scale);

    setScale(newScale);
    setPan({ x: newPanX, y: newPanY });
  }, [scale, pan]);

  /* ── 2. Canvas Panning Interaction ───────────────────── */
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only pan if clicking canvas background (not on node)
    if ((e.target as HTMLElement).closest('.canvas-node')) return;
    setIsPanning(true);
    setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    setSelectedNodeId(null);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - startPan.x,
        y: e.clientY - startPan.y,
      });
    } else if (draggingNodeId) {
      // Move dragged node
      const mouseX = (e.clientX - (containerRef.current?.getBoundingClientRect().left || 0) - pan.x) / scale;
      const mouseY = (e.clientY - (containerRef.current?.getBoundingClientRect().top || 0) - pan.y) / scale;

      setFlowData(prev => ({
        ...prev,
        nodes: prev.nodes.map(n =>
          n.id === draggingNodeId
            ? { ...n, x: mouseX - nodeOffset.x, y: mouseY - nodeOffset.y }
            : n
        ),
      }));
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDraggingNodeId(null);
  };

  /* ── 3. Double-Click Reset ────────────────────────────── */
  const handleDoubleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.canvas-node')) return;
    setPan({ x: 60, y: 60 });
    setScale(1);
  };

  /* ── Node Dragging Setup ─────────────────────────────── */
  const handleNodeMouseDown = (e: React.MouseEvent, nodeId: string, nodeX: number, nodeY: number) => {
    e.stopPropagation();
    setSelectedNodeId(nodeId);
    setDraggingNodeId(nodeId);
    
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseCanvasX = (e.clientX - rect.left - pan.x) / scale;
    const mouseCanvasY = (e.clientY - rect.top - pan.y) / scale;

    setNodeOffset({
      x: mouseCanvasX - nodeX,
      y: mouseCanvasY - nodeY,
    });
  };

  /* ── Reset / Center Helper ───────────────────────────── */
  const resetView = () => {
    setPan({ x: 60, y: 60 });
    setScale(1);
  };

  const centerDiagram = () => {
    if (!flowData.nodes.length || !containerRef.current) return;
    const minX = Math.min(...flowData.nodes.map(n => n.x));
    const maxX = Math.max(...flowData.nodes.map(n => n.x + NODE_WIDTH));
    const minY = Math.min(...flowData.nodes.map(n => n.y));
    const maxY = Math.max(...flowData.nodes.map(n => n.y + NODE_HEIGHT));

    const diagWidth = maxX - minX;
    const diagHeight = maxY - minY;

    const rect = containerRef.current.getBoundingClientRect();
    const fitScale = Math.min((rect.width - 100) / diagWidth, (rect.height - 100) / diagHeight, 1.5);
    
    const targetScale = Math.max(fitScale, 0.4);
    const targetPanX = (rect.width - diagWidth * targetScale) / 2 - minX * targetScale;
    const targetPanY = (rect.height - diagHeight * targetScale) / 2 - minY * targetScale;

    setScale(targetScale);
    setPan({ x: targetPanX, y: targetPanY });
  };

  // Node position map for rendering edges
  const nodeMap = new Map(flowData.nodes.map(n => [n.id, n]));

  // Icon helper by type
  const getTypeIcon = (type?: string) => {
    switch (type) {
      case 'start': return <PlayCircle size={14} style={{ color: '#10b981' }} />;
      case 'api': return <Cpu size={14} style={{ color: '#00d4ff' }} />;
      case 'database': return <Database size={14} style={{ color: '#f59e0b' }} />;
      case 'decision': return <AlertTriangle size={14} style={{ color: '#c084fc' }} />;
      case 'end': return <CheckCircle2 size={14} style={{ color: '#f43f5e' }} />;
      default: return <Layers size={14} style={{ color: '#c8e04a' }} />;
    }
  };

  return (
    <div
      ref={containerRef}
      className={`infinite-canvas-viewport ${isFullscreen ? 'fullscreen-active' : ''}`}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        cursor: isPanning ? 'grabbing' : 'grab',
        userSelect: 'none',
      }}
    >
      {/* ── Background Grid Pattern ─────────────────────── */}
      <div
        className="canvas-bg-grid"
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px)',
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          backgroundSize: `${24 * scale}px ${24 * scale}px`,
          pointerEvents: 'none',
        }}
      />

      {/* ── Transformable Inner Canvas ───────────────────── */}
      <div
        className="infinite-canvas-content"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: '0 0',
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
        }}
      >
        {/* ── SVG Edge Overlay ──────────────────────────── */}
        <svg
          className="canvas-svg-layer"
          style={{
            position: 'absolute',
            width: 5000,
            height: 5000,
            top: 0,
            left: 0,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <marker
              id="ic-arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="rgba(200, 224, 74, 0.75)" />
            </marker>
            <marker
              id="ic-arrowhead-selected"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#c8e04a" />
            </marker>
            <linearGradient id="ic-edge-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(200, 224, 74, 0.6)" />
              <stop offset="100%" stopColor="rgba(0, 212, 255, 0.7)" />
            </linearGradient>
          </defs>

          {flowData.edges.map(edge => {
            const sourceNode = nodeMap.get(edge.source);
            const targetNode = nodeMap.get(edge.target);
            if (!sourceNode || !targetNode) return null;

            // Compute connection handle coordinates
            const startX = sourceNode.x + NODE_WIDTH;
            const startY = sourceNode.y + NODE_HEIGHT / 2;
            const endX = targetNode.x;
            const endY = targetNode.y + NODE_HEIGHT / 2;

            // Bezier control points for smooth fluid curves
            const dx = Math.abs(endX - startX) * 0.5;
            const cp1x = startX + Math.max(dx, 40);
            const cp1y = startY;
            const cp2x = endX - Math.max(dx, 40);
            const cp2y = endY;

            const pathD = `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`;
            const isSelected = selectedNodeId === edge.source || selectedNodeId === edge.target;

            return (
              <g key={edge.id} className="canvas-edge-group">
                {/* Outer halo path */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={isSelected ? 'rgba(200, 224, 74, 0.3)' : 'transparent'}
                  strokeWidth={8}
                />
                {/* Main curve path */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={isSelected ? 'url(#ic-edge-gradient)' : 'rgba(255, 255, 255, 0.25)'}
                  strokeWidth={isSelected ? 2.5 : 1.8}
                  strokeDasharray={edge.animated ? '6 4' : undefined}
                  markerEnd={isSelected ? 'url(#ic-arrowhead-selected)' : 'url(#ic-arrowhead)'}
                />
                {/* Edge Label */}
                {edge.label && (
                  <g transform={`translate(${(startX + endX) / 2}, ${(startY + endY) / 2 - 8})`}>
                    <rect
                      x="-38"
                      y="-10"
                      width="76"
                      height="18"
                      rx="4"
                      fill="rgba(18, 20, 26, 0.9)"
                      stroke="rgba(255, 255, 255, 0.15)"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="2"
                      textAnchor="middle"
                      fill="rgba(255, 255, 255, 0.8)"
                      fontSize="10"
                      fontFamily="sans-serif"
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* ── Render Node Cards ──────────────────────────── */}
        {flowData.nodes.map(node => {
          const isSelected = selectedNodeId === node.id;

          return (
            <div
              key={node.id}
              className={`canvas-node-card node-type-${node.type || 'process'} ${isSelected ? 'selected' : ''}`}
              style={{
                position: 'absolute',
                left: `${node.x}px`,
                top: `${node.y}px`,
                width: `${NODE_WIDTH}px`,
                minHeight: `${NODE_HEIGHT}px`,
                pointerEvents: 'auto',
              }}
              onMouseDown={e => handleNodeMouseDown(e, node.id, node.x, node.y)}
            >
              {/* Connection Handles */}
              <div className="node-handle handle-left" />
              <div className="node-handle handle-right" />

              {/* Node Card Header */}
              <div className="node-card-header">
                <div className="node-card-header-left">
                  {getTypeIcon(node.type)}
                  <span className="node-card-badge">{node.type || 'node'}</span>
                </div>
                {node.status && (
                  <div className={`node-status-dot ${node.status}`} title={`Status: ${node.status}`} />
                )}
              </div>

              {/* Node Content */}
              <div className="node-card-body">
                <div className="node-card-title">{node.label}</div>
                {node.sublabel && <div className="node-card-sublabel">{node.sublabel}</div>}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Required Floating Bottom Control Panel ───────── */}
      <div className="floating-canvas-dock">
        {/* Floating status hint text */}
        <div className="dock-hint-text">
          <Move size={12} style={{ opacity: 0.6 }} />
          Drag to pan · Scroll to zoom · Double-click to reset
        </div>

        <div className="dock-vr" />

        {/* Zoom controls & percentage */}
        <div className="dock-controls">
          <button
            className="dock-icon-btn"
            onClick={() => setScale(s => Math.max(s * 0.85, 0.2))}
            title="Zoom Out"
          >
            <ZoomOut size={14} />
          </button>

          <span className="dock-scale-text">
            {Math.round(scale * 100)}%
          </span>

          <button
            className="dock-icon-btn"
            onClick={() => setScale(s => Math.min(s * 1.15, 5))}
            title="Zoom In"
          >
            <ZoomIn size={14} />
          </button>

          <button
            className="dock-icon-btn"
            onClick={resetView}
            title="Reset Pan & Zoom (100%)"
          >
            <RotateCcw size={14} />
          </button>

          <button
            className="dock-icon-btn"
            onClick={centerDiagram}
            title="Fit / Center View"
          >
            <Focus size={14} />
          </button>

          <button
            className={`dock-icon-btn ${isFullscreen ? 'active' : ''}`}
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Canvas'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
