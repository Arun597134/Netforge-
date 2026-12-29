import type {
  CircuitState,
  EdgeMetrics,
  IncidentEvent,
  NodeMetrics,
  RegionId,
  SimEdge,
  SimNode,
  TelemetryFrame,
} from './types';

export function getCrossRegionLatencyMs(a?: RegionId, b?: RegionId): number {
  const rA = a ?? 'us-east';
  const rB = b ?? 'us-east';
  if (rA === rB) return 0;
  if ((rA === 'us-east' && rB === 'india-south') || (rA === 'india-south' && rB === 'us-east')) {
    return 145;
  }
  if ((rA === 'eu-west' && rB === 'india-south') || (rA === 'india-south' && rB === 'eu-west')) {
    return 95;
  }
  return 72; // us-east <-> eu-west
}

interface InternalNodeState {
  queueDepth: number;
  activeInstances: number;
  scaleCooldownSec: number;
  scalingUpTimer: number;
  circuitState: CircuitState;
  circuitTimerSec: number;
  recentHeat: number;
  prevStatus: NodeMetrics['status'];
  wasKilled: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Smooth M/M/1-inspired queuing curve: flat until ~65%, climbs sharply near 100%, spikes under saturation
function queuingLatency(baseMs: number, util: number): number {
  if (util <= 0.55) {
    return baseMs * (1 + util * 0.18);
  }
  if (util <= 0.96) {
    const x = (util - 0.55) / 0.41;
    return baseMs * (1.1 + Math.pow(x, 2.3) * 3.8);
  }
  const over = util - 0.96;
  return baseMs * (4.9 + over * 18);
}

export class SimulationEngine {
  private nodes: SimNode[] = [];
  private edges: SimEdge[] = [];
  private state = new Map<string, InternalNodeState>();
  private events: IncidentEvent[] = [];
  private eventSeq = 0;
  private tickCount = 0;
  private timeSec = 0;
  private trafficMultiplier = 1;
  private spikeDecayTimer = 0;
  private cacheFlushRemainingSec = 0;
  private uptimeWindow: number[] = [];

  public setTopology(nodes: SimNode[], edges: SimEdge[], resetTime = false): void {
    this.nodes = nodes.map((n) => ({ ...n, config: { ...n.config } }));
    this.edges = edges.map((e) => ({ ...e }));

    const activeIds = new Set(nodes.map((n) => n.id));
    for (const id of Array.from(this.state.keys())) {
      if (!activeIds.has(id)) this.state.delete(id);
    }

    for (const n of this.nodes) {
      const existing = this.state.get(n.id);
      if (!existing) {
        this.state.set(n.id, {
          queueDepth: 0,
          activeInstances: n.config.instances,
          scaleCooldownSec: 0,
          scalingUpTimer: 0,
          circuitState: 'CLOSED',
          circuitTimerSec: 0,
          recentHeat: 0,
          prevStatus: n.config.killed ? 'dead' : 'nominal',
          wasKilled: n.config.killed,
        });
      } else {
        // Respect manual instance updates immediately if not actively scaling
        if (!n.config.autoScale) {
          existing.activeInstances = n.config.instances;
        } else {
          existing.activeInstances = clamp(
            Math.max(existing.activeInstances, n.config.minInstances),
            n.config.minInstances,
            n.config.maxInstances
          );
        }
        if (n.config.killed && !existing.wasKilled) {
          this.pushEvent('critical', `${n.config.label} terminated`, 'Manual fault injection severed node health.', n.id);
        } else if (!n.config.killed && existing.wasKilled) {
          this.pushEvent('recovery', `${n.config.label} restored`, 'Node rejoined active serving pool.', n.id);
        }
        existing.wasKilled = n.config.killed;
      }
    }

    if (resetTime) {
      this.tickCount = 0;
      this.timeSec = 0;
      this.trafficMultiplier = 1;
      this.spikeDecayTimer = 0;
      this.cacheFlushRemainingSec = 0;
      this.events = [];
      this.uptimeWindow = [];
      for (const st of this.state.values()) {
        st.queueDepth = 0;
        st.circuitState = 'CLOSED';
        st.circuitTimerSec = 0;
        st.scalingUpTimer = 0;
        st.recentHeat = 0;
      }
      this.pushEvent('info', 'Simulation initialized', 'Discrete-event engine streaming at 20 Hz.');
    }
  }

  public triggerSpike(multiplier: number, durationSec = 18): void {
    this.trafficMultiplier = Math.max(this.trafficMultiplier, multiplier);
    this.spikeDecayTimer = durationSec;
    this.pushEvent(
      'warn',
      `Traffic surge ${multiplier.toFixed(0)}x injected`,
      `Sustained load burst active for ${durationSec}s.`
    );
  }

  public resetSpike(): void {
    this.trafficMultiplier = 1;
    this.spikeDecayTimer = 0;
    this.pushEvent('info', 'Traffic normalized', 'Surge multiplier returned to 1.0x.');
  }

  public flushAllCaches(durationSec = 14): void {
    this.cacheFlushRemainingSec = durationSec;
    this.pushEvent(
      'critical',
      'Cold cache flush executed',
      'All edge/Redis hit rates dropped near zero. Thundering herd risk active.'
    );
  }

  private pushEvent(
    severity: IncidentEvent['severity'],
    title: string,
    detail: string,
    nodeId?: string
  ): void {
    this.eventSeq += 1;
    this.events.unshift({
      id: `ev-${this.eventSeq}`,
      timeSec: this.timeSec,
      severity,
      title,
      detail,
      nodeId,
    });
    if (this.events.length > 24) this.events.length = 24;
  }

  private computeSourceRps(node: SimNode): number {
    if (node.config.killed) return 0;
    const base = node.config.baseRps;
    const t = this.timeSec;
    let wave = 1;
    switch (node.config.pattern) {
      case 'steady':
        wave = 1 + Math.sin(t * 0.7) * 0.04;
        break;
      case 'wave':
        wave = 1 + Math.sin(t * 0.42) * 0.24 + Math.sin(t * 1.15) * 0.08;
        break;
      case 'spike': {
        const cycle = t % 22;
        wave = cycle > 6 && cycle < 13 ? 3.2 : 1 + Math.sin(t * 0.5) * 0.1;
        break;
      }
      case 'tatkal': {
        // Dramatic ramp into massive sustained Tatkal peak
        if (t < 4) wave = 0.28;
        else if (t < 9) wave = 0.28 + ((t - 4) / 5) * 2.9;
        else if (t < 28) wave = 3.15 + Math.sin(t * 1.8) * 0.28;
        else wave = 1.65 + Math.sin(t * 0.8) * 0.22;
        break;
      }
      case 'tsunami': {
        const cycle = t % 26;
        wave = cycle > 4 && cycle < 18 ? 4.4 : 0.8;
        break;
      }
    }
    const jitter = 0.97 + Math.sin(t * 5.7 + node.x * 0.01) * 0.03;
    return Math.max(0, base * wave * this.trafficMultiplier * jitter);
  }

  public step(dtSec = 0.1): TelemetryFrame {
    this.tickCount += 1;
    this.timeSec += dtSec;

    if (this.spikeDecayTimer > 0) {
      this.spikeDecayTimer = Math.max(0, this.spikeDecayTimer - dtSec);
      if (this.spikeDecayTimer === 0 && this.trafficMultiplier > 1) {
        this.trafficMultiplier = Math.max(1, this.trafficMultiplier - dtSec * 3.5);
        this.pushEvent('info', 'Traffic burst subsided', 'Ingress returning to baseline profile.');
      }
    } else if (this.trafficMultiplier > 1) {
      this.trafficMultiplier = Math.max(1, this.trafficMultiplier - dtSec * 2.5);
    }

    if (this.cacheFlushRemainingSec > 0) {
      this.cacheFlushRemainingSec = Math.max(0, this.cacheFlushRemainingSec - dtSec);
      if (this.cacheFlushRemainingSec === 0) {
        this.pushEvent('recovery', 'Caches warmed', 'Hit rates recovered to configured targets.');
      }
    }

    const nodeMap = new Map(this.nodes.map((n) => [n.id, n]));
    const outEdges = new Map<string, SimEdge[]>();
    const inEdges = new Map<string, SimEdge[]>();
    for (const n of this.nodes) {
      outEdges.set(n.id, []);
      inEdges.set(n.id, []);
    }
    for (const e of this.edges) {
      if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue;
      outEdges.get(e.source)!.push(e);
      inEdges.get(e.target)!.push(e);
    }

    // Build topological order (Kahn's algorithm; gracefully appends any cyclic leftovers)
    const inDeg = new Map<string, number>();
    for (const n of this.nodes) inDeg.set(n.id, 0);
    for (const e of this.edges) {
      if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
        inDeg.set(e.target, (inDeg.get(e.target) ?? 0) + 1);
      }
    }
    const queueOrder: string[] = [];
    for (const n of this.nodes) {
      if ((inDeg.get(n.id) ?? 0) === 0) queueOrder.push(n.id);
    }
    const topo: string[] = [];
    const seen = new Set<string>();
    while (queueOrder.length > 0) {
      const id = queueOrder.shift()!;
      if (seen.has(id)) continue;
      seen.add(id);
      topo.push(id);
      for (const e of outEdges.get(id) ?? []) {
        const d = (inDeg.get(e.target) ?? 1) - 1;
        inDeg.set(e.target, d);
        if (d <= 0) queueOrder.push(e.target);
      }
    }
    for (const n of this.nodes) {
      if (!seen.has(n.id)) topo.push(n.id);
    }

    // Accumulators for incoming RPS per node
    const incoming = new Map<string, number>();
    const incomingReadShare = new Map<string, number>();
    const nodeMetrics: Record<string, NodeMetrics> = {};
    const edgeMetrics: Record<string, EdgeMetrics> = {};

    let totalIncomingRps = 0;
    let totalDroppedRps = 0;
    let totalRateLimitedRps = 0;
    let totalCacheHitRps = 0;
    let totalQueueDepth = 0;
    let totalCost = 0;

    // Seed traffic sources
    for (const n of this.nodes) {
      if (n.kind === 'traffic') {
        const rps = this.computeSourceRps(n);
        incoming.set(n.id, rps);
        incomingReadShare.set(n.id, n.config.readRatio);
        totalIncomingRps += rps;
      } else {
        incoming.set(n.id, 0);
        incomingReadShare.set(n.id, 0.78);
      }
    }

    // Forward pass across topology
    for (const id of topo) {
      const node = nodeMap.get(id)!;
      const st = this.state.get(id)!;
      const inRps = incoming.get(id) ?? 0;
      const readRatio = clamp(incomingReadShare.get(id) ?? 0.78, 0, 1);

      const activeOuts = (outEdges.get(id) ?? []).filter((e) => !e.severed);
      const effectiveInstances = node.kind === 'appServer' ? st.activeInstances : node.config.instances;
      const unitCapacity = Math.max(100, node.config.capacityRps);
      const totalCapacity = node.kind === 'appServer' ? unitCapacity * effectiveInstances : unitCapacity * Math.max(1, node.config.instances);

      const cost =
        node.kind === 'appServer'
          ? node.config.costPerMonth * effectiveInstances
          : node.config.costPerMonth * Math.max(1, node.config.instances);
      totalCost += cost;

      let processedRps = 0;
      let droppedRps = 0;
      let rateLimitedRps = 0;
      let cacheHitRps = 0;
      let forwardRps = 0;
      let asyncRps = 0;
      let util = 0;
      let latencyMs = node.config.baseLatencyMs + node.config.injectedLatencyMs;
      let effectiveHitRate = 0;
      let failedOver = false;
      let scalingUp = st.scalingUpTimer > 0;

      // Primary DB checks if any connected replica can absorb failover
      const connectedReplicas = activeOuts
        .map((e) => nodeMap.get(e.target))
        .filter((t): t is SimNode => !!t && t.kind === 'replica' && !t.config.killed);

      if (node.config.killed) {
        if (node.kind === 'database' && connectedReplicas.length > 0) {
          // Automatic failover to standby replica(s) with failover overhead
          failedOver = true;
          forwardRps = inRps;
          processedRps = 0;
          latencyMs = 42 + node.config.injectedLatencyMs;
        } else {
          droppedRps = inRps;
          util = 0;
          latencyMs = 0;
        }
      } else {
        // Compute utilization & node-specific mechanics
        switch (node.kind) {
          case 'traffic': {
            processedRps = inRps;
            forwardRps = inRps;
            util = inRps / Math.max(1, node.config.baseRps * 3.5);
            latencyMs = node.config.baseLatencyMs;
            break;
          }
          case 'dns': {
            // Fast edge name resolution + health-aware routing
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.05);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = accepted;
            latencyMs = queuingLatency(node.config.baseLatencyMs, Math.min(util, 0.9)) + node.config.injectedLatencyMs;
            break;
          }
          case 'waf': {
            // Web Application Firewall: inspects payloads & blocks ~6% malicious bot traffic cleanly
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.04);
            const blockedBots = accepted * 0.06;
            rateLimitedRps = blockedBots;
            totalRateLimitedRps += blockedBots;
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted - blockedBots;
            forwardRps = processedRps;
            latencyMs = queuingLatency(node.config.baseLatencyMs, Math.min(util, 0.92)) + node.config.injectedLatencyMs;
            break;
          }
          case 'apiGateway': {
            // Auth, SSL termination, and request routing
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.02);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = accepted;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'rateLimiter': {
            util = inRps / totalCapacity;
            if (inRps > totalCapacity) {
              processedRps = totalCapacity;
              rateLimitedRps = inRps - totalCapacity;
              forwardRps = totalCapacity;
              totalRateLimitedRps += rateLimitedRps;
            } else {
              processedRps = inRps;
              forwardRps = inRps;
            }
            latencyMs = queuingLatency(node.config.baseLatencyMs, Math.min(util, 0.95)) + node.config.injectedLatencyMs;
            break;
          }
          case 'cdn':
          case 'cache': {
            const flushPenalty =
              this.cacheFlushRemainingSec > 0
                ? Math.min(1, this.cacheFlushRemainingSec / 4) * 0.92
                : 0;
            effectiveHitRate = clamp(node.config.hitRate * (1 - flushPenalty), 0.04, 0.96);
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.05);
            droppedRps = Math.max(0, inRps - accepted);
            cacheHitRps = accepted * readRatio * effectiveHitRate;
            forwardRps = Math.max(0, accepted - cacheHitRps);
            processedRps = accepted;
            totalCacheHitRps += cacheHitRps;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'queue': {
            const maxBuffer = Math.max(1000, node.config.bufferSize);
            const drainCap = Math.max(500, node.config.drainRateRps);
            const ingressRate = inRps;
            const nextDepth = st.queueDepth + (ingressRate - drainCap) * dtSec;
            if (nextDepth > maxBuffer) {
              droppedRps = (nextDepth - maxBuffer) / dtSec;
              st.queueDepth = maxBuffer;
            } else {
              st.queueDepth = Math.max(0, nextDepth);
            }
            const availableToDrain = Math.min(drainCap, ingressRate + st.queueDepth / dtSec);
            forwardRps = Math.max(0, availableToDrain - droppedRps * 0.0);
            forwardRps = Math.min(drainCap, ingressRate > drainCap || st.queueDepth > 50 ? drainCap : ingressRate);
            asyncRps = forwardRps;
            processedRps = Math.max(0, ingressRate - droppedRps);
            util = clamp(
              Math.max(ingressRate / Math.max(1, drainCap), st.queueDepth / maxBuffer),
              0,
              1.6
            );
            const queueWaitMs = (st.queueDepth / Math.max(1, drainCap)) * 220;
            latencyMs = node.config.baseLatencyMs + queueWaitMs + node.config.injectedLatencyMs;
            totalQueueDepth += st.queueDepth;
            break;
          }
          case 'circuitBreaker': {
            // Check downstream health
            const downstreamAnyDead =
              activeOuts.length > 0 &&
              activeOuts.every((e) => {
                const t = nodeMap.get(e.target);
                return !t || t.config.killed;
              });
            util = inRps / totalCapacity;
            if (st.circuitState === 'CLOSED') {
              if (downstreamAnyDead && inRps > 200) {
                st.circuitState = 'OPEN';
                st.circuitTimerSec = 5;
                this.pushEvent('warn', `${node.config.label} tripped OPEN`, 'Downstream unreachable; shedding traffic to avoid cascade.', node.id);
              }
            } else if (st.circuitState === 'OPEN') {
              st.circuitTimerSec -= dtSec;
              if (st.circuitTimerSec <= 0) {
                st.circuitState = 'HALF_OPEN';
                st.circuitTimerSec = 2.5;
              }
            } else if (st.circuitState === 'HALF_OPEN') {
              st.circuitTimerSec -= dtSec;
              if (!downstreamAnyDead) {
                st.circuitState = 'CLOSED';
                this.pushEvent('recovery', `${node.config.label} CLOSED`, 'Downstream recovered; resuming normal traffic.', node.id);
              } else if (st.circuitTimerSec <= 0) {
                st.circuitState = 'OPEN';
                st.circuitTimerSec = 4;
              }
            }

            if (st.circuitState === 'OPEN') {
              droppedRps = inRps;
              forwardRps = 0;
              processedRps = 0;
              latencyMs = 2;
            } else if (st.circuitState === 'HALF_OPEN') {
              forwardRps = inRps * 0.2;
              droppedRps = inRps * 0.8;
              processedRps = forwardRps;
              latencyMs = node.config.baseLatencyMs + 10;
            } else {
              const accepted = Math.min(inRps, totalCapacity);
              droppedRps = Math.max(0, inRps - accepted);
              forwardRps = accepted;
              processedRps = accepted;
              latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            }
            break;
          }
          case 'appServer': {
            // Optional retry amplification when overloaded
            const baseUtil = inRps / totalCapacity;
            const retryBoost =
              node.config.retryEnabled && baseUtil > 0.92
                ? 1 + (node.config.retryMultiplier - 1) * clamp((baseUtil - 0.92) / 0.5, 0, 1)
                : 1;
            const effectiveLoad = inRps * retryBoost;
            util = effectiveLoad / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.02);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = accepted * (node.config.retryEnabled && util > 1 ? 1.15 : 1);
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;

            // Real auto-scaler with boot-up lag
            if (node.config.autoScale) {
              if (st.scaleCooldownSec > 0) st.scaleCooldownSec -= dtSec;
              if (st.scalingUpTimer > 0) {
                st.scalingUpTimer -= dtSec;
                scalingUp = true;
                if (st.scalingUpTimer <= 0 && st.activeInstances < node.config.maxInstances) {
                  st.activeInstances += 1;
                  st.scaleCooldownSec = 3.5;
                  this.pushEvent(
                    'info',
                    `${node.config.label} scaled to ${st.activeInstances}`,
                    'Auto-scaler provisioned additional compute instance.',
                    node.id
                  );
                }
              } else if (util > 0.78 && st.activeInstances < node.config.maxInstances && st.scaleCooldownSec <= 0) {
                st.scalingUpTimer = 4.2; // realistic boot lag!
                scalingUp = true;
              } else if (util < 0.34 && st.activeInstances > node.config.minInstances && st.scaleCooldownSec <= 0) {
                st.activeInstances -= 1;
                st.scaleCooldownSec = 6;
              }
            }
            break;
          }
          case 'loadBalancer': {
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.04);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = accepted;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'database': {
            // If connected to replicas, offload a portion of reads cleanly
            const replicaReadOffload =
              connectedReplicas.length > 0 ? clamp(readRatio * 0.62, 0, 0.72) : 0;
            const primaryLoad = inRps * (1 - replicaReadOffload);
            util = primaryLoad / totalCapacity;
            const acceptedPrimary = Math.min(primaryLoad, totalCapacity * 1.02);
            droppedRps = Math.max(0, primaryLoad - acceptedPrimary);
            processedRps = acceptedPrimary;
            forwardRps = inRps * replicaReadOffload; // forwarded to replicas
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'replica': {
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.02);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = 0;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'worker': {
            // Consumes async jobs from queues and writes cleanly downstream
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.04);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = activeOuts.length > 0 ? accepted : 0;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'objectStorage': {
            // High-throughput terminal blob/media store (S3-style)
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.05);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = 0;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'search': {
            // Inverted-index search engine (Elasticsearch / Algolia): fast search reads
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.03);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = activeOuts.length > 0 ? accepted * 0.2 : 0;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'pubsub': {
            // Event fan-out bus: broadcasts events downstream to all connected subscribers
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.04);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            asyncRps = accepted;
            forwardRps = accepted;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
          case 'shard': {
            // Horizontally partitioned database cluster (high write & read scale)
            util = inRps / totalCapacity;
            const accepted = Math.min(inRps, totalCapacity * 1.03);
            droppedRps = Math.max(0, inRps - accepted);
            processedRps = accepted;
            forwardRps = 0;
            latencyMs = queuingLatency(node.config.baseLatencyMs, util) + node.config.injectedLatencyMs;
            break;
          }
        }
      }

      // If node has outgoing edges that are ALL severed (and it isn't a terminal storage node), count dropped
      const allOuts = outEdges.get(id) ?? [];
      if (
        node.kind !== 'database' &&
        node.kind !== 'shard' &&
        node.kind !== 'replica' &&
        node.kind !== 'objectStorage' &&
        allOuts.length > 0 &&
        activeOuts.length === 0 &&
        forwardRps > 0
      ) {
        droppedRps += forwardRps;
        forwardRps = 0;
      }

      // Distribute forward RPS along active outgoing edges
      if (activeOuts.length > 0 && forwardRps > 0) {
        let targets = activeOuts;
        if (node.kind === 'database' && !failedOver) {
          // Only offload to replicas
          targets = activeOuts.filter((e) => nodeMap.get(e.target)?.kind === 'replica');
        }
        if (targets.length > 0) {
          const weights = targets.map((e) => {
            const t = nodeMap.get(e.target);
            if (!t || t.config.killed) return 0.12; // dead targets still receive slight failed traffic unless LB
            if (node.kind === 'loadBalancer') {
              const tSt = this.state.get(t.id);
              const cap = t.kind === 'appServer' ? t.config.capacityRps * (tSt?.activeInstances ?? t.config.instances) : t.config.capacityRps;
              return node.config.lbStrategy === 'leastLoad'
                ? Math.max(0.2, cap / (1 + (tSt?.recentHeat ?? 0) * 1.5))
                : Math.max(0.2, cap);
            }
            return 1;
          });
          const wSum = weights.reduce((a, b) => a + b, 0) || 1;
          targets.forEach((edge, idx) => {
            const share = forwardRps * (weights[idx] / wSum);
            const targetNode = nodeMap.get(edge.target);
            const targetDead = !!targetNode?.config.killed;
            incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + share);
            incomingReadShare.set(edge.target, readRatio);

            const edgeErr = targetDead ? share : share * clamp(droppedRps / Math.max(1, inRps), 0, 1);
            const edgeCache = node.kind === 'cache' || node.kind === 'cdn' ? cacheHitRps / targets.length : 0;
            const edgeAsync = asyncRps > 0 ? share : 0;
            const edgeOk = Math.max(0, share - edgeErr - edgeAsync);
            const crossMs = getCrossRegionLatencyMs(node.config.region, targetNode?.config.region);
            edgeMetrics[edge.id] = {
              id: edge.id,
              rps: share,
              okRps: edgeOk,
              cacheHitRps: edgeCache,
              asyncRps: edgeAsync,
              errorRps: edgeErr,
              utilization: clamp(util, 0, 1.5),
              latencyMs: edge.latencyMs + crossMs + latencyMs * 0.25,
              crossRegionMs: crossMs,
              severed: false,
            };
          });
        }
      }

      // Ensure severed or unused edges have metrics
      for (const e of allOuts) {
        if (!edgeMetrics[e.id]) {
          edgeMetrics[e.id] = {
            id: e.id,
            rps: 0,
            okRps: 0,
            cacheHitRps: 0,
            asyncRps: 0,
            errorRps: 0,
            utilization: 0,
            latencyMs: e.latencyMs,
            severed: e.severed,
          };
        }
      }

      totalDroppedRps += droppedRps;

      const errRate = inRps > 1 ? clamp((droppedRps + (node.config.killed && !failedOver ? inRps : 0)) / Math.max(1, inRps), 0, 1) : 0;
      const status: NodeMetrics['status'] = node.config.killed
        ? 'dead'
        : util > 0.98 || errRate > 0.06 || st.circuitState === 'OPEN'
          ? 'critical'
          : util > 0.72 || errRate > 0.015
            ? 'elevated'
            : 'nominal';

      if (status === 'critical' && st.prevStatus !== 'critical') {
        this.pushEvent(
          'critical',
          `${node.config.label} saturated`,
          `Utilization reached ${Math.round(util * 100)}%, dropping ${Math.round(droppedRps).toLocaleString()} rps.`,
          node.id
        );
      } else if (status === 'nominal' && st.prevStatus === 'critical' && !node.config.killed) {
        this.pushEvent('recovery', `${node.config.label} stabilized`, 'Throughput returned inside safe bounds.', node.id);
      }
      st.prevStatus = status;

      const targetHeat = node.config.killed ? 1 : clamp((util - 0.35) / 0.8, 0, 1);
      st.recentHeat = st.recentHeat + (targetHeat - st.recentHeat) * 0.14;

      nodeMetrics[id] = {
        id,
        incomingRps: inRps,
        processedRps,
        droppedRps,
        rateLimitedRps,
        cacheHitRps,
        utilization: util,
        latencyMs,
        errorRate: errRate,
        queueDepth: st.queueDepth,
        queueRatio: node.kind === 'queue' ? clamp(st.queueDepth / Math.max(1, node.config.bufferSize), 0, 1) : 0,
        activeInstances: effectiveInstances,
        scalingUp,
        effectiveHitRate,
        circuitState: st.circuitState,
        status,
        failedOver,
        costPerMonth: cost,
        recentHeat: st.recentHeat,
      };
    }

    // Aggregate realistic end-to-end latency percentiles (including cross-ocean fiber hops!)
    const avgPathLatency = this.estimateEndToEndLatency(nodeMap, nodeMetrics, edgeMetrics);
    const globalErrRate =
      totalIncomingRps > 1
        ? clamp(totalDroppedRps / Math.max(1, totalIncomingRps), 0, 1)
        : 0;
    const successfulRps = Math.max(0, totalIncomingRps - totalDroppedRps - totalRateLimitedRps);
    const p50Ms = avgPathLatency * 0.78;
    const p95Ms = avgPathLatency * (1.35 + globalErrRate * 2.2);
    const p99Ms = avgPathLatency * (1.75 + globalErrRate * 4.5 + (this.cacheFlushRemainingSec > 0 ? 0.55 : 0));

    const instantUptime = totalIncomingRps > 1 ? clamp((1 - globalErrRate) * 100, 0, 100) : 100;
    this.uptimeWindow.push(instantUptime);
    if (this.uptimeWindow.length > 160) this.uptimeWindow.shift();
    const uptimePct = this.uptimeWindow.reduce((a, b) => a + b, 0) / this.uptimeWindow.length;

    let deadNodes = 0;
    let healthyNodes = 0;
    for (const m of Object.values(nodeMetrics)) {
      if (m.status === 'dead') deadNodes++;
      if (m.status === 'nominal') healthyNodes++;
    }

    const cacheHitPct = totalIncomingRps > 1 ? clamp((totalCacheHitRps / totalIncomingRps) * 100, 0, 99) : 0;

    return {
      system: {
        timeSec: this.timeSec,
        tick: this.tickCount,
        incomingRps: totalIncomingRps,
        successfulRps,
        droppedRps: totalDroppedRps,
        rateLimitedRps: totalRateLimitedRps,
        errorRate: globalErrRate,
        p50Ms,
        p95Ms,
        p99Ms,
        uptimePct,
        costPerMonth: totalCost,
        cacheHitPct,
        totalQueueDepth,
        activeNodes: this.nodes.length - deadNodes,
        deadNodes,
        healthyNodes,
        trafficMultiplier: this.trafficMultiplier,
        cacheFlushRemainingSec: this.cacheFlushRemainingSec,
      },
      nodes: nodeMetrics,
      edges: edgeMetrics,
      events: this.events.slice(0, 18),
    };
  }

  private estimateEndToEndLatency(
    nodeMap: Map<string, SimNode>,
    metrics: Record<string, NodeMetrics>,
    edgeMetrics: Record<string, EdgeMetrics>
  ): number {
    let weightedSum = 0;
    let weightTotal = 0;
    for (const n of this.nodes) {
      if (n.kind === 'traffic') continue;
      const m = metrics[n.id];
      if (!m || m.incomingRps < 20) continue;
      const w = m.incomingRps * (n.kind === 'database' ? 1.1 : n.kind === 'appServer' ? 1.0 : 0.7);
      weightedSum += Math.min(m.latencyMs, 4200) * w;
      weightTotal += w;
    }
    let crossPenalty = 0;
    let crossWeight = 0;
    for (const em of Object.values(edgeMetrics)) {
      if (em.severed || em.rps < 20 || !em.crossRegionMs) continue;
      crossPenalty += em.crossRegionMs * em.rps;
      crossWeight += em.rps;
    }
    const avgCrossMs = crossWeight > 0 ? crossPenalty / crossWeight : 0;
    if (weightTotal === 0) return 18 + avgCrossMs;
    return clamp((weightedSum / weightTotal) * 2.15 + avgCrossMs, 8, 6500);
  }
}
