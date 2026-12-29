import { create } from 'zustand';
import { NODE_CATALOG } from '../sim/catalog';
import { autoLayoutNodes } from '../sim/layout';
import { SCENARIOS } from '../sim/presets';
import { getVariantsForKind } from '../sim/variants';
import type {
  ChallengeResult,
  DiagnosisItem,
  GradeRank,
  InfraNodeConfig,
  InfraNodeKind,
  RegionId,
  ScenarioSpec,
  SimEdge,
  SimNode,
  TelemetryFrame,
} from '../sim/types';
import { sound } from '../utils/audio';

export type RightTab = 'inspector' | 'learn' | 'chaos' | 'diagnosis' | 'events';
export type CameraPreset = 'iso' | 'top' | 'side';

export interface HistorySample {
  timeSec: number;
  incomingRps: number;
  successfulRps: number;
  droppedRps: number;
  p99Ms: number;
  errorRate: number;
  costPerMonth: number;
  frame: TelemetryFrame;
}

export interface TraceStep {
  nodeId: string;
  label: string;
  kind: InfraNodeKind;
  latencyMs: number;
  status: 'nominal' | 'elevated' | 'critical' | 'dead';
  narration: string;
}

export interface BurstEvent {
  id: number;
  x: number;
  y: number;
  color: string;
  kind: 'shockwave' | 'shatter';
}

interface NetForgeState {
  activeScenarioId: string;
  nodes: SimNode[];
  edges: SimEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  running: boolean;
  speed: number;
  showIntro: boolean;
  rightTab: RightTab;
  rightOpen: boolean;
  leftOpen: boolean;
  soundEnabled: boolean;
  linkMode: boolean;
  linkSourceId: string | null;
  cameraPreset: CameraPreset;
  fitCounter: number;
  // Trace 1 Request 3D ride-along
  traceActive: boolean;
  tracePath: TraceStep[];
  traceStepIdx: number;
  // Modals & Incident state
  battleOpen: boolean;
  codeExportOpen: boolean;
  estimatorOpen: boolean;
  analyzerOpen: boolean;
  diagramOpen: boolean;
  interviewOpen: boolean;
  activeInterviewId: string | null;
  interviewEndsAt: number | null;
  tourOpen: boolean;
  demoRunning: boolean;
  demoCaption: string | null;
  guideActive: boolean;
  guideStepIdx: number;
  guideJustPlaced: boolean;
  guideCompleted: boolean;
  incidentHealthySec: number;
  incidentResolved: boolean;
  frame: TelemetryFrame | null;
  history: HistorySample[];
  replayIndex: number | null; // null means live
  topologyVersion: number;
  resetCounter: number;
  // Chaos visual triggers
  pendingBursts: BurstEvent[];
  shockFlash: { id: number; color: string } | null;
  toast: { id: number; message: string; tone: 'ok' | 'warn' | 'crit' } | null;
  // Challenge state
  challengeRunning: boolean;
  challengeAutoEventFired: boolean;
  challengeStats: {
    samples: number;
    sumP99: number;
    maxP99: number;
    sumError: number;
    peakRps: number;
    servedTotal: number;
    droppedTotal: number;
  };
  challengeResult: ChallengeResult | null;
  // Worker signal queue
  workerCmdQueue: Array<
    | { type: 'spike'; multiplier: number; durationSec?: number }
    | { type: 'resetSpike' }
    | { type: 'flushCache'; durationSec?: number }
  >;

  // Actions
  dismissIntro: (scenarioId?: string, skipTour?: boolean) => void;
  setTourOpen: (open: boolean) => void;
  setRightTab: (tab: RightTab) => void;
  setRightOpen: (open: boolean) => void;
  setLeftOpen: (open: boolean) => void;
  toggleSound: () => void;
  setLinkMode: (enabled: boolean, sourceId?: string | null) => void;
  handleLinkNodeClick: (nodeId: string) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  requestFit: () => void;
  arrangeTopology: () => void;
  startTrace: () => void;
  stepTrace: (delta: number) => void;
  stopTrace: () => void;
  setBattleOpen: (open: boolean) => void;
  setCodeExportOpen: (open: boolean) => void;
  setEstimatorOpen: (open: boolean) => void;
  setAnalyzerOpen: (open: boolean) => void;
  setDiagramOpen: (open: boolean) => void;
  setInterviewOpen: (open: boolean) => void;
  startInterview: (id: string, nodes: SimNode[], edges: SimEdge[], durationSec: number) => void;
  stopInterview: () => void;
  loadGeneratedTopology: (nodes: SimNode[], edges: SimEdge[], toastMsg: string) => void;
  startAutoDemo: () => void;
  stopAutoDemo: () => void;
  startGuide: () => void;
  nextGuideStep: () => void;
  stopGuide: () => void;
  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  setRunning: (running: boolean) => void;
  setSpeed: (speed: number) => void;
  setReplayIndex: (index: number | null) => void;
  loadScenario: (id: string, customNodes?: SimNode[], customEdges?: SimEdge[]) => void;
  resetScenario: () => void;
  addNode: (kind: InfraNodeKind, x?: number, y?: number) => string;
  updateNodeConfig: (id: string, patch: Partial<InfraNodeConfig>) => void;
  setNodeVariant: (id: string, variantId: string) => void;
  setTrafficRegion: (region: RegionId) => void;
  updateNodePosition: (id: string, x: number, y: number) => void;
  deleteNode: (id: string) => void;
  toggleKillNode: (id: string) => void;
  connectNodes: (source: string, target: string) => void;
  toggleSeverEdge: (id: string) => void;
  deleteEdge: (id: string) => void;
  triggerSpike: (multiplier: number, durationSec?: number) => void;
  resetSpike: () => void;
  flushCache: () => void;
  applyFix: (action: NonNullable<DiagnosisItem['fixAction']>) => void;
  startChallenge: () => void;
  clearChallengeResult: () => void;
  pushFrame: (frame: TelemetryFrame) => void;
  consumeWorkerCmds: () => NetForgeState['workerCmdQueue'];
  consumeBursts: () => BurstEvent[];
  showToast: (message: string, tone?: 'ok' | 'warn' | 'crit') => void;
  pushBurst: (x: number, y: number, color: string, kind?: 'shockwave' | 'shatter') => void;
}

let nodeSeq = 1;
let edgeSeq = 1;
let burstSeq = 1;
let toastSeq = 1;

const defaultScenario: ScenarioSpec =
  SCENARIOS.find((s) => s.id === 'sandbox') ?? SCENARIOS[0];

const emptyChallengeStats = () => ({
  samples: 0,
  sumP99: 0,
  maxP99: 0,
  sumError: 0,
  peakRps: 0,
  servedTotal: 0,
  droppedTotal: 0,
});

function cloneNodes(nodes: SimNode[]): SimNode[] {
  return nodes.map((n) => ({ ...n, config: { ...n.config } }));
}
function cloneEdges(edges: SimEdge[]): SimEdge[] {
  return edges.map((e) => ({ ...e }));
}

export const useNetForgeStore = create<NetForgeState>((set, get) => ({
  activeScenarioId: defaultScenario.id,
  nodes: autoLayoutNodes(cloneNodes(defaultScenario.nodes), cloneEdges(defaultScenario.edges)),
  edges: cloneEdges(defaultScenario.edges),
  selectedNodeId: null,
  selectedEdgeId: null,
  running: true,
  speed: 1,
  showIntro: true,
  rightTab: 'chaos',
  rightOpen: false,
  leftOpen: false,
  soundEnabled: false,
  linkMode: false,
  linkSourceId: null,
  cameraPreset: 'iso',
  fitCounter: 1,
  traceActive: false,
  tracePath: [],
  traceStepIdx: 0,
  battleOpen: false,
  codeExportOpen: false,
  estimatorOpen: false,
  analyzerOpen: false,
  diagramOpen: false,
  interviewOpen: false,
  activeInterviewId: null,
  interviewEndsAt: null,
  tourOpen: false,
  demoRunning: false,
  demoCaption: null,
  guideActive: false,
  guideStepIdx: 0,
  guideJustPlaced: false,
  guideCompleted: false,
  incidentHealthySec: 0,
  incidentResolved: false,
  frame: null,
  history: [],
  replayIndex: null,
  topologyVersion: 1,
  resetCounter: 1,
  pendingBursts: [],
  shockFlash: null,
  toast: null,
  challengeRunning: false,
  challengeAutoEventFired: false,
  challengeStats: emptyChallengeStats(),
  challengeResult: null,
  workerCmdQueue: [],

  dismissIntro: (scenarioId, skipTour) => {
    sound.enabled = get().soundEnabled;
    sound.click();
    if (scenarioId && scenarioId !== get().activeScenarioId) {
      get().loadScenario(scenarioId);
      if (SCENARIOS.find((s) => s.id === scenarioId)?.isChallenge) {
        get().startChallenge();
      }
    }
    let shouldOpenTour = false;
    if (!skipTour && typeof window !== 'undefined') {
      try {
        shouldOpenTour = !localStorage.getItem('netforge_workspace_tour_seen_v1');
      } catch {
        shouldOpenTour = false;
      }
    }
    set({ showIntro: false, tourOpen: shouldOpenTour });
  },

  setTourOpen: (open) => set({ tourOpen: open }),

  setRightTab: (tab) => set({ rightTab: tab, rightOpen: true }),
  setRightOpen: (open) => set({ rightOpen: open }),
  setLeftOpen: (open) => set({ leftOpen: open }),

  toggleSound: () => {
    const next = !get().soundEnabled;
    sound.enabled = next;
    if (next) sound.click();
    set({ soundEnabled: next });
    get().showToast(next ? 'Audio telemetry enabled' : 'Audio telemetry muted', 'ok');
  },

  setLinkMode: (enabled, sourceId = null) => {
    sound.click();
    set({ linkMode: enabled, linkSourceId: enabled ? sourceId : null });
    if (enabled && sourceId) {
      const node = get().nodes.find((n) => n.id === sourceId);
      get().showToast(`Select target to connect from ${node?.config.label ?? 'node'}`, 'ok');
    } else if (enabled) {
      get().showToast('Link mode active — click source then target', 'ok');
    }
  },

  handleLinkNodeClick: (nodeId) => {
    const s = get();
    if (!s.linkSourceId) {
      sound.click();
      set({ linkSourceId: nodeId });
      const node = s.nodes.find((n) => n.id === nodeId);
      s.showToast(`From ${node?.config.label ?? 'node'} → click target node`, 'ok');
      return;
    }
    if (s.linkSourceId === nodeId) {
      set({ linkSourceId: null });
      return;
    }
    s.connectNodes(s.linkSourceId, nodeId);
    const src = s.nodes.find((n) => n.id === s.linkSourceId);
    const tgt = s.nodes.find((n) => n.id === nodeId);
    set({ linkMode: false, linkSourceId: null, selectedNodeId: nodeId });
    s.showToast(`Connected ${src?.config.label ?? 'source'} → ${tgt?.config.label ?? 'target'}`, 'ok');
  },

  setCameraPreset: (preset) => {
    sound.click();
    set((s) => ({ cameraPreset: preset, fitCounter: s.fitCounter + 1 }));
  },

  requestFit: () => {
    sound.click();
    set((s) => ({ fitCounter: s.fitCounter + 1 }));
  },

  arrangeTopology: () => {
    sound.click();
    set((s) => ({
      nodes: autoLayoutNodes(s.nodes, s.edges),
      fitCounter: s.fitCounter + 1,
    }));
    get().showToast('Architecture auto-aligned', 'ok');
  },

  startTrace: () => {
    const s = get();
    const nodeMap = new Map(s.nodes.map((n) => [n.id, n]));
    const start = s.nodes.find((n) => n.kind === 'traffic') ?? s.nodes[0];
    if (!start) return;

    const pathNodes: SimNode[] = [start];
    const visited = new Set<string>([start.id]);
    let curr: SimNode | undefined = start;
    while (curr && pathNodes.length < 10) {
      const outs = s.edges
        .filter((e) => e.source === curr!.id && !e.severed)
        .map((e) => nodeMap.get(e.target))
        .filter((n): n is SimNode => !!n && !visited.has(n.id));
      if (outs.length === 0) break;
      // Prefer healthy non-replica main path first
      const next = outs.find((n) => !n.config.killed) ?? outs[0];
      visited.add(next.id);
      pathNodes.push(next);
      curr = next;
    }

    const f = s.frame;
    const steps: TraceStep[] = pathNodes.map((n) => {
      const m = f?.nodes[n.id];
      const lat = Math.round(m?.latencyMs ?? n.config.baseLatencyMs);
      const status = m?.status ?? (n.config.killed ? 'dead' : 'nominal');
      const vName = n.config.label;
      let narration = `${vName} processes the request in ${lat}ms.`;
      if (n.kind === 'traffic') {
        narration = `User clicks "Checkout" on ${vName}. Request leaves your computer screen into the internet.`;
      } else if (n.kind === 'dns') {
        narration = `${vName} resolves the domain name in ${lat}ms and returns the nearest healthy server IP.`;
      } else if (n.kind === 'cdn') {
        const hitPct = Math.round((m?.effectiveHitRate ?? n.config.hitRate) * 100);
        narration = `${vName} checks edge cache (${hitPct}% hit rate). Cache MISS for dynamic request — forwarding to origin.`;
      } else if (n.kind === 'rateLimiter') {
        narration = `${vName} checks user token bucket (${Math.round((m?.utilization ?? 0) * 100)}% load) and lets request pass.`;
      } else if (n.kind === 'loadBalancer') {
        narration = `${vName} picks the healthiest backend server using ${n.config.lbStrategy} routing.`;
      } else if (n.kind === 'appServer') {
        narration = `${vName} validates auth & business logic across ${m?.activeInstances ?? n.config.instances} active pod(s) in ${lat}ms.`;
      } else if (n.kind === 'queue') {
        narration = `${vName} buffers the job safely (${Math.round((m?.queueRatio ?? 0) * 100)}% backlog) so downstream never floods.`;
      } else if (n.kind === 'cache') {
        const hitPct = Math.round((m?.effectiveHitRate ?? n.config.hitRate) * 100);
        narration = `${vName} checks in-memory RAM (${hitPct}% hit rate). Uncached write/miss continues to database.`;
      } else if (n.kind === 'database') {
        narration = n.config.killed
          ? `${vName} is OFFLINE! Request fails unless a Read Replica standby is connected.`
          : `${vName} commits the query to durable storage in ${lat}ms and returns 200 OK.`;
      } else if (n.kind === 'replica') {
        narration = `${vName} serves the read query or handles emergency failover in ${lat}ms.`;
      }
      return {
        nodeId: n.id,
        label: vName,
        kind: n.kind,
        latencyMs: lat,
        status,
        narration,
      };
    });

    sound.click();
    set({
      traceActive: true,
      tracePath: steps,
      traceStepIdx: 0,
      selectedNodeId: steps[0]?.nodeId ?? null,
    });
  },

  stepTrace: (delta) => {
    const s = get();
    if (!s.traceActive || s.tracePath.length === 0) return;
    const next = Math.max(0, Math.min(s.tracePath.length - 1, s.traceStepIdx + delta));
    sound.click();
    set({
      traceStepIdx: next,
      selectedNodeId: s.tracePath[next].nodeId,
    });
  },

  stopTrace: () => {
    sound.click();
    set((s) => ({
      traceActive: false,
      tracePath: [],
      traceStepIdx: 0,
      fitCounter: s.fitCounter + 1,
    }));
  },

  setBattleOpen: (open) => {
    sound.click();
    set({ battleOpen: open });
  },

  setCodeExportOpen: (open) => {
    sound.click();
    set({ codeExportOpen: open });
  },

  setEstimatorOpen: (open) => {
    sound.click();
    set({ estimatorOpen: open });
  },

  setAnalyzerOpen: (open) => {
    sound.click();
    set({ analyzerOpen: open });
  },

  setDiagramOpen: (open) => {
    sound.click();
    set({ diagramOpen: open });
  },

  setInterviewOpen: (open) => {
    sound.click();
    set({ interviewOpen: open });
  },

  startInterview: (id, nodes, edges, durationSec) => {
    get().loadGeneratedTopology(nodes, edges, 'Interview started — build & scale on the 3D stage');
    set({
      activeInterviewId: id,
      interviewEndsAt: Date.now() + durationSec * 1000,
    });
  },

  stopInterview: () => set({ activeInterviewId: null, interviewEndsAt: null }),

  loadGeneratedTopology: (nodes, edges, toastMsg) => {
    sound.success();
    set((s) => ({
      activeScenarioId: 'sandbox',
      nodes: autoLayoutNodes(cloneNodes(nodes), cloneEdges(edges)),
      edges: cloneEdges(edges),
      selectedNodeId: null,
      selectedEdgeId: null,
      estimatorOpen: false,
      history: [],
      replayIndex: null,
      running: true,
      topologyVersion: s.topologyVersion + 1,
      resetCounter: s.resetCounter + 1,
      fitCounter: s.fitCounter + 1,
    }));
    get().showToast(toastMsg, 'ok');
  },

  startAutoDemo: () => {
    if (get().demoRunning) return;
    get().loadScenario('sandbox');
    set({ demoRunning: true, demoCaption: 'DEMO 1/4 · Normal Baseline Traffic (Open Sandbox)' });

    const timers: number[] = [];
    const scheduleStep = (ms: number, fn: () => void) => {
      timers.push(
        window.setTimeout(() => {
          if (get().demoRunning) fn();
        }, ms)
      );
    };

    scheduleStep(3200, () => {
      set({ demoCaption: 'DEMO 2/4 · 10x Traffic Tsunami — Watch Queues & Load Spike!' });
      get().triggerSpike(10, 8);
    });

    scheduleStep(7400, () => {
      set({ demoCaption: 'DEMO 3/4 · Killing Primary DB — Watch Failover to Read Replica!' });
      const db = get().nodes.find((n) => n.kind === 'database' && !n.config.killed);
      if (db) get().toggleKillNode(db.id);
    });

    scheduleStep(11600, () => {
      set({ demoCaption: 'DEMO 4/4 · Restoring DB & Normalizing Traffic — System Stabilized!' });
      const db = get().nodes.find((n) => n.kind === 'database' && n.config.killed);
      if (db) get().toggleKillNode(db.id);
      get().resetSpike();
    });

    scheduleStep(15000, () => {
      set({ demoRunning: false, demoCaption: null });
      get().showToast('15s Auto-Demo complete', 'ok');
    });

    // Store cleanup handles on window safely for stopAutoDemo
    (window as unknown as { __nfDemoTimers?: number[] }).__nfDemoTimers = timers;
  },

  stopAutoDemo: () => {
    const timers = (window as unknown as { __nfDemoTimers?: number[] }).__nfDemoTimers ?? [];
    timers.forEach((id) => window.clearTimeout(id));
    (window as unknown as { __nfDemoTimers?: number[] }).__nfDemoTimers = [];
    set({ demoRunning: false, demoCaption: null });
    get().resetSpike();
  },

  startGuide: () => {
    const sc = SCENARIOS.find((x) => x.id === get().activeScenarioId);
    if (!sc?.guidedSteps || sc.guidedSteps.length === 0) {
      get().loadScenario('tatkal');
    }
    sound.click();
    set({ guideActive: true, guideStepIdx: 0, guideJustPlaced: false, guideCompleted: false });
  },

  nextGuideStep: () => {
    const s = get();
    const sc = SCENARIOS.find((x) => x.id === s.activeScenarioId);
    const steps = sc?.guidedSteps ?? [];
    if (s.guideStepIdx + 1 >= steps.length) {
      sound.success();
      set({ guideJustPlaced: false, guideCompleted: true });
      return;
    }
    sound.click();
    set({ guideStepIdx: s.guideStepIdx + 1, guideJustPlaced: false });
  },

  stopGuide: () => {
    sound.click();
    set({ guideActive: false, guideStepIdx: 0, guideJustPlaced: false, guideCompleted: false });
  },

  selectNode: (id) =>
    set((s) => ({
      selectedNodeId: id,
      selectedEdgeId: id ? null : s.selectedEdgeId,
      rightTab: id ? 'inspector' : s.rightTab,
      rightOpen: id ? true : s.rightOpen,
    })),

  selectEdge: (id) => set({ selectedEdgeId: id, selectedNodeId: id ? null : get().selectedNodeId }),

  setRunning: (running) => {
    sound.click();
    set({ running, replayIndex: running ? null : get().replayIndex });
  },

  setSpeed: (speed) => set({ speed }),
  setReplayIndex: (index) => set({ replayIndex: index, running: index === null ? get().running : false }),

  loadScenario: (id, customNodes, customEdges) => {
    const sc = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
    sound.click();
    const rawNodes = customNodes ? cloneNodes(customNodes) : cloneNodes(sc.nodes);
    const rawEdges = customEdges ? cloneEdges(customEdges) : cloneEdges(sc.edges);
    const laidOut = customNodes ? rawNodes : autoLayoutNodes(rawNodes, rawEdges);
    set((s) => ({
      activeScenarioId: sc.id,
      nodes: laidOut,
      edges: rawEdges,
      selectedNodeId: null,
      selectedEdgeId: null,
      linkMode: false,
      linkSourceId: null,
      history: [],
      replayIndex: null,
      running: true,
      challengeRunning: false,
      challengeAutoEventFired: false,
      challengeStats: emptyChallengeStats(),
      challengeResult: null,
      traceActive: false,
      tracePath: [],
      traceStepIdx: 0,
      guideActive: false,
      guideStepIdx: 0,
      guideJustPlaced: false,
      guideCompleted: false,
      incidentHealthySec: 0,
      incidentResolved: false,
      topologyVersion: s.topologyVersion + 1,
      resetCounter: s.resetCounter + 1,
      fitCounter: s.fitCounter + 1,
    }));
    get().showToast(`Loaded ${sc.name}`, 'ok');
  },

  resetScenario: () => {
    const sc = SCENARIOS.find((s) => s.id === get().activeScenarioId) ?? SCENARIOS[0];
    get().loadScenario(sc.id);
  },

  addNode: (kind, x, y) => {
    const s = get();
    const id = `${kind}-${Date.now().toString(36).slice(-3)}${nodeSeq++}`;
    const def = NODE_CATALOG[kind];
    const newNode: SimNode = {
      id,
      kind,
      x: x ?? 0,
      y: y ?? 0,
      config: {
        ...def.defaults,
        label: `${def.shortName}-${String(nodeSeq).padStart(2, '0')}`,
      },
    };

    let nextNodes = [...s.nodes, newNode];
    let nextEdges = [...s.edges];
    let note = `Added ${def.name}`;

    // Explicit coordinates (e.g. from drag-drop or auto-fix) skip auto-splice
    if (x === undefined && y === undefined) {
      const selEdge = s.selectedEdgeId ? s.edges.find((e) => e.id === s.selectedEdgeId) : null;
      const selNode = s.selectedNodeId ? s.nodes.find((n) => n.id === s.selectedNodeId) : null;

      if (selEdge && kind !== 'traffic' && kind !== 'replica') {
        // Splice inline directly into selected link: source -> newNode -> target
        nextEdges = nextEdges
          .filter((e) => e.id !== selEdge.id)
          .concat([
            { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: selEdge.source, target: id, severed: false, latencyMs: 3 },
            { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: selEdge.target, severed: false, latencyMs: 3 },
          ]);
        note = `Inserted ${def.name} inline`;
      } else if (selNode) {
        if (kind === 'replica' && selNode.kind === 'database') {
          nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: selNode.id, target: id, severed: false, latencyMs: 5 });
          note = `Attached ${def.name} to ${selNode.config.label}`;
        } else if (kind !== 'traffic') {
          const outFromSel = s.edges.filter((e) => e.source === selNode.id);
          const spliceable = [
          'dns',
          'cdn',
          'apiGateway',
          'rateLimiter',
          'loadBalancer',
          'circuitBreaker',
          'cache',
          'queue',
          'worker',
        ].includes(kind);
          if (spliceable && outFromSel.length === 1) {
            const existing = outFromSel[0];
            nextEdges = nextEdges
              .filter((e) => e.id !== existing.id)
              .concat([
                { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: selNode.id, target: id, severed: false, latencyMs: 3 },
                { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: existing.target, severed: false, latencyMs: 3 },
              ]);
            note = `Spliced ${def.name} after ${selNode.config.label}`;
          } else {
            nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: selNode.id, target: id, severed: false, latencyMs: 3 });
            note = `Connected ${selNode.config.label} → ${def.name}`;
          }
        }
      } else {
        // Smart auto-wire when nothing is selected!
        const db = s.nodes.find((n) => n.kind === 'database');
        const traffic = s.nodes.find((n) => n.kind === 'traffic');
        const lb = s.nodes.find((n) => n.kind === 'loadBalancer');
        const app = s.nodes.find((n) => n.kind === 'appServer');

        if (kind === 'replica' && db) {
          nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: db.id, target: id, severed: false, latencyMs: 5 });
          note = `Attached Replica to ${db.config.label}`;
        } else if (kind === 'cache' && db) {
          const intoDb = s.edges.filter((e) => e.target === db.id);
          if (intoDb.length > 0) {
            nextEdges = nextEdges
              .filter((e) => e.target !== db.id)
              .concat(
                intoDb.map((e) => ({ ...e, target: id })),
                [{ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: db.id, severed: false, latencyMs: 3 }]
              );
            note = `Inserted Redis Cache before ${db.config.label}`;
          }
        } else if ((kind === 'dns' || kind === 'cdn' || kind === 'apiGateway' || kind === 'rateLimiter' || kind === 'loadBalancer') && traffic) {
          const fromTraffic = s.edges.filter((e) => e.source === traffic.id);
          if (fromTraffic.length === 1) {
            const first = fromTraffic[0];
            nextEdges = nextEdges
              .filter((e) => e.id !== first.id)
              .concat([
                { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: traffic.id, target: id, severed: false, latencyMs: 3 },
                { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: first.target, severed: false, latencyMs: 3 },
              ]);
            note = `Inserted ${def.name} after ${traffic.config.label}`;
          } else {
            nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: traffic.id, target: id, severed: false, latencyMs: 3 });
          }
        } else if (kind === 'worker' && app) {
          const queueNode = s.nodes.find((n) => n.kind === 'queue');
          if (queueNode) {
            nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: queueNode.id, target: id, severed: false, latencyMs: 3 });
            if (db) nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: db.id, severed: false, latencyMs: 3 });
            note = `Attached Worker Pool to ${queueNode.config.label}`;
          }
        } else if (kind === 'objectStorage' && app) {
          nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: app.id, target: id, severed: false, latencyMs: 4 });
          note = `Connected Object Storage to ${app.config.label}`;
        } else if (kind === 'queue' && app) {
          const intoApp = s.edges.filter((e) => e.target === app.id);
          if (intoApp.length > 0) {
            nextEdges = nextEdges
              .filter((e) => e.target !== app.id)
              .concat(
                intoApp.map((e) => ({ ...e, target: id })),
                [{ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: app.id, severed: false, latencyMs: 3 }]
              );
            note = `Buffered ${app.config.label} with Queue`;
          }
        } else if (kind === 'appServer' && lb) {
          nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: lb.id, target: id, severed: false, latencyMs: 2 });
          if (db) {
            const cache = s.nodes.find((n) => n.kind === 'cache');
            nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: cache ? cache.id : db.id, severed: false, latencyMs: 3 });
          }
          note = `Wired new API server into cluster`;
        } else if (kind === 'circuitBreaker' && app) {
          const outApp = s.edges.filter((e) => e.source === app.id);
          if (outApp.length === 1) {
            const ex = outApp[0];
            nextEdges = nextEdges
              .filter((e) => e.id !== ex.id)
              .concat([
                { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: app.id, target: id, severed: false, latencyMs: 2 },
                { id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: ex.target, severed: false, latencyMs: 2 },
              ]);
            note = `Protected downstream with Circuit Breaker`;
          }
        } else if (kind === 'traffic' && (lb || app)) {
          nextEdges.push({ id: `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`, source: id, target: (lb ?? app)!.id, severed: false, latencyMs: 3 });
        }
      }

      // Cleanly re-arrange every tier so nothing ever overlaps!
      nextNodes = autoLayoutNodes(nextNodes, nextEdges);
    }

    const placed = nextNodes.find((n) => n.id === id) ?? newNode;
    const scGuide = SCENARIOS.find((x) => x.id === s.activeScenarioId);
    const curGuideStep = scGuide?.guidedSteps?.[s.guideStepIdx];
    const matchedGuide = s.guideActive && curGuideStep?.targetKind === kind;
    sound.click();
    set((st) => ({
      nodes: nextNodes,
      edges: nextEdges,
      selectedNodeId: id,
      selectedEdgeId: null,
      rightTab: 'inspector',
      rightOpen: true,
      guideJustPlaced: matchedGuide ? true : st.guideJustPlaced,
      topologyVersion: st.topologyVersion + 1,
      fitCounter: x === undefined && y === undefined ? st.fitCounter + 1 : st.fitCounter,
    }));
    get().pushBurst(placed.x, placed.y, def.accent, 'shockwave');
    get().showToast(note, 'ok');
    return id;
  },

  updateNodeConfig: (id, patch) => {
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? { ...n, config: { ...n.config, ...patch } } : n)),
      topologyVersion: s.topologyVersion + 1,
    }));
  },

  setNodeVariant: (id, variantId) => {
    const node = get().nodes.find((n) => n.id === id);
    if (!node) return;
    const variants = getVariantsForKind(node.kind);
    const v = variants.find((x) => x.id === variantId);
    if (!v) return;
    const base = NODE_CATALOG[node.kind].defaults;
    sound.click();
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === id
          ? {
              ...n,
              config: {
                ...n.config,
                variantId: v.id,
                label: v.name,
                capacityRps: Math.round(base.capacityRps * v.capacityMult),
                baseLatencyMs: Math.max(2, base.baseLatencyMs + v.latencyDeltaMs),
                costPerMonth: Math.round(base.costPerMonth * v.costMult),
              },
            }
          : n
      ),
      topologyVersion: s.topologyVersion + 1,
    }));
    get().showToast(`Switched to ${v.name} (${v.classification})`, 'ok');
  },

  setTrafficRegion: (region) => {
    sound.click();
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.kind === 'traffic' ? { ...n, config: { ...n.config, region } } : n
      ),
      topologyVersion: s.topologyVersion + 1,
    }));
    const label = region === 'india-south' ? 'India-South' : region === 'eu-west' ? 'EU-West' : 'US-East';
    get().showToast(`User traffic moved to ${label}`, 'ok');
  },

  updateNodePosition: (id, x, y) => {
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
    }));
  },

  deleteNode: (id) => {
    const target = get().nodes.find((n) => n.id === id);
    if (!target) return;
    sound.impact();
    get().pushBurst(target.x + 96, target.y + 44, '#FF3B4E', 'shatter');
    set((s) => ({
      nodes: s.nodes.filter((n) => n.id !== id),
      edges: s.edges.filter((e) => e.source !== id && e.target !== id),
      selectedNodeId: s.selectedNodeId === id ? null : s.selectedNodeId,
      topologyVersion: s.topologyVersion + 1,
    }));
  },

  toggleKillNode: (id) => {
    const node = get().nodes.find((n) => n.id === id);
    if (!node) return;
    const nextKilled = !node.config.killed;
    if (nextKilled) {
      sound.impact();
      get().pushBurst(node.x + 96, node.y + 44, '#FF3B4E', 'shockwave');
      get().pushBurst(node.x + 96, node.y + 44, '#FF3B4E', 'shatter');
      set({ shockFlash: { id: burstSeq++, color: '#FF3B4E' } });
      get().showToast(`Killed ${node.config.label}`, 'crit');
    } else {
      sound.success();
      get().pushBurst(node.x + 96, node.y + 44, '#22E58B', 'shockwave');
      get().showToast(`Restored ${node.config.label}`, 'ok');
    }
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === id ? { ...n, config: { ...n.config, killed: nextKilled } } : n
      ),
      topologyVersion: s.topologyVersion + 1,
    }));
  },

  connectNodes: (source, target) => {
    if (source === target) return;
    const exists = get().edges.some((e) => e.source === source && e.target === target);
    if (exists) return;
    sound.click();
    const id = `e-${Date.now().toString(36).slice(-3)}${edgeSeq++}`;
    set((s) => ({
      edges: [...s.edges, { id, source, target, severed: false, latencyMs: 3 }],
      topologyVersion: s.topologyVersion + 1,
    }));
  },

  toggleSeverEdge: (id) => {
    const edge = get().edges.find((e) => e.id === id);
    if (!edge) return;
    const next = !edge.severed;
    if (next) sound.impact();
    else sound.click();
    const src = get().nodes.find((n) => n.id === edge.source);
    const tgt = get().nodes.find((n) => n.id === edge.target);
    if (src && tgt) {
      get().pushBurst((src.x + tgt.x) / 2 + 96, (src.y + tgt.y) / 2 + 44, next ? '#FF3B4E' : '#22E58B', 'shatter');
    }
    set((s) => ({
      edges: s.edges.map((e) => (e.id === id ? { ...e, severed: next } : e)),
      topologyVersion: s.topologyVersion + 1,
    }));
    get().showToast(next ? 'Network link severed' : 'Network link repaired', next ? 'crit' : 'ok');
  },

  deleteEdge: (id) => {
    sound.click();
    set((s) => ({
      edges: s.edges.filter((e) => e.id !== id),
      selectedEdgeId: s.selectedEdgeId === id ? null : s.selectedEdgeId,
      topologyVersion: s.topologyVersion + 1,
    }));
  },

  triggerSpike: (multiplier, durationSec = 16) => {
    sound.alert();
    const trafficNodes = get().nodes.filter((n) => n.kind === 'traffic');
    for (const tn of trafficNodes) {
      get().pushBurst(tn.x + 96, tn.y + 44, '#F5A524', 'shockwave');
    }
    set((s) => ({
      shockFlash: { id: burstSeq++, color: '#F5A524' },
      workerCmdQueue: [...s.workerCmdQueue, { type: 'spike', multiplier, durationSec }],
    }));
    get().showToast(`${multiplier}x Traffic Surge active`, 'warn');
  },

  resetSpike: () => {
    sound.click();
    set((s) => ({
      workerCmdQueue: [...s.workerCmdQueue, { type: 'resetSpike' }],
    }));
    get().showToast('Traffic normalized', 'ok');
  },

  flushCache: () => {
    sound.impact();
    const caches = get().nodes.filter((n) => n.kind === 'cache' || n.kind === 'cdn');
    for (const c of caches) {
      get().pushBurst(c.x + 96, c.y + 44, '#38BDF8', 'shockwave');
      get().pushBurst(c.x + 96, c.y + 44, '#38BDF8', 'shatter');
    }
    set((s) => ({
      shockFlash: { id: burstSeq++, color: '#38BDF8' },
      workerCmdQueue: [...s.workerCmdQueue, { type: 'flushCache', durationSec: 14 }],
    }));
    get().showToast('Cold cache flush triggered', 'warn');
  },

  applyFix: (action) => {
    const s = get();
    if (action.type === 'reviveNode') {
      s.toggleKillNode(action.nodeId);
      return;
    }
    if (action.type === 'disableRetry') {
      s.updateNodeConfig(action.nodeId, { retryEnabled: false });
      sound.success();
      s.showToast('Retry amplification disabled', 'ok');
      return;
    }
    if (action.type === 'scaleUp') {
      const node = s.nodes.find((n) => n.id === action.nodeId);
      if (node) {
        const nextInst = Math.min(node.config.maxInstances, node.config.instances + 2);
        s.updateNodeConfig(action.nodeId, { instances: nextInst, minInstances: Math.min(nextInst, node.config.minInstances) });
        sound.success();
        s.pushBurst(node.x + 96, node.y + 44, '#22E58B', 'shockwave');
        s.showToast(`Scaled ${node.config.label} to ${nextInst} instances`, 'ok');
      }
      return;
    }
    if (action.type === 'enableAutoScale') {
      s.updateNodeConfig(action.nodeId, { autoScale: true });
      s.showToast('Auto-scaling enabled', 'ok');
      return;
    }
    if (action.type === 'boostCapacity') {
      const node = s.nodes.find((n) => n.id === action.nodeId);
      if (node) {
        s.updateNodeConfig(action.nodeId, {
          capacityRps: Math.round(node.config.capacityRps * 1.45),
          drainRateRps: node.config.drainRateRps > 0 ? Math.round(node.config.drainRateRps * 1.5) : 0,
          costPerMonth: Math.round(node.config.costPerMonth * 1.25),
        });
        sound.success();
        s.pushBurst(node.x + 96, node.y + 44, '#22E58B', 'shockwave');
        s.showToast(`Upgraded ${node.config.label} capacity`, 'ok');
      }
      return;
    }
    if (action.type === 'addNode') {
      if (action.beforeNodeId) {
        const target = s.nodes.find((n) => n.id === action.beforeNodeId);
        if (!target) return;
        const incomingEdges = s.edges.filter((e) => e.target === target.id);
        const newId = s.addNode(action.kind, target.x - 240, target.y);
        set((st) => {
          const nextEdges = [
            ...st.edges.filter((e) => e.target !== target.id),
            ...incomingEdges.map((e) => ({ ...e, target: newId })),
            { id: `e-fix-${edgeSeq++}`, source: newId, target: target.id, severed: false, latencyMs: 3 },
          ];
          return {
            edges: nextEdges,
            nodes: autoLayoutNodes(st.nodes, nextEdges),
            topologyVersion: st.topologyVersion + 1,
            fitCounter: st.fitCounter + 1,
          };
        });
        s.showToast(`Inserted ${NODE_CATALOG[action.kind].name}`, 'ok');
      } else if (action.afterNodeId) {
        const src = s.nodes.find((n) => n.id === action.afterNodeId);
        if (!src) return;
        const newId = s.addNode(action.kind, src.x + 240, src.y);
        set((st) => {
          const nextEdges = [
            ...st.edges,
            { id: `e-fix-${edgeSeq++}`, source: src.id, target: newId, severed: false, latencyMs: 3 },
          ];
          return {
            edges: nextEdges,
            nodes: autoLayoutNodes(st.nodes, nextEdges),
            topologyVersion: st.topologyVersion + 1,
            fitCounter: st.fitCounter + 1,
          };
        });
        s.showToast(`Attached ${NODE_CATALOG[action.kind].name}`, 'ok');
      }
    }
  },

  startChallenge: () => {
    const sc = SCENARIOS.find((x) => x.id === get().activeScenarioId);
    if (!sc || !sc.isChallenge) return;
    sound.click();
    set((s) => ({
      challengeRunning: true,
      challengeAutoEventFired: false,
      challengeStats: emptyChallengeStats(),
      challengeResult: null,
      history: [],
      replayIndex: null,
      running: true,
      resetCounter: s.resetCounter + 1,
    }));
    get().showToast(`Challenge started — survive ${sc.durationSec}s`, 'warn');
  },

  clearChallengeResult: () => set({ challengeResult: null }),

  pushFrame: (frame) => {
    const s = get();
    const sample: HistorySample = {
      timeSec: frame.system.timeSec,
      incomingRps: frame.system.incomingRps,
      successfulRps: frame.system.successfulRps,
      droppedRps: frame.system.droppedRps,
      p99Ms: frame.system.p99Ms,
      errorRate: frame.system.errorRate,
      costPerMonth: frame.system.costPerMonth,
      frame,
    };
    const nextHistory = s.history.length >= 360 ? [...s.history.slice(1), sample] : [...s.history, sample];

    if (s.challengeRunning) {
      const sc = SCENARIOS.find((x) => x.id === s.activeScenarioId);
      if (sc) {
        // Trigger scripted scenario fault (e.g. cold cache flush or primary DB outage)
        let fired = s.challengeAutoEventFired;
        if (sc.autoEvent && !fired && frame.system.timeSec >= sc.autoEvent.atSec) {
          fired = true;
          if (sc.autoEvent.type === 'flushCache') get().flushCache();
          else if (sc.autoEvent.type === 'spike3x') get().triggerSpike(3, 14);
          else if (sc.autoEvent.type === 'killPrimary') {
            const dbNode = get().nodes.find((n) => n.kind === 'database' && !n.config.killed);
            if (dbNode) get().toggleKillNode(dbNode.id);
          }
        }

        const st = s.challengeStats;
        const nextStats = {
          samples: st.samples + 1,
          sumP99: st.sumP99 + frame.system.p99Ms,
          maxP99: Math.max(st.maxP99, frame.system.p99Ms),
          sumError: st.sumError + frame.system.errorRate,
          peakRps: Math.max(st.peakRps, frame.system.incomingRps),
          servedTotal: st.servedTotal + frame.system.successfulRps * 0.1,
          droppedTotal: st.droppedTotal + frame.system.droppedRps * 0.1,
        };

        if (frame.system.timeSec >= sc.durationSec) {
          const avgP99Ms = nextStats.sumP99 / Math.max(1, nextStats.samples);
          const avgErrorPct = (nextStats.sumError / Math.max(1, nextStats.samples)) * 100;
          const finalCost = frame.system.costPerMonth;
          const passedBudget = finalCost <= sc.budgetCap;
          const passedLatency = avgP99Ms <= sc.targetP99Ms;
          const passedError = avgErrorPct <= sc.targetErrorPct;

          let score = 0;
          score += passedError ? 45 : Math.max(0, 45 - (avgErrorPct - sc.targetErrorPct) * 6);
          score += passedLatency ? 35 : Math.max(0, 35 - (avgP99Ms - sc.targetP99Ms) / 28);
          score += passedBudget ? 20 : Math.max(0, 20 - (finalCost - sc.budgetCap) / 80);
          score = Math.round(Math.max(0, Math.min(100, score)));

          let grade: GradeRank = 'F';
          if (score >= 92 && passedBudget && passedLatency && passedError) grade = 'S';
          else if (score >= 82) grade = 'A';
          else if (score >= 68) grade = 'B';
          else if (score >= 50) grade = 'C';

          const result: ChallengeResult = {
            scenarioId: sc.id,
            scenarioName: sc.name,
            grade,
            score,
            avgP99Ms,
            maxP99Ms: nextStats.maxP99,
            avgErrorPct,
            peakRps: nextStats.peakRps,
            finalCost,
            budgetCap: sc.budgetCap,
            passedBudget,
            passedLatency,
            passedError,
            servedTotal: Math.round(nextStats.servedTotal),
            droppedTotal: Math.round(nextStats.droppedTotal),
          };
          if (grade === 'S' || grade === 'A') sound.success();
          else sound.alert();

          set({
            frame,
            history: nextHistory,
            challengeRunning: false,
            challengeAutoEventFired: fired,
            challengeStats: nextStats,
            challengeResult: result,
          });
          return;
        }

        set({
          frame,
          history: nextHistory,
          challengeAutoEventFired: fired,
          challengeStats: nextStats,
        });
        return;
      }
    }

    // Track live Incident Detective victory (5s sustained SLA)
    const scNow = SCENARIOS.find((x) => x.id === s.activeScenarioId);
    if (scNow?.isIncident && !s.incidentResolved) {
      const healthyNow =
        frame.system.errorRate * 100 <= scNow.targetErrorPct &&
        frame.system.p99Ms <= scNow.targetP99Ms;
      const nextHealthySec = healthyNow ? s.incidentHealthySec + 0.1 : 0;
      if (nextHealthySec >= 5.0) {
        sound.success();
        s.showToast('Incident resolved! Production SLA restored.', 'ok');
        set({
          frame,
          history: nextHistory,
          incidentHealthySec: 5.0,
          incidentResolved: true,
        });
        return;
      }
      set({ frame, history: nextHistory, incidentHealthySec: nextHealthySec });
      return;
    }

    set({ frame, history: nextHistory });
  },

  consumeWorkerCmds: () => {
    const q = get().workerCmdQueue;
    if (q.length > 0) set({ workerCmdQueue: [] });
    return q;
  },

  consumeBursts: () => {
    const b = get().pendingBursts;
    if (b.length > 0) set({ pendingBursts: [] });
    return b;
  },

  showToast: (message, tone = 'ok') => {
    const id = toastSeq++;
    set({ toast: { id, message, tone } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 2900);
  },

  pushBurst: (x, y, color, kind = 'shockwave') => {
    set((s) => ({
      pendingBursts: [...s.pendingBursts, { id: burstSeq++, x, y, color, kind }],
    }));
  },
}));
