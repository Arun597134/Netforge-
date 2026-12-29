import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  ChevronRight,
  Flame,
  Hand,
  Lightbulb,
  Link2,
  Plus,
  Power,
  ShieldCheck,
  Sliders,
  Snowflake,
  Skull,
  Terminal,
  Trash2,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react';
import { CATALOG_ORDER, NODE_CATALOG } from '../sim/catalog';
import { diagnoseSystem } from '../sim/diagnosis';
import { SCENARIOS } from '../sim/presets';
import { getVariantsForKind } from '../sim/variants';
import type { InfraNodeKind, RegionId, TrafficPattern } from '../sim/types';
import { useNetForgeStore, type RightTab } from '../store/useNetForgeStore';
import { Sparkline } from './Sparkline';

const TABS: Array<{ id: RightTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'inspector', label: 'Node', icon: Sliders },
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'chaos', label: 'Chaos', icon: Flame },
  { id: 'diagnosis', label: 'Audit', icon: ShieldCheck },
  { id: 'events', label: 'Logs', icon: Terminal },
];

export const RightPanel: React.FC = () => {
  const [revealedHints, setRevealedHints] = useState(1);
  const [expandedKind, setExpandedKind] = useState<InfraNodeKind | null>('cache');

  const open = useNetForgeStore((s) => s.rightOpen);
  const tab = useNetForgeStore((s) => s.rightTab);
  const setOpen = useNetForgeStore((s) => s.setRightOpen);
  const setTab = useNetForgeStore((s) => s.setRightTab);

  const nodes = useNetForgeStore((s) => s.nodes);
  const edges = useNetForgeStore((s) => s.edges);
  const selectedNodeId = useNetForgeStore((s) => s.selectedNodeId);
  const activeScenarioId = useNetForgeStore((s) => s.activeScenarioId);
  const history = useNetForgeStore((s) => s.history);
  const frame = useNetForgeStore((s) =>
    s.replayIndex !== null ? s.history[s.replayIndex]?.frame : s.frame
  );

  const addNode = useNetForgeStore((s) => s.addNode);
  const updateNodeConfig = useNetForgeStore((s) => s.updateNodeConfig);
  const setNodeVariant = useNetForgeStore((s) => s.setNodeVariant);
  const toggleKillNode = useNetForgeStore((s) => s.toggleKillNode);
  const deleteNode = useNetForgeStore((s) => s.deleteNode);
  const triggerSpike = useNetForgeStore((s) => s.triggerSpike);
  const resetSpike = useNetForgeStore((s) => s.resetSpike);
  const flushCache = useNetForgeStore((s) => s.flushCache);
  const applyFix = useNetForgeStore((s) => s.applyFix);
  const setLinkMode = useNetForgeStore((s) => s.setLinkMode);
  const startGuide = useNetForgeStore((s) => s.startGuide);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const scenario = SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0];
  const diagnosis = open || tab === 'diagnosis' ? diagnoseSystem(nodes, edges, frame) : [];
  const criticalCount = diagnosis.filter((d) => d.severity === 'critical').length;

  const rpsSeries = open && (tab === 'inspector' || tab === 'chaos') ? history.map((h) => h.incomingRps) : [];
  const p99Series = open && (tab === 'inspector' || tab === 'chaos') ? history.map((h) => h.p99Ms) : [];

  if (!open) {
    return (
      <div className="absolute right-2 top-14 z-20 flex flex-col gap-1.5 sm:right-4 sm:top-4">
        {TABS.map((t) => {
          const Icon = t.icon;
          const badge = t.id === 'diagnosis' && criticalCount > 0;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="glass-panel flex h-8 items-center gap-2 rounded-[5px] px-2.5 font-mono-num text-[10px] font-medium uppercase tracking-[0.06em] text-[#A8A49B] transition-colors hover:border-[#4A4842] hover:text-[#ECEAE4]"
            >
              <Icon className={`h-3.5 w-3.5 ${badge ? 'text-[#DF643F]' : t.id === 'learn' ? 'text-[#C9B896]' : 'text-[#8A877F]'}`} />
              <span>{t.label}</span>
              {badge && <span className="h-1.5 w-1.5 rounded-full bg-[#DF643F]" />}
            </button>
          );
        })}
      </div>
    );
  }

  const killPrimaryDb = () => {
    const db = nodes.find((n) => n.kind === 'database');
    if (db) toggleKillNode(db.id);
  };

  const killRandomApp = () => {
    const apps = nodes.filter((n) => n.kind === 'appServer' && !n.config.killed);
    if (apps.length > 0) toggleKillNode(apps[Math.floor(Math.random() * apps.length)].id);
  };

  const selMetric = selectedNode ? frame?.nodes[selectedNode.id] : null;
  const selStatus = selMetric?.status ?? (selectedNode?.config.killed ? 'dead' : 'nominal');

  return (
    <aside data-tour="right-panel" className="glass-panel absolute bottom-[118px] left-2 right-2 top-14 z-20 flex flex-col overflow-hidden rounded-[6px] sm:bottom-[122px] sm:left-auto sm:right-4 sm:top-4 sm:w-[308px]">
      {/* Tab Header */}
      <div className="flex items-center justify-between border-b border-[#2A2A27] px-1.5 py-1.5">
        <div className="grid flex-1 grid-cols-5 gap-0.5">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative rounded-[4px] py-1.5 font-mono-num text-[9px] font-medium uppercase tracking-[0.05em] transition-colors ${
                  active ? 'bg-[#262522] text-[#ECEAE4]' : 'text-[#7A7770] hover:text-[#ECEAE4]'
                }`}
              >
                {t.label}
                {t.id === 'diagnosis' && criticalCount > 0 && (
                  <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-[#DF643F]" />
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ml-1 flex h-6 w-6 items-center justify-center rounded-[4px] text-[#7A7770] hover:bg-[#262522] hover:text-[#ECEAE4]"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        <AnimatePresence mode="wait">
          {tab === 'inspector' && (
            <motion.div
              key="inspector"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.14 }}
              className="space-y-3.5"
            >
              {!selectedNode ? (
                <div className="rounded-[5px] border border-dashed border-[#33322E] px-4 py-10 text-center">
                  <div className="text-[12px] font-medium text-[#C9C6BE]">No node selected</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#7A7770]">
                    Click any 3D component on the stage to inspect live metrics, read how it works, or tune capacity.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={selectedNode.config.label}
                        onChange={(e) => updateNodeConfig(selectedNode.id, { label: e.target.value })}
                        className="w-full rounded bg-transparent text-[16px] font-semibold tracking-[-0.01em] text-[#ECEAE4] outline-none focus:bg-[#242320] focus:px-1.5"
                      />
                      <div className="mt-0.5 font-mono-num text-[9px] uppercase tracking-[0.12em] text-[#7A7770]">
                        {NODE_CATALOG[selectedNode.kind].name}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteNode(selectedNode.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#2E2D29] text-[#7A7770] hover:border-[#DF643F] hover:text-[#DF643F]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Status + Cost */}
                  <div className="flex items-center justify-between border-y border-[#2A2A27] py-2 font-mono-num text-[10px]">
                    <span
                      className="rounded-[3px] px-2 py-0.5 font-medium uppercase tracking-[0.06em]"
                      style={{
                        backgroundColor:
                          selStatus === 'dead' || selStatus === 'critical'
                            ? '#DF643F24'
                            : selStatus === 'elevated'
                              ? '#C98C4724'
                              : '#6BA38A24',
                        color:
                          selStatus === 'dead' || selStatus === 'critical'
                            ? '#DF643F'
                            : selStatus === 'elevated'
                              ? '#C98C47'
                              : '#6BA38A',
                      }}
                    >
                      {selStatus === 'dead' ? 'Offline' : selStatus === 'critical' ? 'Saturated' : selStatus === 'elevated' ? 'Elevated' : 'Healthy'}
                    </span>
                    <span className="text-[#8A877F]">
                      {selectedNode.config.costPerMonth > 0
                        ? `$${selectedNode.config.costPerMonth}/mo`
                        : 'Source'}
                    </span>
                  </div>

                  {/* Live Spec Rows */}
                  <div className="space-y-1.5 font-mono-num text-[10.5px]">
                    <SpecRow label="Throughput" value={`${Math.round(selMetric?.incomingRps ?? 0).toLocaleString()} rps`} />
                    <SpecRow label="Latency" value={selectedNode.config.killed ? '—' : `${Math.round(selMetric?.latencyMs ?? selectedNode.config.baseLatencyMs)} ms`} />
                    <SpecRow
                      label="Load"
                      value={selectedNode.config.killed ? 'ERR' : `${Math.round((selMetric?.utilization ?? 0) * 100)}%`}
                      accent={(selMetric?.utilization ?? 0) > 0.9 ? '#DF643F' : undefined}
                    />
                  </div>

                  {/* Multi-Region Hosting Selector (Geo-Latency Mode) */}
                  <div className="space-y-1.5 border-t border-[#2A2A27] pt-2.5">
                    <div className="flex items-center justify-between font-mono-num text-[8.5px] uppercase tracking-[0.1em] text-[#8A877F]">
                      <span>Hosting Region</span>
                      <span className="text-[#C9B896]">
                        {(selectedNode.config.region ?? 'us-east').toUpperCase()}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 font-mono-num text-[9.5px]">
                      {(
                        [
                          { id: 'us-east', label: 'US-East' },
                          { id: 'eu-west', label: 'EU-West' },
                          { id: 'india-south', label: 'India-S' },
                        ] as Array<{ id: RegionId; label: string }>
                      ).map((reg) => {
                        const active = (selectedNode.config.region ?? 'us-east') === reg.id;
                        return (
                          <button
                            key={reg.id}
                            type="button"
                            onClick={() => updateNodeConfig(selectedNode.id, { region: reg.id })}
                            className={`rounded-[3px] border py-1 transition-colors ${
                              active
                                ? 'border-[#C9B896] bg-[#C9B896]/15 font-medium text-[#ECEAE4]'
                                : 'border-[#2E2D29] text-[#8A877F] hover:text-[#ECEAE4]'
                            }`}
                          >
                            {reg.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Technology Variant Classifier (e.g. PostgreSQL vs MongoDB vs Cassandra) */}
                  {(() => {
                    const variants = getVariantsForKind(selectedNode.kind);
                    if (variants.length === 0) return null;
                    const activeVariant =
                      variants.find((v) => v.id === selectedNode.config.variantId) ?? variants[0];
                    return (
                      <div className="space-y-2 rounded-[5px] border border-[#2F2E2A] bg-[#1A1A18] p-2.5">
                        <div className="flex items-center justify-between font-mono-num text-[8.5px] uppercase tracking-[0.1em] text-[#C9B896]">
                          <span>Engine / Variant</span>
                          <span>{activeVariant.classification}</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {variants.map((v) => {
                            const active = v.id === activeVariant.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => setNodeVariant(selectedNode.id, v.id)}
                                className={`rounded-[3px] border px-2 py-1 font-mono-num text-[9.5px] font-medium transition-colors ${
                                  active
                                    ? 'border-[#C9B896] bg-[#C9B896]/18 text-[#ECEAE4]'
                                    : 'border-[#2E2D29] bg-[#141412] text-[#8A877F] hover:text-[#ECEAE4]'
                                }`}
                              >
                                {v.name}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[10.5px] leading-relaxed text-[#B5B1A8]">
                          {activeVariant.summary}
                        </p>
                        <div className="rounded-[3px] border border-[#2A2A27] bg-[#141412] px-2 py-1.5 text-[10px] leading-snug text-[#ECEAE4]">
                          <span className="font-mono-num text-[8.5px] uppercase tracking-[0.08em] text-[#DF643F]">
                            Practical Impact:{' '}
                          </span>
                          {activeVariant.practicalDiff}
                        </div>
                        <div className="text-[10px] text-[#6BA38A]">
                          <span className="font-semibold">Best for: </span>
                          {activeVariant.bestFor}
                        </div>
                      </div>
                    );
                  })()}

                  {/* English Learning Guide + Real-Time Example */}
                  <div className="space-y-2 rounded-[5px] border border-[#2A2A27] bg-[#141412] p-2.5 text-[10.8px] leading-relaxed">
                    <div>
                      <div className="font-mono-num text-[8.5px] uppercase tracking-[0.1em] text-[#C9B896]">
                        Real-Time Example
                      </div>
                      <p className="mt-0.5 text-[#ECEAE4]">
                        {NODE_CATALOG[selectedNode.kind].learn.realTimeExample}
                      </p>
                    </div>
                    <div>
                      <div className="font-mono-num text-[8.5px] uppercase tracking-[0.1em] text-[#6BA38A]">
                        How It Works
                      </div>
                      <p className="mt-0.5 text-[#9C9890]">
                        {NODE_CATALOG[selectedNode.kind].learn.howItWorks}
                      </p>
                    </div>
                    <div>
                      <div className="font-mono-num text-[8.5px] uppercase tracking-[0.1em] text-[#DF643F]">
                        If It Fails
                      </div>
                      <p className="mt-0.5 text-[#9C9890]">
                        {NODE_CATALOG[selectedNode.kind].learn.ifItFails}
                      </p>
                    </div>
                  </div>

                  {/* Sliders */}
                  <div className="space-y-3 border-t border-[#2A2A27] pt-3">
                    {selectedNode.kind === 'traffic' ? (
                      <>
                        <SliderRow
                          label="Base RPS"
                          value={selectedNode.config.baseRps}
                          min={500}
                          max={35000}
                          step={500}
                          format={(v) => `${(v / 1000).toFixed(1)}k`}
                          onChange={(v) => updateNodeConfig(selectedNode.id, { baseRps: v })}
                        />
                        <SliderRow
                          label="Read Ratio"
                          value={Math.round(selectedNode.config.readRatio * 100)}
                          min={10}
                          max={98}
                          step={2}
                          format={(v) => `${v}% reads`}
                          onChange={(v) => updateNodeConfig(selectedNode.id, { readRatio: v / 100 })}
                        />
                        <div className="grid grid-cols-3 gap-1">
                          {(['steady', 'wave', 'spike', 'tatkal', 'tsunami'] as TrafficPattern[]).map((pat) => (
                            <button
                              key={pat}
                              type="button"
                              onClick={() => updateNodeConfig(selectedNode.id, { pattern: pat })}
                              className={`rounded-[3px] border py-1 font-mono-num text-[9px] uppercase ${
                                selectedNode.config.pattern === pat
                                  ? 'border-[#C9B896] bg-[#C9B896]/15 text-[#ECEAE4]'
                                  : 'border-[#2E2D29] text-[#8A877F] hover:text-[#ECEAE4]'
                              }`}
                            >
                              {pat}
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <SliderRow
                          label={selectedNode.kind === 'appServer' ? 'Cap / Pod' : 'Capacity'}
                          value={selectedNode.config.capacityRps}
                          min={2000}
                          max={80000}
                          step={1000}
                          format={(v) => `${Math.round(v / 1000)}k rps`}
                          onChange={(v) => updateNodeConfig(selectedNode.id, { capacityRps: v })}
                        />
                        <SliderRow
                          label="Base Latency"
                          value={selectedNode.config.baseLatencyMs}
                          min={2}
                          max={120}
                          step={2}
                          format={(v) => `${v}ms`}
                          onChange={(v) => updateNodeConfig(selectedNode.id, { baseLatencyMs: v })}
                        />
                      </>
                    )}

                    {(selectedNode.kind === 'cache' || selectedNode.kind === 'cdn') && (
                      <SliderRow
                        label="Hit Rate"
                        value={Math.round(selectedNode.config.hitRate * 100)}
                        min={15}
                        max={95}
                        step={1}
                        format={(v) => `${v}%`}
                        onChange={(v) => updateNodeConfig(selectedNode.id, { hitRate: v / 100 })}
                      />
                    )}

                    {selectedNode.kind === 'queue' && (
                      <>
                        <SliderRow
                          label="Buffer Size"
                          value={selectedNode.config.bufferSize}
                          min={5000}
                          max={100000}
                          step={5000}
                          format={(v) => `${Math.round(v / 1000)}k`}
                          onChange={(v) => updateNodeConfig(selectedNode.id, { bufferSize: v })}
                        />
                        <SliderRow
                          label="Drain Rate"
                          value={selectedNode.config.drainRateRps}
                          min={2000}
                          max={40000}
                          step={1000}
                          format={(v) => `${Math.round(v / 1000)}k rps`}
                          onChange={(v) => updateNodeConfig(selectedNode.id, { drainRateRps: v })}
                        />
                      </>
                    )}

                    {selectedNode.kind === 'appServer' && (
                      <>
                        <SliderRow
                          label="Instances"
                          value={selectedNode.config.instances}
                          min={1}
                          max={8}
                          step={1}
                          format={(v) => `${v}`}
                          onChange={(v) =>
                            updateNodeConfig(selectedNode.id, {
                              instances: v,
                              maxInstances: Math.max(selectedNode.config.maxInstances, v),
                            })
                          }
                        />
                        <ToggleRow
                          label="Auto-Scale"
                          checked={selectedNode.config.autoScale}
                          onChange={(c) => updateNodeConfig(selectedNode.id, { autoScale: c })}
                        />
                        <ToggleRow
                          label="Retry Amplification"
                          checked={selectedNode.config.retryEnabled}
                          onChange={(c) => updateNodeConfig(selectedNode.id, { retryEnabled: c })}
                        />
                      </>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="space-y-1.5 border-t border-[#2A2A27] pt-3">
                    <button
                      type="button"
                      onClick={() => setLinkMode(true, selectedNode.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-[#34332F] bg-[#201F1C] py-2 font-mono-num text-[10px] font-medium uppercase tracking-[0.06em] text-[#ECEAE4] hover:border-[#C9B896]"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Connect Service
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleKillNode(selectedNode.id)}
                        className="flex items-center justify-center gap-1.5 rounded-[4px] border border-[#34332F] bg-[#201F1C] py-2 font-mono-num text-[10px] uppercase text-[#ECEAE4] hover:border-[#DF643F] hover:text-[#DF643F]"
                      >
                        <Power className="h-3 w-3" />
                        {selectedNode.config.killed ? 'Restore' : 'Kill'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateNodeConfig(selectedNode.id, {
                            injectedLatencyMs: selectedNode.config.injectedLatencyMs > 0 ? 0 : 250,
                          })
                        }
                        className="flex items-center justify-center gap-1.5 rounded-[4px] border border-[#34332F] bg-[#201F1C] py-2 font-mono-num text-[10px] uppercase text-[#ECEAE4] hover:border-[#C98C47]"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {selectedNode.config.injectedLatencyMs > 0 ? 'Clear Lag' : '+250ms'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {tab === 'learn' && (
            <motion.div
              key="learn"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.14 }}
              className="space-y-4"
            >
              {/* Current Mission Guide */}
              <div className="rounded-[5px] border border-[#2F2E2A] bg-[#141412] p-3">
                <div className="flex items-center justify-between font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#C9B896]">
                  <span>{scenario.isChallenge ? 'Mission Objective' : 'Learning Goal'}</span>
                  <span>{scenario.tag}</span>
                </div>
                <div className="mt-1 text-[13px] font-semibold text-[#ECEAE4]">
                  {scenario.name}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#A8A49B]">
                  {scenario.learningGoal}
                </p>

                <div className="mt-2.5 space-y-1.5 border-t border-[#2A2A27] pt-2.5 text-[10.5px] leading-relaxed">
                  <div>
                    <span className="font-mono-num text-[8.5px] uppercase tracking-[0.08em] text-[#DF643F]">
                      Why It Crashes:{' '}
                    </span>
                    <span className="text-[#D5D1C8]">{scenario.whyItCrashes}</span>
                  </div>
                  <div>
                    <span className="font-mono-num text-[8.5px] uppercase tracking-[0.08em] text-[#6BA38A]">
                      How We Solve It:{' '}
                    </span>
                    <span className="text-[#A8A49B]">{scenario.whyWeSolveIt}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startGuide}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#C9B896]/60 bg-[#23221E] py-1.5 font-mono-num text-[10px] font-medium text-[#ECEAE4] transition-colors hover:border-[#DF643F] hover:text-[#DF643F]"
                >
                  <Hand className="h-3.5 w-3.5 text-[#DF643F]" />
                  Start Guided Hand Tour
                </button>

                {/* Progressive Hints */}
                <div className="mt-3 space-y-1.5 border-t border-[#2A2A27] pt-2.5">
                  <div className="flex items-center justify-between font-mono-num text-[9px] uppercase tracking-[0.08em] text-[#8A877F]">
                    <span className="flex items-center gap-1">
                      <Lightbulb className="h-3 w-3 text-[#C98C47]" />
                      Step-by-Step Hints
                    </span>
                    {revealedHints < scenario.hints.length && (
                      <button
                        type="button"
                        onClick={() => setRevealedHints((h) => Math.min(scenario.hints.length, h + 1))}
                        className="text-[#C9B896] hover:underline"
                      >
                        Reveal Next
                      </button>
                    )}
                  </div>
                  {scenario.hints.slice(0, revealedHints).map((hint, i) => (
                    <div
                      key={i}
                      className="rounded-[4px] border border-[#2A2A27] bg-[#1B1B19] px-2.5 py-2 text-[10.5px] leading-relaxed text-[#D5D1C8]"
                    >
                      <span className="mr-1.5 font-mono-num text-[9px] text-[#C9B896]">
                        0{i + 1}.
                      </span>
                      {hint}
                    </div>
                  ))}
                </div>
              </div>

              {/* 14-Component System Design Field Guide */}
              <div>
                <div className="mb-2 font-mono-num text-[9px] uppercase tracking-[0.12em] text-[#8A877F]">
                  Component Encyclopedia ({CATALOG_ORDER.length})
                </div>
                <div className="space-y-1">
                  {CATALOG_ORDER.map((kind) => {
                    const entry = NODE_CATALOG[kind];
                    const expanded = expandedKind === kind;
                    return (
                      <div
                        key={kind}
                        className="rounded-[4px] border border-[#2A2A27] bg-[#1B1B19] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedKind(expanded ? null : kind)}
                          className="flex w-full items-center justify-between px-2.5 py-2 text-left hover:bg-[#22211E]"
                        >
                          <div>
                            <div className="text-[11px] font-medium text-[#ECEAE4]">
                              {entry.name}
                            </div>
                            <div className="font-mono-num text-[8.5px] uppercase text-[#7A7770]">
                              {entry.shortName} · {entry.defaults.costPerMonth > 0 ? `$${entry.defaults.costPerMonth}/mo` : 'Source'}
                            </div>
                          </div>
                          <span className="font-mono-num text-[10px] text-[#8A877F]">
                            {expanded ? '−' : '+'}
                          </span>
                        </button>
                        {expanded && (
                          <div className="space-y-2 border-t border-[#2A2A27] bg-[#141412] px-2.5 py-2.5 text-[10.5px] leading-relaxed text-[#9C9890]">
                            <p className="text-[#ECEAE4]">
                              <span className="font-medium text-[#C9B896]">Real-time example: </span>
                              {entry.learn.realTimeExample}
                            </p>
                            <p>
                              <span className="font-medium text-[#6BA38A]">How it works: </span>
                              {entry.learn.howItWorks}
                            </p>
                            {getVariantsForKind(kind).length > 0 && (
                              <div className="space-y-1 border-t border-[#2A2A27] pt-1.5">
                                <div className="font-mono-num text-[8.5px] uppercase tracking-[0.08em] text-[#C9B896]">
                                  Types & Differences
                                </div>
                                {getVariantsForKind(kind).map((v) => (
                                  <div key={v.id} className="text-[10px]">
                                    <span className="font-medium text-[#ECEAE4]">{v.name}</span>{' '}
                                    <span className="text-[#7A7770]">({v.classification})</span> —{' '}
                                    <span>{v.summary}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => addNode(kind)}
                              className="inline-flex items-center gap-1 rounded-[3px] border border-[#3E3C36] bg-[#242320] px-2 py-1 font-mono-num text-[9.5px] font-medium text-[#ECEAE4] hover:border-[#C9B896]"
                            >
                              <Plus className="h-3 w-3" />
                              Add to Stage
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {tab === 'chaos' && (
            <motion.div
              key="chaos"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.14 }}
              className="space-y-4"
            >
              <div className="space-y-3 border-b border-[#2A2A27] pb-3.5">
                <Sparkline label="Ingress" values={rpsSeries} color="#6BA38A" unit=" rps" height={42} />
                <Sparkline
                  label="P99 Latency"
                  values={p99Series}
                  color={(frame?.system.p99Ms ?? 0) > scenario.targetP99Ms ? '#DF643F' : '#C9B896'}
                  unit=" ms"
                  height={42}
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between font-mono-num text-[9.5px] uppercase tracking-[0.1em] text-[#8A877F]">
                  <span>Fault Injection</span>
                  {(frame?.system.trafficMultiplier ?? 1) > 1.1 && (
                    <button
                      type="button"
                      onClick={resetSpike}
                      className="text-[#6BA38A] hover:underline"
                    >
                      Normalize
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <ChaosBtn icon={TrendingUp} label="4× Surge" onClick={() => triggerSpike(4, 16)} />
                  <ChaosBtn icon={Zap} label="10× Spike" onClick={() => triggerSpike(10, 14)} accent />
                  <ChaosBtn icon={Snowflake} label="Flush Cache" onClick={flushCache} />
                  <ChaosBtn icon={Skull} label="Kill Primary" onClick={killPrimaryDb} accent />
                </div>
                <button
                  type="button"
                  onClick={killRandomApp}
                  className="mt-1.5 flex w-full items-center justify-between rounded-[4px] border border-[#34332F] bg-[#201F1C] px-3 py-2 text-[11px] text-[#C9C6BE] hover:border-[#DF643F] hover:text-[#ECEAE4]"
                >
                  <span className="flex items-center gap-2">
                    <Power className="h-3.5 w-3.5 text-[#DF643F]" />
                    Stop random API node
                  </span>
                </button>
              </div>

              <div className="border-t border-[#2A2A27] pt-3">
                <div className="font-mono-num text-[9.5px] uppercase tracking-[0.1em] text-[#8A877F]">
                  Challenge Brief
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#9C9890]">
                  {scenario.description}
                </p>
                <p className="mt-2 text-[10.5px] leading-relaxed text-[#D5D1C8]">
                  <span className="font-mono-num text-[8.5px] uppercase text-[#DF643F]">
                    Root Cause:{' '}
                  </span>
                  {scenario.whyItCrashes}
                </p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-[#A8A49B]">
                  <span className="font-mono-num text-[8.5px] uppercase text-[#6BA38A]">
                    Solution:{' '}
                  </span>
                  {scenario.whyWeSolveIt}
                </p>
              </div>
            </motion.div>
          )}

          {tab === 'diagnosis' && (
            <motion.div
              key="diagnosis"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.14 }}
              className="space-y-2"
            >
              {diagnosis.map((d) => {
                const col =
                  d.severity === 'critical' ? '#DF643F' : d.severity === 'warn' ? '#C98C47' : '#6BA38A';
                return (
                  <div
                    key={d.id}
                    className="rounded-[5px] border border-[#2F2E2A] bg-[#1F1E1B] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium" style={{ color: col }}>
                        {d.title}
                      </span>
                      <span className="font-mono-num text-[8.5px] uppercase text-[#7A7770]">
                        {d.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-[10.8px] leading-relaxed text-[#9C9890]">{d.summary}</p>
                    {d.fixAction && d.fixLabel && (
                      <button
                        type="button"
                        onClick={() => applyFix(d.fixAction!)}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-[4px] border border-[#3E3C36] bg-[#282723] px-2.5 py-1 font-mono-num text-[10px] font-medium text-[#ECEAE4] hover:border-[#C9B896]"
                      >
                        <Wrench className="h-3 w-3 text-[#C9B896]" />
                        {d.fixLabel}
                      </button>
                    )}
                  </div>
                );
              })}
            </motion.div>
          )}

          {tab === 'events' && (
            <motion.div
              key="events"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.14 }}
              className="space-y-1.5 font-mono-num"
            >
              {(frame?.events ?? []).map((ev) => {
                const col =
                  ev.severity === 'critical'
                    ? '#DF643F'
                    : ev.severity === 'warn'
                      ? '#C98C47'
                      : '#6BA38A';
                return (
                  <div
                    key={ev.id}
                    className="rounded-[4px] border border-[#2A2A27] bg-[#1C1C19] px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between text-[9.5px]">
                      <span className="font-medium" style={{ color: col }}>
                        {ev.title}
                      </span>
                      <span className="text-[#6F6D66]">{ev.timeSec.toFixed(1)}s</span>
                    </div>
                    <div className="mt-0.5 text-[9.5px] leading-snug text-[#8A877F]">
                      {ev.detail}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
};

const SpecRow: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="flex items-center justify-between">
    <span className="text-[#7A7770]">{label}</span>
    <span className="font-medium" style={{ color: accent ?? '#ECEAE4' }}>
      {value}
    </span>
  </div>
);

const ChaosBtn: React.FC<{
  icon: React.FC<{ className?: string }>;
  label: string;
  accent?: boolean;
  onClick: () => void;
}> = ({ icon: Icon, label, accent, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-2 rounded-[4px] border px-2.5 py-2 text-[11px] font-medium transition-colors ${
      accent
        ? 'border-[#DF643F]/45 bg-[#DF643F]/10 text-[#ECEAE4] hover:bg-[#DF643F]/20'
        : 'border-[#34332F] bg-[#201F1C] text-[#C9C6BE] hover:border-[#4D4B44] hover:text-[#ECEAE4]'
    }`}
  >
    <Icon className={`h-3.5 w-3.5 ${accent ? 'text-[#DF643F]' : 'text-[#C9B896]'}`} />
    {label}
  </button>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, format, onChange }) => (
  <div>
    <div className="mb-1.5 flex items-center justify-between font-mono-num text-[10px]">
      <span className="text-[#8A877F]">{label}</span>
      <span className="font-medium text-[#ECEAE4]">{format(value)}</span>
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

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between py-0.5 text-[11px] text-[#C9C6BE]"
  >
    <span>{label}</span>
    <span
      className="relative h-4 w-7 rounded-full transition-colors"
      style={{ backgroundColor: checked ? '#DF643F' : '#34332F' }}
    >
      <span
        className="absolute top-0.5 h-3 w-3 rounded-full bg-[#ECEAE4] transition-transform"
        style={{ left: checked ? 14 : 2 }}
      />
    </span>
  </button>
);
