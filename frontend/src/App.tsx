import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import axios from 'axios';
import {
  GitBranch, Upload, Play, Download, Copy, Check, Code2, BarChart2, RefreshCw,
  AlertCircle, ChevronRight, Sun, Moon, ZoomIn, ZoomOut, Maximize2, Minimize2,
  RotateCcw, Move, Focus, Keyboard, Wand2, Trash2, FileJson, X, Image as ImageIcon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Editor, { type OnMount } from '@monaco-editor/react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import MermaidChart from './components/MermaidChart';
import MermaidCodeView from './components/MermaidCodeView';
import LoadingAnimation from './components/LoadingAnimation';
import InfiniteCanvasFlow from './components/InfiniteCanvasFlow';
import { validateJson, formatJson, describeApiError, MAX_INPUT_BYTES, byteLength } from './lib/json';
import { SAMPLES, DEFAULT_SAMPLE } from './lib/samples';
import { renderMermaid, downloadPng, downloadSvg, type Theme } from './lib/mermaid';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || 'http://localhost:8002';
const POLL_INTERVAL_MS = 600;
const JOB_TIMEOUT_MS = 25000;

type Status = 'idle' | 'pending' | 'processing' | 'complete' | 'failed';
type ViewMode = 'interactive' | 'diagram' | 'code';
type ApiState = 'checking' | 'online' | 'offline';

/* ── Toast helper ──────────────────────────────────────── */
function showToast(msg: string, type: 'success' | 'error' = 'success') {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = `toast${type === 'error' ? ' toast-error' : ''}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => {
    el.classList.add('toast-out');
    setTimeout(() => el.remove(), 250);
  }, 2600);
}

function readStoredTheme(): Theme {
  try {
    const t = localStorage.getItem('jellyflow_theme');
    if (t === 'dark' || t === 'light') return t;
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

const isTypingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !!t.closest('.monaco-editor'));

const SHORTCUTS: [string, string][] = [
  ['Ctrl / ⌘ + Enter', 'Generate flowchart'],
  ['Alt + 1 / 2 / 3', 'Canvas / Mermaid / Code view'],
  ['Alt + Shift + F', 'Format JSON'],
  ['+  /  −', 'Zoom canvas in / out'],
  ['0', 'Reset zoom to 100%'],
  ['F', 'Fit graph to view'],
  ['Arrow keys', 'Pan canvas (Shift = faster)'],
  ['Tab  /  Enter', 'Move between nodes / select'],
  ['Esc', 'Deselect · exit fullscreen · close dialogs'],
  ['?', 'Show this help'],
];

/* ── App ───────────────────────────────────────────────── */
export default function App() {
  const [jsonInput, setJsonInput] = useState(DEFAULT_SAMPLE.json);
  const [generated, setGenerated] = useState<{ json: string; run: number } | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [mermaidCode, setMermaidCode] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('interactive');
  const [dividerPos, setDividerPos] = useState(42);
  const [isResizing, setIsResizing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'output'>('editor');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [apiState, setApiState] = useState<ApiState>('checking');
  const [theme, setTheme] = useState<Theme>(readStoredTheme);

  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const dragDepth = useRef(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('jellyflow_theme', theme); } catch { /* storage blocked */ }
  }, [theme]);

  /* ── Validation ─────────────────────────────────────── */
  const validation = useMemo(() => validateJson(jsonInput), [jsonInput]);
  const isInputValid = validation.ok;
  const isLoading = status === 'pending' || status === 'processing';
  const lineCount = useMemo(() => jsonInput.split('\n').length, [jsonInput]);
  const sizeKb = useMemo(() => byteLength(jsonInput) / 1024, [jsonInput]);

  /* ── API health check ───────────────────────────────── */
  useEffect(() => {
    let alive = true;
    const check = () =>
      axios.get(`${API_BASE_URL}/health`, { timeout: 4000 })
        .then(() => alive && setApiState('online'))
        .catch(() => alive && setApiState('offline'));
    check();
    const id = window.setInterval(check, 15000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  /* ── Job polling ────────────────────────────────────── */
  useEffect(() => {
    if (!jobId) return;
    const controller = new AbortController();
    const started = Date.now();
    let timer = 0;

    const fail = (msg: string, toast: string) => {
      setStatus('failed');
      setServerError(msg);
      showToast(toast, 'error');
    };

    const poll = async () => {
      if (Date.now() - started > JOB_TIMEOUT_MS) {
        fail('Request timed out — the server took too long to generate the flowchart.', 'Processing timed out');
        return;
      }
      try {
        const res = await axios.get(`${API_BASE_URL}/job/${encodeURIComponent(jobId)}`, { timeout: 5000, signal: controller.signal });
        const s = res.data?.status;
        if (s === 'complete') {
          if (res.data.mermaid_output) {
            setMermaidCode(res.data.mermaid_output);
            setStatus('complete');
            setActiveTab('output');
            showToast('✓ Flowchart ready');
          } else {
            fail('The server finished but returned an empty diagram.', 'Empty diagram returned');
          }
          return;
        }
        if (s === 'failed') {
          fail(res.data.error || 'Processing failed. Please try again.', 'Flow generation failed');
          return;
        }
        if (s === 'pending' || s === 'processing') {
          setStatus(s);
          timer = window.setTimeout(poll, POLL_INTERVAL_MS);
          return;
        }
        fail(`Unknown status returned by server: ${String(s)}`, 'Unexpected server response');
      } catch (e) {
        if (axios.isCancel(e)) return;
        fail(describeApiError(e, 'Lost connection to the backend'), 'Backend connection error');
      }
    };

    timer = window.setTimeout(poll, POLL_INTERVAL_MS);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [jobId]);

  /* ── Generate ────────────────────────────────────────── */
  const handleGenerate = useCallback(async () => {
    if (!isInputValid || isLoading) return;
    const snapshot = jsonInput;
    setStatus('pending');
    setJobId(null);
    setMermaidCode(null);
    setServerError(null);
    setGenerated(g => ({ json: snapshot, run: (g?.run ?? 0) + 1 }));
    try {
      const res = await axios.post(
        `${API_BASE_URL}/generate-flow`,
        { json_input: snapshot, options: { direction: 'TD' } },
        { timeout: 10000 },
      );
      if (res.data?.job_id) setJobId(res.data.job_id);
      else throw new Error('Invalid response from server: missing job_id');
    } catch (e) {
      const msg = describeApiError(e, 'Failed to submit job');
      setStatus('failed');
      setServerError(msg);
      showToast(`Submission failed: ${msg}`, 'error');
    }
  }, [isInputValid, isLoading, jsonInput]);

  const handleFormat = useCallback(() => {
    const out = formatJson(jsonInput);
    if (out === null) { showToast('Fix the JSON errors before formatting', 'error'); return; }
    setJsonInput(out);
    showToast('✓ Formatted');
  }, [jsonInput]);

  const handleReset = () => {
    setMermaidCode(null);
    setStatus('idle');
    setJobId(null);
    setServerError(null);
    setGenerated(null);
  };

  const loadText = (text: string, label: string) => {
    setJsonInput(text);
    setServerError(null);
    setActiveTab('editor');
    showToast(`✓ ${label} loaded`);
  };

  /* ── Global keyboard shortcuts ───────────────────────── */
  const latest = useRef({ handleGenerate, handleFormat, isInputValid, isLoading });
  useEffect(() => { latest.current = { handleGenerate, handleFormat, isInputValid, isLoading }; });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const l = latest.current;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (l.isInputValid && !l.isLoading) l.handleGenerate();
        return;
      }
      if (e.altKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        l.handleFormat();
        return;
      }
      if (e.altKey && !e.ctrlKey && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault();
        setViewMode((['interactive', 'diagram', 'code'] as const)[Number(e.key) - 1]);
        setActiveTab('output');
        return;
      }
      if (e.key === 'Escape') {
        setShowHelp(false);
        setIsFullscreen(false);
        return;
      }
      if (e.key === '?' && !isTypingTarget(e.target)) {
        e.preventDefault();
        setShowHelp(h => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ── File handling ───────────────────────────────────── */
  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
  const handleDragEnter = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current++;
    setIsDragging(true);
  };
  const handleDragOver = (e: React.DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
  const handleDragLeave = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const readFile = (file: File) => {
    const looksJson = /\.json$/i.test(file.name) || file.type === 'application/json';
    if (!looksJson) { showToast('Please choose a .json file', 'error'); return; }
    if (file.size > MAX_INPUT_BYTES) { showToast('File too large (max 500 KB)', 'error'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      const text = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (!text.trim()) { showToast('That file is empty', 'error'); return; }
      loadText(text, file.name);
    };
    reader.onerror = () => showToast('Could not read that file', 'error');
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readFile(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
    e.target.value = '';
  };

  /* ── Copy / export ───────────────────────────────────── */
  const handleCopy = useCallback(() => {
    if (!mermaidCode) return;
    if (!navigator.clipboard) { showToast('Clipboard unavailable in this browser', 'error'); return; }
    navigator.clipboard.writeText(mermaidCode).then(
      () => {
        setCopied(true);
        showToast('✓ Mermaid code copied');
        setTimeout(() => setCopied(false), 2000);
      },
      () => showToast('Could not copy to clipboard', 'error'),
    );
  }, [mermaidCode]);

  const handleExport = useCallback(async (format: 'png' | 'svg') => {
    if (!mermaidCode) return;
    try {
      const svg = await renderMermaid(mermaidCode, theme);
      if (format === 'svg') downloadSvg(svg);
      else await downloadPng(svg, theme);
      showToast(`✓ Exported ${format.toUpperCase()}`);
    } catch (e) {
      showToast(`Export failed: ${e instanceof Error ? e.message : 'unknown error'}`, 'error');
    }
  }, [mermaidCode, theme]);

  /* ── Resizer (pointer + keyboard) ────────────────────── */
  const onDividerPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setIsResizing(true);
  };
  const onDividerPointerMove = (e: React.PointerEvent) => {
    if (!isResizing || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const p = ((e.clientX - rect.left) / rect.width) * 100;
    setDividerPos(Math.min(75, Math.max(25, p)));
  };
  const onDividerKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') setDividerPos(p => Math.max(25, p - 3));
    else if (e.key === 'ArrowRight') setDividerPos(p => Math.min(75, p + 3));
    else return;
    e.preventDefault();
  };

  const goToError = () => {
    const ed = editorRef.current;
    if (!ed || !validation.line) return;
    setActiveTab('editor');
    ed.revealLineInCenter(validation.line);
    ed.setPosition({ lineNumber: validation.line, column: validation.column ?? 1 });
    ed.focus();
  };

  /* ── Status helpers ──────────────────────────────────── */
  const statusClass = isLoading ? 'running' : status === 'complete' ? 'complete' : status === 'failed' ? 'failed' : 'idle';
  const statusLabel = isLoading ? 'Processing' : status === 'complete' ? 'Complete' : status === 'failed' ? 'Failed' : 'Idle';
  const viewTitle = viewMode === 'interactive' ? 'Infinite Canvas' : viewMode === 'diagram' ? 'Flowchart' : 'Mermaid Code';
  const generateHint = validation.empty
    ? 'Add some JSON first'
    : !isInputValid ? 'Fix the JSON errors first' : 'Generate flowchart (Ctrl+Enter)';

  /* ── Render ──────────────────────────────────────────── */
  return (
    <div
      className="app-container"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* ── Sidebar ─────────────────────────────────────── */}
      <aside className="sidebar" aria-label="Primary">
        <div className="sidebar-logo" aria-hidden>✦</div>
        <nav className="sidebar-nav">
          <button className="sidebar-icon active" title="Flow Generator" aria-label="Flow Generator" aria-current="page">
            <GitBranch size={16} />
          </button>
          <button className="sidebar-icon" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts" onClick={() => setShowHelp(true)}>
            <Keyboard size={16} />
          </button>
        </nav>
        <div className="sidebar-bottom">
          <button
            className="sidebar-icon"
            onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────── */}
      <div className="main">
        <header className="topbar">
          <div className="breadcrumb">
            <span className="breadcrumb-item">JellyFlow</span>
            <ChevronRight size={12} className="breadcrumb-sep" aria-hidden />
            <span className="breadcrumb-item current">Flow Generator</span>
          </div>

          <div className="topbar-right">
            <div className="stat-pill" title={`API: ${API_BASE_URL}`}>
              <div className={`stat-pill-dot ${apiState === 'online' ? '' : apiState === 'offline' ? 'err' : 'run'}`} />
              {apiState === 'online' ? 'API online' : apiState === 'offline' ? 'API offline' : 'Checking API…'}
            </div>
            <div className="stat-pill topbar-stats">
              <div className={`stat-pill-dot ${isLoading ? 'run' : status === 'complete' ? '' : 'warn'}`} />
              {isLoading ? 'Generating…' : status === 'complete' ? 'Output ready' : 'Awaiting input'}
            </div>
            <button
              className="btn btn-ghost btn-icon-only theme-toggle-mobile"
              onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </header>

        {/* ── Page Header ───────────────────────────────── */}
        <div className="page-header">
          <div className="page-header-row">
            <div className="page-title-group">
              <h1 className="page-title">Flow Generator</h1>
              <div className={`badge ${statusClass}`} role="status" aria-live="polite">
                <div className="badge-dot" />
                {statusLabel}
              </div>
            </div>

            <div className="header-actions">
              <label className="btn btn-ghost file-input-wrapper" title="Upload a .json file (or drag & drop anywhere)">
                <Upload size={14} />
                <span className="btn-label">Upload</span>
                <input type="file" accept=".json,application/json" onChange={handleFileUpload} aria-label="Upload JSON file" />
              </label>

              <button className="btn btn-ghost" onClick={handleCopy} disabled={!mermaidCode} title="Copy Mermaid code">
                {copied ? <Check size={14} strokeWidth={2.5} /> : <Copy size={14} />}
                <span className="btn-label">{copied ? 'Copied!' : 'Copy'}</span>
              </button>

              <button className="btn btn-ghost" onClick={() => handleExport('png')} disabled={!mermaidCode} title="Export flowchart as PNG">
                <ImageIcon size={14} />
                <span className="btn-label">PNG</span>
              </button>
              <button className="btn btn-ghost" onClick={() => handleExport('svg')} disabled={!mermaidCode} title="Export flowchart as SVG">
                <Download size={14} />
                <span className="btn-label">SVG</span>
              </button>

              <button
                id="generate-btn"
                className={`btn btn-primary${isLoading ? ' loading' : ''}`}
                onClick={handleGenerate}
                disabled={!isInputValid || isLoading}
                title={generateHint}
              >
                {isLoading
                  ? <><div className="spinner" />Generating…</>
                  : <><Play size={14} fill="currentColor" />Generate</>}
              </button>
            </div>
          </div>

          <div className="page-subtitle">
            Paste or drop JSON, then explore it as an interactive canvas or a Mermaid flowchart.
          </div>

          <div className="tabbar" role="tablist" aria-label="Workspace panels">
            <button role="tab" aria-selected={activeTab === 'editor'} className={`tab${activeTab === 'editor' ? ' active' : ''}`} onClick={() => setActiveTab('editor')}>
              JSON Input
              {!isInputValid && !validation.empty && <span className="tab-count tab-count-error">!</span>}
            </button>
            <button role="tab" aria-selected={activeTab === 'output'} className={`tab${activeTab === 'output' ? ' active' : ''}`} onClick={() => setActiveTab('output')}>
              Output
              {mermaidCode && <span className="tab-count">1</span>}
            </button>
          </div>
        </div>

        {/* ── Workspace ─────────────────────────────────── */}
        <div className={`workspace show-${activeTab}`} ref={containerRef}>
          {/* ── Left Panel: Editor ───────────────────────── */}
          <section className="panel panel-editor" style={{ flexBasis: `calc(${dividerPos}% - 7px)` }} aria-label="JSON input">
            <div className="panel-header">
              <div className="panel-header-left">
                <Code2 size={14} className="panel-icon" aria-hidden />
                <span className="panel-title">JSON Input</span>
                <select
                  className="sample-select"
                  value=""
                  onChange={e => {
                    const s = SAMPLES.find(x => x.id === e.target.value);
                    if (s) loadText(s.json, `Sample “${s.name}”`);
                  }}
                  aria-label="Load a sample"
                >
                  <option value="" disabled>Samples…</option>
                  {SAMPLES.map(s => <option key={s.id} value={s.id}>{s.name} — {s.description}</option>)}
                </select>
              </div>
              <div className="panel-header-right">
                <span className="panel-meta">{lineCount} lines · {sizeKb < 1 ? '<1' : sizeKb.toFixed(1)} KB</span>
                <button className="btn btn-ghost btn-icon-only" onClick={handleFormat} disabled={!isInputValid} title="Format JSON (Alt+Shift+F)" aria-label="Format JSON">
                  <Wand2 size={13} />
                </button>
                <button className="btn btn-ghost btn-icon-only" onClick={() => setJsonInput('')} disabled={!jsonInput} title="Clear input" aria-label="Clear input">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {(validation.message || serverError) && !validation.empty && (
                <motion.div
                  key="err"
                  className="input-error"
                  role="alert"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <AlertCircle size={13} aria-hidden />
                  <span className="input-error-text">{validation.message || serverError}</span>
                  {validation.line && (
                    <button className="link-btn" onClick={goToError}>Go to line {validation.line}</button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="monaco-editor-wrapper">
              {validation.empty && (
                <div className="editor-empty">
                  <FileJson size={22} aria-hidden />
                  <div>Paste JSON here, drop a <code>.json</code> file, or start from a sample:</div>
                  <div className="editor-empty-samples">
                    {SAMPLES.map(s => (
                      <button key={s.id} className="btn btn-ghost btn-sm" onClick={() => loadText(s.json, `Sample “${s.name}”`)}>{s.name}</button>
                    ))}
                  </div>
                </div>
              )}
              <Editor
                height="100%"
                language="json"
                value={jsonInput}
                onChange={v => { setJsonInput(v ?? ''); setServerError(null); }}
                onMount={ed => { editorRef.current = ed; }}
                theme={theme === 'dark' ? 'vs-dark' : 'vs'}
                loading={<LoadingAnimation />}
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  fontFamily: "'Fira Code', 'Cascadia Code', monospace",
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                  formatOnPaste: true,
                  tabSize: 2,
                  smoothScrolling: true,
                  cursorBlinking: 'phase',
                  cursorSmoothCaretAnimation: 'on',
                  padding: { top: 12, bottom: 12 },
                  renderLineHighlight: 'line',
                  overviewRulerLanes: 0,
                  automaticLayout: true,
                  ariaLabel: 'JSON input editor',
                }}
              />
            </div>
          </section>

          {/* Divider */}
          <div
            className={`panel-divider${isResizing ? ' resizing' : ''}`}
            role="separator"
            aria-orientation="vertical"
            aria-valuenow={Math.round(dividerPos)}
            aria-valuemin={25}
            aria-valuemax={75}
            aria-label="Resize panels"
            tabIndex={0}
            onPointerDown={onDividerPointerDown}
            onPointerMove={onDividerPointerMove}
            onPointerUp={() => setIsResizing(false)}
            onPointerCancel={() => setIsResizing(false)}
            onKeyDown={onDividerKey}
            onDoubleClick={() => setDividerPos(42)}
          />

          {/* ── Right Panel: Output ──────────────────────── */}
          <section className="panel panel-output" style={{ flexBasis: `calc(${100 - dividerPos}% - 7px)` }} aria-label="Output">
            <div className="panel-header">
              <div className="panel-header-left">
                <BarChart2 size={14} className="panel-icon" aria-hidden />
                <span className="panel-title">{viewTitle}</span>
                {mermaidCode && (
                  <div className="badge complete badge-sm"><div className="badge-dot" />Ready</div>
                )}
              </div>
              <div className="panel-header-right">
                <div className="view-toggle" role="tablist" aria-label="Output view">
                  {([['interactive', 'Canvas', 'Alt+1'], ['diagram', 'Mermaid', 'Alt+2'], ['code', 'Code', 'Alt+3']] as const).map(([m, label, key]) => (
                    <button
                      key={m}
                      role="tab"
                      aria-selected={viewMode === m}
                      className={`view-toggle-btn${viewMode === m ? ' active' : ''}`}
                      onClick={() => setViewMode(m)}
                      title={`${label} (${key})`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button className="btn btn-ghost btn-icon-only" onClick={handleReset} disabled={!mermaidCode && status !== 'failed'} title="Clear output" aria-label="Clear output">
                  <RefreshCw size={13} />
                </button>
              </div>
            </div>

            <div className="mermaid-canvas-wrapper">
              <AnimatePresence mode="wait">
                {isLoading ? (
                  <motion.div key="loading" className="loading-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                    <LoadingAnimation />
                    <span className="loading-label">{status === 'pending' ? 'Submitting your JSON…' : 'Building the flowchart…'}</span>
                  </motion.div>
                ) : status === 'failed' ? (
                  <motion.div key="error" className="empty-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} role="alert">
                    <div className="empty-state-box state-error"><AlertCircle size={26} /></div>
                    <div className="empty-state-title state-error-text">Generation failed</div>
                    <div className="empty-state-hint wide">
                      {serverError || 'Failed to turn this JSON into a flowchart. Check your input or the server status.'}
                    </div>
                    {apiState === 'offline' && (
                      <div className="empty-state-hint wide">
                        Start the backend with <code>cd backend &amp;&amp; python main.py</code> (expected at <code>{API_BASE_URL}</code>).
                      </div>
                    )}
                    <div className="empty-actions">
                      <button className="btn btn-primary" onClick={handleGenerate} disabled={!isInputValid}>
                        <RefreshCw size={14} /> Try again
                      </button>
                      {generated && (
                        <button className="btn btn-ghost" onClick={() => { setStatus('complete'); setViewMode('interactive'); }}>
                          View canvas offline
                        </button>
                      )}
                    </div>
                  </motion.div>
                ) : (mermaidCode || (status === 'complete' && generated)) && generated ? (
                  <motion.div key={`content-${viewMode}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} style={{ width: '100%', height: '100%' }}>
                    {viewMode === 'interactive' ? (
                      <InfiniteCanvasFlow key={generated.run} jsonInput={generated.json} onToast={showToast} />
                    ) : !mermaidCode ? (
                      <div className="empty-state">
                        <div className="empty-state-title">No Mermaid output</div>
                        <div className="empty-state-hint wide">The backend didn't return a diagram. The canvas view works offline.</div>
                      </div>
                    ) : viewMode === 'diagram' ? (
                      <TransformWrapper initialScale={1} minScale={0.1} maxScale={8} wheel={{ step: 0.15 }} doubleClick={{ mode: 'reset' }} centerOnInit>
                        {({ zoomIn, zoomOut, resetTransform, centerView, state }) => (
                          <div className={`diagram-canvas-container${isFullscreen ? ' fullscreen' : ''}`}>
                            <TransformComponent wrapperClass="diagram-transform-wrapper" contentClass="diagram-transform-content">
                              <MermaidChart chart={mermaidCode} theme={theme} />
                            </TransformComponent>
                            <div className="canvas-control-dock" role="toolbar" aria-label="Diagram controls">
                              <div className="dock-group">
                                <button className="dock-btn" onClick={() => zoomOut(0.2)} title="Zoom out" aria-label="Zoom out"><ZoomOut size={14} /></button>
                                <span className="dock-scale-badge">{Math.round((state?.scale || 1) * 100)}%</span>
                                <button className="dock-btn" onClick={() => zoomIn(0.2)} title="Zoom in" aria-label="Zoom in"><ZoomIn size={14} /></button>
                              </div>
                              <div className="dock-divider" />
                              <div className="dock-group">
                                <button className="dock-btn" onClick={() => centerView(1)} title="Center view" aria-label="Center view"><Focus size={14} /></button>
                                <button className="dock-btn" onClick={() => resetTransform()} title="Reset view" aria-label="Reset view"><RotateCcw size={14} /></button>
                                <button
                                  className={`dock-btn${isFullscreen ? ' active' : ''}`}
                                  onClick={() => setIsFullscreen(f => !f)}
                                  title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
                                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                                  aria-pressed={isFullscreen}
                                >
                                  {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                                </button>
                              </div>
                            </div>
                            <div className="canvas-hint-pill">
                              <Move size={11} aria-hidden /> Drag to pan · Scroll to zoom · Double-click to reset
                            </div>
                          </div>
                        )}
                      </TransformWrapper>
                    ) : (
                      <MermaidCodeView code={mermaidCode} theme={theme} />
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="empty" className="empty-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                    <div className="empty-state-box"><GitBranch size={22} /></div>
                    <div className="empty-state-title">No diagram yet</div>
                    <div className="empty-state-hint wide">
                      Edit the JSON on the left, then press <kbd className="kbd">Ctrl</kbd> + <kbd className="kbd">Enter</kbd> or{' '}
                      <strong>Generate</strong>. Press <kbd className="kbd">?</kbd> for all shortcuts.
                    </div>
                    <button className="btn btn-primary" onClick={handleGenerate} disabled={!isInputValid}>
                      <Play size={14} fill="currentColor" /> Generate
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>
      </div>

      {/* ── Drag Overlay ──────────────────────────────────── */}
      <AnimatePresence>
        {isDragging && (
          <motion.div className="drag-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <div className="drag-zone">
              <div className="drag-zone-icon"><Upload size={52} strokeWidth={1.5} /></div>
              <div className="drag-zone-text">Drop your JSON file</div>
              <div className="drag-zone-sub">Supports .json files up to 500 KB</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Shortcuts dialog ─────────────────────────────── */}
      <AnimatePresence>
        {showHelp && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowHelp(false)}>
            <motion.div
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="shortcuts-title"
              initial={{ scale: 0.96, y: 8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 8 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="modal-head">
                <h2 id="shortcuts-title"><Keyboard size={16} /> Keyboard shortcuts</h2>
                <button className="dock-icon-btn" onClick={() => setShowHelp(false)} aria-label="Close" autoFocus><X size={14} /></button>
              </div>
              <dl className="shortcut-list">
                {SHORTCUTS.map(([k, d]) => (
                  <React.Fragment key={k}><dt><kbd className="kbd">{k}</kbd></dt><dd>{d}</dd></React.Fragment>
                ))}
              </dl>
              <p className="modal-foot">Canvas shortcuts work when the canvas is focused (click it first).</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
