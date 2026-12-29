import React, { useEffect, useLayoutEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Compass, Sparkles, X } from 'lucide-react';
import { useNetForgeStore } from '../store/useNetForgeStore';

export const TOUR_STORAGE_KEY = 'netforge_workspace_tour_seen_v1';

interface TourStep {
  id: string;
  selector: string | null;
  tag: string;
  title: string;
  description: string;
  tip: string;
  openRightPanel?: boolean;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    selector: null,
    tag: '01 / STUDIO OVERVIEW',
    title: 'Welcome to NetForge Studio',
    description:
      'Every section on this screen represents a real part of backend engineering. Let’s take a quick 30-second tour so you know what each panel is for before you start building.',
    tip: 'Use Next / Back or arrow keys. You can replay this guide anytime from the "Tour" button in the top bar.',
  },
  {
    id: 'topbar-left',
    selector: '[data-tour="topbar-left"]',
    tag: '02 / SCENARIOS, SAVES & REGION',
    title: 'Blank Custom Design, Blueprints & Saved Builds',
    description:
      'Start a "New Blank Custom Design" from zero, save & reload your own builds, or explore company blueprints (Netflix, WhatsApp, Uber), crash challenges, and Learn labs. Switch US / EU / IN to see cross-ocean fiber latency.',
    tip: 'Use "New Blank Custom Design" to build from scratch, or load a Blueprint first to study a working system.',
  },
  {
    id: 'topbar-kpis',
    selector: '[data-tour="topbar-kpis"]',
    tag: '03 / LIVE TELEMETRY',
    title: 'Real-Time System Vitals',
    description:
      'Watch live throughput (RPS), tail latency (P99), success rate (OK %), and estimated monthly cloud cost. Metrics turn terracotta when services overload and sage when healthy.',
    tip: 'A healthy architecture keeps P99 low and OK near 100% even during traffic spikes.',
  },
  {
    id: 'topbar-tools',
    selector: '[data-tour="topbar-tools"]',
    tag: '04 / ARCHITECTURE TOOLS',
    title: 'Analyze URL, 2D Diagram, Interview & Exports',
    description:
      'Control simulation playback, inspect any live website stack in "Analyze URL", view a 2D SVG/Mermaid "Diagram", take a timed "Interview" with a graded Report Card, run A/B comparisons, estimate capacity, or export Docker/NGINX code.',
    tip: 'Try "Analyze URL" with github.com or vercel.com for live DNS + HTTP header proof, or test yourself in "Interview".',
  },
  {
    id: 'canvas-controls',
    selector: '[data-tour="canvas-controls"]',
    tag: '05 / 3D STAGE & TRACE',
    title: '3D Backend Stage & Request Tracer',
    description:
      'The center 3D stage shows live traffic flowing behind your screen. Drag to orbit, scroll to zoom, and click any 3D component to inspect it. Use "Link" to connect services, "Trace 1 Req" to follow a packet, or "Auto-Demo" for a 15s showcase.',
    tip: 'Click any 3D node or connection wire to inspect latency, queue depth, or sever a link.',
  },
  {
    id: 'component-tray',
    selector: '[data-tour="component-tray"]',
    tag: '06 / COMPONENT PALETTE',
    title: '18 Building Blocks & Replay Timeline',
    description:
      'Click or drag any infrastructure block (GeoDNS, WAF, CDN, Balancer, API, Queue, Cache, Primary DB, Shard, Replica, S3) onto the 3D stage. Scrub the timeline bar above it to replay past traffic spikes.',
    tip: 'Hover any component icon to see a quick summary of what it does.',
  },
  {
    id: 'right-panel',
    selector: '[data-tour="right-panel"]',
    tag: '07 / ENGINEERING WORKBENCH',
    title: 'Node Inspector, Learn, Chaos & Audit',
    description:
      'Your right-hand drawer has 5 tabs: "Node" tunes capacity & swaps stacks (PostgreSQL vs MongoDB, Kafka vs RabbitMQ), "Learn" gives guided hand-coach lessons, "Chaos" injects spikes or kills nodes, and "Audit" + "Logs" explain why crashes happen.',
    tip: 'Open "Audit" whenever your OK % drops — it tells you the exact bottleneck and offers a 1-click fix.',
    openRightPanel: true,
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const WorkspaceTourOverlay: React.FC = () => {
  const tourOpen = useNetForgeStore((s) => s.tourOpen);
  const setTourOpen = useNetForgeStore((s) => s.setTourOpen);
  const setRightOpen = useNetForgeStore((s) => s.setRightOpen);
  const showToast = useNetForgeStore((s) => s.showToast);

  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  useEffect(() => {
    if (tourOpen) {
      setStepIdx(0);
    }
  }, [tourOpen]);

  useEffect(() => {
    if (!tourOpen) return;
    if (step.openRightPanel) {
      setRightOpen(true);
    }
  }, [tourOpen, step.openRightPanel, setRightOpen]);

  useLayoutEffect(() => {
    if (!tourOpen) return;

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!step.selector) {
        setTargetRect(null);
        return;
      }
      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        setTargetRect(null);
        return;
      }
      const pad = 8;
      setTargetRect({
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: r.width + pad * 2,
        height: r.height + pad * 2,
      });
    };

    measure();
    const timer = window.setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
    };
  }, [tourOpen, step.selector, stepIdx]);

  const finishTour = (completed: boolean) => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setTourOpen(false);
    if (completed) {
      showToast('Studio tour complete — click "Tour" anytime to replay', 'ok');
    }
  };

  useEffect(() => {
    if (!tourOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishTour(false);
      } else if (e.key === 'ArrowRight') {
        if (stepIdx < TOUR_STEPS.length - 1) setStepIdx((i) => i + 1);
        else finishTour(true);
      } else if (e.key === 'ArrowLeft') {
        if (stepIdx > 0) setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!tourOpen) return null;

  // Compute smart card placement near the highlighted element
  const cardWidth = Math.min(390, viewport.w - 24);
  const cardHeightEstimate = 250;
  let cardStyle: React.CSSProperties;

  if (!targetRect) {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardWidth,
      maxHeight: 'calc(100dvh - 24px)',
      overflowY: 'auto',
    };
  } else {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceLeft = targetRect.left;

    if (step.id === 'right-panel' && spaceLeft > cardWidth + 24) {
      cardStyle = {
        top: Math.max(70, Math.min(targetRect.top + 16, viewport.h - cardHeightEstimate - 24)),
        left: targetRect.left - cardWidth - 16,
        width: cardWidth,
      };
    } else if (viewport.w < 640) {
      // On mobile screens, pin cleanly to bottom or top opposite the spotlight
      const inUpperHalf = targetRect.top + targetRect.height / 2 < viewport.h / 2;
      cardStyle = inUpperHalf
        ? {
            bottom: 12,
            left: (viewport.w - cardWidth) / 2,
            width: cardWidth,
            maxHeight: 'calc(100dvh - 24px)',
            overflowY: 'auto',
          }
        : {
            top: 12,
            left: (viewport.w - cardWidth) / 2,
            width: cardWidth,
            maxHeight: 'calc(100dvh - 24px)',
            overflowY: 'auto',
          };
    } else if (spaceBelow < cardHeightEstimate && spaceAbove > cardHeightEstimate) {
      cardStyle = {
        top: Math.max(16, targetRect.top - cardHeightEstimate - 14),
        left: Math.min(Math.max(16, targetRect.left + targetRect.width / 2 - cardWidth / 2), viewport.w - cardWidth - 16),
        width: cardWidth,
      };
    } else {
      cardStyle = {
        top: Math.min(Math.max(16, targetRect.top + targetRect.height + 14), viewport.h - cardHeightEstimate - 16),
        left: Math.min(Math.max(16, targetRect.left + targetRect.width / 2 - cardWidth / 2), viewport.w - cardWidth - 16),
        width: cardWidth,
      };
    }
  }

  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Workspace guided tour">
        {/* Backdrop or Spotlight Cutout */}
        {targetRect ? (
          <motion.div
            key={`spot-${step.id}`}
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="pointer-events-none fixed rounded-[7px] border border-[#C9B896] transition-none"
            style={{
              boxShadow: '0 0 0 9999px rgba(10, 10, 9, 0.76), 0 0 28px rgba(201, 184, 150, 0.22)',
            }}
          />
        ) : (
          <div className="fixed inset-0 bg-[#0A0A09]/78 backdrop-blur-[2px]" />
        )}

        {/* Click blocker so user interacts with tour controls */}
        <div
          className="fixed inset-0"
          onClick={() => finishTour(false)}
          aria-hidden="true"
        />

        {/* Editorial Tour Card */}
        <motion.div
          key={step.id}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          style={cardStyle}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-[75] rounded-[8px] border border-[#3B3934] bg-[#181816]/96 p-5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#C9B896]">
              <Compass className="h-3.5 w-3.5" />
              <span>{step.tag}</span>
            </div>
            <button
              type="button"
              onClick={() => finishTour(false)}
              title="Skip tour"
              className="flex h-6 w-6 items-center justify-center rounded-[4px] text-[#8A877F] transition-colors hover:bg-[#262522] hover:text-[#ECEAE4]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <h3 className="mt-2.5 font-display text-[17px] font-medium tracking-[-0.01em] text-[#ECEAE4]">
            {step.title}
          </h3>

          <p className="mt-2 text-[12.5px] leading-relaxed text-[#B5B1A8]">
            {step.description}
          </p>

          <div className="mt-3 flex items-start gap-2 rounded-[5px] border border-[#2C2B27] bg-[#121210] px-3 py-2">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6BA38A]" />
            <p className="text-[11px] leading-snug text-[#9C9890]">{step.tip}</p>
          </div>

          {/* Footer: Progress dots + Nav */}
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#282723] pt-3">
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Go to step ${idx + 1}`}
                  onClick={() => setStepIdx(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIdx
                      ? 'w-5 bg-[#C9B896]'
                      : idx < stepIdx
                        ? 'w-1.5 bg-[#6BA38A]'
                        : 'w-1.5 bg-[#383631]'
                  }`}
                />
              ))}
              <span className="ml-1.5 font-mono-num text-[10px] text-[#7A7770]">
                {stepIdx + 1}/{TOUR_STEPS.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {stepIdx > 0 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="flex items-center gap-1 rounded-[5px] border border-[#32312C] bg-[#201F1C] px-2.5 py-1.5 text-[11px] font-medium text-[#B5B1A8] transition-colors hover:border-[#4B4942] hover:text-[#ECEAE4]"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => finishTour(false)}
                  className="px-2 py-1.5 text-[11px] text-[#7A7770] transition-colors hover:text-[#ECEAE4]"
                >
                  Skip
                </button>
              )}

              <button
                type="button"
                onClick={() => (isLast ? finishTour(true) : setStepIdx((i) => i + 1))}
                className="flex items-center gap-1.5 rounded-[5px] bg-[#ECEAE4] px-3.5 py-1.5 text-[11.5px] font-medium text-[#141413] transition-colors hover:bg-white"
              >
                <span>{isLast ? 'Start Building' : 'Next'}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
