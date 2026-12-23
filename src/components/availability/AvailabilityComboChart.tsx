import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from 'recharts';

export interface AvailabilityComboChartDatum {
  key: string;
  availability: number;
  durationValue: number;
  isBreached: boolean;
  raw: any;
}

interface AvailabilityComboChartProps {
  data: AvailabilityComboChartDatum[];
  slaThreshold: number;
  durationUnit: 'min' | 'h';
  durationLabel: string;
  availabilityLabel: string;
  selectedKey?: string | null;
  onSelectKey?: (key: string) => void;
  xTickFormatter?: (val: string) => string;
  renderTooltip: (raw: any) => React.ReactNode;
  maxBarSize?: number;
}

/**
 * 统一的可用度复合图标准规范（适用于日 / 周 / 月 / 年维度）：
 * - 左轴 (折线，蓝 #2563eb，跌破SLA节点标红 #dc2626)：可用度 (%)，动态贴合数据与SLA基线避免裁剪
 * - 右轴 (柱状，珊瑚红 #f87171，强制从 0 基线起步)：等效停机时长 (min / h)
 * - 基准线 (红虚线 #dc2626)：合同 SLA 阈值 (%)
 */
export const AvailabilityComboChart: React.FC<AvailabilityComboChartProps> = ({
  data,
  slaThreshold,
  durationUnit,
  durationLabel,
  availabilityLabel,
  selectedKey,
  onSelectKey,
  xTickFormatter,
  renderTooltip,
  maxBarSize = 28
}) => {
  const { availDomain, durationMax } = useMemo(() => {
    const availValues = data.map(d => d.availability).filter(v => Number.isFinite(v));
    availValues.push(slaThreshold);
    const minVal = availValues.length > 0 ? Math.min(...availValues) : 98;
    // Leave comfortable padding below the lowest point / SLA line, snapped to 0.5% increments
    const paddedMin = Math.max(0, Math.floor((minVal - 0.5) * 2) / 2);
    const safeMin = paddedMin >= 100 ? 99 : paddedMin;

    const maxDur = data.reduce((m, d) => Math.max(m, d.durationValue || 0), 0);
    const safeDurMax = maxDur > 0 ? Math.ceil(maxDur * 1.25) : durationUnit === 'h' ? 5 : 60;

    return {
      availDomain: [safeMin, 100] as [number, number],
      durationMax: safeDurMax
    };
  }, [data, slaThreshold, durationUnit]);

  const axisUnitShort = durationUnit === 'h' ? 'h' : 'm';

  return (
    <div className="space-y-2.5">
      {/* Unified Legend Bar */}
      <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center">
            <span className="w-3 h-0.5 bg-blue-600" />
            <span className="w-2 h-2 -ml-1 rounded-full bg-blue-600" />
          </span>
          <span>{availabilityLabel} (%) · 左轴</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-600" />
          <span>低于 SLA 节点</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-red-400/75" />
          <span>{durationLabel} ({durationUnit}) · 右轴</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 border-t border-dashed border-red-600" />
          <span>SLA 基线 ({slaThreshold}%)</span>
        </span>
      </div>

      {/* Unified Chart Canvas */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 12, right: 16, left: -4, bottom: 4 }}
            onClick={(state: any) => {
              if (onSelectKey && state && state.activePayload && state.activePayload.length > 0) {
                onSelectKey(state.activePayload[0].payload.key);
              }
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="key"
              stroke="#64748b"
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
              tickFormatter={xTickFormatter}
            />
            <YAxis
              yAxisId="left"
              domain={availDomain}
              stroke="#2563eb"
              tick={{ fontSize: 11, fill: '#1d4ed8' }}
              tickLine={false}
              axisLine={false}
              unit="%"
              width={52}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, durationMax]}
              stroke="#e11d48"
              tick={{ fontSize: 11, fill: '#be123c' }}
              tickLine={false}
              axisLine={false}
              unit={axisUnitShort}
              width={48}
            />
            <Tooltip
              cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
              content={({ active, payload }) => {
                if (active && payload && payload.length > 0) {
                  return renderTooltip(payload[0].payload.raw);
                }
                return null;
              }}
            />
            <ReferenceLine
              yAxisId="left"
              y={slaThreshold}
              stroke="#dc2626"
              strokeDasharray="5 4"
              strokeWidth={1.5}
              label={{
                value: `SLA ${slaThreshold}%`,
                fill: '#dc2626',
                fontSize: 10,
                fontWeight: 600,
                position: 'insideTopRight'
              }}
            />
            <Bar
              yAxisId="right"
              dataKey="durationValue"
              name={`${durationLabel} (${durationUnit})`}
              radius={[3, 3, 0, 0]}
              maxBarSize={maxBarSize}
              className="cursor-pointer"
            >
              {data.map(entry => {
                const isSelected = selectedKey === entry.key;
                return (
                  <Cell
                    key={entry.key}
                    fill={isSelected ? '#e11d48' : '#f87171'}
                    fillOpacity={isSelected ? 0.92 : 0.62}
                  />
                );
              })}
            </Bar>
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="availability"
              name={`${availabilityLabel} (%)`}
              stroke="#2563eb"
              strokeWidth={2.5}
              activeDot={{ r: 6, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 2 }}
              dot={(props: any) => {
                const { cx, cy, payload } = props;
                if (cx == null || cy == null) return <g key={payload?.key} />;
                const isBreach = payload.availability < slaThreshold;
                const isSelected = selectedKey === payload.key;
                return (
                  <circle
                    key={payload.key}
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 6.5 : isBreach ? 4.5 : 3.5}
                    fill={isBreach ? '#dc2626' : '#2563eb'}
                    stroke={isSelected ? '#ffffff' : 'none'}
                    strokeWidth={isSelected ? 2 : 0}
                    className="cursor-pointer"
                    onClick={e => {
                      e.stopPropagation();
                      if (onSelectKey) onSelectKey(payload.key);
                    }}
                  />
                );
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
