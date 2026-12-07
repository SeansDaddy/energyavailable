export type StatusLamp = 'green' | 'yellow' | 'red' | 'grey';

export type AlertType = 'sla_breached' | 'predicted_breach' | 'data_starved';

export type AlertStatus = 'active' | 'confirmed' | 'ignored';

export type UserRole = 'admin' | 'ops' | 'sales' | 'management';

export type RedundancyLevel = 'NONE' | 'N_PLUS_1' | 'DUAL_HOT_BACKUP' | 'RING_TOPOLOGY' | 'MULTI_ACTIVE';

export type PcsPowerRatio = '1:1' | '1:2' | '1:4';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  roleTitle: string;
  department: string;
  domain: string;
  avatar: string;
}

export interface FactorScore {
  name: string;
  score: number; // 0-100
  weight: number; // e.g. 0.25 (sum to 1.0)
  rawValue: string;
  description: string;
}

export interface ReliabilityScore {
  totalScore: number; // 0-100
  updatedAt: string;
  factors: {
    historyInterruptionFreq: FactorScore;
    mttr: FactorScore;
    redundancy: FactorScore;
    alarmDensity: FactorScore;
    dataCoverage: FactorScore;
  };
}

export interface CoreDevice {
  id: string;
  deviceCode: string;
  deviceName: string;
  deviceType: 'PCS_INVERTER' | 'BMS_CLUSTER' | 'EMS_HOST' | 'TRANSFORMER' | 'HVAC_COOLING';
  model: string;
  status: 'NORMAL' | 'WARNING' | 'FAULT' | 'MAINTENANCE';
  isKeyDevice: boolean; // 核心设备
  installedDate: string;
  ratedPowerKw?: number;
}

export type TopologyNodeType = 
  | 'GRID' 
  | 'TRANSFORMER' 
  | 'AC_BUS' 
  | 'PCS' 
  | 'DC_BUS' 
  | 'BATTERY' 
  | 'EMS' 
  | 'PV_STRING' 
  | 'LOAD';

export type TopologyEdgeType = 'AC_POWER' | 'DC_POWER' | 'COMMUNICATION';

export interface TopologyNode {
  id: string;
  deviceId?: string; // 关联的站点核心设备 ID
  name: string;
  code: string;
  type: TopologyNodeType;
  ratedPowerKw?: number;
  voltageLevel?: string;
  x: number; // 画布坐标 X
  y: number; // 画布坐标 Y
  status: 'NORMAL' | 'WARNING' | 'FAULT' | 'MAINTENANCE';
  isKeyDevice?: boolean;
  model?: string;
  customNotes?: string;
}

export interface TopologyEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  edgeType: TopologyEdgeType;
  flowDirection?: 'FORWARD' | 'REVERSE' | 'BIDIRECTIONAL';
  ratedVoltage?: string;
  currentPowerKw?: number;
  label?: string;
}

export interface SitePowerTopology {
  siteId: string;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  updatedAt: string;
  updatedBy?: string;
  layoutVersion?: string;
}


export interface RawEvent {
  id: string;
  type: 'alarm' | 'workorder' | 'log';
  timestamp: string;
  title: string;
  code: string;
  durationMinutes: number;
  equivalentInterruptionMinutes: number;
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR' | 'INFO';
  description: string;
}

export interface MergedFault {
  id: string;
  faultCode: string;
  siteId: string;
  siteName: string;
  title: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  equivalentInterruptionMinutes: number; // 等效 PCS 中断时长
  impactPercentage: number;
  rootCause: string;
  mergedEventsCount: number;
  rawEvents: RawEvent[];
}

export interface FiveMinAvailabilityPoint {
  index: number; // 0 ~ 287 (288 points per day)
  time: string; // "00:00", "00:05", ... "23:55"
  timestamp: string; // "2026-08-15 09:15"
  availability: number; // 0 ~ 100
  status: 'NORMAL' | 'FAULT_TRIP' | 'DEGRADED' | 'MAINTENANCE' | 'WORKORDER_ACTIVE' | 'ECO_OUTAGE';
  statusLabel: string;
  pcsAvailableKw: number;
  pcsTotalKw: number;
  interruptionMins: number; // 0 ~ 5 分钟
  hasFaultEvent?: boolean;
  faultEventTitle?: string;
  faultEventCode?: string;
  isWorkOrderActive?: boolean;
  workOrderNo?: string;
  workOrderStatus?: string;
  isExempt?: boolean; // 是否免责
  isEco?: boolean; // 是否为 ECO 外因停机时间
  ecoMins?: number; // ECO 外因停机时间 (分钟)
  ecoReason?: string; // 外因停机原因说明
  cumulativeDayAvailability: number; // 当日累计可用度
}

export interface DailySnapshot {
  date: string;
  siteId: string;
  availability: number; // 0 - 100
  slaThreshold: number;
  pcsInterruptionMins: number;
  plannedMaintenanceMins: number;
  events: {
    id: string;
    type: 'alarm' | 'workorder_created' | 'workorder_resolved' | 'log_imported' | 'alert_triggered';
    title: string;
    time: string;
    level?: string;
  }[];
}

export interface Site {
  id: string;
  siteCode: string;
  siteName: string;
  region: string; // 区域 (如 华东区、华南区、西北区)
  representativeOffice: string; // 代表处 (如 上海代表处、深圳代表处、西安代表处)
  customer: string; // 客户 (如 国家电网、南方电网、三峡能源、宁德时代)
  capacityMw: number; // 装机容量 MW
  pcsPowerRatio?: PcsPowerRatio; // PCS 功率配比 (1:1 / 1:2 / 1:4)
  coreDeviceCount: number;
  redundancy: RedundancyLevel;
  redundancyNotes: string;
  slaThreshold: number; // 合同 SLA 阈值，例如 99.50%
  currentAvailability: number; // 当期累计可用度 %
  predictedAvailability?: number; // 预测月末可用度 %
  predictedBreachProb?: number; // 预测跌破概率 %
  statusLamp: StatusLamp; // 绿=达标, 黄=预测跌破, 红=已跌破, 灰=数据断供
  dataCoverage: number; // 数据覆盖率 %
  lastImportTime: string; // 最后导入时间
  dataStarvedDays: number; // 距今未导入天数
  starveThresholdDays: number; // 断供阈值（可配置，默认 30）
  contractId: string;
  contractNo: string;
  owner: string;
  contactPhone?: string; // 运维负责人电话
  commissioningDate?: string; // 投运日期
  location?: string; // 站点地址/经纬度
  gridVoltageLevel?: string; // 并网电压等级 (如 35kV / 10kV / 110kV)
  updatedAt?: string; // 台账更新时间
  domain: string;
  coreDevices: CoreDevice[];
  powerTopology?: SitePowerTopology;
  reliabilityScore: ReliabilityScore;
  mergedFaults: MergedFault[];
  dailySnapshots: DailySnapshot[];
}

export interface ImportBatch {
  id: string;
  batchNo: string;
  siteId: string;
  siteName: string;
  fileName: string;
  fileSize: string;
  importTime: string;
  periodStart: string;
  periodEnd: string;
  status: 'SUCCESS' | 'PARSING' | 'OVERRIDDEN' | 'FAILED';
  progress?: number;
  progressLabel?: string;
  operator: string;
  equivalentInterruptionMinutes: number;
  eventsCount: number;
  recordsCount?: number;
  faultEventsExtracted?: number;
  isLatestWinning: boolean; // Latest-wins 参与可用度计算
  replacedBatchNo?: string;
}

export interface AlertItem {
  id: string;
  type: AlertType;
  siteId: string;
  siteName: string;
  region: string;
  representativeOffice: string;
  customer: string;
  slaThreshold: number;
  currentValue: number;
  predictedValue?: number;
  breachProbability?: number; // 跌破概率
  dataStarvedDays?: number;
  triggerTime: string;
  status: AlertStatus;
  severity?: string;
  handler?: string;
  handleTime?: string;
  handleNote?: string;
  relatedWorkOrderNo?: string;
}

export interface WorkOrder {
  id: string;
  orderNo: string;
  title: string;
  siteId: string;
  siteName: string;
  customer: string;
  contractNo: string;
  status: 'PROCESSING' | 'SOLUTION_READY' | 'CLOSED'; // SOLUTION_READY 即视为闭环 (R4)
  priority: 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
  faultCategory: string;
  createTime: string;
  solutionTime?: string; // 闭环时间：到达"已输出解决方案、待执行"状态时刻
  closeTime?: string;
  assignee: string;
  description: string;
  solutionSummary?: string;
  importBatchNo?: string; // PCare 离线报表导入批次编号
  importedAt?: string; // 导入时间
  source?: 'PCARE_IMPORT' | 'AI_DIAGNOSIS_DISPATCH' | 'MANUAL'; // 来源说明
  rawPcareStatus?: string; // PCare 原始工单状态字段
  isEcoExempt?: boolean; // 是否配置 ECO 外因免责
  ecoExemptMins?: number; // ECO 免责核减工时 (分钟)
  ecoExemptReason?: string; // 免责原因与依据
  ecoExemptCategory?: string; // 免责原因分类 (如 电网调度限电 / 不可抗力天气 / 客户停电检修 / 第三方外力破坏)
  ecoExemptOperator?: string; // 核准人
  ecoExemptDocNo?: string; // 证明函件编号
  ecoApprovalStatus?: 'APPROVED' | 'PENDING' | 'ARCHIVED'; // 审核状态
}

export interface PcareImportRecord {
  id: string;
  batchNo: string;
  fileName: string;
  fileSize?: string;
  importTime: string;
  operator: string;
  totalParsedCount: number;
  addedCount: number;
  updatedCount: number;
  solutionReadyCount: number; // 方案就绪闭环条数 (Rule R4)
  status: 'SUCCESS' | 'FAILED' | 'PARTIAL';
  remarks?: string;
}

export type ContractType = 'AVAILABILITY' | 'FLEXIBLE_WARRANTY' | 'FLEXIBLE_CONDITION';

export interface FlexibleWarrantyContractSpec {
  warrantyYears: number; // 质保年限
  finalGuaranteedSoh: number; // 质保期终了 SOH 保证值 (%)
  currentSohBaseline: number; // 当前合同阶段基准 SOH 要求 (%)
  annualBaselineEfc: number; // 年基准等效循环限额 (次/年)
  maxCrate: number; // 基准最大充放电倍率 (C)
  maxDodPct: number; // 基准充放电深度上限 (%)
  baselineTempMax: number; // 基准允许最高温度 (℃)
  plannedAvgSocPct: number; // 合同规划平均 SOC (%)
}

export interface FlexibleConditionContractSpec {
  sohThreshold: number; // 核心 SOH 保证阈值 (%)
  aucThreshold: number; // 核心 AUC 标定可用容量/工况利用率阈值 (%)
  rteBaseline: number; // 核心 RTE 综合往返效率基线 (%)
  availabilitySla: number; // 核心可用度 SLA 阈值 (%)
}

export interface Contract {
  id: string;
  contractNo: string;
  contractType: ContractType;
  title: string;
  customer: string;
  evaluationPeriod: string; // 考核周期，如 "自然月度 (每月1日-月末)"
  slaThreshold: number; // 合同基准 SLA 阈值 (可用度/灵活工况可用度)
  flexibleWarrantySpec?: FlexibleWarrantyContractSpec;
  flexibleConditionSpec?: FlexibleConditionContractSpec;
  siteCount: number;
  fulfilledSiteCount: number;
  validFrom: string;
  validTo: string;
  penaltyClause: string; // 违约条款
  overallStatus: 'FULFILLED' | 'AT_RISK' | 'BREACHED';
  lastSyncedAt: string;
  associatedSites: {
    siteId: string;
    siteCode: string;
    siteName: string;
    siteSlaThreshold: number;
    currentAvailability: number;
    statusLamp: StatusLamp;
  }[];
  monthlyTrend: {
    month: string;
    targetSla: number;
    actualSla: number;
    isFulfilled: boolean;
  }[];
}

export interface ReportItem {
  id: string;
  reportNo: string;
  name: string;
  type: 'SITE_REPORT' | 'NETWORK_MONTHLY' | 'CONTRACT_FULFILLMENT';
  scopeName: string;
  period: string;
  formats: ('EXCEL' | 'PDF')[];
  generatedAt: string;
  generator: string;
  fileSize: string;
  downloadCount: number;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  timestamp: string;
  content: string;
  queryType?: 'metric_card' | 'trend_chart' | 'site_table' | 'prediction_card' | 'fallback' | 'pivot_analysis';
  dataPayload?: any;
}

export interface AvailabilityRecalcDayDetail {
  date: string;
  beforeAvail: number;
  afterAvail: number;
  beforeInterruptMins: number;
  afterInterruptMins: number;
  recoveredMins: number;
  note: string;
}

export interface AvailabilityRecalcRecord {
  id: string;
  siteId: string;
  siteName: string;
  startDate: string;
  endDate: string;
  recalculatedAt: string;
  operator: string;
  beforePeriodAvgAvail: number;
  afterPeriodAvgAvail: number;
  beforeSiteCurrentAvail: number;
  afterSiteCurrentAvail: number;
  deltaAvail: number;
  beforeInterruptionMins: number;
  afterInterruptionMins: number;
  recoveredMins: number;
  appliedRules: string[];
  affectedDaysCount: number;
  syncedToSiteKpi: boolean;
  dayBreakdown: AvailabilityRecalcDayDetail[];
}

