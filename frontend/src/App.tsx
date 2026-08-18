import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import {
  GitBranch, Upload, Play, Download, Copy, Check,
  Code2, BarChart2, LayoutGrid, Settings, RefreshCw,
  AlertCircle, Layers, ChevronRight, Sun, Moon,
  ZoomIn, ZoomOut, Maximize2, Minimize2, RotateCcw, Move, Focus,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Editor from '@monaco-editor/react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import MermaidChart from './components/MermaidChart';
import MermaidCodeView from './components/MermaidCodeView';
import LoadingAnimation from './components/LoadingAnimation';
import InfiniteCanvasFlow from './components/InfiniteCanvasFlow';

const API_BASE_URL = 'http://localhost:8002';

/* ── Toast helper ──────────────────────────────────────── */
function showToast(msg: string, type: 'success' | 'error' = 'success') {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  if (type === 'error') {
    el.style.cssText = 'border-color:rgba(224,82,82,0.3);color:#e05252;';
  }
  document.body.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 250);
  }, 2600);
}

const DEFAULT_JSON = JSON.stringify({
  system: "E-Commerce Payment Gateway Engine",
  version: "v2.4.0",
  environment: "production",
  workflow: {
    auth_service: {
      provider: "OAuth2 / JWT",
      token_validation: true,
      rate_limit_per_min: 5000
    },
    order_service: {
      endpoint: "POST /api/v2/checkout",
      validate_cart: true,
      inventory_check: {
        warehouse_api: "https://inventory.internal/stock",
        reserve_hold_time_sec: 900
      }
    },
    payment_processor: {
      primary_gateway: "Stripe API",
      fallback_gateway: "PayPal Commerce",
      retry_policy: {
        max_attempts: 3,
        backoff_ms: 1000
      },
      supported_methods: [
        "credit_card",
        "apple_pay",
        "google_pay"
      ]
    },
    notification_service: {
      email_provider: "SendGrid",
      sms_provider: "Twilio",
      webhooks: [
        "https://analytics.internal/events",
        "https://crm.internal/orders"
      ]
    }
  }
}, null, 2);

/* ── App ───────────────────────────────────────────────── */
export default function App() {
  const [jsonInput, setJsonInput] = useState(DEFAULT_JSON);
  const [jobId, setJobId]   = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'pending' | 'processing' | 'complete' | 'failed'>('idle');
  const [mermaidCode, setMermaidCode] = useState<string | null>(null);
  const [serverError,  setServerError]  = useState<string | null>(null);
  const [isDragging,   setIsDragging]   = useState(false);
  const [viewMode,     setViewMode]     = useState<'interactive' | 'diagram' | 'code'>('interactive');
  const [dividerPos,   setDividerPos]   = useState(42);
  const [isResizing,   setIsResizing]   = useState(false);
  const [copied,       setCopied]       = useState(false);
  const [activeTab,    setActiveTab]    = useState<'editor' | 'output'>('editor');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('jellyflow_theme') as 'dark' | 'light') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('jellyflow_theme', theme);
  }, [theme]);

  const containerRef = useRef<HTMLDivElement>(null);

  /* ── Escape key listener for Fullscreen mode ──────────── */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  /* JSON validation */
  let isInputValid = true;
  let jsonError: string | null = null;
  try { if (jsonInput.trim()) JSON.parse(jsonInput); }
  catch { isInputValid = false; jsonError = 'Invalid JSON'; }
  const errorMsg   = jsonError || serverError;
  const isLoading  = status === 'pending' || status === 'processing';

  /* ── Polling ─────────────────────────────────────────── */
  useEffect(() => {
    if (!jobId || !isLoading) return;
    const startTime = Date.now();
    const TIMEOUT_MS = 20000;

    const id = window.setInterval(async () => {
      if (Date.now() - startTime > TIMEOUT_MS) {
        clearInterval(id);
        setStatus('failed');
        setServerError('Request timed out. The server took too long to complete flowchart generation.');
        showToast('Processing timed out', 'error');
        return;
      }

      try {
        const res = await axios.get(`${API_BASE_URL}/job/${jobId}`, { timeout: 5000 });
        const currentStatus = res.data.status;

        if (currentStatus === 'complete') {
          clearInterval(id);
          setStatus('complete');
          if (res.data.mermaid_output) {
            setMermaidCode(res.data.mermaid_output);
            setActiveTab('output');
          } else {
            setStatus('failed');
            setServerError('Server finished processing but returned an empty diagram.');
            showToast('Empty diagram returned', 'error');
          }
        } else if (currentStatus === 'failed') {
          clearInterval(id);
          setStatus('failed');
          setServerError(res.data.error || 'AI processing failed. Please try again.');
          showToast('Flow generation failed', 'error');
        } else if (currentStatus === 'pending' || currentStatus === 'processing') {
          setStatus(currentStatus);
        } else {
          clearInterval(id);
          setStatus('failed');
          setServerError(`Unknown status returned by server: ${currentStatus}`);
        }
      } catch (e) {
        clearInterval(id);
        setStatus('failed');
        const errMsg = axios.isAxiosError(e)
          ? (typeof e.response?.data?.detail === 'string' ? e.response.data.detail : 'Backend connection error')
          : 'Failed to connect to backend server';
        setServerError(errMsg);
        showToast('Backend connection error', 'error');
      }
    }, 500);

    return () => clearInterval(id);
  }, [jobId, isLoading]);

  /* ── Ctrl+Enter ──────────────────────────────────────── */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (isInputValid && !isLoading) handleGenerate();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isInputValid, isLoading]);

  /* ── File handling ───────────────────────────────────── */
  const handleDragOver  = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); };
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); };

  const readFile = (file: File) => {
    if (!file.name.endsWith('.json')) { showToast('Please drop a .json file', 'error'); return; }
    if (file.size > 500 * 1024)      { showToast('File too large (max 500 KB)', 'error'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      if (ev.target?.result) {
        setJsonInput(ev.target.result as string);
        setServerError(null);
        showToast('✓ File loaded');
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readFile(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
    e.target.value = '';
  };

  /* ── Generate ────────────────────────────────────────── */
  const handleGenerate = async () => {
    if (!isInputValid || isLoading) return;
    setStatus('pending');
    setJobId(null);
    setMermaidCode(null);
    setServerError(null);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/generate-flow`,
        {
          json_input: jsonInput,
          options: { direction: 'TD' },
        },
        { timeout: 10000 }
      );
      if (res.data && res.data.job_id) {
        setJobId(res.data.job_id);
      } else {
        throw new Error('Invalid response from server: missing job_id');
      }
    } catch (e) {
      setStatus('failed');
      const errMsg = axios.isAxiosError(e)
        ? (typeof e.response?.data?.detail === 'string' ? e.response.data.detail : e.message || 'Failed to submit job')
        : (e instanceof Error ? e.message : 'Failed to submit job');
      setServerError(errMsg);
      showToast(`Submission failed: ${errMsg}`, 'error');
    }
  };

  /* ── Copy ────────────────────────────────────────────── */
  const handleCopy = useCallback(() => {
    if (!mermaidCode) return;
    navigator.clipboard.writeText(mermaidCode).then(() => {
      setCopied(true);
      showToast('✓ Copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    });
  }, [mermaidCode]);

  /* ── Export PNG ──────────────────────────────────────── */
  const handleExport = useCallback(() => {
    const svg = document.querySelector('.mermaid-canvas-wrapper svg') as SVGSVGElement | null;
    if (!svg) { showToast('No diagram to export', 'error'); return; }
    const s = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const box = svg.getBoundingClientRect();
    const sc = 2;
    canvas.width  = box.width * sc;
    canvas.height = box.height * sc;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(sc, sc);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, box.width, box.height);
    const img = new Image();
    const blob = new Blob([s], { type: 'image/svg+xml' });
    const url  = URL.createObjectURL(blob);
    img.onload = () => {
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'jellyflow.png';
      a.click();
      showToast('✓ Exported as PNG');
    };
    img.src = url;
  }, []);

  /* ── Resizer ─────────────────────────────────────────── */
  useEffect(() => {
    const onUp   = () => setIsResizing(false);
    const onMove = (e: MouseEvent) => {
      if (!isResizing || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const p = ((e.clientX - rect.left) / rect.width) * 100;
      if (p > 20 && p < 80) setDividerPos(p);
    };
    if (isResizing) {
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup',  onUp);
    }
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup',  onUp);
    };
  }, [isResizing]);

  /* ── Status helpers ──────────────────────────────────── */
  const statusClass = isLoading ? 'running' : status === 'complete' ? 'complete' : status === 'failed' ? 'failed' : 'idle';
  const statusLabel = isLoading ? 'Processing' : status === 'complete' ? 'Complete' : status === 'failed' ? 'Failed' : 'Idle';

  /* ── Render ──────────────────────────────────────────── */
  return (
    <div
      className="app-container"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* ── Sidebar ─────────────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-logo">✦</div>

        <nav className="sidebar-nav">
          <button className="sidebar-icon active" title="Flow Generator">
            <GitBranch size={16} />
          </button>
          <button className="sidebar-icon" title="Layouts">
            <LayoutGrid size={16} />
          </button>
          <button className="sidebar-icon" title="Layers">
            <Layers size={16} />
          </button>
          <button className="sidebar-icon" title="Alerts">
            <AlertCircle size={16} />
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button className="sidebar-icon" title="Settings">
            <Settings size={16} />
          </button>
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────── */}
      <div className="main">

        {/* ── Top Bar ───────────────────────────────────── */}
        <header className="topbar">
          <div className="breadcrumb">
            <span className="breadcrumb-item">Dashboard</span>
            <ChevronRight size={12} className="breadcrumb-sep" />
            <span className="breadcrumb-item">Tools</span>
            <ChevronRight size={12} className="breadcrumb-sep" />
            <span className="breadcrumb-item current">Flow Generator</span>
          </div>

          <div className="topbar-right topbar-stats" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div className="stat-pill">
              <div className="stat-pill-dot" />
              API Ready
            </div>
            <div className="stat-pill">
              <div className="stat-pill-dot warn" />
              {isLoading ? 'Generating…' : status === 'complete' ? 'Output ready' : 'Awaiting input'}
            </div>
            <div className="vr" />
            <div className="user-avatar" title="JellyFlow">JF</div>
          </div>
        </header>

        {/* ── Page Header ───────────────────────────────── */}
        <div className="page-header">
          <div className="page-header-row">
            <div className="page-title-group">
              <h1 className="page-title">Flow Generator</h1>
              <div className={`badge ${statusClass}`}>
                <div className="badge-dot" />
                {statusLabel}
              </div>
            </div>

            {/* Action buttons — Haulix style */}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {/* Theme Toggle */}
              <button
                className="btn btn-ghost"
                style={{ padding: '0 10px' }}
                onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>

              {/* Upload */}
              <div className="file-input-wrapper">
                <button className="btn btn-ghost" title="Upload .json file">
                  <Upload size={14} />
                  Upload JSON
                </button>
                <input type="file" accept=".json" onChange={handleFileUpload} />
              </div>

              {/* Copy code */}
              <button
                className="btn btn-ghost"
                onClick={handleCopy}
                disabled={!mermaidCode}
                title="Copy Mermaid code"
              >
                {copied ? <Check size={14} strokeWidth={2.5} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy Code'}
              </button>

              {/* Export PNG */}
              <button
                className="btn btn-ghost"
                onClick={handleExport}
                disabled={!mermaidCode}
                title="Export as PNG"
              >
                <Download size={14} />
                Export
              </button>

              {/* Generate — primary gold CTA */}
              <button
                id="generate-btn"
                className={`btn btn-primary${isLoading ? ' loading' : ''}`}
                onClick={handleGenerate}
                disabled={!isInputValid || isLoading}
                title="Generate flowchart (Ctrl+Enter)"
              >
                {isLoading
                  ? <><div className="spinner" />Generating…</>
                  : <><Play size={14} fill="currentColor" />Activate Flow</>
                }
              </button>
            </div>
          </div>

          <div style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 12 }}>
            Kenworth AI · JSON-to-Flowchart · v2
          </div>

          {/* ── Tab Bar ─────────────────────────────────── */}
          <div className="tabbar">
            <button
              className={`tab${activeTab === 'editor' ? ' active' : ''}`}
              onClick={() => setActiveTab('editor')}
            >
              JSON Input
            </button>
            <button
              className={`tab${activeTab === 'output' ? ' active' : ''}`}
              onClick={() => setActiveTab('output')}
            >
              Output
              {mermaidCode && <span className="tab-count">1</span>}
            </button>
          </div>
        </div>

        {/* ── Workspace ─────────────────────────────────── */}
        <div
          className="workspace"
          ref={containerRef}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {/* ── Left Panel: Editor ───────────────────────── */}
          <div
            className="panel"
            style={{ flex: `0 0 calc(${dividerPos}% - 6px)` }}
          >
            <div className="panel-header">
              <div className="panel-header-left">
                <Code2 size={14} style={{ opacity: 0.4 }} />
                <span className="panel-title">JSON Input</span>
                {errorMsg && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    fontSize: 11, color: 'var(--status-error)',
                    background: 'var(--status-error-bg)',
                    border: '1px solid rgba(224,82,82,0.2)',
                    padding: '2px 8px', borderRadius: 20,
                  }}>
                    <AlertCircle size={10} />
                    {errorMsg}
                  </div>
                )}
              </div>
              <div className="panel-header-right">
                <span className="panel-meta">
                  {jsonInput.split('\n').length} lines
                </span>
              </div>
            </div>
            <div className="monaco-editor-wrapper">
              <Editor
                height="100%"
                language="json"
                value={jsonInput}
                onChange={v => { setJsonInput(v ?? ''); setServerError(null); }}
                theme={theme === 'dark' ? 'vs-dark' : 'vs'}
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
                }}
              />
            </div>
          </div>

          {/* Divider */}
          <div
            className={`panel-divider${isResizing ? ' resizing' : ''}`}
            onMouseDown={() => setIsResizing(true)}
          />

          {/* ── Right Panel: Canvas ──────────────────────── */}
          <div
            className="panel"
            style={{ flex: `0 0 calc(${100 - dividerPos}% - 6px)` }}
          >
            <div className="panel-header">
              <div className="panel-header-left">
                <BarChart2 size={14} style={{ opacity: 0.4 }} />
                <span className="panel-title">
                  {viewMode === 'interactive' ? 'Infinite Canvas' : viewMode === 'diagram' ? 'Flowchart' : 'Mermaid Code'}
                </span>
                {mermaidCode && (
                  <div className="badge complete" style={{ fontSize: 10, padding: '2px 7px' }}>
                    <div className="badge-dot" />
                    Ready
                  </div>
                )}
              </div>
              <div className="panel-header-right">
                {/* View toggle */}
                <div className="view-toggle">
                  <button
                    className={`view-toggle-btn${viewMode === 'interactive' ? ' active' : ''}`}
                    onClick={() => setViewMode('interactive')}
                  >
                    Infinite Canvas
                  </button>
                  <button
                    className={`view-toggle-btn${viewMode === 'diagram' ? ' active' : ''}`}
                    onClick={() => setViewMode('diagram')}
                  >
                    Mermaid
                  </button>
                  <button
                    className={`view-toggle-btn${viewMode === 'code' ? ' active' : ''}`}
                    onClick={() => setViewMode('code')}
                  >
                    Code
                  </button>
                </div>

                <button
                  className="btn btn-ghost btn-icon-only"
                  onClick={handleCopy}
                  disabled={!mermaidCode}
                  title="Copy code"
                >
                  {copied ? <Check size={13} strokeWidth={2.5} /> : <Copy size={13} />}
                </button>

                <button
                  className="btn btn-ghost btn-icon-only"
                  onClick={handleExport}
                  disabled={!mermaidCode || viewMode !== 'diagram'}
                  title="Export PNG"
                >
                  <Download size={13} />
                </button>

                <button
                  className="btn btn-ghost btn-icon-only"
                  onClick={() => { setMermaidCode(null); setStatus('idle'); setJobId(null); }}
                  disabled={!mermaidCode}
                  title="Reset"
                >
                  <RefreshCw size={13} />
                </button>
              </div>
            </div>

            {/* Canvas Area */}
            <div className="mermaid-canvas-wrapper">
              <AnimatePresence mode="wait">
                {isLoading ? (
                  <motion.div
                    key="loading"
                    className="loading-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <LoadingAnimation />
                    <span className="loading-label">AI is parsing your JSON…</span>
                  </motion.div>
                ) : status === 'failed' ? (
                  <motion.div
                    key="error"
                    className="empty-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <div className="empty-state-box" style={{ background: 'rgba(224, 82, 82, 0.12)', color: 'var(--status-error)' }}>
                      <AlertCircle size={26} />
                    </div>
                    <div className="empty-state-title" style={{ color: '#f87171' }}>Generation Failed</div>
                    <div className="empty-state-hint" style={{ maxWidth: 400, color: 'var(--text-secondary)' }}>
                      {serverError || 'Failed to parse JSON into flowchart. Please verify your input or check server status.'}
                    </div>
                    <button
                      className="btn btn-primary"
                      style={{ marginTop: 16 }}
                      onClick={handleGenerate}
                    >
                      <RefreshCw size={14} /> Try Again
                    </button>
                  </motion.div>
                ) : mermaidCode ? (
                  <motion.div
                    key="content"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    style={{ width: '100%', height: '100%' }}
                  >
                    {viewMode === 'interactive' ? (
                      <InfiniteCanvasFlow jsonInput={jsonInput} />
                    ) : viewMode === 'diagram' ? (
                      <TransformWrapper
                        initialScale={1}
                        minScale={0.15}
                        maxScale={8}
                        wheel={{ step: 0.15 }}
                        doubleClick={{ mode: 'reset' }}
                        panning={{ velocityDisabled: false }}
                        centerOnInit={true}
                      >
                        {({ zoomIn, zoomOut, resetTransform, centerView, setTransform, state }) => {
                          const scalePercent = Math.round((state?.scale || 1) * 100);

                          return (
                            <div className={`diagram-canvas-container ${isFullscreen ? 'fullscreen' : ''}`}>
                              <TransformComponent
                                wrapperProps={{
                                  style: {
                                    width: '100%',
                                    height: '100%',
                                    cursor: 'grab',
                                  },
                                }}
                                contentProps={{
                                  style: {
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  },
                                }}
                              >
                                <MermaidChart chart={mermaidCode} />
                              </TransformComponent>

                              {/* ── Absolute Control Dock ─────────────────────── */}
                              <div className="canvas-control-dock">
                                {/* Zoom controls */}
                                <div className="dock-group">
                                  <button
                                    className="dock-btn"
                                    onClick={() => zoomOut(0.2)}
                                    title="Zoom out (-)"
                                  >
                                    <ZoomOut size={14} />
                                  </button>
                                  <span className="dock-scale-badge" title="Current Zoom Scale">
                                    {scalePercent}%
                                  </span>
                                  <button
                                    className="dock-btn"
                                    onClick={() => zoomIn(0.2)}
                                    title="Zoom in (+)"
                                  >
                                    <ZoomIn size={14} />
                                  </button>
                                </div>

                                <div className="dock-divider" />

                                {/* Scale presets */}
                                <div className="dock-group">
                                  <button
                                    className="dock-preset-btn"
                                    onClick={() => setTransform(state.positionX, state.positionY, 0.5)}
                                    title="Zoom 50%"
                                  >
                                    50%
                                  </button>
                                  <button
                                    className="dock-preset-btn"
                                    onClick={() => resetTransform()}
                                    title="Reset Zoom 100%"
                                  >
                                    100%
                                  </button>
                                  <button
                                    className="dock-preset-btn"
                                    onClick={() => setTransform(state.positionX, state.positionY, 1.5)}
                                    title="Zoom 150%"
                                  >
                                    150%
                                  </button>
                                </div>

                                <div className="dock-divider" />

                                {/* Canvas positioning & display */}
                                <div className="dock-group">
                                  <button
                                    className="dock-btn"
                                    onClick={() => centerView(1)}
                                    title="Center View"
                                  >
                                    <Focus size={14} />
                                  </button>
                                  <button
                                    className="dock-btn"
                                    onClick={() => resetTransform()}
                                    title="Reset View & Zoom"
                                  >
                                    <RotateCcw size={14} />
                                  </button>
                                  <button
                                    className={`dock-btn ${isFullscreen ? 'active' : ''}`}
                                    onClick={() => setIsFullscreen(!isFullscreen)}
                                    title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Canvas (Fullscreen)'}
                                  >
                                    {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                                  </button>
                                </div>
                              </div>

                              {/* Pan instruction hint */}
                              <div className="canvas-hint-pill">
                                <Move size={11} /> Drag to pan · Scroll to zoom · Double-click to reset
                              </div>
                            </div>
                          );
                        }}
                      </TransformWrapper>
                    ) : (
                      <MermaidCodeView code={mermaidCode} />
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    className="empty-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <div className="empty-state-box">
                      <GitBranch size={22} />
                    </div>
                    <div className="empty-state-title">No diagram yet</div>
                    <div className="empty-state-hint">
                      Paste JSON on the left and press{' '}
                      <span className="kbd">Ctrl</span>{' + '}<span className="kbd">Enter</span>
                      {' '}or click <strong style={{ color: 'var(--text-secondary)' }}>Activate Flow</strong>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* ── Drag Overlay ──────────────────────────────────── */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            className="drag-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
          >
            <div className="drag-zone">
              <div className="drag-zone-icon">
                <Upload size={52} strokeWidth={1.5} />
              </div>
              <div className="drag-zone-text">Drop your JSON file</div>
              <div className="drag-zone-sub">Supports .json files up to 500 KB</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
