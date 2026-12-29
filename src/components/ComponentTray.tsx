import React from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Archive,
  Clock,
  Compass,
  Cpu,
  Database,
  Flame,
  Gauge,
  GitFork,
  Globe,
  HardDrive,
  Layers,
  Pointer,
  Radio,
  Search,
  ServerCog,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Split,
  Zap,
} from 'lucide-react';
import { CATALOG_ORDER, NODE_CATALOG } from '../sim/catalog';
import { SCENARIOS } from '../sim/presets';
import type { InfraNodeKind } from '../sim/types';
import { useNetForgeStore } from '../store/useNetForgeStore';

const ICONS: Record<InfraNodeKind, React.FC<{ className?: string }>> = {
  traffic: Globe,
  dns: Compass,
  waf: Shield,
  cdn: Layers,
  apiGateway: ShieldCheck,
  rateLimiter: Gauge,
  loadBalancer: GitFork,
  circuitBreaker: ShieldAlert,
  appServer: Cpu,
  queue: Activity,
  pubsub: Share2,
  worker: ServerCog,
  cache: Zap,
  search: Search,
  database: Database,
  shard: Split,
  replica: HardDrive,
  objectStorage: Archive,
};

const TRAY_LABELS: Record<InfraNodeKind, string> = {
  traffic: 'Users',
  dns: 'GeoDNS',
  waf: 'WAF',
  cdn: 'CDN',
  apiGateway: 'Gateway',
  rateLimiter: 'Limiter',
  loadBalancer: 'Balancer',
  circuitBreaker: 'Breaker',
  appServer: 'API',
  queue: 'Queue',
  pubsub: 'Pub/Sub',
  worker: 'Worker',
  cache: 'Cache',
  search: 'Search',
  database: 'Primary',
  shard: 'Shard DB',
  replica: 'Replica',
  objectStorage: 'S3 Store',
};

// Keep Flame imported cleanly if needed
void Flame;

export const ComponentTray: React.FC = () => {
  const addNode = useNetForgeStore((s) => s.addNode);
  const history = useNetForgeStore((s) => s.history);
  const replayIndex = useNetForgeStore((s) => s.replayIndex);
  const setReplayIndex = useNetForgeStore((s) => s.setReplayIndex);
  const setRunning = useNetForgeStore((s) => s.setRunning);
  const guideActive = useNetForgeStore((s) => s.guideActive);
  const guideStepIdx = useNetForgeStore((s) => s.guideStepIdx);
  const guideJustPlaced = useNetForgeStore((s) => s.guideJustPlaced);
  const activeScenarioId = useNetForgeStore((s) => s.activeScenarioId);

  const sc = SCENARIOS.find((s) => s.id === activeScenarioId);
  const targetKind =
    guideActive && !guideJustPlaced ? sc?.guidedSteps?.[guideStepIdx]?.targetKind : undefined;

  const maxIdx = Math.max(0, history.length - 1);
  const currentIdx = replayIndex === null ? maxIdx : Math.min(replayIndex, maxIdx);
  const currentTime = history[currentIdx]?.timeSec ?? 0;

  return (
    <motion.div
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 80, opacity: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      data-tour="component-tray"
      className="pointer-events-none absolute bottom-2 left-2 right-2 z-20 flex flex-col items-center gap-1.5 pb-[env(safe-area-inset-bottom)] sm:bottom-3.5 sm:left-4 sm:right-4 sm:gap-2"
    >
      {/* Ultra-minimal editorial replay scrubber */}
      <div className="glass-panel pointer-events-auto flex h-7 w-full max-w-[760px] items-center gap-3 rounded-[5px] px-3">
        {replayIndex !== null ? (
          <button
            type="button"
            onClick={() => {
              setReplayIndex(null);
              setRunning(true);
            }}
            className="flex shrink-0 items-center gap-1 font-mono-num text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#C98C47]"
          >
            <Radio className="h-3 w-3" />
            Live
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5 font-mono-num text-[9.5px] uppercase tracking-[0.08em] text-[#6BA38A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6BA38A]" />
            <span>Live</span>
          </div>
        )}

        <div className="relative h-3 flex-1 overflow-hidden rounded-[2px] bg-[#111110]">
          <div className="flex h-full w-full items-end gap-[1px]">
            {history.slice(-120).map((s, idx) => {
              const startIdx = Math.max(0, history.length - 120);
              const hPct = Math.min(100, Math.max(18, (s.incomingRps / 35000) * 100));
              const col =
                s.errorRate > 0.08 ? '#DF643F' : s.errorRate > 0.015 ? '#C98C47' : '#6BA38A';
              return (
                <div
                  key={idx}
                  className="flex-1"
                  style={{
                    height: `${hPct}%`,
                    backgroundColor: col,
                    opacity: startIdx + idx <= currentIdx ? 0.68 : 0.14,
                  }}
                />
              );
            })}
          </div>
          <input
            type="range"
            min={0}
            max={maxIdx}
            value={currentIdx}
            disabled={history.length < 2}
            onChange={(e) => {
              const v = Number(e.target.value);
              setReplayIndex(v >= maxIdx ? null : v);
            }}
            aria-label="Replay timeline"
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
          />
          {history.length > 1 && (
            <div
              className="pointer-events-none absolute bottom-0 top-0 w-[1.5px] bg-[#ECEAE4]"
              style={{ left: `${(currentIdx / Math.max(1, maxIdx)) * 100}%` }}
            />
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 font-mono-num text-[9.5px] text-[#8A877F]">
          <Clock className="h-3 w-3" />
          <span>{currentTime.toFixed(1)}s</span>
        </div>
      </div>

      {/* Quiet Matte Editorial 18-Component Bar */}
      <div className="glass-panel pointer-events-auto flex max-w-full touch-pan-x items-center gap-0.5 overflow-x-auto rounded-[6px] p-1 no-scrollbar">
        {CATALOG_ORDER.map((kind) => {
          const entry = NODE_CATALOG[kind];
          const Icon = ICONS[kind];
          const isGuidedTarget = targetKind === kind;
          return (
            <div key={kind} className="relative shrink-0">
              {isGuidedTarget && (
                <motion.div
                  animate={{ y: [-4, 2, -4] }}
                  transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                  className="pointer-events-none absolute -top-7 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-[4px] border border-[#DF643F] bg-[#191917] px-1.5 py-0.5 font-mono-num text-[8.5px] font-semibold text-[#ECEAE4] shadow-lg"
                >
                  <Pointer className="h-3 w-3 rotate-180 text-[#DF643F]" />
                  <span>Click</span>
                </motion.div>
              )}
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/netforge-kind', kind);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onClick={() => addNode(kind)}
                title={`${entry.name} — ${entry.description}`}
                className={`group flex w-[58px] flex-col items-center gap-1 rounded-[4px] border px-1 py-1.5 transition-colors active:scale-[0.97] ${
                  isGuidedTarget
                    ? 'border-[#DF643F] bg-[#DF643F]/20 text-[#ECEAE4]'
                    : 'border-transparent text-[#9C9890] hover:border-[#3A3833] hover:bg-[#23221F] hover:text-[#ECEAE4]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 transition-colors ${
                    isGuidedTarget ? 'text-[#DF643F]' : 'group-hover:text-[#DF643F]'
                  }`}
                />
                <span className="w-full truncate text-center text-[8.5px] font-medium">
                  {TRAY_LABELS[kind]}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};
