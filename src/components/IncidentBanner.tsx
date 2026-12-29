import React from 'react';
import { motion } from 'framer-motion';
import { AlertOctagon, CheckCircle2 } from 'lucide-react';
import { SCENARIOS } from '../sim/presets';
import { useNetForgeStore } from '../store/useNetForgeStore';

export const IncidentBanner: React.FC = () => {
  const activeScenarioId = useNetForgeStore((s) => s.activeScenarioId);
  const incidentHealthySec = useNetForgeStore((s) => s.incidentHealthySec);
  const incidentResolved = useNetForgeStore((s) => s.incidentResolved);
  const traceActive = useNetForgeStore((s) => s.traceActive);

  const scenario = SCENARIOS.find((s) => s.id === activeScenarioId);
  if (!scenario?.isIncident || traceActive) return null;

  const pct = Math.min(100, Math.round((incidentHealthySec / 5) * 100));

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel absolute left-1/2 top-4 z-20 flex w-[min(520px,calc(100vw-32px))] -translate-x-1/2 items-center justify-between gap-3 rounded-[5px] px-3.5 py-2.5"
      style={{
        borderColor: incidentResolved ? '#6BA38A' : '#DF643F',
      }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {incidentResolved ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6BA38A]" />
        ) : (
          <AlertOctagon className="h-4 w-4 shrink-0 text-[#DF643F]" />
        )}
        <div className="min-w-0">
          <div
            className="font-mono-num text-[9.5px] font-semibold uppercase tracking-[0.1em]"
            style={{ color: incidentResolved ? '#6BA38A' : '#DF643F' }}
          >
            {incidentResolved ? 'Incident Resolved · SLA Healthy' : 'Active P0 Incident'}
          </div>
          <div className="truncate text-[11px] text-[#ECEAE4]">
            {incidentResolved
              ? 'Great triage — system recovered and held SLA for 5s.'
              : scenario.incidentPrompt}
          </div>
        </div>
      </div>

      {!incidentResolved && (
        <div className="shrink-0 text-right font-mono-num">
          <div className="text-[9px] text-[#8A877F]">HOLD SLA {incidentHealthySec.toFixed(1)}/5s</div>
          <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-[2px] bg-[#262522]">
            <div
              className="h-full bg-[#6BA38A] transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}
    </motion.div>
  );
};
