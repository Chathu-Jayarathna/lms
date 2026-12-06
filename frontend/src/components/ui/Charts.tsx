import React from 'react';
import { cn } from '../../utils/cn';

export type ChartTone = 'sky' | 'emerald' | 'amber' | 'indigo' | 'rose' | 'purple' | 'slate';

const TONE_MAP: Record<ChartTone, { fill: string; bar: string; dot: string; text: string }> = {
  sky: { fill: '#0284c7', bar: 'bg-sky-600', dot: 'bg-sky-600', text: 'text-sky-700' },
  emerald: { fill: '#059669', bar: 'bg-emerald-600', dot: 'bg-emerald-600', text: 'text-emerald-700' },
  amber: { fill: '#d97706', bar: 'bg-amber-500', dot: 'bg-amber-500', text: 'text-amber-700' },
  indigo: { fill: '#4f46e5', bar: 'bg-indigo-600', dot: 'bg-indigo-600', text: 'text-indigo-700' },
  rose: { fill: '#e11d48', bar: 'bg-rose-600', dot: 'bg-rose-600', text: 'text-rose-700' },
  purple: { fill: '#9333ea', bar: 'bg-purple-600', dot: 'bg-purple-600', text: 'text-purple-700' },
  slate: { fill: '#64748b', bar: 'bg-slate-500', dot: 'bg-slate-500', text: 'text-slate-600' },
};

export interface BarChartDatum {
  label: string;
  value: number;
  max?: number;
  formattedValue?: string;
  hint?: string;
  tone?: ChartTone;
}

export interface HorizontalBarChartProps {
  data: BarChartDatum[];
  emptyMessage?: string;
  defaultMax?: number;
  className?: string;
}

export const HorizontalBarChart: React.FC<HorizontalBarChartProps> = ({
  data,
  emptyMessage = 'No data available yet.',
  defaultMax,
  className,
}) => {
  if (!data || data.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
        {emptyMessage}
      </div>
    );
  }

  const computedMax =
    defaultMax ??
    Math.max(
      1,
      ...data.map((d) => d.max ?? d.value)
    );

  return (
    <div className={cn('space-y-3.5', className)} role="list" aria-label="Comparison bar chart">
      {data.map((item, idx) => {
        const cap = item.max ?? computedMax;
        const pct = cap > 0 ? Math.min(100, Math.max(0, Math.round((item.value / cap) * 100))) : 0;
        const tone = TONE_MAP[item.tone || 'sky'];

        return (
          <div key={`${item.label}-${idx}`} className="space-y-1.5" role="listitem">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-800 truncate" title={item.label}>
                {item.label}
              </span>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                {item.hint && <span className="text-[11px] text-slate-400">{item.hint}</span>}
                <span className={cn('font-bold', tone.text)}>
                  {item.formattedValue ?? item.value}
                </span>
              </div>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-500', tone.bar)}
                style={{ width: `${pct}%` }}
                aria-label={`${item.label}: ${item.formattedValue ?? item.value}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface DonutSegment {
  label: string;
  value: number;
  tone: ChartTone;
}

export interface DonutChartProps {
  segments: DonutSegment[];
  centerValue: string | number;
  centerLabel: string;
  size?: number;
  ariaLabel?: string;
  className?: string;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  centerValue,
  centerLabel,
  size = 148,
  ariaLabel = 'Distribution donut chart',
  className,
}) => {
  const normalizedSegments = segments.map((s) => ({
    ...s,
    value: typeof s.value === 'number' && Number.isFinite(s.value) ? Math.max(0, s.value) : 0,
  }));
  const total = normalizedSegments.reduce((sum, s) => sum + s.value, 0);
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className={cn('flex flex-col items-center gap-4', className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaLabel}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            normalizedSegments
              .filter((s) => s.value > 0)
              .map((seg, idx) => {
                const fraction = seg.value / total;
                const dashLength = fraction * circumference;
                const dashArray = `${dashLength} ${circumference - dashLength}`;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += dashLength;

                return (
                  <circle
                    key={`${seg.label}-${idx}`}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="transparent"
                    stroke={TONE_MAP[seg.tone].fill}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                  >
                    <title>{`${seg.label}: ${seg.value} (${Math.round(fraction * 100)}%)`}</title>
                  </circle>
                );
              })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
          <span className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
            {centerValue ?? 0}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mt-1">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {normalizedSegments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div
              key={seg.label}
              className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 last:border-b-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={cn('w-2.5 h-2.5 rounded-full shrink-0', TONE_MAP[seg.tone].dot)} />
                <span className="text-slate-700 font-medium truncate">{seg.label}</span>
              </div>
              <span className="font-bold text-slate-900 tabular-nums shrink-0">
                {seg.value.toLocaleString()}{' '}
                <span className="text-slate-400 font-normal">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface RadialProgressProps {
  percentage: number;
  label: string;
  sublabel?: string;
  tone?: ChartTone;
  size?: number;
  className?: string;
}

export const RadialProgress: React.FC<RadialProgressProps> = ({
  percentage,
  label,
  sublabel,
  tone = 'sky',
  size = 112,
  className,
}) => {
  const numericPercentage = typeof percentage === 'number' && Number.isFinite(percentage) ? percentage : 0;
  const clamped = Math.min(100, Math.max(0, Math.round(numericPercentage)));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className={cn('flex flex-col items-center text-center', className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${label}: ${clamped}%`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={TONE_MAP[tone].fill}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-extrabold text-slate-900 tabular-nums">{clamped}%</span>
        </div>
      </div>
      <span className="text-xs font-bold text-slate-800 mt-2">{label}</span>
      {sublabel && <span className="text-[11px] text-slate-500 mt-0.5">{sublabel}</span>}
    </div>
  );
};

export interface TrendBucketItem {
  label: string;
  primary: number;
  secondary?: number;
}

export interface VerticalTrendChartProps {
  data: TrendBucketItem[];
  primaryLabel: string;
  secondaryLabel?: string;
  primaryTone?: ChartTone;
  secondaryTone?: ChartTone;
  emptyMessage?: string;
  className?: string;
}

export const VerticalTrendChart: React.FC<VerticalTrendChartProps> = ({
  data,
  primaryLabel,
  secondaryLabel,
  primaryTone = 'sky',
  secondaryTone = 'emerald',
  emptyMessage = 'No trend records available for the selected filters.',
  className,
}) => {
  if (!data || data.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
        {emptyMessage}
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.primary, d.secondary ?? 0))
  );
  const pStyle = TONE_MAP[primaryTone];
  const sStyle = TONE_MAP[secondaryTone];

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className={cn('w-2.5 h-2.5 rounded-sm', pStyle.bar)} />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className={cn('w-2.5 h-2.5 rounded-sm', sStyle.bar)} />
            {secondaryLabel}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <div
          className="flex items-end gap-2.5 h-40 pt-4 pb-1 px-2 border-b border-slate-200 min-w-[260px]"
          role="list"
          aria-label={`${primaryLabel} trend chart`}
        >
          {data.slice(-14).map((item) => {
            const pHeight = Math.max(item.primary > 0 ? 8 : 2, Math.round((item.primary / maxVal) * 100));
            const sVal = item.secondary ?? 0;
            const sHeight = Math.max(sVal > 0 ? 8 : 2, Math.round((sVal / maxVal) * 100));
            return (
              <div
                key={item.label}
                className="flex-1 min-w-[32px] flex flex-col items-center gap-1.5 h-full justify-end"
                role="listitem"
              >
                <div className="flex items-end justify-center gap-1 w-full h-28">
                  <div
                    className={cn('w-3.5 rounded-t-sm transition-all', pStyle.bar)}
                    style={{ height: `${pHeight}%` }}
                    title={`${item.label} ${primaryLabel}: ${item.primary}`}
                  />
                  {secondaryLabel && (
                    <div
                      className={cn('w-3.5 rounded-t-sm transition-all', sStyle.bar)}
                      style={{ height: `${sHeight}%` }}
                      title={`${item.label} ${secondaryLabel}: ${sVal}`}
                    />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-mono truncate max-w-[56px]">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
