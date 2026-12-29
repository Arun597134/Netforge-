import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Download, Network, X } from 'lucide-react';
import { NODE_CATALOG } from '../sim/catalog';
import { KIND_COLUMN } from '../sim/layout';
import { SCENARIOS } from '../sim/presets';
import { useNetForgeStore } from '../store/useNetForgeStore';

export const DiagramModal: React.FC = () => {
  const open = useNetForgeStore((s) => s.diagramOpen);
  const setOpen = useNetForgeStore((s) => s.setDiagramOpen);
  const nodes = useNetForgeStore((s) => s.nodes);
  const edges = useNetForgeStore((s) => s.edges);
  const frame = useNetForgeStore((s) => s.frame);
  const activeScenarioId = useNetForgeStore((s) => s.activeScenarioId);
  const showToast = useNetForgeStore((s) => s.showToast);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);

  const scenario = SCENARIOS.find((s) => s.id === activeScenarioId);

  const layout = useMemo(() => {
    const byCol = new Map<number, typeof nodes>();
    for (const n of nodes) {
      const col = KIND_COLUMN[n.kind] ?? 3;
      const arr = byCol.get(col) ?? [];
      arr.push(n);
      byCol.set(col, arr);
    }
    const cols = Array.from(byCol.keys()).sort((a, b) => a - b);
    const boxW = 148;
    const boxH = 62;
    const colGap = 52;
    const rowGap = 32;
    const padX = 36;
    const padY = 44;

    const maxRows = Math.max(1, ...Array.from(byCol.values()).map((g) => g.length));
    const width = Math.max(760, padX * 2 + cols.length * boxW + Math.max(0, cols.length - 1) * colGap);
    const height = Math.max(360, padY * 2 + maxRows * boxH + Math.max(0, maxRows - 1) * rowGap);

    const posMap = new Map<string, { x: number; y: number }>();
    cols.forEach((colKey, ci) => {
      const group = byCol.get(colKey)!;
      const groupH = group.length * boxH + (group.length - 1) * rowGap;
      const startY = (height - groupH) / 2;
      const x = padX + ci * (boxW + colGap);
      group.forEach((n, ri) => {
        posMap.set(n.id, { x, y: startY + ri * (boxH + rowGap) });
      });
    });

    return { width, height, boxW, boxH, posMap };
  }, [nodes]);

  if (!open) return null;

  const mermaidCode =
    `flowchart LR\n` +
    nodes
      .map((n) => `  ${n.id.replace(/[^a-zA-Z0-9_]/g, '_')}["${n.config.label} (${NODE_CATALOG[n.kind].shortName})"]`)
      .join('\n') +
    '\n' +
    edges
      .map(
        (e) =>
          `  ${e.source.replace(/[^a-zA-Z0-9_]/g, '_')} ${e.severed ? '-. CUT .->' : '-->'} ${e.target.replace(/[^a-zA-Z0-9_]/g, '_')}`
      )
      .join('\n');

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(mermaidCode);
      setCopied(true);
      showToast('Mermaid diagram copied', 'ok');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy failed', 'warn');
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `netforge-${activeScenarioId}-diagram.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded architecture SVG', 'ok');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0C0B]/80 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-panel flex max-h-[88vh] w-full max-w-5xl flex-col rounded-[6px] p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#2A2A27] pb-3.5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#C9B896]">
              <Network className="h-3.5 w-3.5 text-[#DF643F]" />
              <span>2D System Architecture Diagram</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-medium text-[#ECEAE4]">
              {scenario?.name ?? 'Live Architecture'} — Blueprint View
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyMermaid}
              className="flex h-8 items-center gap-1.5 rounded-[4px] border border-[#34332F] bg-[#201F1C] px-3 font-mono-num text-[10px] text-[#ECEAE4] hover:border-[#C9B896]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#6BA38A]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Mermaid'}
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="flex h-8 items-center gap-1.5 rounded-[4px] bg-[#ECEAE4] px-3 font-mono-num text-[10px] font-medium text-[#141413] hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              Download SVG
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-[4px] text-[#8A877F] hover:text-[#ECEAE4]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Crisp Interactive SVG Architecture Diagram */}
        <div className="mt-4 flex-1 overflow-auto rounded-[5px] border border-[#2A2A27] bg-[#131312] p-2">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="h-auto w-full min-w-[700px]"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <marker
                id="nf-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#8A877F" />
              </marker>
            </defs>

            <rect width={layout.width} height={layout.height} fill="#131312" />

            {/* Edges */}
            {edges.map((e) => {
              const sp = layout.posMap.get(e.source);
              const tp = layout.posMap.get(e.target);
              if (!sp || !tp) return null;
              const x1 = sp.x + layout.boxW;
              const y1 = sp.y + layout.boxH / 2;
              const x2 = tp.x;
              const y2 = tp.y + layout.boxH / 2;
              const mx = (x1 + x2) / 2;
              const stroke = e.severed ? '#DF643F' : '#6E6B62';
              return (
                <path
                  key={e.id}
                  d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={e.severed ? 1.8 : 1.6}
                  strokeDasharray={e.severed ? '5 4' : undefined}
                  markerEnd="url(#nf-arrow)"
                />
              );
            })}

            {/* Nodes */}
            {nodes.map((n) => {
              const pos = layout.posMap.get(n.id);
              if (!pos) return null;
              const m = frame?.nodes[n.id];
              const isCrit = m?.status === 'critical' || n.config.killed;
              const border = isCrit ? '#DF643F' : m?.status === 'elevated' ? '#C98C47' : '#3C3B36';
              const rps = Math.round(m?.incomingRps ?? 0);
              const lat = Math.round(m?.latencyMs ?? n.config.baseLatencyMs);
              return (
                <g key={n.id} transform={`translate(${pos.x}, ${pos.y})`}>
                  <rect
                    width={layout.boxW}
                    height={layout.boxH}
                    rx="5"
                    fill="#1B1B19"
                    stroke={border}
                    strokeWidth="1.4"
                  />
                  <text
                    x="12"
                    y="22"
                    fill="#ECEAE4"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="Inter, sans-serif"
                  >
                    {n.config.label.slice(0, 18)}
                  </text>
                  <text
                    x="12"
                    y="38"
                    fill="#C9B896"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {NODE_CATALOG[n.kind].shortName}
                    {n.config.region === 'india-south' ? ' · IN' : n.config.region === 'eu-west' ? ' · EU' : ''}
                  </text>
                  <text
                    x="12"
                    y="53"
                    fill="#8A877F"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {n.config.killed ? 'OFFLINE' : `${rps.toLocaleString()} rps · ${lat}ms`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </motion.div>
    </motion.div>
  );
};
