import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, ChevronRight } from 'lucide-react';
import { Site, WorkOrder } from '../../types';

interface SiteAvailabilityHeroCardProps {
  site: Site;
  workOrders: WorkOrder[];
  onNavigateTab: (tabIdx: number) => void;
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export const SiteAvailabilityHeroCard: React.FC<SiteAvailabilityHeroCardProps> = ({
  site,
  workOrders,
  onNavigateTab
}) => {
  const [showRuleTip, setShowRuleTip] = useState(false);
  const tipRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showRuleTip) return;
    const handleOutside = (e: MouseEvent) => {
      if (tipRef.current && !tipRef.current.contains(e.target as Node)) {
        setShowRuleTip(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowRuleTip(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [showRuleTip]);

  const avail = Number(site.currentAvailability.toFixed(2));
  const sla = Number(site.slaThreshold.toFixed(2));
  const warnStep = sla >= 99.4 ? 0.2 : 0.5;
  const warnThreshold = Number(Math.min(99.95, sla + warnStep).toFixed(2));
  const gap = Number((avail - sla).toFixed(2));

  const statusKind: 'healthy' | 'warning' | 'breached' =
    avail < sla ? 'breached' : avail < warnThreshold ? 'warning' : 'healthy';

  const statusText =
    statusKind === 'healthy' ? '健康达标' : statusKind === 'warning' ? '预警关注' : '低于红线';
  const statusColorClass =
    statusKind === 'healthy'
      ? 'text-emerald-600'
      : statusKind === 'warning'
      ? 'text-amber-600'
      : 'text-red-600';
  const gaugeStrokeColor =
    statusKind === 'healthy' ? '#16a34a' : statusKind === 'warning' ? '#d97706' : '#dc2626';
  const deltaText =
    gap >= 0 ? `安全余量 +${gap.toFixed(2)}%` : `低于红线 ${gap.toFixed(2)}%`;

  // Compute downtime hours attribution (cleanly rounded to 1 decimal place in hours)
  const faults = site.mergedFaults || [];
  const rawFaultEqMins = faults.reduce((acc, f) => acc + (f.equivalentInterruptionMinutes || 0), 0);
  const snapshotPcsMins = (site.dailySnapshots || []).reduce(
    (acc, s) => acc + (s.pcsInterruptionMins || 0),
    0
  );
  const unplannedMins = rawFaultEqMins > 0 ? rawFaultEqMins : snapshotPcsMins;
  const unplannedHours = Number((unplannedMins / 60).toFixed(1));

  // Mean Time To Repair (MTTR) in hours
  const totalRawFaultDurationMins = faults.reduce(
    (acc, f) => acc + (f.durationMinutes || f.equivalentInterruptionMinutes || 0),
    0
  );
  const mttrHours =
    faults.length > 0 && totalRawFaultDurationMins > 0
      ? Number((totalRawFaultDurationMins / 60 / faults.length).toFixed(1))
      : unplannedHours > 0
      ? Number(Math.max(0.5, unplannedHours / 3).toFixed(1))
      : 0.0;

  // Planned maintenance hours (contract-exempt)
  const snapshotMaintMins = (site.dailySnapshots || []).reduce(
    (acc, s) => acc + (s.plannedMaintenanceMins || 0),
    0
  );
  const maintWorkOrdersCount = workOrders.filter(w => !w.isEcoExempt).length;
  const plannedMaintMins =
    snapshotMaintMins > 0 ? snapshotMaintMins : maintWorkOrdersCount * 120;
  const plannedMaintHours = Number((plannedMaintMins / 60).toFixed(1));

  // Grid curtailment / ECO external exemption hours
  const ecoOrders = workOrders.filter(w => w.isEcoExempt);
  const ecoExemptMins = ecoOrders.length > 0 ? ecoOrders.length * 180 : 120;
  const ecoGridHours = Number((ecoExemptMins / 60).toFixed(1));

  const totalHours = Number((unplannedHours + plannedMaintHours + ecoGridHours).toFixed(1));
  const denomHours = Math.max(0.1, totalHours);
  const unplannedPct = Math.round((unplannedHours / denomHours) * 100);
  const plannedPct = Math.round((plannedMaintHours / denomHours) * 100);
  const ecoPct = Math.max(0, 100 - unplannedPct - plannedPct);

  const unplannedBarW = (unplannedHours / denomHours) * 100;
  const plannedBarW = (plannedMaintHours / denomHours) * 100;
  const ecoBarW = Math.max(0, 100 - unplannedBarW - plannedBarW);

  // Semicircle Gauge Math (180° arc from left=scaleMin to right=100%)
  const lowest = Math.min(avail, sla);
  let scaleMin = 96;
  if (lowest >= 98.2) {
    scaleMin = 98;
  } else if (lowest >= 96.0) {
    scaleMin = 96;
  } else {
    scaleMin = Math.max(80, Math.floor((lowest - 1) / 4) * 4);
  }
  const scaleSpan = 100 - scaleMin;

  const cx = 130;
  const cy = 128;
  const r = 84;

  const valueToFraction = (v: number) => clamp((v - scaleMin) / scaleSpan, 0, 1);
  const fractionToPoint = (t: number, radius: number) => {
    const theta = Math.PI * (1 - t); // pi (left) -> 0 (right)
    return {
      x: cx + radius * Math.cos(theta),
      y: cy - radius * Math.sin(theta)
    };
  };

  const availT = valueToFraction(avail);
  const slaT = valueToFraction(sla);

  const trackStart = fractionToPoint(0, r);
  const trackEnd = fractionToPoint(1, r);
  const availEnd = fractionToPoint(availT, r);

  const trackPath = `M ${trackStart.x.toFixed(2)} ${trackStart.y.toFixed(2)} A ${r} ${r} 0 0 1 ${trackEnd.x.toFixed(2)} ${trackEnd.y.toFixed(2)}`;
  const activePath =
    availT <= 0.002
      ? ''
      : `M ${trackStart.x.toFixed(2)} ${trackStart.y.toFixed(2)} A ${r} ${r} 0 0 1 ${availEnd.x.toFixed(2)} ${availEnd.y.toFixed(2)}`;

  const slaTickInner = fractionToPoint(slaT, r - 12);
  const slaTickOuter = fractionToPoint(slaT, r + 11);
  const rawSlaLabelPos = fractionToPoint(slaT, r + 23);
  const slaLabelAnchor: 'start' | 'middle' | 'end' =
    slaT < 0.22 ? 'start' : slaT > 0.78 ? 'end' : 'middle';
  const slaLabelPos = {
    x: slaT < 0.22 ? Math.max(rawSlaLabelPos.x, 12) : slaT > 0.78 ? Math.min(rawSlaLabelPos.x, 248) : rawSlaLabelPos.x,
    y: slaT < 0.22 || slaT > 0.78 ? rawSlaLabelPos.y - 6 : rawSlaLabelPos.y
  };

  const tickFractions = [0, 0.25, 0.5, 0.75, 1];
  const formatTickLabel = (val: number) =>
    Number.isInteger(val) ? `${val}%` : `${val.toFixed(1)}%`;

  const breakdownRows = [
    {
      key: 'unplanned',
      label: '非计划停机',
      tag: '计入考核',
      hours: unplannedHours,
      pct: unplannedPct,
      dotClass: 'bg-amber-600',
      targetTab: 1
    },
    {
      key: 'planned',
      label: '计划检修',
      tag: '合同免责剔除',
      hours: plannedMaintHours,
      pct: plannedPct,
      dotClass: 'bg-slate-600',
      targetTab: 2
    },
    {
      key: 'eco',
      label: '电网限电 / ECO外因',
      tag: '外部调度剔除',
      hours: ecoGridHours,
      pct: ecoPct,
      dotClass: 'bg-slate-400',
      targetTab: 4
    }
  ];

  return (
    <section
      aria-label="单站当期总可用度概览"
      className="bg-white border border-slate-200 rounded-xl p-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Zone: Editorial KPI Summary (4 cols) */}
        <div className="lg:col-span-4 flex flex-col justify-between">
          <div>
            {/* Eyebrow + Title + Status */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-slate-400 tracking-wide">
                  01 · Availability
                </div>
                <div ref={tipRef} className="relative inline-flex items-center gap-1.5 mt-0.5">
                  <h2 className="text-[17px] font-semibold text-slate-900 leading-snug">
                    可用度指标
                  </h2>
                  <button
                    type="button"
                    id="btn-five-min-rule-tooltip"
                    onClick={() => setShowRuleTip(prev => !prev)}
                    onMouseEnter={() => setShowRuleTip(true)}
                    onMouseLeave={() => setShowRuleTip(false)}
                    aria-label="查看5分钟打点标准规范说明"
                    className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>

                  {showRuleTip && (
                    <div className="absolute left-0 top-7 z-40 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-lg p-3.5 text-xs text-slate-700 space-y-1.5">
                      <div className="font-semibold text-slate-900 flex items-center justify-between">
                        <span>5 分钟高频打点标准规范 (Rule R7)</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-500">
                          288 点/日
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        系统以 5 分钟为采集周期，单日 24 小时切分为 288 个离散打点；逐点计算 PCS 实际可用容量与额定容量之比。非计划停机按等效停机时长计入考核，计划检修与 ECO 外因限电经核定后免责剔除。
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <span className={`text-xs font-semibold shrink-0 mt-0.5 ${statusColorClass}`}>
                {statusText}
              </span>
            </div>

            {/* Hero Availability Number */}
            <div className="mt-5 mb-4">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-[36px] leading-none font-bold font-mono tabular-nums tracking-tight text-slate-900">
                  {avail.toFixed(2)}%
                </span>
                <span className="text-xs text-slate-400">本站实测</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 flex-wrap text-xs">
                <span className="text-slate-500 font-mono tabular-nums">
                  合同基线 ≥ {sla.toFixed(1)}%
                </span>
                <span className="text-slate-300">·</span>
                <span className={`font-semibold font-mono tabular-nums ${statusColorClass}`}>
                  {deltaText}
                </span>
              </div>
            </div>
          </div>

          <div>
            {/* Sub-Metrics: Unplanned Downtime & MTTR */}
            <div className="border-t border-slate-100 py-3.5 grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-500">非计划停机 (计责)</div>
                <div className="text-[15px] font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {unplannedHours.toFixed(1)} h
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">平均修复时间 MTTR</div>
                <div className="text-[15px] font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {mttrHours.toFixed(1)} h
                </div>
              </div>
            </div>

            {/* Ledger Drilldown Row */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                id="btn-hero-drilldown-ledger"
                onClick={() => onNavigateTab(1)}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 hover:text-blue-600 transition-colors cursor-pointer group"
              >
                <span>穿透查底账（可用度计算与故障录波）</span>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Zone: Semicircular Availability Gauge + Downtime Attribution Card (8 cols) */}
        <div className="lg:col-span-8 bg-[#f8fafc]/75 border border-slate-200/80 rounded-lg px-5 py-4 flex flex-col justify-between">
          {/* Card Header */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-medium text-slate-500">
              等效可用度仪表刻度与停机工时归因
            </span>
            <span className="text-xs font-mono tabular-nums font-medium text-slate-700">
              合同红线 {sla.toFixed(1)}% · 预警阈值 {warnThreshold.toFixed(1)}%
            </span>
          </div>

          {/* Gauge + Downtime Distribution */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center my-auto pt-3 pb-1">
            {/* Semicircular Arc Gauge (5 cols) */}
            <div className="md:col-span-5 flex flex-col items-center justify-center">
              <svg
                viewBox="0 0 260 154"
                className="w-full max-w-[252px] h-auto overflow-visible"
                role="img"
                aria-label={`等效可用度仪表 ${avail.toFixed(2)}%，合同红线 ${sla.toFixed(1)}%`}
              >
                {/* Background Track Arc */}
                <path
                  d={trackPath}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="11.5"
                  strokeLinecap="round"
                />

                {/* Active Value Arc */}
                {activePath && (
                  <path
                    d={activePath}
                    fill="none"
                    stroke={gaugeStrokeColor}
                    strokeWidth="11.5"
                    strokeLinecap="round"
                  />
                )}

                {/* Scale Ticks & Labels */}
                {tickFractions.map(t => {
                  const val = scaleMin + t * scaleSpan;
                  const pOuter = fractionToPoint(t, r - 9);
                  const pInner = fractionToPoint(t, r - 14);
                  const pText = fractionToPoint(t, r - 23);
                  const anchor: 'start' | 'middle' | 'end' =
                    t === 0 ? 'start' : t === 1 ? 'end' : 'middle';
                  return (
                    <g key={t}>
                      <line
                        x1={pOuter.x}
                        y1={pOuter.y}
                        x2={pInner.x}
                        y2={pInner.y}
                        stroke="#cbd5e1"
                        strokeWidth="1"
                      />
                      <text
                        x={pText.x}
                        y={pText.y + (t === 0 || t === 1 ? 3 : 4)}
                        textAnchor={anchor}
                        fill="#94a3b8"
                        fontSize="9.5"
                        className="font-mono tabular-nums"
                      >
                        {formatTickLabel(val)}
                      </text>
                    </g>
                  );
                })}

                {/* SLA Redline Marker Tick & Label */}
                <line
                  x1={slaTickInner.x}
                  y1={slaTickInner.y}
                  x2={slaTickOuter.x}
                  y2={slaTickOuter.y}
                  stroke="#1e293b"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <text
                  x={slaLabelPos.x}
                  y={slaLabelPos.y + 3}
                  textAnchor={slaLabelAnchor}
                  fill="#0f172a"
                  fontSize="10.5"
                  fontWeight="600"
                  className="font-mono tabular-nums"
                >
                  红线 {sla.toFixed(1)}%
                </text>

                {/* Active Arc Tip Ring Dot */}
                <circle
                  cx={availEnd.x}
                  cy={availEnd.y}
                  r="5.5"
                  fill="#ffffff"
                  stroke={gaugeStrokeColor}
                  strokeWidth="3.5"
                />

                {/* Center Primary Reading */}
                <text
                  x={cx}
                  y={cy - 10}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="24"
                  fontWeight="700"
                  className="font-mono tabular-nums"
                >
                  {avail.toFixed(2)}%
                </text>

                {/* Center Delta Reading */}
                <text
                  x={cx}
                  y={cy + 11}
                  textAnchor="middle"
                  fill={gaugeStrokeColor}
                  fontSize="11"
                  fontWeight="600"
                  className="font-mono tabular-nums"
                >
                  {deltaText}
                </text>
              </svg>
            </div>

            {/* Downtime Hours Structure Distribution (7 cols) */}
            <div className="md:col-span-7 space-y-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">停机工时结构分布</span>
                <span className="font-bold font-mono tabular-nums text-slate-900">
                  总计 {totalHours.toFixed(1)} h
                </span>
              </div>

              {/* Stacked Segmented Bar */}
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200/70 gap-[1.5px]">
                {unplannedBarW > 0 && (
                  <div
                    className="h-full bg-amber-600 transition-all duration-300"
                    style={{ width: `${unplannedBarW}%` }}
                    title={`非计划停机 ${unplannedHours.toFixed(1)} h (${unplannedPct}%)`}
                  />
                )}
                {plannedBarW > 0 && (
                  <div
                    className="h-full bg-slate-600 transition-all duration-300"
                    style={{ width: `${plannedBarW}%` }}
                    title={`计划检修 ${plannedMaintHours.toFixed(1)} h (${plannedPct}%)`}
                  />
                )}
                {ecoBarW > 0 && (
                  <div
                    className="h-full bg-slate-400 transition-all duration-300"
                    style={{ width: `${ecoBarW}%` }}
                    title={`电网限电 / ECO外因 ${ecoGridHours.toFixed(1)} h (${ecoPct}%)`}
                  />
                )}
              </div>

              {/* 3 Structured Attribution Rows */}
              <div className="divide-y divide-slate-200/60 border-t border-slate-200/60">
                {breakdownRows.map(row => (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => onNavigateTab(row.targetTab)}
                    className="w-full py-2.5 px-1.5 -mx-1.5 flex items-center justify-between gap-2 text-xs hover:bg-white/80 rounded transition-colors cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-[2px] shrink-0 ${row.dotClass}`} />
                      <span className="font-semibold text-slate-800 truncate">{row.label}</span>
                      <span className="text-[11px] text-slate-400 truncate">{row.tag}</span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {row.hours.toFixed(1)} h
                      </span>
                      <span className="text-slate-400 w-8 text-right">{row.pct}%</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
