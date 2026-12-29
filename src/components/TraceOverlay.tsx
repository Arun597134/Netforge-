import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Play, Pause, Route, X } from 'lucide-react';
import { useNetForgeStore } from '../store/useNetForgeStore';

export const TraceOverlay: React.FC = () => {
  const traceActive = useNetForgeStore((s) => s.traceActive);
  const tracePath = useNetForgeStore((s) => s.tracePath);
  const traceStepIdx = useNetForgeStore((s) => s.traceStepIdx);
  const stepTrace = useNetForgeStore((s) => s.stepTrace);
  const stopTrace = useNetForgeStore((s) => s.stopTrace);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!traceActive || !autoPlay || tracePath.length === 0) return;
    const t = setInterval(() => {
      const st = useNetForgeStore.getState();
      if (st.traceStepIdx >= st.tracePath.length - 1) {
        setAutoPlay(false);
        return;
      }
      st.stepTrace(1);
    }, 2400);
    return () => clearInterval(t);
  }, [traceActive, autoPlay, tracePath.length]);

  if (!traceActive || tracePath.length === 0) return null;
  const step = tracePath[traceStepIdx];
  const totalLat = tracePath.slice(0, traceStepIdx + 1).reduce((a, b) => a + b.latencyMs, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="glass-panel absolute left-1/2 top-4 z-30 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 rounded-[6px] p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#C9B896]">
          <Route className="h-3.5 w-3.5 text-[#DF643F]" />
          <span>
            Request Trace · Hop {traceStepIdx + 1} / {tracePath.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono-num text-[10px] text-[#8A877F]">
            Cumulative {totalLat}ms
          </span>
          <button
            type="button"
            onClick={() => setAutoPlay((a) => !a)}
            title={autoPlay ? 'Pause auto-ride' : 'Auto-ride'}
            className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-[#34332F] bg-[#201F1C] text-[#ECEAE4] hover:border-[#C9B896]"
          >
            {autoPlay ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={stopTrace}
            title="Exit trace"
            className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-[#34332F] bg-[#201F1C] text-[#8A877F] hover:text-[#ECEAE4]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* HTTP Waterfall Progress Pills */}
      <div className="mt-2.5 flex items-center gap-1">
        {tracePath.map((s, idx) => {
          const active = idx === traceStepIdx;
          const past = idx < traceStepIdx;
          const col =
            s.status === 'critical' || s.status === 'dead'
              ? '#DF643F'
              : active
                ? '#C9B896'
                : past
                  ? '#6BA38A'
                  : '#32312D';
          return (
            <button
              key={s.nodeId}
              type="button"
              onClick={() => {
                setAutoPlay(false);
                stepTrace(idx - traceStepIdx);
              }}
              className="group flex flex-1 flex-col items-start gap-1 text-left"
            >
              <div
                className="h-1.5 w-full rounded-[2px] transition-all"
                style={{ backgroundColor: col }}
              />
              <span
                className={`truncate font-mono-num text-[8.5px] ${
                  active ? 'font-semibold text-[#ECEAE4]' : 'text-[#7A7770]'
                }`}
              >
                {s.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Current Hop Plain-English Narration */}
      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-[4px] border border-[#2A2A27] bg-[#141412] px-3 py-2">
        <p className="text-[11.5px] leading-relaxed text-[#ECEAE4]">{step.narration}</p>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={traceStepIdx === 0}
            onClick={() => {
              setAutoPlay(false);
              stepTrace(-1);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#34332F] bg-[#201F1C] text-[#ECEAE4] disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={traceStepIdx >= tracePath.length - 1}
            onClick={() => {
              setAutoPlay(false);
              stepTrace(1);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#34332F] bg-[#201F1C] text-[#ECEAE4] disabled:opacity-35"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
