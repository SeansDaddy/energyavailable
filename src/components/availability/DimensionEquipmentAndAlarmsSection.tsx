import React, { useState, useMemo } from 'react';
import { Site, WorkOrder } from '../../types';
import {
  getEquipmentAndAlarmsForPeriod,
  PeriodDeviceStatus,
  AvailabilityAlarmItem
} from '../../utils/equipmentAndAlarmsGenerator';
import {
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Wrench,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  Layers,
  ArrowRight,
  ExternalLink,
  Info,
  Sparkles,
  Zap,
  Activity,
  FileText,
  Tag,
  RotateCcw,
  Link2,
  ZapOff,
  Share2,
  ListFilter,
  SplitSquareVertical
} from 'lucide-react';
import { EquipmentTopologyGraph } from './EquipmentTopologyGraph';
import { DeviceFiveMinDotsPanel } from './DeviceFiveMinDotsPanel';
import { EssClusterPackTree, EssPackGrid } from './EssClusterPackTree';

interface DimensionEquipmentAndAlarmsSectionProps {
  site: Site;
  startDate: string;
  endDate: string;
  dimension: '5min' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  timeRangeLabel: string;
  workOrders?: WorkOrder[];
  onNavigateTab?: (tabIdx: number, extra?: any) => void;
  linkageMode?: 'range' | 'selected';
  onResetToRange?: () => void;
  overviewOnly?: boolean;
  onOpenDetailTab?: () => void;
}

export const DimensionEquipmentAndAlarmsSection: React.FC<DimensionEquipmentAndAlarmsSectionProps> = ({
  site,
  startDate,
  endDate,
  dimension,
  timeRangeLabel,
  workOrders = [],
  onNavigateTab,
  linkageMode,
  onResetToRange,
  overviewOnly = false,
  onOpenDetailTab
}) => {
  // Device filter & search states
  const [deviceStatusFilter, setDeviceStatusFilter] = useState<
    'ALL' | 'NORMAL' | 'WARNING' | 'FAULT' | 'MAINTENANCE' | 'ECO_STANDBY'
  >('ALL');
  const [deviceSearchTerm, setDeviceSearchTerm] = useState<string>('');
  const [selectedDeviceCode, setSelectedDeviceCode] = useState<string | null>(null);
  const [expandedDeviceId, setExpandedDeviceId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'topology' | 'table' | 'dots' | 'split'>('topology');
  const effectiveViewMode =
    overviewOnly && viewMode !== 'topology' && viewMode !== 'table' ? 'topology' : viewMode;

  // Generate equipment and alarms dataset for the given time range
  const { devices, alarms, stats } = useMemo(() => {
    return getEquipmentAndAlarmsForPeriod(site, startDate, endDate, workOrders);
  }, [site, startDate, endDate, workOrders]);

  // Resolve available dates in range & target date for 5-minute dot drilldown
  const { targetDate, availableDates } = useMemo(() => {
    const sDay = startDate.slice(0, 10);
    const eDay = endDate.slice(0, 10);
    const snapDates = (site.dailySnapshots || [])
      .map(s => s.date)
      .filter(d => d >= sDay && d <= eDay);
    const uniqueDates = snapDates.length > 0 ? Array.from(new Set(snapDates)) : [sDay];
    const faultDate = alarms.find(a => !a.isEcoExempt && !a.isExempt)?.triggerTime?.slice(0, 10);
    const defaultTarget = faultDate && uniqueDates.includes(faultDate) ? faultDate : uniqueDates[uniqueDates.length - 1] || sDay;
    return { targetDate: defaultTarget, availableDates: uniqueDates };
  }, [site.dailySnapshots, startDate, endDate, alarms]);

  // Active device for dedicated 'dots' tab
  const [activeDotsDeviceCode, setActiveDotsDeviceCode] = useState<string | null>(null);
  const activeDotsDevice = useMemo(() => {
    const code = activeDotsDeviceCode || selectedDeviceCode;
    if (code) {
      const found = devices.find(d => d.deviceCode === code);
      if (found) return found;
    }
    return devices.find(d => d.periodStatus === 'FAULT') || devices.find(d => d.periodStatus === 'WARNING') || devices[0];
  }, [devices, activeDotsDeviceCode, selectedDeviceCode]);

  // Filtered devices list
  const filteredDevices = useMemo(() => {
    return devices.filter(d => {
      // Device code selection filter
      if (selectedDeviceCode && d.deviceCode !== selectedDeviceCode) return false;
      // Status filter
      if (deviceStatusFilter !== 'ALL') {
        if (deviceStatusFilter === 'ECO_STANDBY') {
          if (d.periodStatus !== 'ECO_STANDBY' && (d.ecoOutageMinutesInPeriod || 0) === 0) return false;
        } else if (d.periodStatus !== deviceStatusFilter) {
          return false;
        }
      }
      // Search term
      if (deviceSearchTerm) {
        const term = deviceSearchTerm.toLowerCase();
        return (
          d.deviceName.toLowerCase().includes(term) ||
          d.deviceCode.toLowerCase().includes(term) ||
          d.model.toLowerCase().includes(term) ||
          d.latestConditionNotes.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [devices, selectedDeviceCode, deviceStatusFilter, deviceSearchTerm]);

  const dimensionNameMap: Record<string, string> = {
    '5min': '5分钟颗粒度',
    daily: '日维度',
    weekly: '周维度',
    monthly: '月维度',
    yearly: '年维度'
  };

  const deviceTypeBadgeMap: Record<string, { label: string; bg: string; text: string }> = {
    PCS_INVERTER: { label: 'PCS 变流器', bg: 'bg-indigo-50', text: 'text-indigo-700' },
    BMS_CLUSTER: { label: 'BMS 电池簇', bg: 'bg-teal-50', text: 'text-teal-700' },
    EMS_HOST: { label: 'EMS 主控系统', bg: 'bg-cyan-50', text: 'text-cyan-700' },
    TRANSFORMER: { label: '升压变压器', bg: 'bg-purple-50', text: 'text-purple-700' },
    HVAC_COOLING: { label: '液冷温控机组', bg: 'bg-sky-50', text: 'text-sky-700' }
  };

  const toggleExpandDevice = (devId: string) => {
    setExpandedDeviceId(prev => (prev === devId ? null : devId));
  };

  // Jump to Fault Causal Chain tab with target device and preserved custom time range
  const handleDrilldownToCausalChain = (devCode?: string) => {
    onNavigateTab?.(1, {
      deviceCode: devCode,
      activeSubView: 'alarms',
      startDate: startDate,
      endDate: endDate,
      timeRangeLabel: timeRangeLabel
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-5">
      {/* Section Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Cpu className="w-5 h-5" />
            </span>
            <h3 className="text-base font-bold text-slate-900">
              核心设备状态统计
            </h3>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
              {dimensionNameMap[dimension] || dimension}
            </span>
            <span className="text-xs text-slate-700 font-mono bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-semibold flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-500" />
              <span>{timeRangeLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>已与上方时段实时联动</span>
            </span>
            {linkageMode === 'selected' && onResetToRange && (
              <button
                type="button"
                onClick={onResetToRange}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200 transition-colors shadow-2xs"
                title="切回上方全统计区间"
              >
                <RotateCcw className="w-3 h-3" />
                <span>切回全统计区间</span>
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {overviewOnly
              ? '展示当前时段核心设备运行状态分布，支持在「拓扑染色」与「设备状态列表」间切换，如需逐设备监控与 3D 数字孪生请前往【可用度详情】。'
              : '监控当前时段内核心设备运行工况、等效停运时长与可用度贡献率。点击设备关联告警即可下钻跳转至【中断告警】及根因溯源。'}
          </p>
        </div>

        {/* View Switcher & Drilldown Navigation */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Segmented Control */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs font-medium overflow-x-auto">
            <button
              type="button"
              onClick={() => setViewMode('topology')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                effectiveViewMode === 'topology'
                  ? 'bg-white text-blue-700 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="查看电气与通信设备拓扑染色图"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>拓扑染色</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                effectiveViewMode === 'table'
                  ? 'bg-white text-blue-700 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="查看设备明细台账与等效停运统计列表"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>设备状态列表 ({filteredDevices.length})</span>
            </button>
            {!overviewOnly && (
              <>
                <button
                  type="button"
                  onClick={() => setViewMode('dots')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                    effectiveViewMode === 'dots'
                      ? 'bg-white text-blue-700 font-bold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="逐台设备查看 5 分钟状态打点曲线图与明细表"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>设备5分钟打点</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                    effectiveViewMode === 'split'
                      ? 'bg-white text-blue-700 font-bold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="同屏上下展现设备拓扑染色图与明细列表"
                >
                  <SplitSquareVertical className="w-3.5 h-3.5" />
                  <span>同屏并排</span>
                </button>
              </>
            )}
          </div>

          {overviewOnly ? (
            onOpenDetailTab && (
              <button
                type="button"
                onClick={onOpenDetailTab}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                title="前往【可用度详情】页签查看整站详情、单设备监控与 3D 数字孪生联动"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>进入可用度详情与 3D 孪生</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )
          ) : (
            <button
              onClick={() => handleDrilldownToCausalChain()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 hover:border-blue-300 transition-colors shadow-2xs"
              title="下钻前往中断告警页签查看全站可用度告警与时序瀑布流"
            >
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>查看中断告警 (故障归并与告警清册)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
          <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>核心设备健康度</span>
            <Cpu className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-lg font-black font-mono text-slate-800 mt-1">
            {stats.normalDevices} / {stats.totalDevices}{' '}
            <span className="text-xs font-sans text-slate-500 font-normal">台正常</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {stats.ecoDevices > 0 && (
              <span className="text-cyan-700 font-semibold">
                {stats.ecoDevices}台ECO外因停机{' '}
              </span>
            )}
            {stats.warningDevices > 0 && (
              <span className="text-amber-600 font-semibold">
                · {stats.warningDevices}台预警{' '}
              </span>
            )}
            {stats.faultDevices > 0 && (
              <span className="text-red-600 font-semibold">
                · {stats.faultDevices}台停运{' '}
              </span>
            )}
            {stats.maintenanceDevices > 0 && (
              <span className="text-blue-600 font-semibold">
                · {stats.maintenanceDevices}台检修
              </span>
            )}
            {stats.faultDevices === 0 && stats.warningDevices === 0 && stats.ecoDevices === 0 && (
              <span className="text-emerald-600 font-semibold">全量核心设备稳定运行</span>
            )}
          </div>
        </div>

        {/* 可用度告警 KPI */}
        <div
          onClick={() => {
            if (!overviewOnly) handleDrilldownToCausalChain();
          }}
          className={`p-3 rounded-lg bg-slate-50 border border-slate-200/80 transition-all ${
            overviewOnly ? '' : 'hover:border-amber-300 hover:bg-amber-50/20 cursor-pointer group'
          }`}
          title={overviewOnly ? '当前统计时段可用度告警汇总' : '点击直接下钻跳转至【中断告警】查看可用度告警'}
        >
          <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>可用度告警</span>
            {!overviewOnly && (
              <span className="flex items-center gap-1 text-amber-600 text-[10px] font-bold group-hover:underline">
                <span>下钻告警</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            )}
          </div>
          <div className="text-lg font-black font-mono text-slate-800 mt-1">
            {stats.totalAlarms}{' '}
            <span className="text-xs font-sans text-slate-500 font-normal">次</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            严重停运 <strong className="text-red-600 font-mono">{stats.criticalAlarms}</strong>{' '}
            · 重要 <strong className="text-amber-600 font-mono">{stats.majorAlarms}</strong>
          </div>
        </div>

        {/* NEW: ECO 外因停机时间 (免责) KPI */}
        <div className="p-3 rounded-lg bg-cyan-50/50 border border-cyan-200">
          <div className="text-[11px] text-cyan-800 font-medium flex items-center justify-between">
            <span>ECO 外因停机时间</span>
            <ZapOff className="w-3.5 h-3.5 text-cyan-600" />
          </div>
          <div className="text-lg font-black font-mono text-cyan-800 mt-1">
            {stats.totalEcoOutageMinutes}{' '}
            <span className="text-xs font-sans text-cyan-700 font-normal">分钟</span>
          </div>
          <div className="text-[10px] text-cyan-700 mt-0.5 flex items-center justify-between">
            <span>电网限电/外因停运</span>
            <span className="font-bold font-mono px-1 py-0.2 rounded bg-cyan-100/80 text-cyan-900 border border-cyan-300 text-[9px]">
              SLA免责
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
          <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>SLA 考核停机扣减</span>
            <Clock className="w-3.5 h-3.5 text-red-500" />
          </div>
          <div className="text-lg font-black font-mono text-red-600 mt-1">
            {stats.slaCountedInterruptionMinutes}{' '}
            <span className="text-xs font-sans text-slate-500 font-normal">分钟</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            等效折算{' '}
            <strong className="text-slate-700 font-mono">
              {(stats.slaCountedInterruptionMinutes / 60).toFixed(1)}
            </strong>{' '}
            小时 (责任停机)
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
          <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>告警闭环处置率</span>
            <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-lg font-black font-mono text-blue-700 mt-1">100%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">工单闭环与免责核销完成</div>
        </div>
      </div>

      {/* 1. TOPOLOGY VIEW (设备拓扑染色展示) */}
      {(effectiveViewMode === 'topology' || effectiveViewMode === 'split') && (
        <EquipmentTopologyGraph
          site={site}
          devices={devices}
          alarms={alarms}
          workOrders={workOrders}
          selectedDeviceCode={overviewOnly ? null : selectedDeviceCode}
          onSelectDeviceCode={code => {
            if (!overviewOnly) setSelectedDeviceCode(code);
          }}
          onDrilldownToCausalChain={handleDrilldownToCausalChain}
          onNavigateTab={onNavigateTab}
          timeRangeLabel={timeRangeLabel}
          dimension={dimension}
          startDate={startDate}
          endDate={endDate}
          targetDate={targetDate}
          availableDates={availableDates}
          overviewOnly={overviewOnly}
        />
      )}

      {/* 1.5 DEDICATED PER-DEVICE 5-MINUTE DOTS VIEW (单设备5分钟状态打点曲线图与表格) */}
      {!overviewOnly && effectiveViewMode === 'dots' && activeDotsDevice && (
        <div className="space-y-4">
          {/* Core Device Selector Strip */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800">
                选择核心设备查看 5 分钟状态打点与走势（{devices.length} 台）
              </span>
              <span className="text-slate-500 font-mono text-[11px]">
                当前选中: {activeDotsDevice.deviceCode} · {activeDotsDevice.deviceName}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {devices.map(dev => {
                const isSelected = activeDotsDevice.deviceCode === dev.deviceCode;
                const isFault = dev.periodStatus === 'FAULT';
                const isWarn = dev.periodStatus === 'WARNING';
                const isEco = dev.periodStatus === 'ECO_STANDBY' || dev.ecoOutageMinutesInPeriod > 0;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => setActiveDotsDeviceCode(dev.deviceCode)}
                    className={`p-2.5 rounded-lg border text-left transition-all flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-blue-300 hover:bg-blue-50/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-mono text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                          {dev.deviceCode}
                        </span>
                        <span
                          className={`text-[10px] font-semibold ${
                            isSelected
                              ? 'text-blue-100'
                              : isFault
                              ? 'text-red-600'
                              : isWarn
                              ? 'text-amber-600'
                              : isEco
                              ? 'text-cyan-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {dev.periodStatusLabel}
                        </span>
                      </div>
                      <div className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                        {dev.deviceName}
                      </div>
                    </div>
                    <div className={`text-xs font-mono tabular-nums font-bold shrink-0 ${isSelected ? 'text-white' : dev.availabilityContribution < 99.5 ? 'text-red-600' : 'text-emerald-700'}`}>
                      {dev.availabilityContribution}%
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Device 5-Min Dots Curve + Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <DeviceFiveMinDotsPanel
              site={site}
              device={activeDotsDevice}
              alarms={alarms}
              workOrders={workOrders}
              targetDate={targetDate}
              availableDates={availableDates}
              onDrilldownToCausalChain={handleDrilldownToCausalChain}
            />
          </div>
        </div>
      )}

      {/* Split View Divider */}
      {!overviewOnly && effectiveViewMode === 'split' && (
        <div className="pt-2 pb-1 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 font-semibold">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            <span>核心设备台账与工况明细列表</span>
            {selectedDeviceCode && (
              <span className="px-2 py-0.5 rounded text-[11px] bg-blue-100 text-blue-800 font-mono">
                已联动拓扑锁定: {selectedDeviceCode}
              </span>
            )}
          </div>
          {selectedDeviceCode && (
            <button
              type="button"
              onClick={() => setSelectedDeviceCode(null)}
              className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
            >
              <span>清除设备锁定</span>
            </button>
          )}
        </div>
      )}

      {/* 2. TABLE & FILTER BAR (状态统计列表) */}
      {(effectiveViewMode === 'table' || effectiveViewMode === 'split') && (
        <>
          {/* Quick Filter Bar (保留快捷筛选) */}
          <div className="flex flex-col gap-2.5 bg-slate-50 p-3 rounded-lg border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          {/* Status Filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-slate-700 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5 text-blue-600" />
              <span>工况状态筛选:</span>
            </span>
            <button
              onClick={() => setDeviceStatusFilter('ALL')}
              className={`px-2.5 py-1 rounded transition-colors ${
                deviceStatusFilter === 'ALL'
                  ? 'bg-blue-600 text-white font-bold'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              全部状态 ({devices.length})
            </button>
            <button
              onClick={() => setDeviceStatusFilter('NORMAL')}
              className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 ${
                deviceStatusFilter === 'NORMAL'
                  ? 'bg-emerald-600 text-white font-bold'
                  : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>正常运行 ({stats.normalDevices})</span>
            </button>
            <button
              onClick={() => setDeviceStatusFilter('WARNING')}
              className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 ${
                deviceStatusFilter === 'WARNING'
                  ? 'bg-amber-600 text-white font-bold'
                  : 'bg-white text-amber-700 border border-amber-200 hover:bg-amber-50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              <span>告警预警 ({stats.warningDevices})</span>
            </button>
            <button
              onClick={() => setDeviceStatusFilter('FAULT')}
              className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 ${
                deviceStatusFilter === 'FAULT'
                  ? 'bg-red-600 text-white font-bold'
                  : 'bg-white text-red-700 border border-red-200 hover:bg-red-50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              <span>故障停运 ({stats.faultDevices})</span>
            </button>
            {stats.maintenanceDevices > 0 && (
              <button
                onClick={() => setDeviceStatusFilter('MAINTENANCE')}
                className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 ${
                  deviceStatusFilter === 'MAINTENANCE'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-white text-blue-700 border border-blue-200 hover:bg-blue-50'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>计划检修 ({stats.maintenanceDevices})</span>
              </button>
            )}
            {stats.ecoDevices > 0 && (
              <button
                onClick={() => setDeviceStatusFilter('ECO_STANDBY')}
                className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 ${
                  deviceStatusFilter === 'ECO_STANDBY'
                    ? 'bg-cyan-600 text-white font-bold'
                    : 'bg-white text-cyan-800 border border-cyan-300 hover:bg-cyan-50'
                }`}
              >
                <ZapOff className="w-3.5 h-3.5 text-cyan-600" />
                <span>ECO外因停机 ({stats.ecoDevices})</span>
              </button>
            )}
          </div>

          {/* Device Search Box */}
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="搜索设备名称、编号、型号..."
              value={deviceSearchTerm}
              onChange={e => setDeviceSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 shadow-2xs"
            />
          </div>
        </div>

        {/* Quick Device Code Pills */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-200/60 text-xs">
          <span className="text-slate-500 font-medium">设备编码锁定:</span>
          <button
            onClick={() => setSelectedDeviceCode(null)}
            className={`px-2 py-0.5 rounded text-xs transition-colors ${
              selectedDeviceCode === null
                ? 'bg-slate-800 text-white font-bold'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            全部
          </button>
          {devices.map(d => {
            const isSelected = selectedDeviceCode === d.deviceCode;
            const isFault = d.periodStatus === 'FAULT';
            const isWarning = d.periodStatus === 'WARNING';
            return (
              <button
                key={d.id}
                onClick={() => setSelectedDeviceCode(isSelected ? null : d.deviceCode)}
                className={`px-2 py-0.5 rounded text-xs font-mono transition-colors flex items-center gap-1 ${
                  isSelected
                    ? 'bg-blue-600 text-white font-bold'
                    : isFault
                    ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                    : isWarning
                    ? 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isFault
                      ? 'bg-red-500'
                      : isWarning
                      ? 'bg-amber-500'
                      : d.periodStatus === 'MAINTENANCE'
                      ? 'bg-blue-500'
                      : 'bg-emerald-500'
                  }`}
                />
                <span>{d.deviceCode}</span>
                {d.alarmCountInPeriod > 0 && (
                  <span className="text-[10px] font-bold text-amber-600">
                    ({d.alarmCountInPeriod})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ESS 储能箱 → 电池簇 → PACK 层级视图 (仅在非概览模式下展示下钻树) */}
      {!overviewOnly && (
        <EssClusterPackTree
          site={site}
          devices={devices}
          onSelectCluster={code => {
            setSelectedDeviceCode(code);
            setViewMode('topology');
          }}
          onDrilldownAlarms={handleDrilldownToCausalChain}
        />
      )}

      {/* CORE EQUIPMENT STATUS STATISTICS LIST (核心设备状态统计列表) */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50/90 text-slate-600 font-semibold">
              <tr>
                <th scope="col" className="py-3 px-4 text-left">设备名称与编号</th>
                <th scope="col" className="py-3 px-3 text-left">设备类别</th>
                <th scope="col" className="py-3 px-3 text-center">额定规格</th>
                <th scope="col" className="py-3 px-3 text-center">工况运行状态</th>
                <th scope="col" className="py-3 px-3 text-center">期间可用贡献率</th>
                <th scope="col" className="py-3 px-3 text-center">期间等效停运</th>
                <th scope="col" className="py-3 px-3 text-center">关联可用度告警</th>
                <th scope="col" className="py-3 px-4 text-left">运行工况简述与诊断</th>
                {!overviewOnly && <th scope="col" className="py-3 px-3 text-center">操作</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={overviewOnly ? 8 : 9} className="py-12 text-center text-slate-400">
                    <CheckCircle2 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">未检索到匹配的核心设备记录</p>
                    <p className="text-xs text-slate-400 mt-1">请尝试调整状态筛选条件或清空关键字</p>
                  </td>
                </tr>
              ) : (
                filteredDevices.map(dev => {
                  const isExpanded = expandedDeviceId === dev.id;
                  const typeBadge = deviceTypeBadgeMap[dev.deviceType] || {
                    label: '储能设备',
                    bg: 'bg-slate-50',
                    text: 'text-slate-700'
                  };
                  const isFault = dev.periodStatus === 'FAULT';
                  const isEco = dev.periodStatus === 'ECO_STANDBY' || (dev.ecoOutageMinutesInPeriod || 0) > 0;
                  const isWarning = dev.periodStatus === 'WARNING';
                  const isMaint = dev.periodStatus === 'MAINTENANCE';

                  return (
                    <React.Fragment key={dev.id}>
                      <tr
                        className={`hover:bg-blue-50/20 transition-colors ${
                          isFault
                            ? 'bg-red-50/15'
                            : isEco
                            ? 'bg-cyan-50/20'
                            : isWarning
                            ? 'bg-amber-50/15'
                            : ''
                        }`}
                      >
                        {/* Device Name & Code */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            {!overviewOnly && (
                              <button
                                onClick={() => toggleExpandDevice(dev.id)}
                                className="text-slate-400 hover:text-slate-700 p-0.5"
                                title={isExpanded ? '收起详情' : '展开详情'}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-900">
                                  {dev.deviceName}
                                </span>
                                {dev.isKeyDevice && (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                                    核心
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="text-blue-600 font-semibold">
                                  {dev.deviceCode}
                                </span>
                                <span>·</span>
                                <span>{dev.model}</span>
                                {dev.deviceType === 'BMS_CLUSTER' && dev.packs && (
                                  <>
                                    <span>·</span>
                                    <span className="text-teal-700 font-semibold">
                                      {dev.essCode || 'ESS-BOX-01'} · 含 {dev.packs.length} PACK
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Device Type */}
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-medium ${typeBadge.bg} ${typeBadge.text}`}
                          >
                            {typeBadge.label}
                          </span>
                        </td>

                        {/* Rated Power */}
                        <td className="py-3 px-3 text-center font-mono text-slate-600">
                          {dev.ratedPowerKw ? `${dev.ratedPowerKw} kW` : '系统标配'}
                        </td>

                        {/* Period Status Badge */}
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                              isFault
                                ? 'bg-red-100 text-red-700 border border-red-200'
                                : isEco
                                ? 'bg-cyan-100 text-cyan-800 border border-cyan-300'
                                : isWarning
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : isMaint
                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isFault
                                  ? 'bg-red-600 animate-pulse'
                                  : isEco
                                  ? 'bg-cyan-600'
                                  : isWarning
                                  ? 'bg-amber-500'
                                  : isMaint
                                  ? 'bg-blue-500'
                                  : 'bg-emerald-500'
                              }`}
                            />
                            <span>{dev.periodStatusLabel}</span>
                          </span>
                        </td>

                        {/* Availability Contribution */}
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center">
                            <span
                              className={`font-mono font-black text-xs ${
                                dev.availabilityContribution < 99.5
                                  ? 'text-red-600'
                                  : 'text-emerald-600'
                              }`}
                            >
                              {dev.availabilityContribution}%
                            </span>
                            <div className="w-16 bg-slate-100 rounded-full h-1.5 mt-1 overflow-hidden">
                              <div
                                className={`h-1.5 rounded-full ${
                                  dev.availabilityContribution < 99.5
                                    ? 'bg-red-500'
                                    : 'bg-emerald-500'
                                }`}
                                style={{
                                  width: `${Math.min(100, dev.availabilityContribution)}%`
                                }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Interruption Minutes & ECO Outage Minutes */}
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center gap-0.5">
                            {dev.totalInterruptionMinutesInPeriod > 0 ? (
                              <span className="font-mono font-bold text-red-600">
                                考核: {dev.totalInterruptionMinutesInPeriod} 分钟
                              </span>
                            ) : (
                              <span className="font-mono text-slate-500 text-[11px]">
                                考核停机: 0 分钟
                              </span>
                            )}
                            {(dev.ecoOutageMinutesInPeriod || 0) > 0 && (
                              <span
                                className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-cyan-800 bg-cyan-100/90 px-1.5 py-0.5 rounded border border-cyan-300"
                                title={`ECO 外因停机时间: ${dev.ecoOutageMinutesInPeriod}分钟 (电网限电/线路检修，SLA免责)\n原因: ${dev.ecoOutageReason || '外部电网调度限电'}`}
                              >
                                <ZapOff className="w-2.5 h-2.5 text-cyan-700" />
                                <span>ECO: {dev.ecoOutageMinutesInPeriod}分 (免责)</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 关联可用度告警: 概览模式下仅展示统计数字，不下钻 */}
                        <td className="py-3 px-3 text-center">
                          {dev.alarmCountInPeriod > 0 ? (
                            overviewOnly ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold font-mono bg-amber-50 text-amber-800 border border-amber-200">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>{dev.alarmCountInPeriod} 条</span>
                              </span>
                            ) : (
                              <button
                                onClick={() => handleDrilldownToCausalChain(dev.deviceCode)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold font-mono bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 hover:border-amber-400 hover:shadow-xs transition-all cursor-pointer group"
                                title="点击下钻跳转至【中断告警】查看该设备告警与根因时序"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                <span>{dev.alarmCountInPeriod} 条告警</span>
                                <ArrowRight className="w-3 h-3 text-amber-500 group-hover:translate-x-0.5 transition-transform" />
                              </button>
                            )
                          ) : (
                            <span className="text-slate-400 font-mono text-xs">0 条</span>
                          )}
                        </td>

                        {/* Condition Notes */}
                        <td className="py-3 px-4 max-w-xs">
                          <p className="text-slate-600 text-[11px] leading-relaxed line-clamp-2">
                            {dev.latestConditionNotes}
                          </p>
                        </td>

                        {/* Actions */}
                        {!overviewOnly && (
                          <td className="py-3 px-3 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleExpandDevice(dev.id)}
                                className={`text-xs font-semibold px-2.5 py-1 rounded border transition-colors whitespace-nowrap ${
                                  isExpanded
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                                }`}
                              >
                                {isExpanded ? '收起打点' : '5分钟打点'}
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>

                      {/* Expanded Details Row */}
                      {!overviewOnly && isExpanded && (
                        <tr className="bg-slate-50/70 border-b border-slate-200">
                          <td colSpan={9} className="p-4">
                            <div className="space-y-4 bg-white p-4 rounded-lg border border-slate-200 text-xs">
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 text-sm">
                                    {dev.deviceName} ({dev.deviceCode})
                                  </span>
                                  <span className="text-slate-500">工况下钻与 5 分钟状态打点详情</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
                                  <span>型号: {dev.model}</span>
                                  <span>·</span>
                                  <span>额定容量: {dev.ratedPowerKw || 1250} kW</span>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                  <span className="text-slate-500 text-[11px]">周期工况运行说明</span>
                                  <p className="text-slate-700 text-xs mt-1 leading-relaxed">
                                    {dev.latestConditionNotes}
                                  </p>
                                </div>

                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                  <span className="text-slate-500 text-[11px]">SLA 考核停机折算</span>
                                  <div className="text-sm font-bold font-mono text-slate-900 mt-1">
                                    {dev.totalInterruptionMinutesInPeriod} 分钟
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-1">
                                    {dev.totalInterruptionMinutesInPeriod > 0
                                      ? '当期已扣减可用度，支持在【中断告警】中评估 ECO 节能运行免责条款。'
                                      : '本考核周期未发生导致可用度下降的非计划停运。'}
                                  </p>
                                </div>

                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                  <span className="text-slate-500 text-[11px]">中断告警与事件联动</span>
                                  <div className="text-sm font-bold font-mono text-slate-900 mt-1">
                                    {dev.alarmCountInPeriod} 项关联告警
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-1">
                                    包含重叠时间窗内由该设备引发的保护跳闸、温升过载或通信超时。
                                  </p>
                                </div>
                              </div>

                              {(dev.ecoOutageMinutesInPeriod || 0) > 0 && (
                                <div className="p-3 bg-cyan-50/80 rounded-lg border border-cyan-200 flex items-start gap-2.5">
                                  <ZapOff className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-cyan-900 text-xs">
                                        ECO 外因停机时间 (免责): {dev.ecoOutageMinutesInPeriod} 分钟
                                      </span>
                                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-cyan-200/80 text-cyan-900 font-bold border border-cyan-300">
                                        SLA已核免 · 不扣减可用度
                                      </span>
                                    </div>
                                    <p className="text-cyan-800 text-[11px] mt-1 leading-relaxed">
                                      {dev.ecoOutageReason || '外部电网调度限电或线路检修停机。该时间段属于外因停机时间(External Cause Outage)，系统依据SLA电网免责协议全额核免可用度扣减。'}
                                    </p>
                                  </div>
                                </div>
                              )}

                              {/* Embedded PACK Module Breakdown for BMS Clusters */}
                              {dev.deviceType === 'BMS_CLUSTER' && dev.packs && dev.packs.length > 0 && (
                                <div className="pt-3 border-t border-slate-200 space-y-2">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-800">
                                      归属储能箱 {dev.essCode || 'ESS-BOX-01'} · 簇内 PACK 模组状态（共 {dev.packs.length} 个）
                                    </span>
                                    <span className="text-[11px] font-mono text-slate-500">
                                      点击任意 PACK 查看单模组压差与温升
                                    </span>
                                  </div>
                                  <EssPackGrid packs={dev.packs} compact />
                                </div>
                              )}

                              {/* Embedded 5-Min Status Dots Curve Chart & Table */}
                              <div className="pt-3 border-t border-slate-200">
                                <DeviceFiveMinDotsPanel
                                  site={site}
                                  device={dev}
                                  alarms={alarms}
                                  workOrders={workOrders}
                                  targetDate={targetDate}
                                  availableDates={availableDates}
                                  onDrilldownToCausalChain={handleDrilldownToCausalChain}
                                  compact
                                />
                              </div>

                              {/* Prominent CTA to jump to Interruption Alarms */}
                              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                                <span className="text-[11px] text-slate-500">
                                  下钻穿透：查看该设备的原始中断时序事件瀑布流、AI 根因分析及 ECO 免责清册。
                                </span>
                                <button
                                  onClick={() => handleDrilldownToCausalChain(dev.deviceCode)}
                                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-2xs transition-colors"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>
                                    下钻跳转至【中断告警】查看设备【{dev.deviceCode}】告警与根因
                                  </span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
