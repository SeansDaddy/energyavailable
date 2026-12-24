import React, { useEffect, useMemo, useState } from 'react';
import { Site, WorkOrder } from '../../types';
import {
  generatePacksForCluster,
  getEquipmentAndAlarmsForPeriod,
  PeriodDeviceStatus
} from '../../utils/equipmentAndAlarmsGenerator';
import { EquipmentTopology3D } from './EquipmentTopology3D';
import { EquipmentMonitorTree } from './EquipmentMonitorTree';
import { AvailabilityComboChart } from './AvailabilityComboChart';
import { FiveMinAvailabilityDotsView } from '../sites/FiveMinAvailabilityDotsView';
import { DeviceFiveMinDotsPanel } from './DeviceFiveMinDotsPanel';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Box,
  Calendar,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Cpu,
  Layers,
  ListTree,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
  ZapOff
} from 'lucide-react';

export interface AvailabilityDetailTarget {
  dimension?: '5min' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  startDate?: string;
  endDate?: string;
  timeRangeLabel?: string;
  deviceCode?: string | null;
  scope?: 'site' | 'device';
}

interface SiteAvailabilityDetailsDeepTabProps {
  site: Site;
  workOrders?: WorkOrder[];
  initialTarget?: AvailabilityDetailTarget | null;
  onClearTarget?: () => void;
  onNavigateTab: (tabIdx: number, extra?: any) => void;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
}

const DEVICE_TYPE_LABEL: Record<string, string> = {
  PCS_INVERTER: 'PCS 变流器',
  BMS_CLUSTER: 'BMS 电池簇',
  EMS_HOST: 'EMS 主控系统',
  TRANSFORMER: '升压变压器',
  HVAC_COOLING: '液冷温控机组'
};

export const SiteAvailabilityDetailsDeepTab: React.FC<SiteAvailabilityDetailsDeepTabProps> = ({
  site,
  workOrders = [],
  initialTarget,
  onClearTarget,
  onNavigateTab,
  selectedDate: propSelectedDate,
  onSelectDate
}) => {
  const snapshots = site.dailySnapshots || [];
  const defaultEndDay =
    snapshots.length > 0 ? snapshots[snapshots.length - 1].date : '2026-08-30';
  const defaultStartDay =
    snapshots.length > 0
      ? snapshots[Math.max(0, snapshots.length - 14)].date
      : '2026-08-16';

  const [scope, setScope] = useState<'site' | 'device'>(initialTarget?.scope || 'site');
  const [dimension, setDimension] = useState<'5min' | 'daily' | 'weekly' | 'monthly' | 'yearly'>(
    initialTarget?.dimension || 'daily'
  );
  const [startDate, setStartDate] = useState<string>(
    initialTarget?.startDate?.slice(0, 10) || defaultStartDay
  );
  const [endDate, setEndDate] = useState<string>(
    initialTarget?.endDate?.slice(0, 10) || defaultEndDay
  );
  const [active5MinDate, setActive5MinDate] = useState<string>(
    propSelectedDate || initialTarget?.startDate?.slice(0, 10) || defaultEndDay
  );
  const [selectedDeviceCode, setSelectedDeviceCode] = useState<string | null>(
    initialTarget?.deviceCode || null
  );
  const [selectedPackCode, setSelectedPackCode] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showTwin3D, setShowTwin3D] = useState<boolean>(false);
  const [browseMode, setBrowseMode] = useState<'3d' | 'tree'>('3d');
  const [twinDrawerOpen, setTwinDrawerOpen] = useState<boolean>(
    Boolean(initialTarget?.deviceCode)
  );
  const [siteChartView, setSiteChartView] = useState<'chart' | 'table'>('chart');
  const [relatedTab, setRelatedTab] = useState<'workorders' | 'alarms'>('workorders');

  // Sync incoming navigation target from Overview tab
  useEffect(() => {
    if (!initialTarget) return;
    if (initialTarget.dimension) setDimension(initialTarget.dimension);
    if (initialTarget.startDate) {
      const s = initialTarget.startDate.slice(0, 10);
      setStartDate(s);
      if (initialTarget.dimension === '5min') {
        setActive5MinDate(s);
      }
    }
    if (initialTarget.endDate) {
      setEndDate(initialTarget.endDate.slice(0, 10));
    }
    if (initialTarget.deviceCode) {
      setSelectedDeviceCode(initialTarget.deviceCode);
      setScope('device');
      setTwinDrawerOpen(true);
    } else if (initialTarget.scope) {
      setScope(initialTarget.scope);
      if (initialTarget.scope === 'site') {
        setTwinDrawerOpen(false);
      }
    }
    setSelectedPackCode(null);
    onClearTarget?.();
  }, [initialTarget, onClearTarget]);

  const effectiveStart = dimension === '5min' ? `${active5MinDate} 00:00:00` : startDate;
  const effectiveEnd = dimension === '5min' ? `${active5MinDate} 23:59:59` : endDate;

  const timeRangeLabel = useMemo(() => {
    if (dimension === '5min') return `${active5MinDate} (全天 5 分钟明细)`;
    return `${startDate} 至 ${endDate}`;
  }, [dimension, active5MinDate, startDate, endDate]);

  // Core devices & alarms for the synchronized period
  const { devices, alarms, stats } = useMemo(
    () => getEquipmentAndAlarmsForPeriod(site, effectiveStart, effectiveEnd, workOrders),
    [site, effectiveStart, effectiveEnd, workOrders]
  );

  // Ensure valid 3D scene & tree rigs even if a site dataset misses an optional category
  const transformer = useMemo<PeriodDeviceStatus>(
    () =>
      devices.find(d => d.deviceType === 'TRANSFORMER') || {
        id: 'tr-def',
        deviceCode: 'TR-MAIN-01',
        deviceName: '35kV 主升压变压器',
        deviceType: 'TRANSFORMER',
        model: 'S11-2500/35',
        isKeyDevice: true,
        ratedPowerKw: 2500,
        periodStatus: 'NORMAL',
        periodStatusLabel: '正常运行',
        faultCountInPeriod: 0,
        alarmCountInPeriod: 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: '35kV 主变运行正常，油温与温升合格',
        hasImpactedAvailability: false
      },
    [devices]
  );

  const ems = useMemo<PeriodDeviceStatus>(
    () =>
      devices.find(d => d.deviceType === 'EMS_HOST') || {
        id: 'ems-def',
        deviceCode: 'EMS-CTRL-01',
        deviceName: 'EMS 能量管理主控',
        deviceType: 'EMS_HOST',
        model: 'EN-EMS-5000',
        isKeyDevice: true,
        periodStatus: 'NORMAL',
        periodStatusLabel: '正常运行',
        faultCountInPeriod: 0,
        alarmCountInPeriod: 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: 'EMS 双机热备正常，调度通信稳定',
        hasImpactedAvailability: false
      },
    [devices]
  );

  const hvac = useMemo<PeriodDeviceStatus>(
    () =>
      devices.find(d => d.deviceType === 'HVAC_COOLING') || {
        id: 'hvac-def',
        deviceCode: 'HVAC-COOL-01',
        deviceName: '工业液冷温控机组',
        deviceType: 'HVAC_COOLING',
        model: 'EN-COLD-45KW',
        isKeyDevice: false,
        ratedPowerKw: 45,
        periodStatus: 'NORMAL',
        periodStatusLabel: '正常运行',
        faultCountInPeriod: 0,
        alarmCountInPeriod: 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: '液冷温控自适应运行，供回液温差正常',
        hasImpactedAvailability: false
      },
    [devices]
  );

  const pcsList = useMemo<PeriodDeviceStatus[]>(() => {
    const list = devices.filter(d => d.deviceType === 'PCS_INVERTER');
    if (list.length > 0) return list;
    return [
      {
        id: 'pcs-1',
        deviceCode: 'PCS-INV-01A',
        deviceName: '1.25MW 变流器 A (主)',
        deviceType: 'PCS_INVERTER',
        model: 'EN-PCS-1250',
        isKeyDevice: true,
        ratedPowerKw: 1250,
        periodStatus: 'NORMAL',
        periodStatusLabel: '正常运行',
        faultCountInPeriod: 0,
        alarmCountInPeriod: 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: '变流器逆变正常',
        hasImpactedAvailability: false
      }
    ];
  }, [devices]);

  const bmsRacks = useMemo<PeriodDeviceStatus[]>(() => {
    const essCode = 'ESS-BOX-01';
    const essName = `1# 储能预制舱 (${site.capacityMw || 2.5}MW / ${((site.capacityMw || 2.5) * 2).toFixed(1)}MWh)`;
    const list = devices.filter(d => d.deviceType === 'BMS_CLUSTER');
    const base: PeriodDeviceStatus[] = list.slice(0, 4).map(c => ({
      ...c,
      essCode: c.essCode || essCode,
      essName: c.essName || essName,
      packs: c.packs && c.packs.length > 0 ? c.packs : generatePacksForCluster(c, essCode)
    }));
    for (let i = base.length + 1; i <= 4; i++) {
      const pad = String(i).padStart(2, '0');
      const stub: PeriodDeviceStatus = {
        id: `bms-${pad}`,
        deviceCode: `BMS-RACK-${pad}`,
        deviceName: `${pad}# 电池簇`,
        deviceType: 'BMS_CLUSTER',
        model: '280Ah-LFP',
        isKeyDevice: true,
        periodStatus: 'NORMAL',
        periodStatusLabel: '正常运行',
        faultCountInPeriod: 0,
        alarmCountInPeriod: 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: '单体压差及温升正常',
        hasImpactedAvailability: false,
        essCode,
        essName
      };
      stub.packs = generatePacksForCluster(stub, essCode);
      base.push(stub);
    }
    return base;
  }, [devices, site.capacityMw]);

  // Active device for right-hand Per-Device Monitor
  const activeDevice = useMemo(() => {
    if (selectedDeviceCode) {
      const found =
        devices.find(d => d.deviceCode === selectedDeviceCode) ||
        bmsRacks.find(d => d.deviceCode === selectedDeviceCode) ||
        (selectedDeviceCode === transformer.deviceCode ? transformer : null) ||
        (selectedDeviceCode === ems.deviceCode ? ems : null) ||
        (selectedDeviceCode === hvac.deviceCode ? hvac : null);
      if (found) return found;
    }
    return (
      devices.find(d => d.periodStatus === 'FAULT') ||
      devices.find(d => d.periodStatus === 'WARNING') ||
      devices[0] ||
      pcsList[0]
    );
  }, [devices, bmsRacks, selectedDeviceCode, pcsList, transformer, ems, hvac]);

  const activeDeviceAlarms = useMemo(() => {
    if (!activeDevice) return [];
    return alarms.filter(
      a =>
        a.deviceCode === activeDevice.deviceCode ||
        a.deviceName === activeDevice.deviceName
    );
  }, [alarms, activeDevice]);

  // Associated Work Orders for Whole-Site and Active Device
  const siteWorkOrders = useMemo(() => {
    return workOrders.filter(
      wo => wo.siteId === site.id || wo.siteName === site.name
    );
  }, [workOrders, site.id, site.name]);

  const activeDeviceWorkOrders = useMemo(() => {
    if (!activeDevice) return [];
    const linkedNos = new Set(
      activeDeviceAlarms
        .map(a => a.relatedWorkOrderNo)
        .filter((v): v is string => Boolean(v))
    );
    const typeKeywords: Record<string, string[]> = {
      PCS_INVERTER: ['PCS', '变流器', 'IGBT'],
      BMS_CLUSTER: ['BMS', '电池', '簇', 'PACK'],
      TRANSFORMER: ['变压器', '主变'],
      HVAC_COOLING: ['空调', '液冷', '温控', '暖通'],
      EMS_HOST: ['EMS', '主控', '通讯', '通信']
    };
    const keywords = typeKeywords[activeDevice.deviceType] || [];
    return siteWorkOrders.filter(wo => {
      if (linkedNos.has(wo.orderNo)) return true;
      const haystack = `${wo.title} ${wo.description} ${wo.faultCategory}`.toUpperCase();
      if (haystack.includes(activeDevice.deviceCode.toUpperCase())) return true;
      if (activeDevice.deviceName && haystack.includes(activeDevice.deviceName.toUpperCase())) return true;
      return keywords.some(kw => haystack.includes(kw.toUpperCase()));
    });
  }, [siteWorkOrders, activeDevice, activeDeviceAlarms]);

  // Period daily snapshots for Whole-Site Availability Detail chart & table
  const periodSnapshots = useMemo(() => {
    const s = startDate.slice(0, 10);
    const e = endDate.slice(0, 10);
    return snapshots.filter(d => d.date >= s && d.date <= e);
  }, [snapshots, startDate, endDate]);

  const wholeSiteMetrics = useMemo(() => {
    if (periodSnapshots.length === 0) {
      return {
        avgAvail: site.currentAvailability,
        slaDowntimeMins: stats.slaCountedInterruptionMinutes,
        ecoMins: stats.totalEcoOutageMinutes,
        breachDays: site.currentAvailability < site.slaThreshold ? 1 : 0
      };
    }
    const avg =
      periodSnapshots.reduce((acc, s) => acc + s.availability, 0) / periodSnapshots.length;
    const breachDays = periodSnapshots.filter(s => s.availability < site.slaThreshold).length;
    const downtimeMins = periodSnapshots.reduce(
      (acc, s) => acc + (s.pcsInterruptionMins ?? 0),
      0
    );
    return {
      avgAvail: Number(avg.toFixed(2)),
      slaDowntimeMins: Math.max(downtimeMins, stats.slaCountedInterruptionMinutes),
      ecoMins: stats.totalEcoOutageMinutes,
      breachDays
    };
  }, [periodSnapshots, site.currentAvailability, site.slaThreshold, stats]);

  const comboChartData = useMemo(
    () =>
      periodSnapshots.map(snap => ({
        key: snap.date,
        availability: snap.availability,
        durationValue: snap.pcsInterruptionMins ?? 0,
        isBreached: snap.availability < site.slaThreshold,
        raw: snap
      })),
    [periodSnapshots, site.slaThreshold]
  );

  const availableDates = useMemo(() => {
    if (dimension === '5min') return [active5MinDate];
    return periodSnapshots.length > 0 ? periodSnapshots.map(s => s.date) : [startDate];
  }, [dimension, active5MinDate, periodSnapshots, startDate]);

  const targetDateForDots = useMemo(() => {
    if (dimension === '5min') return active5MinDate;
    const faultDay = alarms.find(a => !a.isEcoExempt && !a.isExempt)?.triggerTime?.slice(0, 10);
    if (faultDay && availableDates.includes(faultDay)) return faultDay;
    return availableDates[availableDates.length - 1] || active5MinDate;
  }, [dimension, active5MinDate, alarms, availableDates]);

  const handleSelectSite = () => {
    setScope('site');
    setSelectedDeviceCode(null);
    setSelectedPackCode(null);
    setTwinDrawerOpen(false);
  };

  const handleSelectDevice = (code: string) => {
    setSelectedDeviceCode(code);
    setSelectedPackCode(null);
    setScope('device');
    if (browseMode === '3d') {
      setTwinDrawerOpen(true);
    }
  };

  const handleSelectPack = (clusterCode: string, packCode: string) => {
    setSelectedDeviceCode(clusterCode);
    setSelectedPackCode(prev => (prev === packCode ? null : packCode));
    setScope('device');
    if (browseMode === '3d') {
      setTwinDrawerOpen(true);
    }
  };

  const handleCloseTwinDrawer = () => {
    setTwinDrawerOpen(false);
    setSelectedDeviceCode(null);
    setSelectedPackCode(null);
    setScope('site');
  };

  const handleDrilldownAlarms = (devCode?: string) => {
    onNavigateTab(1, {
      deviceCode: devCode,
      activeSubView: 'alarms',
      startDate: effectiveStart,
      endDate: effectiveEnd,
      timeRangeLabel
    });
  };

  const handleDrilldownWorkOrders = (devCode?: string) => {
    onNavigateTab(1, {
      deviceCode: devCode,
      activeSubView: 'workorders',
      startDate: effectiveStart,
      endDate: effectiveEnd,
      timeRangeLabel
    });
  };

  const renderWorkOrderStatusBadge = (wo: WorkOrder) => {
    if (wo.status === 'CLOSED') {
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
          已归档
        </span>
      );
    }
    if (wo.status === 'SOLUTION_READY') {
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          已闭环 (方案就绪)
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
        处理中
      </span>
    );
  };

  const renderRelatedPanel = (
    targetAlarms: typeof alarms,
    targetWorkOrders: WorkOrder[],
    opts: { deviceCode?: string; compact?: boolean; titlePrefix?: string } = {}
  ) => {
    const { deviceCode, compact = false, titlePrefix = '关联' } = opts;
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 pb-2.5">
          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => setRelatedTab('workorders')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                relatedTab === 'workorders'
                  ? 'bg-white text-blue-700 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>
                {titlePrefix}工单 ({targetWorkOrders.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRelatedTab('alarms')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                relatedTab === 'alarms'
                  ? 'bg-white text-amber-700 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {titlePrefix}告警 ({targetAlarms.length})
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              relatedTab === 'workorders'
                ? handleDrilldownWorkOrders(deviceCode)
                : handleDrilldownAlarms(deviceCode)
            }
            className="text-blue-600 hover:underline text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span>{relatedTab === 'workorders' ? '查看全部工单' : '溯源全部告警'}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {relatedTab === 'workorders' ? (
          targetWorkOrders.length === 0 ? (
            <div className="py-5 text-center text-slate-400 text-xs">
              当前{deviceCode ? '设备' : '站点'}暂无匹配的关联工单记录
            </div>
          ) : (
            <div className={`space-y-2 ${compact ? 'max-h-56 overflow-y-auto pr-0.5' : ''}`}>
              {targetWorkOrders.map(wo => (
                <div
                  key={wo.id}
                  className="p-2.5 bg-slate-50 hover:bg-blue-50/40 rounded-lg border border-slate-200 transition-colors space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 leading-snug">{wo.title}</div>
                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 mt-0.5 font-mono">
                        <span>{wo.orderNo}</span>
                        <span className="font-sans text-slate-600">{wo.faultCategory}</span>
                        <span>{wo.createTime}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {wo.isEcoExempt && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200 whitespace-nowrap">
                          ECO免责
                        </span>
                      )}
                      {renderWorkOrderStatusBadge(wo)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 pt-0.5">
                    <span className="truncate">
                      负责人: <span className="text-slate-700 font-medium">{wo.assignee}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDrilldownWorkOrders(deviceCode)}
                      className="text-blue-600 hover:underline font-semibold whitespace-nowrap cursor-pointer shrink-0"
                    >
                      查看工单 →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : targetAlarms.length === 0 ? (
          <div className="py-5 text-center text-slate-400 text-xs">
            当前{deviceCode ? '设备' : '站点'}在该周期内暂无关联告警记录
          </div>
        ) : (
          <div className={`space-y-1.5 ${compact ? 'max-h-56 overflow-y-auto pr-0.5' : ''}`}>
            {targetAlarms.map(a => (
              <div
                key={a.id}
                className="p-2.5 bg-slate-50 hover:bg-amber-50/40 rounded-lg border border-slate-200 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 truncate">{a.title}</div>
                  <div className="text-slate-500 text-[10px] font-mono mt-0.5">
                    [{a.code}] {a.triggerTime}
                    {a.relatedWorkOrderNo ? ` · 关联工单 ${a.relatedWorkOrderNo}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDrilldownAlarms(deviceCode || a.deviceCode)}
                  className="text-blue-600 hover:underline text-[11px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
                >
                  溯源根因
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top Unified Browse Mode + Scope + Dimension + Time Range Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Browse Mode Toggle: 3D Digital Twin vs Equipment Asset Directory Tree */}
            <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setBrowseMode('3d')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                  browseMode === '3d'
                    ? 'bg-teal-600 text-white font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D 数字孪生</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBrowseMode('tree');
                  setShowTwin3D(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                  browseMode === 'tree'
                    ? 'bg-blue-600 text-white font-bold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>设备资产目录树</span>
              </button>
            </div>

            {browseMode === 'tree' && (
              <>
                <span className="h-5 w-px bg-slate-200 hidden sm:inline-block" />

                {/* Scope Toggle (Tree Mode) */}
                <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={handleSelectSite}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                      scope === 'site'
                        ? 'bg-blue-600 text-white font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>整站可用度详情</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScope('device');
                      if (!selectedDeviceCode && activeDevice) {
                        setSelectedDeviceCode(activeDevice.deviceCode);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md whitespace-nowrap transition-all cursor-pointer ${
                      scope === 'device'
                        ? 'bg-blue-600 text-white font-bold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>单设备可用度监控</span>
                  </button>
                </div>
              </>
            )}

            <span className="h-5 w-px bg-slate-200 hidden sm:inline-block" />

            {/* Dimension Quick Switcher */}
            <div className="inline-flex items-center gap-1 text-xs">
              {(
                [
                  { id: '5min', label: '5分钟' },
                  { id: 'daily', label: '日' },
                  { id: 'weekly', label: '周' },
                  { id: 'monthly', label: '月' },
                  { id: 'yearly', label: '年' }
                ] as const
              ).map(d => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDimension(d.id)}
                  className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                    dimension === d.id
                      ? 'bg-slate-800 text-white font-semibold'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {/* Date / Range Pickers */}
            {dimension === '5min' ? (
              <div className="flex items-center gap-1.5 text-xs">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <input
                  type="date"
                  value={active5MinDate}
                  onChange={e => {
                    const val = e.target.value;
                    if (val) {
                      setActive5MinDate(val);
                      onSelectDate?.(val);
                    }
                  }}
                  className="bg-slate-50 border border-slate-300 rounded px-2 py-1 font-mono text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <input
                  type="date"
                  value={startDate}
                  onChange={e => e.target.value && setStartDate(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded px-2 py-1 font-mono text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
                <span className="text-slate-400">至</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => e.target.value && setEndDate(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded px-2 py-1 font-mono text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {browseMode === 'tree' && (
              <button
                type="button"
                onClick={() => setShowTwin3D(v => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  showTwin3D
                    ? 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Box className="w-3.5 h-3.5 text-teal-600" />
                <span>{showTwin3D ? '收起 3D 数字孪生' : '展开 3D 数字孪生'}</span>
                {showTwin3D ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                handleDrilldownAlarms(
                  (browseMode === '3d' ? twinDrawerOpen : scope === 'device')
                    ? activeDevice?.deviceCode
                    : undefined
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>前往中断告警</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODE 1: 3D DIGITAL TWIN WITH RIGHT-SIDE FLOATING DRAWER                   */}
      {/* ========================================================================= */}
      {browseMode === '3d' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="p-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
                  <Box className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-slate-900">
                  3D 数字孪生工况联动
                </h3>
                <span className="font-mono text-[11px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-700 font-semibold">
                  {timeRangeLabel}
                </span>
                <span className="text-[11px] text-slate-500">
                  点击 3D 设备或 ESS-BOX-01 抽屉，右侧浮窗展示可用度曲线与数据
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'ALL', label: `全部 (${devices.length})` },
                    { id: 'NORMAL', label: `正常 (${stats.normalDevices})` },
                    { id: 'WARNING', label: `预警 (${stats.warningDevices})` },
                    { id: 'FAULT', label: `故障 (${stats.faultDevices})` },
                    ...(stats.ecoDevices > 0
                      ? [{ id: 'ECO_STANDBY', label: `ECO (${stats.ecoDevices})` }]
                      : []),
                    ...(stats.maintenanceDevices > 0
                      ? [{ id: 'MAINTENANCE', label: `检修 (${stats.maintenanceDevices})` }]
                      : [])
                  ] as { id: string; label: string }[]
                ).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(statusFilter === f.id ? 'ALL' : f.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                      statusFilter === f.id
                        ? f.id === 'FAULT'
                          ? 'bg-red-600 text-white font-bold'
                          : f.id === 'WARNING'
                          ? 'bg-amber-600 text-white font-bold'
                          : f.id === 'NORMAL'
                          ? 'bg-emerald-600 text-white font-bold'
                          : f.id === 'ECO_STANDBY'
                          ? 'bg-cyan-600 text-white font-bold'
                          : 'bg-slate-800 text-white font-bold'
                        : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                {selectedDeviceCode && (
                  <button
                    type="button"
                    onClick={handleCloseTwinDrawer}
                    className="px-2 py-1 rounded text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                  >
                    收起浮窗并复位
                  </button>
                )}
              </div>
            </div>

            {/* 3D Viewport + Floating Right-Side Drawer Overlay (No backdrop-blur over WebGL) */}
            <div className="relative">
              <EquipmentTopology3D
                site={site}
                transformer={transformer}
                ems={ems}
                hvac={hvac}
                pcsList={pcsList}
                bmsRacks={bmsRacks}
                statusFilter={statusFilter}
                inspectedCode={selectedDeviceCode}
                onSelectDevice={handleSelectDevice}
                selectedPackCode={selectedPackCode}
                onSelectPack={handleSelectPack}
              />

              {twinDrawerOpen && activeDevice && (
                <aside
                  aria-label="设备可用度曲线与数据浮窗"
                  className="absolute top-3 right-3 bottom-3 w-[calc(100%-24px)] sm:w-[440px] lg:w-[500px] z-30 bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
                >
                  {/* Solid Drawer Header */}
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-2 shrink-0">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                          {activeDevice.deviceCode}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                            activeDevice.periodStatus === 'FAULT'
                              ? 'bg-red-100 text-red-700 border border-red-200'
                              : activeDevice.periodStatus === 'WARNING'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : activeDevice.periodStatus === 'ECO_STANDBY'
                              ? 'bg-cyan-100 text-cyan-800 border border-cyan-300'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {activeDevice.periodStatusLabel}
                        </span>
                        {selectedPackCode && (
                          <span className="font-mono text-[10px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
                            聚焦模组: {selectedPackCode}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {activeDevice.deviceName}
                      </h4>
                      <div className="text-[11px] text-slate-500">
                        {DEVICE_TYPE_LABEL[activeDevice.deviceType] || '储能设备'} · 型号{' '}
                        <span className="font-mono">{activeDevice.model}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDrilldownAlarms(activeDevice.deviceCode)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>下钻中断告警</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCloseTwinDrawer}
                        aria-label="关闭设备详情浮窗"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Drawer Body */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                      {activeDevice.latestConditionNotes}
                    </p>

                    {/* 4 Compact Device KPIs */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">可用贡献率</div>
                        <div
                          className={`text-lg font-black font-mono tabular-nums mt-0.5 ${
                            activeDevice.availabilityContribution < 99.5
                              ? 'text-red-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {activeDevice.availabilityContribution}%
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">SLA 考核停机</div>
                        <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                          {activeDevice.totalInterruptionMinutesInPeriod}{' '}
                          <span className="text-[11px] font-sans font-normal text-slate-500">min</span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-cyan-50/60 border border-cyan-200">
                        <div className="text-[11px] text-cyan-800">ECO 外因停机</div>
                        <div className="text-lg font-black font-mono tabular-nums text-cyan-800 mt-0.5">
                          {activeDevice.ecoOutageMinutesInPeriod || 0}{' '}
                          <span className="text-[11px] font-sans font-normal text-cyan-700">min</span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">关联可用度告警</div>
                        <div className="text-lg font-black font-mono tabular-nums text-amber-700 mt-0.5">
                          {activeDevice.alarmCountInPeriod}{' '}
                          <span className="text-[11px] font-sans font-normal text-slate-500">条</span>
                        </div>
                      </div>
                    </div>

                    {/* Compact Availability Curve & Data Table */}
                    <div className="pt-3 border-t border-slate-200">
                      <DeviceFiveMinDotsPanel
                        site={site}
                        device={activeDevice}
                        alarms={alarms}
                        workOrders={workOrders}
                        targetDate={targetDateForDots}
                        availableDates={availableDates}
                        onDrilldownToCausalChain={handleDrilldownAlarms}
                        compact
                      />
                    </div>

                    {/* Associated Work Orders / Alarms (Default: Work Orders) */}
                    {renderRelatedPanel(activeDeviceAlarms, activeDeviceWorkOrders, {
                      deviceCode: activeDevice.deviceCode,
                      compact: true,
                      titlePrefix: '关联'
                    })}
                  </div>
                </aside>
              )}
            </div>
          </div>

          {/* 4 Whole-Site KPIs below 3D stage for persistent site context */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
                <span>周期整站可用度</span>
                <Zap className="w-4 h-4 text-blue-500" />
              </div>
              <div
                className={`text-2xl font-black font-mono tabular-nums mt-1.5 ${
                  wholeSiteMetrics.avgAvail < site.slaThreshold
                    ? 'text-red-600'
                    : 'text-emerald-600'
                }`}
              >
                {wholeSiteMetrics.avgAvail}%
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                SLA 考核目标 <strong className="font-mono text-slate-700">{site.slaThreshold}%</strong>
                {wholeSiteMetrics.breachDays > 0 && (
                  <span className="text-red-600 font-semibold ml-1.5">
                    · {wholeSiteMetrics.breachDays}天未达标
                  </span>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
                <span>SLA 考核停机扣减</span>
                <Clock className="w-4 h-4 text-red-500" />
              </div>
              <div className="text-2xl font-black font-mono tabular-nums text-red-600 mt-1.5">
                {wholeSiteMetrics.slaDowntimeMins}{' '}
                <span className="text-xs font-sans font-normal text-slate-500">min</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                折合{' '}
                <strong className="font-mono text-slate-700">
                  {(wholeSiteMetrics.slaDowntimeMins / 60).toFixed(1)}
                </strong>{' '}
                小时等效停机
              </div>
            </div>

            <div className="bg-cyan-50/40 border border-cyan-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] text-cyan-800 font-medium flex items-center justify-between">
                <span>ECO 外因停机 (免责)</span>
                <ZapOff className="w-4 h-4 text-cyan-600" />
              </div>
              <div className="text-2xl font-black font-mono tabular-nums text-cyan-800 mt-1.5">
                {wholeSiteMetrics.ecoMins}{' '}
                <span className="text-xs font-sans font-normal text-cyan-700">min</span>
              </div>
              <div className="text-[11px] text-cyan-700 mt-1">电网限电/外因，SLA 已核免</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
                <span>核心设备运行态势</span>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-black font-mono tabular-nums text-slate-900 mt-1.5">
                {stats.normalDevices} / {stats.totalDevices}{' '}
                <span className="text-xs font-sans font-normal text-slate-500">正常</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {stats.faultDevices > 0 && (
                  <span className="text-red-600 font-semibold mr-2">
                    故障 {stats.faultDevices}
                  </span>
                )}
                {stats.warningDevices > 0 && (
                  <span className="text-amber-600 font-semibold mr-2">
                    预警 {stats.warningDevices}
                  </span>
                )}
                <span>告警共 {stats.totalAlarms} 条</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODE 2: EQUIPMENT ASSET DIRECTORY TREE (PRESERVED EXISTING LAYOUT)        */}
      {/* ========================================================================= */}
      {browseMode === 'tree' && (
        <>
          {/* Interactive 3D Digital Twin Stage (Bidirectionally Linked with Left Tree + Right Curves/Details) */}
          {showTwin3D && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="p-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
                    <Box className="w-4 h-4" />
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    3D 数字孪生工况联动
                  </h3>
                  <span className="font-mono text-[11px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-700 font-semibold">
                    {timeRangeLabel}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    与下方左侧设备树双向联动：点击 3D 设备/PACK 或树节点即可同步高亮与切换曲线明细
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'ALL', label: `全部 (${devices.length})` },
                      { id: 'NORMAL', label: `正常 (${stats.normalDevices})` },
                      { id: 'WARNING', label: `预警 (${stats.warningDevices})` },
                      { id: 'FAULT', label: `故障 (${stats.faultDevices})` },
                      ...(stats.ecoDevices > 0
                        ? [{ id: 'ECO_STANDBY', label: `ECO (${stats.ecoDevices})` }]
                        : []),
                      ...(stats.maintenanceDevices > 0
                        ? [{ id: 'MAINTENANCE', label: `检修 (${stats.maintenanceDevices})` }]
                        : [])
                    ] as { id: string; label: string }[]
                  ).map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(statusFilter === f.id ? 'ALL' : f.id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                        statusFilter === f.id
                          ? f.id === 'FAULT'
                            ? 'bg-red-600 text-white font-bold'
                            : f.id === 'WARNING'
                            ? 'bg-amber-600 text-white font-bold'
                            : f.id === 'NORMAL'
                            ? 'bg-emerald-600 text-white font-bold'
                            : f.id === 'ECO_STANDBY'
                            ? 'bg-cyan-600 text-white font-bold'
                            : 'bg-slate-800 text-white font-bold'
                          : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}

                  {selectedDeviceCode && (
                    <button
                      type="button"
                      onClick={handleSelectSite}
                      className="px-2 py-1 rounded text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                    >
                      回到整站视图
                    </button>
                  )}
                </div>
              </div>

              <EquipmentTopology3D
                site={site}
                transformer={transformer}
                ems={ems}
                hvac={hvac}
                pcsList={pcsList}
                bmsRacks={bmsRacks}
                statusFilter={statusFilter}
                inspectedCode={selectedDeviceCode}
                onSelectDevice={handleSelectDevice}
                selectedPackCode={selectedPackCode}
                onSelectPack={handleSelectPack}
              />
            </div>
          )}

          {/* ========================================================================= */}
          {/* LEFT TREE + RIGHT CURVES & DETAILS SPLIT WORKSPACE                        */}
          {/* ========================================================================= */}
          <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* Left Hierarchical Equipment Tree */}
        <EquipmentMonitorTree
          site={site}
          transformer={transformer}
          ems={ems}
          pcsList={pcsList}
          bmsRacks={bmsRacks}
          hvac={hvac}
          selectedScope={scope}
          selectedDeviceCode={selectedDeviceCode}
          selectedPackCode={selectedPackCode}
          onSelectSite={handleSelectSite}
          onSelectDevice={handleSelectDevice}
          onSelectPack={handleSelectPack}
          wholeSiteAvailability={wholeSiteMetrics.avgAvail}
          slaThreshold={site.slaThreshold}
        />

        {/* Right Curves & Details Content */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {scope === 'site' ? (
            <>
              {/* 4 Whole-Site KPIs */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                  <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
                    <span>周期整站可用度</span>
                    <Zap className="w-4 h-4 text-blue-500" />
                  </div>
                  <div
                    className={`text-2xl font-black font-mono tabular-nums mt-1.5 ${
                      wholeSiteMetrics.avgAvail < site.slaThreshold
                        ? 'text-red-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    {wholeSiteMetrics.avgAvail}%
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    SLA 考核目标 <strong className="font-mono text-slate-700">{site.slaThreshold}%</strong>
                    {wholeSiteMetrics.breachDays > 0 && (
                      <span className="text-red-600 font-semibold ml-1.5">
                        · {wholeSiteMetrics.breachDays}天未达标
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                  <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
                    <span>SLA 考核停机扣减</span>
                    <Clock className="w-4 h-4 text-red-500" />
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-red-600 mt-1.5">
                    {wholeSiteMetrics.slaDowntimeMins}{' '}
                    <span className="text-xs font-sans font-normal text-slate-500">min</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    折合{' '}
                    <strong className="font-mono text-slate-700">
                      {(wholeSiteMetrics.slaDowntimeMins / 60).toFixed(1)}
                    </strong>{' '}
                    小时等效停机
                  </div>
                </div>

                <div className="bg-cyan-50/40 border border-cyan-200 rounded-xl p-4 shadow-2xs">
                  <div className="text-[11px] text-cyan-800 font-medium flex items-center justify-between">
                    <span>ECO 外因停机 (免责)</span>
                    <ZapOff className="w-4 h-4 text-cyan-600" />
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-cyan-800 mt-1.5">
                    {wholeSiteMetrics.ecoMins}{' '}
                    <span className="text-xs font-sans font-normal text-cyan-700">min</span>
                  </div>
                  <div className="text-[11px] text-cyan-700 mt-1">电网限电/外因，SLA 已核免</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                  <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
                    <span>核心设备运行态势</span>
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-black font-mono tabular-nums text-slate-900 mt-1.5">
                    {stats.normalDevices} / {stats.totalDevices}{' '}
                    <span className="text-xs font-sans font-normal text-slate-500">正常</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {stats.faultDevices > 0 && (
                      <span className="text-red-600 font-semibold mr-2">
                        故障 {stats.faultDevices}
                      </span>
                    )}
                    {stats.warningDevices > 0 && (
                      <span className="text-amber-600 font-semibold mr-2">
                        预警 {stats.warningDevices}
                      </span>
                    )}
                    <span>告警共 {stats.totalAlarms} 条</span>
                  </div>
                </div>
              </div>

              {/* Whole-Site Curve / Detail Switcher (Not Tiled) */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      整站可用度走势与明细（{timeRangeLabel}）
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {dimension === '5min'
                        ? '支持切换查看 5 分钟状态打点曲线与明细数据'
                        : siteChartView === 'chart'
                        ? '左轴折线展示可用度 (%)，右轴柱状展示等效停机时长 (min)；点击数据点可下钻至当日 5 分钟明细'
                        : `展示周期内 ${periodSnapshots.length} 天逐日可用度明细，点击任意日期可切换查看该日 5 分钟曲线`}
                    </p>
                  </div>

                  {dimension !== '5min' && (
                    <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => setSiteChartView('chart')}
                        className={`px-3 py-1.5 rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                          siteChartView === 'chart'
                            ? 'bg-white text-blue-700 font-bold shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900 font-medium'
                        }`}
                      >
                        走势曲线图
                      </button>
                      <button
                        type="button"
                        onClick={() => setSiteChartView('table')}
                        className={`px-3 py-1.5 rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                          siteChartView === 'table'
                            ? 'bg-white text-blue-700 font-bold shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900 font-medium'
                        }`}
                      >
                        逐日明细表 ({periodSnapshots.length})
                      </button>
                    </div>
                  )}
                </div>

                {dimension === '5min' ? (
                  <FiveMinAvailabilityDotsView
                    site={site}
                    activeDate={active5MinDate}
                    onChangeDate={d => {
                      setActive5MinDate(d);
                      onSelectDate?.(d);
                    }}
                    workOrders={workOrders}
                    onNavigateTab={onNavigateTab}
                    defaultDisplayFormat="chart"
                  />
                ) : siteChartView === 'chart' ? (
                  comboChartData.length > 0 ? (
                    <AvailabilityComboChart
                      data={comboChartData}
                      slaThreshold={site.slaThreshold}
                      durationUnit="min"
                      durationLabel="等效停机时长"
                      availabilityLabel="整站可用度"
                      xTickFormatter={val => val.slice(5)}
                      onSelectKey={day => {
                        setActive5MinDate(day);
                        setDimension('5min');
                        onSelectDate?.(day);
                      }}
                      renderTooltip={(raw: any) => (
                        <div className="bg-slate-900 text-white px-3 py-2 rounded-lg shadow-lg text-xs space-y-1">
                          <div className="font-mono font-bold">{raw.date}</div>
                          <div>
                            整站可用度:{' '}
                            <span className="font-mono font-bold text-sky-300">
                              {raw.availability}%
                            </span>
                          </div>
                          <div>
                            等效停机:{' '}
                            <span className="font-mono font-bold text-rose-300">
                              {raw.pcsInterruptionMins ?? 0} min
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">点击下钻当日 5 分钟明细</div>
                        </div>
                      )}
                    />
                  ) : (
                    <div className="py-10 text-center text-xs text-slate-400">
                      当前时间范围暂无日快照数据，请调整日期区间。
                    </div>
                  )
                ) : periodSnapshots.length > 0 ? (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-semibold">
                          <tr>
                            <th className="py-2.5 px-4 text-left">日期</th>
                            <th className="py-2.5 px-3 text-right">可用度 (%)</th>
                            <th className="py-2.5 px-3 text-right">SLA 目标</th>
                            <th className="py-2.5 px-3 text-center">达标状态</th>
                            <th className="py-2.5 px-3 text-right">等效停机 (min)</th>
                            <th className="py-2.5 px-3 text-right">计划检修 (min)</th>
                            <th className="py-2.5 px-3 text-center">关联事件</th>
                            <th className="py-2.5 px-3 text-center">操作</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700 font-mono tabular-nums">
                          {periodSnapshots.map(snap => {
                            const breached = snap.availability < snap.slaThreshold;
                            return (
                              <tr
                                key={snap.date}
                                onClick={() => {
                                  setActive5MinDate(snap.date);
                                  setDimension('5min');
                                  onSelectDate?.(snap.date);
                                }}
                                className={`hover:bg-blue-50/40 cursor-pointer transition-colors ${
                                  breached ? 'bg-red-50/20' : ''
                                }`}
                              >
                                <td className="py-2.5 px-4 font-bold text-slate-900">
                                  {snap.date}
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-bold ${
                                    breached ? 'text-red-600' : 'text-emerald-700'
                                  }`}
                                >
                                  {snap.availability}%
                                </td>
                                <td className="py-2.5 px-3 text-right text-slate-500">
                                  {snap.slaThreshold}%
                                </td>
                                <td className="py-2.5 px-3 text-center font-sans">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                      breached
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-emerald-50 text-emerald-700'
                                    }`}
                                  >
                                    {breached ? '未达标' : '达标'}
                                  </span>
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right ${
                                    snap.pcsInterruptionMins > 0
                                      ? 'text-red-600 font-bold'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {snap.pcsInterruptionMins}
                                </td>
                                <td className="py-2.5 px-3 text-right text-slate-500">
                                  {snap.plannedMaintenanceMins}
                                </td>
                                <td className="py-2.5 px-3 text-center text-slate-600">
                                  {snap.events?.length || 0} 条
                                </td>
                                <td className="py-2.5 px-3 text-center font-sans">
                                  <span className="text-blue-600 font-semibold hover:underline">
                                    5分钟明细 →
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400">
                    当前时间范围暂无日快照数据，请调整日期区间。
                  </div>
                )}
              </div>

              {/* Whole-Site Associated Work Orders / Alarms (Default: Work Orders) */}
              {renderRelatedPanel(alarms, siteWorkOrders, {
                titlePrefix: '整站关联'
              })}
            </>
          ) : (
            activeDevice && (
              /* Selected Device Curves & Details */
              <div className="bg-white border border-blue-200 rounded-xl p-5 shadow-xs space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                        {activeDevice.deviceCode}
                      </span>
                      <h4 className="text-base font-bold text-slate-900">
                        {activeDevice.deviceName}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold ${
                          activeDevice.periodStatus === 'FAULT'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : activeDevice.periodStatus === 'WARNING'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : activeDevice.periodStatus === 'ECO_STANDBY'
                            ? 'bg-cyan-100 text-cyan-800 border border-cyan-300'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {activeDevice.periodStatusLabel}
                      </span>
                      {selectedPackCode && (
                        <span className="font-mono text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                          聚焦模组: {selectedPackCode}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">
                        {DEVICE_TYPE_LABEL[activeDevice.deviceType] || '储能设备'} · 型号{' '}
                        <span className="font-mono">{activeDevice.model}</span>
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5">
                      {activeDevice.latestConditionNotes}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {!showTwin3D && (
                      <button
                        type="button"
                        onClick={() => setShowTwin3D(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-300 bg-teal-50 text-teal-800 text-xs font-semibold cursor-pointer hover:bg-teal-100"
                      >
                        <Box className="w-3.5 h-3.5" />
                        <span>在 3D 中聚焦</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDrilldownAlarms(activeDevice.deviceCode)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-2xs"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>下钻中断告警与根因</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 4 Device KPIs */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[11px] text-slate-500">期间可用贡献率</div>
                    <div
                      className={`text-xl font-black font-mono tabular-nums mt-1 ${
                        activeDevice.availabilityContribution < 99.5
                          ? 'text-red-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {activeDevice.availabilityContribution}%
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[11px] text-slate-500">SLA 考核停机</div>
                    <div className="text-xl font-black font-mono tabular-nums text-slate-900 mt-1">
                      {activeDevice.totalInterruptionMinutesInPeriod}{' '}
                      <span className="text-xs font-sans font-normal text-slate-500">min</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-cyan-50/50 border border-cyan-200">
                    <div className="text-[11px] text-cyan-800">ECO 外因停机 (免责)</div>
                    <div className="text-xl font-black font-mono tabular-nums text-cyan-800 mt-1">
                      {activeDevice.ecoOutageMinutesInPeriod || 0}{' '}
                      <span className="text-xs font-sans font-normal text-cyan-700">min</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[11px] text-slate-500">关联可用度告警</div>
                    <div className="text-xl font-black font-mono tabular-nums text-amber-700 mt-1">
                      {activeDevice.alarmCountInPeriod}{' '}
                      <span className="text-xs font-sans font-normal text-slate-500">条</span>
                    </div>
                  </div>
                </div>

                {/* Per-Device 5-Minute Status Dots Curve & Detail Table */}
                <div className="pt-4 border-t border-slate-200">
                  <DeviceFiveMinDotsPanel
                    site={site}
                    device={activeDevice}
                    alarms={alarms}
                    workOrders={workOrders}
                    targetDate={targetDateForDots}
                    availableDates={availableDates}
                    onDrilldownToCausalChain={handleDrilldownAlarms}
                  />
                </div>

                {/* Associated Work Orders / Alarms (Default: Work Orders) */}
                <div className="pt-3 border-t border-slate-200">
                  {renderRelatedPanel(activeDeviceAlarms, activeDeviceWorkOrders, {
                    deviceCode: activeDevice.deviceCode,
                    titlePrefix: '该设备关联'
                  })}
                </div>
              </div>
            )
          )}
        </div>
          </div>
        </>
      )}
    </div>
  );
};
