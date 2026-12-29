export type InfraNodeKind =
  | 'traffic'
  | 'dns'
  | 'waf'
  | 'cdn'
  | 'apiGateway'
  | 'rateLimiter'
  | 'loadBalancer'
  | 'circuitBreaker'
  | 'appServer'
  | 'cache'
  | 'queue'
  | 'pubsub'
  | 'worker'
  | 'search'
  | 'database'
  | 'shard'
  | 'replica'
  | 'objectStorage';

export type TrafficPattern = 'steady' | 'wave' | 'spike' | 'tatkal' | 'tsunami';
export type LBStrategy = 'roundRobin' | 'leastLoad' | 'weighted';
export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';
export type RegionId = 'us-east' | 'eu-west' | 'india-south';

export interface InfraNodeConfig {
  label: string;
  variantId?: string;
  region?: RegionId;
  // Shared compute/capacity
  capacityRps: number;
  baseLatencyMs: number;
  costPerMonth: number;
  // Scaling (appServer, loadBalancer, etc.)
  instances: number;
  minInstances: number;
  maxInstances: number;
  autoScale: boolean;
  // Traffic source
  baseRps: number;
  pattern: TrafficPattern;
  readRatio: number; // 0..1 fraction of reads vs writes
  // Cache / CDN
  hitRate: number; // 0..1
  // Queue
  bufferSize: number; // max queued requests
  drainRateRps: number; // consumer outflow cap
  // Resilience
  retryEnabled: boolean;
  retryMultiplier: number;
  // LB
  lbStrategy: LBStrategy;
  // Failure injection
  killed: boolean;
  injectedLatencyMs: number;
}

export interface SimNode {
  id: string;
  kind: InfraNodeKind;
  x: number;
  y: number;
  config: InfraNodeConfig;
}

export interface SimEdge {
  id: string;
  source: string;
  target: string;
  severed: boolean;
  latencyMs: number;
}

export interface NodeMetrics {
  id: string;
  incomingRps: number;
  processedRps: number;
  droppedRps: number;
  rateLimitedRps: number;
  cacheHitRps: number;
  utilization: number; // 0..2+
  latencyMs: number;
  errorRate: number; // 0..1
  queueDepth: number; // 0..bufferSize
  queueRatio: number; // 0..1
  activeInstances: number;
  scalingUp: boolean;
  effectiveHitRate: number; // drops temporarily during cache flush
  circuitState: CircuitState;
  status: 'nominal' | 'elevated' | 'critical' | 'dead';
  failedOver: boolean;
  costPerMonth: number;
  recentHeat: number; // smoothed 0..1 for visual glow
}

export interface EdgeMetrics {
  id: string;
  rps: number;
  okRps: number;
  cacheHitRps: number;
  asyncRps: number;
  errorRps: number;
  utilization: number; // 0..1+
  latencyMs: number;
  crossRegionMs?: number;
  severed: boolean;
}

export interface SystemMetrics {
  timeSec: number;
  tick: number;
  incomingRps: number;
  successfulRps: number;
  droppedRps: number;
  rateLimitedRps: number;
  errorRate: number; // 0..1
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  uptimePct: number; // rolling
  costPerMonth: number;
  cacheHitPct: number;
  totalQueueDepth: number;
  activeNodes: number;
  deadNodes: number;
  healthyNodes: number;
  trafficMultiplier: number;
  cacheFlushRemainingSec: number;
}

export interface IncidentEvent {
  id: string;
  timeSec: number;
  severity: 'info' | 'warn' | 'critical' | 'recovery';
  title: string;
  detail: string;
  nodeId?: string;
}

export interface TelemetryFrame {
  system: SystemMetrics;
  nodes: Record<string, NodeMetrics>;
  edges: Record<string, EdgeMetrics>;
  events: IncidentEvent[];
}

export interface DiagnosisItem {
  id: string;
  severity: 'info' | 'warn' | 'critical';
  title: string;
  summary: string;
  nodeId?: string;
  fixLabel?: string;
  fixAction?:
    | { type: 'addNode'; kind: InfraNodeKind; afterNodeId?: string; beforeNodeId?: string }
    | { type: 'scaleUp'; nodeId: string }
    | { type: 'enableAutoScale'; nodeId: string }
    | { type: 'disableRetry'; nodeId: string }
    | { type: 'reviveNode'; nodeId: string }
    | { type: 'boostCapacity'; nodeId: string };
}

export interface GuidedStep {
  title: string;
  targetKind?: InfraNodeKind;
  instruction: string;
  explanation: string;
  realTimeExample: string;
}

export interface ScenarioSpec {
  id: string;
  name: string;
  tag: string;
  subtitle: string;
  description: string;
  learningGoal: string;
  whyItCrashes: string;
  whyWeSolveIt: string;
  hints: string[];
  guidedSteps?: GuidedStep[];
  isChallenge: boolean;
  isIncident?: boolean;
  incidentPrompt?: string;
  durationSec: number;
  budgetCap: number;
  targetP99Ms: number;
  targetErrorPct: number; // e.g. 1.0 means < 1%
  autoEvent?: {
    atSec: number;
    type: 'flushCache' | 'killPrimary' | 'spike3x';
    label: string;
  };
  nodes: SimNode[];
  edges: SimEdge[];
}

export type GradeRank = 'S' | 'A' | 'B' | 'C' | 'F';

export interface ChallengeResult {
  scenarioId: string;
  scenarioName: string;
  grade: GradeRank;
  score: number;
  avgP99Ms: number;
  maxP99Ms: number;
  avgErrorPct: number;
  peakRps: number;
  finalCost: number;
  budgetCap: number;
  passedBudget: boolean;
  passedLatency: boolean;
  passedError: boolean;
  servedTotal: number;
  droppedTotal: number;
}
