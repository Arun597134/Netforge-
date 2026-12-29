import { NODE_CATALOG } from '../sim/catalog';
import type { SimEdge, SimNode, TelemetryFrame } from '../sim/types';

export function exportArchitecturePng(
  scenarioName: string,
  nodes: SimNode[],
  edges: SimEdge[],
  frame: TelemetryFrame | null
): void {
  if (nodes.length === 0) return;

  const pad = 110;
  const nodeW = 198;
  const nodeH = 92;
  const minX = Math.min(...nodes.map((n) => n.x)) - pad;
  const minY = Math.min(...nodes.map((n) => n.y)) - pad;
  const maxX = Math.max(...nodes.map((n) => n.x + nodeW)) + pad;
  const maxY = Math.max(...nodes.map((n) => n.y + nodeH)) + pad;

  const contentW = Math.max(960, maxX - minX);
  const contentH = Math.max(540, maxY - minY + 96);

  const canvas = document.createElement('canvas');
  canvas.width = contentW * 2;
  canvas.height = contentH * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(2, 2);

  // Background
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, contentW, contentH);

  // Precision dot grid
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let gx = 20; gx < contentW; gx += 28) {
    for (let gy = 20; gy < contentH; gy += 28) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Header band
  ctx.fillStyle = '#E6E9F0';
  ctx.font = '700 22px "Space Grotesk", Inter, sans-serif';
  ctx.fillText('NETFORGE', 40, 48);
  ctx.fillStyle = '#22E58B';
  ctx.fillRect(40, 56, 44, 2);

  ctx.fillStyle = '#8B93A5';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(`${scenarioName.toUpperCase()}`, 168, 46);

  if (frame) {
    const stats = `RPS ${(frame.system.incomingRps / 1000).toFixed(1)}k   |   P99 ${Math.round(
      frame.system.p99Ms
    )}ms   |   ERR ${(frame.system.errorRate * 100).toFixed(2)}%   |   COST $${Math.round(
      frame.system.costPerMonth
    )}/mo`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#CBD2DF';
    ctx.fillText(stats, contentW - 40, 46);
    ctx.textAlign = 'left';
  }

  const ox = -minX + (contentW - (maxX - minX)) / 2;
  const oy = -minY + 64;
  const map = new Map(nodes.map((n) => [n.id, n]));

  // Draw edges
  for (const e of edges) {
    const s = map.get(e.source);
    const t = map.get(e.target);
    if (!s || !t) continue;
    const x0 = s.x + ox + nodeW;
    const y0 = s.y + oy + nodeH / 2;
    const x3 = t.x + ox;
    const y3 = t.y + oy + nodeH / 2;
    const dx = Math.max(70, Math.abs(x3 - x0) * 0.45);
    const em = frame?.edges[e.id];
    const color = e.severed
      ? '#FF3B4E'
      : (em?.errorRps ?? 0) > (em?.rps ?? 1) * 0.1
        ? '#FF3B4E'
        : (em?.asyncRps ?? 0) > (em?.rps ?? 1) * 0.4
          ? '#A78BFA'
          : '#22E58B';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = e.severed ? 0.45 : 0.72;
    ctx.lineWidth = 2.2;
    if (e.severed) ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + dx, y0, x3 - dx, y3, x3, y3);
    ctx.stroke();
    ctx.restore();
  }

  // Draw nodes
  for (const n of nodes) {
    const x = n.x + ox;
    const y = n.y + oy;
    const entry = NODE_CATALOG[n.kind];
    const m = frame?.nodes[n.id];
    const col =
      n.config.killed || m?.status === 'critical'
        ? '#FF3B4E'
        : m?.status === 'elevated'
          ? '#F5A524'
          : entry.accent;

    ctx.fillStyle = '#12151D';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, nodeW, nodeH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E6E9F0';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText(n.config.label, x + 16, y + 30);

    ctx.fillStyle = col;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(entry.shortName, x + 16, y + 46);

    ctx.fillStyle = '#9BA3B5';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    const rpsTxt = `${Math.round(m?.incomingRps ?? 0).toLocaleString()} rps`;
    const latTxt = `${Math.round(m?.latencyMs ?? n.config.baseLatencyMs)}ms`;
    ctx.fillText(rpsTxt, x + 16, y + 73);
    ctx.textAlign = 'right';
    ctx.fillText(latTxt, x + nodeW - 16, y + 73);
    ctx.textAlign = 'left';
  }

  const link = document.createElement('a');
  link.download = `netforge-${scenarioName.toLowerCase().replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
