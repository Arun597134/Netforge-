import React from 'react';

interface SparklineProps {
  values: number[];
  color?: string;
  height?: number;
  maxOverride?: number;
  label?: string;
  unit?: string;
}

export const Sparkline: React.FC<SparklineProps> = ({
  values,
  color = '#22E58B',
  height = 46,
  maxOverride,
  label,
  unit = '',
}) => {
  const w = 220;
  const h = height;
  const pts = values.slice(-60);
  const maxVal = maxOverride ?? Math.max(10, ...pts) * 1.15;
  const minVal = 0;

  let line = '';
  let area = '';
  if (pts.length > 1) {
    pts.forEach((v, idx) => {
      const x = (idx / (pts.length - 1)) * w;
      const y = h - ((Math.max(minVal, v) - minVal) / Math.max(1, maxVal - minVal)) * (h - 6) - 3;
      line += `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)} `;
    });
    area = `${line} L ${w} ${h} L 0 ${h} Z`;
  }

  const latest = pts.length > 0 ? pts[pts.length - 1] : 0;
  const gid = `sg-${color.replace('#', '')}-${height}`;

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1 flex items-baseline justify-between font-mono-num text-[10px]">
          <span className="uppercase tracking-[0.08em] text-[#7D8596]">{label}</span>
          <span className="font-semibold text-[#E6E9F0]">
            {latest >= 1000 ? `${(latest / 1000).toFixed(1)}k` : Math.round(latest)}
            {unit}
          </span>
        </div>
      )}
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible" style={{ height }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" y1={h - 1} x2={w} y2={h - 1} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="rgba(255,255,255,0.04)" strokeDasharray="3 4" strokeWidth="1" />
        {area && <path d={area} fill={`url(#${gid})`} />}
        {line && (
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth="1.7"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
};
