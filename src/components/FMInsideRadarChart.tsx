import React from 'react';
import { Language, RadarAxisValues } from '../types/player';
import { RADAR_AXES } from '../utils/fmInsideScouting';

interface FMInsideRadarChartProps {
  primaryValues: RadarAxisValues;
  primaryLabel?: string;
  primaryColor?: string;
  primaryFill?: string;
  overlayValues?: RadarAxisValues | null;
  overlayLabel?: string;
  overlayColor?: string;
  overlayFill?: string;
  overlayDashed?: boolean;
  darkSurface?: boolean;
  size?: number;
  language: Language;
}

export const FMInsideRadarChart: React.FC<FMInsideRadarChartProps> = ({
  primaryValues,
  primaryLabel,
  primaryColor = '#10B981',
  primaryFill = 'rgba(16, 185, 129, 0.24)',
  overlayValues,
  overlayLabel,
  overlayColor = '#F59E0B',
  overlayFill = 'rgba(245, 158, 11, 0.10)',
  overlayDashed = true,
  darkSurface = true,
  size = 264,
  language,
}) => {
  const isHe = language === 'he';
  const center = size / 2;
  const maxRadius = size * 0.34;
  const labelRadius = maxRadius + 24;
  const rings = [20, 40, 60, 80, 100];

  const getPoint = (axisIndex: number, value: number, radiusOverride?: number) => {
    const angle = (Math.PI * 2 * axisIndex) / RADAR_AXES.length - Math.PI / 2;
    const r = radiusOverride !== undefined ? radiusOverride : (Math.max(0, Math.min(100, value)) / 100) * maxRadius;
    return {
      x: center + Math.cos(angle) * r,
      y: center + Math.sin(angle) * r,
    };
  };

  const toPolygonPoints = (values: RadarAxisValues) =>
    RADAR_AXES.map((axis, idx) => {
      const p = getPoint(idx, values[axis.key]);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');

  const gridStroke = darkSurface ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.18)';
  const spokeStroke = darkSurface ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.16)';
  const labelTextClass = darkSurface ? 'fill-slate-300' : 'fill-slate-600 dark:fill-slate-300';
  const valueTextClass = darkSurface ? 'fill-white' : 'fill-slate-900 dark:fill-white';
  const deltaPositive = darkSurface ? 'fill-emerald-400' : 'fill-emerald-600 dark:fill-emerald-400';
  const deltaNegative = darkSurface ? 'fill-rose-400' : 'fill-rose-600 dark:fill-rose-400';

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="max-w-full h-auto select-none overflow-visible"
        role="img"
        aria-label={primaryLabel || 'FMInside Attribute Radar'}
      >
        {/* Concentric octagonal rings */}
        {rings.map(ring => {
          const pts = RADAR_AXES.map((_, idx) => {
            const p = getPoint(idx, ring);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke={gridStroke}
              strokeWidth={ring === 60 ? 1.25 : 0.9}
              strokeDasharray={ring === 60 ? '3 3' : undefined}
            />
          );
        })}

        {/* Axis spokes */}
        {RADAR_AXES.map((axis, idx) => {
          const outer = getPoint(idx, 100);
          return (
            <line
              key={axis.key}
              x1={center}
              y1={center}
              x2={outer.x}
              y2={outer.y}
              stroke={spokeStroke}
              strokeWidth={1}
            />
          );
        })}

        {/* Overlay polygon (Israeli League Benchmark OR Player B) */}
        {overlayValues && (
          <g>
            <polygon
              points={toPolygonPoints(overlayValues)}
              fill={overlayFill}
              stroke={overlayColor}
              strokeWidth={1.8}
              strokeDasharray={overlayDashed ? '5 3' : undefined}
              strokeLinejoin="round"
            />
            {RADAR_AXES.map((axis, idx) => {
              const p = getPoint(idx, overlayValues[axis.key]);
              return (
                <circle
                  key={`ov-${axis.key}`}
                  cx={p.x}
                  cy={p.y}
                  r={2.5}
                  fill={overlayColor}
                  opacity={0.9}
                />
              );
            })}
          </g>
        )}

        {/* Primary player polygon */}
        <g>
          <polygon
            points={toPolygonPoints(primaryValues)}
            fill={primaryFill}
            stroke={primaryColor}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          {RADAR_AXES.map((axis, idx) => {
            const p = getPoint(idx, primaryValues[axis.key]);
            return (
              <circle
                key={`pr-${axis.key}`}
                cx={p.x}
                cy={p.y}
                r={3.2}
                fill={primaryColor}
                stroke={darkSurface ? '#0F172A' : '#FFFFFF'}
                strokeWidth={1.4}
              />
            );
          })}
        </g>

        {/* Axis labels + primary score + optional delta vs overlay */}
        {RADAR_AXES.map((axis, idx) => {
          const p = getPoint(idx, 100, labelRadius);
          const pVal = Math.round(primaryValues[axis.key]);
          const oVal = overlayValues ? Math.round(overlayValues[axis.key]) : null;
          const diff = oVal !== null ? pVal - oVal : null;
          const label = isHe ? axis.labelHe : axis.labelEn;

          return (
            <g key={`lbl-${axis.key}`} transform={`translate(${p.x}, ${p.y})`}>
              <text
                y={-5}
                textAnchor="middle"
                className={`${labelTextClass} text-[10px] font-semibold tracking-tight`}
              >
                {label}
              </text>
              <text
                y={8}
                textAnchor="middle"
                className={`${valueTextClass} text-[10px] font-bold`}
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
              >
                {pVal}
                {diff !== null && (
                  <tspan
                    dx={3}
                    className={diff >= 0 ? deltaPositive : deltaNegative}
                    style={{ fontSize: '9px' }}
                  >
                    {diff >= 0 ? `+${diff}` : diff}
                  </tspan>
                )}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Quiet Legend */}
      {(primaryLabel || overlayLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 mt-1 text-[11px] font-medium">
          {primaryLabel && (
            <span className={`inline-flex items-center gap-1.5 ${darkSurface ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200'}`}>
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: primaryColor }} />
              {primaryLabel}
            </span>
          )}
          {overlayLabel && overlayValues && (
            <span className={`inline-flex items-center gap-1.5 ${darkSurface ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'}`}>
              <span
                className="w-3.5 h-0 border-t-2"
                style={{
                  borderColor: overlayColor,
                  borderStyle: overlayDashed ? 'dashed' : 'solid',
                }}
              />
              {overlayLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
