import React, { useState, useMemo, useEffect } from 'react';
import { Site, WorkOrder, FiveMinAvailabilityPoint } from '../../types';
import { generateFiveMinutePointsForDate, timeToMinutes } from '../../utils/availabilityTimelineGenerator';
import {
  Clock,
  Search,
  Activity,
  ArrowRight,
  Layers,
  ZapOff,
  HelpCircle,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  ReferenceArea
} from 'recharts';

export interface FiveMinTimeRangeLinkageInfo {
  timeWindow: 'all' | 'fault_focus' | '00_06' | '06_12' | '12_18' | '18_24' | 'custom';
  startTime: string;
  endTime: string;
  startDateTime: string;
  endDateTime: string;
  timeRangeLabel: string;
  windowLabel: string;
  selectedPoint: FiveMinAvailabilityPoint | null;
  filteredPointCount: number;
}

interface FiveMinAvailabilityDotsViewProps {
  site: Site;
  activeDate: string;
  onChangeDate: (date: string) => void;
  workOrders?: WorkOrder[];
  onNavigateTab: (tabIdx: number) => void;
  defaultDisplayFormat?: 'chart' | 'table' | 'all';
  compactOverview?: boolean;
  // Linkage callbacks and controlled props
  timeWindow?: 'all' | 'fault_focus' | '00_06' | '06_12' | '12_18' | '18_24' | 'custom';
  onTimeWindowChange?: (window: 'all' | 'fault_focus' | '00_06' | '06_12' | '12_18' | '18_24' | 'custom') => void;
  customStartTime?: string;
  onCustomStartTimeChange?: (time: string) => void;
  customEndTime?: string;
  onCustomEndTimeChange?: (time: string) => void;
  selectedPointIndex?: number | null;
  onSelectPointIndex?: (idx: number | null) => void;
  onTimeRangeLinkageChange?: (info: FiveMinTimeRangeLinkageInfo) => void;
}

const fmtMin = (mins: number): string => {
  const rounded = Math.round(mins * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
};

export const FiveMinAvailabilityDotsView: React.FC<FiveMinAvailabilityDotsViewProps> = ({
  site,
  activeDate,
  onChangeDate,
  workOrders = [],
  onNavigateTab,
  defaultDisplayFormat = 'chart',
  compactOverview = false,
  timeWindow: propTimeWindow,
  onTimeWindowChange,
  customStartTime: propCustomStartTime,
  onCustomStartTimeChange,
  customEndTime: propCustomEndTime,
  onCustomEndTimeChange,
  selectedPointIndex: propSelectedPointIndex,
  onSelectPointIndex,
  onTimeRangeLinkageChange
}) => {
  // Selection mode for chart vs table: 'chart' | 'table' | 'all'
  const [displayMode, setDisplayMode] = useState<'chart' | 'table' | 'all'>(defaultDisplayFormat);
  const [showKpiPanel, setShowKpiPanel] = useState<boolean>(!compactOverview);
  const [showRuleTooltip, setShowRuleTooltip] = useState<boolean>(false);

  // Time window filter for 288 points
  const [internalTimeWindow, setInternalTimeWindow] = useState<'all' | 'fault_focus' | '00_06' | '06_12' | '12_18' | '18_24' | 'custom'>('fault_focus');
  const effectiveTimeWindow = propTimeWindow !== undefined ? propTimeWindow : internalTimeWindow;

  const [internalCustomStartTime, setInternalCustomStartTime] = useState<string>('08:00');
  const effectiveCustomStartTime = propCustomStartTime !== undefined ? propCustomStartTime : internalCustomStartTime;

  const [internalCustomEndTime, setInternalCustomEndTime] = useState<string>('18:00');
  const effectiveCustomEndTime = propCustomEndTime !== undefined ? propCustomEndTime : internalCustomEndTime;

  // Dot status filter for the data table
  const [statusFilter, setStatusFilter] = useState<'all' | 'interrupted' | 'workorder' | 'eco' | 'normal'>('all');
  const [searchTime, setSearchTime] = useState<string>('');

  const [internalPointIndex, setInternalPointIndex] = useState<number | null>(null);
  const selectedPointIndex = propSelectedPointIndex !== undefined ? propSelectedPointIndex : internalPointIndex;

  const handleTimeWindowChange = (w: typeof effectiveTimeWindow) => {
    setInternalTimeWindow(w);
    onTimeWindowChange?.(w);
  };

  const handleCustomStartTimeChange = (t: string) => {
    setInternalCustomStartTime(t);
    onCustomStartTimeChange?.(t);
  };

  const handleCustomEndTimeChange = (t: string) => {
    setInternalCustomEndTime(t);
    onCustomEndTimeChange?.(t);
  };

  const handleSelectPointIndex = (idx: number | null) => {
    setInternalPointIndex(idx);
    onSelectPointIndex?.(idx);
  };

  // Generate 288 5-minute points for activeDate
  const allPoints: FiveMinAvailabilityPoint[] = useMemo(() => {
    return generateFiveMinutePointsForDate(site, activeDate, workOrders);
  }, [site, activeDate, workOrders]);

  // Filter points for chart based on time window
  const chartPoints = useMemo(() => {
    if (effectiveTimeWindow === '00_06') {
      return allPoints.filter(p => p.index >= 0 && p.index < 72); // 00:00 to 05:55
    }
    if (effectiveTimeWindow === '06_12') {
      return allPoints.filter(p => p.index >= 72 && p.index < 144); // 06:00 to 11:55
    }
    if (effectiveTimeWindow === '12_18') {
      return allPoints.filter(p => p.index >= 144 && p.index < 216); // 12:00 to 17:55
    }
    if (effectiveTimeWindow === '18_24') {
      return allPoints.filter(p => p.index >= 216 && p.index < 288); // 18:00 to 23:55
    }
    if (effectiveTimeWindow === 'custom') {
      const startMins = timeToMinutes(effectiveCustomStartTime);
      const endMins = timeToMinutes(effectiveCustomEndTime);
      return allPoints.filter(p => {
        const ptMins = timeToMinutes(p.time);
        return ptMins >= startMins && ptMins <= endMins;
      });
    }
    if (effectiveTimeWindow === 'fault_focus') {
      // Find where faults or work orders occur, default to 07:00 to 18:00 (index 84 to 216)
      const faultIndices = allPoints
        .filter(p => p.status !== 'NORMAL')
        .map(p => p.index);
      if (faultIndices.length > 0) {
        const minIdx = Math.max(0, Math.min(...faultIndices) - 12); // -1 hr
        const maxIdx = Math.min(287, Math.max(...faultIndices) + 12); // +1 hr
        return allPoints.filter(p => p.index >= minIdx && p.index <= maxIdx);
      }
      return allPoints.filter(p => p.index >= 84 && p.index <= 216);
    }
    return allPoints; // 'all' (288 points)
  }, [allPoints, effectiveTimeWindow, effectiveCustomStartTime, effectiveCustomEndTime]);

  // Synchronize linkage whenever time window, custom times, or point selection changes
  useEffect(() => {
    if (!onTimeRangeLinkageChange) return;

    let startTime = '00:00';
    let endTime = '24:00';
    let startDateTime = `${activeDate} 00:00:00`;
    let endDateTime = `${activeDate} 23:59:59`;
    let timeRangeLabel = `${activeDate} (5分钟颗粒度全天288点)`;
    let windowLabel = '全天288点';

    if (selectedPointIndex !== null && allPoints[selectedPointIndex]) {
      const pt = allPoints[selectedPointIndex];
      startTime = pt.time;
      endTime = pt.time;
      startDateTime = `${activeDate} ${pt.time}:00`;
      endDateTime = `${activeDate} ${pt.time}:59`;
      timeRangeLabel = `${activeDate} ${pt.time} (点位 #${pt.index + 1} 5分钟单打点聚焦)`;
      windowLabel = `单点 ${pt.time}`;
    } else if (effectiveTimeWindow === '00_06') {
      startTime = '00:00';
      endTime = '06:00';
      startDateTime = `${activeDate} 00:00:00`;
      endDateTime = `${activeDate} 05:59:59`;
      timeRangeLabel = `${activeDate} 00:00 ~ 06:00 (凌晨时段联动，72点)`;
      windowLabel = '00-06时';
    } else if (effectiveTimeWindow === '06_12') {
      startTime = '06:00';
      endTime = '12:00';
      startDateTime = `${activeDate} 06:00:00`;
      endDateTime = `${activeDate} 11:59:59`;
      timeRangeLabel = `${activeDate} 06:00 ~ 12:00 (上午时段联动，72点)`;
      windowLabel = '06-12时';
    } else if (effectiveTimeWindow === '12_18') {
      startTime = '12:00';
      endTime = '18:00';
      startDateTime = `${activeDate} 12:00:00`;
      endDateTime = `${activeDate} 17:59:59`;
      timeRangeLabel = `${activeDate} 12:00 ~ 18:00 (下午时段联动，72点)`;
      windowLabel = '12-18时';
    } else if (effectiveTimeWindow === '18_24') {
      startTime = '18:00';
      endTime = '24:00';
      startDateTime = `${activeDate} 18:00:00`;
      endDateTime = `${activeDate} 23:59:59`;
      timeRangeLabel = `${activeDate} 18:00 ~ 24:00 (晚间时段联动，72点)`;
      windowLabel = '18-24时';
    } else if (effectiveTimeWindow === 'custom') {
      startTime = effectiveCustomStartTime;
      endTime = effectiveCustomEndTime;
      startDateTime = `${activeDate} ${effectiveCustomStartTime}:00`;
      endDateTime = `${activeDate} ${effectiveCustomEndTime}:59`;
      timeRangeLabel = `${activeDate} ${effectiveCustomStartTime} ~ ${effectiveCustomEndTime} (自定义时段联动，共${chartPoints.length}点)`;
      windowLabel = `自定义 ${effectiveCustomStartTime}~${effectiveCustomEndTime}`;
    } else if (effectiveTimeWindow === 'fault_focus') {
      const s = chartPoints[0]?.time || '07:00';
      const e = chartPoints[chartPoints.length - 1]?.time || '18:00';
      startTime = s;
      endTime = e;
      startDateTime = `${activeDate} ${s}:00`;
      endDateTime = `${activeDate} ${e}:59`;
      timeRangeLabel = `${activeDate} ${s} ~ ${e} (异常重点时段联动，共${chartPoints.length}点)`;
      windowLabel = `重点时段 (${s}~${e})`;
    } else {
      // 'all'
      startTime = '00:00';
      endTime = '24:00';
      startDateTime = `${activeDate} 00:00:00`;
      endDateTime = `${activeDate} 23:59:59`;
      timeRangeLabel = `${activeDate} 全天 288 点打点走势全时段 (00:00 ~ 24:00)`;
      windowLabel = '全天288点';
    }

    onTimeRangeLinkageChange({
      timeWindow: effectiveTimeWindow,
      startTime,
      endTime,
      startDateTime,
      endDateTime,
      timeRangeLabel,
      windowLabel,
      selectedPoint: selectedPointIndex !== null ? allPoints[selectedPointIndex] || null : null,
      filteredPointCount: chartPoints.length
    });
  }, [
    activeDate,
    effectiveTimeWindow,
    effectiveCustomStartTime,
    effectiveCustomEndTime,
    selectedPointIndex,
    chartPoints,
    allPoints,
    onTimeRangeLinkageChange
  ]);

  // Summary statistics for 288 points
  const stats = useMemo(() => {
    const total = allPoints.length; // 288
    const normalCount = allPoints.filter(p => p.status === 'NORMAL').length;
    const interruptedCount = allPoints.filter(p => p.status === 'FAULT_TRIP').length;
    const workOrderCount = allPoints.filter(p => p.status === 'WORKORDER_ACTIVE').length;
    const maintenanceCount = allPoints.filter(p => p.status === 'MAINTENANCE').length;
    const ecoCount = allPoints.filter(p => Boolean(p.isEco)).length;
    const totalEcoMinutes = Number(
      allPoints.reduce((acc, p) => acc + (p.ecoMins || 0), 0).toFixed(1)
    );
    const totalInterruptionMinutes = Number(
      allPoints.reduce((acc, p) => acc + p.interruptionMins, 0).toFixed(1)
    );

    // Exact daily availability from 288 5-min dots (ECO minutes are fully exempt!)
    const finalDailyAvailability = Number(
      Math.max(0, Math.min(100, ((1440 - totalInterruptionMinutes) / 1440) * 100)).toFixed(2)
    );

    return {
      total,
      normalCount,
      interruptedCount,
      workOrderCount,
      maintenanceCount,
      ecoCount,
      totalEcoMinutes,
      totalInterruptionMinutes,
      finalDailyAvailability,
      isBreached: finalDailyAvailability < site.slaThreshold
    };
  }, [allPoints, site.slaThreshold]);

  // Active work order associated with this day for unified single-chart overlay
  const activeOrder = useMemo(() => {
    return (
      workOrders.find(
        w =>
          (w.siteId === site.id || w.siteName === site.siteName || w.contractNo === site.contractNo) &&
          (w.createTime?.startsWith(activeDate) ||
            w.solutionTime?.startsWith(activeDate) ||
            (w.createTime <= `${activeDate} 23:59:59` && w.solutionTime >= `${activeDate} 00:00:00`))
      ) ||
      (activeDate === '2026-08-15' && workOrders.length > 0 ? workOrders[0] : null)
    );
  }, [workOrders, site, activeDate]);

  const orderTimeBounds = useMemo(() => {
    if (!activeOrder || chartPoints.length === 0) return null;
    const startStr = activeOrder.createTime?.slice(11, 16);
    const endStr = activeOrder.solutionTime?.slice(11, 16);
    if (!startStr || !endStr) return null;

    const findClosest = (target: string) => {
      const targetMins = timeToMinutes(target);
      let best = chartPoints[0].time;
      let minDiff = Math.abs(timeToMinutes(best) - targetMins);
      for (const pt of chartPoints) {
        const diff = Math.abs(timeToMinutes(pt.time) - targetMins);
        if (diff < minDiff) {
          minDiff = diff;
          best = pt.time;
        }
      }
      return best;
    };

    return {
      startTime: findClosest(startStr),
      solutionTime: findClosest(endStr),
      exactStartTime: startStr,
      exactSolutionTime: endStr,
      order: activeOrder
    };
  }, [activeOrder, chartPoints]);

  const ecoPoints = useMemo(() => {
    return chartPoints.filter(p => Boolean(p.isEco));
  }, [chartPoints]);

  const ecoTimeBounds = useMemo(() => {
    if (ecoPoints.length === 0) return null;
    return {
      startTime: ecoPoints[0].time,
      endTime: ecoPoints[ecoPoints.length - 1].time,
      totalMinutes: ecoPoints.length * 5,
      reason: ecoPoints[0].ecoReason || '电网调度限电/检修停机 (SLA免责)'
    };
  }, [ecoPoints]);

  // Filtered points for table display
  const tablePoints = useMemo(() => {
    return allPoints.filter(pt => {
      if (statusFilter === 'interrupted' && pt.status !== 'FAULT_TRIP') return false;
      if (statusFilter === 'workorder' && pt.status !== 'WORKORDER_ACTIVE') return false;
      if (statusFilter === 'eco' && !pt.isEco) return false;
      if (statusFilter === 'normal' && pt.status !== 'NORMAL') return false;
      if (searchTime.trim() && !pt.time.includes(searchTime.trim())) return false;
      return true;
    });
  }, [allPoints, statusFilter, searchTime]);

  const selectedPoint = selectedPointIndex !== null ? allPoints[selectedPointIndex] : null;

  return (
    <div className="space-y-4">
      {/* Collapsible 7-Column KPI Breakdown Panel (hidden by default in compactOverview, disclosed on demand) */}
      {showKpiPanel && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-900">
                5 分钟打点细分指标 ({activeDate})
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                288 点 / 1440 min
              </span>
            </div>
            {compactOverview && (
              <button
                type="button"
                onClick={() => setShowKpiPanel(false)}
                className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>收起</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
            <div className="p-3 bg-slate-50/70 rounded-md border border-slate-200/80">
              <span className="text-slate-500">全天打点总数</span>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                288 <span className="text-[11px] font-normal text-slate-400">点</span>
              </div>
              <div className="text-[11px] text-slate-400">1440分钟采样</div>
            </div>

            <div className="p-3 bg-slate-50/70 rounded-md border border-slate-200/80">
              <span className="text-slate-500">正常满载 (100%)</span>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 mt-1">
                {stats.normalCount} <span className="text-[11px] font-normal text-slate-400">点</span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                占比 {((stats.normalCount / 288) * 100).toFixed(1)}%
              </div>
            </div>

            <div className="p-3 bg-slate-50/70 rounded-md border border-slate-200/80">
              <span className="text-slate-500">故障停机 (0%)</span>
              <div className="text-lg font-bold font-mono tabular-nums text-red-600 mt-1">
                {stats.interruptedCount} <span className="text-[11px] font-normal text-slate-400">点</span>
              </div>
              <div className="text-[11px] text-slate-400">硬件报警联锁</div>
            </div>

            <div className="p-3 bg-slate-50/70 rounded-md border border-slate-200/80">
              <span className="text-slate-500">ECO 外因免责</span>
              <div className="text-lg font-bold font-mono tabular-nums text-cyan-700 mt-1">
                {stats.ecoCount} <span className="text-[11px] font-normal text-slate-400">点</span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-cyan-700">
                免责 {fmtMin(stats.totalEcoMinutes)} min
              </div>
            </div>

            <div className="p-3 bg-slate-50/70 rounded-md border border-slate-200/80">
              <span className="text-slate-500">PCare 工单排查</span>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-600 mt-1">
                {stats.workOrderCount} <span className="text-[11px] font-normal text-slate-400">点</span>
              </div>
              <div className="text-[11px] text-slate-400">运维处置中</div>
            </div>

            <div className="p-3 bg-slate-50/70 rounded-md border border-slate-200/80">
              <span className="text-slate-500">扣减等效中断</span>
              <div className="text-lg font-bold font-mono tabular-nums text-red-600 mt-1">
                {fmtMin(stats.totalInterruptionMinutes)}{' '}
                <span className="text-[11px] font-normal text-slate-400">min</span>
              </div>
              <div className="text-[11px] text-slate-400">等效影响时长</div>
            </div>

            <div className="p-3 bg-slate-50/70 rounded-md border border-slate-200/80">
              <span className="text-slate-500">当日换算可用度</span>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                  stats.isBreached ? 'text-red-600' : 'text-emerald-600'
                }`}
              >
                {stats.finalDailyAvailability.toFixed(2)}%
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                SLA {site.slaThreshold.toFixed(2)}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5-Min Availability Timeline Chart (Core Above-the-Fold Chart) */}
      {(displayMode === 'chart' || displayMode === 'all') && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-slate-900">
                5 分钟可用度打点走势
              </h4>
              <div className="relative inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setShowRuleTooltip(prev => !prev)}
                  onMouseEnter={() => setShowRuleTooltip(true)}
                  onMouseLeave={() => setShowRuleTooltip(false)}
                  aria-label="5分钟打点标准说明"
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
                {showRuleTooltip && (
                  <div className="absolute left-0 top-6 z-40 w-80 bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-slate-900">
                      5 分钟打点规范 (288 点/日)
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      单日 24 小时按 5 分钟步长切分为 288 点，按 PCS 实际可用容量比率计算点位可用度；ECO 外因停机核免不计入扣减。
                    </p>
                  </div>
                )}
              </div>

              {/* Compact Inline Date Switcher */}
              <select
                value={activeDate}
                onChange={e => onChangeDate(e.target.value)}
                aria-label="选择打点日期"
                className="bg-white border border-slate-300 rounded-md px-2.5 py-1 text-slate-900 font-medium font-mono tabular-nums text-xs focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                {(site.dailySnapshots || []).map(s => (
                  <option key={s.date} value={s.date}>
                    {s.date} · {s.availability.toFixed(2)}%
                  </option>
                ))}
              </select>

              <span className="text-xs font-mono tabular-nums text-slate-500">
                当日 {stats.finalDailyAvailability.toFixed(2)}% · 扣减 {fmtMin(stats.totalInterruptionMinutes)} min
              </span>
            </div>

            {/* Right Controls: Progressive Disclosure Secondary Tabs + Time Windows */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Secondary View Switches */}
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowKpiPanel(prev => !prev)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    showKpiPanel
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  7项细分
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode(displayMode === 'table' ? 'chart' : 'table')}
                  className="px-2.5 py-1 rounded-md text-xs font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  288点明细表
                </button>
              </div>

              <div className="h-4 w-px bg-slate-200 hidden sm:block" />

              {/* Time Window Filter Strip */}
              <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-md text-xs flex-wrap">
              <button
                type="button"
                onClick={() => {
                  handleTimeWindowChange('fault_focus');
                  handleSelectPointIndex(null);
                }}
                className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                  effectiveTimeWindow === 'fault_focus'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                异常聚焦
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTimeWindowChange('all');
                  handleSelectPointIndex(null);
                }}
                className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                  effectiveTimeWindow === 'all'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                全天
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTimeWindowChange('00_06');
                  handleSelectPointIndex(null);
                }}
                className={`px-2 py-1 rounded transition-colors font-mono tabular-nums cursor-pointer ${
                  effectiveTimeWindow === '00_06'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                00-06
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTimeWindowChange('06_12');
                  handleSelectPointIndex(null);
                }}
                className={`px-2 py-1 rounded transition-colors font-mono tabular-nums cursor-pointer ${
                  effectiveTimeWindow === '06_12'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                06-12
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTimeWindowChange('12_18');
                  handleSelectPointIndex(null);
                }}
                className={`px-2 py-1 rounded transition-colors font-mono tabular-nums cursor-pointer ${
                  effectiveTimeWindow === '12_18'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                12-18
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTimeWindowChange('18_24');
                  handleSelectPointIndex(null);
                }}
                className={`px-2 py-1 rounded transition-colors font-mono tabular-nums cursor-pointer ${
                  effectiveTimeWindow === '18_24'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                18-24
              </button>
              <button
                type="button"
                onClick={() => {
                  handleTimeWindowChange('custom');
                  handleSelectPointIndex(null);
                }}
                className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                  effectiveTimeWindow === 'custom'
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                自定义
              </button>
            </div>
          </div>
        </div>

        {/* Custom Time Range Selector Row when 'custom' is active */}
        {effectiveTimeWindow === 'custom' && (
          <div className="flex items-center gap-3 bg-blue-50/70 border border-blue-200 rounded-md px-3 py-2 text-xs flex-wrap">
            <span className="text-blue-900 font-semibold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>设置采样时段:</span>
            </span>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={effectiveCustomStartTime}
                onChange={e => handleCustomStartTimeChange(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-0.5 font-mono text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 shadow-xs"
              />
              <span className="text-slate-500">至</span>
              <input
                type="time"
                value={effectiveCustomEndTime}
                onChange={e => handleCustomEndTimeChange(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-0.5 font-mono text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 shadow-xs"
              />
            </div>
            <span className="text-slate-500 text-[11px]">
              当前筛选展示 <strong className="text-blue-700 font-mono">{chartPoints.length}</strong> 个打点 ({chartPoints.length * 5}分钟)
            </span>
            <div className="ml-auto flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => { handleCustomStartTimeChange('08:00'); handleCustomEndTimeChange('18:00'); }}
                className="px-2 py-0.5 bg-white border border-slate-200 rounded text-slate-600 hover:bg-slate-100"
              >
                08:00~18:00
              </button>
              <button
                type="button"
                onClick={() => { handleCustomStartTimeChange('09:00'); handleCustomEndTimeChange('12:00'); }}
                className="px-2 py-0.5 bg-white border border-slate-200 rounded text-slate-600 hover:bg-slate-100"
              >
                上午高峰
              </button>
              <button
                type="button"
                onClick={() => { handleCustomStartTimeChange('14:00'); handleCustomEndTimeChange('18:00'); }}
                className="px-2 py-0.5 bg-white border border-slate-200 rounded text-slate-600 hover:bg-slate-100"
              >
                下午时段
              </button>
            </div>
          </div>
        )}

        {/* Legend (Unified dual-axis standard) */}
        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-600">
          <div className="flex items-center gap-x-4 gap-y-1 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-blue-600" />
              <span>可用度走势 (%) · 左轴</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-400/75" />
              <span>等效停机 (min) · 右轴</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>正常 (100%)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-600" />
              <span>故障中断</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-cyan-800">
              <span className="w-2 h-2 rounded-full bg-cyan-500" />
              <span>ECO外因停机 (免责)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 border-t border-dashed border-red-600" />
              <span>SLA 基线 ({site.slaThreshold}%)</span>
            </span>
          </div>

          <span className="font-mono tabular-nums text-slate-400">
            间隔: 5分钟/点
          </span>
        </div>

        {/* Recharts 5-Min Canvas */}
        <div className="h-72 w-full bg-slate-50/40 rounded-lg p-2 border border-slate-100">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartPoints}
              margin={{ top: 12, right: 16, left: -4, bottom: 4 }}
              onClick={(e: any) => {
                if (e && e.activePayload && e.activePayload[0]) {
                  handleSelectPointIndex(e.activePayload[0].payload.index);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="time"
                stroke="#64748b"
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                interval={Math.max(1, Math.floor(chartPoints.length / 16))}
              />
              <YAxis
                yAxisId="left"
                domain={[0, 105]}
                ticks={[0, 25, 50, 75, 100]}
                stroke="#2563eb"
                tick={{ fontSize: 10, fill: '#1d4ed8' }}
                tickLine={false}
                axisLine={false}
                unit="%"
                width={48}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 6]}
                ticks={[0, 2, 4, 5]}
                stroke="#e11d48"
                tick={{ fontSize: 10, fill: '#be123c' }}
                tickLine={false}
                axisLine={false}
                unit="m"
                width={38}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const pt: FiveMinAvailabilityPoint = payload[0].payload;
                    return (
                      <div className="bg-white/95 backdrop-blur-xs border border-slate-300 p-3 rounded-lg shadow-xl text-xs space-y-1.5 min-w-[220px]">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1 font-mono">
                          <span className="font-bold text-slate-900">
                            点 #{pt.index + 1} · {pt.time}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              pt.status === 'NORMAL'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : pt.status === 'FAULT_TRIP'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {pt.statusLabel}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">点位可用度:</span>
                            <span
                              className={`font-mono tabular-nums font-bold ${
                                pt.availability < site.slaThreshold ? 'text-red-600' : 'text-emerald-600'
                              }`}
                            >
                              {pt.availability.toFixed(2)}%
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">当日累计可用度:</span>
                            <span className="font-mono tabular-nums text-slate-900 font-semibold">
                              {pt.cumulativeDayAvailability.toFixed(2)}%
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">PCS 可用容量:</span>
                            <span className="font-mono tabular-nums text-slate-700">
                              {pt.pcsAvailableKw} / {pt.pcsTotalKw} kW
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">等效扣减:</span>
                            <span className="font-mono tabular-nums text-slate-700">
                              {fmtMin(pt.interruptionMins)} 分钟
                            </span>
                          </div>

                          {pt.isEco && (
                            <div className="text-[11px] text-cyan-800 pt-1 border-t border-cyan-100 font-medium flex items-start gap-1">
                              <ZapOff className="w-3.5 h-3.5 shrink-0 mt-0.5 text-cyan-600" />
                              <span>ECO外因停机: {pt.ecoReason || '电网调度限电/检修 (SLA核免)'}</span>
                            </div>
                          )}

                          {pt.hasFaultEvent && (
                            <div className="text-[11px] text-red-600 pt-1 border-t border-red-100 font-medium">
                              ⚠️ 触发故障: {pt.faultEventTitle}
                            </div>
                          )}
                          {pt.isWorkOrderActive && (
                            <div className="text-[11px] text-amber-700 pt-1 border-t border-amber-100 font-medium">
                              🛠️ PCare 处置: {pt.workOrderNo}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />

              <ReferenceLine
                yAxisId="left"
                y={site.slaThreshold}
                stroke="#dc2626"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: `SLA ${site.slaThreshold}%`,
                  fill: '#dc2626',
                  fontSize: 10,
                  fontWeight: 600,
                  position: 'insideTopRight'
                }}
              />

              {/* ECO External Cause Outage Time Range Background Span */}
              {ecoTimeBounds && (
                <ReferenceArea
                  {...({
                    yAxisId: 'left',
                    x1: ecoTimeBounds.startTime,
                    x2: ecoTimeBounds.endTime,
                    y1: 0,
                    y2: 100,
                    fill: '#cffafe',
                    fillOpacity: 0.35,
                    stroke: '#06b6d4',
                    strokeDasharray: '3 3'
                  } as any)}
                />
              )}

              {/* Equivalent Interruption Duration Bars (Right Y-axis, starts from 0) */}
              <Bar
                yAxisId="right"
                dataKey="interruptionMins"
                name="等效停机 (min)"
                fill="#f87171"
                fillOpacity={0.62}
                radius={[2, 2, 0, 0]}
                maxBarSize={10}
              />

              {/* Instant 5-Min Availability Step Line (Left Y-axis) */}
              <Line
                yAxisId="left"
                type="stepAfter"
                dataKey="availability"
                name="点位可用度 (%)"
                stroke="#2563eb"
                strokeWidth={2}
                dot={props => {
                  const { cx, cy, payload } = props;
                  if (cx == null || cy == null) return <g key={payload.time} />;
                  const isSelected = selectedPointIndex === payload.index;
                  let color = '#10b981';
                  if (payload.status === 'FAULT_TRIP') color = '#dc2626';
                  else if (payload.isEco) color = '#06b6d4';
                  else if (payload.status === 'WORKORDER_ACTIVE') color = payload.interruptionMins > 0 ? '#dc2626' : '#10b981';
                  else if (payload.status === 'MAINTENANCE') color = '#3b82f6';

                  return (
                    <circle
                      key={payload.time}
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 6 : payload.hasFaultEvent ? 4.5 : 2.5}
                      fill={color}
                      stroke={isSelected ? '#ffffff' : 'none'}
                      strokeWidth={isSelected ? 2 : 0}
                      className="cursor-pointer transition-all"
                    />
                  );
                }}
                activeDot={{ r: 6, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 2 }}
              />


            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
          <span className="text-[11px] text-slate-500">
            提示：在走势图上悬停或点击任意打点可锁定审查；亦可切换至【打点明细表】列表逐点检索全量 288 点。
          </span>
          <button
            type="button"
            onClick={() => setDisplayMode('table')}
            className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 text-xs"
          >
            <span>切换至打点明细表 (288点)</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
      )}

      {/* Point Detail Callout (When selected) */}
      {selectedPoint && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 font-mono tabular-nums">
                已锁定点位 #{selectedPoint.index + 1} ({selectedPoint.timestamp})
              </span>
              <span className={`font-medium text-xs ${
                selectedPoint.status === 'NORMAL'
                  ? 'text-emerald-600'
                  : selectedPoint.status === 'FAULT_TRIP'
                  ? 'text-red-600'
                  : 'text-amber-600'
              }`}>
                · {selectedPoint.statusLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {displayMode === 'table' && (
                <button
                  type="button"
                  onClick={() => setDisplayMode('chart')}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5 text-slate-500" />
                  <span>在走势图中定位</span>
                </button>
              )}
              {displayMode === 'chart' && (
                <button
                  type="button"
                  onClick={() => setDisplayMode('table')}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-slate-500" />
                  <span>查看明细表</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSelectPointIndex(null)}
                className="text-xs text-slate-500 hover:text-slate-900 underline cursor-pointer"
              >
                取消锁定
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
            <div>
              <span className="text-slate-500">点位可用度</span>
              <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                {selectedPoint.availability.toFixed(2)}%
              </div>
            </div>
            <div>
              <span className="text-slate-500">PCS 可用容量</span>
              <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                {selectedPoint.pcsAvailableKw} / {selectedPoint.pcsTotalKw} kW
              </div>
            </div>
            <div>
              <span className="text-slate-500">等效扣减时长</span>
              <div className="font-mono tabular-nums font-semibold text-red-600 mt-0.5">
                {fmtMin(selectedPoint.interruptionMins)} min / 5min
              </div>
            </div>
            <div>
              <span className="text-slate-500">当日累计达标率</span>
              <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                {selectedPoint.cumulativeDayAvailability.toFixed(2)}%
              </div>
            </div>
          </div>

          {selectedPoint.faultEventTitle && (
            <div className="text-xs text-red-600 bg-white px-3 py-2 rounded border border-slate-200 flex items-center justify-between">
              <span>关联中断告警：{selectedPoint.faultEventTitle}</span>
              <button
                type="button"
                onClick={() => onNavigateTab(1)}
                className="text-blue-600 hover:underline font-medium cursor-pointer"
              >
                下钻中断告警 →
              </button>
            </div>
          )}
        </div>
      )}

      {/* 288 Dots Grid / Table Inspection Section (列表展示：打点明细表) */}
      {(displayMode === 'table' || displayMode === 'all') && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-slate-600" />
              <span className="text-sm font-semibold text-slate-900">
                288 点打点明细表
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {activeDate}
              </span>
              {displayMode === 'table' && (
                <button
                  type="button"
                  onClick={() => setDisplayMode('chart')}
                  className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5 text-slate-500" />
                  <span>返回趋势图</span>
                </button>
              )}
            </div>

          {/* Table Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-slate-100 p-0.5 rounded-md text-xs font-medium">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2 py-0.5 rounded transition-colors tabular-nums cursor-pointer ${
                  statusFilter === 'all' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                全部 ({allPoints.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('interrupted')}
                className={`px-2 py-0.5 rounded transition-colors tabular-nums cursor-pointer ${
                  statusFilter === 'interrupted' ? 'bg-white text-red-600 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                故障中断 ({stats.interruptedCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('eco')}
                className={`px-2 py-0.5 rounded transition-colors flex items-center gap-1 tabular-nums cursor-pointer ${
                  statusFilter === 'eco' ? 'bg-white text-cyan-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ZapOff className="w-3 h-3 text-cyan-700" />
                <span>ECO外因 ({stats.ecoCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('workorder')}
                className={`px-2 py-0.5 rounded transition-colors tabular-nums cursor-pointer ${
                  statusFilter === 'workorder' ? 'bg-white text-amber-600 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                工单处置 ({stats.workOrderCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('normal')}
                className={`px-2 py-0.5 rounded transition-colors tabular-nums cursor-pointer ${
                  statusFilter === 'normal' ? 'bg-white text-emerald-600 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                正常 ({stats.normalCount})
              </button>
            </div>

            {/* Quick Time Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
              <input
                type="text"
                placeholder="搜索时间如 09:15..."
                value={searchTime}
                onChange={e => setSearchTime(e.target.value)}
                className="pl-7 pr-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600 w-36"
              />
            </div>

            {/* Jump to Chart View */}
            <button
              type="button"
              onClick={() => setDisplayMode('chart')}
              className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 text-xs ml-auto hover:underline"
            >
              <span>切换至走势图</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Dots Table Container */}
        <div className={`${displayMode === 'table' ? 'max-h-[500px]' : 'max-h-72'} overflow-y-auto border border-slate-200 rounded-md transition-all`}>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0 z-10 text-[11px]">
              <tr>
                <th className="py-2 px-3">打点序号</th>
                <th className="py-2 px-3">时刻 (5分钟槽)</th>
                <th className="py-2 px-3">点位可用度</th>
                <th className="py-2 px-3">运行状态</th>
                <th className="py-2 px-3">PCS 可用容量</th>
                <th className="py-2 px-3">等效扣减</th>
                <th className="py-2 px-3">当日累计可用度</th>
                <th className="py-2 px-3">关联事件 / 工单</th>
                <th className="py-2 px-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {tablePoints.map(pt => {
                const isSelected = selectedPointIndex === pt.index;
                return (
                  <tr
                    key={pt.index}
                    onClick={() => handleSelectPointIndex(pt.index)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/80 font-bold'
                        : pt.status === 'FAULT_TRIP'
                        ? 'bg-red-50/40 hover:bg-red-50/70'
                        : pt.isEco
                        ? 'bg-cyan-50/40 hover:bg-cyan-50/70'
                        : pt.status === 'WORKORDER_ACTIVE'
                        ? 'bg-amber-50/40 hover:bg-amber-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-1.5 px-3 text-slate-500">#{pt.index + 1}</td>
                    <td className="py-1.5 px-3 font-semibold text-slate-800">{pt.time}</td>
                    <td className="py-1.5 px-3 font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          pt.availability < site.slaThreshold ? 'text-red-600' : 'text-emerald-600'
                        }`}
                      >
                        {pt.availability.toFixed(2)}%
                      </span>
                    </td>
                    <td className="py-1.5 px-3">
                      <span
                        className={`text-xs font-sans font-medium ${
                          pt.isEco
                            ? 'text-cyan-700 inline-flex items-center gap-1'
                            : pt.status === 'NORMAL'
                            ? 'text-emerald-600'
                            : pt.status === 'FAULT_TRIP'
                            ? 'text-red-600'
                            : 'text-amber-600'
                        }`}
                      >
                        {pt.isEco ? (
                          <>
                            <ZapOff className="w-3 h-3 text-cyan-700" />
                            <span>ECO外因停机</span>
                          </>
                        ) : (
                          pt.statusLabel
                        )}
                      </span>
                    </td>
                    <td className="py-1.5 px-3 font-mono tabular-nums text-slate-700">
                      {pt.pcsAvailableKw} / {pt.pcsTotalKw} kW
                    </td>
                    <td className="py-1.5 px-3 font-mono tabular-nums text-slate-700">
                      {pt.isEco ? (
                        <span className="text-cyan-700 font-medium">免责 0 min</span>
                      ) : pt.interruptionMins > 0 ? (
                        <span className="text-red-600 font-semibold">-{fmtMin(pt.interruptionMins)} min</span>
                      ) : (
                        <span className="text-slate-400">0 min</span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 font-mono tabular-nums text-slate-900 font-medium">
                      {pt.cumulativeDayAvailability.toFixed(2)}%
                    </td>
                    <td className="py-1.5 px-3 font-sans text-slate-600 text-[11px] truncate max-w-[240px]">
                      {pt.hasFaultEvent ? (
                        <span className="text-red-600 font-medium">⚠️ {pt.faultEventTitle}</span>
                      ) : pt.isEco ? (
                        <span className="text-cyan-800 font-medium flex items-center gap-1">
                          <ZapOff className="w-3 h-3 text-cyan-600 shrink-0" />
                          <span>ECO外因免责: {pt.ecoReason || '电网限电/线路检修'}</span>
                        </span>
                      ) : pt.isWorkOrderActive ? (
                        <span className="text-amber-700 font-medium">🛠️ {pt.workOrderNo} (排查)</span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 text-right">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          handleSelectPointIndex(pt.index);
                        }}
                        className="text-blue-600 hover:text-blue-800 text-[11px] font-sans font-medium"
                      >
                        查看打点
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};
