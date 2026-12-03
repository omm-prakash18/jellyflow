/* ── JSON → canvas graph conversion (pure, framework-free, unit-tested) ── */

export type NodeType = 'start' | 'process' | 'decision' | 'end' | 'api' | 'database';
export type NodeStatus = 'active' | 'success' | 'warning' | 'idle';

export interface FlowNode {
  id: string;
  type: NodeType | string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  status?: NodeStatus;
  /** JSON path to the value this node represents, e.g. `$.workflow.auth[0]`. */
  path?: string;
  /** Kind of JSON value: object, array, string, number, boolean, null. */
  valueType?: string;
  /** Short preview of the value (primitives) or its size (containers). */
  preview?: string;
  /** Number of children hidden because of depth / node limits. */
  truncatedChildren?: number;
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
  /** True when the input was too deep / too large and some nodes were omitted. */
  truncated: boolean;
}

export const NODE_WIDTH = 240;
export const NODE_HEIGHT = 85;
export const NODE_H_GAP = 320;
export const NODE_V_GAP = 135;
const START_X = 60;
const START_Y = 60;

export interface FlowOptions {
  /** Max nesting depth rendered (root = 0). Deeper containers are collapsed. */
  maxDepth?: number;
  /** Max number of nodes rendered; protects the DOM from very large inputs. */
  maxNodes?: number;
}

export const DEFAULT_MAX_DEPTH = 8;
export const DEFAULT_MAX_NODES = 400;

const EMPTY_FLOW: FlowData = { nodes: [], edges: [], truncated: false };

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function valueTypeOf(v: unknown): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

export function truncateText(text: string, max = 60): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function previewOf(v: unknown): string {
  if (Array.isArray(v)) return `Array [${v.length} ${v.length === 1 ? 'item' : 'items'}]`;
  if (isRecord(v)) {
    const n = Object.keys(v).length;
    return `Object {${n} ${n === 1 ? 'key' : 'keys'}}`;
  }
  if (typeof v === 'string') return truncateText(v);
  return String(v);
}

/** Build a JSONPath-ish accessor that stays unambiguous even for keys with dots. */
export function childPath(parent: string, key: string | number): string {
  if (typeof key === 'number') return `${parent}[${key}]`;
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;
}

/**
 * Explicit graph format: `{ "nodes": [{ id, label, ... }], "edges": [{ source, target }] }`.
 * Node ids are de-duplicated, dangling edges and self-duplicate edges are dropped.
 * Cycles are allowed (edges are rendered independently of each other).
 */
function fromExplicitGraph(data: Record<string, unknown>, maxNodes: number): FlowData {
  const rawNodes = (data.nodes as unknown[]).filter(isRecord);
  const seen = new Set<string>();
  const nodes: FlowNode[] = [];

  rawNodes.slice(0, maxNodes).forEach((n, idx) => {
    let id = n.id !== undefined && n.id !== null && String(n.id) !== '' ? String(n.id) : `node-${idx}`;
    if (seen.has(id)) {
      let suffix = 2;
      while (seen.has(`${id}~${suffix}`)) suffix++;
      id = `${id}~${suffix}`;
    }
    seen.add(id);
    const label = n.label ?? n.name ?? `Node ${idx + 1}`;
    const sublabel = n.sublabel ?? n.value;
    nodes.push({
      id,
      type: typeof n.type === 'string' ? n.type : 'process',
      label: truncateText(String(label), 80),
      sublabel: sublabel !== undefined ? truncateText(String(sublabel)) : undefined,
      x: typeof n.x === 'number' && Number.isFinite(n.x) ? n.x : START_X,
      y: typeof n.y === 'number' && Number.isFinite(n.y) ? n.y : START_Y,
      status: typeof n.status === 'string' ? (n.status as NodeStatus) : undefined,
      path: `$.nodes[${idx}]`,
      valueType: 'node',
      preview: sublabel !== undefined ? String(sublabel) : undefined,
    });
  });

  const edges: FlowEdge[] = [];
  const edgeIds = new Set<string>();
  const rawEdges = Array.isArray(data.edges) ? data.edges.filter(isRecord) : [];
  rawEdges.forEach((e, idx) => {
    const source = String(e.source ?? e.from ?? '');
    const target = String(e.target ?? e.to ?? '');
    if (!seen.has(source) || !seen.has(target)) return; // dangling edge
    let id = e.id !== undefined ? String(e.id) : `edge-${idx}`;
    if (edgeIds.has(id)) id = `${id}~${idx}`;
    edgeIds.add(id);
    edges.push({
      id,
      source,
      target,
      label: typeof e.label === 'string' ? truncateText(e.label, 24) : undefined,
      animated: Boolean(e.animated),
    });
  });

  layoutLayered(nodes, edges, rawNodes);
  return { nodes, edges, truncated: rawNodes.length > maxNodes };
}

/**
 * Assign columns by BFS distance from source nodes (cycle-safe: every node is
 * visited once) for nodes that don't specify their own x/y coordinates.
 */
function layoutLayered(nodes: FlowNode[], edges: FlowEdge[], raw: Record<string, unknown>[]): void {
  const auto = nodes.filter((_, i) => typeof raw[i].x !== 'number' || typeof raw[i].y !== 'number');
  if (!auto.length) return;
  const out = new Map<string, string[]>();
  const indeg = new Map<string, number>(nodes.map(n => [n.id, 0]));
  for (const e of edges) {
    if (e.source === e.target) continue;
    out.set(e.source, [...(out.get(e.source) ?? []), e.target]);
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }
  const layer = new Map<string, number>();
  const visit = (starts: string[]) => {
    const queue = starts.filter(id => !layer.has(id));
    queue.forEach(id => layer.set(id, 0));
    while (queue.length) {
      const id = queue.shift()!;
      for (const t of out.get(id) ?? []) {
        if (!layer.has(t)) {
          layer.set(t, layer.get(id)! + 1);
          queue.push(t);
        }
      }
    }
  };
  visit(nodes.filter(n => indeg.get(n.id) === 0).map(n => n.id));
  // Pure cycles have no source node: start from whatever is still unvisited.
  for (const n of nodes) if (!layer.has(n.id)) visit([n.id]);

  const rows = new Map<number, number>();
  for (const n of auto) {
    const l = layer.get(n.id) ?? 0;
    const r = rows.get(l) ?? 0;
    rows.set(l, r + 1);
    n.x = START_X + l * NODE_H_GAP;
    n.y = START_Y + r * NODE_V_GAP;
  }
}

interface TreeNode {
  id: string;
  key: string;
  path: string;
  value: unknown;
  type: NodeType;
  depth: number;
  children: TreeNode[];
  truncatedChildren: number;
  span: number;
}

/**
 * Convert any JSON value into positioned nodes and edges for the infinite canvas.
 * Never throws: invalid / empty input yields an empty graph.
 */
export function jsonToFlow(input: string | unknown, options: FlowOptions = {}): FlowData {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxNodes = Math.max(1, options.maxNodes ?? DEFAULT_MAX_NODES);

  let data: unknown;
  if (typeof input === 'string') {
    if (!input.trim()) return EMPTY_FLOW;
    try {
      data = JSON.parse(input);
    } catch {
      return EMPTY_FLOW;
    }
  } else {
    data = input;
  }
  if (data === undefined) return EMPTY_FLOW;

  if (isRecord(data) && Array.isArray(data.nodes) && data.nodes.some(isRecord)) {
    return fromExplicitGraph(data, maxNodes);
  }

  // Breadth-first construction so the node budget is spent on the top levels first.
  let counter = 0;
  let truncated = false;
  const makeNode = (value: unknown, key: string, path: string, depth: number): TreeNode => {
    let type: NodeType;
    if (Array.isArray(value)) type = 'database';
    else if (isRecord(value)) type = depth === 0 ? 'start' : 'process';
    else if (typeof value === 'boolean') type = 'decision';
    else if (typeof value === 'number') type = 'api';
    else type = depth === 0 ? 'start' : 'process';
    return { id: `n${counter++}`, key, path, value, type, depth, children: [], truncatedChildren: 0, span: 1 };
  };

  const rootLabel = Array.isArray(data) ? 'JSON Array' : isRecord(data) ? 'JSON Root' : 'JSON Value';
  const root = makeNode(data, rootLabel, '$', 0);
  const queue: TreeNode[] = [root];
  let created = 1;

  while (queue.length) {
    const node = queue.shift()!;
    const v = node.value;
    const entries: [string | number, unknown][] = Array.isArray(v)
      ? v.map((item, i) => [i, item])
      : isRecord(v)
        ? Object.entries(v)
        : [];
    if (!entries.length) continue;
    if (node.depth >= maxDepth) {
      node.truncatedChildren = entries.length;
      truncated = true;
      continue;
    }
    for (let i = 0; i < entries.length; i++) {
      if (created >= maxNodes) {
        node.truncatedChildren = entries.length - i;
        truncated = true;
        break;
      }
      const [key, child] = entries[i];
      const label = typeof key === 'number' ? `[${key}]` : key === '' ? '""' : key;
      const c = makeNode(child, label, childPath(node.path, key), node.depth + 1);
      node.children.push(c);
      queue.push(c);
      created++;
    }
  }

  // Subtree spans (iterative post-order so huge/deep inputs can't blow the stack).
  const order: TreeNode[] = [];
  const stack: TreeNode[] = [root];
  while (stack.length) {
    const n = stack.pop()!;
    order.push(n);
    for (const c of n.children) stack.push(c);
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const n = order[i];
    n.span = n.children.length ? n.children.reduce((s, c) => s + c.span, 0) : 1;
  }

  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const place: [TreeNode, number, number][] = [[root, START_X, START_Y]];
  while (place.length) {
    const [n, x, top] = place.pop()!;
    const y = top + ((n.span - 1) * NODE_V_GAP) / 2;
    const isContainer = Array.isArray(n.value) || isRecord(n.value);
    nodes.push({
      id: n.id,
      type: n.type,
      label: truncateText(n.key, 60),
      sublabel: previewOf(n.value) + (n.truncatedChildren ? ` · ${n.truncatedChildren} hidden` : ''),
      x,
      y,
      status: n.depth === 0 ? 'success' : n.truncatedChildren ? 'warning' : n.type === 'decision' ? 'active' : 'idle',
      path: n.path,
      valueType: valueTypeOf(n.value),
      preview: isContainer ? previewOf(n.value) : JSON.stringify(n.value as JsonValue),
      truncatedChildren: n.truncatedChildren || undefined,
    });
    let childTop = top;
    const pending: [TreeNode, number, number][] = [];
    for (const c of n.children) {
      pending.push([c, x + NODE_H_GAP, childTop]);
      edges.push({
        id: `e-${n.id}-${c.id}`,
        source: n.id,
        target: c.id,
        animated: c.type === 'api' || c.type === 'database',
      });
      childTop += c.span * NODE_V_GAP;
    }
    // Push in reverse so nodes come out in document order.
    for (let i = pending.length - 1; i >= 0; i--) place.push(pending[i]);
  }

  return { nodes, edges, truncated };
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function flowBounds(nodes: Pick<FlowNode, 'x' | 'y'>[]): Bounds | null {
  if (!nodes.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + NODE_WIDTH);
    maxY = Math.max(maxY, n.y + NODE_HEIGHT);
  }
  return { minX, minY, maxX, maxY };
}

/** Compute the pan/scale that fits the graph into a viewport with some padding. */
export function fitToView(
  bounds: Bounds,
  viewport: { width: number; height: number },
  opts: { padding?: number; minScale?: number; maxScale?: number } = {},
): { scale: number; x: number; y: number } {
  const padding = opts.padding ?? 48;
  const minScale = opts.minScale ?? 0.1;
  const maxScale = opts.maxScale ?? 1.25;
  const w = Math.max(bounds.maxX - bounds.minX, 1);
  const h = Math.max(bounds.maxY - bounds.minY, 1);
  const availW = Math.max(viewport.width - padding * 2, 1);
  const availH = Math.max(viewport.height - padding * 2, 1);
  const scale = Math.min(Math.max(Math.min(availW / w, availH / h), minScale), maxScale);
  return {
    scale,
    x: (viewport.width - w * scale) / 2 - bounds.minX * scale,
    y: (viewport.height - h * scale) / 2 - bounds.minY * scale,
  };
}

/** Zoom around a fixed screen point so the content under the cursor stays put. */
export function zoomAt(
  view: { scale: number; x: number; y: number },
  factor: number,
  point: { x: number; y: number },
  limits: { min: number; max: number } = { min: 0.1, max: 4 },
): { scale: number; x: number; y: number } {
  const scale = Math.min(Math.max(view.scale * factor, limits.min), limits.max);
  if (scale === view.scale) return view;
  const k = scale / view.scale;
  return { scale, x: point.x - (point.x - view.x) * k, y: point.y - (point.y - view.y) * k };
}
