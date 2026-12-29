import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Award, CheckCircle2, Hand, Route, Trophy, X } from 'lucide-react';
import { SCENARIOS } from '../sim/presets';
import { useNetForgeStore } from '../store/useNetForgeStore';

export const GuidedCoachOverlay: React.FC = () => {
  const guideActive = useNetForgeStore((s) => s.guideActive);
  const guideStepIdx = useNetForgeStore((s) => s.guideStepIdx);
  const guideJustPlaced = useNetForgeStore((s) => s.guideJustPlaced);
  const guideCompleted = useNetForgeStore((s) => s.guideCompleted);
  const activeScenarioId = useNetForgeStore((s) => s.activeScenarioId);
  const nextGuideStep = useNetForgeStore((s) => s.nextGuideStep);
  const stopGuide = useNetForgeStore((s) => s.stopGuide);
  const startChallenge = useNetForgeStore((s) => s.startChallenge);
  const startTrace = useNetForgeStore((s) => s.startTrace);

  if (!guideActive) return null;
  const sc = SCENARIOS.find((s) => s.id === activeScenarioId);
  const steps = sc?.guidedSteps ?? [];
  const step = steps[guideStepIdx];
  if (!sc || (!step && !guideCompleted)) return null;

  if (guideCompleted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        className="glass-panel pointer-events-auto absolute bottom-[126px] left-1/2 z-30 w-[min(520px,calc(100vw-32px))] -translate-x-1/2 rounded-[6px] border-[#6BA38A] p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#6BA38A]/50 bg-[#6BA38A]/18 text-[#6BA38A]">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <div className="font-mono-num text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#6BA38A]">
                Guided Tour Completed
              </div>
              <div className="text-[14px] font-semibold text-[#ECEAE4]">
                {sc.name} — Architecture Ready
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={stopGuide}
            className="flex h-6 w-6 items-center justify-center rounded-[4px] text-[#8A877F] hover:text-[#ECEAE4]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-3 space-y-1.5 rounded-[4px] border border-[#2A2A27] bg-[#141412] p-2.5">
          {steps.map((st, idx) => (
            <div key={idx} className="flex items-start gap-2 text-[11px] text-[#D5D1C8]">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6BA38A]" />
              <span>
                <strong className="text-[#ECEAE4]">{st.title}:</strong> {st.explanation}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              stopGuide();
              startTrace();
            }}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#3E3C36] bg-[#201F1C] px-3 py-1.5 font-mono-num text-[10px] font-medium text-[#C9B896] hover:border-[#C9B896]"
          >
            <Route className="h-3.5 w-3.5" />
            Trace 1 Request
          </button>
          {sc.isChallenge && (
            <button
              type="button"
              onClick={() => {
                stopGuide();
                startChallenge();
              }}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#ECEAE4] px-3 py-1.5 text-[11px] font-medium text-[#141413] hover:bg-white"
            >
              <Trophy className="h-3.5 w-3.5 text-[#DF643F]" />
              Run Challenge Test
            </button>
          )}
          <button
            type="button"
            onClick={stopGuide}
            className="rounded-[4px] border border-[#3E3C36] px-3 py-1.5 text-[11px] text-[#9C9890] hover:text-[#ECEAE4]"
          >
            Done
          </button>
        </div>
      </motion.div>
    );
  }

  const isLast = guideStepIdx >= steps.length - 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className="glass-panel pointer-events-auto absolute bottom-[126px] left-1/2 z-30 w-[min(480px,calc(100vw-32px))] -translate-x-1/2 rounded-[6px] border-[#C9B896]/60 p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono-num text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#C9B896]">
          {guideJustPlaced ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#6BA38A]" />
          ) : (
            <Hand className="h-3.5 w-3.5 text-[#DF643F]" />
          )}
          <span>
            Guided Build · Step {guideStepIdx + 1} / {steps.length} — {step.title}
          </span>
        </div>
        <button
          type="button"
          onClick={stopGuide}
          title="Close guided tour"
          className="flex h-6 w-6 items-center justify-center rounded-[4px] text-[#8A877F] hover:text-[#ECEAE4]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {!guideJustPlaced ? (
        <p className="mt-2 text-[11.5px] leading-relaxed text-[#ECEAE4]">
          {step.instruction}
        </p>
      ) : (
        <div className="mt-2.5 space-y-2 rounded-[4px] border border-[#2A2A27] bg-[#141412] p-2.5">
          <div className="text-[11.5px] leading-relaxed text-[#ECEAE4]">
            <span className="font-semibold text-[#6BA38A]">Why this works: </span>
            {step.explanation}
          </div>
          <div className="text-[11px] leading-relaxed text-[#D5D1C8]">
            <span className="font-mono-num text-[9px] uppercase tracking-[0.08em] text-[#C9B896]">
              Real-Time Example:{' '}
            </span>
            {step.realTimeExample}
          </div>
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={nextGuideStep}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#ECEAE4] px-3 py-1.5 text-[11px] font-medium text-[#141413] hover:bg-white"
            >
              <span>{isLast ? 'Finish Tour' : 'Next Step'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};
