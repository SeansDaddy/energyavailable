import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, ArrowUpRight } from 'lucide-react';
import { Site, WorkOrder } from '../../types';

interface SiteAvailabilityHeroCardProps {
  site: Site;
  workOrders: WorkOrder[];
  onNavigateTab: (tabIdx: number) => void;
}

const formatMins = (mins: number): string => {
  const rounded = Math.round(mins * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
};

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
  const gap = Number((avail - sla).toFixed(2));
  const isBreached = avail < sla;

  // Compute cleanly rounded interruption attribution
  const faultInterruptMins = Number(
    (site.mergedFaults || [])
      .reduce((acc, f) => acc + f.equivalentInterruptionMinutes, 0)
      .toFixed(1)
  );
  const ecoOrders = workOrders.filter(w => w.isEcoExempt);
  const ecoExemptMins = Number(
    (ecoOrders.length > 0 ? ecoOrders.length * 45 : 45).toFixed(1)
  );
  const plannedMaintenanceMins = Number(
    (site.dailySnapshots || [])
      .reduce((acc, s) => acc + (s.plannedMaintenanceMins || 0), 0)
      .toFixed(1)
  );
  const totalAttrMins = Math.max(1, faultInterruptMins + ecoExemptMins + plannedMaintenanceMins);
  const faultPct = (faultInterruptMins / totalAttrMins) * 100;
  const ecoPct = (ecoExemptMins / totalAttrMins) * 100;
  const maintPct = Math.max(0, 100 - faultPct - ecoPct);

  // Zoomed SLA redline bar scale so 98.62% vs 99.50% gap is unmistakably clear
  const scaleMin = Math.min(94, Math.floor(Math.min(avail, sla)) - 1);
  const scaleSpan = Math.max(1, 100 - scaleMin);
  const availPosPct = Math.max(0, Math.min(100, ((avail - scaleMin) / scaleSpan) * 100));
  const slaPosPct = Math.max(0, Math.min(100, ((sla - scaleMin) / scaleSpan) * 100));

  return (
    <section
      aria-label="单站当期总可用度概览"
      className="bg-white border border-slate-200 rounded-lg px-5 py-4"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-0 lg:divide-x divide-slate-200 items-center">
        {/* Zone 1: Hero Availability Figure + SLA Redline Comparison (6 cols) */}
        <div className="lg:col-span-6 lg:pr-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div ref={tipRef} className="relative inline-flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700">当期总可用度</span>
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
                <div className="absolute left-0 top-6 z-40 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-lg p-3.5 text-xs text-slate-700 space-y-1.5">
                  <div className="font-semibold text-slate-900 flex items-center justify-between">
                    <span>5 分钟高频打点标准规范 (Rule R7)</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500">
                      288 点/日
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    系统以 5 分钟为采集周期，单日 24 小时切分为 288 个离散打点；逐点计算 PCS 实际可用容量与额定容量之比。硬件故障及非免责停机按等效停机分钟扣减，ECO 外因停机经核定后免责不扣减 SLA。
                  </p>
                </div>
              )}
            </div>

            <span className="text-xs text-slate-500 font-mono tabular-nums">
              SLA 红线 {sla.toFixed(2)}%
            </span>
          </div>

          {/* 36px Hero Value */}
          <div className="flex items-baseline gap-3 flex-wrap">
            <span
              className={`text-[36px] leading-none font-bold font-mono tabular-nums tracking-tight ${
                isBreached ? 'text-red-600' : 'text-emerald-600'
              }`}
            >
              {avail.toFixed(2)}%
            </span>
            <span
              className={`text-xs font-semibold font-mono tabular-nums ${
                isBreached ? 'text-red-600' : 'text-emerald-600'
              }`}
            >
              {gap >= 0 ? `+${gap.toFixed(2)}% 达标` : `${gap.toFixed(2)}% 低于SLA`}
            </span>
          </div>

          {/* SLA Redline Comparison Bar */}
          <div className="space-y-1.5">
            <div className="relative h-2 w-full bg-slate-100 rounded-full overflow-visible">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isBreached ? 'bg-red-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${availPosPct}%` }}
              />
              {/* SLA Redline Marker */}
              <div
                className="absolute -top-1 -bottom-1 w-0.5 bg-red-600"
                style={{ left: `${slaPosPct}%` }}
                title={`合同 SLA 考核红线 ${sla.toFixed(2)}%`}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
              <span>{scaleMin}%</span>
              <span className="text-red-600 font-medium">SLA {sla.toFixed(2)}%</span>
              <span>100%</span>
            </div>
          </div>
        </div>

        {/* Zone 2: Interruption Responsibility Attribution (6 cols) */}
        <div className="lg:col-span-6 lg:pl-6 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">停机责任归因</span>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              {site.mergedFaults?.length || 0} 起故障 · 数据完整率 {site.dataCoverage}%
            </span>
          </div>

          {/* Proportional 3-Segment Bar */}
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
            {faultPct > 0 && (
              <div
                className="h-full bg-red-500"
                style={{ width: `${faultPct}%` }}
                title={`计入SLA扣减 ${formatMins(faultInterruptMins)} min`}
              />
            )}
            {ecoPct > 0 && (
              <div
                className="h-full bg-cyan-600"
                style={{ width: `${ecoPct}%` }}
                title={`ECO外因免责 ${formatMins(ecoExemptMins)} min`}
              />
            )}
            {maintPct > 0 && (
              <div
                className="h-full bg-amber-500"
                style={{ width: `${maintPct}%` }}
                title={`计划检修 ${formatMins(plannedMaintenanceMins)} min`}
              />
            )}
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                <span>设备/运维扣减 (计入SLA)</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab(1)}
                className="font-mono tabular-nums font-semibold text-red-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>{formatMins(faultInterruptMins)} min</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-cyan-600 shrink-0" />
                <span>ECO 外因停机 (合同免责)</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab(4)}
                className="font-mono tabular-nums font-semibold text-cyan-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>{formatMins(ecoExemptMins)} min</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>计划检修 / 工单处置</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab(2)}
                className="font-mono tabular-nums font-medium text-slate-700 hover:text-blue-600 inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>
                  {formatMins(plannedMaintenanceMins)} min · {workOrders.length}单
                </span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
