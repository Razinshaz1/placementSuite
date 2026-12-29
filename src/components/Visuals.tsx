import type { ReactNode } from 'react';

const PASTEL_PALETTES = [
  { bg: '#EFF6FF', fg: '#1D4ED8' }, // soft blue
  { bg: '#ECFDF5', fg: '#047857' }, // soft emerald
  { bg: '#FEF3C7', fg: '#92400E' }, // soft sand
  { bg: '#F1F5F9', fg: '#334155' }, // soft slate
  { bg: '#FCE7F3', fg: '#9D174D' }, // soft rose
  { bg: '#E0F2FE', fg: '#0369A1' }, // soft sky
  { bg: '#CCFBF1', fg: '#115E59' }, // soft teal
  { bg: '#FEE2E2', fg: '#991B1B' }, // soft coral
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function CompanyBadge({
  company,
  size = 32,
}: {
  company: string;
  size?: number;
}) {
  const palette = PASTEL_PALETTES[hashString(company || 'X') % PASTEL_PALETTES.length];
  const fontSize = Math.max(10, Math.round(size * 0.36));

  return (
    <span
      className="company-badge"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: palette.bg,
        color: palette.fg,
        fontSize: `${fontSize}px`,
      }}
      aria-hidden="true"
    >
      {getInitials(company)}
    </span>
  );
}

export function ScoreRing({
  value,
  size = 44,
  strokeWidth = 4,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const strokeColor =
    clamped >= 75 ? '#10B981' : clamped >= 45 ? '#2563EB' : '#0F172A';

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="score-ring"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#E2E8F0"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export interface TrendPoint {
  label: string;
  score: number;
  activity: number;
}

export function TrendSparkline({ points }: { points: TrendPoint[] }) {
  const width = 560;
  const height = 160;
  const padX = 20;
  const padTop = 18;
  const padBottom = 26;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const safePoints =
    points.length >= 2
      ? points
      : [
          { label: 'Start', score: 0, activity: 0 },
          { label: 'Now', score: points[0]?.score ?? 0, activity: points[0]?.activity ?? 0 },
        ];

  const maxScore = Math.max(100, ...safePoints.map((p) => p.score));
  const coords = safePoints.map((pt, idx) => {
    const x = padX + (idx / (safePoints.length - 1)) * chartW;
    const y = padTop + chartH - (Math.max(0, Math.min(maxScore, pt.score)) / maxScore) * chartH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const maxAct = Math.max(1, ...safePoints.map((p) => p.activity));
  const barW = Math.min(18, Math.max(6, chartW / (safePoints.length * 3.2)));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="trend-svg"
      role="img"
      aria-label="Readiness score and pipeline activity trend"
    >
      <defs>
        <linearGradient id="suite-trend-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Subtle horizontal gridlines */}
      {[0, 50, 100].map((tick) => {
        const y = padTop + chartH - (tick / maxScore) * chartH;
        return (
          <line
            key={tick}
            x1={padX}
            y1={y}
            x2={width - padX}
            y2={y}
            stroke="#E2E8F0"
            strokeDasharray={tick === 0 ? undefined : '3 3'}
            strokeWidth="1"
          />
        );
      })}

      {/* Activity bars along baseline */}
      {coords.map((c) => {
        const barH = c.activity > 0 ? Math.max(6, (c.activity / maxAct) * 34) : 0;
        return barH > 0 ? (
          <rect
            key={`bar-${c.label}`}
            x={c.x - barW / 2}
            y={padTop + chartH - barH}
            width={barW}
            height={barH}
            rx="3"
            fill="#E2E8F0"
          />
        ) : null;
      })}

      {/* Area & trend line */}
      <path d={areaPath} fill="url(#suite-trend-fill)" />
      <path
        d={linePath}
        fill="none"
        stroke="#0F172A"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Data nodes & x-axis labels */}
      {coords.map((c, idx) => (
        <g key={`pt-${c.label}-${idx}`}>
          <circle
            cx={c.x}
            cy={c.y}
            r="3.2"
            fill="#FFFFFF"
            stroke={idx === coords.length - 1 ? '#2563EB' : '#0F172A'}
            strokeWidth="2"
          />
          <text
            x={c.x}
            y={height - 6}
            textAnchor="middle"
            fontSize="10.5"
            fill="#64748B"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {c.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function EmptyIconFrame({ children }: { children: ReactNode }) {
  return (
    <span className="empty-icon-frame" aria-hidden="true">
      {children}
    </span>
  );
}
