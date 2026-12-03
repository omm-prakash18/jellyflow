import { describe, it, expect } from 'vitest';
import { jsonToFlow, childPath, fitToView, zoomAt, flowBounds } from '../flow';

describe('jsonToFlow', () => {
  it('returns an empty graph for empty / invalid input instead of demo data', () => {
    expect(jsonToFlow('').nodes).toEqual([]);
    expect(jsonToFlow('   ').nodes).toEqual([]);
    expect(jsonToFlow('{"a":').nodes).toEqual([]);
  });

  it('builds a tree with one edge per child', () => {
    const f = jsonToFlow('{"a":1,"b":{"c":true}}');
    expect(f.nodes.map(n => n.label)).toEqual(['JSON Root', 'a', 'b', 'c']);
    expect(f.edges).toHaveLength(3);
    expect(f.nodes.find(n => n.label === 'c')?.type).toBe('decision');
  });

  it('renders primitive roots instead of falling back to demo data', () => {
    const f = jsonToFlow('42');
    expect(f.nodes).toHaveLength(1);
    expect(f.nodes[0].preview).toBe('42');
  });

  it('gives unique ids even when keys contain dots (regression)', () => {
    const f = jsonToFlow('{"a.b":1,"a":{"b":2}}');
    const ids = f.nodes.map(n => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const paths = f.nodes.map(n => n.path);
    expect(paths).toContain('$["a.b"]');
    expect(paths).toContain('$.a.b');
  });

  it('connects children of array items to their item node', () => {
    const f = jsonToFlow('{"list":[{"x":1}]}');
    const item = f.nodes.find(n => n.path === '$.list[0]')!;
    const x = f.nodes.find(n => n.path === '$.list[0].x')!;
    expect(f.edges.some(e => e.source === item.id && e.target === x.id)).toBe(true);
  });

  it('truncates very deep input without throwing', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 5000; i++) deep = { d: deep };
    const f = jsonToFlow(deep, { maxDepth: 8 });
    expect(f.truncated).toBe(true);
    expect(f.nodes.length).toBe(9);
    expect(f.nodes.at(-1)?.truncatedChildren).toBe(1);
  });

  it('caps the number of nodes for large input', () => {
    const big = JSON.stringify(Array.from({ length: 5000 }, (_, i) => i));
    const f = jsonToFlow(big, { maxNodes: 100 });
    expect(f.nodes).toHaveLength(100);
    expect(f.truncated).toBe(true);
  });

  it('handles the explicit nodes/edges format with cycles, duplicates and dangling edges', () => {
    const f = jsonToFlow(JSON.stringify({
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'a' }],
      edges: [{ source: 'a', target: 'b' }, { source: 'b', target: 'a' }, { source: 'a', target: 'zzz' }],
    }));
    expect(f.nodes.map(n => n.id)).toEqual(['a', 'b', 'a~2']);
    expect(f.edges).toHaveLength(2);
    const [a, b] = f.nodes;
    expect(b.x).toBeGreaterThan(a.x);
  });

  it('lays out pure cycles without hanging', () => {
    const f = jsonToFlow({ nodes: [{ id: 1 }, { id: 2 }], edges: [{ source: 1, target: 2 }, { source: 2, target: 1 }] });
    expect(f.nodes).toHaveLength(2);
  });
});

describe('geometry helpers', () => {
  it('childPath quotes non-identifier keys', () => {
    expect(childPath('$', 'ok')).toBe('$.ok');
    expect(childPath('$', 'has space')).toBe('$["has space"]');
    expect(childPath('$', 3)).toBe('$[3]');
  });

  it('fitToView centers the graph inside the viewport', () => {
    const b = flowBounds([{ x: 0, y: 0 }, { x: 1000, y: 500 }])!;
    const v = fitToView(b, { width: 800, height: 600 });
    expect(v.scale).toBeLessThan(1);
    const left = b.minX * v.scale + v.x;
    const right = b.maxX * v.scale + v.x;
    expect(Math.round(left + right)).toBe(800);
  });

  it('zoomAt keeps the point under the cursor fixed and clamps', () => {
    const v = zoomAt({ scale: 1, x: 0, y: 0 }, 2, { x: 100, y: 100 });
    expect((100 - v.x) / v.scale).toBeCloseTo(100);
    expect(zoomAt({ scale: 4, x: 0, y: 0 }, 2, { x: 0, y: 0 }, { min: 0.1, max: 4 }).scale).toBe(4);
  });
});
