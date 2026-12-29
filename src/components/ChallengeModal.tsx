import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Check, RotateCcw, Share2, X } from 'lucide-react';
import { useNetForgeStore } from '../store/useNetForgeStore';
import { encodeTopologyToHash } from '../utils/share';

const GRADE_COLOR: Record<string, string> = {
  S: '#6BA38A',
  A: '#C9B896',
  B: '#C98C47',
  C: '#DF643F',
  F: '#B84435',
};

export const ChallengeModal: React.FC = () => {
  const result = useNetForgeStore((s) => s.challengeResult);
  const clearChallengeResult = useNetForgeStore((s) => s.clearChallengeResult);
  const startChallenge = useNetForgeStore((s) => s.startChallenge);
  const showToast = useNetForgeStore((s) => s.showToast);

  if (!result) return null;
  const accent = GRADE_COLOR[result.grade] ?? '#ECEAE4';

  const handleShare = async () => {
    const st = useNetForgeStore.getState();
    const hash = encodeTopologyToHash({
      scenarioId: st.activeScenarioId,
      nodes: st.nodes,
      edges: st.edges,
    });
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    const text = `NetForge — ${result.scenarioName}: Grade ${result.grade} (${result.score}/100) at $${result.finalCost}/mo. ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Score & link copied', 'ok');
    } catch {
      showToast('Link updated in URL bar', 'ok');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0C0B]/75 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="glass-panel relative w-full max-w-md rounded-[6px] p-6"
      >
        <button
          type="button"
          onClick={clearChallengeResult}
          className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-[4px] text-[#7A7770] hover:bg-[#262522] hover:text-[#ECEAE4]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-4">
          <motion.div
            initial={{ scale: 1.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, type: 'spring', stiffness: 320, damping: 22 }}
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[5px] border font-display text-5xl font-semibold"
            style={{
              borderColor: `${accent}66`,
              backgroundColor: `${accent}16`,
              color: accent,
            }}
          >
            {result.grade}
          </motion.div>
          <div>
            <div className="font-mono-num text-[9.5px] uppercase tracking-[0.16em] text-[#8A877F]">
              Stress Test Complete
            </div>
            <h2 className="font-display text-2xl font-medium text-[#ECEAE4]">
              {result.scenarioName}
            </h2>
            <div className="mt-0.5 font-mono-num text-[12px]" style={{ color: accent }}>
              {result.score} / 100
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2 rounded-[5px] border border-[#2A2A27] bg-[#141412] p-3 font-mono-num text-[11px]">
          <CheckRow label="Avg P99 Latency" value={`${Math.round(result.avgP99Ms)}ms`} ok={result.passedLatency} />
          <CheckRow label="Avg Error Rate" value={`${result.avgErrorPct.toFixed(2)}%`} ok={result.passedError} />
          <CheckRow
            label="Monthly Cost"
            value={`$${Math.round(result.finalCost).toLocaleString()} / $${result.budgetCap.toLocaleString()}`}
            ok={result.passedBudget}
          />
          <div className="flex items-center justify-between border-t border-[#2A2A27] pt-2 text-[10px] text-[#8A877F]">
            <span>Peak {Math.round(result.peakRps).toLocaleString()} rps</span>
            <span>Dropped {result.droppedTotal.toLocaleString()}</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              clearChallengeResult();
              startChallenge();
            }}
            className="flex items-center justify-center gap-2 rounded-[4px] border border-[#34332F] bg-[#201F1C] py-2.5 text-[12px] font-medium text-[#ECEAE4] hover:border-[#4D4B44]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Re-Run
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center justify-center gap-2 rounded-[4px] bg-[#ECEAE4] py-2.5 text-[12px] font-medium text-[#141413] hover:bg-white"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share Result
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

const CheckRow: React.FC<{ label: string; value: string; ok: boolean }> = ({
  label,
  value,
  ok,
}) => (
  <div className="flex items-center justify-between">
    <span className="flex items-center gap-2 text-[#9C9890]">
      {ok ? (
        <Check className="h-3.5 w-3.5 text-[#6BA38A]" />
      ) : (
        <AlertCircle className="h-3.5 w-3.5 text-[#DF643F]" />
      )}
      {label}
    </span>
    <span className="font-medium" style={{ color: ok ? '#6BA38A' : '#DF643F' }}>
      {value}
    </span>
  </div>
);
