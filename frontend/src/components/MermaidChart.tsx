import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { renderMermaid, type Theme } from '../lib/mermaid';

interface MermaidChartProps {
  chart: string;
  theme?: Theme;
}

const MermaidChart: React.FC<MermaidChartProps> = ({ chart, theme = 'dark' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<{ chart: string; message: string } | null>(null);

  useEffect(() => {
    if (!chart) return;
    let cancelled = false;

    renderMermaid(chart, theme)
      .then(svg => {
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = svg; // sanitised by mermaid (securityLevel: strict)
        const svgEl = containerRef.current.querySelector('svg');
        if (svgEl) {
          svgEl.classList.add('mermaid-output');
          svgEl.setAttribute('role', 'img');
          svgEl.setAttribute('aria-label', 'Generated flowchart');
          svgEl.style.maxWidth = 'none';
        }
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (containerRef.current) containerRef.current.innerHTML = '';
        setError({ chart, message: err instanceof Error ? err.message : String(err) });
      });

    return () => { cancelled = true; };
  }, [chart, theme]);

  const showError = error && error.chart === chart;

  return (
    <>
      <div ref={containerRef} className="mermaid-host" style={{ display: showError ? 'none' : undefined }} />
      {showError && (
        <div className="empty-state" role="alert">
          <div className="empty-state-box state-error"><AlertTriangle size={24} /></div>
          <div className="empty-state-title">Failed to render diagram</div>
          <div className="empty-state-hint wide">
            The generated Mermaid syntax could not be parsed. Switch to the <strong>Code</strong> view to inspect it,
            or regenerate.
          </div>
          <pre className="error-snippet">{error.message.slice(0, 400)}</pre>
        </div>
      )}
    </>
  );
};

export default MermaidChart;
