import { describe, it, expect } from 'vitest';
import { validateJson, offsetToLineColumn, formatJson, describeApiError } from '../json';

describe('validateJson', () => {
  it('flags empty input', () => {
    expect(validateJson('  ')).toMatchObject({ ok: false, empty: true });
  });
  it('accepts valid JSON', () => {
    expect(validateJson('{"a":1}')).toMatchObject({ ok: true });
  });
  it('reports a line/column for syntax errors', () => {
    const r = validateJson('{\n  "a": 1,\n  "b": \n}');
    expect(r.ok).toBe(false);
    expect(r.line).toBe(4);
    expect(r.message).toMatch(/line 4/);
    expect(r.message).not.toMatch(/is not valid JSON/);
    expect(validateJson('[1,2,,3]').column).toBe(6);
    expect(validateJson('{"a":1}}').column).toBe(8);
  });
  it('rejects input over 500 KB', () => {
    expect(validateJson(`"${'x'.repeat(600 * 1024)}"`).message).toMatch(/500 KB/);
  });
});

describe('helpers', () => {
  it('offsetToLineColumn is 1-based', () => {
    expect(offsetToLineColumn('ab\ncd', 4)).toEqual({ line: 2, column: 2 });
  });
  it('formatJson pretty-prints or returns null', () => {
    expect(formatJson('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(formatJson('{')).toBeNull();
  });
  it('describeApiError prefers FastAPI detail and explains network errors', () => {
    expect(describeApiError({ response: { status: 422, data: { detail: 'Invalid JSON payload' } } })).toBe('Invalid JSON payload');
    expect(describeApiError({ message: 'Network Error', code: 'ERR_NETWORK' })).toMatch(/backend running/);
  });
});
