import { useEffect, useRef } from 'react';
import { useNetForgeStore } from '../store/useNetForgeStore';
import type { TelemetryFrame } from '../sim/types';

export function useSimRunner() {
  const workerRef = useRef<Worker | null>(null);
  const topologyVersion = useNetForgeStore((s) => s.topologyVersion);
  const resetCounter = useNetForgeStore((s) => s.resetCounter);
  const running = useNetForgeStore((s) => s.running);
  const speed = useNetForgeStore((s) => s.speed);
  const cmdQueueLen = useNetForgeStore((s) => s.workerCmdQueue.length);

  // Boot worker once
  useEffect(() => {
    const worker = new Worker(new URL('../sim/simWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<{ type: 'frame'; frame: TelemetryFrame }>) => {
      if (e.data.type === 'frame') {
        useNetForgeStore.getState().pushFrame(e.data.frame);
      }
    };

    const st = useNetForgeStore.getState();
    worker.postMessage({
      type: 'init',
      nodes: st.nodes,
      edges: st.edges,
      resetTime: true,
    });

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  // Hard reset on scenario change / challenge start
  useEffect(() => {
    if (!workerRef.current || resetCounter <= 1) return;
    const st = useNetForgeStore.getState();
    workerRef.current.postMessage({
      type: 'init',
      nodes: st.nodes,
      edges: st.edges,
      resetTime: true,
    });
  }, [resetCounter]);

  // Live topology updates
  useEffect(() => {
    if (!workerRef.current) return;
    const st = useNetForgeStore.getState();
    workerRef.current.postMessage({
      type: 'updateTopology',
      nodes: st.nodes,
      edges: st.edges,
    });
  }, [topologyVersion]);

  // Play / Pause
  useEffect(() => {
    if (!workerRef.current) return;
    workerRef.current.postMessage({ type: running ? 'start' : 'pause' });
  }, [running]);

  // Speed
  useEffect(() => {
    if (!workerRef.current) return;
    workerRef.current.postMessage({ type: 'setSpeed', speed });
  }, [speed]);

  // Flush chaos command queue
  useEffect(() => {
    if (!workerRef.current || cmdQueueLen === 0) return;
    const cmds = useNetForgeStore.getState().consumeWorkerCmds();
    for (const cmd of cmds) {
      workerRef.current.postMessage(cmd);
    }
  }, [cmdQueueLen]);
}
