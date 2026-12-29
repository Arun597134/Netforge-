import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Globe, Loader2, Sparkles, X } from 'lucide-react';
import { useNetForgeStore } from '../store/useNetForgeStore';
import { analyzeWebsiteUrl, type SiteAnalysisResult } from '../utils/siteAnalyzer';

const SAMPLE_URLS = [
  'netflix.com',
  'swiggy.com',
  'instagram.com',
  'whatsapp.com',
  'stripe.com',
  'github.com',
];

export const SiteAnalyzerModal: React.FC = () => {
  const open = useNetForgeStore((s) => s.analyzerOpen);
  const setOpen = useNetForgeStore((s) => s.setAnalyzerOpen);
  const loadGeneratedTopology = useNetForgeStore((s) => s.loadGeneratedTopology);

  const [urlInput, setUrlInput] = useState('https://netflix.com');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SiteAnalysisResult | null>(null);

  if (!open) return null;

  const runAnalyze = async (target?: string) => {
    const query = target ?? urlInput;
    if (!query.trim()) return;
    if (target) setUrlInput(target);
    setLoading(true);
    const res = await analyzeWebsiteUrl(query);
    setResult(res);
    setLoading(false);
  };

  const handleLoad3D = () => {
    if (!result) return;
    loadGeneratedTopology(
      result.nodes,
      result.edges,
      `Loaded ${result.domain} architecture onto 3D stage`
    );
    setOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0C0B]/80 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-panel flex max-h-[86vh] w-full max-w-2xl flex-col rounded-[6px] p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#2A2A27] pb-3.5">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#C9B896]">
              <Globe className="h-3.5 w-3.5 text-[#6BA38A]" />
              <span>Website Stack Analyzer → 3D</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-medium text-[#ECEAE4]">
              Analyze Any Website Architecture
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-[4px] text-[#8A877F] hover:text-[#ECEAE4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAnalyze();
          }}
          className="mt-3.5 flex gap-2"
        >
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste any URL (e.g. netflix.com, swiggy.com, github.com)"
            className="flex-1 rounded-[4px] border border-[#34332F] bg-[#141412] px-3 py-2 text-[12px] text-[#ECEAE4] outline-none focus:border-[#C9B896]"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1.5 rounded-[4px] bg-[#ECEAE4] px-4 py-2 text-[12px] font-medium text-[#141413] hover:bg-white disabled:opacity-60"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{loading ? 'Analyzing...' : 'Analyze'}</span>
          </button>
        </form>

        {/* Quick Examples */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="font-mono-num text-[9px] uppercase text-[#7A7770]">Try:</span>
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => runAnalyze(sample)}
              className="rounded-[3px] border border-[#2E2D29] bg-[#181816] px-2 py-0.5 font-mono-num text-[9.5px] text-[#A8A49B] hover:border-[#C9B896] hover:text-[#ECEAE4]"
            >
              {sample}
            </button>
          ))}
        </div>

        {/* Analysis Output */}
        {result && (
          <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
            <div className="rounded-[5px] border border-[#2A2A27] bg-[#141412] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#ECEAE4]">
                  {result.domain}
                </span>
                <span
                  className="font-mono-num text-[9px] uppercase"
                  style={{
                    color:
                      result.probeMode === 'live-http-dns'
                        ? '#6BA38A'
                        : result.probeMode === 'dns-only'
                          ? '#C9B896'
                          : '#DF643F',
                  }}
                >
                  {result.probeMode === 'live-http-dns'
                    ? 'Live HTTP + DNS Verified'
                    : result.probeMode === 'dns-only'
                      ? 'Live DNS Verified'
                      : 'Unreachable'}
                </span>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#D5D1C8]">
                {result.summary}
              </p>
              {result.detectedSignals.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {result.detectedSignals.map((sig, i) => (
                    <span
                      key={i}
                      className="rounded-[3px] border border-[#2E2D29] bg-[#1B1B19] px-2 py-0.5 font-mono-num text-[9px] text-[#C9B896]"
                    >
                      {sig}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="font-mono-num text-[9.5px] uppercase tracking-[0.1em] text-[#6BA38A]">
                Verified Components ({result.components.length} detected · {result.nodes.length} 3D nodes)
              </div>
              {result.components.map((c, idx) => (
                <div
                  key={idx}
                  className="rounded-[4px] border border-[#2A2A27] bg-[#1A1A18] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-medium text-[#ECEAE4]">{c.name}</span>
                    <span className="rounded-[3px] border border-[#2E2D29] bg-[#141412] px-1.5 py-0.5 font-mono-num text-[8.5px] uppercase text-[#6BA38A]">
                      {c.source}
                    </span>
                  </div>
                  <div className="mt-1 font-mono-num text-[9.5px] text-[#C9B896]">
                    Proof: {c.evidence}
                  </div>
                  <p className="mt-0.5 text-[10.8px] leading-snug text-[#9C9890]">{c.reason}</p>
                </div>
              ))}
            </div>

            {(result.dnsRecords.length > 0 || result.headerSummary.length > 0) && (
              <div className="rounded-[4px] border border-[#262623] bg-[#141412] p-2.5">
                <div className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#8A877F]">
                  Raw Probe Telemetry
                </div>
                <div className="mt-1.5 space-y-0.5 font-mono-num text-[9px] text-[#9C9890]">
                  {result.dnsRecords.slice(0, 4).map((r, i) => (
                    <div key={`dns-${i}`} className="truncate">
                      DNS · {r}
                    </div>
                  ))}
                  {result.headerSummary.slice(0, 5).map((hdr, i) => (
                    <div key={`hdr-${i}`} className="truncate">
                      HDR · {hdr}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-[4px] border border-[#2A2A27] bg-[#161513] p-2.5">
              <div className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#DF643F]">
                Not Publicly Exposed (Behind Firewall)
              </div>
              <ul className="mt-1.5 space-y-1 text-[10.5px] leading-snug text-[#8A877F]">
                {result.notPubliclyExposed.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {result && (
          <div className="mt-4 flex justify-end border-t border-[#2A2A27] pt-3">
            <button
              type="button"
              onClick={handleLoad3D}
              className="flex items-center gap-2 rounded-[4px] bg-[#ECEAE4] px-4 py-2 text-[12px] font-medium text-[#141413] hover:bg-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#DF643F]" />
              Load {result.domain} in 3D Studio
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
