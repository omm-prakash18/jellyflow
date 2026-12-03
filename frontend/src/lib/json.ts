/* ── JSON input validation with human-friendly, located error messages ── */

export const MAX_INPUT_BYTES = 500 * 1024;

export interface JsonValidation {
  ok: boolean;
  empty: boolean;
  /** Short message suitable for an inline badge. */
  message?: string;
  line?: number;
  column?: number;
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Convert a 0-based character offset to a 1-based line / column pair. */
export function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  let line = 1;
  let lastBreak = -1;
  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lastBreak = i;
    }
  }
  return { line, column: clamped - lastBreak };
}

function locate(text: string, err: Error): { line?: number; column?: number } {
  const msg = err.message;
  const lc = /line (\d+) column (\d+)/i.exec(msg);
  if (lc) return { line: Number(lc[1]), column: Number(lc[2]) };
  const pos = /position (\d+)/i.exec(msg);
  if (pos) return offsetToLineColumn(text, Number(pos[1]));
  if (/unexpected end/i.test(msg)) return offsetToLineColumn(text, text.length);
  // Newer V8: `Unexpected token '}', ..."<~10 chars before + token + ~10 after>"... is not valid JSON`
  const ctx = /Unexpected token '([\s\S])', (\.\.\.)?"([\s\S]*?)"(\.\.\.)? is not valid JSON/.exec(msg);
  if (ctx) {
    const [, token, lead, snippet, trail] = ctx;
    if (lead) {
      const at = text.indexOf(snippet);
      if (at >= 0) return offsetToLineColumn(text, at + 10);
    } else if (trail) {
      return offsetToLineColumn(text, snippet.length - 11);
    } else {
      const pos = snippet.slice(0, 11).lastIndexOf(token);
      if (pos >= 0) return offsetToLineColumn(text, pos);
    }
  }
  return {};
}

function cleanMessage(msg: string): string {
  return msg
    .replace(/^JSON\.parse:\s*/i, '')
    .replace(/, (\.\.\.)?"[\s\S]*"(\.\.\.)? is not valid JSON$/, '')
    .replace(/\s*in JSON at position \d+.*$/i, '')
    .replace(/\s*\(line \d+ column \d+\)/i, '')
    .replace(/ of the JSON data$/i, '')
    .replace(/\s+at line \d+ column \d+.*$/i, '')
    .trim();
}

export function validateJson(text: string): JsonValidation {
  if (!text.trim()) return { ok: false, empty: true, message: 'Input is empty — paste JSON or pick a sample' };
  if (byteLength(text) > MAX_INPUT_BYTES) {
    return { ok: false, empty: false, message: 'Input is larger than 500 KB' };
  }
  try {
    JSON.parse(text);
    return { ok: true, empty: false };
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    const { line, column } = locate(text, err);
    const base = cleanMessage(err.message) || 'Invalid JSON';
    const where = line ? ` (line ${line}, col ${column})` : '';
    return { ok: false, empty: false, message: `${base}${where}`, line, column };
  }
}

/** Pretty-print JSON; returns null when the text isn't valid JSON. */
export function formatJson(text: string, indent = 2): string | null {
  try {
    return JSON.stringify(JSON.parse(text), null, indent);
  } catch {
    return null;
  }
}

/** Pull a readable message out of an axios-style error / FastAPI `detail` payload. */
export function describeApiError(e: unknown, fallback = 'Request failed'): string {
  if (typeof e === 'object' && e !== null) {
    const anyE = e as { response?: { status?: number; data?: { detail?: unknown } }; code?: string; message?: string };
    const detail = anyE.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail.length && typeof detail[0]?.msg === 'string') return detail[0].msg;
    if (anyE.code === 'ECONNABORTED') return 'The server took too long to respond.';
    if (anyE.code === 'ERR_NETWORK' || (!anyE.response && anyE.message === 'Network Error')) {
      return 'Cannot reach the JellyFlow API. Is the backend running?';
    }
    if (anyE.response?.status) return `${fallback} (HTTP ${anyE.response.status})`;
    if (typeof anyE.message === 'string' && anyE.message) return anyE.message;
  }
  return fallback;
}
