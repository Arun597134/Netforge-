import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { GitCompare, Play, Pause, RotateCcw, X, Trophy } from 'lucide-react';
import { SimulationEngine } from '../sim/engine';
import { NODE_CATALOG } from '../sim/catalog';
import type { InfraNodeKind, SimEdge, SimNode, TelemetryFrame } from '../sim/types';
import { useNetForgeStore } from '../store/useNetForgeStore';
import { Sparkline } from './Sparkline';

interface BattleMatchup {
  id: string;
  title: string;
  subtitle: string;
  labelA: string;
  labelB: string;
  buildA: () => { nodes: SimNode[]; edges: SimEdge[] };
  buildB: () => { nodes: SimNode[]; edges: SimEdge[] };
}

function mk(id: string, kind: InfraNodeKind, label: string, overrides = {}): SimNode {
  return {
    id,
    kind,
    x: 0,
    y: 0,
    config: { ...NODE_CATALOG[kind].defaults, label, ...overrides },
  };
}

const MATCHUPS: BattleMatchup[] = [
  {
    id: 'my-stage-vs-optimal',
    title: 'My Live Stage vs Optimal Reference',
    subtitle: 'Compare your current 3D architecture directly against a resilient reference cluster',
    labelA: 'A: Your Live 3D Stage',
    labelB: 'B: Optimal Reference Cluster',
    buildA: () => {
      const st = useNetForgeStore.getState();
      return {
        nodes: st.nodes.map((n) => ({ ...n, config: { ...n.config } })),
        edges: st.edges.map((e) => ({ ...e })),
      };
    },
    buildB: () => ({
      nodes: [
        mk('u', 'traffic', 'Users', { baseRps: 9500, pattern: 'tatkal', readRatio: 0.8 }),
        mk('cdn', 'cdn', 'Cloudflare CDN', { hitRate: 0.56 }),
        mk('lb', 'loadBalancer', 'HAProxy LB', { capacityRps: 85000 }),
        mk('a', 'appServer', '3x Go API', { instances: 3, capacityRps: 9075, baseLatencyMs: 16 }),
        mk('c', 'cache', 'Redis Cache', { hitRate: 0.86 }),
        mk('d', 'database', 'Postgres Primary'),
        mk('r', 'replica', 'Read Replica'),
      ],
      edges: [
        { id: '1', source: 'u', target: 'cdn', severed: false, latencyMs: 2 },
        { id: '2', source: 'cdn', target: 'lb', severed: false, latencyMs: 2 },
        { id: '3', source: 'lb', target: 'a', severed: false, latencyMs: 2 },
        { id: '4', source: 'a', target: 'c', severed: false, latencyMs: 2 },
        { id: '5', source: 'c', target: 'd', severed: false, latencyMs: 3 },
        { id: '6', source: 'd', target: 'r', severed: false, latencyMs: 4 },
      ],
    }),
  },
  {
    id: 'monolith-vs-scaled',
    title: 'Single Server vs Cached + Scaled',
    subtitle: '28k RPS Tatkal Spike under identical load',
    labelA: 'A: 1 Server + Postgres',
    labelB: 'B: LB + 3 API + Redis + DB',
    buildA: () => ({
      nodes: [
        mk('u', 'traffic', 'Users', { baseRps: 9000, pattern: 'tatkal' }),
        mk('a', 'appServer', 'Single API', { instances: 1, autoScale: false }),
        mk('d', 'database', 'Postgres'),
      ],
      edges: [
        { id: '1', source: 'u', target: 'a', severed: false, latencyMs: 3 },
        { id: '2', source: 'a', target: 'd', severed: false, latencyMs: 4 },
      ],
    }),
    buildB: () => ({
      nodes: [
        mk('u', 'traffic', 'Users', { baseRps: 9000, pattern: 'tatkal' }),
        mk('lb', 'loadBalancer', 'NGINX LB'),
        mk('a', 'appServer', '3x Go API', { instances: 3, capacityRps: 8500 }),
        mk('c', 'cache', 'Redis Cache', { hitRate: 0.85 }),
        mk('d', 'database', 'Postgres'),
      ],
      edges: [
        { id: '1', source: 'u', target: 'lb', severed: false, latencyMs: 2 },
        { id: '2', source: 'lb', target: 'a', severed: false, latencyMs: 2 },
        { id: '3', source: 'a', target: 'c', severed: false, latencyMs: 2 },
        { id: '4', source: 'c', target: 'd', severed: false, latencyMs: 3 },
      ],
    }),
  },
  {
    id: 'sql-vs-nosql',
    title: 'PostgreSQL (ACID) vs MongoDB (NoSQL)',
    subtitle: 'Write-heavy 18k RPS burst comparing throughput & cost',
    labelA: 'A: PostgreSQL Primary',
    labelB: 'B: MongoDB Document Store',
    buildA: () => ({
      nodes: [
        mk('u', 'traffic', 'Users', { baseRps: 11000, pattern: 'wave', readRatio: 0.4 }),
        mk('a', 'appServer', 'API Cluster', { instances: 3 }),
        mk('d', 'database', 'PostgreSQL', { capacityRps: 8500, baseLatencyMs: 18, costPerMonth: 380 }),
      ],
      edges: [
        { id: '1', source: 'u', target: 'a', severed: false, latencyMs: 3 },
        { id: '2', source: 'a', target: 'd', severed: false, latencyMs: 4 },
      ],
    }),
    buildB: () => ({
      nodes: [
        mk('u', 'traffic', 'Users', { baseRps: 11000, pattern: 'wave', readRatio: 0.4 }),
        mk('a', 'appServer', 'API Cluster', { instances: 3 }),
        mk('d', 'database', 'MongoDB', { capacityRps: 12325, baseLatencyMs: 14, costPerMonth: 342 }),
      ],
      edges: [
        { id: '1', source: 'u', target: 'a', severed: false, latencyMs: 3 },
        { id: '2', source: 'a', target: 'd', severed: false, latencyMs: 4 },
      ],
    }),
  },
  {
    id: 'direct-vs-queue',
    title: 'Direct Writes vs Kafka Queue Buffer',
    subtitle: 'Handling sudden 30k RPS NYE order bursts',
    labelA: 'A: Direct API → DB',
    labelB: 'B: API → Kafka Queue → Worker → DB',
    buildA: () => ({
      nodes: [
        mk('u', 'traffic', 'Orders', { baseRps: 9500, pattern: 'tatkal', readRatio: 0.3 }),
        mk('a', 'appServer', 'Order API', { instances: 3 }),
        mk('d', 'database', 'Orders DB'),
      ],
      edges: [
        { id: '1', source: 'u', target: 'a', severed: false, latencyMs: 3 },
        { id: '2', source: 'a', target: 'd', severed: false, latencyMs: 4 },
      ],
    }),
    buildB: () => ({
      nodes: [
        mk('u', 'traffic', 'Orders', { baseRps: 9500, pattern: 'tatkal', readRatio: 0.3 }),
        mk('a', 'appServer', 'Order API', { instances: 3 }),
        mk('q', 'queue', 'Apache Kafka', { bufferSize: 45000, drainRateRps: 9000 }),
        mk('w', 'worker', 'Worker Pool', { capacityRps: 16000 }),
        mk('d', 'database', 'Orders DB'),
      ],
      edges: [
        { id: '1', source: 'u', target: 'a', severed: false, latencyMs: 2 },
        { id: '2', source: 'a', target: 'q', severed: false, latencyMs: 2 },
        { id: '3', source: 'q', target: 'w', severed: false, latencyMs: 3 },
        { id: '4', source: 'w', target: 'd', severed: false, latencyMs: 4 },
      ],
    }),
  },
];

export const BattleModal: React.FC = () => {
  const open = useNetForgeStore((s) => s.battleOpen);
  const setBattleOpen = useNetForgeStore((s) => s.setBattleOpen);

  const [matchupIdx, setMatchupIdx] = useState(0);
  const [running, setRunning] = useState(true);
  const [frameA, setFrameA] = useState<TelemetryFrame | null>(null);
  const [frameB, setFrameB] = useState<TelemetryFrame | null>(null);
  const [p99HistA, setP99HistA] = useState<number[]>([]);
  const [p99HistB, setP99HistB] = useState<number[]>([]);

  const engARef = useRef(new SimulationEngine());
  const engBRef = useRef(new SimulationEngine());

  const matchup = MATCHUPS[matchupIdx];

  const initMatchup = (idx: number) => {
    const m = MATCHUPS[idx];
    const a = m.buildA();
    const b = m.buildB();
    engARef.current.setTopology(a.nodes, a.edges, true);
    engBRef.current.setTopology(b.nodes, b.edges, true);
    setP99HistA([]);
    setP99HistB([]);
    setFrameA(engARef.current.step(0.1));
    setFrameB(engBRef.current.step(0.1));
  };

  useEffect(() => {
    if (!open) return;
    initMatchup(matchupIdx);
  }, [open, matchupIdx]);

  useEffect(() => {
    if (!open || !running) return;
    const t = setInterval(() => {
      const fa = engARef.current.step(0.15);
      const fb = engBRef.current.step(0.15);
      setFrameA(fa);
      setFrameB(fb);
      setP99HistA((prev) => [...prev.slice(-59), fa.system.p99Ms]);
      setP99HistB((prev) => [...prev.slice(-59), fb.system.p99Ms]);
    }, 120);
    return () => clearInterval(t);
  }, [open, running]);

  if (!open) return null;

  const p99A = frameA?.system.p99Ms ?? 0;
  const p99B = frameB?.system.p99Ms ?? 0;
  const errA = (frameA?.system.errorRate ?? 0) * 100;
  const errB = (frameB?.system.errorRate ?? 0) * 100;
  const scoreA = errA * 10 + p99A * 0.05;
  const scoreB = errB * 10 + p99B * 0.05;
  const bWinning = scoreB <= scoreA;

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
        className="glass-panel w-full max-w-4xl rounded-[6px] p-5"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#2A2A27] pb-3.5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#C9B896]">
              <GitCompare className="h-3.5 w-3.5 text-[#DF643F]" />
              <span>A / B Architecture Arena</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-medium text-[#ECEAE4]">
              {matchup.title}
            </h2>
            <p className="text-[11.5px] text-[#8A877F]">{matchup.subtitle}</p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex h-8 items-center gap-1.5 rounded-[4px] border border-[#34332F] bg-[#201F1C] px-2.5 font-mono-num text-[10px] text-[#ECEAE4]"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => initMatchup(matchupIdx)}
              className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#34332F] bg-[#201F1C] text-[#9C9890] hover:text-[#ECEAE4]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setBattleOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-[4px] text-[#8A877F] hover:text-[#ECEAE4]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Matchup Switcher */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {MATCHUPS.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMatchupIdx(idx)}
              className={`rounded-[4px] border px-3 py-1.5 font-mono-num text-[10px] transition-colors ${
                idx === matchupIdx
                  ? 'border-[#C9B896] bg-[#C9B896]/15 text-[#ECEAE4]'
                  : 'border-[#2E2D29] bg-[#181816] text-[#8A877F] hover:text-[#ECEAE4]'
              }`}
            >
              {m.title}
            </button>
          ))}
        </div>

        {/* Dual Live Lanes */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <ArenaLane
            title={matchup.labelA}
            frame={frameA}
            p99History={p99HistA}
            accent="#DF643F"
            winner={!bWinning}
          />
          <ArenaLane
            title={matchup.labelB}
            frame={frameB}
            p99History={p99HistB}
            accent="#6BA38A"
            winner={bWinning}
          />
        </div>
      </motion.div>
    </motion.div>
  );
};

const ArenaLane: React.FC<{
  title: string;
  frame: TelemetryFrame | null;
  p99History: number[];
  accent: string;
  winner: boolean;
}> = ({ title, frame, p99History, accent, winner }) => {
  const sys = frame?.system;
  const errPct = (sys?.errorRate ?? 0) * 100;
  return (
    <div
      className="rounded-[5px] border bg-[#141412] p-4"
      style={{ borderColor: winner ? '#6BA38A' : '#2A2A27' }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[#ECEAE4]">{title}</span>
        {winner && (
          <span className="inline-flex items-center gap-1 rounded-[3px] bg-[#6BA38A]/18 px-2 py-0.5 font-mono-num text-[9px] uppercase text-[#6BA38A]">
            <Trophy className="h-3 w-3" />
            Leading
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 font-mono-num">
        <div>
          <div className="text-[8.5px] uppercase text-[#7A7770]">P99 Latency</div>
          <div className="text-[14px] font-semibold" style={{ color: (sys?.p99Ms ?? 0) > 260 ? '#DF643F' : '#ECEAE4' }}>
            {Math.round(sys?.p99Ms ?? 0)}ms
          </div>
        </div>
        <div>
          <div className="text-[8.5px] uppercase text-[#7A7770]">Error Rate</div>
          <div className="text-[14px] font-semibold" style={{ color: errPct > 1.5 ? '#DF643F' : '#6BA38A' }}>
            {errPct.toFixed(1)}%
          </div>
        </div>
        <div className="text-right">
          <div className="text-[8.5px] uppercase text-[#7A7770]">Cost</div>
          <div className="text-[14px] font-semibold text-[#C9B896]">
            ${Math.round(sys?.costPerMonth ?? 0)}/mo
          </div>
        </div>
      </div>

      <div className="mt-3 border-t border-[#2A2A27] pt-3">
        <Sparkline label="P99 Trace" values={p99History} color={accent} unit=" ms" height={54} />
      </div>
    </div>
  );
};
