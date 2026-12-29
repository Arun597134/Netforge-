import React, { useState } from 'react';
import {
  BookmarkPlus,
  Briefcase,
  Calculator,
  ChevronDown,
  Code2,
  Download,
  FilePlus2,
  GitCompare,
  Globe,
  HelpCircle,
  Menu,
  Network,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SCENARIOS } from '../sim/presets';
import { useNetForgeStore } from '../store/useNetForgeStore';
import { encodeTopologyToHash } from '../utils/share';
import {
  deleteSavedArchitecture,
  listSavedArchitectures,
  saveArchitectureToLibrary,
  type SavedArchitecture,
} from '../utils/savedLibrary';

function fmtCompact(v: number): string {
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return `${Math.round(v)}`;
}

interface TopBarProps {
  onExportPng: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onExportPng }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [savedList, setSavedList] = useState<SavedArchitecture[]>(() => listSavedArchitectures());

  const activeScenarioId = useNetForgeStore((s) => s.activeScenarioId);
  const running = useNetForgeStore((s) => s.running);
  const speed = useNetForgeStore((s) => s.speed);
  const replayIndex = useNetForgeStore((s) => s.replayIndex);
  const soundEnabled = useNetForgeStore((s) => s.soundEnabled);
  const challengeRunning = useNetForgeStore((s) => s.challengeRunning);
  const frame = useNetForgeStore((s) =>
    s.replayIndex !== null ? s.history[s.replayIndex]?.frame : s.frame
  );
  const setRunning = useNetForgeStore((s) => s.setRunning);
  const setSpeed = useNetForgeStore((s) => s.setSpeed);
  const loadScenario = useNetForgeStore((s) => s.loadScenario);
  const resetScenario = useNetForgeStore((s) => s.resetScenario);
  const toggleSound = useNetForgeStore((s) => s.toggleSound);
  const startChallenge = useNetForgeStore((s) => s.startChallenge);
  const setBattleOpen = useNetForgeStore((s) => s.setBattleOpen);
  const setCodeExportOpen = useNetForgeStore((s) => s.setCodeExportOpen);
  const setEstimatorOpen = useNetForgeStore((s) => s.setEstimatorOpen);
  const setAnalyzerOpen = useNetForgeStore((s) => s.setAnalyzerOpen);
  const setDiagramOpen = useNetForgeStore((s) => s.setDiagramOpen);
  const setInterviewOpen = useNetForgeStore((s) => s.setInterviewOpen);
  const loadGeneratedTopology = useNetForgeStore((s) => s.loadGeneratedTopology);
  const setTourOpen = useNetForgeStore((s) => s.setTourOpen);
  const setTrafficRegion = useNetForgeStore((s) => s.setTrafficRegion);
  const trafficRegion = useNetForgeStore(
    (s) => s.nodes.find((n) => n.kind === 'traffic')?.config.region ?? 'us-east'
  );
  const showToast = useNetForgeStore((s) => s.showToast);

  const scenario = SCENARIOS.find((s) => s.id === activeScenarioId) ?? SCENARIOS[0];
  const sys = frame?.system;
  const errPct = (sys?.errorRate ?? 0) * 100;
  const okPct = Math.max(0, 100 - errPct);
  const p99 = sys?.p99Ms ?? 0;
  const cost = sys?.costPerMonth ?? 0;
  const overBudget = scenario.isChallenge && cost > scenario.budgetCap;
  const remaining = Math.max(0, scenario.durationSec - (sys?.timeSec ?? 0));

  const handleShare = async () => {
    const st = useNetForgeStore.getState();
    const hash = encodeTopologyToHash({
      scenarioId: st.activeScenarioId,
      nodes: st.nodes,
      edges: st.edges,
    });
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(url);
      showToast('Architecture link copied', 'ok');
    } catch {
      showToast('Link updated in URL bar', 'ok');
    }
  };

  return (
    <>
      <header className="relative z-30 flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-[#2A2A27] bg-[#161614] px-2.5 sm:gap-4 sm:px-4">
      {/* Left: Brand + Scenario */}
      <div data-tour="topbar-left" className="flex min-w-0 items-center gap-2 sm:gap-3.5">
        <div className="flex shrink-0 items-center gap-1.5 font-display text-[11.5px] font-semibold tracking-[0.16em] text-[#ECEAE4] sm:gap-2 sm:text-[13px] sm:tracking-[0.2em]">
          <span className="h-2 w-2 rounded-[2px] bg-[#DF643F]" />
          <span>NETFORGE</span>
        </div>

        <div className="hidden h-4 w-[1px] bg-[#2D2C28] sm:block" />

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] px-2 py-1.5 text-[11px] font-medium text-[#ECEAE4] transition-colors hover:border-[#4B4942] sm:gap-2 sm:px-2.5 sm:text-[11.5px]"
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: scenario.isChallenge ? '#DF643F' : '#6BA38A' }}
            />
            <span className="max-w-[92px] truncate sm:max-w-[140px]">{scenario.name}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8A877F]" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="glass-panel absolute left-0 top-[calc(100%+8px)] z-50 max-h-[76vh] w-[308px] overflow-y-auto rounded-[6px] p-2">
                {/* Start Blank Custom Design from Scratch */}
                <button
                  type="button"
                  onClick={() => {
                    loadScenario('blank');
                    setMenuOpen(false);
                    showToast('Blank custom canvas ready — drop components below', 'ok');
                  }}
                  className="mb-2 flex w-full items-center justify-between rounded-[4px] border border-[#6BA38A]/40 bg-[#6BA38A]/10 px-2.5 py-2 text-left transition-colors hover:border-[#6BA38A] hover:bg-[#6BA38A]/18"
                >
                  <div className="flex items-center gap-2">
                    <FilePlus2 className="h-3.5 w-3.5 text-[#6BA38A]" />
                    <div>
                      <div className="text-[11.5px] font-semibold text-[#ECEAE4]">
                        New Blank Custom Design
                      </div>
                      <div className="text-[10px] text-[#9C9890]">
                        Empty 3D stage — build from zero
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-[9px] uppercase text-[#6BA38A]">
                    Scratch
                  </span>
                </button>

                {/* Save Current Topology to Local Library */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const st = useNetForgeStore.getState();
                    const next = saveArchitectureToLibrary(saveName, st.nodes, st.edges);
                    setSavedList(next);
                    setSaveName('');
                    showToast('Saved to My Architectures', 'ok');
                  }}
                  className="mb-2 flex gap-1.5 border-b border-[#2A2A27] pb-2"
                >
                  <input
                    type="text"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="Save current build as..."
                    className="min-w-0 flex-1 rounded-[4px] border border-[#302F2B] bg-[#141412] px-2 py-1 text-[11px] text-[#ECEAE4] outline-none focus:border-[#C9B896]"
                  />
                  <button
                    type="submit"
                    title="Save to local library"
                    className="flex shrink-0 items-center gap-1 rounded-[4px] bg-[#292824] px-2 py-1 text-[10.5px] font-medium text-[#C9B896] hover:bg-[#34322D]"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </button>
                </form>

                {savedList.length > 0 && (
                  <div className="mb-2 border-b border-[#2A2A27] pb-2">
                    <div className="px-2 pb-1 font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#C9B896]">
                      My Saved Builds ({savedList.length})
                    </div>
                    {savedList.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-1 rounded-[4px] px-2 py-1.5 hover:bg-[#201F1C]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            loadGeneratedTopology(item.nodes, item.edges, `Loaded "${item.name}"`);
                            setMenuOpen(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-[11.5px] font-medium text-[#ECEAE4]">
                            {item.name}
                          </div>
                          <div className="font-mono-num text-[9px] text-[#7A7770]">
                            {item.nodes.length} nodes · {new Date(item.savedAt).toLocaleDateString()}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSavedList(deleteSavedArchitecture(item.id))}
                          title="Delete saved build"
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#7A7770] hover:text-[#DF643F]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      loadScenario(sc.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full flex-col rounded-[4px] px-3 py-2 text-left transition-colors ${
                      sc.id === scenario.id ? 'bg-[#262522]' : 'hover:bg-[#201F1C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#ECEAE4]">{sc.name}</span>
                      <span
                        className="font-mono-num text-[9px] uppercase tracking-[0.1em]"
                        style={{ color: sc.isChallenge ? '#DF643F' : '#6BA38A' }}
                      >
                        {sc.tag}
                      </span>
                    </div>
                    <span className="mt-0.5 text-[10.5px] text-[#8A877F]">{sc.subtitle}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {scenario.isChallenge && (
          <button
            type="button"
            onClick={startChallenge}
            className={`hidden items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 font-mono-num text-[10.5px] font-medium tracking-[0.04em] transition-colors md:flex ${
              challengeRunning
                ? 'border-[#C98C47] bg-[#C98C47]/15 text-[#E0AA68]'
                : 'border-[#DF643F]/60 bg-[#DF643F]/12 text-[#ECEAE4] hover:bg-[#DF643F]/22'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 text-[#DF643F]" />
            <span>{challengeRunning ? `${remaining.toFixed(0)}s` : 'Run Test'}</span>
          </button>
        )}

        {/* Quick User Geo-Region Switcher (demonstrates cross-ocean fiber latency!) */}
        <div
          title="Switch simulated user location to see cross-ocean latency"
          className="hidden items-center gap-0.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] p-0.5 font-mono-num text-[9.5px] xl:flex"
        >
          {(
            [
              { id: 'us-east', label: 'US' },
              { id: 'eu-west', label: 'EU' },
              { id: 'india-south', label: 'IN' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setTrafficRegion(r.id)}
              className={`rounded-[3px] px-1.5 py-1 transition-colors ${
                trafficRegion === r.id
                  ? 'bg-[#2E2D29] font-semibold text-[#C9B896]'
                  : 'text-[#7A7770] hover:text-[#ECEAE4]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Center: Quiet Tabular Editorial Metrics */}
      <div data-tour="topbar-kpis" className="hidden items-center gap-6 font-mono-num text-[11px] lg:flex">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6BA38A]" />
          <span className="font-medium text-[#ECEAE4]">{fmtCompact(sys?.incomingRps ?? 0)}</span>
          <span className="text-[#78756E]">RPS</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[#78756E]">P99</span>
          <span
            className="font-medium"
            style={{
              color: p99 > scenario.targetP99Ms ? '#DF643F' : p99 > 140 ? '#C98C47' : '#ECEAE4',
            }}
          >
            {Math.round(p99)}ms
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="font-medium"
            style={{ color: errPct > scenario.targetErrorPct ? '#DF643F' : '#6BA38A' }}
          >
            {okPct.toFixed(errPct < 1 ? 2 : 1)}%
          </span>
          <span className="text-[#78756E]">OK</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="font-medium"
            style={{ color: overBudget ? '#DF643F' : '#C9B896' }}
          >
            ${Math.round(cost).toLocaleString()}
          </span>
          <span className="text-[#78756E]">
            {scenario.isChallenge ? `/ $${(scenario.budgetCap / 1000).toFixed(1)}k` : '/ mo'}
          </span>
        </div>
      </div>

      {/* Right: Playback & Export */}
      <div data-tour="topbar-tools" className="flex items-center gap-1.5">
        <div className="flex items-center rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] p-0.5">
          <button
            type="button"
            onClick={() => setRunning(!running)}
            title={running ? 'Pause' : 'Play'}
            className="flex h-7 w-7 items-center justify-center rounded-[3px] text-[#ECEAE4] transition-colors hover:bg-[#2B2A26]"
          >
            {running && replayIndex === null ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          {[1, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeed(sp)}
              className={`h-7 rounded-[3px] px-2 font-mono-num text-[10px] transition-colors ${
                speed === sp ? 'bg-[#2E2D29] text-[#ECEAE4]' : 'text-[#7A7770] hover:text-[#ECEAE4]'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={resetScenario}
          title="Reset"
          className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] text-[#9C9890] hover:border-[#4B4942] hover:text-[#ECEAE4]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleSound}
          title="Audio cues"
          className={`flex h-8 w-8 items-center justify-center rounded-[5px] border transition-colors ${
            soundEnabled
              ? 'border-[#C9B896] bg-[#C9B896]/14 text-[#C9B896]'
              : 'border-[#2F2E2A] bg-[#1D1D1A] text-[#9C9890] hover:text-[#ECEAE4]'
          }`}
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => setAnalyzerOpen(true)}
          title="Analyze any website URL and build its 3D architecture"
          className="hidden h-8 items-center gap-1.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] px-2.5 text-[11px] font-medium text-[#ECEAE4] hover:border-[#6BA38A]/70 md:flex"
        >
          <Globe className="h-3.5 w-3.5 text-[#6BA38A]" />
          <span>Analyze URL</span>
        </button>

        <button
          type="button"
          onClick={() => setDiagramOpen(true)}
          title="View 2D SVG & Mermaid architecture diagram"
          className="hidden h-8 items-center gap-1.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] px-2.5 text-[11px] font-medium text-[#ECEAE4] hover:border-[#C9B896]/60 md:flex"
        >
          <Network className="h-3.5 w-3.5 text-[#C9B896]" />
          <span>Diagram</span>
        </button>

        <button
          type="button"
          onClick={() => setInterviewOpen(true)}
          title="Timed System Design Interview Mode + Report Card"
          className="hidden h-8 items-center gap-1.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] px-2.5 text-[11px] font-medium text-[#ECEAE4] hover:border-[#DF643F]/60 md:flex"
        >
          <Briefcase className="h-3.5 w-3.5 text-[#DF643F]" />
          <span>Interview</span>
        </button>

        <button
          type="button"
          onClick={() => setEstimatorOpen(true)}
          title="Back-of-the-envelope capacity calculator → auto-build 3D"
          className="hidden h-8 items-center gap-1.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] px-2.5 text-[11px] font-medium text-[#ECEAE4] hover:border-[#C9B896]/60 md:flex"
        >
          <Calculator className="h-3.5 w-3.5 text-[#DF643F]" />
          <span>Estimate</span>
        </button>

        <button
          type="button"
          onClick={() => setBattleOpen(true)}
          title="Compare 2 architectures side-by-side"
          className="hidden h-8 items-center gap-1.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] px-2.5 text-[11px] font-medium text-[#C9B896] hover:border-[#C9B896]/60 hover:text-[#ECEAE4] md:flex"
        >
          <GitCompare className="h-3.5 w-3.5" />
          <span>Compare A/B</span>
        </button>

        <button
          type="button"
          onClick={() => setCodeExportOpen(true)}
          title="Export runnable Docker Compose & NGINX config"
          className="hidden h-8 items-center gap-1.5 rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] px-2.5 text-[11px] font-medium text-[#ECEAE4] hover:border-[#4B4942] sm:flex"
        >
          <Code2 className="h-3.5 w-3.5 text-[#6BA38A]" />
          <span>Code</span>
        </button>

        <button
          type="button"
          onClick={onExportPng}
          title="Export PNG"
          className="hidden h-8 w-8 items-center justify-center rounded-[5px] border border-[#2F2E2A] bg-[#1D1D1A] text-[#9C9890] hover:border-[#4B4942] hover:text-[#ECEAE4] sm:flex"
        >
          <Download className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="flex h-8 items-center gap-1.5 rounded-[5px] border border-[#3C3B36] bg-[#242320] px-2.5 text-[11.5px] font-medium text-[#ECEAE4] transition-colors hover:border-[#57544D]"
        >
          <Share2 className="h-3 w-3" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={() => setTourOpen(true)}
          title="Replay guided studio tour"
          className="flex h-8 items-center gap-1.5 rounded-[5px] border border-[#C9B896]/40 bg-[#C9B896]/10 px-2 text-[11px] font-medium text-[#C9B896] transition-colors hover:border-[#C9B896] hover:bg-[#C9B896]/18 sm:px-2.5"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Tour</span>
        </button>

        {/* Mobile Tools Overflow Menu (< md) */}
        <div className="relative md:hidden">
          <button
            type="button"
            onClick={() => setMobileToolsOpen((o) => !o)}
            aria-label="Open tools menu"
            className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#3C3B36] bg-[#242320] text-[#ECEAE4]"
          >
            <Menu className="h-4 w-4" />
          </button>

          {mobileToolsOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMobileToolsOpen(false)} />
              <div className="glass-panel absolute right-0 top-[calc(100%+8px)] z-50 w-[236px] rounded-[6px] p-2">
                <div className="mb-2 grid grid-cols-2 gap-1.5 rounded-[4px] border border-[#2A2A27] bg-[#141412] p-2 font-mono-num text-[10px]">
                  <div>
                    <span className="text-[#78756E]">RPS </span>
                    <span className="text-[#ECEAE4]">{fmtCompact(sys?.incomingRps ?? 0)}</span>
                  </div>
                  <div>
                    <span className="text-[#78756E]">P99 </span>
                    <span style={{ color: p99 > scenario.targetP99Ms ? '#DF643F' : '#ECEAE4' }}>
                      {Math.round(p99)}ms
                    </span>
                  </div>
                  <div>
                    <span className="text-[#78756E]">OK </span>
                    <span style={{ color: errPct > scenario.targetErrorPct ? '#DF643F' : '#6BA38A' }}>
                      {okPct.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[#78756E]">Cost </span>
                    <span className="text-[#C9B896]">${Math.round(cost).toLocaleString()}</span>
                  </div>
                </div>

                <div className="mb-2 flex items-center justify-between gap-1 rounded-[4px] border border-[#2A2A27] bg-[#141412] p-1 font-mono-num text-[9.5px]">
                  <span className="pl-1 text-[#7A7770]">Region</span>
                  <div className="flex gap-0.5">
                    {(['us-east', 'eu-west', 'india-south'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTrafficRegion(r)}
                        className={`rounded-[3px] px-2 py-0.5 ${
                          trafficRegion === r ? 'bg-[#2E2D29] text-[#C9B896]' : 'text-[#7A7770]'
                        }`}
                      >
                        {r === 'us-east' ? 'US' : r === 'eu-west' ? 'EU' : 'IN'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 text-[11.5px]">
                  {scenario.isChallenge && (
                    <button
                      type="button"
                      onClick={() => {
                        startChallenge();
                        setMobileToolsOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#DF643F] hover:bg-[#23221F]"
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      <span>{challengeRunning ? `Running (${remaining.toFixed(0)}s)` : 'Run Challenge Test'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAnalyzerOpen(true);
                      setMobileToolsOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#ECEAE4] hover:bg-[#23221F]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#6BA38A]" />
                    <span>Analyze Website URL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiagramOpen(true);
                      setMobileToolsOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#ECEAE4] hover:bg-[#23221F]"
                  >
                    <Network className="h-3.5 w-3.5 text-[#C9B896]" />
                    <span>2D Architecture Diagram</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInterviewOpen(true);
                      setMobileToolsOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#ECEAE4] hover:bg-[#23221F]"
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[#DF643F]" />
                    <span>Interview Mode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEstimatorOpen(true);
                      setMobileToolsOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#ECEAE4] hover:bg-[#23221F]"
                  >
                    <Calculator className="h-3.5 w-3.5 text-[#DF643F]" />
                    <span>Capacity Estimator</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBattleOpen(true);
                      setMobileToolsOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#ECEAE4] hover:bg-[#23221F]"
                  >
                    <GitCompare className="h-3.5 w-3.5 text-[#C9B896]" />
                    <span>Compare A/B</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCodeExportOpen(true);
                      setMobileToolsOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#ECEAE4] hover:bg-[#23221F]"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#6BA38A]" />
                    <span>Export Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExportPng();
                      setMobileToolsOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[#ECEAE4] hover:bg-[#23221F]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#9C9890]" />
                    <span>Export PNG</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      </header>

      {/* Compact Mobile/Tablet Live Telemetry Strip (< lg) */}
      <div className="z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[#242421] bg-[#141412] px-3 py-1.5 font-mono-num text-[10px] lg:hidden">
        <div className="flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              running && replayIndex === null ? 'animate-pulse bg-[#6BA38A]' : 'bg-[#C98C47]'
            }`}
          />
          <span className="font-medium text-[#ECEAE4]">{fmtCompact(sys?.incomingRps ?? 0)}</span>
          <span className="text-[#78756E]">RPS</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[#78756E]">P99</span>
          <span
            className="font-medium"
            style={{
              color: p99 > scenario.targetP99Ms ? '#DF643F' : p99 > 140 ? '#C98C47' : '#ECEAE4',
            }}
          >
            {Math.round(p99)}ms
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span
            className="font-medium"
            style={{ color: errPct > scenario.targetErrorPct ? '#DF643F' : '#6BA38A' }}
          >
            {okPct.toFixed(errPct < 1 ? 2 : 1)}%
          </span>
          <span className="text-[#78756E]">OK</span>
        </div>
        <div className="flex items-center gap-1">
          <span
            className="font-medium"
            style={{ color: overBudget ? '#DF643F' : '#C9B896' }}
          >
            ${Math.round(cost).toLocaleString()}
          </span>
          <span className="text-[#78756E]">/mo</span>
        </div>
      </div>
    </>
  );
};
