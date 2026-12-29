import type { DiagnosisItem, SimEdge, SimNode, TelemetryFrame } from './types';

export function diagnoseSystem(
  nodes: SimNode[],
  edges: SimEdge[],
  frame: TelemetryFrame | null
): DiagnosisItem[] {
  if (!frame) return [];
  const items: DiagnosisItem[] = [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // 1. Dead nodes
  for (const n of nodes) {
    if (n.config.killed) {
      const m = frame.nodes[n.id];
      const hasFailover = n.kind === 'database' && m?.failedOver;
      items.push({
        id: `dead-${n.id}`,
        severity: hasFailover ? 'warn' : 'critical',
        title: `${n.config.label} offline`,
        summary: hasFailover
          ? 'Primary failed, read replica assumed standby routing with slight latency penalty.'
          : 'Traffic targeting this node is being dropped. Revive it or add a redundant path.',
        nodeId: n.id,
        fixLabel: 'Revive Node',
        fixAction: { type: 'reviveNode', nodeId: n.id },
      });
    }
  }

  // 2. Cold cache / thundering herd
  if (frame.system.cacheFlushRemainingSec > 0) {
    items.push({
      id: 'cache-flush',
      severity: 'warn',
      title: 'Thundering herd active',
      summary: `Cache hit rate collapsed for ${Math.ceil(frame.system.cacheFlushRemainingSec)}s. Uncached reads are slamming downstream storage.`,
    });
  }

  // 3. Retry storm check
  for (const n of nodes) {
    const m = frame.nodes[n.id];
    if (n.kind === 'appServer' && n.config.retryEnabled && m && m.errorRate > 0.08 && m.incomingRps > 1000) {
      items.push({
        id: `retry-${n.id}`,
        severity: 'critical',
        title: 'Retry storm amplifying load',
        summary: `${n.config.label} retries are multiplying failed traffic by ${n.config.retryMultiplier.toFixed(1)}x and starving recovery.`,
        nodeId: n.id,
        fixLabel: 'Disable Retries',
        fixAction: { type: 'disableRetry', nodeId: n.id },
      });
    }
  }

  // 4. Hot/saturated nodes
  const hotNodes = nodes
    .filter((n) => !n.config.killed && n.kind !== 'traffic')
    .map((n) => ({ node: n, metric: frame.nodes[n.id] }))
    .filter((x) => x.metric && x.metric.utilization > 0.88)
    .sort((a, b) => (b.metric?.utilization ?? 0) - (a.metric?.utilization ?? 0));

  for (const { node, metric } of hotNodes.slice(0, 3)) {
    const utilPct = Math.round(metric.utilization * 100);
    if (node.kind === 'database') {
      const hasCacheUpstream = edges.some(
        (e) => e.target === node.id && !e.severed && nodeMap.get(e.source)?.kind === 'cache'
      );
      const hasReplica = edges.some(
        (e) =>
          (e.source === node.id && nodeMap.get(e.target)?.kind === 'replica') ||
          (e.target === node.id && nodeMap.get(e.source)?.kind === 'replica')
      );
      items.push({
        id: `sat-${node.id}`,
        severity: metric.utilization > 1.05 ? 'critical' : 'warn',
        title: `${node.config.label} at ${utilPct}% capacity`,
        summary: !hasCacheUpstream
          ? 'No cache layer ahead of primary DB. Read requests are exhausting connection capacity.'
          : !hasReplica
            ? 'Single primary absorbing all load. Attach a read replica for horizontal relief and failover.'
            : 'Write/miss throughput exceeds primary capacity. Upgrade throughput tier or add buffering.',
        nodeId: node.id,
        fixLabel: !hasCacheUpstream ? 'Insert Redis' : !hasReplica ? 'Add Replica' : 'Upgrade DB',
        fixAction: !hasCacheUpstream
          ? { type: 'addNode', kind: 'cache', beforeNodeId: node.id }
          : !hasReplica
            ? { type: 'addNode', kind: 'replica', afterNodeId: node.id }
            : { type: 'boostCapacity', nodeId: node.id },
      });
    } else if (node.kind === 'appServer') {
      const canScale = node.config.instances < node.config.maxInstances;
      items.push({
        id: `sat-${node.id}`,
        severity: metric.utilization > 1.05 ? 'critical' : 'warn',
        title: `${node.config.label} saturated (${utilPct}%)`,
        summary: metric.scalingUp
          ? 'Auto-scaler is provisioning a new instance (boot-up lag in progress).'
          : canScale
            ? `Running ${metric.activeInstances} instance(s). Scale out or enable auto-scaling.`
            : 'At max instance cap. Raise ceiling or insert a queue upstream to absorb spikes.',
        nodeId: node.id,
        fixLabel: canScale ? 'Scale +2' : 'Add Queue',
        fixAction: canScale
          ? { type: 'scaleUp', nodeId: node.id }
          : { type: 'addNode', kind: 'queue', beforeNodeId: node.id },
      });
    } else if (node.kind === 'queue' && metric.queueRatio > 0.72) {
      items.push({
        id: `q-${node.id}`,
        severity: metric.queueRatio > 0.92 ? 'critical' : 'warn',
        title: `${node.config.label} backlog at ${Math.round(metric.queueRatio * 100)}%`,
        summary: 'Ingress exceeds consumer drain rate. Increase drain rate or scale downstream workers.',
        nodeId: node.id,
        fixLabel: 'Boost Drain',
        fixAction: { type: 'boostCapacity', nodeId: node.id },
      });
    } else if (metric.utilization > 1.0) {
      items.push({
        id: `sat-${node.id}`,
        severity: 'critical',
        title: `${node.config.label} bottleneck (${utilPct}%)`,
        summary: `Dropping ${Math.round(metric.droppedRps).toLocaleString()} rps. Increase node capacity.`,
        nodeId: node.id,
        fixLabel: 'Upgrade Tier',
        fixAction: { type: 'boostCapacity', nodeId: node.id },
      });
    }
  }

  // 5. Healthy summary if nothing wrong
  if (items.length === 0) {
    items.push({
      id: 'all-nominal',
      severity: 'info',
      title: 'All subsystems nominal',
      summary: `Serving ${Math.round(frame.system.successfulRps).toLocaleString()} rps at p99 ${Math.round(frame.system.p99Ms)}ms. Trigger a chaos fault to stress-test resilience.`,
    });
  }

  return items;
}
