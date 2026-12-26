import { Site, CoreDevice, WorkOrder } from '../types';

export interface AvailabilityAlarmItem {
  id: string;
  code: string;
  title: string;
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR' | 'WARNING';
  deviceCode: string;
  deviceName: string;
  deviceType: 'PCS_INVERTER' | 'BMS_CLUSTER' | 'EMS_HOST' | 'TRANSFORMER' | 'HVAC_COOLING';
  triggerTime: string;
  clearTime?: string;
  durationMinutes: number;
  equivalentInterruptionMinutes: number;
  availabilityImpactPercent: number;
  isExempt: boolean; // 是否免责 (如计划检修)
  isEcoExempt?: boolean; // 是否标注ECO免责 (节能待机/经济运行免责)
  ecoExemptReason?: string; // ECO免责原因说明
  ecoExemptTime?: string; // 标注生效时间
  ecoExemptOperator?: string; // 标注人
  ecoStartTime?: string; // ECO免责起算时间 (默认告警开始时间，支持自定义修改)
  ecoEndTime?: string; // ECO免责终止时间 (默认告警结束时间，支持自定义修改)
  ecoDurationMinutes?: number; // ECO免责核减时长 (分钟)
  isCustomEcoTime?: boolean; // 是否修改为自定义ECO时间
  slaCounted: boolean; // 是否计入SLA考核
  status: 'ACTIVE' | 'RESOLVED' | 'AUTO_CLEARED';
  rootCause: string;
  solution?: string;
  workOrderNo?: string;
  actionTaken?: string;
}

export interface EssPackItem {
  id: string;
  packCode: string;
  packName: string;
  clusterCode: string;
  essCode: string;
  subArrayCode?: string;
  subArrayName?: string;
  model: string;
  cellSpec: string;
  voltageV: number;
  maxTempC: number;
  minTempC: number;
  socPct: number;
  sohPct: number;
  deltaMv: number;
  status: 'NORMAL' | 'WARNING' | 'FAULT' | 'MAINTENANCE' | 'ECO_STANDBY';
  statusLabel: string;
  alarmCount: number;
  interruptionMinutes: number;
  note: string;
}

export interface EssEnclosure {
  essCode: string;
  essName: string;
  ratedPowerMw: number;
  ratedEnergyMwh: number;
  status: 'NORMAL' | 'WARNING' | 'FAULT' | 'MAINTENANCE' | 'ECO_STANDBY';
  statusLabel: string;
  clusterCount: number;
  packPerCluster: number;
  totalPackCount: number;
  faultPackCount: number;
  warningPackCount: number;
  normalPackCount: number;
  totalInterruptionMinutes: number;
  totalEcoOutageMinutes: number;
  clusters: PeriodDeviceStatus[];
}

export interface PeriodDeviceStatus {
  id: string;
  deviceCode: string;
  deviceName: string;
  deviceType: 'PCS_INVERTER' | 'BMS_CLUSTER' | 'EMS_HOST' | 'TRANSFORMER' | 'HVAC_COOLING';
  model: string;
  isKeyDevice: boolean;
  ratedPowerKw?: number;
  periodStatus: 'NORMAL' | 'WARNING' | 'FAULT' | 'MAINTENANCE' | 'ECO_STANDBY';
  periodStatusLabel: string;
  faultCountInPeriod: number;
  alarmCountInPeriod: number;
  totalInterruptionMinutesInPeriod: number;
  ecoOutageMinutesInPeriod: number; // ECO 外因停机时间 (分钟)
  ecoOutageReason?: string; // 外因停机原因
  availabilityContribution: number; // 0 ~ 100%
  latestConditionNotes: string;
  hasImpactedAvailability: boolean;
  // 子阵 → ESS → 簇 → PACK 层级信息（BMS_CLUSTER 及归属子阵的 PCS_INVERTER 包含）
  subArrayCode?: string;
  subArrayName?: string;
  essCode?: string;
  essName?: string;
  pairedClusterCode?: string;
  packs?: EssPackItem[];
}

export interface EquipmentAndAlarmsResult {
  devices: PeriodDeviceStatus[];
  alarms: AvailabilityAlarmItem[];
  stats: {
    totalDevices: number;
    normalDevices: number;
    warningDevices: number;
    faultDevices: number;
    maintenanceDevices: number;
    ecoDevices: number; // 处于外因停机设备数
    totalAlarms: number;
    criticalAlarms: number;
    majorAlarms: number;
    ecoExemptAlarms: number;
    totalInterruptionMinutes: number;
    totalEcoOutageMinutes: number; // 累计 ECO 外因停机时长 (分钟)
    slaCountedInterruptionMinutes: number;
  };
}

const DEFAULT_DEVICES: CoreDevice[] = [
  {
    id: 'dev-101',
    deviceCode: 'PCS-INV-01A',
    deviceName: '1.25MW 储能变流器 A组 (主)',
    deviceType: 'PCS_INVERTER',
    model: 'EN-PCS-1250-PRO',
    status: 'NORMAL',
    isKeyDevice: true,
    installedDate: '2024-05-12',
    ratedPowerKw: 1250
  },
  {
    id: 'dev-102',
    deviceCode: 'PCS-INV-01B',
    deviceName: '1.25MW 储能变流器 B组 (备)',
    deviceType: 'PCS_INVERTER',
    model: 'EN-PCS-1250-PRO',
    status: 'WARNING',
    isKeyDevice: true,
    installedDate: '2024-05-12',
    ratedPowerKw: 1250
  },
  {
    id: 'dev-103',
    deviceCode: 'EMS-CTRL-01',
    deviceName: 'EMS 能量管理主控单元',
    deviceType: 'EMS_HOST',
    model: 'EN-EMS-5000',
    status: 'NORMAL',
    isKeyDevice: true,
    installedDate: '2024-05-10'
  },
  {
    id: 'dev-104',
    deviceCode: 'BMS-RACK-01',
    deviceName: '磷酸铁锂高压电池簇 01号',
    deviceType: 'BMS_CLUSTER',
    model: 'CATL-LFP-280Ah',
    status: 'NORMAL',
    isKeyDevice: true,
    installedDate: '2024-05-15'
  },
  {
    id: 'dev-105',
    deviceCode: 'TR-MAIN-01',
    deviceName: '35kV 主升压变压器',
    deviceType: 'TRANSFORMER',
    model: 'S11-2500/35',
    status: 'NORMAL',
    isKeyDevice: true,
    installedDate: '2024-05-08',
    ratedPowerKw: 2500
  },
  {
    id: 'dev-106',
    deviceCode: 'HVAC-COOL-01',
    deviceName: '集装箱工业液冷温控机组',
    deviceType: 'HVAC_COOLING',
    model: 'EN-COLD-45KW',
    status: 'NORMAL',
    isKeyDevice: false,
    installedDate: '2024-05-10'
  },
  {
    id: 'dev-107',
    deviceCode: 'BMS-RACK-02',
    deviceName: '磷酸铁锂高压电池簇 02号',
    deviceType: 'BMS_CLUSTER',
    model: 'CATL-LFP-280Ah',
    status: 'NORMAL',
    isKeyDevice: true,
    installedDate: '2024-05-15'
  },
  {
    id: 'dev-108',
    deviceCode: 'BMS-RACK-03',
    deviceName: '磷酸铁锂高压电池簇 03号',
    deviceType: 'BMS_CLUSTER',
    model: 'CATL-LFP-280Ah',
    status: 'NORMAL',
    isKeyDevice: true,
    installedDate: '2024-05-15'
  },
  {
    id: 'dev-109',
    deviceCode: 'BMS-RACK-04',
    deviceName: '磷酸铁锂高压电池簇 04号',
    deviceType: 'BMS_CLUSTER',
    model: 'CATL-LFP-280Ah',
    status: 'NORMAL',
    isKeyDevice: true,
    installedDate: '2024-05-15'
  }
];

/**
 * Generates all availability-impacting alarms and period device statuses for a site across a given date range.
 */
export function getEquipmentAndAlarmsForPeriod(
  site: Site,
  startDateStr: string,
  endDateStr: string,
  workOrders: WorkOrder[] = []
): EquipmentAndAlarmsResult {
  const sDate = startDateStr.slice(0, 10);
  const eDate = endDateStr.slice(0, 10);

  // Helper to normalize datetime string to "YYYY-MM-DD HH:mm:ss"
  const normalizeDateTime = (dtStr: string, isEnd = false): string => {
    if (!dtStr) return isEnd ? '9999-12-31 23:59:59' : '0000-01-01 00:00:00';
    const trimmed = dtStr.trim();
    if (trimmed.length === 10) {
      return isEnd ? `${trimmed} 23:59:59` : `${trimmed} 00:00:00`;
    }
    if (trimmed.length === 16) {
      return isEnd ? `${trimmed}:59` : `${trimmed}:00`;
    }
    return trimmed;
  };

  const periodStartFull = normalizeDateTime(startDateStr, false);
  const periodEndFull = normalizeDateTime(endDateStr, true);

  // Check if an event or interval [eventStart, eventEnd] overlaps with [periodStartFull, periodEndFull]
  const isTimeOverlap = (eventStart?: string, eventEnd?: string) => {
    if (!eventStart) return false;
    const eStart = normalizeDateTime(eventStart, false);
    const eEnd = eventEnd ? normalizeDateTime(eventEnd, true) : eStart;
    return eStart <= periodEndFull && eEnd >= periodStartFull;
  };

  // Calculate actual overlapping minutes between an event and the requested period
  const calculateOverlapMinutes = (startStr: string, endStr: string | undefined, totalMins: number) => {
    if (!startStr) return 0;
    try {
      const eStart = new Date(normalizeDateTime(startStr, false).replace(' ', 'T')).getTime();
      const eEnd = endStr
        ? new Date(normalizeDateTime(endStr, true).replace(' ', 'T')).getTime()
        : eStart + totalMins * 60 * 1000;
      const pStart = new Date(periodStartFull.replace(' ', 'T')).getTime();
      const pEnd = new Date(periodEndFull.replace(' ', 'T')).getTime();

      const overlapStart = Math.max(eStart, pStart);
      const overlapEnd = Math.min(eEnd, pEnd);
      if (overlapEnd <= overlapStart) return 0;
      return Math.round((overlapEnd - overlapStart) / (60 * 1000));
    } catch {
      return totalMins;
    }
  };

  // 1. Gather all potential alarms from site's mergedFaults
  const alarmsList: AvailabilityAlarmItem[] = [];

  // Extract from mergedFaults
  (site.mergedFaults || []).forEach(f => {
    if (isTimeOverlap(f.startTime, f.endTime)) {
      // Look for alarms in rawEvents
      const rawAlarms = f.rawEvents?.filter(e => e.type === 'alarm') || [];
      if (rawAlarms.length > 0) {
        rawAlarms.forEach(ra => {
          if (isTimeOverlap(ra.timestamp, f.endTime)) {
            // Determine device from title or code
            let devCode = 'PCS-INV-01B';
            let devName = '1.25MW 储能变流器 B组 (备)';
            let devType: AvailabilityAlarmItem['deviceType'] = 'PCS_INVERTER';

            if (ra.title.includes('BMS') || f.title.includes('BMS')) {
              devCode = 'BMS-RACK-01';
              devName = '磷酸铁锂高压电池簇 01号';
              devType = 'BMS_CLUSTER';
            } else if (ra.title.includes('EMS') || f.title.includes('EMS')) {
              devCode = 'EMS-CTRL-01';
              devName = 'EMS 能量管理主控单元';
              devType = 'EMS_HOST';
            } else if (ra.title.includes('变压器') || ra.title.includes('TR')) {
              devCode = 'TR-MAIN-01';
              devName = '35kV 主升压变压器';
              devType = 'TRANSFORMER';
            } else if (ra.title.includes('温控') || ra.title.includes('液冷') || ra.title.includes('HVAC')) {
              devCode = 'HVAC-COOL-01';
              devName = '集装箱工业液冷温控机组';
              devType = 'HVAC_COOLING';
            }

            // Associated work order
            const linkedWo = workOrders.find(
              w => w.siteId === site.id && (w.createTime?.startsWith(ra.timestamp.slice(0, 10)) || w.orderNo?.includes('9921'))
            );

            const totalMins = f.durationMinutes || ra.durationMinutes || 60;
            const overlapMins = calculateOverlapMinutes(ra.timestamp || f.startTime, f.endTime, totalMins);

            alarmsList.push({
              id: `alm-${ra.id || f.id}`,
              code: ra.code || f.faultCode || 'ALM-PCS-3042',
              title: ra.title || f.title,
              severity: (ra.severity as any) || 'CRITICAL',
              deviceCode: devCode,
              deviceName: devName,
              deviceType: devType,
              triggerTime: ra.timestamp || f.startTime,
              clearTime: f.endTime,
              durationMinutes: overlapMins > 0 ? overlapMins : totalMins,
              equivalentInterruptionMinutes: overlapMins > 0 ? overlapMins : totalMins,
              availabilityImpactPercent: Number((((overlapMins > 0 ? overlapMins : totalMins)) / 14.4).toFixed(2)),
              isExempt: false,
              slaCounted: true,
              status: f.endTime && normalizeDateTime(f.endTime, true) <= periodEndFull ? 'RESOLVED' : 'ACTIVE',
              rootCause: f.rootCause || '散热风道堵塞引发热敏保护动作',
              solution: '清理风道积灰，更换进气初效滤网，升级热敏保护固件',
              workOrderNo: linkedWo?.orderNo || 'WO-20260815-9921',
              actionTaken: '运维人员到场检修，实施导热脂涂敷与带载复测通过'
            });
          }
        });
      } else {
        const totalMins = f.durationMinutes || 60;
        const overlapMins = calculateOverlapMinutes(f.startTime, f.endTime, totalMins);
        // Fallback: create alarm from fault directly
        alarmsList.push({
          id: `alm-${f.id}`,
          code: f.faultCode || 'ALM-PCS-FAULT',
          title: f.title,
          severity: 'CRITICAL',
          deviceCode: 'PCS-INV-01B',
          deviceName: '1.25MW 储能变流器 B组 (备)',
          deviceType: 'PCS_INVERTER',
          triggerTime: f.startTime,
          clearTime: f.endTime,
          durationMinutes: overlapMins > 0 ? overlapMins : totalMins,
          equivalentInterruptionMinutes: overlapMins > 0 ? overlapMins : totalMins,
          availabilityImpactPercent: Number((((overlapMins > 0 ? overlapMins : totalMins)) / 14.4).toFixed(2)),
          isExempt: false,
          slaCounted: true,
          status: f.endTime && normalizeDateTime(f.endTime, true) <= periodEndFull ? 'RESOLVED' : 'ACTIVE',
          rootCause: f.rootCause,
          solution: '工单已闭环并完成硬件与通信恢复',
          workOrderNo: 'WO-20260815-9921',
          actionTaken: '完成现场复查与并网联锁解除'
        });
      }
    }
  });

  // Extract from dailySnapshots for other days (e.g. 2026-08-04, 2026-08-11, 2026-08-22, 2026-08-27)
  (site.dailySnapshots || []).forEach(snap => {
    const snapStart = `${snap.date} 00:00:00`;
    const snapEnd = `${snap.date} 23:59:59`;
    if (isTimeOverlap(snapStart, snapEnd)) {
      // Check if this date is already covered by mergedFaults
      const alreadyCovered = alarmsList.some(a => a.triggerTime.startsWith(snap.date));
      if (!alreadyCovered) {
        if (snap.pcsInterruptionMins > 0) {
          if (snap.date === '2026-08-04') {
            const trig = `${snap.date} 14:20:12`;
            const clr = `${snap.date} 17:40:00`;
            if (isTimeOverlap(trig, clr)) {
              const dur = 200;
              const ov = calculateOverlapMinutes(trig, clr, dur);
              alarmsList.push({
                id: `alm-snap-${snap.date}-1`,
                code: 'ALM-BMS-2108',
                title: 'BMS 主控通信总线瞬时丢包超限降额告警',
                severity: 'MAJOR',
                deviceCode: 'BMS-RACK-01',
                deviceName: '磷酸铁锂高压电池簇 01号',
                deviceType: 'BMS_CLUSTER',
                triggerTime: trig,
                clearTime: clr,
                durationMinutes: ov > 0 ? ov : dur,
                equivalentInterruptionMinutes: ov > 0 ? ov : dur,
                availabilityImpactPercent: 13.89,
                isExempt: false,
                slaCounted: true,
                status: 'RESOLVED',
                rootCause: 'CAN 通信屏蔽层接地电位差导致瞬时丢包，触发防孤岛保护',
                solution: '重做通信屏蔽端子压接，加装磁环滤波器',
                workOrderNo: 'WO-20260804-8711',
                actionTaken: '更换双绞屏蔽通信线，复测丢包率降至 0.001%'
              });
            }
          } else if (snap.date === '2026-08-22') {
            const trig = `${snap.date} 11:15:30`;
            const clr = `${snap.date} 11:55:30`;
            if (isTimeOverlap(trig, clr)) {
              const dur = 40;
              const ov = calculateOverlapMinutes(trig, clr, dur);
              alarmsList.push({
                id: `alm-snap-${snap.date}-1`,
                code: 'ALM-PCS-1049',
                title: 'PCS 变流器并网交流接触器触头温升超限告警',
                severity: 'MAJOR',
                deviceCode: 'PCS-INV-01A',
                deviceName: '1.25MW 储能变流器 A组 (主)',
                deviceType: 'PCS_INVERTER',
                triggerTime: trig,
                clearTime: clr,
                durationMinutes: ov > 0 ? ov : dur,
                equivalentInterruptionMinutes: ov > 0 ? ov : dur,
                availabilityImpactPercent: 2.78,
                isExempt: false,
                slaCounted: true,
                status: 'RESOLVED',
                rootCause: '交流侧主接触器动静触头微弱氧化导致接触电阻增加',
                solution: '接触器触指研磨清洁，涂敷导电膏',
                workOrderNo: 'WO-20260822-4521',
                actionTaken: '紧固接触器接线端子，升载带电运行温升正常'
              });
            }
          } else if (snap.date === '2026-08-27') {
            const trig = `${snap.date} 08:30:00`;
            const clr = `${snap.date} 08:50:00`;
            if (isTimeOverlap(trig, clr)) {
              const dur = 20;
              const ov = calculateOverlapMinutes(trig, clr, dur);
              alarmsList.push({
                id: `alm-snap-${snap.date}-1`,
                code: 'ALM-HVAC-0412',
                title: '集装箱液冷温控节能ECO自适应待机降频',
                severity: 'MINOR',
                deviceCode: 'HVAC-COOL-01',
                deviceName: '集装箱工业液冷温控机组',
                deviceType: 'HVAC_COOLING',
                triggerTime: trig,
                clearTime: clr,
                durationMinutes: ov > 0 ? ov : dur,
                equivalentInterruptionMinutes: ov > 0 ? ov : dur,
                availabilityImpactPercent: 1.39,
                isExempt: false,
                isEcoExempt: true,
                ecoExemptReason: '符合调度协议 Clause 4.2 节能温控自适应启停免责条款',
                ecoExemptTime: `${snap.date} 09:05:00`,
                ecoExemptOperator: '运维专工·张强',
                slaCounted: false,
                status: 'RESOLVED',
                rootCause: '站内环境温度适宜，液冷机组根据节能优化策略自动进入ECO休眠轮换待机',
                solution: '仓温正常，待温升阈值触发自动切回全速冷却，无需消缺处理',
                workOrderNo: 'WO-20260827-1108',
                actionTaken: 'ECO 节能运行策略审核通过，依规标注免除考核扣减'
              });
            }
          } else {
            const trig = `${snap.date} 10:00:00`;
            const clr = `${snap.date} 11:00:00`;
            if (isTimeOverlap(trig, clr)) {
              const dur = snap.pcsInterruptionMins;
              const ov = calculateOverlapMinutes(trig, clr, dur);
              alarmsList.push({
                id: `alm-snap-${snap.date}-gen`,
                code: 'ALM-PCS-FAULT-GEN',
                title: 'PCS 系统短时停机与联锁重合闸',
                severity: 'MAJOR',
                deviceCode: 'PCS-INV-01B',
                deviceName: '1.25MW 储能变流器 B组 (备)',
                deviceType: 'PCS_INVERTER',
                triggerTime: trig,
                clearTime: clr,
                durationMinutes: ov > 0 ? ov : dur,
                equivalentInterruptionMinutes: ov > 0 ? ov : dur,
                availabilityImpactPercent: Number(((snap.pcsInterruptionMins / 1440) * 100).toFixed(2)),
                isExempt: false,
                slaCounted: true,
                status: 'RESOLVED',
                rootCause: '电网瞬态扰动引起变流器电压暂降保护动作',
                solution: '自检通过后重新并网',
                actionTaken: '自动恢复正常并网运行'
              });
            }
          }
        } else if (snap.plannedMaintenanceMins > 0) {
          const trig = `${snap.date} 02:00:00`;
          const clr = `${snap.date} 04:00:00`;
          if (isTimeOverlap(trig, clr)) {
            const dur = snap.plannedMaintenanceMins;
            const ov = calculateOverlapMinutes(trig, clr, dur);
            // Rule R2 Exempt planned maintenance
            alarmsList.push({
              id: `alm-maint-${snap.date}`,
              code: 'ALM-MAINT-R2',
              title: '计划性月度预防性定检维护 (Rule R2 免责)',
              severity: 'WARNING',
              deviceCode: 'TR-MAIN-01',
              deviceName: '35kV 主升压变压器',
              deviceType: 'TRANSFORMER',
              triggerTime: trig,
              clearTime: clr,
              durationMinutes: ov > 0 ? ov : dur,
              equivalentInterruptionMinutes: 0,
              availabilityImpactPercent: 0,
              isExempt: true,
              slaCounted: false,
              status: 'RESOLVED',
              rootCause: '合同约定的预防性定期试验与红外测温',
              solution: '完成断路器合分闸试验与绝缘油色谱化验',
              workOrderNo: 'WO-PLAN-20260811',
              actionTaken: '维保完成，系统按规范复归并网'
            });
          }
        }
      }
    }
  });

  // Historical yearly/monthly fallback alarms for long ranges (e.g. 2021 ~ 2025)
  const isHistoricalYear = (year: number) => {
    const yStr = `${year}`;
    return sDate <= `${yStr}-12-31` && eDate >= `${yStr}-01-01`;
  };

  if (isHistoricalYear(2025) && !alarmsList.some(a => a.triggerTime.startsWith('2025'))) {
    alarmsList.push({
      id: 'alm-hist-2025-1',
      code: 'ALM-PCS-2025-09',
      title: 'PCS 变流器电网电压高穿保护动作停机',
      severity: 'MAJOR',
      deviceCode: 'PCS-INV-01A',
      deviceName: '1.25MW 储能变流器 A组 (主)',
      deviceType: 'PCS_INVERTER',
      triggerTime: '2025-09-18 16:22:00',
      clearTime: '2025-09-18 18:02:00',
      durationMinutes: 100,
      equivalentInterruptionMinutes: 100,
      availabilityImpactPercent: 0.12,
      isExempt: false,
      slaCounted: true,
      status: 'RESOLVED',
      rootCause: '对端变电站投切电容器组引起电网过电压扰动',
      solution: '升级高低压穿越 (HVRT/LVRT) 固件参数自适应阈值',
      actionTaken: '完成电网适应性固件联调'
    });
    alarmsList.push({
      id: 'alm-hist-2025-2',
      code: 'ALM-BMS-2025-12',
      title: 'BMS 电池单体极柱低温预热保护联锁',
      severity: 'MINOR',
      deviceCode: 'BMS-RACK-01',
      deviceName: '磷酸铁锂高压电池簇 01号',
      deviceType: 'BMS_CLUSTER',
      triggerTime: '2025-12-08 04:10:00',
      clearTime: '2025-12-08 06:10:00',
      durationMinutes: 120,
      equivalentInterruptionMinutes: 60,
      availabilityImpactPercent: 0.08,
      isExempt: false,
      slaCounted: true,
      status: 'RESOLVED',
      rootCause: '冬季极寒气温导致电芯低于0℃充电闭锁',
      solution: '启动舱体集装箱 PTC 加热棒提升底仓进风温度',
      actionTaken: '热管理自适应算法升级，电芯温升至 12℃ 恢复'
    });
  }

  if (isHistoricalYear(2024) && !alarmsList.some(a => a.triggerTime.startsWith('2024'))) {
    alarmsList.push({
      id: 'alm-hist-2024-1',
      code: 'ALM-TR-2024-07',
      title: '35kV 主变重瓦斯联锁继电保护动作',
      severity: 'CRITICAL',
      deviceCode: 'TR-MAIN-01',
      deviceName: '35kV 主升压变压器',
      deviceType: 'TRANSFORMER',
      triggerTime: '2024-07-22 13:40:00',
      clearTime: '2024-07-22 16:40:00',
      durationMinutes: 180,
      equivalentInterruptionMinutes: 180,
      availabilityImpactPercent: 0.21,
      isExempt: false,
      slaCounted: true,
      status: 'RESOLVED',
      rootCause: '夏季雷暴雷电波侵入过电压，避雷器动作但波涌引起微气泡析出',
      solution: '取油化验微水与绝缘强度合格，重置瓦斯继电器气室',
      actionTaken: '加装二次防雷浪涌抑制器并试验通过'
    });
  }

  if (isHistoricalYear(2023) && !alarmsList.some(a => a.triggerTime.startsWith('2023'))) {
    alarmsList.push({
      id: 'alm-hist-2023-1',
      code: 'ALM-EMS-2023-04',
      title: 'EMS 站控机双机冗余心跳切换丢包超时',
      severity: 'MAJOR',
      deviceCode: 'EMS-CTRL-01',
      deviceName: 'EMS 能量管理主控单元',
      deviceType: 'EMS_HOST',
      triggerTime: '2023-04-14 09:30:00',
      clearTime: '2023-04-14 13:00:00',
      durationMinutes: 210,
      equivalentInterruptionMinutes: 105,
      availabilityImpactPercent: 0.15,
      isExempt: false,
      slaCounted: true,
      status: 'RESOLVED',
      rootCause: '双机以太网交换机光口收发光功率衰减超限',
      solution: '更换千兆多模光模块及跳线',
      actionTaken: '光衰恢复至 -14dBm，双机心跳热备正常'
    });
  }

  // Ensure typical periods have at least one ECO external cause outage alarm for presentation and auditing
  const hasEcoInList = alarmsList.some(a => a.isEcoExempt);
  if (!hasEcoInList) {
    const dayStr = sDate.substring(0, 10);
    const trig = `${dayStr} 10:15:00`;
    const clr = `${dayStr} 11:00:00`;
    if (isTimeOverlap(trig, clr)) {
      const dur = 45;
      const ov = calculateOverlapMinutes(trig, clr, dur);
      alarmsList.push({
        id: `alm-eco-${dayStr}`,
        code: 'ALM-ECO-GRID-01',
        title: '外部电网调度限电与负荷备用 (ECO外因停机时间)',
        severity: 'MAJOR',
        deviceCode: 'PCS-INV-01A',
        deviceName: '1.25MW 储能变流器 A组 (主)',
        deviceType: 'PCS_INVERTER',
        triggerTime: trig,
        clearTime: clr,
        durationMinutes: ov > 0 ? ov : dur,
        equivalentInterruptionMinutes: ov > 0 ? ov : dur,
        availabilityImpactPercent: 3.12,
        isExempt: true,
        isEcoExempt: true,
        ecoExemptReason: '外部电网调度限电/外网线路检修，依电网协议 Clause 5.3 核定为 ECO 外因停机时间，免除可用度扣减',
        ecoExemptTime: `${dayStr} 10:20:00`,
        ecoExemptOperator: '调度值班长·李维',
        slaCounted: false,
        status: 'RESOLVED',
        rootCause: '区域电网新能源消纳负荷低谷，电网调度中心下达机组ECO待命限电指令',
        solution: '受控进入ECO外因停机低功耗待机，保持通信与电网快切就绪',
        workOrderNo: `WO-ECO-${dayStr.replace(/-/g, '')}`,
        actionTaken: '调度令解除后机组秒级切回正常并网运行，SLA考核已依规免除可用度扣减'
      });
    }
  }

  // Sort alarms descending by triggerTime
  alarmsList.sort((a, b) => b.triggerTime.localeCompare(a.triggerTime));

  // 2. Build period device statuses
  const rawDevices = site.coreDevices && site.coreDevices.length > 0 ? [...site.coreDevices] : [...DEFAULT_DEVICES];
  DEFAULT_DEVICES.forEach(defDev => {
    if (!rawDevices.some(d => d.deviceCode === defDev.deviceCode)) {
      rawDevices.push(defDev);
    }
  });

  const devices: PeriodDeviceStatus[] = rawDevices.map(dev => {
    // Check alarms associated with this device
    const devAlarms = alarmsList.filter(
      a => a.deviceCode === dev.deviceCode || a.deviceName === dev.deviceName || a.deviceType === dev.deviceType
    );

    const faultAlarms = devAlarms.filter(a => a.severity === 'CRITICAL' && !a.isExempt);
    const warningAlarms = devAlarms.filter(a => (a.severity === 'MAJOR' || a.severity === 'WARNING') && !a.isEcoExempt);
    const maintAlarms = devAlarms.filter(a => a.isExempt && !a.isEcoExempt);
    const ecoAlarms = devAlarms.filter(a => a.isEcoExempt);

    const totalInterruptionMinutesInPeriod = devAlarms.reduce(
      (acc, cur) => acc + (cur.isExempt || cur.isEcoExempt ? 0 : cur.equivalentInterruptionMinutes),
      0
    );

    const ecoOutageMinutesInPeriod = ecoAlarms.reduce(
      (acc, cur) => acc + (cur.durationMinutes || cur.equivalentInterruptionMinutes || 0),
      0
    );
    const ecoOutageReason = ecoAlarms.length > 0 ? (ecoAlarms[0].ecoExemptReason || '外部电网调度限电 (ECO外因停机时间)') : undefined;

    let periodStatus: PeriodDeviceStatus['periodStatus'] = 'NORMAL';
    let periodStatusLabel = '正常运行';
    let conditionNotes = '设备运行工况指标在额定阈值内，通信正常';

    if (faultAlarms.length > 0) {
      periodStatus = 'FAULT';
      periodStatusLabel = '发生故障停运';
      conditionNotes = `期间发生 ${faultAlarms.length} 次停机故障 (累计中断 ${totalInterruptionMinutesInPeriod}分钟)，已处置闭环`;
    } else if (ecoAlarms.length > 0 && totalInterruptionMinutesInPeriod === 0) {
      periodStatus = 'ECO_STANDBY';
      periodStatusLabel = 'ECO 外因停机';
      conditionNotes = `受外部电网限电影响，处于 ECO 外因停机时间 (${ecoOutageMinutesInPeriod} 分钟)，SLA 考核已核免`;
    } else if (warningAlarms.length > 0) {
      periodStatus = 'WARNING';
      periodStatusLabel = '告警预警';
      conditionNotes = `期间触发 ${warningAlarms.length} 次运行预警，参数轻微波动，未造成持久脱网`;
    } else if (maintAlarms.length > 0) {
      periodStatus = 'MAINTENANCE';
      periodStatusLabel = '计划检修 (免责)';
      conditionNotes = '执行合同约定的预防性定期检修维护，不扣减考核可用度';
    }

    // Availability contribution for this device
    const availContribution = totalInterruptionMinutesInPeriod > 0
      ? Math.max(85, Number((100 - (totalInterruptionMinutesInPeriod / 60) * 0.4).toFixed(2)))
      : 100.0;

    const isCluster = dev.deviceType === 'BMS_CLUSTER';
    const essCode = isCluster ? 'ESS-BOX-01' : undefined;
    const essName = isCluster
      ? `1# 储能预制舱 (${site.capacityMw || 2.5}MW / ${((site.capacityMw || 2.5) * 2).toFixed(1)}MWh)`
      : undefined;

    const baseDevice: PeriodDeviceStatus = {
      id: dev.id,
      deviceCode: dev.deviceCode,
      deviceName: dev.deviceName,
      deviceType: dev.deviceType,
      model: dev.model || '通用工业型号',
      isKeyDevice: dev.isKeyDevice ?? true,
      ratedPowerKw: dev.ratedPowerKw,
      periodStatus,
      periodStatusLabel,
      faultCountInPeriod: faultAlarms.length,
      alarmCountInPeriod: devAlarms.length,
      totalInterruptionMinutesInPeriod,
      ecoOutageMinutesInPeriod,
      ecoOutageReason,
      availabilityContribution: availContribution,
      latestConditionNotes: conditionNotes,
      hasImpactedAvailability: totalInterruptionMinutesInPeriod > 0,
      essCode,
      essName
    };

    if (isCluster) {
      baseDevice.packs = generatePacksForCluster(baseDevice, essCode!);
    }

    return baseDevice;
  });

  // 3. Aggregate Stats
  const totalDevices = devices.length;
  const normalDevices = devices.filter(d => d.periodStatus === 'NORMAL').length;
  const warningDevices = devices.filter(d => d.periodStatus === 'WARNING').length;
  const faultDevices = devices.filter(d => d.periodStatus === 'FAULT').length;
  const maintenanceDevices = devices.filter(d => d.periodStatus === 'MAINTENANCE').length;
  const ecoDevices = devices.filter(d => d.periodStatus === 'ECO_STANDBY' || d.ecoOutageMinutesInPeriod > 0).length;

  const totalAlarms = alarmsList.length;
  const criticalAlarms = alarmsList.filter(a => a.severity === 'CRITICAL').length;
  const majorAlarms = alarmsList.filter(a => a.severity === 'MAJOR').length;
  const ecoExemptAlarms = alarmsList.filter(a => a.isEcoExempt).length;
  const totalInterruptionMinutes = alarmsList.reduce((sum, a) => sum + a.durationMinutes, 0);
  const totalEcoOutageMinutes = alarmsList.reduce((sum, a) => sum + (a.isEcoExempt ? a.durationMinutes : 0), 0);
  const slaCountedInterruptionMinutes = alarmsList.reduce(
    (sum, a) => sum + (a.slaCounted && !a.isExempt && !a.isEcoExempt ? a.equivalentInterruptionMinutes : 0),
    0
  );

  return {
    devices,
    alarms: alarmsList,
    stats: {
      totalDevices,
      normalDevices,
      warningDevices,
      faultDevices,
      maintenanceDevices,
      ecoDevices,
      totalAlarms,
      criticalAlarms,
      majorAlarms,
      ecoExemptAlarms,
      totalInterruptionMinutes,
      totalEcoOutageMinutes,
      slaCountedInterruptionMinutes
    }
  };
}

export interface DeviceFiveMinStatusPoint {
  index: number; // 0 ~ 287
  time: string; // "HH:mm"
  timestamp: string; // "YYYY-MM-DD HH:mm"
  status: 'NORMAL' | 'WARNING' | 'FAULT_TRIP' | 'WORKORDER_ACTIVE' | 'ECO_OUTAGE' | 'MAINTENANCE';
  statusLabel: string;
  availability: number; // 0 ~ 100%
  powerKw: number; // 实时运行功率 / 负荷 (kW)
  ratedPowerKw: number;
  interruptionMins: number; // 本5分钟槽等效可用度扣减 (分钟)
  cumulativeDeviceAvailability: number; // 当日截至当前时刻该设备累计可用度 (%)
  hasEventMarker: boolean;
  alarmCode?: string;
  alarmTitle?: string;
  workOrderNo?: string;
  ecoReason?: string;
}

function parseTimeToMins(timeStr: string): number {
  if (!timeStr) return 0;
  const part = timeStr.includes(' ') ? timeStr.split(' ')[1] : timeStr;
  const [h, m] = part.split(':').map(Number);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
}

function formatMinsToTime(totalMins: number): string {
  const m = Math.max(0, Math.min(1439, Math.floor(totalMins)));
  const hh = Math.floor(m / 60).toString().padStart(2, '0');
  const mm = (m % 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Generates 288 5-minute status points for a specific core device on a target date,
 * aligned with site availability dots, merged faults, ECO intervals, and work orders.
 */
export function generateDeviceFiveMinutePointsForDate(
  site: Site,
  device: PeriodDeviceStatus,
  date: string,
  alarms: AvailabilityAlarmItem[] = [],
  workOrders: WorkOrder[] = []
): DeviceFiveMinStatusPoint[] {
  const totalPoints = 288;
  const points: DeviceFiveMinStatusPoint[] = [];

  const ratedKw = device.ratedPowerKw || (device.deviceType === 'TRANSFORMER' ? 2500 : device.deviceType === 'HVAC_COOLING' ? 45 : device.deviceType === 'EMS_HOST' ? 15 : 1250);
  const snapshot = site.dailySnapshots?.find(s => s.date === date);

  // Filter alarms specifically linked to this device on this date
  const deviceDateAlarms = alarms.filter(a => {
    const matchesDevice =
      a.deviceCode === device.deviceCode ||
      a.deviceName === device.deviceName;
    if (!matchesDevice) return false;
    const tDate = a.triggerTime?.slice(0, 10);
    const cDate = a.clearTime?.slice(0, 10) || tDate;
    return tDate <= date && cDate >= date;
  });

  // Also check if site has mergedFaults on this date targeting this device
  const faultIntervals: {
    startMin: number;
    endMin: number;
    severity: AvailabilityAlarmItem['severity'];
    isEco: boolean;
    isExempt: boolean;
    code: string;
    title: string;
    workOrderNo?: string;
    ecoReason?: string;
    impactRatio: number;
  }[] = [];

  deviceDateAlarms.forEach(a => {
    const startMin = a.triggerTime?.startsWith(date) ? parseTimeToMins(a.triggerTime) : 0;
    const endMin = a.clearTime?.startsWith(date)
      ? Math.max(startMin + 5, parseTimeToMins(a.clearTime))
      : Math.min(1440, startMin + (a.durationMinutes || 30));

    faultIntervals.push({
      startMin,
      endMin,
      severity: a.severity,
      isEco: Boolean(a.isEcoExempt),
      isExempt: Boolean(a.isExempt),
      code: a.code,
      title: a.title,
      workOrderNo: a.workOrderNo,
      ecoReason: a.ecoExemptReason,
      impactRatio: a.severity === 'CRITICAL' ? 1 : a.severity === 'MAJOR' ? 0.6 : 0.25
    });
  });

  // If device is in FAULT/WARNING/ECO in current period but date-specific alarms array wasn't passed or empty for that exact day
  if (faultIntervals.length === 0 && (site.mergedFaults || []).length > 0) {
    (site.mergedFaults || []).forEach(f => {
      if (f.startTime?.startsWith(date) || f.endTime?.startsWith(date)) {
        const titleLower = f.title.toLowerCase();
        const matchesThisDevice =
          (device.deviceCode === 'PCS-INV-01B' && (titleLower.includes('pcs') || titleLower.includes('01b'))) ||
          (device.deviceCode === 'BMS-RACK-01' && titleLower.includes('bms')) ||
          (device.deviceCode === 'EMS-CTRL-01' && titleLower.includes('ems')) ||
          (device.deviceCode === 'TR-MAIN-01' && (titleLower.includes('tr') || titleLower.includes('变')));
        if (matchesThisDevice) {
          const sMin = f.startTime?.startsWith(date) ? parseTimeToMins(f.startTime) : 0;
          const eMin = f.endTime?.startsWith(date) ? parseTimeToMins(f.endTime) : 1440;
          faultIntervals.push({
            startMin: sMin,
            endMin: Math.max(sMin + 5, eMin),
            severity: 'CRITICAL',
            isEco: false,
            isExempt: false,
            code: f.faultCode,
            title: f.title,
            impactRatio: 1
          });
        }
      }
    });
  }

  // Site-wide planned maintenance window (Rule R2 exempt)
  const maintIntervals: { startMin: number; endMin: number }[] = [];
  if (snapshot && snapshot.plannedMaintenanceMins > 0) {
    maintIntervals.push({ startMin: 120, endMin: 120 + snapshot.plannedMaintenanceMins });
  }

  // Site-wide ECO dispatch window (aligned with availabilityTimelineGenerator.ts)
  const dayNum = parseInt(date.split('-')[2] || '15', 10);
  const defaultEcoStart = dayNum % 2 === 0 ? 870 : 615; // 14:30 or 10:15
  const defaultEcoEnd = defaultEcoStart + 45;
  const hasExplicitEco = faultIntervals.some(fi => fi.isEco);

  // Active work orders for this date
  const orderIntervals = workOrders
    .filter(w => (w.siteId === site.id || w.siteName === site.siteName) && (w.createTime?.startsWith(date) || w.solutionTime?.startsWith(date)))
    .map(w => {
      const sMin = w.createTime?.startsWith(date) ? parseTimeToMins(w.createTime) : 0;
      const eMin = w.solutionTime?.startsWith(date) ? parseTimeToMins(w.solutionTime) : Math.min(1440, sMin + 330);
      return { startMin: sMin, endMin: eMin, orderNo: w.orderNo };
    });

  // Seeded pseudo-random fluctuation based on deviceCode for realistic telemetry curve
  const deviceSeed = device.deviceCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  let accumulatedInterruptionMins = 0;

  for (let i = 0; i < totalPoints; i++) {
    const pointMin = i * 5;
    const nextMin = (i + 1) * 5;
    const timeStr = formatMinsToTime(pointMin);
    const timestampStr = `${date} ${timeStr}`;

    const isMaint = maintIntervals.some(r => pointMin >= r.startMin && pointMin < r.endMin);
    const activeEvent = faultIntervals.find(r => pointMin >= r.startMin && pointMin < r.endMin);
    const isSiteEco =
      !hasExplicitEco &&
      (device.deviceType === 'PCS_INVERTER' || device.deviceType === 'TRANSFORMER' || device.ecoOutageMinutesInPeriod > 0) &&
      pointMin >= defaultEcoStart &&
      pointMin < defaultEcoEnd;

    const activeOrder = orderIntervals.find(r => pointMin >= r.startMin && pointMin < r.endMin);

    // Base realistic load curve (charging valley 01-06, morning discharge 08-12, solar/valley soak 12-15, evening peak 18-22)
    const hour = pointMin / 60;
    let loadFactor = 0.45;
    if (hour >= 1 && hour < 6) loadFactor = 0.82; // 谷充
    else if (hour >= 8 && hour < 12) loadFactor = 0.88; // 早峰放
    else if (hour >= 12 && hour < 15) loadFactor = 0.55; // 午间平谷
    else if (hour >= 18 && hour < 22) loadFactor = 0.94; // 晚尖峰放
    const jitter = Math.sin((i + deviceSeed) * 0.35) * 0.06;
    const nominalPowerKw = Math.max(0, Math.round(ratedKw * Math.min(1, Math.max(0.15, loadFactor + jitter))));

    let status: DeviceFiveMinStatusPoint['status'] = 'NORMAL';
    let statusLabel = '正常运行';
    let availability = 100;
    let powerKw = nominalPowerKw;
    let interruptionMins = 0;
    let alarmCode: string | undefined;
    let alarmTitle: string | undefined;
    let workOrderNo: string | undefined;
    let ecoReason: string | undefined;
    let hasEventMarker = false;

    if (isMaint) {
      status = 'MAINTENANCE';
      statusLabel = '计划检修 (免责)';
      availability = 100;
      powerKw = 0;
      interruptionMins = 0;
      alarmCode = 'MAINT-PLAN';
      alarmTitle = '计划性月度预防性定检维护';
      hasEventMarker = pointMin === maintIntervals[0].startMin;
    } else if (activeEvent?.isEco || isSiteEco) {
      status = 'ECO_OUTAGE';
      statusLabel = 'ECO外因停机 (免责)';
      availability = 100;
      powerKw = 0;
      interruptionMins = 0;
      alarmCode = activeEvent?.code || 'ALM-ECO-GRID-01';
      alarmTitle = activeEvent?.title || '电网调度备用/外部线路限电 (ECO外因停机)';
      ecoReason = activeEvent?.ecoReason || '外部电网调度限电停机，依据 SLA 条款核免可用度扣减';
      hasEventMarker = activeEvent ? Math.abs(pointMin - activeEvent.startMin) < 5 : pointMin === defaultEcoStart;
    } else if (activeEvent && !activeEvent.isExempt) {
      hasEventMarker = Math.abs(pointMin - activeEvent.startMin) < 5;
      alarmCode = activeEvent.code;
      alarmTitle = activeEvent.title;
      workOrderNo = activeEvent.workOrderNo || activeOrder?.orderNo;

      if (activeEvent.severity === 'CRITICAL') {
        if (activeOrder) {
          status = 'WORKORDER_ACTIVE';
          statusLabel = '故障排查中';
        } else {
          status = 'FAULT_TRIP';
          statusLabel = '故障停运';
        }
        availability = 0;
        powerKw = 0;
        interruptionMins = 5;
      } else {
        // MAJOR / WARNING: derated operation or warning state
        status = 'WARNING';
        statusLabel = '告警预警/降额';
        availability = Number(((1 - activeEvent.impactRatio) * 100).toFixed(1));
        powerKw = Math.round(nominalPowerKw * (1 - activeEvent.impactRatio));
        interruptionMins = Number((5 * activeEvent.impactRatio).toFixed(2));
      }
      accumulatedInterruptionMins += interruptionMins;
    } else if (device.periodStatus === 'WARNING' && pointMin >= 540 && pointMin < 570 && faultIntervals.length === 0) {
      // Subtle synthetic warning window for warning-flagged devices if no explicit timestamped alarm fell on this date
      status = 'WARNING';
      statusLabel = '告警预警';
      availability = 85;
      powerKw = Math.round(nominalPowerKw * 0.85);
      interruptionMins = 0.75;
      alarmCode = `WARN-${device.deviceCode}`;
      alarmTitle = '设备运行工况温升/参数短时预警';
      hasEventMarker = pointMin === 540;
      accumulatedInterruptionMins += interruptionMins;
    }

    const cumulativeDeviceAvailability = Number(
      Math.max(0, Math.min(100, ((nextMin - accumulatedInterruptionMins) / nextMin) * 100)).toFixed(2)
    );

    points.push({
      index: i,
      time: timeStr,
      timestamp: timestampStr,
      status,
      statusLabel,
      availability,
      powerKw,
      ratedPowerKw: ratedKw,
      interruptionMins,
      cumulativeDeviceAvailability,
      hasEventMarker,
      alarmCode,
      alarmTitle,
      workOrderNo,
      ecoReason
    });
  }

  return points;
}

/**
 * Generate 8 realistic LFP PACK modules for a given BMS cluster (1P52S 280Ah).
 * Fault/Warning states from the cluster roll down to representative PACK modules.
 */
export function generatePacksForCluster(
  cluster: PeriodDeviceStatus,
  essCode = 'ESS-BOX-01'
): EssPackItem[] {
  const packCount = 8;
  const seed = cluster.deviceCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const packs: EssPackItem[] = [];

  for (let i = 1; i <= packCount; i++) {
    const pad = String(i).padStart(2, '0');
    const packCode = `${cluster.deviceCode}-P${pad}`;
    const packName = `${pad}# 电池 PACK 模组`;

    let status: EssPackItem['status'] = 'NORMAL';
    let statusLabel = '正常运行';
    let alarmCount = 0;
    let interruptionMinutes = 0;
    let maxTempC = Number((27.5 + ((seed + i * 3) % 45) * 0.1).toFixed(1));
    let minTempC = Number((maxTempC - 1.6 - ((seed + i) % 10) * 0.1).toFixed(1));
    let voltageV = Number((166.2 + ((seed + i * 7) % 14) * 0.1).toFixed(1));
    let socPct = Math.round(74 + ((seed + i * 5) % 18));
    let sohPct = Number((98.8 - ((seed + i) % 9) * 0.1).toFixed(1));
    let deltaMv = 12 + ((seed + i * 3) % 14);
    let note = '电芯压差与温升均处于正常范围，BMS 均衡控制正常。';

    if (cluster.periodStatus === 'FAULT') {
      if (i === 3) {
        status = 'FAULT';
        statusLabel = '故障停运';
        alarmCount = Math.max(1, cluster.alarmCountInPeriod);
        interruptionMinutes = cluster.totalInterruptionMinutesInPeriod || 35;
        maxTempC = 49.6;
        minTempC = 34.2;
        voltageV = 158.4;
        deltaMv = 148;
        sohPct = 96.4;
        note = '单体电压压差过大叠加电芯温度越限保护跳闸，触发整簇隔离停运。';
      } else if (i === 5 && cluster.alarmCountInPeriod > 1) {
        status = 'WARNING';
        statusLabel = '告警预警';
        alarmCount = 1;
        maxTempC = 41.2;
        deltaMv = 62;
        note = '邻近模组温度偏高，已启动液冷高档强化散热。';
      }
    } else if (cluster.periodStatus === 'WARNING') {
      if (i === 2) {
        status = 'WARNING';
        statusLabel = '告警预警';
        alarmCount = Math.max(1, cluster.alarmCountInPeriod);
        maxTempC = 40.8;
        deltaMv = 58;
        note = 'PACK 最高电芯温升触发一级预警，建议复核液冷流量阀。';
      }
    } else if (cluster.periodStatus === 'ECO_STANDBY') {
      status = 'ECO_STANDBY';
      statusLabel = 'ECO待机';
      note = '随整舱进入电网调度 ECO 外因待机状态（SLA 免责）。';
    } else if (cluster.periodStatus === 'MAINTENANCE') {
      status = 'MAINTENANCE';
      statusLabel = '计划检修';
      note = '随整簇处于计划性预防定检维护状态。';
    }

    packs.push({
      id: `${cluster.id}-p${pad}`,
      packCode,
      packName,
      clusterCode: cluster.deviceCode,
      essCode,
      model: 'LFP-280Ah-1P52S',
      cellSpec: '280Ah 磷酸铁锂 · 1P52S',
      voltageV,
      maxTempC,
      minTempC,
      socPct,
      sohPct,
      deltaMv,
      status,
      statusLabel,
      alarmCount,
      interruptionMinutes,
      note
    });
  }

  return packs;
}

/**
 * Build the authentic physical storage hierarchy: 1 ESS enclosure -> multiple Clusters -> multiple PACKs per Cluster.
 */
export function buildEssHierarchy(site: Site, devices: PeriodDeviceStatus[]): EssEnclosure {
  const essCode = 'ESS-BOX-01';
  const ratedPowerMw = Number((site.capacityMw || 2.5).toFixed(2));
  const ratedEnergyMwh = Number((ratedPowerMw * 2).toFixed(1));
  const essName = `1# 储能预制舱 (${ratedPowerMw}MW / ${ratedEnergyMwh}MWh)`;

  const existingClusters = devices.filter(d => d.deviceType === 'BMS_CLUSTER');
  const clusters: PeriodDeviceStatus[] = existingClusters.map(c => ({
    ...c,
    essCode: c.essCode || essCode,
    essName: c.essName || essName,
    packs: c.packs && c.packs.length > 0 ? c.packs : generatePacksForCluster(c, essCode)
  }));

  // Ensure standard 4-cluster ESS layout when raw mock list has fewer clusters
  for (let i = clusters.length + 1; i <= 4; i++) {
    const pad = String(i).padStart(2, '0');
    const stub: PeriodDeviceStatus = {
      id: `bms-ess-${pad}`,
      deviceCode: `BMS-RACK-${pad}`,
      deviceName: `${pad}# 电池簇`,
      deviceType: 'BMS_CLUSTER',
      model: 'CATL-LFP-280Ah',
      isKeyDevice: true,
      periodStatus: 'NORMAL',
      periodStatusLabel: '正常运行',
      faultCountInPeriod: 0,
      alarmCountInPeriod: 0,
      totalInterruptionMinutesInPeriod: 0,
      ecoOutageMinutesInPeriod: 0,
      availabilityContribution: 100,
      latestConditionNotes: '簇级总压、单体压差及温升正常',
      hasImpactedAvailability: false,
      essCode,
      essName
    };
    stub.packs = generatePacksForCluster(stub, essCode);
    clusters.push(stub);
  }

  let faultPackCount = 0;
  let warningPackCount = 0;
  let normalPackCount = 0;
  let totalInterruptionMinutes = 0;
  let totalEcoOutageMinutes = 0;
  let hasFault = false;
  let hasWarning = false;
  let hasEco = false;
  let hasMaint = false;

  clusters.forEach(c => {
    totalInterruptionMinutes += c.totalInterruptionMinutesInPeriod || 0;
    totalEcoOutageMinutes += c.ecoOutageMinutesInPeriod || 0;
    if (c.periodStatus === 'FAULT') hasFault = true;
    else if (c.periodStatus === 'WARNING') hasWarning = true;
    else if (c.periodStatus === 'ECO_STANDBY') hasEco = true;
    else if (c.periodStatus === 'MAINTENANCE') hasMaint = true;

    (c.packs || []).forEach(p => {
      if (p.status === 'FAULT') faultPackCount++;
      else if (p.status === 'WARNING') warningPackCount++;
      else normalPackCount++;
    });
  });

  const status: EssEnclosure['status'] = hasFault
    ? 'FAULT'
    : hasWarning
    ? 'WARNING'
    : hasEco
    ? 'ECO_STANDBY'
    : hasMaint
    ? 'MAINTENANCE'
    : 'NORMAL';

  const statusLabel =
    status === 'FAULT'
      ? '故障停运'
      : status === 'WARNING'
      ? '告警预警'
      : status === 'ECO_STANDBY'
      ? 'ECO外因停机'
      : status === 'MAINTENANCE'
      ? '计划检修'
      : '正常运行';

  const packPerCluster = clusters[0]?.packs?.length || 8;

  return {
    essCode,
    essName,
    ratedPowerMw,
    ratedEnergyMwh,
    status,
    statusLabel,
    clusterCount: clusters.length,
    packPerCluster,
    totalPackCount: clusters.reduce((acc, c) => acc + (c.packs?.length || 0), 0),
    faultPackCount,
    warningPackCount,
    normalPackCount,
    totalInterruptionMinutes,
    totalEcoOutageMinutes,
    clusters
  };
}

/**
 * Build the authentic 2 Sub-arrays × 4 ESS containers × 2 BMS clusters × 8 PACK modules hierarchy.
 * Real BMS-RACK-01..04 clusters from `devices` preserve their exact codes, statuses, and alarm links
 * inside ARR-01 (ESS-01-01..01-04).
 */
export function buildTwoSubArrayBmsHierarchy(
  site: Site,
  devices: PeriodDeviceStatus[]
): PeriodDeviceStatus[] {
  const existingClusters = devices.filter(d => d.deviceType === 'BMS_CLUSTER');
  const result: PeriodDeviceStatus[] = [];

  for (let arrIdx = 1; arrIdx <= 2; arrIdx++) {
    const arrPad = String(arrIdx).padStart(2, '0');
    const subArrayCode = `ARR-${arrPad}`;
    const subArrayName = `${arrIdx}# 子阵`;

    for (let essIdx = 1; essIdx <= 4; essIdx++) {
      const essPad = String(essIdx).padStart(2, '0');
      const essCode = `ESS-${arrPad}-${essPad}`;
      const essName = `${arrIdx}#-${essIdx}# 储能舱`;
      const globalEssIndex = (arrIdx - 1) * 4 + (essIdx - 1); // 0..7

      // Slot 1 (primary cluster): reuse real site BMS cluster if available (preserves real fault/alarm linkage)
      const realCluster = existingClusters[globalEssIndex];
      const c1: PeriodDeviceStatus = realCluster
        ? {
            ...realCluster,
            subArrayCode,
            subArrayName,
            essCode,
            essName
          }
        : {
            id: `bms-${arrPad}-${essPad}-c01`,
            deviceCode: `${essCode}-C01`,
            deviceName: `${arrIdx}#-${essIdx}# 主电池簇 (C01)`,
            deviceType: 'BMS_CLUSTER',
            model: 'CATL-LFP-280Ah',
            isKeyDevice: true,
            ratedPowerKw: Math.round(((site.capacityMw || 2.5) * 1000) / 16),
            periodStatus: 'NORMAL',
            periodStatusLabel: '正常运行',
            faultCountInPeriod: 0,
            alarmCountInPeriod: 0,
            totalInterruptionMinutesInPeriod: 0,
            ecoOutageMinutesInPeriod: 0,
            availabilityContribution: 100,
            latestConditionNotes: `${subArrayName} ${essCode} 主簇电压、温升及压差正常。`,
            hasImpactedAvailability: false,
            subArrayCode,
            subArrayName,
            essCode,
            essName
          };
      c1.packs = generatePacksForCluster(c1, essCode).map(p => ({
        ...p,
        subArrayCode,
        subArrayName
      }));
      result.push(c1);

      // Slot 2 (companion cluster): healthy secondary rack inside the same ESS container
      const c2Code = `${essCode}-C02`;
      const c2: PeriodDeviceStatus = {
        id: `bms-${arrPad}-${essPad}-c02`,
        deviceCode: c2Code,
        deviceName: `${arrIdx}#-${essIdx}# 备电池簇 (C02)`,
        deviceType: 'BMS_CLUSTER',
        model: 'CATL-LFP-280Ah',
        isKeyDevice: true,
        ratedPowerKw: Math.round(((site.capacityMw || 2.5) * 1000) / 16),
        periodStatus: 'NORMAL',
        periodStatusLabel: '正常运行',
        faultCountInPeriod: 0,
        alarmCountInPeriod: 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: `${subArrayName} ${essCode} 备簇电芯均衡良好，运行稳定。`,
        hasImpactedAvailability: false,
        subArrayCode,
        subArrayName,
        essCode,
        essName
      };
      c2.packs = generatePacksForCluster(c2, essCode).map(p => ({
        ...p,
        subArrayCode,
        subArrayName
      }));
      result.push(c2);
    }
  }

  return result;
}

/**
 * Build the 2:1 PCS-to-Cluster hierarchy under each Sub-array:
 * Each Sub-array has 4 ESS × 2 Clusters = 8 Clusters → 16 PCS inverters (32 total across 2 Sub-arrays).
 * Reuses existing real PCS devices from `devices` in the first slots of ARR-01 to preserve real faults/alarms/ECO.
 */
export function buildTwoSubArrayPcsHierarchy(
  site: Site,
  devices: PeriodDeviceStatus[],
  bmsRacks: PeriodDeviceStatus[]
): PeriodDeviceStatus[] {
  const existingPcs = devices.filter(d => d.deviceType === 'PCS_INVERTER');
  const result: PeriodDeviceStatus[] = [];

  bmsRacks.forEach((cluster, cIdx) => {
    const subArrayCode = cluster.subArrayCode || 'ARR-01';
    const subArrayName = cluster.subArrayName || '1# 子阵';
    const essCode = cluster.essCode || 'ESS-01-01';
    const essName = cluster.essName || essCode;
    const arrNum = subArrayCode.replace('ARR-', '');
    const slotBase = cIdx * 2;
    const perPcsKw = Math.max(
      125,
      Math.round(((site.capacityMw || 2.5) * 1000) / Math.max(1, bmsRacks.length * 2))
    );

    (['A', 'B'] as const).forEach((branch, bIdx) => {
      const realPcs = existingPcs[slotBase + bIdx];
      if (realPcs) {
        result.push({
          ...realPcs,
          subArrayCode,
          subArrayName,
          essCode,
          essName,
          pairedClusterCode: cluster.deviceCode
        });
      } else {
        const localIdx = (cIdx % 8) + 1;
        const localPad = String(localIdx).padStart(2, '0');
        const pcsCode = `PCS-${arrNum}-${localPad}${branch}`;
        result.push({
          id: `pcs-${arrNum}-${localPad}${branch.toLowerCase()}`,
          deviceCode: pcsCode,
          deviceName: `${subArrayName} ${essCode} 变流器 ${localPad}${branch}`,
          deviceType: 'PCS_INVERTER',
          model: 'SUN2000-200KTL-ESS',
          isKeyDevice: true,
          ratedPowerKw: perPcsKw,
          periodStatus: 'NORMAL',
          periodStatusLabel: '正常运行',
          faultCountInPeriod: 0,
          alarmCountInPeriod: 0,
          totalInterruptionMinutesInPeriod: 0,
          ecoOutageMinutesInPeriod: 0,
          availabilityContribution: 100,
          latestConditionNotes: `归属 ${subArrayName} · 与 ${cluster.deviceCode} 按 2:1 配比协同运行，逆变及并网状态正常。`,
          hasImpactedAvailability: false,
          subArrayCode,
          subArrayName,
          essCode,
          essName,
          pairedClusterCode: cluster.deviceCode
        });
      }
    });
  });

  return result;
}

/**
 * Convert an individual EssPackItem into a PACK-scoped PeriodDeviceStatus
 * so floating drawers & 5-minute curves display authentic PACK-level metrics
 * rather than leaking the parent BMS cluster's data.
 */
export function buildPackAsDeviceStatus(
  pack: EssPackItem,
  parentCluster: PeriodDeviceStatus
): PeriodDeviceStatus {
  const isFault = pack.status === 'FAULT';
  const isWarn = pack.status === 'WARNING';
  const isEco = pack.status === 'ECO_STANDBY';

  const interruptionMins = pack.interruptionMinutes || 0;
  // Daily availability base (1440 min) for individual PACK representation
  const availPct = isFault
    ? Number(Math.max(0, 100 - (interruptionMins / 1440) * 100).toFixed(2))
    : isWarn
    ? Number(Math.max(95, 99.85 - (pack.alarmCount || 1) * 0.05).toFixed(2))
    : 100;

  return {
    id: pack.id,
    deviceCode: pack.packCode,
    deviceName: `${pack.packName} (${pack.cellSpec})`,
    deviceType: 'BMS_CLUSTER',
    model: pack.model,
    isKeyDevice: true,
    ratedPowerKw: Math.max(15, Math.round((parentCluster.ratedPowerKw || 320) / 8)),
    periodStatus: pack.status,
    periodStatusLabel: pack.statusLabel,
    faultCountInPeriod: isFault ? 1 : 0,
    alarmCountInPeriod: pack.alarmCount || 0,
    totalInterruptionMinutesInPeriod: isFault ? interruptionMins : 0,
    ecoOutageMinutesInPeriod: isEco ? parentCluster.ecoOutageMinutesInPeriod || 0 : 0,
    ecoOutageReason: isEco ? parentCluster.ecoOutageReason : undefined,
    availabilityContribution: availPct,
    latestConditionNotes: `${pack.note}（实时采样：${pack.voltageV}V · ${pack.minTempC}~${pack.maxTempC}°C · 压差 ${pack.deltaMv}mV · SOC ${pack.socPct}% / SOH ${pack.sohPct}%）`,
    hasImpactedAvailability: isFault || isWarn,
    subArrayCode: pack.subArrayCode || parentCluster.subArrayCode,
    subArrayName: pack.subArrayName || parentCluster.subArrayName,
    essCode: pack.essCode || parentCluster.essCode,
    essName: parentCluster.essName
  };
}

/**
 * Filter / adapt alarms specifically to a selected PACK module so healthy PACKs
 * never display fault alarms belonging to sibling PACKs in the same cluster.
 */
export function buildPackScopedAlarms(
  pack: EssPackItem,
  parentCluster: PeriodDeviceStatus,
  allAlarms: AvailabilityAlarmItem[]
): AvailabilityAlarmItem[] {
  if (pack.status === 'NORMAL' || pack.status === 'MAINTENANCE') {
    return [];
  }
  const clusterAlarms = allAlarms.filter(
    a =>
      a.deviceCode === parentCluster.deviceCode ||
      a.deviceName === parentCluster.deviceName
  );
  if (clusterAlarms.length > 0) {
    return clusterAlarms.map((a, idx) => ({
      ...a,
      id: `${a.id}-${pack.packCode}-${idx}`,
      deviceCode: pack.packCode,
      deviceName: `${pack.packCode} ${pack.packName}`,
      durationMinutes: pack.interruptionMinutes || a.durationMinutes,
      equivalentInterruptionMinutes:
        pack.status === 'FAULT'
          ? pack.interruptionMinutes || a.equivalentInterruptionMinutes
          : 0,
      title:
        pack.status === 'FAULT'
          ? `[${pack.packCode}] 单体压差/电芯温升越限跳闸 (${a.title})`
          : `[${pack.packCode}] 模组温度一级预警 (${a.title})`
    }));
  }

  return [];
}

const GROUP_STATUS_RANK: Record<PeriodDeviceStatus['periodStatus'], number> = {
  NORMAL: 0,
  MAINTENANCE: 1,
  ECO_STANDBY: 2,
  WARNING: 3,
  FAULT: 4
};

function aggregateGroupStatus(
  clusters: PeriodDeviceStatus[]
): {
  worstStatus: PeriodDeviceStatus['periodStatus'];
  worstLabel: string;
  faultCount: number;
  alarmCount: number;
  slaMins: number;
  ecoMins: number;
  ratedPowerKw: number;
  availPct: number;
} {
  let worstStatus: PeriodDeviceStatus['periodStatus'] = 'NORMAL';
  let worstLabel = '正常运行';
  let faultCount = 0;
  let alarmCount = 0;
  let slaMins = 0;
  let ecoMins = 0;
  let ratedPowerKw = 0;
  let availSum = 0;

  clusters.forEach(c => {
    if (GROUP_STATUS_RANK[c.periodStatus] > GROUP_STATUS_RANK[worstStatus]) {
      worstStatus = c.periodStatus;
      worstLabel = c.periodStatusLabel;
    }
    faultCount += c.faultCountInPeriod || 0;
    alarmCount += c.alarmCountInPeriod || 0;
    slaMins += c.totalInterruptionMinutesInPeriod || 0;
    ecoMins += c.ecoOutageMinutesInPeriod || 0;
    ratedPowerKw += c.ratedPowerKw || 0;
    availSum += c.availabilityContribution ?? 100;
  });

  const availPct =
    clusters.length > 0 ? Number((availSum / clusters.length).toFixed(2)) : 100;

  return {
    worstStatus,
    worstLabel,
    faultCount,
    alarmCount,
    slaMins,
    ecoMins,
    ratedPowerKw,
    availPct
  };
}

/**
 * Aggregate a Sub-array (ARR-01 / ARR-02) into a PeriodDeviceStatus
 * so the Asset Directory Tree displays Sub-array level availability, curves, and alarms.
 */
export function buildSubArrayAsDeviceStatus(
  subArrayCode: string,
  subArrayName: string,
  clusters: PeriodDeviceStatus[],
  essCount: number,
  packCount: number,
  faultPackCount: number,
  warnPackCount: number,
  pcsUnits: PeriodDeviceStatus[] = []
): PeriodDeviceStatus {
  const agg = aggregateGroupStatus([...clusters, ...pcsUnits]);
  const pcsFaultCount = pcsUnits.filter(p => p.periodStatus === 'FAULT').length;
  const pcsWarnCount = pcsUnits.filter(p => p.periodStatus === 'WARNING').length;
  const pcsText = pcsUnits.length > 0 ? ` / ${pcsUnits.length} 台 PCS (2:1)` : '';
  const pcsIssueText =
    pcsFaultCount > 0 || pcsWarnCount > 0
      ? `，PCS 故障 ${pcsFaultCount} 台 / 预警 ${pcsWarnCount} 台`
      : '';
  const notes =
    agg.worstStatus === 'FAULT'
      ? `${subArrayName}下辖 ${essCount} 个储能舱 / ${clusters.length} 个电池簇${pcsText} / ${packCount} 个 PACK，其中 ${faultPackCount} 个故障模组、${warnPackCount} 个预警模组${pcsIssueText}，累计 SLA 停机 ${agg.slaMins} 分钟。`
      : agg.worstStatus === 'WARNING'
      ? `${subArrayName}下辖 ${essCount} 个储能舱 / ${clusters.length} 个电池簇${pcsText} / ${packCount} 个 PACK，当前存在 ${warnPackCount} 个预警模组${pcsIssueText}，整体运行可控。`
      : agg.worstStatus === 'ECO_STANDBY'
      ? `${subArrayName}受外部电网限电影响处于 ECO 外因待机（${agg.ecoMins} 分钟，已免责核减）。`
      : `${subArrayName}下辖 ${essCount} 个储能舱 / ${clusters.length} 个电池簇${pcsText} / ${packCount} 个 PACK，全量运行正常。`;

  return {
    id: `subarray-${subArrayCode}`,
    deviceCode: subArrayCode,
    deviceName: `${subArrayName} (${essCount} 储能舱汇总)`,
    deviceType: 'BMS_CLUSTER',
    model: `子阵聚合 · ${essCount}ESS/${clusters.length}簇/${pcsUnits.length}PCS`,
    isKeyDevice: true,
    ratedPowerKw: agg.ratedPowerKw,
    periodStatus: agg.worstStatus,
    periodStatusLabel: agg.worstLabel,
    faultCountInPeriod: agg.faultCount,
    alarmCountInPeriod: agg.alarmCount,
    totalInterruptionMinutesInPeriod: agg.slaMins,
    ecoOutageMinutesInPeriod: agg.ecoMins,
    availabilityContribution: agg.availPct,
    latestConditionNotes: notes,
    hasImpactedAvailability: agg.slaMins > 0 || agg.alarmCount > 0,
    subArrayCode,
    subArrayName
  };
}

/**
 * Aggregate an ESS container (ESS-01-01 .. ESS-02-04) into a PeriodDeviceStatus
 * so the Asset Directory Tree displays ESS-level availability, curves, and alarms.
 */
export function buildEssAsDeviceStatus(
  essCode: string,
  essName: string,
  subArrayCode: string,
  subArrayName: string,
  clusters: PeriodDeviceStatus[],
  packCount: number,
  faultPackCount: number,
  warnPackCount: number,
  pcsUnits: PeriodDeviceStatus[] = []
): PeriodDeviceStatus {
  const agg = aggregateGroupStatus([...clusters, ...pcsUnits]);
  const pcsText = pcsUnits.length > 0 ? ` / ${pcsUnits.length} 台 PCS (2:1)` : '';
  const notes =
    agg.worstStatus === 'FAULT'
      ? `${essCode} 内含 ${clusters.length} 个电池簇${pcsText} / ${packCount} 个 PACK，其中 ${faultPackCount} 个故障模组、${warnPackCount} 个预警模组，累计 SLA 停机 ${agg.slaMins} 分钟。`
      : agg.worstStatus === 'WARNING'
      ? `${essCode} 内含 ${clusters.length} 个电池簇${pcsText} / ${packCount} 个 PACK，当前存在 ${warnPackCount} 个预警模组，建议关注温升及压差趋势。`
      : agg.worstStatus === 'ECO_STANDBY'
      ? `${essCode} 处于 ECO 外因停机待机（${agg.ecoMins} 分钟，SLA 考核已免责）。`
      : `${essCode} 内含 ${clusters.length} 个电池簇${pcsText} / ${packCount} 个 PACK，压差与温升均在正常范围。`;

  return {
    id: `ess-${essCode}`,
    deviceCode: essCode,
    deviceName: `${essName}`,
    deviceType: 'BMS_CLUSTER',
    model: `储能预制舱 · ${clusters.length}簇/${pcsUnits.length}PCS/${packCount}PACK`,
    isKeyDevice: true,
    ratedPowerKw: agg.ratedPowerKw,
    periodStatus: agg.worstStatus,
    periodStatusLabel: agg.worstLabel,
    faultCountInPeriod: agg.faultCount,
    alarmCountInPeriod: agg.alarmCount,
    totalInterruptionMinutesInPeriod: agg.slaMins,
    ecoOutageMinutesInPeriod: agg.ecoMins,
    availabilityContribution: agg.availPct,
    latestConditionNotes: notes,
    hasImpactedAvailability: agg.slaMins > 0 || agg.alarmCount > 0,
    subArrayCode,
    subArrayName,
    essCode,
    essName
  };
}
