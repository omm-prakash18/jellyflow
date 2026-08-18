import React, { useEffect, useRef, useId } from 'react';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: false,
  theme: 'base',
  securityLevel: 'loose',
  flowchart: {
    useMaxWidth: false,
    htmlLabels: true,
    nodeSpacing: 50,
    rankSpacing: 60,
    curve: 'rounded',
  },
  themeVariables: {
    // Dark dashboard monochrome + lime accent
    primaryColor:        'rgba(200, 224, 74, 0.10)',
    primaryTextColor:    '#f0f0f0',
    primaryBorderColor:  'rgba(200, 224, 74, 0.50)',
    secondaryColor:      'rgba(255, 255, 255, 0.05)',
    secondaryTextColor:  '#f0f0f0',
    secondaryBorderColor:'rgba(255, 255, 255, 0.15)',
    tertiaryColor:       'rgba(255, 255, 255, 0.04)',
    tertiaryTextColor:   '#f0f0f0',
    tertiaryBorderColor: 'rgba(255, 255, 255, 0.10)',
    lineColor:           'rgba(255, 255, 255, 0.20)',
    textColor:           '#f0f0f0',
    mainBkg:             'transparent',
    nodeTextColor:       '#f0f0f0',
    fontFamily:          '"Inter", "Segoe UI", sans-serif',
    fontSize:            '13px',
    edgeLabelBackground: 'rgba(26, 26, 26, 0.95)',
  },
  themeCSS: `
    .node rect, .node ellipse, .node polygon, .node circle {
      stroke-width: 1px;
      filter: drop-shadow(0 2px 6px rgba(0,0,0,0.6));
      rx: 6; ry: 6;
    }
    .node rect    { fill: rgba(200,224,74,0.08);  stroke: rgba(200,224,74,0.40); }
    .node polygon { fill: rgba(255,255,255,0.05); stroke: rgba(255,255,255,0.18); }
    .node circle  { fill: rgba(255,255,255,0.04); stroke: rgba(255,255,255,0.14); }
    .node ellipse { fill: rgba(200,224,74,0.06);  stroke: rgba(200,224,74,0.30); }
    .node text { fill: #f0f0f0 !important; font-weight: 500; font-size: 12px; }
    .edgePath .path { stroke: rgba(255,255,255,0.18); stroke-width: 1.5px; }
    .edgeLabel text { fill: #888 !important; font-size: 11px; }
    .cluster rect { fill: rgba(255,255,255,0.02); stroke: rgba(255,255,255,0.08); stroke-width: 1px; rx: 8; ry: 8; }
    .cluster text { fill: rgba(200,224,74,0.6) !important; font-weight: 600; font-size: 11px; }
    .marker { fill: rgba(255,255,255,0.20); stroke: rgba(255,255,255,0.20); }
  `,
});

interface MermaidChartProps {
  chart: string;
}

const MermaidChart: React.FC<MermaidChartProps> = ({ chart }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  // Use a stable unique ID (React 18 useId)
  const uid = useId().replace(/:/g, '');
  const chartId = `mc_${uid}`;

  useEffect(() => {
    if (!containerRef.current || !chart) return;

    let cancelled = false;

    mermaid.render(chartId, chart)
      .then(({ svg }) => {
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = svg;
        const svgEl = containerRef.current.querySelector('svg');
        if (svgEl) {
          svgEl.style.width = '100%';
          svgEl.style.height = '100%';
          svgEl.style.maxWidth = 'none';
          svgEl.style.maxHeight = 'none';
          svgEl.style.display = 'block';
          svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        }
      })
      .catch((err) => {
        if (cancelled || !containerRef.current) return;
        console.error('Mermaid render error:', err);
        containerRef.current.innerHTML = `
          <div style="
            display:flex; flex-direction:column; align-items:center; justify-content:center;
            height:100%; padding:2rem; gap:16px; color:#7a9050;
          ">
            <div style="font-size:32px;">⚠</div>
            <div style="font-size:14px; font-weight:600; color:#F5A623;">Failed to render diagram</div>
            <div style="font-size:12px; color:#7a9050; text-align:center; max-width:360px; line-height:1.6;">
              The generated Mermaid syntax could not be parsed. Try regenerating or switching to Code view to inspect the output.
            </div>
            <pre style="
              font-family:'Fira Code',monospace; font-size:11px; color:#7a9050;
              background:rgba(0,0,0,0.35); padding:12px 16px; border-radius:8px;
              max-height:180px; overflow:auto; max-width:90%; text-align:left;
              border:1px solid rgba(140,198,63,0.10); line-height:1.5;
            ">${chart.slice(0, 600)}${chart.length > 600 ? '\n…' : ''}</pre>
          </div>
        `;
      });

    return () => { cancelled = true; };
  }, [chart, chartId]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', overflow: 'hidden' }}
    />
  );
};

export default MermaidChart;
