import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Check, CheckCircle2, Clock, Copy, Play, X, XCircle } from 'lucide-react';
import { NODE_CATALOG } from '../sim/catalog';
import type { InfraNodeKind, SimEdge, SimNode } from '../sim/types';
import { useNetForgeStore } from '../store/useNetForgeStore';

export interface InterviewPrompt {
  id: string;
  title: string;
  company: string;
  brief: string;
  targetP99Ms: number;
  targetOkPct: number;
  budgetCap: number;
  durationSec: number;
  starterNodes: SimNode[];
  starterEdges: SimEdge[];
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

export const INTERVIEW_PROMPTS: InterviewPrompt[] = [
  {
    id: 'bms-seat-rush',
    title: 'Design BookMyShow Seat Locking',
    company: 'SDE-2 / Senior',
    brief: 'Handle 16k RPS flash-sale ticket rushes with Redis caching, rate limiting/queuing, and zero double-bookings.',
    targetP99Ms: 165,
    targetOkPct: 98.5,
    budgetCap: 2400,
    durationSec: 180,
    starterNodes: [
      mk('iv-u', 'traffic', 'Ticket Buyers', { baseRps: 9500, pattern: 'tatkal', readRatio: 0.72, region: 'india-south' }),
      mk('iv-a', 'appServer', 'Booking API', { instances: 1, autoScale: false }),
      mk('iv-db', 'database', 'Postgres Primary', { variantId: 'postgres' }),
    ],
    starterEdges: [
      { id: 'ive1', source: 'iv-u', target: 'iv-a', severed: false, latencyMs: 3 },
      { id: 'ive2', source: 'iv-a', target: 'iv-db', severed: false, latencyMs: 4 },
    ],
  },
  {
    id: 'whatsapp-chat',
    title: 'Design WhatsApp Group Messaging',
    company: 'Staff / Principal',
    brief: 'Sustain 14k write-heavy RPS with async event buffering (Kafka/PubSub) and high-throughput storage.',
    targetP99Ms: 145,
    targetOkPct: 99.0,
    budgetCap: 2600,
    durationSec: 180,
    starterNodes: [
      mk('iv-u', 'traffic', 'Chat Clients', { baseRps: 12000, pattern: 'wave', readRatio: 0.35 }),
      mk('iv-a', 'appServer', 'Socket API', { instances: 1, autoScale: false }),
      mk('iv-db', 'database', 'Primary DB', { variantId: 'postgres' }),
    ],
    starterEdges: [
      { id: 'ive1', source: 'iv-u', target: 'iv-a', severed: false, latencyMs: 3 },
      { id: 'ive2', source: 'iv-a', target: 'iv-db', severed: false, latencyMs: 4 },
    ],
  },
  {
    id: 'swiggy-tracking',
    title: 'Design Swiggy Live Order Tracking',
    company: 'SDE-2 / Backend',
    brief: 'Serve 15k RPS across India-South with low cross-region latency, read replicas, and edge caching.',
    targetP99Ms: 155,
    targetOkPct: 98.8,
    budgetCap: 2300,
    durationSec: 180,
    starterNodes: [
      mk('iv-u', 'traffic', 'Hungry Users', { baseRps: 11500, pattern: 'wave', readRatio: 0.8, region: 'india-south' }),
      mk('iv-a', 'appServer', 'Order API', { instances: 1, autoScale: false }),
      mk('iv-db', 'database', 'Orders DB', { variantId: 'postgres' }),
    ],
    starterEdges: [
      { id: 'ive1', source: 'iv-u', target: 'iv-a', severed: false, latencyMs: 3 },
      { id: 'ive2', source: 'iv-a', target: 'iv-db', severed: false, latencyMs: 4 },
    ],
  },
];

interface ReportCard {
  prompt: InterviewPrompt;
  grade: 'S' | 'A' | 'B' | 'C' | 'F';
  score: number;
  p99Ms: number;
  okPct: number;
  cost: number;
  hasEdgeOrLb: boolean;
  hasCacheOrQueue: boolean;
  noSpofApp: boolean;
  checks: Array<{ label: string; pass: boolean; detail: string }>;
}

export const InterviewModal: React.FC = () => {
  const open = useNetForgeStore((s) => s.interviewOpen);
  const setOpen = useNetForgeStore((s) => s.setInterviewOpen);
  const activePromptId = useNetForgeStore((s) => s.activeInterviewId);
  const startInterview = useNetForgeStore((s) => s.startInterview);
  const stopInterview = useNetForgeStore((s) => s.stopInterview);
  const nodes = useNetForgeStore((s) => s.nodes);
  const frame = useNetForgeStore((s) => s.frame);
  const showToast = useNetForgeStore((s) => s.showToast);

  const [selectedId, setSelectedId] = useState(INTERVIEW_PROMPTS[0].id);
  const [report, setReport] = useState<ReportCard | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (activePromptId) setSelectedId(activePromptId);
  }, [activePromptId]);

  if (!open) return null;

  const currentPrompt =
    INTERVIEW_PROMPTS.find((p) => p.id === (activePromptId || selectedId)) ?? INTERVIEW_PROMPTS[0];

  const handleStart = (prompt: InterviewPrompt) => {
    setReport(null);
    startInterview(prompt.id, prompt.starterNodes, prompt.starterEdges, prompt.durationSec);
    setOpen(false);
  };

  const handleGrade = () => {
    const sys = frame?.system;
    const p99Ms = Math.round(sys?.p99Ms ?? 999);
    const okPct = Number((100 - (sys?.errorRate ?? 1) * 100).toFixed(2));
    const cost = Math.round(sys?.costPerMonth ?? 0);

    const hasEdgeOrLb = nodes.some((n) =>
      ['loadBalancer', 'apiGateway', 'cdn', 'dns'].includes(n.kind)
    );
    const hasCacheOrQueue = nodes.some((n) =>
      ['cache', 'queue', 'pubsub', 'replica', 'shard'].includes(n.kind)
    );
    const noSpofApp = nodes.some(
      (n) => n.kind === 'appServer' && (n.config.instances >= 2 || n.config.autoScale)
    );

    const checks = [
      {
        label: `Tail Latency <= ${currentPrompt.targetP99Ms}ms`,
        pass: p99Ms <= currentPrompt.targetP99Ms,
        detail: `Measured ${p99Ms}ms`,
      },
      {
        label: `Availability >= ${currentPrompt.targetOkPct}%`,
        pass: okPct >= currentPrompt.targetOkPct,
        detail: `Measured ${okPct}%`,
      },
      {
        label: `Monthly Budget <= $${currentPrompt.budgetCap.toLocaleString()}`,
        pass: cost <= currentPrompt.budgetCap,
        detail: `Measured $${cost.toLocaleString()}/mo`,
      },
      {
        label: 'Resilience: LB/Gateway + Cache/Queue/Replica + Multi-Instance',
        pass: hasEdgeOrLb && hasCacheOrQueue && noSpofApp,
        detail: `${hasEdgeOrLb ? 'Edge/LB' : 'No LB'} · ${hasCacheOrQueue ? 'Cache/Async' : 'No Cache/Async'} · ${noSpofApp ? 'Scaled API' : 'Single API SPOF'}`,
      },
    ];

    const passed = checks.filter((c) => c.pass).length;
    const score = Math.round((passed / checks.length) * 100);
    const grade: ReportCard['grade'] =
      score === 100 ? 'S' : score >= 75 ? 'A' : score >= 50 ? 'B' : score >= 25 ? 'C' : 'F';

    setReport({
      prompt: currentPrompt,
      grade,
      score,
      p99Ms,
      okPct,
      cost,
      hasEdgeOrLb,
      hasCacheOrQueue,
      noSpofApp,
      checks,
    });
    stopInterview();
  };

  const handleCopyReport = async () => {
    if (!report) return;
    const text = [
      `NetForge System Design Interview Report Card`,
      `Prompt: ${report.prompt.title} (${report.prompt.company})`,
      `Grade: ${report.grade} (${report.score}/100)`,
      `P99: ${report.p99Ms}ms | OK: ${report.okPct}% | Cost: $${report.cost}/mo`,
      ...report.checks.map((c) => `- [${c.pass ? 'PASS' : 'FAIL'}] ${c.label} (${c.detail})`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast('Report card copied', 'ok');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy failed', 'warn');
    }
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
        className="glass-panel flex max-h-[88vh] w-full max-w-2xl flex-col rounded-[6px] p-4 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#2A2A27] pb-3.5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#C9B896]">
              <Briefcase className="h-3.5 w-3.5 text-[#DF643F]" />
              <span>System Design Interview Mode</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-medium text-[#ECEAE4]">
              Timed Architecture Challenge & Report Card
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-[4px] text-[#8A877F] hover:text-[#ECEAE4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 flex-1 space-y-3 overflow-y-auto pr-1">
          {!report ? (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {INTERVIEW_PROMPTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`rounded-[5px] border p-3 text-left transition-colors ${
                      selectedId === p.id
                        ? 'border-[#C9B896] bg-[#22211D]'
                        : 'border-[#2A2A27] bg-[#161614] hover:border-[#42403A]'
                    }`}
                  >
                    <div className="font-mono-num text-[9px] uppercase text-[#C9B896]">
                      {p.company}
                    </div>
                    <div className="mt-1 text-[12px] font-semibold text-[#ECEAE4]">{p.title}</div>
                  </button>
                ))}
              </div>

              <div className="rounded-[5px] border border-[#2A2A27] bg-[#141412] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#ECEAE4]">
                    {currentPrompt.title}
                  </span>
                  <span className="flex items-center gap-1 font-mono-num text-[10px] text-[#C9B896]">
                    <Clock className="h-3 w-3" />
                    {Math.round(currentPrompt.durationSec / 60)} min
                  </span>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#B5B1A8]">
                  {currentPrompt.brief}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono-num text-[10px]">
                  <div className="rounded-[4px] border border-[#282723] bg-[#1A1A18] px-2.5 py-1.5">
                    <div className="text-[#7A7770]">Target P99</div>
                    <div className="text-[#ECEAE4]">&lt;= {currentPrompt.targetP99Ms}ms</div>
                  </div>
                  <div className="rounded-[4px] border border-[#282723] bg-[#1A1A18] px-2.5 py-1.5">
                    <div className="text-[#7A7770]">Target OK</div>
                    <div className="text-[#6BA38A]">&gt;= {currentPrompt.targetOkPct}%</div>
                  </div>
                  <div className="rounded-[4px] border border-[#282723] bg-[#1A1A18] px-2.5 py-1.5">
                    <div className="text-[#7A7770]">Budget Cap</div>
                    <div className="text-[#C9B896]">${currentPrompt.budgetCap.toLocaleString()}</div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-[5px] border border-[#34332F] bg-[#141412] p-4">
                <div>
                  <div className="font-mono-num text-[9.5px] uppercase tracking-[0.12em] text-[#C9B896]">
                    Architecture Report Card
                  </div>
                  <div className="mt-1 text-[14px] font-semibold text-[#ECEAE4]">
                    {report.prompt.title}
                  </div>
                  <div className="mt-1 font-mono-num text-[11px] text-[#9C9890]">
                    P99 {report.p99Ms}ms · OK {report.okPct}% · ${report.cost.toLocaleString()}/mo
                  </div>
                </div>
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-[6px] border font-display text-2xl font-bold"
                  style={{
                    borderColor: report.score >= 75 ? '#6BA38A' : '#DF643F',
                    color: report.score >= 75 ? '#6BA38A' : '#DF643F',
                  }}
                >
                  {report.grade}
                </div>
              </div>

              <div className="space-y-1.5">
                {report.checks.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-[4px] border border-[#2A2A27] bg-[#1A1A18] px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      {c.pass ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6BA38A]" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-[#DF643F]" />
                      )}
                      <div>
                        <div className="text-[11.5px] font-medium text-[#ECEAE4]">{c.label}</div>
                        <div className="font-mono-num text-[9.5px] text-[#8A877F]">{c.detail}</div>
                      </div>
                    </div>
                    <span
                      className="font-mono-num text-[9px] uppercase"
                      style={{ color: c.pass ? '#6BA38A' : '#DF643F' }}
                    >
                      {c.pass ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#2A2A27] pt-3">
          {report ? (
            <>
              <button
                type="button"
                onClick={handleCopyReport}
                className="flex items-center gap-1.5 rounded-[4px] border border-[#32312C] bg-[#1D1D1A] px-3 py-2 text-[11.5px] font-medium text-[#ECEAE4] hover:border-[#C9B896]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#6BA38A]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Report Card'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleStart(currentPrompt)}
                className="flex items-center gap-1.5 rounded-[4px] bg-[#ECEAE4] px-4 py-2 text-[11.5px] font-medium text-[#141413] hover:bg-white"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Retry Prompt</span>
              </button>
            </>
          ) : (
            <>
              {activePromptId && (
                <button
                  type="button"
                  onClick={handleGrade}
                  className="flex items-center gap-1.5 rounded-[4px] border border-[#6BA38A] bg-[#6BA38A]/15 px-4 py-2 text-[11.5px] font-medium text-[#6BA38A] hover:bg-[#6BA38A]/25"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Submit & Grade Current 3D Stage</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleStart(currentPrompt)}
                className="flex items-center gap-1.5 rounded-[4px] bg-[#ECEAE4] px-4 py-2 text-[11.5px] font-medium text-[#141413] hover:bg-white"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{activePromptId ? 'Restart Interview' : 'Start Timed Interview'}</span>
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
