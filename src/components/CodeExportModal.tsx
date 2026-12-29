import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Code2, Copy, Download, X } from 'lucide-react';
import { useNetForgeStore } from '../store/useNetForgeStore';
import { generateDockerCompose, generateNginxConf } from '../utils/codeExport';

export const CodeExportModal: React.FC = () => {
  const open = useNetForgeStore((s) => s.codeExportOpen);
  const setOpen = useNetForgeStore((s) => s.setCodeExportOpen);
  const nodes = useNetForgeStore((s) => s.nodes);
  const edges = useNetForgeStore((s) => s.edges);
  const showToast = useNetForgeStore((s) => s.showToast);

  const [tab, setTab] = useState<'compose' | 'nginx'>('compose');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const composeText = generateDockerCompose(nodes, edges);
  const nginxText = generateNginxConf(nodes, edges);
  const activeText = tab === 'compose' ? composeText : nginxText;
  const filename = tab === 'compose' ? 'docker-compose.yml' : 'nginx.conf';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      showToast(`Copied ${filename}`, 'ok');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy failed in browser', 'warn');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`, 'ok');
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
        className="glass-panel flex max-h-[82vh] w-full max-w-2xl flex-col rounded-[6px] p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#2A2A27] pb-3">
          <div>
            <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#C9B896]">
              <Code2 className="h-3.5 w-3.5 text-[#6BA38A]" />
              <span>Export Infrastructure Code</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-medium text-[#ECEAE4]">
              Runnable Starter Configs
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

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-[4px] border border-[#2E2D29] bg-[#141412] p-0.5 font-mono-num text-[10px]">
            <button
              type="button"
              onClick={() => setTab('compose')}
              className={`rounded-[3px] px-3 py-1 ${
                tab === 'compose' ? 'bg-[#282723] text-[#ECEAE4]' : 'text-[#8A877F]'
              }`}
            >
              docker-compose.yml
            </button>
            <button
              type="button"
              onClick={() => setTab('nginx')}
              className={`rounded-[3px] px-3 py-1 ${
                tab === 'nginx' ? 'bg-[#282723] text-[#ECEAE4]' : 'text-[#8A877F]'
              }`}
            >
              nginx.conf
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-8 items-center gap-1.5 rounded-[4px] border border-[#34332F] bg-[#201F1C] px-3 font-mono-num text-[10px] text-[#ECEAE4] hover:border-[#C9B896]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#6BA38A]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex h-8 items-center gap-1.5 rounded-[4px] bg-[#ECEAE4] px-3 font-mono-num text-[10px] font-medium text-[#141413] hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
          </div>
        </div>

        <pre className="mt-3 flex-1 overflow-auto rounded-[5px] border border-[#2A2A27] bg-[#111110] p-3.5 font-mono-num text-[11px] leading-relaxed text-[#D5D1C8]">
          {activeText}
        </pre>
      </motion.div>
    </motion.div>
  );
};
