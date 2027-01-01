import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Info, Lightbulb, Sparkles, X } from 'lucide-react';

export interface ActivitySeriesPoint {
  key: string;
  label: string;
  shortLabel: string;
  value: number;
  secondaryValue?: number;
}

interface ActivityLineChartProps {
  title: string;
  subtitle?: string;
  points: ActivitySeriesPoint[];
  unitLabel?: string;
  totalLabel?: string;
}

export const ActivityLineChart: React.FC<ActivityLineChartProps> = ({
  title,
  subtitle,
  points,
  unitLabel = 'events',
  totalLabel,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safePoints = useMemo<ActivitySeriesPoint[]>(() => {
    if (points.length >= 2) return points;
    if (points.length === 1) {
      return [
        { key: 'prev', label: 'Start', shortLabel: 'Start', value: 0 },
        points[0],
      ];
    }
    return [
      { key: 'p0', label: 'Start', shortLabel: '1', value: 0 },
      { key: 'p1', label: 'Mid', shortLabel: '2', value: 0 },
      { key: 'p2', label: 'Now', shortLabel: '3', value: 0 },
    ];
  }, [points]);

  const width = 560;
  const height = 228;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 34;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawMax = Math.max(0, ...safePoints.map((p) => p.value));
  const yMax = rawMax === 0 ? 10 : Math.ceil(rawMax * 1.25 / 5) * 5;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(yMax * f));

  const coords = useMemo(() => {
    return safePoints.map((p, i) => {
      const x =
        padLeft +
        (safePoints.length === 1
          ? plotW / 2
          : (i / (safePoints.length - 1)) * plotW);
      const y = padTop + plotH - (Math.min(p.value, yMax) / Math.max(1, yMax)) * plotH;
      return { x, y, point: p, idx: i };
    });
  }, [safePoints, plotW, plotH, yMax]);

  // Smooth monotone-ish cubic Bezier path
  const linePath = useMemo(() => {
    if (coords.length === 0) return '';
    if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const dx = (p1.x - p0.x) * 0.42;
      d += ` C ${(p0.x + dx).toFixed(1)} ${p0.y.toFixed(1)}, ${(p1.x - dx).toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  }, [coords]);

  const areaPath = useMemo(() => {
    if (coords.length === 0) return '';
    const last = coords[coords.length - 1];
    const first = coords[0];
    return `${linePath} L ${last.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
  }, [linePath, coords, plotH]);

  const defaultHighlightIdx = useMemo(() => {
    if (coords.length === 0) return 0;
    let bestIdx = Math.floor(coords.length / 2);
    let bestVal = -1;
    coords.forEach((c, i) => {
      if (c.point.value > bestVal) {
        bestVal = c.point.value;
        bestIdx = i;
      }
    });
    return bestIdx;
  }, [coords]);

  const activeIdx = hoveredIdx ?? defaultHighlightIdx;
  const active = coords[activeIdx] ?? coords[0];
  const labelStride = Math.max(1, Math.ceil(coords.length / 10));

  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-[15px] font-semibold tracking-tight text-white">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-white/45">{subtitle}</p>
          )}
        </div>
        {totalLabel && (
          <span className="shrink-0 font-mono text-xs font-medium text-[#A99BFF] tabular-nums">
            {totalLabel}
          </span>
        )}
      </div>

      <div className="relative w-full flex-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full max-h-[250px] w-full overflow-visible"
          role="img"
          aria-label={title}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="voskAdminLineGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B7CFF" stopOpacity="0.48" />
              <stop offset="55%" stopColor="#5C44C9" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0D0D12" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="voskAdminBarHighlight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
              <stop offset="45%" stopColor="#9A8DFF" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#8B7CFF" stopOpacity="0.06" />
            </linearGradient>
            <pattern
              id="voskAdminGridDots"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <rect
                x="1"
                y="1"
                width="9"
                height="9"
                rx="1.5"
                fill="rgba(255,255,255,0.035)"
              />
            </pattern>
            <filter id="voskAdminGlow" x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle square-matrix area backdrop clipped to curve */}
          <clipPath id="voskAdminAreaClip">
            <path d={areaPath} />
          </clipPath>

          {/* Horizontal Y grid labels */}
          {yTicks.map((tick) => {
            const y = padTop + plotH - (tick / Math.max(1, yMax)) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.05)"
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-white/40 font-mono text-[10px] tabular-nums"
                >
                  {tick >= 1000 ? `${(tick / 1000).toFixed(tick % 1000 === 0 ? 0 : 1)}k` : tick}
                </text>
              </g>
            );
          })}

          {/* Area fill + matrix texture */}
          <path d={areaPath} fill="url(#voskAdminLineGrad)" />
          <rect
            x={padLeft}
            y={padTop}
            width={plotW}
            height={plotH}
            fill="url(#voskAdminGridDots)"
            clipPath="url(#voskAdminAreaClip)"
          />

          {/* Glowing vertical highlight column */}
          {active && (
            <g className="pointer-events-none">
              <rect
                x={active.x - 16}
                y={Math.max(padTop - 2, active.y - 8)}
                width={32}
                height={Math.max(24, padTop + plotH - Math.max(padTop - 2, active.y - 8))}
                rx={16}
                fill="url(#voskAdminBarHighlight)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1"
              />
            </g>
          )}

          {/* Main glowing curve */}
          <path
            d={linePath}
            fill="none"
            stroke="#9B8BFF"
            strokeWidth="3.5"
            strokeOpacity="0.45"
            filter="url(#voskAdminGlow)"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={linePath}
            fill="none"
            stroke="#F4F2FF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Active point marker & floating pill tooltip */}
          {active && (
            <g className="pointer-events-none">
              <circle
                cx={active.x}
                cy={active.y}
                r={5.5}
                fill="#FFFFFF"
                fillOpacity={0.2}
              />
              <circle cx={active.x} cy={active.y} r={3} fill="#FFFFFF" />
              <g
                transform={`translate(${Math.min(
                  Math.max(active.x, padLeft + 34),
                  width - padRight - 34
                )}, ${Math.max(12, active.y - 24)})`}
              >
                <rect
                  x={-30}
                  y={-13}
                  width={60}
                  height={23}
                  rx={11.5}
                  fill="#FFFFFF"
                />
                <text
                  x={0}
                  y={2.5}
                  textAnchor="middle"
                  className="fill-[#0B0B10] font-mono text-[10.5px] font-bold tabular-nums"
                >
                  {active.point.value.toLocaleString()}
                </text>
              </g>
            </g>
          )}

          {/* X-axis tick labels */}
          {coords.map((c, idx) => {
            const isSelected = active?.idx === idx;
            const showLabel =
              isSelected ||
              idx === 0 ||
              idx === coords.length - 1 ||
              idx % labelStride === 0;
            if (!showLabel) return null;
            return (
              <g key={c.point.key}>
                {isSelected && (
                  <rect
                    x={c.x - 14}
                    y={height - 22}
                    width={28}
                    height={19}
                    rx={9.5}
                    fill="none"
                    stroke="rgba(255,255,255,0.6)"
                    strokeWidth="1"
                  />
                )}
                <text
                  x={c.x}
                  y={height - 9}
                  textAnchor="middle"
                  className={`font-mono text-[10px] tabular-nums ${
                    isSelected ? 'fill-white font-semibold' : 'fill-white/40'
                  }`}
                >
                  {c.point.shortLabel}
                </text>
              </g>
            );
          })}

          {/* Invisible hit zones for smooth hover */}
          {coords.map((c, idx) => {
            const slotW = plotW / Math.max(1, coords.length);
            return (
              <rect
                key={`hit-${c.point.key}`}
                x={c.x - slotW / 2}
                y={0}
                width={slotW}
                height={height}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(idx)}
              />
            );
          })}
        </svg>

        {active && (
          <div className="mt-1 flex items-center justify-between text-[11px] text-white/45">
            <span>{active.point.label}</span>
            <span className="font-mono text-white/75 tabular-nums">
              {active.point.value.toLocaleString()} {unitLabel}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

interface HealthComparisonBarsProps {
  title: string;
  leftValue: number;
  leftLabel: string;
  rightValue: number;
  rightLabel: string;
  note: string;
  onDismiss?: () => void;
}

export const HealthComparisonBars: React.FC<HealthComparisonBarsProps> = ({
  title,
  leftValue,
  leftLabel,
  rightValue,
  rightLabel,
  note,
  onDismiss,
}) => {
  const totalSegments = 10;
  const leftFilled = Math.max(
    leftValue > 0 ? 1 : 0,
    Math.min(totalSegments, Math.round((leftValue / 100) * totalSegments))
  );
  const rightFilled = Math.max(
    rightValue > 0 ? 1 : 0,
    Math.min(totalSegments, Math.round((rightValue / 100) * totalSegments))
  );

  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-[15px] font-semibold tracking-tight text-white">
            {title}
          </h3>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Hide comparison card"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3.5">
          {/* Left lime stack */}
          <div className="min-w-0">
            <p className="font-display text-[22px] font-semibold leading-none text-white tabular-nums">
              {Math.round(leftValue)}
            </p>
            <p className="mt-1 truncate text-[11px] text-white/45">{leftLabel}</p>
            <div className="mt-3.5 flex flex-col gap-1">
              {Array.from({ length: totalSegments }).map((_, idx) => {
                const segFromBottom = totalSegments - idx;
                const filled = segFromBottom <= leftFilled;
                return (
                  <div
                    key={idx}
                    className={`h-[7px] w-full rounded-[3px] transition-colors ${
                      filled
                        ? 'bg-gradient-to-r from-[#8BE62E] to-[#A6F74F] shadow-[0_0_10px_rgba(139,230,46,0.18)]'
                        : 'bg-[#1D1D24]'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Right coral-orange stack */}
          <div className="min-w-0">
            <p className="font-display text-[22px] font-semibold leading-none text-white tabular-nums">
              {Math.round(rightValue)}
            </p>
            <p className="mt-1 truncate text-[11px] text-white/45">{rightLabel}</p>
            <div className="mt-3.5 flex flex-col gap-1">
              {Array.from({ length: totalSegments }).map((_, idx) => {
                const segFromBottom = totalSegments - idx;
                const filled = segFromBottom <= rightFilled;
                return (
                  <div
                    key={idx}
                    className={`h-[7px] w-full rounded-[3px] transition-colors ${
                      filled
                        ? 'bg-gradient-to-r from-[#D94E1F] to-[#F26B36] shadow-[0_0_10px_rgba(242,107,54,0.18)]'
                        : 'bg-[#1D1D24]'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-white/60">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/55" />
        <p>{note}</p>
      </div>
    </div>
  );
};

export interface HeatmapMatrix {
  days: string[];
  slots: string[];
  values: number[][]; // [slotIdx][dayIdx]
  maxVal: number;
  dayPct: number;
  morningPct: number;
  eveningPct: number;
  summary: string;
}

interface ActivityHeatmapProps {
  title: string;
  matrix: HeatmapMatrix;
}

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({
  title,
  matrix,
}) => {
  const [hoveredCell, setHoveredCell] = useState<{
    day: string;
    slot: string;
    value: number;
  } | null>(null);

  const getTier = (val: number): 'low' | 'mid' | 'high' => {
    if (matrix.maxVal <= 0 || val === 0) return 'low';
    const ratio = val / matrix.maxVal;
    if (ratio >= 0.58) return 'high';
    if (ratio >= 0.22) return 'mid';
    return 'low';
  };

  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-[15px] font-semibold tracking-tight text-white">
            {title}
          </h3>
          {hoveredCell && (
            <span className="font-mono text-[11px] text-[#B7AAFF] tabular-nums">
              {hoveredCell.day} · {hoveredCell.slot}: {hoveredCell.value}
            </span>
          )}
        </div>

        {/* Legend */}
        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[10.5px] text-white/50">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-[3px] border border-white/10"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(-45deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 1.5px, transparent 1.5px, transparent 4px)',
              }}
            />
            Low
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#52468E]" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#9B8BFF]" />
            Peak
          </span>
        </div>

        {/* Matrix Grid */}
        <div className="mt-4 space-y-1.5">
          {matrix.slots.map((slotLabel, rIdx) => (
            <div key={slotLabel} className="grid grid-cols-[36px_repeat(7,1fr)] items-center gap-1.5">
              <span className="font-mono text-[10px] text-white/40 tabular-nums">
                {slotLabel}
              </span>
              {matrix.days.map((dayLabel, cIdx) => {
                const value = matrix.values[rIdx]?.[cIdx] ?? 0;
                const tier = getTier(value);
                const isLow = tier === 'low';
                const isMid = tier === 'mid';
                return (
                  <button
                    key={`${slotLabel}-${dayLabel}`}
                    type="button"
                    aria-label={`${dayLabel} ${slotLabel}: ${value} events`}
                    onMouseEnter={() =>
                      setHoveredCell({ day: dayLabel, slot: slotLabel, value })
                    }
                    onMouseLeave={() => setHoveredCell(null)}
                    className={`h-7 w-full rounded-[6px] border transition-transform duration-150 hover:scale-[1.06] ${
                      isLow
                        ? 'border-white/[0.06] bg-[#14141B]'
                        : isMid
                          ? 'border-[#7C6CE0]/35 bg-[#554797]'
                          : 'border-[#C5BCFF]/40 bg-[#9B8BFF] shadow-[0_0_12px_rgba(139,124,255,0.22)]'
                    }`}
                    style={
                      isLow
                        ? {
                            backgroundImage:
                              'repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1.5px, transparent 1.5px, transparent 5px)',
                          }
                        : undefined
                    }
                  />
                );
              })}
            </div>
          ))}
          <div className="grid grid-cols-[36px_repeat(7,1fr)] gap-1.5 pt-1">
            <span />
            {matrix.days.map((d) => (
              <span
                key={d}
                className="text-center font-mono text-[10px] text-white/40"
              >
                {d}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Time-of-Day Segmented Distribution */}
      <div className="mt-5 space-y-3.5 border-t border-white/[0.06] pt-4">
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#1C1C24]">
          <div
            className="h-full bg-[#9B8BFF] transition-all duration-300"
            style={{ width: `${matrix.dayPct}%` }}
          />
          <div
            className="h-full bg-[#92EB34] transition-all duration-300"
            style={{ width: `${matrix.morningPct}%` }}
          />
          <div
            className="h-full bg-[#3A3A48] transition-all duration-300"
            style={{ width: `${matrix.eveningPct}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <p className="font-display text-lg font-semibold leading-none text-white tabular-nums">
              {matrix.dayPct}%
            </p>
            <p className="mt-1 text-[10.5px] text-white/45">Day time</p>
          </div>
          <div>
            <p className="font-display text-lg font-semibold leading-none text-white tabular-nums">
              {matrix.morningPct}%
            </p>
            <p className="mt-1 text-[10.5px] text-white/45">Morning time</p>
          </div>
          <div>
            <p className="font-display text-lg font-semibold leading-none text-white tabular-nums">
              {matrix.eveningPct}%
            </p>
            <p className="mt-1 text-[10.5px] text-white/45">Evening time</p>
          </div>
        </div>

        <div className="rounded-xl bg-[#14141B] px-3.5 py-2.5 text-[11px] leading-relaxed text-white/60">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A99BFF]" />
            <p>{matrix.summary}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface DonutBreakdownItem {
  id: string;
  label: string;
  count: number;
  pct: number;
  color: string;
  hatched?: boolean;
}

interface AudienceDonutChartProps {
  title: string;
  totalValue: number;
  totalLabel?: string;
  items: DonutBreakdownItem[];
  mode: 'presence' | 'roles' | 'servers';
  onModeChange: (mode: 'presence' | 'roles' | 'servers') => void;
  note: string;
}

export const AudienceDonutChart: React.FC<AudienceDonutChartProps> = ({
  title,
  totalValue,
  totalLabel = 'Total',
  items,
  mode,
  onModeChange,
  note,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const totalCount = Math.max(
    1,
    items.reduce((sum, item) => sum + item.count, 0)
  );

  const segments = useMemo(() => {
    let offset = 0;
    const gap = items.filter((i) => i.count > 0).length > 1 ? 4 : 0;
    return items.map((item) => {
      const frac = item.count / totalCount;
      const rawLen = frac * circumference;
      const dashLen = Math.max(0, rawLen - gap);
      const seg = { ...item, dashLen, offset };
      offset += rawLen;
      return seg;
    });
  }, [items, totalCount, circumference]);

  const activeItem = hoveredId ? items.find((i) => i.id === hoveredId) : null;

  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-[15px] font-semibold tracking-tight text-white">
          {title}
        </h3>
        <select
          aria-label="Audience breakdown dimension"
          value={mode}
          onChange={(e) =>
            onModeChange(e.target.value as 'presence' | 'roles' | 'servers')
          }
          className="h-8 rounded-full border border-white/[0.12] bg-[#16161E] px-3 text-[11px] font-medium text-white/85 focus:border-[#8B7CFF] focus:outline-none"
        >
          <option value="presence">All Status</option>
          <option value="roles">Hub Roles</option>
          <option value="servers">Top Servers</option>
        </select>
      </div>

      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-36 w-36 shrink-0">
          <svg
            viewBox="0 0 136 136"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={title}
          >
            <defs>
              <pattern
                id="voskDonutHatch"
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="6" height="6" fill="#1C1C24" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="2"
                />
              </pattern>
            </defs>
            <circle
              cx="68"
              cy="68"
              r={radius}
              fill="none"
              stroke="url(#voskDonutHatch)"
              strokeWidth="15"
            />
            {segments.map((seg) =>
              seg.count > 0 ? (
                <circle
                  key={seg.id}
                  cx="68"
                  cy="68"
                  r={radius}
                  fill="none"
                  stroke={seg.hatched ? 'url(#voskDonutHatch)' : seg.color}
                  strokeWidth={hoveredId === seg.id ? 18 : 15}
                  strokeDasharray={`${seg.dashLen} ${circumference}`}
                  strokeDashoffset={-seg.offset}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredId(seg.id)}
                  onMouseLeave={() => setHoveredId(null)}
                />
              ) : null
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-2xl font-semibold leading-none text-white tabular-nums">
              {activeItem
                ? activeItem.count.toLocaleString()
                : totalValue.toLocaleString()}
            </span>
            <span className="mt-1 max-w-[82px] truncate text-[10.5px] text-white/45">
              {activeItem ? activeItem.label : totalLabel}
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="flex w-full items-center gap-2 text-left text-xs transition-opacity hover:opacity-100"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="max-w-[110px] truncate text-white/70">
                {item.label}
              </span>
              <span className="h-px flex-1 border-b border-dashed border-white/15" />
              <span className="shrink-0 font-mono text-[11.5px] font-medium text-white tabular-nums">
                {item.pct}%
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-white/55">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/50" />
        <p>{note}</p>
      </div>
    </div>
  );
};

interface ScoreArcGaugeProps {
  title: string;
  score: number;
  label: string;
  onActionClick?: () => void;
}

export const ScoreArcGauge: React.FC<ScoreArcGaugeProps> = ({
  title,
  score,
  label,
  onActionClick,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const totalBars = 17;
  const activeBars = Math.round((clamped / 100) * totalBars);
  const cx = 120;
  const cy = 122;
  const rInner = 64;
  const rOuter = 100;

  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-[15px] font-semibold tracking-tight text-white">
          {title}
        </h3>
        {onActionClick && (
          <button
            type="button"
            onClick={onActionClick}
            aria-label={`Open ${title}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[#14141C] text-white/75 transition-colors hover:border-white/25 hover:text-white"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="relative mx-auto mt-2 flex w-full max-w-[260px] flex-col items-center">
        <svg viewBox="0 0 240 134" className="w-full" role="img" aria-label={`${title}: ${clamped}%`}>
          {Array.from({ length: totalBars }).map((_, idx) => {
            const angleDeg = 180 + (idx / (totalBars - 1)) * 180;
            const halfWidthDeg = 3.5;
            const toRad = (deg: number) => (deg * Math.PI) / 180;
            const a1 = toRad(angleDeg - halfWidthDeg);
            const a2 = toRad(angleDeg + halfWidthDeg);
            const x1 = cx + rOuter * Math.cos(a1);
            const y1 = cy + rOuter * Math.sin(a1);
            const x2 = cx + rOuter * Math.cos(a2);
            const y2 = cy + rOuter * Math.sin(a2);
            const x3 = cx + rInner * Math.cos(a2);
            const y3 = cy + rInner * Math.sin(a2);
            const x4 = cx + rInner * Math.cos(a1);
            const y4 = cy + rInner * Math.sin(a1);
            const filled = idx < activeBars;
            return (
              <polygon
                key={idx}
                points={`${x1},${y1} ${x2},${y2} ${x3},${y3} ${x4},${y4}`}
                fill={filled ? '#9280FF' : '#262630'}
                stroke={filled ? '#B8AEFF' : '#262630'}
                strokeWidth="3.5"
                strokeLinejoin="round"
                className="transition-colors duration-200"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute bottom-2 flex flex-col items-center text-center">
          <span className="font-display text-3xl font-semibold leading-none tracking-tight text-white tabular-nums">
            {clamped}%
          </span>
          <span className="mt-1 text-[11px] text-white/45">{label}</span>
        </div>
      </div>
    </div>
  );
};

export interface SpotlightInsightItem {
  badge: string;
  highlight: string;
  prefix: string;
  suffix: string;
}

interface InsightsSpotlightCardProps {
  items: SpotlightInsightItem[];
}

export const InsightsSpotlightCard: React.FC<InsightsSpotlightCardProps> = ({
  items,
}) => {
  const [index, setIndex] = useState(0);
  const current = items[index % Math.max(1, items.length)] ?? {
    badge: 'Insights',
    prefix: 'Monitoring ',
    highlight: 'live',
    suffix: ' activity across your Voskchat hub.',
  };

  return (
    <div
      className="relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-[22px] p-5 text-white"
      style={{
        background:
          'radial-gradient(120% 100% at 88% 12%, #B5A7FF 0%, #8364FF 34%, #5E3BE6 72%, #4C2AD1 100%)',
      }}
    >
      {/* Subtle decorative star flecks matching reference */}
      <div className="pointer-events-none absolute right-5 top-5 h-24 w-24 opacity-45">
        <span className="absolute right-1 top-2 h-1.5 w-1.5 rounded-full bg-white" />
        <span className="absolute right-7 top-6 h-1 w-1 rounded-full bg-white/80" />
        <span className="absolute right-3 top-11 h-1 w-1 rounded-full bg-white/75" />
        <span className="absolute right-12 top-1 h-1 w-1 rounded-full bg-white/60" />
        <span className="absolute right-9 top-14 h-1.5 w-1.5 rounded-full bg-white/70" />
        <span className="absolute right-0 top-16 h-1 w-1 rounded-full bg-white/60" />
        <span className="absolute right-14 top-9 h-0.5 w-0.5 rounded-full bg-white" />
      </div>

      <div className="relative z-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
          <Lightbulb className="h-3 w-3" />
          {current.badge}
        </span>

        <p className="mt-5 max-w-[290px] font-display text-[21px] font-medium leading-[1.32] tracking-[-0.015em] text-white/95">
          {current.prefix}
          <span className="mx-1 inline-flex items-center rounded-full border border-white/55 bg-white/15 px-2.5 py-0.5 text-[19px] font-semibold text-white tabular-nums backdrop-blur-sm">
            {current.highlight}
          </span>
          {current.suffix}
        </p>
      </div>

      {/* Interactive segmented stepper */}
      <div className="relative z-10 mt-6 flex items-center gap-1.5">
        {items.map((item, i) => {
          const active = i === index % items.length;
          return (
            <button
              key={item.badge + i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`View insight ${i + 1}`}
              className={`h-3.5 flex-1 rounded-[4px] transition-all duration-200 ${
                active
                  ? 'bg-white shadow-[0_0_12px_rgba(255,255,255,0.45)]'
                  : 'bg-white/25 hover:bg-white/40'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};
