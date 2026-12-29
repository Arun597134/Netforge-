import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useNetForgeStore } from '../store/useNetForgeStore';

export const IntroOverlay: React.FC = () => {
  const dismissIntro = useNetForgeStore((s) => s.dismissIntro);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: 14 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-11"
    >
      {/* Quiet warm bottom vignette — keeps the matte 3D gallery stage untouched */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[52%]"
        style={{
          background:
            'linear-gradient(to top, rgba(16, 16, 15, 0.94) 0%, rgba(16, 16, 15, 0.48) 52%, rgba(16, 16, 15, 0) 100%)',
        }}
      />

      {/* Minimal top bar mark */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08, duration: 0.45 }}
        className="relative z-10 flex items-center justify-between"
      >
        <div className="flex items-center gap-2.5 font-display text-[13px] font-semibold tracking-[0.22em] text-[#ECEAE4]">
          <span className="h-2 w-2 rounded-[2px] bg-[#DF643F]" />
          <span>NETFORGE</span>
        </div>

        <div className="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#8A877F]">
          Live Simulation · 20 Hz
        </div>
      </motion.div>

      {/* Editorial bottom title + actions */}
      <div className="relative z-10 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end md:gap-7">
        <div className="max-w-xl">
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.16, duration: 0.45 }}
            className="mb-2 flex items-center gap-2 font-mono-num text-[9.5px] uppercase tracking-[0.18em] text-[#C9B896] sm:mb-3 sm:gap-2.5 sm:text-[10px] sm:tracking-[0.2em]"
          >
            <span className="h-[1px] w-6 bg-[#C9B896]/60 sm:w-8" />
            <span>Distributed Systems Studio</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="font-display text-[34px] font-medium leading-[1.02] tracking-[-0.02em] text-[#ECEAE4] sm:text-7xl sm:leading-[0.98]"
          >
            Architect. Stress.
            <br />
            <span className="text-[#C9B896]">Understand.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.34, duration: 0.45 }}
            className="mt-2.5 max-w-md text-[12.5px] leading-relaxed text-[#9C9890] sm:mt-4 sm:text-[14px]"
          >
            See what happens behind your computer screen — place real backend
            services, compare PostgreSQL vs MongoDB or Kafka vs RabbitMQ, and stress-test at scale.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.45 }}
          className="pointer-events-auto flex flex-wrap items-center gap-3"
        >
          <button
            type="button"
            onClick={() => dismissIntro()}
            className="group flex items-center gap-2.5 rounded-[5px] bg-[#ECEAE4] px-6 py-3 text-[13px] font-medium tracking-[0.02em] text-[#141413] transition-colors hover:bg-white active:scale-[0.98]"
          >
            <span>Enter Studio</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
};
