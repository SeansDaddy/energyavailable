import React, { useEffect, useMemo, useState } from 'react';
import { Site, WorkOrder } from '../../types';
import {
  buildEssAsDeviceStatus,
  buildPackAsDeviceStatus,
  buildPackScopedAlarms,
  buildSubArrayAsDeviceStatus,
  buildTwoSubArrayBmsHierarchy,
  buildTwoSubArrayPcsHierarchy,
  EssPackItem,
  getEquipmentAndAlarmsForPeriod,
  PeriodDeviceStatus
} from '../../utils/equipmentAndAlarmsGenerator';
import { EquipmentTopology3D, TwinFocusRequest } from './EquipmentTopology3D';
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

  const [scope, setScope] = useState<'site' | 'subarray' | 'ess' | 'device'>(
    initialTarget?.scope || 'site'
  );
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
  const [selectedSubArrayCode, setSelectedSubArrayCode] = useState<string | null>(null);
  const [selectedEssCode, setSelectedEssCode] = useState<string | null>(null);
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
  const [focusRequest, setFocusRequest] = useState<TwinFocusRequest | null>(null);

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
    setSelectedSubArrayCode(null);
    setSelectedEssCode(null);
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

  const bmsRacks = useMemo<PeriodDeviceStatus[]>(
    () => buildTwoSubArrayBmsHierarchy(site, devices),
    [site, devices]
  );

  // 2:1 PCS-to-Cluster ratio managed under each Sub-array (8 clusters × 2 = 16 PCS/Sub-array, 32 PCS total)
  const pcsList = useMemo<PeriodDeviceStatus[]>(
    () => buildTwoSubArrayPcsHierarchy(site, devices, bmsRacks),
    [site, devices, bmsRacks]
  );

  // Active parent device for right-hand Per-Device Monitor
  const activeDevice = useMemo(() => {
    if (selectedDeviceCode) {
      const found =
        bmsRacks.find(d => d.deviceCode === selectedDeviceCode) ||
        pcsList.find(d => d.deviceCode === selectedDeviceCode) ||
        devices.find(d => d.deviceCode === selectedDeviceCode) ||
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

  // Resolve selected Sub-array aggregate entity, child ESS summaries & assigned PCS units (2:1)
  const activeSubArrayMatch = useMemo(() => {
    if (scope !== 'subarray' || !selectedSubArrayCode) return null;
    const clusters = bmsRacks.filter(r => (r.subArrayCode || 'ARR-01') === selectedSubArrayCode);
    if (clusters.length === 0) return null;
    const pcsUnits = pcsList.filter(p => (p.subArrayCode || 'ARR-01') === selectedSubArrayCode);
    const subArrayName = clusters[0].subArrayName || selectedSubArrayCode;
    const essMap = new Map<string, PeriodDeviceStatus[]>();
    clusters.forEach(c => {
      const eCode = c.essCode || 'ESS-01-01';
      if (!essMap.has(eCode)) essMap.set(eCode, []);
      essMap.get(eCode)!.push(c);
    });
    let totalPacks = 0;
    let faultPacks = 0;
    let warnPacks = 0;
    const essSummaries = Array.from(essMap.entries()).map(([essCode, essClusters]) => {
      const essPcs = pcsUnits.filter(p => p.essCode === essCode);
      const pList = essClusters.flatMap(c => c.packs || []);
      const fp = pList.filter(p => p.status === 'FAULT').length;
      const wp = pList.filter(p => p.status === 'WARNING').length;
      totalPacks += pList.length;
      faultPacks += fp;
      warnPacks += wp;
      return {
        essCode,
        essName: essClusters[0].essName || essCode,
        clusterCount: essClusters.length,
        pcsCount: essPcs.length,
        packCount: pList.length,
        faultPacks: fp,
        warnPacks: wp,
        status: buildEssAsDeviceStatus(
          essCode,
          essClusters[0].essName || essCode,
          selectedSubArrayCode,
          subArrayName,
          essClusters,
          pList.length,
          fp,
          wp,
          essPcs
        )
      };
    });
    const deviceStatus = buildSubArrayAsDeviceStatus(
      selectedSubArrayCode,
      subArrayName,
      clusters,
      essSummaries.length,
      totalPacks,
      faultPacks,
      warnPacks,
      pcsUnits
    );
    return {
      subArrayCode: selectedSubArrayCode,
      subArrayName,
      clusters,
      pcsUnits,
      essSummaries,
      totalPacks,
      faultPacks,
      warnPacks,
      deviceStatus
    };
  }, [scope, selectedSubArrayCode, bmsRacks, pcsList]);

  // Resolve selected ESS container aggregate entity, child BMS clusters & paired 2:1 PCS units
  const activeEssMatch = useMemo(() => {
    if (scope !== 'ess' || !selectedEssCode) return null;
    const clusters = bmsRacks.filter(r => r.essCode === selectedEssCode);
    if (clusters.length === 0) return null;
    const pcsUnits = pcsList.filter(p => p.essCode === selectedEssCode);
    const subArrayCode = clusters[0].subArrayCode || 'ARR-01';
    const subArrayName = clusters[0].subArrayName || '1# 子阵';
    const essName = clusters[0].essName || selectedEssCode;
    const packs = clusters.flatMap(c => c.packs || []);
    const faultPacks = packs.filter(p => p.status === 'FAULT').length;
    const warnPacks = packs.filter(p => p.status === 'WARNING').length;
    const deviceStatus = buildEssAsDeviceStatus(
      selectedEssCode,
      essName,
      subArrayCode,
      subArrayName,
      clusters,
      packs.length,
      faultPacks,
      warnPacks,
      pcsUnits
    );
    return {
      essCode: selectedEssCode,
      essName,
      subArrayCode,
      subArrayName,
      clusters,
      pcsUnits,
      totalPacks: packs.length,
      faultPacks,
      warnPacks,
      deviceStatus
    };
  }, [scope, selectedEssCode, bmsRacks, pcsList]);

  // Resolve selected PACK module & its owning BMS cluster
  const activePackMatch = useMemo<{ pack: EssPackItem; cluster: PeriodDeviceStatus } | null>(() => {
    if (scope !== 'device' || !selectedPackCode) return null;
    for (const rack of bmsRacks) {
      const pack = rack.packs?.find(p => p.packCode === selectedPackCode);
      if (pack) {
        return { pack, cluster: rack };
      }
    }
    return null;
  }, [scope, bmsRacks, selectedPackCode]);

  const activePackDevice = useMemo<PeriodDeviceStatus | null>(() => {
    if (!activePackMatch) return null;
    return buildPackAsDeviceStatus(activePackMatch.pack, activePackMatch.cluster);
  }, [activePackMatch]);

  // Unified display entity across Sub-array / ESS / PACK / Device
  const displayDevice =
    activeSubArrayMatch?.deviceStatus ||
    activeEssMatch?.deviceStatus ||
    activePackDevice ||
    activeDevice;

  const activeDeviceAlarms = useMemo(() => {
    if (!activeDevice) return [];
    return alarms.filter(
      a =>
        a.deviceCode === activeDevice.deviceCode ||
        a.deviceName === activeDevice.deviceName
    );
  }, [alarms, activeDevice]);

  const displayAlarms = useMemo(() => {
    if (activeSubArrayMatch) {
      const allNodes = [...activeSubArrayMatch.clusters, ...activeSubArrayMatch.pcsUnits];
      const codeSet = new Set(allNodes.map(c => c.deviceCode));
      const nameSet = new Set(allNodes.map(c => c.deviceName));
      return alarms.filter(a => codeSet.has(a.deviceCode) || nameSet.has(a.deviceName));
    }
    if (activeEssMatch) {
      const allNodes = [...activeEssMatch.clusters, ...activeEssMatch.pcsUnits];
      const codeSet = new Set(allNodes.map(c => c.deviceCode));
      const nameSet = new Set(allNodes.map(c => c.deviceName));
      return alarms.filter(a => codeSet.has(a.deviceCode) || nameSet.has(a.deviceName));
    }
    if (activePackMatch) {
      return buildPackScopedAlarms(activePackMatch.pack, activePackMatch.cluster, alarms);
    }
    return activeDeviceAlarms;
  }, [activeSubArrayMatch, activeEssMatch, activePackMatch, alarms, activeDeviceAlarms]);

  // Associated Work Orders for Whole-Site and Active Sub-array / ESS / Device / PACK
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

  const displayWorkOrders = useMemo(() => {
    if (activeSubArrayMatch || activeEssMatch) {
      const target = activeSubArrayMatch || activeEssMatch!;
      const linkedNos = new Set(
        displayAlarms
          .map(a => a.relatedWorkOrderNo)
          .filter((v): v is string => Boolean(v))
      );
      const codeKeys = target.clusters.map(c => c.deviceCode.toUpperCase());
      const hasAnyFaultOrWarn = target.faultPacks > 0 || target.warnPacks > 0 || displayAlarms.length > 0;
      if (!hasAnyFaultOrWarn) return [];
      return siteWorkOrders.filter(wo => {
        if (linkedNos.has(wo.orderNo)) return true;
        const haystack = `${wo.title} ${wo.description} ${wo.faultCategory}`.toUpperCase();
        if (codeKeys.some(k => haystack.includes(k))) return true;
        if (
          activeEssMatch &&
          haystack.includes(activeEssMatch.essCode.toUpperCase())
        ) {
          return true;
        }
        if (
          activeSubArrayMatch &&
          haystack.includes(activeSubArrayMatch.subArrayCode.toUpperCase())
        ) {
          return true;
        }
        return ['BMS', '电池', '簇', 'PACK', '模组'].some(kw => haystack.includes(kw));
      });
    }
    if (activePackMatch) {
      const { pack } = activePackMatch;
      if (pack.status === 'NORMAL' || pack.status === 'MAINTENANCE') {
        return [];
      }
      const linkedNos = new Set(
        displayAlarms
          .map(a => a.relatedWorkOrderNo)
          .filter((v): v is string => Boolean(v))
      );
      return siteWorkOrders.filter(wo => {
        if (linkedNos.has(wo.orderNo)) return true;
        const haystack = `${wo.title} ${wo.description} ${wo.faultCategory}`.toUpperCase();
        if (haystack.includes(pack.packCode.toUpperCase())) return true;
        return ['PACK', '模组', '压差', '电芯', '温升', 'BMS'].some(kw =>
          haystack.includes(kw)
        );
      });
    }
    return activeDeviceWorkOrders;
  }, [activeSubArrayMatch, activeEssMatch, activePackMatch, displayAlarms, siteWorkOrders, activeDeviceWorkOrders]);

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
    setSelectedSubArrayCode(null);
    setSelectedEssCode(null);
    setSelectedDeviceCode(null);
    setSelectedPackCode(null);
    setTwinDrawerOpen(false);
  };

  const handleSelectSubArray = (subArrayCode: string) => {
    setScope('subarray');
    setSelectedSubArrayCode(subArrayCode);
    setSelectedEssCode(null);
    setSelectedDeviceCode(null);
    setSelectedPackCode(null);
    setFocusRequest({ type: 'subarray', code: subArrayCode, ts: Date.now() });
  };

  const handleSelectEss = (essCode: string) => {
    setScope('ess');
    setSelectedEssCode(essCode);
    setSelectedSubArrayCode(null);
    setSelectedDeviceCode(null);
    setSelectedPackCode(null);
    setFocusRequest({ type: 'ess', code: essCode, ts: Date.now() });
  };

  const handleSelectDevice = (code: string) => {
    setSelectedSubArrayCode(null);
    setSelectedEssCode(null);
    setSelectedDeviceCode(code);
    setSelectedPackCode(null);
    setScope('device');
    if (browseMode === '3d') {
      setTwinDrawerOpen(true);
    }
  };

  const handleSelectPack = (clusterCode: string, packCode: string) => {
    setSelectedSubArrayCode(null);
    setSelectedEssCode(null);
    setSelectedDeviceCode(clusterCode);
    setSelectedPackCode(prev => (prev === packCode && twinDrawerOpen ? null : packCode));
    setScope('device');
    if (browseMode === '3d') {
      setTwinDrawerOpen(true);
    }
  };

  const handleFocusEss = (essCode: string) => {
    setFocusRequest({ type: 'ess', code: essCode, ts: Date.now() });
  };

  const handleFocusSubArray = (subArrayCode: string) => {
    setFocusRequest({ type: 'subarray', code: subArrayCode, ts: Date.now() });
  };

  const handleCloseTwinDrawer = () => {
    setTwinDrawerOpen(false);
    setSelectedSubArrayCode(null);
    setSelectedEssCode(null);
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
          {/* 4 Whole-Site KPIs above 3D stage */}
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
                  2 个子阵 · 8 个储能舱 (ESS) · 每舱 2 簇 × 8 PACK · PCS 与簇 2:1 配比（共 32 台，归属各子阵管理）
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
                focusRequest={focusRequest}
              />

              {twinDrawerOpen && displayDevice && (
                <aside
                  aria-label="设备可用度曲线与数据浮窗"
                  className="absolute top-3 right-3 bottom-3 w-[calc(100%-24px)] sm:w-[440px] lg:w-[500px] z-30 bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
                >
                  {/* Solid Drawer Header */}
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-2 shrink-0">
                    <div className="min-w-0 space-y-1">
                      {activePackMatch && (
                        <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-500">
                          <span className="font-medium text-slate-600">
                            {activePackMatch.cluster.subArrayName || activePackMatch.cluster.subArrayCode}
                          </span>
                          <span>·</span>
                          <span className="font-mono text-slate-600">
                            {activePackMatch.cluster.essCode}
                          </span>
                          <span>·</span>
                          <span className="font-mono text-slate-600">
                            {activePackMatch.cluster.deviceCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedPackCode(null)}
                            className="ml-1 px-1.5 py-0.5 rounded bg-white border border-slate-300 text-blue-700 font-semibold hover:bg-blue-50 cursor-pointer"
                          >
                            返回所属电池簇
                          </button>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                            activePackMatch
                              ? 'text-teal-800 bg-teal-50 border-teal-200'
                              : 'text-blue-700 bg-blue-50 border-blue-200'
                          }`}
                        >
                          {displayDevice.deviceCode}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                            displayDevice.periodStatus === 'FAULT'
                              ? 'bg-red-100 text-red-700 border border-red-200'
                              : displayDevice.periodStatus === 'WARNING'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : displayDevice.periodStatus === 'ECO_STANDBY'
                              ? 'bg-cyan-100 text-cyan-800 border border-cyan-300'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {displayDevice.periodStatusLabel}
                        </span>
                        {activePackMatch && (
                          <span className="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
                            PACK 电池包
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {displayDevice.deviceName}
                      </h4>
                      <div className="text-[11px] text-slate-500">
                        {activePackMatch
                          ? `PACK 电池模组 · 电芯 ${activePackMatch.pack.cellSpec} · 型号 `
                          : `${DEVICE_TYPE_LABEL[displayDevice.deviceType] || '储能设备'} · 型号 `}
                        <span className="font-mono">{displayDevice.model}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleDrilldownAlarms(
                            activePackMatch
                              ? activePackMatch.cluster.deviceCode
                              : displayDevice.deviceCode
                          )
                        }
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
                      {displayDevice.latestConditionNotes}
                    </p>

                    {/* PACK Electrical & Thermal Telemetry Strip */}
                    {activePackMatch && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="p-2 rounded-lg bg-teal-50/60 border border-teal-200">
                          <div className="text-[10px] text-teal-800">模组电压</div>
                          <div className="text-sm font-black font-mono tabular-nums text-slate-900 mt-0.5">
                            {activePackMatch.pack.voltageV.toFixed(1)}{' '}
                            <span className="text-[10px] font-normal text-slate-500">V</span>
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-teal-50/60 border border-teal-200">
                          <div className="text-[10px] text-teal-800">电芯温区</div>
                          <div
                            className={`text-sm font-black font-mono tabular-nums mt-0.5 ${
                              activePackMatch.pack.maxTempC >= 42
                                ? 'text-red-600'
                                : activePackMatch.pack.maxTempC >= 36
                                ? 'text-amber-600'
                                : 'text-slate-900'
                            }`}
                          >
                            {activePackMatch.pack.minTempC}~{activePackMatch.pack.maxTempC}
                            <span className="text-[10px] font-normal text-slate-500">°C</span>
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-teal-50/60 border border-teal-200">
                          <div className="text-[10px] text-teal-800">单体压差 ΔV</div>
                          <div
                            className={`text-sm font-black font-mono tabular-nums mt-0.5 ${
                              activePackMatch.pack.deltaMv >= 80
                                ? 'text-red-600'
                                : activePackMatch.pack.deltaMv >= 40
                                ? 'text-amber-600'
                                : 'text-slate-900'
                            }`}
                          >
                            {activePackMatch.pack.deltaMv}{' '}
                            <span className="text-[10px] font-normal text-slate-500">mV</span>
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-teal-50/60 border border-teal-200">
                          <div className="text-[10px] text-teal-800">SOC / SOH</div>
                          <div className="text-sm font-black font-mono tabular-nums text-slate-900 mt-0.5">
                            {activePackMatch.pack.socPct}% / {activePackMatch.pack.sohPct}%
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 4 Compact Device / PACK KPIs */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">
                          {activePackMatch ? '模组可用率' : '可用贡献率'}
                        </div>
                        <div
                          className={`text-lg font-black font-mono tabular-nums mt-0.5 ${
                            displayDevice.availabilityContribution < 99.5
                              ? 'text-red-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {displayDevice.availabilityContribution}%
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">
                          {activePackMatch ? '模组考核停机' : 'SLA 考核停机'}
                        </div>
                        <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                          {displayDevice.totalInterruptionMinutesInPeriod}{' '}
                          <span className="text-[11px] font-sans font-normal text-slate-500">min</span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-cyan-50/60 border border-cyan-200">
                        <div className="text-[11px] text-cyan-800">ECO 外因停机</div>
                        <div className="text-lg font-black font-mono tabular-nums text-cyan-800 mt-0.5">
                          {displayDevice.ecoOutageMinutesInPeriod || 0}{' '}
                          <span className="text-[11px] font-sans font-normal text-cyan-700">min</span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">
                          {activePackMatch ? '模组关联告警' : '关联可用度告警'}
                        </div>
                        <div className="text-lg font-black font-mono tabular-nums text-amber-700 mt-0.5">
                          {displayDevice.alarmCountInPeriod}{' '}
                          <span className="text-[11px] font-sans font-normal text-slate-500">条</span>
                        </div>
                      </div>
                    </div>

                    {/* Compact Availability Curve & Data Table */}
                    <div className="pt-3 border-t border-slate-200">
                      <DeviceFiveMinDotsPanel
                        site={site}
                        device={displayDevice}
                        alarms={displayAlarms}
                        workOrders={workOrders}
                        targetDate={targetDateForDots}
                        availableDates={availableDates}
                        onDrilldownToCausalChain={handleDrilldownAlarms}
                        compact
                      />
                    </div>

                    {/* Associated Work Orders / Alarms (Default: Work Orders) */}
                    {renderRelatedPanel(displayAlarms, displayWorkOrders, {
                      deviceCode: activePackMatch
                        ? activePackMatch.cluster.deviceCode
                        : displayDevice.deviceCode,
                      compact: true,
                      titlePrefix: activePackMatch ? '模组关联' : '关联'
                    })}
                  </div>
                </aside>
              )}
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
                focusRequest={focusRequest}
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
          selectedSubArrayCode={selectedSubArrayCode}
          selectedEssCode={selectedEssCode}
          selectedDeviceCode={selectedDeviceCode}
          selectedPackCode={selectedPackCode}
          onSelectSite={handleSelectSite}
          onSelectSubArray={handleSelectSubArray}
          onSelectEss={handleSelectEss}
          onSelectDevice={handleSelectDevice}
          onSelectPack={handleSelectPack}
          onFocusEss={handleFocusEss}
          onFocusSubArray={handleFocusSubArray}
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
            displayDevice && (
              /* Selected Sub-array / ESS / Device / PACK Curves & Details */
              <div className="bg-white border border-blue-200 rounded-xl p-5 shadow-xs space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="space-y-1">
                    {activeSubArrayMatch && (
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
                        <span className="font-medium text-slate-600">{site.name}</span>
                        <span>·</span>
                        <span className="font-mono text-slate-700">
                          {activeSubArrayMatch.subArrayCode}
                        </span>
                        <button
                          type="button"
                          onClick={handleSelectSite}
                          className="ml-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-blue-700 font-semibold hover:bg-blue-50 cursor-pointer"
                        >
                          返回整站视图
                        </button>
                      </div>
                    )}
                    {activeEssMatch && (
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
                        <span className="font-medium text-slate-600">
                          {activeEssMatch.subArrayName}
                        </span>
                        <span>·</span>
                        <span className="font-mono text-slate-700">
                          {activeEssMatch.essCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectSubArray(activeEssMatch.subArrayCode)}
                          className="ml-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-blue-700 font-semibold hover:bg-blue-50 cursor-pointer"
                        >
                          返回所属子阵
                        </button>
                      </div>
                    )}
                    {activePackMatch && (
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
                        <span className="font-medium text-slate-600">
                          {activePackMatch.cluster.subArrayName || activePackMatch.cluster.subArrayCode}
                        </span>
                        <span>·</span>
                        <span className="font-mono text-slate-600">
                          {activePackMatch.cluster.essCode}
                        </span>
                        <span>·</span>
                        <span className="font-mono text-slate-600">
                          {activePackMatch.cluster.deviceCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedPackCode(null)}
                          className="ml-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-blue-700 font-semibold hover:bg-blue-50 cursor-pointer"
                        >
                          返回所属电池簇
                        </button>
                      </div>
                    )}
                    {!activeSubArrayMatch &&
                      !activeEssMatch &&
                      !activePackMatch &&
                      displayDevice.deviceType === 'PCS_INVERTER' &&
                      displayDevice.subArrayCode && (
                        <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
                          <span className="font-medium text-slate-600">
                            {displayDevice.subArrayName || displayDevice.subArrayCode}
                          </span>
                          {displayDevice.essCode && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-slate-600">
                                {displayDevice.essCode}
                              </span>
                            </>
                          )}
                          {displayDevice.pairedClusterCode && (
                            <>
                              <span>· 配对簇</span>
                              <button
                                type="button"
                                onClick={() => handleSelectDevice(displayDevice.pairedClusterCode!)}
                                className="font-mono text-teal-700 hover:underline cursor-pointer"
                              >
                                {displayDevice.pairedClusterCode}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSelectSubArray(displayDevice.subArrayCode!)}
                            className="ml-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-blue-700 font-semibold hover:bg-blue-50 cursor-pointer"
                          >
                            返回所属子阵
                          </button>
                        </div>
                      )}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${
                          activePackMatch || activeEssMatch
                            ? 'text-teal-800 bg-teal-50 border-teal-200'
                            : activeSubArrayMatch
                            ? 'text-indigo-800 bg-indigo-50 border-indigo-200'
                            : 'text-blue-700 bg-blue-50 border-blue-200'
                        }`}
                      >
                        {displayDevice.deviceCode}
                      </span>
                      <h4 className="text-base font-bold text-slate-900">
                        {displayDevice.deviceName}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold ${
                          displayDevice.periodStatus === 'FAULT'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : displayDevice.periodStatus === 'WARNING'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : displayDevice.periodStatus === 'ECO_STANDBY'
                            ? 'bg-cyan-100 text-cyan-800 border border-cyan-300'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {displayDevice.periodStatusLabel}
                      </span>
                      {activeSubArrayMatch && (
                        <span className="text-[11px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                          子阵汇总
                        </span>
                      )}
                      {activeEssMatch && (
                        <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                          ESS 储能舱
                        </span>
                      )}
                      {activePackMatch && (
                        <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                          PACK 电池包
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">
                        {activeSubArrayMatch
                          ? `下辖 ${activeSubArrayMatch.essSummaries.length} 储能舱 · ${activeSubArrayMatch.clusters.length} 簇 · ${activeSubArrayMatch.pcsUnits.length} PCS (2:1) · ${activeSubArrayMatch.totalPacks} PACK`
                          : activeEssMatch
                          ? `内含 ${activeEssMatch.clusters.length} 簇 · ${activeEssMatch.pcsUnits.length} PCS (2:1) · ${activeEssMatch.totalPacks} PACK · 所属 ${activeEssMatch.subArrayName}`
                          : activePackMatch
                          ? `PACK 电池模组 · 电芯 ${activePackMatch.pack.cellSpec} · 型号 ${displayDevice.model}`
                          : `${DEVICE_TYPE_LABEL[displayDevice.deviceType] || '储能设备'} · 型号 ${displayDevice.model}`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {displayDevice.latestConditionNotes}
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
                      onClick={() =>
                        handleDrilldownAlarms(
                          activeSubArrayMatch
                            ? activeSubArrayMatch.clusters.find(c => c.periodStatus === 'FAULT')?.deviceCode ||
                              activeSubArrayMatch.clusters[0]?.deviceCode
                            : activeEssMatch
                            ? activeEssMatch.clusters.find(c => c.periodStatus === 'FAULT')?.deviceCode ||
                              activeEssMatch.clusters[0]?.deviceCode
                            : activePackMatch
                            ? activePackMatch.cluster.deviceCode
                            : displayDevice.deviceCode
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-2xs"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>下钻中断告警与根因</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Sub-array Composition Strip */}
                {activeSubArrayMatch && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-200">
                      <div className="text-[11px] text-indigo-800">包含储能舱 (ESS)</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activeSubArrayMatch.essSummaries.length}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">舱</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-200">
                      <div className="text-[11px] text-indigo-800">PCS 变流器 (与簇 2:1)</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activeSubArrayMatch.pcsUnits.length}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">
                          台 / {activeSubArrayMatch.clusters.length} 簇
                        </span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-200">
                      <div className="text-[11px] text-indigo-800">电池包总数 (PACK)</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activeSubArrayMatch.totalPacks}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">个</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-200">
                      <div className="text-[11px] text-indigo-800">异常模组分布</div>
                      <div className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-2">
                        {activeSubArrayMatch.faultPacks > 0 && (
                          <span className="text-red-600 font-mono">
                            {activeSubArrayMatch.faultPacks} 故障
                          </span>
                        )}
                        {activeSubArrayMatch.warnPacks > 0 && (
                          <span className="text-amber-600 font-mono">
                            {activeSubArrayMatch.warnPacks} 预警
                          </span>
                        )}
                        {activeSubArrayMatch.faultPacks === 0 && activeSubArrayMatch.warnPacks === 0 && (
                          <span className="text-emerald-700">全部正常</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ESS Composition Strip */}
                {activeEssMatch && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">舱内电池簇</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activeEssMatch.clusters.length}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">簇</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">配对 PCS (2:1)</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activeEssMatch.pcsUnits.length}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">台</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">电池包总数 (PACK)</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activeEssMatch.totalPacks}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">个</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">异常模组分布</div>
                      <div className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-2">
                        {activeEssMatch.faultPacks > 0 && (
                          <span className="text-red-600 font-mono">
                            {activeEssMatch.faultPacks} 故障
                          </span>
                        )}
                        {activeEssMatch.warnPacks > 0 && (
                          <span className="text-amber-600 font-mono">
                            {activeEssMatch.warnPacks} 预警
                          </span>
                        )}
                        {activeEssMatch.faultPacks === 0 && activeEssMatch.warnPacks === 0 && (
                          <span className="text-emerald-700">全部正常</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* PACK Electrical & Thermal Telemetry Strip */}
                {activePackMatch && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">模组电压</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activePackMatch.pack.voltageV.toFixed(1)}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">V</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">电芯温区</div>
                      <div
                        className={`text-lg font-black font-mono tabular-nums mt-0.5 ${
                          activePackMatch.pack.maxTempC >= 42
                            ? 'text-red-600'
                            : activePackMatch.pack.maxTempC >= 36
                            ? 'text-amber-600'
                            : 'text-slate-900'
                        }`}
                      >
                        {activePackMatch.pack.minTempC}~{activePackMatch.pack.maxTempC}
                        <span className="text-xs font-sans font-normal text-slate-500">°C</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">单体压差 ΔV</div>
                      <div
                        className={`text-lg font-black font-mono tabular-nums mt-0.5 ${
                          activePackMatch.pack.deltaMv >= 80
                            ? 'text-red-600'
                            : activePackMatch.pack.deltaMv >= 40
                            ? 'text-amber-600'
                            : 'text-slate-900'
                        }`}
                      >
                        {activePackMatch.pack.deltaMv}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">mV</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-teal-50/60 border border-teal-200">
                      <div className="text-[11px] text-teal-800">SOC / SOH</div>
                      <div className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                        {activePackMatch.pack.socPct}% / {activePackMatch.pack.sohPct}%
                      </div>
                    </div>
                  </div>
                )}

                {/* 4 Sub-array / ESS / Device / PACK KPIs */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[11px] text-slate-500">
                      {activeSubArrayMatch
                        ? '子阵平均可用率'
                        : activeEssMatch
                        ? '储能舱可用率'
                        : activePackMatch
                        ? '模组可用率'
                        : '期间可用贡献率'}
                    </div>
                    <div
                      className={`text-xl font-black font-mono tabular-nums mt-1 ${
                        displayDevice.availabilityContribution < 99.5
                          ? 'text-red-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {displayDevice.availabilityContribution}%
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[11px] text-slate-500">
                      {activeSubArrayMatch
                        ? '子阵累计停机'
                        : activeEssMatch
                        ? '储能舱累计停机'
                        : activePackMatch
                        ? '模组考核停机'
                        : 'SLA 考核停机'}
                    </div>
                    <div className="text-xl font-black font-mono tabular-nums text-slate-900 mt-1">
                      {displayDevice.totalInterruptionMinutesInPeriod}{' '}
                      <span className="text-xs font-sans font-normal text-slate-500">min</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-cyan-50/50 border border-cyan-200">
                    <div className="text-[11px] text-cyan-800">ECO 外因停机 (免责)</div>
                    <div className="text-xl font-black font-mono tabular-nums text-cyan-800 mt-1">
                      {displayDevice.ecoOutageMinutesInPeriod || 0}{' '}
                      <span className="text-xs font-sans font-normal text-cyan-700">min</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[11px] text-slate-500">
                      {activeSubArrayMatch
                        ? '子阵关联告警'
                        : activeEssMatch
                        ? '储能舱关联告警'
                        : activePackMatch
                        ? '模组关联告警'
                        : '关联可用度告警'}
                    </div>
                    <div className="text-xl font-black font-mono tabular-nums text-amber-700 mt-1">
                      {displayDevice.alarmCountInPeriod}{' '}
                      <span className="text-xs font-sans font-normal text-slate-500">条</span>
                    </div>
                  </div>
                </div>

                {/* Clickable Child ESS Containers List when viewing a Sub-array */}
                {activeSubArrayMatch && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                      <span>下辖储能舱 (ESS) 可用度明细</span>
                      <span className="text-[11px] font-normal text-slate-500">
                        点击任意储能舱查看舱内数据
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 text-xs">
                      {activeSubArrayMatch.essSummaries.map(es => (
                        <button
                          key={es.essCode}
                          type="button"
                          onClick={() => handleSelectEss(es.essCode)}
                          className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                            es.status.periodStatus === 'FAULT'
                              ? 'bg-red-50/70 border-red-200 hover:bg-red-100/70'
                              : es.status.periodStatus === 'WARNING'
                              ? 'bg-amber-50/70 border-amber-200 hover:bg-amber-100/70'
                              : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-slate-900">
                              {es.essCode}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                es.status.periodStatus === 'FAULT'
                                  ? 'bg-red-100 text-red-700'
                                  : es.status.periodStatus === 'WARNING'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {es.status.periodStatusLabel}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-baseline justify-between">
                            <span
                              className={`text-base font-black font-mono tabular-nums ${
                                es.status.availabilityContribution < 99.5
                                  ? 'text-red-600'
                                  : 'text-emerald-600'
                              }`}
                            >
                              {es.status.availabilityContribution}%
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              {es.pcsCount}PCS · {es.clusterCount}簇
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Sub-array Owned PCS Summary Strip (2:1 ratio) */}
                    <div className="pt-2 space-y-2">
                      <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                        <span>下辖 PCS 变流器 ({activeSubArrayMatch.pcsUnits.length} 台 · 与簇 2:1 配比)</span>
                        <span className="text-[11px] font-normal text-slate-500">
                          点击任意 PCS 查看曲线与告警
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-1.5 text-[11px]">
                        {activeSubArrayMatch.pcsUnits.map(pcs => (
                          <button
                            key={pcs.deviceCode}
                            type="button"
                            onClick={() => handleSelectDevice(pcs.deviceCode)}
                            className={`px-2 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                              pcs.periodStatus === 'FAULT'
                                ? 'bg-red-50 border-red-300 text-red-900 hover:bg-red-100'
                                : pcs.periodStatus === 'WARNING'
                                ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                                : pcs.periodStatus === 'ECO_STANDBY'
                                ? 'bg-cyan-50 border-cyan-300 text-cyan-900 hover:bg-cyan-100'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40'
                            }`}
                            title={`${pcs.deviceCode} · 配对 ${pcs.pairedClusterCode || ''} · ${pcs.periodStatusLabel}`}
                          >
                            <div className="font-mono font-bold truncate">
                              {pcs.deviceCode.replace(/^PCS-/, '')}
                            </div>
                            <div className="text-[10px] font-mono opacity-80">
                              {pcs.availabilityContribution}%
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Clickable Child BMS Clusters & Paired 2:1 PCS List when viewing an ESS container */}
                {activeEssMatch && (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                        <span>舱内电池簇可用度明细</span>
                        <span className="text-[11px] font-normal text-slate-500">
                          点击任意电池簇查看簇曲线与明细
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {activeEssMatch.clusters.map(rack => (
                          <button
                            key={rack.deviceCode}
                            type="button"
                            onClick={() => handleSelectDevice(rack.deviceCode)}
                            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              rack.periodStatus === 'FAULT'
                                ? 'bg-red-50/70 border-red-200 hover:bg-red-100/70'
                                : rack.periodStatus === 'WARNING'
                                ? 'bg-amber-50/70 border-amber-200 hover:bg-amber-100/70'
                                : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-slate-900">
                                {rack.deviceCode}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  rack.periodStatus === 'FAULT'
                                    ? 'bg-red-100 text-red-700'
                                    : rack.periodStatus === 'WARNING'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {rack.periodStatusLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {rack.deviceName}
                            </div>
                            <div className="mt-1.5 flex items-baseline justify-between">
                              <span
                                className={`text-base font-black font-mono tabular-nums ${
                                  rack.availabilityContribution < 99.5
                                    ? 'text-red-600'
                                    : 'text-emerald-600'
                                }`}
                              >
                                {rack.availabilityContribution}%
                              </span>
                              <span className="text-[11px] text-slate-500 font-mono">
                                停机 {rack.totalInterruptionMinutesInPeriod} min ·{' '}
                                {rack.packs?.length || 8} PACK
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {activeEssMatch.pcsUnits.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                          <span>配对 PCS 变流器 ({activeEssMatch.pcsUnits.length} 台 · 与簇 2:1)</span>
                          <span className="text-[11px] font-normal text-slate-500">
                            点击任意 PCS 查看曲线与明细
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          {activeEssMatch.pcsUnits.map(pcs => (
                            <button
                              key={pcs.deviceCode}
                              type="button"
                              onClick={() => handleSelectDevice(pcs.deviceCode)}
                              className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                pcs.periodStatus === 'FAULT'
                                  ? 'bg-red-50/70 border-red-200 hover:bg-red-100/70'
                                  : pcs.periodStatus === 'WARNING'
                                  ? 'bg-amber-50/70 border-amber-200 hover:bg-amber-100/70'
                                  : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                              }`}
                            >
                              <div className="font-mono font-bold text-[11px] text-slate-900 truncate">
                                {pcs.deviceCode}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                {pcs.pairedClusterCode}
                              </div>
                              <div className="mt-1 flex items-center justify-between">
                                <span
                                  className={`text-xs font-black font-mono ${
                                    pcs.availabilityContribution < 99.5
                                      ? 'text-red-600'
                                      : 'text-emerald-600'
                                  }`}
                                >
                                  {pcs.availabilityContribution}%
                                </span>
                                <span className="text-[10px] text-slate-500">
                                  {pcs.periodStatusLabel}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Per-Sub-array / ESS / Device / PACK 5-Minute Status Dots Curve & Detail Table */}
                <div className="pt-4 border-t border-slate-200">
                  <DeviceFiveMinDotsPanel
                    site={site}
                    device={displayDevice}
                    alarms={displayAlarms}
                    workOrders={workOrders}
                    targetDate={targetDateForDots}
                    availableDates={availableDates}
                    onDrilldownToCausalChain={handleDrilldownAlarms}
                  />
                </div>

                {/* Associated Work Orders / Alarms (Default: Work Orders) */}
                <div className="pt-3 border-t border-slate-200">
                  {renderRelatedPanel(displayAlarms, displayWorkOrders, {
                    deviceCode: activeSubArrayMatch
                      ? activeSubArrayMatch.clusters[0]?.deviceCode
                      : activeEssMatch
                      ? activeEssMatch.clusters[0]?.deviceCode
                      : activePackMatch
                      ? activePackMatch.cluster.deviceCode
                      : displayDevice.deviceCode,
                    titlePrefix: activeSubArrayMatch
                      ? '该子阵关联'
                      : activeEssMatch
                      ? '该储能舱关联'
                      : activePackMatch
                      ? '该模组关联'
                      : '该设备关联'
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
