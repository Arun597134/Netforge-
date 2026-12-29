import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TopBar } from './components/TopBar';
import { ComponentTray } from './components/ComponentTray';
import { RightPanel } from './components/RightPanel';
import { NetForgeWorkbench } from './components/NetForgeWorkbench';
import { IntroOverlay } from './components/IntroOverlay';
import { ChallengeModal } from './components/ChallengeModal';
import { TraceOverlay } from './components/TraceOverlay';
import { BattleModal } from './components/BattleModal';
import { CodeExportModal } from './components/CodeExportModal';
import { EstimatorModal } from './components/EstimatorModal';
import { GuidedCoachOverlay } from './components/GuidedCoachOverlay';
import { IncidentBanner } from './components/IncidentBanner';
import { SiteAnalyzerModal } from './components/SiteAnalyzerModal';
import { DiagramModal } from './components/DiagramModal';
import { InterviewModal } from './components/InterviewModal';
import { WorkspaceTourOverlay } from './components/WorkspaceTourOverlay';
import { useSimRunner } from './hooks/useSimRunner';
import { useNetForgeStore } from './store/useNetForgeStore';
import { SCENARIOS } from './sim/presets';
import { decodeTopologyFromHash } from './utils/share';
import { exportArchitecturePng } from './utils/exportPng';

function NetForgeWorkspace() {
  useSimRunner();

  const showIntro = useNetForgeStore((s) => s.showIntro);
  const challengeResult = useNetForgeStore((s) => s.challengeResult);
  const demoCaption = useNetForgeStore((s) => s.demoCaption);
  const toast = useNetForgeStore((s) => s.toast);
  const shockFlash = useNetForgeStore((s) => s.shockFlash);
  const loadScenario = useNetForgeStore((s) => s.loadScenario);
  const dismissIntro = useNetForgeStore((s) => s.dismissIntro);

  useEffect(() => {
    const shared = decodeTopologyFromHash();
    if (shared) {
      loadScenario(shared.scenarioId, shared.nodes, shared.edges);
      dismissIntro(undefined, true);
    }
  }, [loadScenario, dismissIntro]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        const st = useNetForgeStore.getState();
        st.setRunning(!st.running);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleExportPng = () => {
    const st = useNetForgeStore.getState();
    const sc = SCENARIOS.find((s) => s.id === st.activeScenarioId) ?? SCENARIOS[0];
    exportArchitecturePng(sc.name, st.nodes, st.edges, st.frame);
    st.showToast('Architecture snapshot exported', 'ok');
  };

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#131312]">
      {!showIntro && <TopBar onExportPng={handleExportPng} />}

      <main className="relative flex-1 overflow-hidden">
        <NetForgeWorkbench />
        <AnimatePresence>
          {!showIntro && (
            <>
              <TraceOverlay key="trace-overlay" />
              <IncidentBanner key="incident-banner" />
              <GuidedCoachOverlay key="guided-coach" />
              <RightPanel key="right-panel" />
              <ComponentTray key="component-tray" />
            </>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {shockFlash && (
          <motion.div
            key={shockFlash.id}
            initial={{ opacity: 0.28 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="pointer-events-none fixed inset-0 z-40"
            style={{ boxShadow: `inset 0 0 110px ${shockFlash.color}` }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="glass-panel pointer-events-none fixed left-1/2 top-[68px] z-50 flex -translate-x-1/2 items-center gap-2 rounded-[5px] border-[#3C3B36] px-3.5 py-1.5 font-mono-num text-[11px] font-medium text-[#ECEAE4]"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor:
                  toast.tone === 'crit'
                    ? '#DF643F'
                    : toast.tone === 'warn'
                      ? '#C98C47'
                      : '#6BA38A',
              }}
            />
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 15s Auto-Demo Narration Pill */}
      <AnimatePresence>
        {demoCaption && (
          <motion.div
            key={demoCaption}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="glass-panel pointer-events-none fixed left-1/2 top-[112px] z-40 flex -translate-x-1/2 items-center gap-2 rounded-[5px] border-[#DF643F]/60 px-4 py-2 font-mono-num text-[11px] font-medium text-[#ECEAE4]"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#DF643F]" />
            {demoCaption}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{showIntro && <IntroOverlay />}</AnimatePresence>

      <AnimatePresence>{challengeResult && <ChallengeModal />}</AnimatePresence>
      <AnimatePresence>
        <BattleModal />
      </AnimatePresence>
      <AnimatePresence>
        <CodeExportModal />
      </AnimatePresence>
      <AnimatePresence>
        <EstimatorModal />
      </AnimatePresence>
      <AnimatePresence>
        <SiteAnalyzerModal />
      </AnimatePresence>
      <AnimatePresence>
        <DiagramModal />
      </AnimatePresence>
      <AnimatePresence>
        <InterviewModal />
      </AnimatePresence>
      <InterviewHudPill />
      <WorkspaceTourOverlay />
    </div>
  );
}

function InterviewHudPill() {
  const activeInterviewId = useNetForgeStore((s) => s.activeInterviewId);
  const interviewEndsAt = useNetForgeStore((s) => s.interviewEndsAt);
  const setInterviewOpen = useNetForgeStore((s) => s.setInterviewOpen);
  const [secsLeft, setSecsLeft] = useState(0);

  useEffect(() => {
    if (!activeInterviewId || !interviewEndsAt) return;
    const tick = () => setSecsLeft(Math.max(0, Math.ceil((interviewEndsAt - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeInterviewId, interviewEndsAt]);

  if (!activeInterviewId) return null;
  const mins = Math.floor(secsLeft / 60);
  const secs = String(secsLeft % 60).padStart(2, '0');

  return (
    <div className="glass-panel fixed left-1/2 top-[64px] z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-[5px] border-[#DF643F]/60 px-3 py-1.5 font-mono-num text-[11px] text-[#ECEAE4]">
      <span className="h-2 w-2 animate-pulse rounded-full bg-[#DF643F]" />
      <span>
        Interview · {mins}:{secs}
      </span>
      <button
        type="button"
        onClick={() => setInterviewOpen(true)}
        className="rounded-[3px] bg-[#ECEAE4] px-2 py-0.5 text-[10px] font-semibold text-[#141413] hover:bg-white"
      >
        Submit &amp; Grade
      </button>
    </div>
  );
}

export default function App() {
  return <NetForgeWorkspace />;
}
