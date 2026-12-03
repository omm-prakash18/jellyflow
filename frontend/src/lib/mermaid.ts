import mermaid from 'mermaid';

export type Theme = 'dark' | 'light';

const PALETTE: Record<Theme, { bg: string; text: string; line: string; node: string; nodeBorder: string; edgeLabel: string }> = {
  dark: { bg: '#0b0c10', text: '#f0f0f0', line: '#7c8aa0', node: '#1f2410', nodeBorder: '#8fa035', edgeLabel: '#1a1d26' },
  light: { bg: '#f8fafc', text: '#0f172a', line: '#64748b', node: '#eef5e0', nodeBorder: '#4d7c0f', edgeLabel: '#ffffff' },
};

export function configureMermaid(theme: Theme): void {
  const p = PALETTE[theme];
  mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    // User-supplied JSON (and LLM output) ends up in labels: never allow raw HTML / click handlers.
    securityLevel: 'strict',
    // SVG text labels (not foreignObject HTML) keep PNG export from tainting the canvas.
    htmlLabels: false,
    flowchart: {
      useMaxWidth: false,
      htmlLabels: false,
      nodeSpacing: 50,
      rankSpacing: 60,
      curve: 'basis',
    },
    themeVariables: {
      primaryColor: p.node,
      primaryTextColor: p.text,
      primaryBorderColor: p.nodeBorder,
      lineColor: p.line,
      textColor: p.text,
      nodeTextColor: p.text,
      mainBkg: p.node,
      fontFamily: '"Plus Jakarta Sans", "Segoe UI", sans-serif',
      fontSize: '13px',
      edgeLabelBackground: p.edgeLabel,
    },
  });
}

let renderSeq = 0;

/** Render Mermaid source to an SVG string (throws on syntax errors). */
export async function renderMermaid(code: string, theme: Theme): Promise<string> {
  configureMermaid(theme);
  const id = `jf_mermaid_${++renderSeq}`;
  try {
    const { svg } = await mermaid.render(id, code);
    return svg;
  } finally {
    // mermaid leaves a temp node behind when rendering fails
    document.getElementById(id)?.remove();
    document.getElementById(`d${id}`)?.remove();
  }
}

export function exportBackground(theme: Theme): string {
  return PALETTE[theme].bg;
}

function download(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Intrinsic size of a rendered Mermaid SVG (from its viewBox). */
export function svgSize(svgText: string): { width: number; height: number } {
  const vb = /viewBox="[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/.exec(svgText);
  if (vb) return { width: Math.ceil(Number(vb[1])), height: Math.ceil(Number(vb[2])) };
  return { width: 1200, height: 800 };
}

export function downloadSvg(svgText: string, filename = 'jellyflow.svg'): void {
  const url = URL.createObjectURL(new Blob([toXml(svgText)], { type: 'image/svg+xml;charset=utf-8' }));
  download(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Mermaid emits HTML-flavoured markup (e.g. `<br>`); re-serialise it as well-formed XML for images. */
export function toXml(svgText: string): string {
  const host = document.createElement('div');
  host.innerHTML = svgText;
  const svg = host.querySelector('svg');
  return svg ? new XMLSerializer().serializeToString(svg) : svgText;
}

export function downloadPng(rawSvg: string, theme: Theme, filename = 'jellyflow.png', scale = 2): Promise<void> {
  const svgText = toXml(rawSvg);
  const { width, height } = svgSize(svgText);
  // Give the SVG explicit pixel dimensions so the browser rasterises it at full size.
  const sized = svgText.replace(/<svg\b([^>]*)>/, (_m, attrs: string) => {
    const cleaned = attrs.replace(/\s(width|height|style)="[^"]*"/g, '');
    return `<svg${cleaned} width="${width}" height="${height}">`;
  });
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');
        ctx.scale(scale, scale);
        ctx.fillStyle = exportBackground(theme);
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        download(canvas.toDataURL('image/png'), filename);
        resolve();
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Could not rasterise the diagram'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  });
}
