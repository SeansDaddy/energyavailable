import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Site, WorkOrder } from '../../types';
import { getEquipmentAndAlarmsForPeriod } from '../../utils/equipmentAndAlarmsGenerator';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip
} from 'recharts';
import {
  Cpu,
  UploadCloud,
  Download,
  FileSpreadsheet,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Activity,
  X,
  Database,
  Layers,
  History,
  Table2,
  LayoutGrid,
  RefreshCw,
  FileCheck2,
  Sparkles,
  Info,
  Trash2,
  ChevronRight,
  ChevronDown,
  Building2,
  Box,
  Zap,
  BatteryCharging,
  Server,
  Wind,
  FolderTree,
  ChevronsUpDown,
  CalendarDays,
  ArrowRight
} from 'lucide-react';

export type DevicePointStatus =
  | 'NORMAL'
  | 'FAULT'
  | 'DEGRADED'
  | 'MAINTENANCE'
  | 'ECO_STANDBY'
  | 'OFFLINE';

export interface DeviceFiveMinPoint {
  index: number; // 0 ~ 287
  time: string; // "00:00" ~ "23:55"
  status: DevicePointStatus;
  powerKw?: number;
  socPct?: number;
  tempC?: number;
  alarmCode?: string;
  remark?: string;
}

export interface SiteDeviceStatusRecord {
  deviceCode: string;
  deviceName: string;
  deviceType: 'PCS_INVERTER' | 'BMS_CLUSTER' | 'EMS_HOST' | 'TRANSFORMER' | 'HVAC_COOLING' | 'OTHER';
  subArrayCode: string;
  subArrayName?: string;
  essCode?: string;
  essName?: string;
  ratedPowerKw?: number;
  dataSource: 'SYSTEM_BASELINE' | 'LIVE_IMPORT';
  importBatchNo?: string;
  importedAt?: string;
  points: DeviceFiveMinPoint[];
}

interface DeviceImportBatch {
  batchNo: string;
  fileName: string;
  targetDate: string;
  importedAt: string;
  formatLabel: string;
  mode: 'MERGE' | 'REPLACE';
  deviceCount: number;
  pointCount: number;
  abnormalPointCount: number;
}

interface ParsedImportPreview {
  fileName: string;
  formatLabel: string;
  targetDate: string;
  devices: SiteDeviceStatusRecord[];
  totalPoints: number;
  abnormalPoints: number;
  warnings: string[];
}

interface SiteDeviceStatusDetailsTabProps {
  site: Site;
  workOrders: WorkOrder[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onImportedDevicesChange?: (count: number) => void;
}

const STATUS_META: Record<
  DevicePointStatus,
  {
    label: string;
    shortLabel: string;
    barColor: string;
    cellBg: string;
    badgeCls: string;
    dotCls: string;
    hex: string;
  }
> = {
  NORMAL: {
    label: '正常运行',
    shortLabel: '正常',
    barColor: 'bg-emerald-500',
    cellBg: 'bg-emerald-500 hover:bg-emerald-400',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotCls: 'bg-emerald-500',
    hex: '#10b981'
  },
  FAULT: {
    label: '故障停机',
    shortLabel: '故障',
    barColor: 'bg-rose-500',
    cellBg: 'bg-rose-500 hover:bg-rose-400',
    badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
    dotCls: 'bg-rose-500',
    hex: '#f43f5e'
  },
  DEGRADED: {
    label: '告警/降额',
    shortLabel: '降额',
    barColor: 'bg-amber-400',
    cellBg: 'bg-amber-400 hover:bg-amber-300',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
    dotCls: 'bg-amber-400',
    hex: '#f59e0b'
  },
  MAINTENANCE: {
    label: '计划检修',
    shortLabel: '检修',
    barColor: 'bg-blue-500',
    cellBg: 'bg-blue-500 hover:bg-blue-400',
    badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
    dotCls: 'bg-blue-500',
    hex: '#3b82f6'
  },
  ECO_STANDBY: {
    label: 'ECO 外因停机',
    shortLabel: 'ECO',
    barColor: 'bg-cyan-500',
    cellBg: 'bg-cyan-500 hover:bg-cyan-400',
    badgeCls: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    dotCls: 'bg-cyan-500',
    hex: '#06b6d4'
  },
  OFFLINE: {
    label: '数据缺失/离线',
    shortLabel: '缺失',
    barColor: 'bg-slate-300',
    cellBg: 'bg-slate-300 hover:bg-slate-400',
    badgeCls: 'bg-slate-100 text-slate-600 border-slate-300',
    dotCls: 'bg-slate-400',
    hex: '#94a3b8'
  }
};

const DEVICE_TYPE_LABELS: Record<SiteDeviceStatusRecord['deviceType'], string> = {
  PCS_INVERTER: 'PCS 变流器',
  BMS_CLUSTER: 'BMS 电池簇',
  TRANSFORMER: '升压变压器',
  EMS_HOST: 'EMS 主控',
  HVAC_COOLING: '液冷/温控',
  OTHER: '其他设备'
};

const indexToTime = (idx: number): string => {
  const clamped = Math.max(0, Math.min(287, idx));
  const totalMins = clamped * 5;
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

const timeToIndex = (timeStr: string): number | null => {
  const cleaned = (timeStr || '').trim();
  const match = cleaned.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (Number.isNaN(hh) || Number.isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return Math.floor((hh * 60 + mm) / 5);
};

const normalizeStatus = (raw: string | undefined): DevicePointStatus => {
  const s = (raw || '').trim().toUpperCase();
  if (!s) return 'NORMAL';
  if (['NORMAL', 'OK', 'RUN', 'RUNNING', '0', '1', '正常', '正常运行', '并网运行'].includes(s)) return 'NORMAL';
  if (['FAULT', 'TRIP', 'ERROR', 'STOP', 'FAULT_TRIP', '故障', '故障停机', '跳闸'].includes(s)) return 'FAULT';
  if (['DEGRADED', 'WARN', 'WARNING', 'ALARM', '告警', '降额', '告警/降额', '限功率'].includes(s)) return 'DEGRADED';
  if (['MAINTENANCE', 'MAINT', 'REPAIR', '检修', '计划检修', '维护'].includes(s)) return 'MAINTENANCE';
  if (['ECO', 'ECO_STANDBY', 'ECO_OUTAGE', 'EXEMPT', '外因', '外因停机', 'ECO外因', 'ECO外因停机'].includes(s)) return 'ECO_STANDBY';
  if (['OFFLINE', 'MISSING', 'NA', 'N/A', 'NULL', '-', '缺失', '离线', '数据缺失', '通信中断'].includes(s)) return 'OFFLINE';
  return 'NORMAL';
};

const normalizeDeviceType = (
  raw: string | undefined,
  code: string
): SiteDeviceStatusRecord['deviceType'] => {
  const s = `${raw || ''} ${code}`.toUpperCase();
  if (s.includes('PCS') || s.includes('INV') || s.includes('变流')) return 'PCS_INVERTER';
  if (s.includes('BMS') || s.includes('RACK') || s.includes('CLU') || s.includes('簇') || s.includes('电池')) return 'BMS_CLUSTER';
  if (s.includes('TR') || s.includes('TRANS') || s.includes('变')) return 'TRANSFORMER';
  if (s.includes('EMS') || s.includes('CTRL') || s.includes('主控')) return 'EMS_HOST';
  if (s.includes('HVAC') || s.includes('COOL') || s.includes('液冷') || s.includes('温控')) return 'HVAC_COOLING';
  return 'OTHER';
};

const hashSeed = (str: string): number => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

const getNowStr = (): string => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

const createEmpty288Points = (defaultStatus: DevicePointStatus = 'NORMAL', ratedPowerKw = 625): DeviceFiveMinPoint[] =>
  Array.from({ length: 288 }, (_, idx) => ({
    index: idx,
    time: indexToTime(idx),
    status: defaultStatus,
    powerKw: defaultStatus === 'NORMAL' ? Number((ratedPowerKw * 0.72).toFixed(1)) : 0
  }));

const parseCsvLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
};

const generateBaselineDevices = (
  site: Site,
  dateStr: string,
  workOrders: WorkOrder[]
): SiteDeviceStatusRecord[] => {
  const { devices } = getEquipmentAndAlarmsForPeriod(site, dateStr, dateStr, workOrders);

  return devices.map(dev => {
    const seed = hashSeed(`${site.id}-${dev.deviceCode}-${dateStr}`);
    const ratedKw =
      dev.ratedPowerKw ||
      (dev.deviceType === 'PCS_INVERTER' ? 625 : dev.deviceType === 'BMS_CLUSTER' ? 312 : 2500);

    const faultStart = 108 + (seed % 72);
    const faultLen =
      dev.periodStatus === 'FAULT'
        ? Math.max(4, Math.min(24, Math.round((dev.totalInterruptionMinutesInPeriod || 45) / 5)))
        : 0;
    const warnStart = 160 + (seed % 48);
    const warnLen = dev.periodStatus === 'WARNING' ? 6 + (seed % 8) : 0;
    const ecoStart = 132 + (seed % 36);
    const ecoLen =
      dev.periodStatus === 'ECO_STANDBY' || (dev.ecoOutageMinutesInPeriod || 0) > 0
        ? Math.max(6, Math.min(24, Math.round((dev.ecoOutageMinutesInPeriod || 60) / 5)))
        : 0;
    const maintStart = 96 + (seed % 30);
    const maintLen = dev.periodStatus === 'MAINTENANCE' ? 12 : 0;
    const offlineStart = site.dataCoverage < 99.5 && seed % 7 === 0 ? 40 + (seed % 40) : -1;

    const points: DeviceFiveMinPoint[] = Array.from({ length: 288 }, (_, idx) => {
      const hour = Math.floor((idx * 5) / 60);
      const loadFactor =
        hour >= 9 && hour <= 11
          ? 0.85
          : hour >= 18 && hour <= 21
          ? 0.92
          : hour >= 1 && hour <= 5
          ? 0.65
          : 0.38;
      const jitter = (((seed + idx * 17) % 15) - 7) / 100;
      const basePower = Number(Math.max(0, ratedKw * (loadFactor + jitter)).toFixed(1));
      const baseSoc = Number(
        Math.max(12, Math.min(96, 55 + Math.sin((idx / 288) * Math.PI * 2 - 1.2) * 34)).toFixed(1)
      );
      const baseTemp = Number((26.5 + loadFactor * 6.5 + ((seed + idx) % 10) * 0.18).toFixed(1));

      let status: DevicePointStatus = 'NORMAL';
      let powerKw = basePower;
      let alarmCode: string | undefined;
      let remark: string | undefined;

      if (faultLen > 0 && idx >= faultStart && idx < faultStart + faultLen) {
        status = 'FAULT';
        powerKw = 0;
        alarmCode = dev.deviceType === 'PCS_INVERTER' ? 'ALM-PCS-IGBT-TRIP' : 'ALM-BMS-OVP-01';
        remark = dev.latestConditionNotes || '保护跳闸停机';
      } else if (ecoLen > 0 && idx >= ecoStart && idx < ecoStart + ecoLen) {
        status = 'ECO_STANDBY';
        powerKw = 0;
        alarmCode = 'ECO-GRID-DISP';
        remark = dev.ecoOutageReason || '电网调度受控待机';
      } else if (maintLen > 0 && idx >= maintStart && idx < maintStart + maintLen) {
        status = 'MAINTENANCE';
        powerKw = 0;
        remark = '计划停机维护检修';
      } else if (warnLen > 0 && idx >= warnStart && idx < warnStart + warnLen) {
        status = 'DEGRADED';
        powerKw = Number((basePower * 0.55).toFixed(1));
        alarmCode = dev.deviceType === 'BMS_CLUSTER' ? 'WARN-TEMP-DIFF' : 'WARN-DERATE-55';
        remark = '温升偏高触发限功率降额运行';
      } else if (offlineStart >= 0 && idx >= offlineStart && idx < offlineStart + 2) {
        status = 'OFFLINE';
        powerKw = 0;
        remark = '现网采集心跳短暂断连';
      }

      return {
        index: idx,
        time: indexToTime(idx),
        status,
        powerKw,
        socPct: dev.deviceType === 'BMS_CLUSTER' ? baseSoc : undefined,
        tempC: baseTemp,
        alarmCode,
        remark
      };
    });

    return {
      deviceCode: dev.deviceCode,
      deviceName: dev.deviceName,
      deviceType: dev.deviceType,
      subArrayCode: dev.subArrayCode || 'STATION',
      subArrayName: dev.subArrayName,
      essCode: dev.essCode,
      essName: dev.essName,
      ratedPowerKw: ratedKw,
      dataSource: 'SYSTEM_BASELINE',
      points
    };
  });
};

const computeDeviceStats = (device: SiteDeviceStatusRecord) => {
  let normal = 0;
  let fault = 0;
  let degraded = 0;
  let maintenance = 0;
  let eco = 0;
  let offline = 0;

  device.points.forEach(p => {
    if (p.status === 'NORMAL') normal++;
    else if (p.status === 'FAULT') fault++;
    else if (p.status === 'DEGRADED') degraded++;
    else if (p.status === 'MAINTENANCE') maintenance++;
    else if (p.status === 'ECO_STANDBY') eco++;
    else offline++;
  });

  const total = device.points.length || 288;
  const effectiveValid = total - offline;
  const availablePoints = normal + eco + maintenance + degraded * 0.6;
  const availabilityPct = effectiveValid > 0 ? Number(((availablePoints / total) * 100).toFixed(2)) : 0;
  const abnormalCount = fault + degraded + offline + maintenance + eco;

  let worstStatus: DevicePointStatus = 'NORMAL';
  if (fault > 0) worstStatus = 'FAULT';
  else if (degraded > 0) worstStatus = 'DEGRADED';
  else if (eco > 0) worstStatus = 'ECO_STANDBY';
  else if (maintenance > 0) worstStatus = 'MAINTENANCE';
  else if (offline > 0) worstStatus = 'OFFLINE';

  return {
    normal,
    fault,
    degraded,
    maintenance,
    eco,
    offline,
    total,
    effectiveValid,
    availabilityPct,
    abnormalCount,
    worstStatus
  };
};

const STATUS_SEVERITY_RANK: Record<DevicePointStatus, number> = {
  NORMAL: 0,
  OFFLINE: 1,
  MAINTENANCE: 2,
  ECO_STANDBY: 3,
  DEGRADED: 4,
  FAULT: 5
};

const TIME_WINDOWS = [
  { id: 'ALL', label: '全天 24h', startIdx: 0, endIdx: 288 },
  { id: 'Q1', label: '00~06h', startIdx: 0, endIdx: 72 },
  { id: 'Q2', label: '06~12h', startIdx: 72, endIdx: 144 },
  { id: 'Q3', label: '12~18h', startIdx: 144, endIdx: 216 },
  { id: 'Q4', label: '18~24h', startIdx: 216, endIdx: 288 }
] as const;

export const SiteDeviceStatusDetailsTab: React.FC<SiteDeviceStatusDetailsTabProps> = ({
  site,
  workOrders,
  selectedDate,
  onSelectDate,
  onImportedDevicesChange
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [importedByDate, setImportedByDate] = useState<
    Record<string, { mode: 'MERGE' | 'REPLACE'; devices: SiteDeviceStatusRecord[] }>
  >({});
  const [importHistory, setImportHistory] = useState<DeviceImportBatch[]>([]);

  // Directory tree search & filters
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);
  const [onlyImported, setOnlyImported] = useState(false);

  // Tree expansion states
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    STATION_COMMON: true,
    'ARR-01': true,
    'ARR-02': true,
    'ARR-01::PCS': true,
    'ARR-02::PCS': false
  });

  // Middle area controls
  const [selectedDeviceCode, setSelectedDeviceCode] = useState<string | null>(null);
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [timeWindowId, setTimeWindowId] = useState<(typeof TIME_WINDOWS)[number]['id']>('ALL');
  const [middleViewMode, setMiddleViewMode] = useState<'visual' | 'daily' | 'table'>('visual');
  const [chartGranularity, setChartGranularity] = useState<'hourly' | '5min'>('hourly');
  const [dailyRangeDays, setDailyRangeDays] = useState<7 | 15 | 30>(15);
  const [tableOnlyAbnormal, setTableOnlyAbnormal] = useState(false);

  // Modals & Toast
  const [showImportModal, setShowImportModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [importMode, setImportMode] = useState<'MERGE' | 'REPLACE'>('MERGE');
  const [parsedPreview, setParsedPreview] = useState<ParsedImportPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Baseline devices
  const baselineDevices = useMemo(
    () => generateBaselineDevices(site, selectedDate, workOrders),
    [site, selectedDate, workOrders]
  );

  // Effective devices (baseline + imported overlay)
  const effectiveDevices: SiteDeviceStatusRecord[] = useMemo(() => {
    const importedEntry = importedByDate[selectedDate];
    if (!importedEntry) return baselineDevices;

    if (importedEntry.mode === 'REPLACE') {
      return importedEntry.devices;
    }

    const seen = new Set<string>();
    const merged: SiteDeviceStatusRecord[] = [];
    importedEntry.devices.forEach(d => {
      merged.push(d);
      seen.add(d.deviceCode);
    });
    baselineDevices.forEach(d => {
      if (!seen.has(d.deviceCode)) {
        merged.push(d);
      }
    });
    return merged;
  }, [baselineDevices, importedByDate, selectedDate]);

  // Filtered devices for directory tree
  const filteredDevices = useMemo(() => {
    return effectiveDevices.filter(dev => {
      if (onlyImported && dev.dataSource !== 'LIVE_IMPORT') return false;
      if (onlyAbnormal) {
        const st = computeDeviceStats(dev);
        if (st.abnormalCount === 0) return false;
      }
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toLowerCase();
        const hasAlarmMatch = dev.points.some(p => p.alarmCode && p.alarmCode.toLowerCase().includes(term));
        return (
          dev.deviceCode.toLowerCase().includes(term) ||
          dev.deviceName.toLowerCase().includes(term) ||
          (dev.subArrayCode && dev.subArrayCode.toLowerCase().includes(term)) ||
          (dev.essCode && dev.essCode.toLowerCase().includes(term)) ||
          hasAlarmMatch
        );
      }
      return true;
    });
  }, [effectiveDevices, onlyImported, onlyAbnormal, searchTerm]);

  // Build hierarchical tree structure from filteredDevices:
  // Station Common + Sub-arrays (ARR-01, ARR-02...) -> PCS Group & ESS Containers -> BMS Clusters
  const directoryTree = useMemo(() => {
    const stationCommon: SiteDeviceStatusRecord[] = [];
    const subArrayMap = new Map<
      string,
      {
        code: string;
        name: string;
        pcsDevices: SiteDeviceStatusRecord[];
        otherDevices: SiteDeviceStatusRecord[];
        essMap: Map<
          string,
          {
            code: string;
            name: string;
            devices: SiteDeviceStatusRecord[];
            worstStatus: DevicePointStatus;
            importedCount: number;
          }
        >;
        worstStatus: DevicePointStatus;
        totalDevices: number;
        importedCount: number;
      }
    >();

    const updateWorst = (curr: DevicePointStatus, next: DevicePointStatus): DevicePointStatus =>
      STATUS_SEVERITY_RANK[next] > STATUS_SEVERITY_RANK[curr] ? next : curr;

    filteredDevices.forEach(dev => {
      const st = computeDeviceStats(dev);
      const isStationCommon =
        !dev.subArrayCode ||
        dev.subArrayCode === 'STATION' ||
        dev.deviceType === 'TRANSFORMER' ||
        dev.deviceType === 'EMS_HOST' ||
        dev.deviceType === 'HVAC_COOLING';

      if (isStationCommon) {
        stationCommon.push(dev);
        return;
      }

      const arrCode = dev.subArrayCode;
      const arrName =
        dev.subArrayName ||
        (arrCode === 'ARR-01' ? '1# 子阵' : arrCode === 'ARR-02' ? '2# 子阵' : `${arrCode} 子阵`);

      if (!subArrayMap.has(arrCode)) {
        subArrayMap.set(arrCode, {
          code: arrCode,
          name: arrName,
          pcsDevices: [],
          otherDevices: [],
          essMap: new Map(),
          worstStatus: 'NORMAL',
          totalDevices: 0,
          importedCount: 0
        });
      }

      const arr = subArrayMap.get(arrCode)!;
      arr.totalDevices += 1;
      if (dev.dataSource === 'LIVE_IMPORT') arr.importedCount += 1;
      arr.worstStatus = updateWorst(arr.worstStatus, st.worstStatus);

      if (dev.deviceType === 'PCS_INVERTER') {
        arr.pcsDevices.push(dev);
      } else if (dev.essCode) {
        const essCode = dev.essCode;
        const essName = dev.essName || `${essCode} 储能舱`;
        if (!arr.essMap.has(essCode)) {
          arr.essMap.set(essCode, {
            code: essCode,
            name: essName,
            devices: [],
            worstStatus: 'NORMAL',
            importedCount: 0
          });
        }
        const ess = arr.essMap.get(essCode)!;
        ess.devices.push(dev);
        ess.worstStatus = updateWorst(ess.worstStatus, st.worstStatus);
        if (dev.dataSource === 'LIVE_IMPORT') ess.importedCount += 1;
      } else {
        arr.otherDevices.push(dev);
      }
    });

    const subArrays = Array.from(subArrayMap.values())
      .sort((a, b) => a.code.localeCompare(b.code))
      .map(arr => ({
        ...arr,
        essList: Array.from(arr.essMap.values()).sort((a, b) => a.code.localeCompare(b.code))
      }));

    return { stationCommon, subArrays };
  }, [filteredDevices]);

  // Auto-expand first ESS when devices initialize
  useEffect(() => {
    const firstEss = directoryTree.subArrays[0]?.essList[0]?.code;
    if (firstEss) {
      setExpandedNodes(prev => (prev[firstEss] === undefined ? { ...prev, [firstEss]: true } : prev));
    }
  }, [directoryTree.subArrays]);

  // Active selected device
  const activeDevice = useMemo(() => {
    if (selectedDeviceCode) {
      const found = effectiveDevices.find(d => d.deviceCode === selectedDeviceCode);
      if (found) return found;
    }
    return (
      effectiveDevices.find(d => d.dataSource === 'LIVE_IMPORT') ||
      effectiveDevices.find(d => computeDeviceStats(d).fault > 0 || computeDeviceStats(d).degraded > 0) ||
      effectiveDevices[0] ||
      null
    );
  }, [effectiveDevices, selectedDeviceCode]);

  const activeDeviceStats = useMemo(
    () => (activeDevice ? computeDeviceStats(activeDevice) : null),
    [activeDevice]
  );

  // KPI aggregations
  const kpiSummary = useMemo(() => {
    let importedCount = 0;
    let totalPoints = 0;
    let validPoints = 0;
    let faultPoints = 0;
    let degradedPoints = 0;
    let ecoPoints = 0;
    let maintPoints = 0;
    let offlinePoints = 0;
    let availSum = 0;

    effectiveDevices.forEach(d => {
      if (d.dataSource === 'LIVE_IMPORT') importedCount++;
      const st = computeDeviceStats(d);
      totalPoints += st.total;
      validPoints += st.effectiveValid;
      faultPoints += st.fault;
      degradedPoints += st.degraded;
      ecoPoints += st.eco;
      maintPoints += st.maintenance;
      offlinePoints += st.offline;
      availSum += st.availabilityPct;
    });

    const avgAvail = effectiveDevices.length > 0 ? Number((availSum / effectiveDevices.length).toFixed(2)) : 0;
    const coveragePct = totalPoints > 0 ? Number(((validPoints / totalPoints) * 100).toFixed(2)) : 0;

    return {
      totalDevices: effectiveDevices.length,
      importedCount,
      baselineCount: effectiveDevices.length - importedCount,
      totalPoints,
      validPoints,
      coveragePct,
      avgAvail,
      faultPoints,
      degradedPoints,
      ecoPoints,
      maintPoints,
      offlinePoints
    };
  }, [effectiveDevices]);

  const activeTimeWindow = TIME_WINDOWS.find(w => w.id === timeWindowId) || TIME_WINDOWS[0];

  const visibleActivePoints = useMemo(() => {
    if (!activeDevice) return [];
    return activeDevice.points.slice(activeTimeWindow.startIdx, activeTimeWindow.endIdx);
  }, [activeDevice, activeTimeWindow]);

  const inspectedPoint = useMemo(() => {
    if (!activeDevice) return null;
    if (selectedPointIdx !== null && activeDevice.points[selectedPointIdx]) {
      return activeDevice.points[selectedPointIdx];
    }
    return (
      activeDevice.points.find(p => p.status !== 'NORMAL') ||
      activeDevice.points[108] ||
      activeDevice.points[0]
    );
  }, [activeDevice, selectedPointIdx]);

  // Chart data for 24h availability & interruption composed chart in middle panel
  const chartData = useMemo(() => {
    if (!activeDevice) return [];

    // Compute per-5-min slot availability, interruption minutes, and running cumulative availability from 00:00
    const getSlotAvail = (status: DevicePointStatus) => {
      if (status === 'NORMAL' || status === 'ECO_STANDBY' || status === 'MAINTENANCE') return 100;
      if (status === 'DEGRADED') return 60;
      return 0; // FAULT / OFFLINE
    };

    const getSlotInterruptMins = (status: DevicePointStatus) => {
      if (status === 'FAULT' || status === 'OFFLINE') return 5;
      if (status === 'DEGRADED') return 2;
      return 0;
    };

    let runningAvailSum = 0;
    const all288Enriched = activeDevice.points.map((pt, idx) => {
      const slotAvail = getSlotAvail(pt.status);
      const interruptMins = getSlotInterruptMins(pt.status);
      runningAvailSum += slotAvail;
      const cumulativeAvail = Number((runningAvailSum / (idx + 1)).toFixed(2));
      return {
        index: pt.index,
        time: pt.time,
        label: pt.time,
        rangeLabel: `${pt.time} ~ ${indexToTime(Math.min(287, pt.index + 1))}`,
        periodAvailabilityPct: slotAvail,
        cumulativeAvailabilityPct: cumulativeAvail,
        contractSlaPct: site.slaThreshold,
        interruptionMins: interruptMins,
        powerKw: pt.powerKw ?? 0,
        tempC: pt.tempC ?? 28,
        socPct: pt.socPct,
        status: pt.status,
        alarmCode: pt.alarmCode,
        remark: pt.remark,
        focusPointIndex: pt.index
      };
    });

    if (chartGranularity === '5min') {
      return all288Enriched.slice(activeTimeWindow.startIdx, activeTimeWindow.endIdx);
    }

    // Hourly aggregation (24 periods, filtered by activeTimeWindow)
    const startHour = Math.floor(activeTimeWindow.startIdx / 12);
    const endHour = Math.ceil(activeTimeWindow.endIdx / 12);
    const hourlyList = [];

    for (let h = startHour; h < endHour; h++) {
      const slice = all288Enriched.slice(h * 12, h * 12 + 12);
      if (slice.length === 0) continue;

      const avgPeriodAvail = Number(
        (slice.reduce((acc, s) => acc + s.periodAvailabilityPct, 0) / slice.length).toFixed(2)
      );
      const totalInterruptMins = slice.reduce((acc, s) => acc + s.interruptionMins, 0);
      const endCumulativeAvail = slice[slice.length - 1].cumulativeAvailabilityPct;
      const avgPowerKw = Number(
        (slice.reduce((acc, s) => acc + s.powerKw, 0) / slice.length).toFixed(1)
      );
      const maxTempC = Number(Math.max(...slice.map(s => s.tempC)).toFixed(1));

      // Worst status & representative abnormal point in this hour
      let worstStatus: DevicePointStatus = 'NORMAL';
      let focusIdx = slice[0].index;
      let firstAlarm: string | undefined;
      let firstRemark: string | undefined;

      slice.forEach(s => {
        if (STATUS_SEVERITY_RANK[s.status] > STATUS_SEVERITY_RANK[worstStatus]) {
          worstStatus = s.status;
          focusIdx = s.index;
          firstAlarm = s.alarmCode;
          firstRemark = s.remark;
        }
      });

      const hh = String(h).padStart(2, '0');
      hourlyList.push({
        index: h,
        time: `${hh}:00`,
        label: `${hh}:00`,
        rangeLabel: `${hh}:00 ~ ${hh}:55`,
        periodAvailabilityPct: avgPeriodAvail,
        cumulativeAvailabilityPct: endCumulativeAvail,
        contractSlaPct: site.slaThreshold,
        interruptionMins: totalInterruptMins,
        powerKw: avgPowerKw,
        tempC: maxTempC,
        socPct: slice[slice.length - 1].socPct,
        status: worstStatus,
        alarmCode: firstAlarm,
        remark: firstRemark,
        focusPointIndex: focusIdx
      });
    }

    return hourlyList;
  }, [activeDevice, activeTimeWindow, chartGranularity, site.slaThreshold]);

  const maxInterruptAxis = useMemo(() => {
    const peak = chartData.reduce((m, d) => Math.max(m, d.interruptionMins), 0);
    if (chartGranularity === '5min') {
      return Math.max(5, peak);
    }
    return Math.max(15, Math.ceil(peak / 10) * 10);
  }, [chartData, chartGranularity]);

  const tablePoints = useMemo(() => {
    return tableOnlyAbnormal
      ? visibleActivePoints.filter(p => p.status !== 'NORMAL')
      : visibleActivePoints;
  }, [visibleActivePoints, tableOnlyAbnormal]);

  // Multi-day Daily Statistics Series for the selected device (日级统计)
  const dailyStatsSeries = useMemo(() => {
    if (!activeDevice) return [];

    const parseDate = (ds: string) => {
      const [y, m, d] = ds.split('-').map(Number);
      return new Date(y || 2026, (m || 8) - 1, d || 15);
    };
    const formatDate = (dt: Date) => {
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    };

    const endDt = parseDate(selectedDate);
    const dates: string[] = [];
    for (let offset = dailyRangeDays - 1; offset >= 0; offset--) {
      const d = new Date(endDt);
      d.setDate(endDt.getDate() - offset);
      dates.push(formatDate(d));
    }

    const computePointsMetrics = (pts: DeviceFiveMinPoint[]) => {
      let normal = 0;
      let fault = 0;
      let degraded = 0;
      let maintenance = 0;
      let eco = 0;
      let offline = 0;
      let interruptMins = 0;
      let availSum = 0;
      let powerSum = 0;

      pts.forEach(pt => {
        powerSum += pt.powerKw ?? 0;
        if (pt.status === 'NORMAL') {
          normal++;
          availSum += 100;
        } else if (pt.status === 'ECO_STANDBY') {
          eco++;
          availSum += 100;
        } else if (pt.status === 'MAINTENANCE') {
          maintenance++;
          availSum += 100;
        } else if (pt.status === 'DEGRADED') {
          degraded++;
          availSum += 60;
          interruptMins += 2;
        } else if (pt.status === 'FAULT') {
          fault++;
          interruptMins += 5;
        } else {
          offline++;
          interruptMins += 5;
        }
      });

      const total = pts.length || 288;
      const validPoints = total - offline;
      const dailyAvailabilityPct = Number((availSum / total).toFixed(2));
      const coveragePct = Number(((validPoints / total) * 100).toFixed(2));
      const avgPowerKw = Number((powerSum / total).toFixed(1));

      return {
        normal,
        fault,
        degraded,
        maintenance,
        eco,
        offline,
        validPoints,
        total,
        interruptMins,
        dailyAvailabilityPct,
        coveragePct,
        avgPowerKw
      };
    };

    let runningAvailTotal = 0;

    return dates.map((dateStr, idx) => {
      // 1) If current selectedDate, reuse activeDevice directly for 100% consistency
      if (dateStr === selectedDate) {
        const m = computePointsMetrics(activeDevice.points);
        runningAvailTotal += m.dailyAvailabilityPct;
        return {
          date: dateStr,
          shortDate: dateStr.slice(5),
          dataSource: activeDevice.dataSource,
          ...m,
          cumulativeAvailabilityPct: Number((runningAvailTotal / (idx + 1)).toFixed(2)),
          contractSlaPct: site.slaThreshold,
          isFulfilled: m.dailyAvailabilityPct >= site.slaThreshold
        };
      }

      // 2) If imported live-network data exists for this date & device
      const imp = importedByDate[dateStr];
      const impDev = imp?.devices.find(d => d.deviceCode === activeDevice.deviceCode);
      if (impDev) {
        const m = computePointsMetrics(impDev.points);
        runningAvailTotal += m.dailyAvailabilityPct;
        return {
          date: dateStr,
          shortDate: dateStr.slice(5),
          dataSource: 'LIVE_IMPORT' as const,
          ...m,
          cumulativeAvailabilityPct: Number((runningAvailTotal / (idx + 1)).toFixed(2)),
          contractSlaPct: site.slaThreshold,
          isFulfilled: m.dailyAvailabilityPct >= site.slaThreshold
        };
      }

      // 3) Deterministic historical daily simulation aligned with site & device profile
      const seed = hashSeed(`${site.id}-${activeDevice.deviceCode}-${dateStr}-daily`);
      const roll = seed % 100;
      const faultPts = roll < 10 ? 3 + (seed % 10) : roll < 18 ? 1 + (seed % 3) : 0;
      const degradedPts = roll >= 18 && roll < 32 ? 3 + (seed % 8) : 0;
      const ecoPts = roll >= 32 && roll < 42 ? 6 + (seed % 14) : 0;
      const maintPts = roll >= 96 ? 12 : 0;
      const offlinePts = site.dataCoverage < 99.5 && seed % 9 === 0 ? 1 + (seed % 3) : 0;
      const normalPts = Math.max(0, 288 - faultPts - degradedPts - ecoPts - maintPts - offlinePts);

      const interruptMins = faultPts * 5 + offlinePts * 5 + degradedPts * 2;
      const availPoints = normalPts + ecoPts + maintPts + degradedPts * 0.6;
      const dailyAvailabilityPct = Number(((availPoints / 288) * 100).toFixed(2));
      const validPoints = 288 - offlinePts;
      const coveragePct = Number(((validPoints / 288) * 100).toFixed(2));
      const avgPowerKw = Number(
        ((activeDevice.ratedPowerKw || 500) * (0.52 + ((seed % 20) / 100))).toFixed(1)
      );

      runningAvailTotal += dailyAvailabilityPct;

      return {
        date: dateStr,
        shortDate: dateStr.slice(5),
        dataSource: 'SYSTEM_BASELINE' as const,
        normal: normalPts,
        fault: faultPts,
        degraded: degradedPts,
        maintenance: maintPts,
        eco: ecoPts,
        offline: offlinePts,
        validPoints,
        total: 288,
        interruptMins,
        dailyAvailabilityPct,
        coveragePct,
        avgPowerKw,
        cumulativeAvailabilityPct: Number((runningAvailTotal / (idx + 1)).toFixed(2)),
        contractSlaPct: site.slaThreshold,
        isFulfilled: dailyAvailabilityPct >= site.slaThreshold
      };
    });
  }, [activeDevice, selectedDate, dailyRangeDays, importedByDate, site.id, site.slaThreshold, site.dataCoverage]);

  const dailySummary = useMemo(() => {
    const days = dailyStatsSeries.length || 1;
    const totalInterruptMins = dailyStatsSeries.reduce((acc, d) => acc + d.interruptMins, 0);
    const cumulativeAvail =
      dailyStatsSeries.length > 0
        ? dailyStatsSeries[dailyStatsSeries.length - 1].cumulativeAvailabilityPct
        : 0;
    const fulfilledDays = dailyStatsSeries.filter(d => d.isFulfilled).length;
    const importedDays = dailyStatsSeries.filter(d => d.dataSource === 'LIVE_IMPORT').length;
    const totalValidPts = dailyStatsSeries.reduce((acc, d) => acc + d.validPoints, 0);
    const totalExpectedPts = dailyStatsSeries.reduce((acc, d) => acc + d.total, 0);
    const avgCoveragePct =
      totalExpectedPts > 0 ? Number(((totalValidPts / totalExpectedPts) * 100).toFixed(2)) : 0;
    const totalFaultPts = dailyStatsSeries.reduce((acc, d) => acc + d.fault, 0);
    const totalDegradedPts = dailyStatsSeries.reduce((acc, d) => acc + d.degraded, 0);
    const totalEcoPts = dailyStatsSeries.reduce((acc, d) => acc + d.eco, 0);
    const totalOfflinePts = dailyStatsSeries.reduce((acc, d) => acc + d.offline, 0);
    const maxDailyInterrupt = Math.max(
      15,
      Math.ceil(dailyStatsSeries.reduce((m, d) => Math.max(m, d.interruptMins), 0) / 10) * 10
    );

    return {
      days,
      totalInterruptMins,
      avgDailyInterruptMins: Number((totalInterruptMins / days).toFixed(1)),
      cumulativeAvail,
      fulfilledDays,
      importedDays,
      avgCoveragePct,
      totalFaultPts,
      totalDegradedPts,
      totalEcoPts,
      totalOfflinePts,
      maxDailyInterrupt
    };
  }, [dailyStatsSeries]);

  const handleExportDailyStatsCsv = () => {
    if (!activeDevice || dailyStatsSeries.length === 0) return;
    const header =
      '日期,设备编码,设备名称,数据来源,当日实际可用度(%),区间累计可用度(%),合同可用度门槛(%),中断时长(min),有效打点覆盖率(%),正常点数,故障点数,降额点数,ECO点数,检修点数,缺失点数,SLA结论';
    const lines = dailyStatsSeries.map(d =>
      [
        d.date,
        activeDevice.deviceCode,
        `"${activeDevice.deviceName}"`,
        d.dataSource === 'LIVE_IMPORT' ? '现网导入' : '系统基准',
        d.dailyAvailabilityPct,
        d.cumulativeAvailabilityPct,
        d.contractSlaPct,
        d.interruptMins,
        d.coveragePct,
        d.normal,
        d.fault,
        d.degraded,
        d.eco,
        d.maintenance,
        d.offline,
        d.isFulfilled ? '达标' : '低于合同门槛'
      ].join(',')
    );
    const blob = new Blob(['\uFEFF' + [header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${site.siteName}_${activeDevice.deviceCode}_近${dailyRangeDays}日设备日级统计_${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast(`已导出设备 ${activeDevice.deviceCode} 近 ${dailyRangeDays} 日统计明细 (CSV)`);
  };

  const toggleNode = (nodeId: string) => {
    setExpandedNodes(prev => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const handleToggleAllTree = () => {
    const anyCollapsed =
      !expandedNodes.STATION_COMMON ||
      directoryTree.subArrays.some(
        arr =>
          !expandedNodes[arr.code] ||
          !expandedNodes[`${arr.code}::PCS`] ||
          arr.essList.some(e => !expandedNodes[e.code])
      );
    const next: Record<string, boolean> = { STATION_COMMON: anyCollapsed };
    directoryTree.subArrays.forEach(arr => {
      next[arr.code] = anyCollapsed;
      next[`${arr.code}::PCS`] = anyCollapsed;
      arr.essList.forEach(e => {
        next[e.code] = anyCollapsed;
      });
    });
    setExpandedNodes(next);
  };

  const handleSelectDeviceFromTree = (dev: SiteDeviceStatusRecord) => {
    setSelectedDeviceCode(dev.deviceCode);
    const firstAbn = dev.points.find(p => p.status !== 'NORMAL');
    setSelectedPointIdx(firstAbn ? firstAbn.index : 108);
  };

  // Parse uploaded CSV or JSON content
  const parseLiveDeviceFile = (fileName: string, rawText: string) => {
    setParseError(null);
    const cleaned = rawText.replace(/^\uFEFF/, '').trim();
    if (!cleaned) {
      setParseError('文件内容为空，请检查后重新上传。');
      return;
    }

    const warnings: string[] = [];
    let detectedDate = selectedDate;
    const batchNo = `LIVE-IMP-${Date.now().toString().slice(-6)}`;
    const nowStr = getNowStr();

    try {
      if (fileName.toLowerCase().endsWith('.json') || cleaned.startsWith('{') || cleaned.startsWith('[')) {
        const parsed = JSON.parse(cleaned);
        const list = Array.isArray(parsed) ? parsed : parsed.devices || parsed.records || parsed.data || [];
        if (!Array.isArray(list) || list.length === 0) {
          setParseError('JSON 文件中未检测到有效的设备数据数组。');
          return;
        }
        if (!Array.isArray(parsed) && typeof parsed.date === 'string' && parsed.date.length >= 10) {
          detectedDate = parsed.date.slice(0, 10);
        }

        const deviceMap = new Map<string, SiteDeviceStatusRecord>();
        list.forEach((item: any) => {
          const code = String(item.deviceCode || item.code || item.设备编码 || '').trim();
          if (!code) return;
          const name = String(item.deviceName || item.name || item.设备名称 || code).trim();
          const devType = normalizeDeviceType(item.deviceType || item.type || item.设备类型, code);
          const subArray = String(item.subArrayCode || item.subArray || item.子阵 || 'ARR-01').trim();
          const essCode = item.essCode || item.ess || item.储能舱 ? String(item.essCode || item.ess || item.储能舱).trim() : undefined;
          const ratedKw = Number(item.ratedPowerKw || item.额定功率) || (devType === 'PCS_INVERTER' ? 625 : 312);

          if (!deviceMap.has(code)) {
            deviceMap.set(code, {
              deviceCode: code,
              deviceName: name,
              deviceType: devType,
              subArrayCode: subArray,
              essCode,
              ratedPowerKw: ratedKw,
              dataSource: 'LIVE_IMPORT',
              importBatchNo: batchNo,
              importedAt: nowStr,
              points: createEmpty288Points('NORMAL', ratedKw)
            });
          }

          const rec = deviceMap.get(code)!;
          if (Array.isArray(item.points)) {
            item.points.forEach((pt: any, pIdx: number) => {
              const slotIdx = pt.time ? timeToIndex(String(pt.time)) : typeof pt.index === 'number' ? pt.index : pIdx;
              if (slotIdx !== null && slotIdx >= 0 && slotIdx < 288) {
                rec.points[slotIdx] = {
                  index: slotIdx,
                  time: indexToTime(slotIdx),
                  status: normalizeStatus(pt.status || pt.状态),
                  powerKw: pt.powerKw !== undefined ? Number(pt.powerKw) : rec.points[slotIdx].powerKw,
                  socPct: pt.socPct !== undefined ? Number(pt.socPct) : undefined,
                  tempC: pt.tempC !== undefined ? Number(pt.tempC) : undefined,
                  alarmCode: pt.alarmCode ? String(pt.alarmCode) : undefined,
                  remark: pt.remark ? String(pt.remark) : undefined
                };
              }
            });
          } else if (item.time || item.时间点) {
            const slotIdx = timeToIndex(String(item.time || item.时间点));
            if (slotIdx !== null && slotIdx >= 0 && slotIdx < 288) {
              rec.points[slotIdx] = {
                index: slotIdx,
                time: indexToTime(slotIdx),
                status: normalizeStatus(item.status || item.状态),
                powerKw: item.powerKw !== undefined ? Number(item.powerKw) : undefined,
                socPct: item.socPct !== undefined ? Number(item.socPct) : undefined,
                tempC: item.tempC !== undefined ? Number(item.tempC) : undefined,
                alarmCode: item.alarmCode ? String(item.alarmCode) : undefined,
                remark: item.remark ? String(item.remark) : undefined
              };
            }
          }
        });

        const devices = Array.from(deviceMap.values());
        if (devices.length === 0) {
          setParseError('未解析到有效设备记录，请确认 JSON 中包含 deviceCode 字段。');
          return;
        }
        const abnormalPoints = devices.reduce(
          (acc, d) => acc + d.points.filter(p => p.status !== 'NORMAL').length,
          0
        );
        setParsedPreview({
          fileName,
          formatLabel: 'JSON 结构化设备打点文件',
          targetDate: detectedDate,
          devices,
          totalPoints: devices.length * 288,
          abnormalPoints,
          warnings
        });
        return;
      }

      const lines = cleaned.split(/\r?\n/).filter(l => l.trim().length > 0);
      if (lines.length < 2) {
        setParseError('CSV 文件至少需要包含表头行和 1 行数据记录。');
        return;
      }

      const headers = parseCsvLine(lines[0]).map(h => h.replace(/^"|"$/g, '').trim());
      const headerLower = headers.map(h => h.toLowerCase());

      const timeColIndices: { colIdx: number; slotIdx: number }[] = [];
      headers.forEach((h, colIdx) => {
        if (/^\d{1,2}:\d{2}$/.test(h)) {
          const slotIdx = timeToIndex(h);
          if (slotIdx !== null) timeColIndices.push({ colIdx, slotIdx });
        }
      });

      const findCol = (candidates: string[]) =>
        headerLower.findIndex(h => candidates.some(c => h === c.toLowerCase() || h.includes(c.toLowerCase())));

      const colDeviceCode = findCol(['devicecode', 'device_code', '设备编码', '设备编号', 'code']);
      const colDeviceName = findCol(['devicename', 'device_name', '设备名称', 'name']);
      const colDeviceType = findCol(['devicetype', 'device_type', '设备类型', 'type']);
      const colSubArray = findCol(['subarraycode', 'subarray', '子阵', '子阵编号']);
      const colEss = findCol(['esscode', 'ess', '储能舱', '集装箱']);
      const colDate = findCol(['date', '日期', '采集日期']);

      if (colDeviceCode === -1) {
        setParseError('未在 CSV 表头中识别到「设备编码 / deviceCode」列，请下载标准模板参考字段名。');
        return;
      }

      const deviceMap = new Map<string, SiteDeviceStatusRecord>();

      if (timeColIndices.length >= 6) {
        for (let r = 1; r < lines.length; r++) {
          const cols = parseCsvLine(lines[r]);
          const code = cols[colDeviceCode]?.trim();
          if (!code) continue;
          if (colDate !== -1 && cols[colDate]?.trim().length >= 10) {
            detectedDate = cols[colDate].trim().slice(0, 10);
          }
          const name = colDeviceName !== -1 && cols[colDeviceName] ? cols[colDeviceName].trim() : code;
          const devType = normalizeDeviceType(colDeviceType !== -1 ? cols[colDeviceType] : '', code);
          const subArray = colSubArray !== -1 && cols[colSubArray] ? cols[colSubArray].trim() : 'ARR-01';
          const essCode = colEss !== -1 && cols[colEss] ? cols[colEss].trim() : undefined;
          const ratedKw = devType === 'PCS_INVERTER' ? 625 : devType === 'BMS_CLUSTER' ? 312 : 2500;

          const points = createEmpty288Points('OFFLINE', ratedKw);
          timeColIndices.forEach(({ colIdx, slotIdx }) => {
            const st = normalizeStatus(cols[colIdx]);
            points[slotIdx] = {
              index: slotIdx,
              time: indexToTime(slotIdx),
              status: st,
              powerKw:
                st === 'NORMAL'
                  ? Number((ratedKw * 0.78).toFixed(1))
                  : st === 'DEGRADED'
                  ? Number((ratedKw * 0.45).toFixed(1))
                  : 0,
              remark: st !== 'NORMAL' ? '现网矩阵表导入状态' : undefined
            };
          });

          deviceMap.set(code, {
            deviceCode: code,
            deviceName: name,
            deviceType: devType,
            subArrayCode: subArray,
            essCode,
            ratedPowerKw: ratedKw,
            dataSource: 'LIVE_IMPORT',
            importBatchNo: batchNo,
            importedAt: nowStr,
            points
          });
        }

        const devices = Array.from(deviceMap.values());
        if (devices.length === 0) {
          setParseError('矩阵 CSV 中未解析到任何有效设备行。');
          return;
        }
        const abnormalPoints = devices.reduce(
          (acc, d) => acc + d.points.filter(p => p.status !== 'NORMAL').length,
          0
        );
        setParsedPreview({
          fileName,
          formatLabel: `CSV 宽表矩阵 (${timeColIndices.length} 个时间列)`,
          targetDate: detectedDate,
          devices,
          totalPoints: devices.length * 288,
          abnormalPoints,
          warnings
        });
        return;
      }

      const colTime = findCol(['time', 'timestamp', '时间点', '打点时间', '时间']);
      const colStatus = findCol(['status', '状态', '运行状态', '打点状态']);
      const colPower = findCol(['powerkw', 'power', '有功功率', '功率']);
      const colSoc = findCol(['socpct', 'soc']);
      const colTemp = findCol(['tempc', 'temp', '温度']);
      const colAlarm = findCol(['alarmcode', 'alarm', '告警码', '故障码']);
      const colRemark = findCol(['remark', 'note', '备注', '说明']);

      if (colTime === -1 || colStatus === -1) {
        setParseError('长表 CSV 需包含「时间点 / time」与「状态 / status」列（或含 00:00~23:55 的宽表矩阵）。');
        return;
      }

      let validRows = 0;
      for (let r = 1; r < lines.length; r++) {
        const cols = parseCsvLine(lines[r]);
        const code = cols[colDeviceCode]?.trim();
        if (!code) continue;

        if (colDate !== -1 && cols[colDate]?.trim().length >= 10) {
          detectedDate = cols[colDate].trim().slice(0, 10);
        }

        const rawTime = cols[colTime]?.trim() || '';
        const slotIdx = timeToIndex(rawTime);
        if (slotIdx === null || slotIdx < 0 || slotIdx >= 288) continue;

        if (!deviceMap.has(code)) {
          const name = colDeviceName !== -1 && cols[colDeviceName] ? cols[colDeviceName].trim() : code;
          const devType = normalizeDeviceType(colDeviceType !== -1 ? cols[colDeviceType] : '', code);
          const subArray = colSubArray !== -1 && cols[colSubArray] ? cols[colSubArray].trim() : 'ARR-01';
          const essCode = colEss !== -1 && cols[colEss] ? cols[colEss].trim() : undefined;
          const ratedKw = devType === 'PCS_INVERTER' ? 625 : devType === 'BMS_CLUSTER' ? 312 : 2500;

          deviceMap.set(code, {
            deviceCode: code,
            deviceName: name,
            deviceType: devType,
            subArrayCode: subArray,
            essCode,
            ratedPowerKw: ratedKw,
            dataSource: 'LIVE_IMPORT',
            importBatchNo: batchNo,
            importedAt: nowStr,
            points: createEmpty288Points('NORMAL', ratedKw)
          });
        }

        const rec = deviceMap.get(code)!;
        const st = normalizeStatus(cols[colStatus]);
        const parsedPower = colPower !== -1 && cols[colPower] !== '' ? Number(cols[colPower]) : undefined;
        const parsedSoc = colSoc !== -1 && cols[colSoc] !== '' ? Number(cols[colSoc]) : undefined;
        const parsedTemp = colTemp !== -1 && cols[colTemp] !== '' ? Number(cols[colTemp]) : undefined;

        rec.points[slotIdx] = {
          index: slotIdx,
          time: indexToTime(slotIdx),
          status: st,
          powerKw: !Number.isNaN(parsedPower) ? parsedPower : rec.points[slotIdx].powerKw,
          socPct: !Number.isNaN(parsedSoc) ? parsedSoc : undefined,
          tempC: !Number.isNaN(parsedTemp) ? parsedTemp : undefined,
          alarmCode: colAlarm !== -1 && cols[colAlarm] ? cols[colAlarm].trim() : undefined,
          remark: colRemark !== -1 && cols[colRemark] ? cols[colRemark].trim() : undefined
        };
        validRows++;
      }

      const devices = Array.from(deviceMap.values());
      if (devices.length === 0 || validRows === 0) {
        setParseError('未能解析到有效的 5 分钟状态打点行，请检查时间格式是否为 HH:mm。');
        return;
      }

      if (validRows < devices.length * 288) {
        warnings.push(
          `文件包含 ${validRows} 条增量打点记录，未覆盖的 5 分钟时段已自动按「正常运行」补齐至 288 点/天。`
        );
      }

      const abnormalPoints = devices.reduce(
        (acc, d) => acc + d.points.filter(p => p.status !== 'NORMAL').length,
        0
      );

      setParsedPreview({
        fileName,
        formatLabel: `CSV 长表明细 (${validRows} 条原始打点)`,
        targetDate: detectedDate,
        devices,
        totalPoints: devices.length * 288,
        abnormalPoints,
        warnings
      });
    } catch (err: any) {
      setParseError(`文件解析失败：${err?.message || '请确认文件编码为 UTF-8 且格式正确'}`);
    }
  };

  const handleFileSelected = (file: File | undefined | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      parseLiveDeviceFile(file.name, String(e.target?.result || ''));
    };
    reader.onerror = () => setParseError('读取本地文件失败，请重试。');
    reader.readAsText(file, 'UTF-8');
  };

  const handleLoadSampleLiveFile = () => {
    const sampleTargets = baselineDevices.slice(0, 6);
    const lines: string[] = [
      'date,deviceCode,deviceName,deviceType,subArrayCode,essCode,time,status,powerKw,socPct,tempC,alarmCode,remark'
    ];
    sampleTargets.forEach((dev, dIdx) => {
      for (let idx = 0; idx < 288; idx++) {
        const t = indexToTime(idx);
        const hour = Math.floor((idx * 5) / 60);
        const loadRatio = hour >= 9 && hour <= 11 ? 0.88 : hour >= 18 && hour <= 21 ? 0.92 : 0.48;
        let st = 'NORMAL';
        let kw = Number(((dev.ratedPowerKw || 500) * loadRatio).toFixed(1));
        let alarm = '';
        let remark = '现网SCADA实采';
        if (dIdx === 0 && idx >= 114 && idx < 126) {
          st = 'FAULT';
          kw = 0;
          alarm = 'ALM-PCS-DC-OVP';
          remark = '现网实测：直流母线过压保护停机(60min)';
        } else if (dIdx === 1 && idx >= 156 && idx < 174) {
          st = 'ECO_STANDBY';
          kw = 0;
          alarm = 'ECO-AGC-LIMIT';
          remark = '现网实测：调度AGC受控限电待机(90min)';
        } else if (dIdx === 2 && idx >= 180 && idx < 192) {
          st = 'DEGRADED';
          kw = Number(((dev.ratedPowerKw || 500) * 0.35).toFixed(1));
          alarm = 'WARN-CELL-TEMP';
          remark = '现网实测：电芯温差偏大降额运行(60min)';
        } else if (dIdx === 3 && idx >= 60 && idx < 66) {
          st = 'OFFLINE';
          kw = 0;
          alarm = 'COMM-LOSS';
          remark = '现网实测：光纤环网闪断数据缺失(30min)';
        } else if (dIdx === 4 && idx >= 108 && idx < 120) {
          st = 'MAINTENANCE';
          kw = 0;
          alarm = 'MAINT-PLAN';
          remark = '现网实测：例行液冷滤网清洗停机(60min)';
        }
        lines.push(
          `${selectedDate},${dev.deviceCode},${dev.deviceName},${dev.deviceType},${dev.subArrayCode},${
            dev.essCode || ''
          },${t},${st},${kw},${dev.deviceType === 'BMS_CLUSTER' ? 62.5 : ''},31.2,${alarm},${remark}`
        );
      }
    });

    parseLiveDeviceFile(`${site.siteCode}_现网SCADA实测设备5分钟状态_${selectedDate}.csv`, lines.join('\n'));
  };

  const handleConfirmImport = () => {
    if (!parsedPreview) return;
    const { targetDate, devices, fileName, formatLabel, totalPoints, abnormalPoints } = parsedPreview;
    const batchNo = devices[0]?.importBatchNo || `LIVE-IMP-${Date.now().toString().slice(-6)}`;

    setImportedByDate(prev => {
      const existing = prev[targetDate];
      if (importMode === 'REPLACE' || !existing) {
        return {
          ...prev,
          [targetDate]: { mode: importMode, devices }
        };
      }
      const map = new Map<string, SiteDeviceStatusRecord>();
      existing.devices.forEach(d => map.set(d.deviceCode, d));
      devices.forEach(d => map.set(d.deviceCode, d));
      return {
        ...prev,
        [targetDate]: { mode: 'MERGE', devices: Array.from(map.values()) }
      };
    });

    const newBatch: DeviceImportBatch = {
      batchNo,
      fileName,
      targetDate,
      importedAt: getNowStr(),
      formatLabel,
      mode: importMode,
      deviceCount: devices.length,
      pointCount: totalPoints,
      abnormalPointCount: abnormalPoints
    };

    setImportHistory(prev => [newBatch, ...prev]);

    if (targetDate !== selectedDate) {
      onSelectDate(targetDate);
    }
    if (devices[0]) {
      setSelectedDeviceCode(devices[0].deviceCode);
      const firstAbn = devices[0].points.find(p => p.status !== 'NORMAL');
      setSelectedPointIdx(firstAbn ? firstAbn.index : 108);
      setExpandedNodes(prev => ({
        ...prev,
        STATION_COMMON: true,
        [devices[0].subArrayCode]: true,
        [`${devices[0].subArrayCode}::PCS`]: true,
        ...(devices[0].essCode ? { [devices[0].essCode]: true } : {})
      }));
    }
    onImportedDevicesChange?.(devices.length);

    setShowImportModal(false);
    setParsedPreview(null);
    triggerToast(
      `成功导入现网设备数据：${devices.length} 台设备 / ${totalPoints.toLocaleString()} 个 5 分钟打点（异常 ${abnormalPoints} 点）`
    );
  };

  const handleDownloadTemplate = () => {
    const sampleDevs = baselineDevices.slice(0, 3);
    const rows: string[] = [
      'date,deviceCode,deviceName,deviceType,subArrayCode,essCode,time,status,powerKw,socPct,tempC,alarmCode,remark'
    ];
    sampleDevs.forEach((dev, dIdx) => {
      for (let idx = 0; idx < 288; idx++) {
        const isFault = dIdx === 0 && idx >= 120 && idx < 126;
        const isDegraded = dIdx === 1 && idx >= 168 && idx < 174;
        const status = isFault ? 'FAULT' : isDegraded ? 'DEGRADED' : 'NORMAL';
        const kw = isFault ? 0 : isDegraded ? 240 : 520;
        const alarm = isFault ? 'ALM-PCS-001' : isDegraded ? 'WARN-TEMP-02' : '';
        const remark = isFault ? '故障跳闸示例' : isDegraded ? '温升限功率示例' : '';
        rows.push(
          `${selectedDate},${dev.deviceCode},${dev.deviceName},${dev.deviceType},${dev.subArrayCode},${
            dev.essCode || ''
          },${indexToTime(idx)},${status},${kw},${dev.deviceType === 'BMS_CLUSTER' ? 65 : ''},30.5,${alarm},${remark}`
        );
      }
    });

    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${site.siteCode}_现网设备5分钟状态打点导入模板_${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast('已下载标准现网设备 5 分钟状态导入模板 (CSV)');
  };

  const handleExportCurrentData = () => {
    const targetList = activeDevice ? [activeDevice] : filteredDevices;
    const rows: string[] = [
      'date,dataSource,deviceCode,deviceName,deviceType,subArrayCode,essCode,time,status,powerKw,socPct,tempC,alarmCode,remark'
    ];
    targetList.forEach(dev => {
      dev.points.forEach(p => {
        rows.push(
          [
            selectedDate,
            dev.dataSource === 'LIVE_IMPORT' ? '现网导入' : '系统基准',
            dev.deviceCode,
            `"${dev.deviceName}"`,
            dev.deviceType,
            dev.subArrayCode,
            dev.essCode || '',
            p.time,
            p.status,
            p.powerKw ?? '',
            p.socPct ?? '',
            p.tempC ?? '',
            p.alarmCode || '',
            p.remark ? `"${p.remark.replace(/"/g, '""')}"` : ''
          ].join(',')
        );
      });
    });

    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${site.siteName}_${activeDevice ? activeDevice.deviceCode : '全站设备'}_5分钟状态打点_${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast(
      `已导出${activeDevice ? `设备 ${activeDevice.deviceCode}` : ` ${targetList.length} 台设备`}的 24h 5 分钟状态打点明细 (CSV)`
    );
  };

  const handleClearImportedForDate = (targetDate: string) => {
    setImportedByDate(prev => {
      const next = { ...prev };
      delete next[targetDate];
      return next;
    });
    triggerToast(`已清空 ${targetDate} 的现网导入覆盖数据，恢复为系统采集基准`);
  };

  const renderDeviceIcon = (type: SiteDeviceStatusRecord['deviceType'], isSelected: boolean) => {
    const cls = `w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`;
    if (type === 'PCS_INVERTER') return <Zap className={cls} />;
    if (type === 'BMS_CLUSTER') return <BatteryCharging className={cls} />;
    if (type === 'EMS_HOST') return <Server className={cls} />;
    if (type === 'HVAC_COOLING') return <Wind className={cls} />;
    return <Cpu className={cls} />;
  };

  const renderTreeDeviceLeaf = (dev: SiteDeviceStatusRecord) => {
    const st = computeDeviceStats(dev);
    const isSelected = activeDevice?.deviceCode === dev.deviceCode;
    return (
      <button
        key={dev.deviceCode}
        type="button"
        onClick={() => handleSelectDeviceFromTree(dev)}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-all border ${
          isSelected
            ? 'bg-blue-50 border-blue-400 text-blue-900 shadow-2xs'
            : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_META[st.worstStatus].dotCls}`} />
          {renderDeviceIcon(dev.deviceType, isSelected)}
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-mono text-[11px] font-bold truncate">{dev.deviceCode}</span>
              {dev.dataSource === 'LIVE_IMPORT' && (
                <span className="px-1 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9px] font-bold shrink-0">
                  现网
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-500 truncate">{dev.deviceName}</div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div
            className={`font-mono text-[11px] font-bold ${
              st.availabilityPct >= site.slaThreshold ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {st.availabilityPct}%
          </div>
          {st.abnormalCount > 0 ? (
            <div className="text-[9px] font-mono text-rose-600 font-semibold">异{st.abnormalCount}点</div>
          ) : (
            <div className="text-[9px] text-emerald-600">全正常</div>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300 pb-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl border border-slate-700 flex items-center gap-2 text-xs font-semibold animate-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-blue-600" />
            </div>
            <h2 className="text-base font-bold text-slate-900">站点设备状态详情</h2>
            {kpiSummary.importedCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                已导入现网实测数据 ({kpiSummary.importedCount} 台设备)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                <Database className="w-3 h-3 text-slate-500" />
                系统基准数据 · 支持导入现网 5 分钟打点
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            在左侧设备目录树中选择任意设备，中间区域实时展示该设备全天 24h（288 个 5 分钟点）的状态打点与运行明细图。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500 font-medium">日期:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={e => e.target.value && onSelectDate(e.target.value)}
              className="bg-transparent font-mono font-bold text-slate-800 focus:outline-none cursor-pointer"
            />
          </div>

          <button
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>下载导入模板</span>
          </button>

          <button
            onClick={() => {
              setParsedPreview(null);
              setParseError(null);
              setShowImportModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>导入现网设备数据</span>
          </button>

          <button
            onClick={handleExportCurrentData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span>导出当前设备打点</span>
          </button>

          <button
            onClick={() => setShowHistoryModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors"
          >
            <History className="w-3.5 h-3.5 text-slate-600" />
            <span>导入批次</span>
            <span className="px-1.5 py-0.2 rounded-full bg-white text-slate-700 font-mono text-[10px] border border-slate-200">
              {importHistory.length}
            </span>
          </button>
        </div>
      </div>

      {/* 4 Compact Site Summary KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>站点设备总数</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-slate-900">{kpiSummary.totalDevices}</span>
            <span className="text-[11px] text-slate-500">台</span>
            <span className="ml-auto text-[11px] font-semibold text-emerald-700">
              现网导入 {kpiSummary.importedCount} 台
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>5 分钟有效打点覆盖率</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-emerald-700">{kpiSummary.coveragePct}%</span>
            <span className="text-[11px] font-mono text-slate-400">
              {kpiSummary.validPoints.toLocaleString()} / {kpiSummary.totalPoints.toLocaleString()} 点
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>全站当日综合可用度</span>
            <CheckCircle2 className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-xl font-bold font-mono ${
                kpiSummary.avgAvail >= site.slaThreshold ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {kpiSummary.avgAvail}%
            </span>
            <span className="text-[11px] font-mono text-slate-400">SLA {site.slaThreshold}%</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>全站异常状态打点</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5 font-mono text-sm">
            <span className="font-bold text-rose-600">
              {kpiSummary.faultPoints}
              <span className="text-[10px] font-sans font-normal text-slate-500 ml-0.5">故</span>
            </span>
            <span className="font-bold text-amber-600">
              {kpiSummary.degradedPoints}
              <span className="text-[10px] font-sans font-normal text-slate-500 ml-0.5">降</span>
            </span>
            <span className="font-bold text-cyan-600">
              {kpiSummary.ecoPoints}
              <span className="text-[10px] font-sans font-normal text-slate-500 ml-0.5">ECO</span>
            </span>
            <span className="font-bold text-slate-500">
              {kpiSummary.offlinePoints}
              <span className="text-[10px] font-sans font-normal text-slate-400 ml-0.5">缺</span>
            </span>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MASTER-DETAIL WORKSPACE: Left Device Directory Tree + Middle 24h View  */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-[315px_1fr] gap-4 items-start">
        {/* LEFT PANEL: 设备资产目录树 */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col lg:sticky lg:top-4">
          <div className="px-3.5 py-3 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold">站点设备目录树</span>
              <span className="px-1.5 py-0.2 rounded bg-white/15 font-mono text-[10px]">
                {filteredDevices.length}/{effectiveDevices.length}
              </span>
            </div>
            <button
              type="button"
              onClick={handleToggleAllTree}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-slate-200 transition-colors"
              title="全部展开 / 收起目录树"
            >
              <ChevronsUpDown className="w-3 h-3" />
              <span>展开/收起</span>
            </button>
          </div>

          {/* Tree Search & Quick Filter */}
          <div className="p-3 border-b border-slate-200 bg-slate-50/70 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="搜索设备编码 / 名称 / 告警码..."
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-500"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-white border border-slate-200 text-[11px] text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyAbnormal}
                  onChange={e => setOnlyAbnormal(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>仅看异常设备</span>
              </label>

              {kpiSummary.importedCount > 0 && (
                <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-semibold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyImported}
                    onChange={e => setOnlyImported(e.target.checked)}
                    className="rounded border-emerald-400 text-emerald-600"
                  />
                  <span>仅看现网导入</span>
                </label>
              )}
            </div>
          </div>

          {/* Tree Body */}
          <div className="p-2.5 max-h-[680px] overflow-y-auto space-y-2 text-xs">
            {/* Root Site Node Header */}
            <div className="px-2.5 py-2 rounded-lg bg-slate-100/90 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="font-bold text-slate-800 truncate">{site.siteName}</span>
              </div>
              <span className="font-mono text-[10px] font-bold text-slate-600 shrink-0">
                {selectedDate}
              </span>
            </div>

            {filteredDevices.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                未找到匹配的设备节点
              </div>
            ) : (
              <>
                {/* Branch 1: 站级公用设备 */}
                {directoryTree.stationCommon.length > 0 && (
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleNode('STATION_COMMON')}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 font-bold"
                    >
                      <span className="flex items-center gap-1.5">
                        {expandedNodes.STATION_COMMON ? (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        <Server className="w-3.5 h-3.5 text-slate-500" />
                        <span>站级公用设备</span>
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-mono text-[10px]">
                        {directoryTree.stationCommon.length}
                      </span>
                    </button>

                    {expandedNodes.STATION_COMMON && (
                      <div className="pl-3 space-y-1 border-l border-slate-200 ml-3">
                        {directoryTree.stationCommon.map(renderTreeDeviceLeaf)}
                      </div>
                    )}
                  </div>
                )}

                {/* Branch 2: Sub-Arrays -> PCS Group & ESS Containers -> BMS Clusters */}
                {directoryTree.subArrays.map(arr => {
                  const arrOpen = expandedNodes[arr.code] ?? true;
                  const pcsKey = `${arr.code}::PCS`;
                  const pcsOpen = expandedNodes[pcsKey] ?? false;

                  return (
                    <div key={arr.code} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleNode(arr.code)}
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/70 text-slate-800 font-bold"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          {arrOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_META[arr.worstStatus].dotCls}`} />
                          <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="truncate">
                            {arr.name} ({arr.code})
                          </span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          {arr.importedCount > 0 && (
                            <span className="px-1 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                              现网{arr.importedCount}
                            </span>
                          )}
                          <span className="px-1.5 py-0.2 rounded bg-white border border-slate-200 text-slate-600 font-mono text-[10px]">
                            {arr.totalDevices}
                          </span>
                        </span>
                      </button>

                      {arrOpen && (
                        <div className="pl-3 space-y-1.5 border-l border-slate-200 ml-3 pt-0.5">
                          {/* Sub-array PCS Group */}
                          {arr.pcsDevices.length > 0 && (
                            <div className="space-y-1">
                              <button
                                type="button"
                                onClick={() => toggleNode(pcsKey)}
                                className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                              >
                                <span className="flex items-center gap-1.5">
                                  {pcsOpen ? (
                                    <ChevronDown className="w-3 h-3 text-slate-400" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3 text-slate-400" />
                                  )}
                                  <Zap className="w-3 h-3 text-amber-500" />
                                  <span>PCS 变流器单元</span>
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  {arr.pcsDevices.length} 台
                                </span>
                              </button>

                              {pcsOpen && (
                                <div className="pl-2.5 space-y-1 border-l border-slate-200 ml-2.5">
                                  {arr.pcsDevices.map(renderTreeDeviceLeaf)}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Sub-array ESS Containers */}
                          {arr.essList.map(ess => {
                            const essOpen = expandedNodes[ess.code] ?? false;
                            return (
                              <div key={ess.code} className="space-y-1">
                                <button
                                  type="button"
                                  onClick={() => toggleNode(ess.code)}
                                  className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                                >
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    {essOpen ? (
                                      <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                                    ) : (
                                      <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                                    )}
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_META[ess.worstStatus].dotCls}`}
                                    />
                                    <Box className="w-3 h-3 text-cyan-600 shrink-0" />
                                    <span className="truncate">{ess.code}</span>
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-500 shrink-0">
                                    {ess.devices.length} 簇
                                  </span>
                                </button>

                                {essOpen && (
                                  <div className="pl-2.5 space-y-1 border-l border-slate-200 ml-2.5">
                                    {ess.devices.map(renderTreeDeviceLeaf)}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Any other ungrouped devices in this sub-array */}
                          {arr.otherDevices.length > 0 && (
                            <div className="space-y-1">{arr.otherDevices.map(renderTreeDeviceLeaf)}</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* MIDDLE / MAIN PANEL: 选中设备的 24h 打点和明细图展示区 */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden min-w-0">
          {!activeDevice || !activeDeviceStats ? (
            <div className="py-20 text-center text-sm text-slate-400">
              请在左侧设备目录树中选择一台设备，查看其 24h 状态打点与运行明细图
            </div>
          ) : (
            <>
              {/* Active Device Header */}
              <div className="px-5 py-4 bg-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${STATUS_META[activeDeviceStats.worstStatus].dotCls}`}
                    />
                    <span className="font-mono font-bold text-base text-white">
                      {activeDevice.deviceCode}
                    </span>
                    <span className="text-xs text-slate-300 truncate">{activeDevice.deviceName}</span>
                    <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-semibold text-cyan-200">
                      {DEVICE_TYPE_LABELS[activeDevice.deviceType]}
                    </span>
                    {activeDevice.dataSource === 'LIVE_IMPORT' ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                        现网导入 ({activeDevice.importBatchNo})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-slate-300 text-[11px]">
                        系统采集基准
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300 font-mono">
                    <span>
                      归属路径:{' '}
                      <strong className="text-white">
                        {activeDevice.subArrayCode === 'STATION' ? '站级公用' : activeDevice.subArrayCode}
                        {activeDevice.essCode ? ` / ${activeDevice.essCode}` : ''}
                      </strong>
                    </span>
                    <span>
                      当日可用度:{' '}
                      <strong
                        className={
                          activeDeviceStats.availabilityPct >= site.slaThreshold
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }
                      >
                        {activeDeviceStats.availabilityPct}%
                      </strong>
                    </span>
                    <span>
                      额定功率: <strong className="text-white">{activeDevice.ratedPowerKw || '-'} kW</strong>
                    </span>
                  </div>
                </div>

                {/* View Mode Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
                    <button
                      type="button"
                      onClick={() => setMiddleViewMode('visual')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                        middleViewMode === 'visual'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>24h 打点与明细图</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMiddleViewMode('daily')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                        middleViewMode === 'daily'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span>日级统计</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMiddleViewMode('table')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                        middleViewMode === 'table'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>逐点明细表</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Status Distribution Summary Strip + Time Window Zoom */}
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { key: 'NORMAL', count: activeDeviceStats.normal },
                      { key: 'FAULT', count: activeDeviceStats.fault },
                      { key: 'DEGRADED', count: activeDeviceStats.degraded },
                      { key: 'ECO_STANDBY', count: activeDeviceStats.eco },
                      { key: 'MAINTENANCE', count: activeDeviceStats.maintenance },
                      { key: 'OFFLINE', count: activeDeviceStats.offline }
                    ] as const
                  ).map(item => (
                    <span
                      key={item.key}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                        STATUS_META[item.key].badgeCls
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${STATUS_META[item.key].dotCls}`} />
                      <span>{STATUS_META[item.key].shortLabel}</span>
                      <span className="font-mono font-bold">{item.count}</span>
                    </span>
                  ))}
                </div>

                {middleViewMode !== 'daily' && (
                  <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
                    {TIME_WINDOWS.map(win => (
                      <button
                        key={win.id}
                        type="button"
                        onClick={() => setTimeWindowId(win.id)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                          timeWindowId === win.id
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {win.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Middle Workspace Content */}
              <div className="p-5 space-y-5">
                {/* Selected 5-Min Point Telemetry Inspection Banner (for single-day views) */}
                {middleViewMode !== 'daily' && inspectedPoint && (
                  <div className="bg-blue-50/50 border border-blue-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                      <div>
                        <div className="text-[10px] text-slate-500">当前选中 5 分钟打点时刻</div>
                        <div className="font-mono font-bold text-slate-900 text-sm mt-0.5">
                          {selectedDate} {inspectedPoint.time} ~ {indexToTime(Math.min(287, inspectedPoint.index + 1))}
                        </div>
                      </div>
                      <div className="h-7 w-px bg-blue-200" />
                      <div>
                        <div className="text-[10px] text-slate-500">运行状态</div>
                        <div className="mt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${
                              STATUS_META[inspectedPoint.status].badgeCls
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${STATUS_META[inspectedPoint.status].dotCls}`} />
                            {STATUS_META[inspectedPoint.status].label}
                          </span>
                        </div>
                      </div>
                      <div className="h-7 w-px bg-blue-200" />
                      <div>
                        <div className="text-[10px] text-slate-500">有功功率</div>
                        <div className="font-mono font-bold text-slate-900 mt-0.5">
                          {inspectedPoint.powerKw !== undefined ? `${inspectedPoint.powerKw} kW` : '-'}
                        </div>
                      </div>
                      {inspectedPoint.socPct !== undefined && (
                        <>
                          <div className="h-7 w-px bg-blue-200" />
                          <div>
                            <div className="text-[10px] text-slate-500">SOC</div>
                            <div className="font-mono font-bold text-blue-700 mt-0.5">{inspectedPoint.socPct}%</div>
                          </div>
                        </>
                      )}
                      {inspectedPoint.tempC !== undefined && (
                        <>
                          <div className="h-7 w-px bg-blue-200" />
                          <div>
                            <div className="text-[10px] text-slate-500">监测温度</div>
                            <div className="font-mono font-bold text-slate-900 mt-0.5">{inspectedPoint.tempC} ℃</div>
                          </div>
                        </>
                      )}
                      {inspectedPoint.alarmCode && (
                        <>
                          <div className="h-7 w-px bg-blue-200" />
                          <div>
                            <div className="text-[10px] text-slate-500">告警/事件码</div>
                            <div className="font-mono font-bold text-rose-700 mt-0.5">{inspectedPoint.alarmCode}</div>
                          </div>
                        </>
                      )}
                    </div>
                    {inspectedPoint.remark && (
                      <div className="text-[11px] text-slate-700 bg-white px-2.5 py-1 rounded border border-blue-200">
                        {inspectedPoint.remark}
                      </div>
                    )}
                  </div>
                )}

                {middleViewMode === 'visual' ? (
                  <>
                    {/* Section 1: 24h Continuous 5-Minute Status Ribbon */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">
                          24h 连续 5 分钟状态打点轴（{visibleActivePoints.length} 个时间片）
                        </span>
                        <span className="text-[11px] text-slate-400">点击任意色块定位该时刻遥测详情</span>
                      </div>

                      <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                        <div className="flex items-stretch h-8 w-full rounded-md overflow-hidden border border-slate-300/80 bg-white">
                          {visibleActivePoints.map(pt => (
                            <button
                              key={pt.index}
                              type="button"
                              onClick={() => setSelectedPointIdx(pt.index)}
                              title={`${selectedDate} ${pt.time} | ${STATUS_META[pt.status].label} | ${
                                pt.powerKw ?? 0
                              } kW${pt.alarmCode ? ` | ${pt.alarmCode}` : ''}`}
                              className={`flex-1 h-full transition-opacity hover:opacity-80 focus:outline-none ${
                                STATUS_META[pt.status].barColor
                              } ${
                                inspectedPoint?.index === pt.index
                                  ? 'ring-2 ring-slate-900 z-10'
                                  : ''
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 px-0.5">
                          <span>{indexToTime(activeTimeWindow.startIdx)}</span>
                          <span>
                            {indexToTime(Math.floor((activeTimeWindow.startIdx + activeTimeWindow.endIdx) * 0.25))}
                          </span>
                          <span>
                            {indexToTime(Math.floor((activeTimeWindow.startIdx + activeTimeWindow.endIdx) * 0.5))}
                          </span>
                          <span>
                            {indexToTime(Math.floor((activeTimeWindow.startIdx + activeTimeWindow.endIdx) * 0.75))}
                          </span>
                          <span>
                            {activeTimeWindow.endIdx === 288 ? '23:55' : indexToTime(activeTimeWindow.endIdx - 1)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: 24h Contract/Cumulative Availability Curves + Interruption & Period Availability Bars */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-800">
                            24h 设备可用度与中断时长综合明细图
                          </span>
                          <span className="text-[11px] text-slate-400">
                            （合同可用度曲线 · 累计可用度曲线 · 时段实际可用度柱状图 · 中断时长柱状图）
                          </span>
                        </div>

                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setChartGranularity('hourly')}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                              chartGranularity === 'hourly'
                                ? 'bg-white text-blue-700 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            按小时 (24时段)
                          </button>
                          <button
                            type="button"
                            onClick={() => setChartGranularity('5min')}
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                              chartGranularity === '5min'
                                ? 'bg-white text-blue-700 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            按 5 分钟 (288点)
                          </button>
                        </div>
                      </div>

                      {/* Custom Crisp Legend */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span className="w-3 h-2.5 rounded-xs bg-sky-400/50 border border-sky-500 inline-block" />
                            <span>时段实际可用度 (%)</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span className="w-3 h-2.5 rounded-xs bg-rose-500 inline-block" />
                            <span>中断时长 (min)</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span className="w-4 h-0.5 bg-blue-700 inline-block rounded-full" />
                            <span>累计可用度曲线 (%)</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span className="w-4 h-0 border-t-2 border-dashed border-amber-500 inline-block" />
                            <span>合同可用度曲线 ({site.slaThreshold}%)</span>
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          点击柱体或曲线点可联动上方 5 分钟遥测栏
                        </span>
                      </div>

                      <div className="h-[260px] w-full rounded-xl border border-slate-200 bg-white p-3">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart
                            data={chartData}
                            margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                            onClick={state => {
                              const rawIdx = state?.activeTooltipIndex;
                              const chartIdx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
                              const item = !Number.isNaN(chartIdx) ? chartData[chartIdx] : undefined;
                              if (item && typeof item.focusPointIndex === 'number') {
                                setSelectedPointIdx(item.focusPointIndex);
                              }
                            }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis
                              dataKey="time"
                              tick={{ fontSize: 10, fill: '#64748b' }}
                              interval={
                                chartGranularity === 'hourly'
                                  ? 0
                                  : Math.max(1, Math.floor(chartData.length / 12))
                              }
                            />
                            <YAxis
                              yAxisId="avail"
                              orientation="left"
                              domain={[0, 100]}
                              tick={{ fontSize: 10, fill: '#475569' }}
                              width={44}
                              unit="%"
                            />
                            <YAxis
                              yAxisId="mins"
                              orientation="right"
                              domain={[0, maxInterruptAxis]}
                              tick={{ fontSize: 10, fill: '#e11d48' }}
                              width={44}
                              unit="m"
                            />
                            <RechartsTooltip
                              content={({ active, payload }) => {
                                if (!active || !payload || !payload[0]) return null;
                                const d = payload[0].payload;
                                const meta = STATUS_META[d.status as DevicePointStatus];
                                const isBelowSla = d.cumulativeAvailabilityPct < d.contractSlaPct;
                                return (
                                  <div className="bg-slate-900 text-white rounded-lg px-3.5 py-2.5 shadow-xl border border-slate-700 text-[11px] space-y-1.5 min-w-[220px]">
                                    <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-1">
                                      <span className="font-mono font-bold text-cyan-300">
                                        {selectedDate} {d.rangeLabel}
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold">
                                        <span className={`w-2 h-2 rounded-full ${meta.dotCls}`} />
                                        {meta.shortLabel}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono">
                                      <span className="text-sky-300">时段实际可用度:</span>
                                      <span className="text-right font-bold text-sky-200">
                                        {d.periodAvailabilityPct}%
                                      </span>
                                      <span className="text-blue-300">累计可用度:</span>
                                      <span
                                        className={`text-right font-bold ${
                                          isBelowSla ? 'text-rose-300' : 'text-emerald-300'
                                        }`}
                                      >
                                        {d.cumulativeAvailabilityPct}%
                                      </span>
                                      <span className="text-amber-300">合同可用度曲线:</span>
                                      <span className="text-right font-bold text-amber-200">
                                        {d.contractSlaPct}%
                                      </span>
                                      <span className="text-rose-300">中断时长:</span>
                                      <span className="text-right font-bold text-rose-300">
                                        {d.interruptionMins} min
                                      </span>
                                      <span className="text-slate-400">
                                        {chartGranularity === 'hourly' ? '时段均功率:' : '当前功率:'}
                                      </span>
                                      <span className="text-right text-slate-200">{d.powerKw} kW</span>
                                    </div>
                                    {d.alarmCode && (
                                      <div className="pt-1 border-t border-slate-700 text-[10px] font-mono text-rose-300">
                                        关联告警: {d.alarmCode}
                                      </div>
                                    )}
                                    {d.remark && <div className="text-[10px] text-slate-300">{d.remark}</div>}
                                  </div>
                                );
                              }}
                            />

                            {/* 时段实际可用度柱状图 */}
                            <Bar
                              yAxisId="avail"
                              dataKey="periodAvailabilityPct"
                              name="时段实际可用度 (%)"
                              fill="#38bdf8"
                              fillOpacity={0.35}
                              stroke="#0284c7"
                              strokeWidth={chartGranularity === 'hourly' ? 1 : 0}
                              radius={[3, 3, 0, 0]}
                              barSize={chartGranularity === 'hourly' ? 16 : 4}
                              isAnimationActive={false}
                            />

                            {/* 中断时长柱状图 */}
                            <Bar
                              yAxisId="mins"
                              dataKey="interruptionMins"
                              name="中断时长 (min)"
                              fill="#f43f5e"
                              fillOpacity={0.85}
                              radius={[3, 3, 0, 0]}
                              barSize={chartGranularity === 'hourly' ? 10 : 4}
                              isAnimationActive={false}
                            />

                            {/* 合同可用度曲线 */}
                            <Line
                              yAxisId="avail"
                              type="monotone"
                              dataKey="contractSlaPct"
                              name="合同可用度 (%)"
                              stroke="#f59e0b"
                              strokeWidth={2}
                              strokeDasharray="6 4"
                              dot={false}
                              activeDot={{ r: 3.5, fill: '#f59e0b', stroke: '#ffffff', strokeWidth: 1 }}
                              isAnimationActive={false}
                            />

                            {/* 累计可用度曲线 */}
                            <Line
                              yAxisId="avail"
                              type="monotone"
                              dataKey="cumulativeAvailabilityPct"
                              name="累计可用度 (%)"
                              stroke="#1d4ed8"
                              strokeWidth={2.5}
                              dot={
                                chartGranularity === 'hourly'
                                  ? { r: 2.5, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 1 }
                                  : false
                              }
                              activeDot={{ r: 4.5, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 1.5 }}
                              isAnimationActive={false}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Section 3: 24h x 12 Five-Minute Status Heatmap Grid */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800">
                          24h 逐时 5 分钟状态打点矩阵（每小时 12 点：:00 ~ :55）
                        </span>
                        <span className="text-[11px] text-slate-400">
                          异常小时自动高亮边框，点击任意 5 分钟格联动上方遥测栏
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                        {Array.from({ length: 24 }, (_, hour) => {
                          const start = hour * 12;
                          const hourPoints = activeDevice.points.slice(start, start + 12);
                          const inWindow =
                            start >= activeTimeWindow.startIdx && start < activeTimeWindow.endIdx;
                          if (!inWindow) return null;
                          const hourHasAbnormal = hourPoints.some(p => p.status !== 'NORMAL');
                          return (
                            <div
                              key={hour}
                              className={`flex items-center gap-2 p-2 rounded-lg border ${
                                hourHasAbnormal
                                  ? 'border-amber-300 bg-amber-50/35'
                                  : 'border-slate-200 bg-slate-50/50'
                              }`}
                            >
                              <span className="font-mono text-[11px] font-bold text-slate-600 w-10 shrink-0">
                                {String(hour).padStart(2, '0')}h
                              </span>
                              <div className="grid grid-cols-12 gap-1 flex-1">
                                {hourPoints.map(pt => (
                                  <button
                                    key={pt.index}
                                    type="button"
                                    onClick={() => setSelectedPointIdx(pt.index)}
                                    title={`${pt.time} | ${STATUS_META[pt.status].label} | ${pt.powerKw ?? 0} kW${
                                      pt.alarmCode ? ` | ${pt.alarmCode}` : ''
                                    }`}
                                    className={`h-5 rounded-xs transition-transform hover:scale-110 ${
                                      STATUS_META[pt.status].cellBg
                                    } ${
                                      inspectedPoint?.index === pt.index
                                        ? 'ring-2 ring-slate-900 ring-offset-1 scale-105'
                                        : ''
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : middleViewMode === 'daily' ? (
                  /* Daily Statistics Mode: 多日级统计展示（趋势图 + 逐日汇总明细表） */
                  <div className="space-y-5">
                    {/* Range Selector & Export Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-700 inline-flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-blue-600" />
                          <span>统计周期（截至 {selectedDate}）:</span>
                        </span>
                        {([7, 15, 30] as const).map(days => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => setDailyRangeDays(days)}
                            className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                              dailyRangeDays === days
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            近 {days} 天
                          </button>
                        ))}
                        {dailySummary.importedDays > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold">
                            含现网实测导入 {dailySummary.importedDays} 天
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleExportDailyStatsCsv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-600" />
                        <span>导出日级统计 (CSV)</span>
                      </button>
                    </div>

                    {/* 4 Daily-Period KPI Cards */}
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                        <div className="text-[11px] text-slate-500 font-medium">
                          近 {dailyRangeDays} 日累计可用度
                        </div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span
                            className={`text-xl font-bold font-mono ${
                              dailySummary.cumulativeAvail >= site.slaThreshold
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                            }`}
                          >
                            {dailySummary.cumulativeAvail}%
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            合同 {site.slaThreshold}%
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          达标天数: <strong className="text-emerald-700 font-mono">{dailySummary.fulfilledDays}</strong> /{' '}
                          {dailySummary.days} 天
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                        <div className="text-[11px] text-slate-500 font-medium">区间累计中断时长</div>
                        <div className="mt-1 flex items-baseline gap-1.5">
                          <span className="text-xl font-bold font-mono text-rose-600">
                            {dailySummary.totalInterruptMins}
                          </span>
                          <span className="text-xs text-slate-500">min</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          日均中断: <span className="font-mono font-semibold text-slate-700">{dailySummary.avgDailyInterruptMins} min/天</span>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                        <div className="text-[11px] text-slate-500 font-medium">区间有效打点覆盖率</div>
                        <div className="mt-1 flex items-baseline gap-1.5">
                          <span className="text-xl font-bold font-mono text-blue-700">
                            {dailySummary.avgCoveragePct}%
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          统计粒度: 每日 288 个 5 分钟点
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                        <div className="text-[11px] text-slate-500 font-medium">区间异常打点累计</div>
                        <div className="mt-1 flex items-baseline gap-2.5 font-mono text-sm">
                          <span className="font-bold text-rose-600">
                            {dailySummary.totalFaultPts}
                            <span className="text-[10px] font-sans font-normal text-slate-500 ml-0.5">故</span>
                          </span>
                          <span className="font-bold text-amber-600">
                            {dailySummary.totalDegradedPts}
                            <span className="text-[10px] font-sans font-normal text-slate-500 ml-0.5">降</span>
                          </span>
                          <span className="font-bold text-cyan-600">
                            {dailySummary.totalEcoPts}
                            <span className="text-[10px] font-sans font-normal text-slate-500 ml-0.5">ECO</span>
                          </span>
                          <span className="font-bold text-slate-500">
                            {dailySummary.totalOfflinePts}
                            <span className="text-[10px] font-sans font-normal text-slate-400 ml-0.5">缺</span>
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          点击图表或列表日期可下钻 24h 明细
                        </div>
                      </div>
                    </div>

                    {/* Daily Dual-Axis ComposedChart */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800">
                          设备日级可用度与中断时长统计图（近 {dailyRangeDays} 天）
                        </span>
                        <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-3 h-2.5 rounded-xs bg-sky-400/50 border border-sky-500 inline-block" />
                            <span>当日实际可用度 (%)</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-3 h-2.5 rounded-xs bg-rose-500 inline-block" />
                            <span>当日中断时长 (min)</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-4 h-0.5 bg-blue-700 inline-block rounded-full" />
                            <span>累计可用度曲线 (%)</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-4 h-0 border-t-2 border-dashed border-amber-500 inline-block" />
                            <span>合同可用度 ({site.slaThreshold}%)</span>
                          </span>
                        </div>
                      </div>

                      <div className="h-[260px] w-full rounded-xl border border-slate-200 bg-white p-3">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart
                            data={dailyStatsSeries}
                            margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                            onClick={state => {
                              const rawIdx = state?.activeTooltipIndex;
                              const idx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
                              const item = !Number.isNaN(idx) ? dailyStatsSeries[idx] : undefined;
                              if (item?.date) {
                                onSelectDate(item.date);
                                setMiddleViewMode('visual');
                              }
                            }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                            <XAxis
                              dataKey="shortDate"
                              tick={{ fontSize: 10, fill: '#64748b' }}
                              interval={dailyRangeDays === 30 ? 2 : 0}
                            />
                            <YAxis
                              yAxisId="avail"
                              orientation="left"
                              domain={[0, 100]}
                              tick={{ fontSize: 10, fill: '#475569' }}
                              width={44}
                              unit="%"
                            />
                            <YAxis
                              yAxisId="mins"
                              orientation="right"
                              domain={[0, dailySummary.maxDailyInterrupt]}
                              tick={{ fontSize: 10, fill: '#e11d48' }}
                              width={44}
                              unit="m"
                            />
                            <RechartsTooltip
                              content={({ active, payload }) => {
                                if (!active || !payload || !payload[0]) return null;
                                const d = payload[0].payload;
                                return (
                                  <div className="bg-slate-900 text-white rounded-lg px-3.5 py-2.5 shadow-xl border border-slate-700 text-[11px] space-y-1.5 min-w-[220px]">
                                    <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-1">
                                      <span className="font-mono font-bold text-cyan-300">{d.date}</span>
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                                          d.dataSource === 'LIVE_IMPORT'
                                            ? 'bg-emerald-500/25 text-emerald-200'
                                            : 'bg-white/10 text-slate-300'
                                        }`}
                                      >
                                        {d.dataSource === 'LIVE_IMPORT' ? '现网导入' : '系统基准'}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono">
                                      <span className="text-sky-300">当日实际可用度:</span>
                                      <span className="text-right font-bold text-sky-200">
                                        {d.dailyAvailabilityPct}%
                                      </span>
                                      <span className="text-blue-300">区间累计可用度:</span>
                                      <span className="text-right font-bold text-blue-200">
                                        {d.cumulativeAvailabilityPct}%
                                      </span>
                                      <span className="text-amber-300">合同可用度门槛:</span>
                                      <span className="text-right font-bold text-amber-200">
                                        {d.contractSlaPct}%
                                      </span>
                                      <span className="text-rose-300">当日中断时长:</span>
                                      <span className="text-right font-bold text-rose-300">
                                        {d.interruptMins} min
                                      </span>
                                      <span className="text-slate-400">有效打点覆盖率:</span>
                                      <span className="text-right text-slate-200">{d.coveragePct}%</span>
                                    </div>
                                    <div className="text-[10px] text-cyan-200 pt-1 border-t border-slate-700">
                                      点击该日期柱体可下钻查看当日 24h 5 分钟打点
                                    </div>
                                  </div>
                                );
                              }}
                            />

                            <Bar
                              yAxisId="avail"
                              dataKey="dailyAvailabilityPct"
                              name="当日实际可用度 (%)"
                              fill="#38bdf8"
                              fillOpacity={0.35}
                              stroke="#0284c7"
                              strokeWidth={1}
                              radius={[3, 3, 0, 0]}
                              barSize={dailyRangeDays === 30 ? 8 : 16}
                              isAnimationActive={false}
                            />
                            <Bar
                              yAxisId="mins"
                              dataKey="interruptMins"
                              name="当日中断时长 (min)"
                              fill="#f43f5e"
                              fillOpacity={0.85}
                              radius={[3, 3, 0, 0]}
                              barSize={dailyRangeDays === 30 ? 6 : 10}
                              isAnimationActive={false}
                            />
                            <Line
                              yAxisId="avail"
                              type="monotone"
                              dataKey="contractSlaPct"
                              name="合同可用度 (%)"
                              stroke="#f59e0b"
                              strokeWidth={2}
                              strokeDasharray="6 4"
                              dot={false}
                              isAnimationActive={false}
                            />
                            <Line
                              yAxisId="avail"
                              type="monotone"
                              dataKey="cumulativeAvailabilityPct"
                              name="累计可用度 (%)"
                              stroke="#1d4ed8"
                              strokeWidth={2.5}
                              dot={{ r: 2.5, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 1 }}
                              activeDot={{ r: 4.5, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 1.5 }}
                              isAnimationActive={false}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Daily Breakdown Table */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">逐日设备状态统计明细表</span>
                        <span className="text-[11px] text-slate-400">
                          共 {dailyStatsSeries.length} 天 · 支持点击「查看 24h」下钻单日 5 分钟打点
                        </span>
                      </div>

                      <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[360px] overflow-y-auto">
                        <table className="w-full text-left text-xs text-slate-700">
                          <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600 sticky top-0">
                            <tr>
                              <th className="py-2.5 px-3">统计日期</th>
                              <th className="py-2.5 px-3">数据来源</th>
                              <th className="py-2.5 px-3 text-right">当日实际可用度</th>
                              <th className="py-2.5 px-3 text-right">区间累计可用度</th>
                              <th className="py-2.5 px-3 text-right">中断时长</th>
                              <th className="py-2.5 px-3">5 分钟状态分布 (288点)</th>
                              <th className="py-2.5 px-3 text-right">打点覆盖率</th>
                              <th className="py-2.5 px-3 text-center">SLA 结论</th>
                              <th className="py-2.5 px-3 text-center">下钻</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {[...dailyStatsSeries].reverse().map(d => (
                              <tr
                                key={d.date}
                                className={`transition-colors ${
                                  d.date === selectedDate
                                    ? 'bg-blue-50/70'
                                    : !d.isFulfilled
                                    ? 'bg-rose-50/20 hover:bg-rose-50/40'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                                  <span>{d.date}</span>
                                  {d.date === selectedDate && (
                                    <span className="ml-1.5 px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 text-[9px] font-sans font-bold">
                                      当前日
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3">
                                  {d.dataSource === 'LIVE_IMPORT' ? (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                      现网导入
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                                      系统基准
                                    </span>
                                  )}
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-mono font-bold ${
                                    d.isFulfilled ? 'text-emerald-700' : 'text-rose-600'
                                  }`}
                                >
                                  {d.dailyAvailabilityPct}%
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-semibold text-blue-700">
                                  {d.cumulativeAvailabilityPct}%
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                                  {d.interruptMins > 0 ? `${d.interruptMins} min` : '0 min'}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[10px] whitespace-nowrap">
                                  <span className="text-emerald-700 mr-1.5">正{d.normal}</span>
                                  {d.fault > 0 && <span className="text-rose-600 font-bold mr-1.5">故{d.fault}</span>}
                                  {d.degraded > 0 && <span className="text-amber-700 font-bold mr-1.5">降{d.degraded}</span>}
                                  {d.eco > 0 && <span className="text-cyan-700 mr-1.5">ECO{d.eco}</span>}
                                  {d.maintenance > 0 && <span className="text-blue-600 mr-1.5">修{d.maintenance}</span>}
                                  {d.offline > 0 && <span className="text-slate-500">缺{d.offline}</span>}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                                  {d.coveragePct}%
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                      d.isFulfilled
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}
                                  >
                                    {d.isFulfilled ? '达标' : '低于门槛'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectDate(d.date);
                                      setMiddleViewMode('visual');
                                    }}
                                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-bold transition-colors"
                                  >
                                    <span>24h打点</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Table Mode: 288 5-Minute Points Detail Table */
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <label className="inline-flex items-center gap-1.5 text-slate-700 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={tableOnlyAbnormal}
                          onChange={e => setTableOnlyAbnormal(e.target.checked)}
                          className="rounded border-slate-300 text-blue-600"
                        />
                        <span>仅展示异常状态打点（故障 / 降额 / 检修 / ECO / 缺失）</span>
                      </label>
                      <span className="text-slate-500 font-mono">
                        显示 {tablePoints.length} 条 5 分钟打点明细
                      </span>
                    </div>

                    <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[520px] overflow-y-auto">
                      <table className="w-full text-left text-xs text-slate-700">
                        <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600 sticky top-0">
                          <tr>
                            <th className="py-2.5 px-3">点序</th>
                            <th className="py-2.5 px-3">打点时刻</th>
                            <th className="py-2.5 px-3">状态</th>
                            <th className="py-2.5 px-3 text-right">有功功率 (kW)</th>
                            <th className="py-2.5 px-3 text-right">温度 (℃)</th>
                            <th className="py-2.5 px-3">告警/事件码</th>
                            <th className="py-2.5 px-3">现网备注</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {tablePoints.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-10 text-center text-slate-400">
                                当前筛选时段内无异常打点，全部处于正常运行状态
                              </td>
                            </tr>
                          ) : (
                            tablePoints.map(pt => (
                              <tr
                                key={pt.index}
                                onClick={() => setSelectedPointIdx(pt.index)}
                                className={`cursor-pointer transition-colors ${
                                  inspectedPoint?.index === pt.index
                                    ? 'bg-blue-50/75'
                                    : pt.status !== 'NORMAL'
                                    ? 'bg-rose-50/20 hover:bg-rose-50/40'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-2 px-3 font-mono text-slate-400">#{pt.index + 1}</td>
                                <td className="py-2 px-3 font-mono font-bold text-slate-800">
                                  {selectedDate} {pt.time}
                                </td>
                                <td className="py-2 px-3">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                                      STATUS_META[pt.status].badgeCls
                                    }`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META[pt.status].dotCls}`} />
                                    {STATUS_META[pt.status].label}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-right font-mono">
                                  {pt.powerKw !== undefined ? pt.powerKw : '-'}
                                </td>
                                <td className="py-2 px-3 text-right font-mono">
                                  {pt.tempC !== undefined ? pt.tempC : '-'}
                                </td>
                                <td className="py-2 px-3 font-mono text-[11px] text-rose-700">
                                  {pt.alarmCode || '-'}
                                </td>
                                <td className="py-2 px-3 text-[11px] text-slate-500">{pt.remark || '-'}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODAL 1: Import Live-Network Site Device 5-Min Data                    */}
      {/* ===================================================================== */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm">导入现网实际设备状态数据（5 分钟打点）</h3>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="p-1 rounded text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs overflow-y-auto">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3.5 space-y-2 text-blue-900">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-blue-600" />
                    <span>支持现网 SCADA / EMS 导出的 CSV（长表明细 / 288列宽表矩阵）及 JSON 文件</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadTemplate}
                      className="px-2.5 py-1 rounded bg-white hover:bg-blue-100 text-blue-700 border border-blue-300 font-semibold text-[11px]"
                    >
                      下载 CSV 模板
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSampleLiveFile}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px]"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>一键载入现网示例数据</span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-blue-800/90 leading-relaxed">
                  状态值自动兼容中英文编码（如 <span className="font-mono font-semibold">NORMAL/正常、FAULT/故障、DEGRADED/降额、MAINTENANCE/检修、ECO_STANDBY/ECO、OFFLINE/缺失</span>）。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setImportMode('MERGE')}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    importMode === 'MERGE'
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold text-slate-900">合并覆盖更新（推荐）</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    按设备编码覆盖更新导入设备，未在文件中的设备保留原数据
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('REPLACE')}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    importMode === 'REPLACE'
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold text-slate-900">全量替换当日设备清单</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    当日目录树仅展示本次导入的现网实际设备及 5 分钟状态打点
                  </div>
                </button>
              </div>

              <div
                onDragOver={e => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={e => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-7 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json,.txt"
                  className="hidden"
                  onChange={e => {
                    handleFileSelected(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <UploadCloud className="w-9 h-9 text-blue-500 mx-auto mb-2" />
                <div className="text-sm font-bold text-slate-800">
                  点击选择本地文件，或将现网设备 5 分钟状态文件拖拽至此
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  支持 .csv / .json 格式（UTF-8 编码），自动解析每台设备的 00:00 ~ 23:55 共 288 个状态点
                </div>
              </div>

              {parseError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {parsedPreview && (
                <div className="border border-emerald-200 bg-emerald-50/30 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <FileCheck2 className="w-4 h-4 text-emerald-600" />
                      <span className="font-bold text-emerald-900">解析校验通过：{parsedPreview.fileName}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                      {parsedPreview.formatLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-white rounded-lg p-2 border border-emerald-200">
                      <div className="text-[10px] text-slate-400">目标日期</div>
                      <div className="font-mono font-bold text-slate-800">{parsedPreview.targetDate}</div>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-emerald-200">
                      <div className="text-[10px] text-slate-400">解析设备数</div>
                      <div className="font-mono font-bold text-blue-700">{parsedPreview.devices.length} 台</div>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-emerald-200">
                      <div className="text-[10px] text-slate-400">5 分钟打点总数</div>
                      <div className="font-mono font-bold text-emerald-700">
                        {parsedPreview.totalPoints.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-emerald-200">
                      <div className="text-[10px] text-slate-400">异常状态点数</div>
                      <div className="font-mono font-bold text-rose-600">{parsedPreview.abnormalPoints}</div>
                    </div>
                  </div>

                  {parsedPreview.warnings.length > 0 && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                      {parsedPreview.warnings.join('；')}
                    </div>
                  )}

                  <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                        <tr>
                          <th className="py-1.5 px-2.5">设备编码</th>
                          <th className="py-1.5 px-2.5">设备名称</th>
                          <th className="py-1.5 px-2.5">归属子阵</th>
                          <th className="py-1.5 px-2.5 text-right">异常点数</th>
                          <th className="py-1.5 px-2.5 text-right">计算可用度</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedPreview.devices.slice(0, 5).map(d => {
                          const st = computeDeviceStats(d);
                          return (
                            <tr key={d.deviceCode}>
                              <td className="py-1.5 px-2.5 font-mono font-bold text-slate-800">{d.deviceCode}</td>
                              <td className="py-1.5 px-2.5 text-slate-600 truncate max-w-[180px]">{d.deviceName}</td>
                              <td className="py-1.5 px-2.5 font-mono text-slate-500">{d.subArrayCode}</td>
                              <td className="py-1.5 px-2.5 text-right font-mono text-rose-600 font-bold">
                                {st.abnormalCount}
                              </td>
                              <td className="py-1.5 px-2.5 text-right font-mono font-bold text-emerald-700">
                                {st.availabilityPct}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {parsedPreview.devices.length > 5 && (
                      <div className="px-2.5 py-1 text-[10px] text-slate-400 bg-slate-50 border-t border-slate-100">
                        仅预览前 5 台设备，共 {parsedPreview.devices.length} 台设备将一并导入
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 shrink-0">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                onClick={handleConfirmImport}
                disabled={!parsedPreview}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  parsedPreview
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                确认导入并刷新目录树与 24h 图表
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: Import Batch History                                          */}
      {/* ===================================================================== */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm">现网设备 5 分钟状态数据导入批次记录</h3>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="p-1 rounded text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-3 text-xs">
              {importHistory.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  暂无现网设备数据导入记录，点击「导入现网设备数据」上传 CSV 或 JSON 文件。
                </div>
              ) : (
                importHistory.map(batch => (
                  <div
                    key={batch.batchNo}
                    className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-blue-700">{batch.batchNo}</span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          {batch.mode === 'REPLACE' ? '全量替换' : '合并覆盖'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">采集日: {batch.targetDate}</span>
                      </div>
                      <div className="font-semibold text-slate-800">{batch.fileName}</div>
                      <div className="text-[11px] text-slate-500">
                        {batch.formatLabel} · 设备 {batch.deviceCount} 台 · 5分钟点 {batch.pointCount.toLocaleString()} · 异常点{' '}
                        <strong className="text-rose-600">{batch.abnormalPointCount}</strong> · 导入于 {batch.importedAt}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          onSelectDate(batch.targetDate);
                          setShowHistoryModal(false);
                        }}
                        className="px-2.5 py-1 rounded border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 font-semibold"
                      >
                        查看该日
                      </button>
                      {importedByDate[batch.targetDate] && (
                        <button
                          onClick={() => handleClearImportedForDate(batch.targetDate)}
                          className="p-1.5 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600"
                          title="清除该日现网导入并恢复系统基准"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              {importedByDate[selectedDate] ? (
                <button
                  onClick={() => handleClearImportedForDate(selectedDate)}
                  className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>恢复 {selectedDate} 系统采集基准</span>
                </button>
              ) : (
                <span className="text-slate-400">当前日期使用系统采集基准</span>
              )}
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
