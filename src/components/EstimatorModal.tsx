import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calculator, Sparkles, X } from 'lucide-react';
import { NODE_CATALOG } from '../sim/catalog';
import type { InfraNodeKind, SimEdge, SimNode } from '../sim/types';
import { useNetForgeStore } from '../store/useNetForgeStore';

function mk(id: string, kind: InfraNodeKind, label: string, overrides = {}): SimNode {
  return {
    id,
    kind,
    x: 0,
    y: 0,
    config: { ...NODE_CATALOG[kind].defaults, label, ...overrides },
  };
}

export const EstimatorModal: React.FC = () => {
  const open = useNetForgeStore((s) => s.estimatorOpen);
  const setOpen = useNetForgeStore((s) => s.setEstimatorOpen);
  const loadGeneratedTopology = useNetForgeStore((s) => s.loadGeneratedTopology);

  const [dauMillions, setDauMillions] = useState(10);
  const [reqPerUser, setReqPerUser] = useState(25);
  const [peakMult, setPeakMult] = useState(3);
  const [payloadKb, setPayloadKb] = useState(40);
  const [readPct, setReadPct] = useState(82);

  if (!open) return null;

  const totalDailyReqs = dauMillions * 1_000_000 * reqPerUser;
  const avgRps = totalDailyReqs / 86400;
  const peakRps = Math.round(avgRps * peakMult);
  const bandwidthMbps = Math.round((peakRps * payloadKb * 8) / 1000);
  const storageTbYr = ((totalDailyReqs * (1 - readPct / 100) * payloadKb * 365) / 1_000_000_000).toFixed(1);
  const cacheRamGb = Math.max(4, Math.round((totalDailyReqs * (readPct / 100) * 0.2 * payloadKb) / 1_000_000));
  const recommendedPods = Math.max(2, Math.min(8, Math.ceil(peakRps / 7500)));
  const needsCdn = bandwidthMbps > 350 || readPct >= 75;
  const needsReplica = peakRps > 7000;

  const handleBuild = () => {
    const nodes: SimNode[] = [
      mk('est-u', 'traffic', 'Estimated Users', {
        baseRps: Math.min(35000, Math.max(1500, Math.round(peakRps * 0.65))),
        pattern: 'wave',
        readRatio: readPct / 100,
      }),
      mk('est-lb', 'loadBalancer', 'NGINX LB', { capacityRps: Math.max(60000, peakRps * 2) }),
      mk('est-app', 'appServer', 'Go API Cluster', {
        instances: recommendedPods,
        maxInstances: 8,
        capacityRps: 9075,
        baseLatencyMs: 16,
        variantId: 'golang',
      }),
      mk('est-cache', 'cache', 'Redis Cluster', { hitRate: 0.85, variantId: 'redis' }),
      mk('est-db', 'database', 'Postgres Primary', { capacityRps: 9500, variantId: 'postgres' }),
    ];
    const edges: SimEdge[] = [];

    if (needsCdn) {
      nodes.push(mk('est-cdn', 'cdn', 'Edge CDN', { hitRate: 0.55, variantId: 'cloudflare' }));
      edges.push(
        { id: 'ee1', source: 'est-u', target: 'est-cdn', severed: false, latencyMs: 3 },
        { id: 'ee2', source: 'est-cdn', target: 'est-lb', severed: false, latencyMs: 3 }
      );
    } else {
      edges.push({ id: 'ee1', source: 'est-u', target: 'est-lb', severed: false, latencyMs: 3 });
    }

    edges.push(
      { id: 'ee3', source: 'est-lb', target: 'est-app', severed: false, latencyMs: 2 },
      { id: 'ee4', source: 'est-app', target: 'est-cache', severed: false, latencyMs: 2 },
      { id: 'ee5', source: 'est-cache', target: 'est-db', severed: false, latencyMs: 3 }
    );

    if (needsReplica) {
      nodes.push(mk('est-rep', 'replica', 'Read Replica', { variantId: 'async-replica' }));
      edges.push({ id: 'ee6', source: 'est-db', target: 'est-rep', severed: false, latencyMs: 4 });
    }

    loadGeneratedTopology(
      nodes,
      edges,
      `Built 3D cluster for ${dauMillions}M DAU (${peakRps.toLocaleString()} peak RPS)`
    );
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
        className="glass-panel max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-[6px] p-4 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#2A2A27] pb-3.5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#C9B896]">
              <Calculator className="h-3.5 w-3.5 text-[#DF643F]" />
              <span>Back-of-the-Envelope Estimator</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-medium text-[#ECEAE4]">
              Scale Calculator → Auto-Build 3D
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

        {/* Inputs */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-3 rounded-[5px] border border-[#2A2A27] bg-[#141412] p-3.5">
            <EstSlider label="Daily Active Users (DAU)" value={dauMillions} min={1} max={50} step={1} unit="M" onChange={setDauMillions} />
            <EstSlider label="Requests / User / Day" value={reqPerUser} min={5} max={100} step={5} unit=" req" onChange={setReqPerUser} />
            <EstSlider label="Peak Burst Multiplier" value={peakMult} min={1} max={6} step={1} unit="x" onChange={setPeakMult} />
            <EstSlider label="Avg Payload Size" value={payloadKb} min={5} max={250} step={5} unit=" KB" onChange={setPayloadKb} />
            <EstSlider label="Read Percentage" value={readPct} min={20} max={95} step={5} unit="%" onChange={setReadPct} />
          </div>

          {/* Live Calculated Output */}
          <div className="flex flex-col justify-between rounded-[5px] border border-[#2A2A27] bg-[#141412] p-3.5">
            <div>
              <div className="font-mono-num text-[9.5px] uppercase tracking-[0.12em] text-[#8A877F]">
                Calculated Requirements
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 font-mono-num">
                <StatBox label="Average RPS" value={`${Math.round(avgRps).toLocaleString()}`} />
                <StatBox label="Peak RPS" value={`${peakRps.toLocaleString()}`} accent="#DF643F" />
                <StatBox label="Bandwidth" value={bandwidthMbps >= 1000 ? `${(bandwidthMbps / 1000).toFixed(1)} Gbps` : `${bandwidthMbps} Mbps`} />
                <StatBox label="Cache RAM (20%)" value={`${cacheRamGb} GB`} accent="#C9B896" />
                <StatBox label="Storage / Year" value={`${storageTbYr} TB`} />
                <StatBox label="API Pods (Go)" value={`${recommendedPods} pods`} accent="#6BA38A" />
              </div>
            </div>

            <div className="mt-4 border-t border-[#2A2A27] pt-3">
              <p className="mb-3 text-[11px] leading-relaxed text-[#9C9890]">
                Recommended: {needsCdn ? 'Edge CDN + ' : ''}Load Balancer + {recommendedPods}× Go API + Redis ({cacheRamGb}GB){needsReplica ? ' + Read Replica' : ''}.
              </p>
              <button
                type="button"
                onClick={handleBuild}
                className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#ECEAE4] py-2.5 text-[12px] font-medium text-[#141413] transition-colors hover:bg-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#DF643F]" />
                Build This 3D Architecture
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

const EstSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => (
  <div>
    <div className="mb-1 flex justify-between font-mono-num text-[10px]">
      <span className="text-[#8A877F]">{label}</span>
      <span className="font-medium text-[#ECEAE4]">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      className="nf-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </div>
);

const StatBox: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent,
}) => (
  <div>
    <div className="text-[8.5px] uppercase text-[#7A7770]">{label}</div>
    <div className="text-[14px] font-semibold" style={{ color: accent ?? '#ECEAE4' }}>
      {value}
    </div>
  </div>
);
