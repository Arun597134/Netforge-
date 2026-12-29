import { SimulationEngine } from './engine';
import type { SimEdge, SimNode } from './types';

type WorkerInMessage =
  | { type: 'init'; nodes: SimNode[]; edges: SimEdge[]; resetTime?: boolean }
  | { type: 'updateTopology'; nodes: SimNode[]; edges: SimEdge[] }
  | { type: 'start' }
  | { type: 'pause' }
  | { type: 'setSpeed'; speed: number }
  | { type: 'spike'; multiplier: number; durationSec?: number }
  | { type: 'resetSpike' }
  | { type: 'flushCache'; durationSec?: number };

const engine = new SimulationEngine();
let timer: ReturnType<typeof setInterval> | null = null;
let running = true;
let speed = 1;

function emitTick() {
  const frame = engine.step(0.1 * speed);
  self.postMessage({ type: 'frame', frame });
}

function startLoop() {
  if (timer !== null) return;
  timer = setInterval(() => {
    if (running) emitTick();
  }, 100);
}

self.onmessage = (e: MessageEvent<WorkerInMessage>) => {
  const msg = e.data;
  switch (msg.type) {
    case 'init':
      engine.setTopology(msg.nodes, msg.edges, msg.resetTime ?? true);
      emitTick();
      startLoop();
      break;
    case 'updateTopology':
      engine.setTopology(msg.nodes, msg.edges, false);
      break;
    case 'start':
      running = true;
      startLoop();
      break;
    case 'pause':
      running = false;
      break;
    case 'setSpeed':
      speed = msg.speed;
      break;
    case 'spike':
      engine.triggerSpike(msg.multiplier, msg.durationSec ?? 16);
      break;
    case 'resetSpike':
      engine.resetSpike();
      break;
    case 'flushCache':
      engine.flushAllCaches(msg.durationSec ?? 14);
      break;
  }
};
