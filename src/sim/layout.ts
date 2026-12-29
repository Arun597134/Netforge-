import { STAGE_D, STAGE_W, STAGE_ZONES } from '../three/stageTexture';
import type { InfraNodeKind, SimEdge, SimNode } from './types';

// Exact cloud architecture lane mapping matching CLIENTS..REPLICA floor zones!
export const KIND_COLUMN: Record<InfraNodeKind, number> = {
  traffic: 0, // 01 YOUR COMPUTER
  dns: 1, // 02 EDGE NETWORK
  waf: 1, // 02 EDGE NETWORK
  cdn: 1, // 02 EDGE NETWORK
  apiGateway: 1, // 02 EDGE NETWORK
  rateLimiter: 2, // 03 TRAFFIC ROUTING
  loadBalancer: 2, // 03 TRAFFIC ROUTING
  circuitBreaker: 2, // 03 TRAFFIC ROUTING
  appServer: 3, // 04 BACKEND SERVICES
  queue: 3, // 04 BACKEND SERVICES
  pubsub: 3, // 04 BACKEND SERVICES
  worker: 4, // 05 MEMORY & WORKERS
  cache: 4, // 05 MEMORY & WORKERS
  search: 4, // 05 MEMORY & WORKERS
  database: 5, // 06 DATABASE
  shard: 5, // 06 DATABASE
  replica: 6, // 07 REPLICA & S3
  objectStorage: 6, // 07 REPLICA & S3
};

export const WORLD_SCALE = 0.0125;

export function getColumnWorldX(colIdx: number): number {
  const clamped = Math.max(0, Math.min(STAGE_ZONES.length - 1, colIdx));
  return (STAGE_ZONES[clamped].xNorm - 0.5) * STAGE_W;
}

export const SLOT_ROWS_Z = [-2.22, 0, 2.22];

export function autoLayoutNodes(nodes: SimNode[], edges: SimEdge[]): SimNode[] {
  if (nodes.length === 0) return nodes;

  const byCol = new Map<number, SimNode[]>();
  for (const n of nodes) {
    const col = KIND_COLUMN[n.kind] ?? 3;
    const arr = byCol.get(col) ?? [];
    arr.push(n);
    byCol.set(col, arr);
  }

  const placed = new Map<string, { x: number; y: number }>();

  for (const [colIdx, group] of byCol.entries()) {
    group.sort((a, b) => a.y - b.y);
    const wx = getColumnWorldX(colIdx);

    let rowsZ: number[];
    if (group.length === 1) rowsZ = [0];
    else if (group.length === 2) rowsZ = [-1.95, 1.95];
    else {
      rowsZ = group.map((_, i) => {
        const span = Math.min(STAGE_D - 3.6, (group.length - 1) * 2.35);
        return -span / 2 + (i / (group.length - 1)) * span;
      });
    }

    group.forEach((n, idx) => {
      placed.set(n.id, worldToNode(wx, rowsZ[idx]));
    });
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  for (const e of edges) {
    const src = nodeMap.get(e.source);
    const tgt = nodeMap.get(e.target);
    if (src?.kind === 'database' && tgt?.kind === 'replica' && (byCol.get(6)?.length ?? 0) === 1) {
      const sp = placed.get(src.id);
      const tp = placed.get(tgt.id);
      if (sp && tp) tp.y = sp.y;
    }
  }

  return nodes.map((n) => {
    const p = placed.get(n.id);
    return p ? { ...n, x: p.x, y: p.y } : n;
  });
}

// Snap any arbitrary 3D drag position onto the nearest clean cloud architecture dock slot
export function snapWorldToStage(wx: number, wz: number): { x: number; z: number } {
  const maxX = STAGE_W * 0.5 - 1.5;
  const maxZ = STAGE_D * 0.5 - 1.4;
  const cx = Math.max(-maxX, Math.min(maxX, wx));
  const cz = Math.max(-maxZ, Math.min(maxZ, wz));

  let bestX = Math.round(cx / 0.65) * 0.65;
  for (const z of STAGE_ZONES) {
    const zx = (z.xNorm - 0.5) * STAGE_W;
    if (Math.abs(cx - zx) < 0.85) {
      bestX = zx;
      break;
    }
  }

  let bestZ = Math.round(cz / 0.65) * 0.65;
  for (const rz of SLOT_ROWS_Z) {
    if (Math.abs(cz - rz) < 0.72) {
      bestZ = rz;
      break;
    }
  }

  return { x: bestX, z: bestZ };
}

export function nodeToWorld(node: { x: number; y: number }): { x: number; z: number } {
  return {
    x: node.x * WORLD_SCALE,
    z: node.y * WORLD_SCALE,
  };
}

export function worldToNode(wx: number, wz: number): { x: number; y: number } {
  return {
    x: Math.round(wx / WORLD_SCALE),
    y: Math.round(wz / WORLD_SCALE),
  };
}
