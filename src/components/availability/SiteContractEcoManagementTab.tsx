import React, { useState, useMemo } from 'react';
import { Site, WorkOrder } from '../../types';
import {
  ShieldCheck,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  Filter,
  Plus,
  Edit3,
  RotateCcw,
  CheckCircle2,
  Calendar,
  Wrench,
  Printer,
  X,
  ExternalLink,
  Check,
  TrendingUp,
  Percent,
  SlidersHorizontal,
  Building,
  UserCheck,
  MessageSquareText,
  GitCompareArrows,
  Trash2,
  XCircle,
  AlertCircle,
  ArrowRightLeft,
  CheckCheck
} from 'lucide-react';

interface SiteContractEcoManagementTabProps {
  site: Site;
  contractStart: string;
  contractEnd: string;
  workOrders: WorkOrder[];
  onNavigateTab: (tabIdx: number, extra?: any) => void;
}

export const ECO_CATEGORIES = [
  { id: 'ALL', label: '全部外因类别' },
  { id: 'GRID_DISPATCH', label: '电网调度限电/调峰' },
  { id: 'FORCE_MAJEURE', label: '不可抗力极端天气' },
  { id: 'PLANNED_GRID_MAINTENANCE', label: '电网计划停电检修' },
  { id: 'CUSTOMER_SHUTDOWN', label: '业主客户侧停产检修' },
  { id: 'THIRD_PARTY_DAMAGE', label: '第三方施工外力破坏' },
  { id: 'OTHER', label: '其他合同约定免责' }
];

export type FeedbackChannel = '邮件函件' | '客户门户' | '调度通知单' | '月度例会纪要';

export interface CustomerFeedbackEcoItem {
  id: string;
  feedbackNo: string;
  title: string;
  submitter: string;
  submitChannel: FeedbackChannel;
  submitTime: string;
  affectedScope: string;
  ecoStartTime: string;
  ecoEndTime: string;
  reportedMinutes: number;
  category: string;
  docNo: string;
  reason: string;
  linkedWorkOrderNo?: string;
}

export type AdoptedSource = 'CUSTOMER' | 'WORKORDER' | 'CUSTOM';
export type ConfirmStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';
export type MatchType = 'MATCHED' | 'CUSTOMER_ONLY' | 'WORKORDER_ONLY';

interface ReconciliationOverride {
  adoptedSource?: AdoptedSource;
  customStartTime?: string;
  customEndTime?: string;
  customMinutes?: number;
  customCategory?: string;
  customReason?: string;
  customDocNo?: string;
  confirmStatus?: ConfirmStatus;
  confirmedBy?: string;
  confirmedAt?: string;
  auditRemark?: string;
}

interface ReconciliationRow {
  rowKey: string;
  matchType: MatchType;
  customerItem?: CustomerFeedbackEcoItem;
  woItem?: WorkOrder;
  title: string;
  affectedScope: string;
  deltaMinutes: number | null; // customer - workOrder
  adoptedSource: AdoptedSource;
  finalStartTime: string;
  finalEndTime: string;
  finalMinutes: number;
  finalCategory: string;
  finalReason: string;
  finalDocNo: string;
  confirmStatus: ConfirmStatus;
  confirmedBy?: string;
  confirmedAt?: string;
  auditRemark?: string;
}

const getNowFormatted = (): string => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

const categoryMatchesFilter = (categoryText: string, filterId: string): boolean => {
  if (filterId === 'ALL') return true;
  const text = (categoryText || '').toLowerCase();
  if (filterId === 'GRID_DISPATCH') return text.includes('调度') || text.includes('限电') || text.includes('调峰');
  if (filterId === 'FORCE_MAJEURE') return text.includes('不可抗力') || text.includes('天气') || text.includes('台风') || text.includes('暴雨');
  if (filterId === 'PLANNED_GRID_MAINTENANCE') return text.includes('计划停电') || text.includes('电网') && text.includes('检修');
  if (filterId === 'CUSTOMER_SHUTDOWN') return text.includes('客户') || text.includes('业主') || text.includes('停产');
  if (filterId === 'THIRD_PARTY_DAMAGE') return text.includes('第三方') || text.includes('施工') || text.includes('外力');
  if (filterId === 'OTHER') return text.includes('其他') || text.includes('约定');
  return true;
};

const buildFallbackWorkOrders = (site: Site): WorkOrder[] => [
  {
    id: `wo-eco-fallback-1-${site.id}`,
    orderNo: 'WO-20260815-9921',
    title: '电网迎峰度夏调令受控下压负荷解列待机',
    siteId: site.id,
    siteName: site.siteName,
    customer: site.customer,
    contractNo: site.contractNo,
    status: 'CLOSED',
    priority: 'HIGH',
    faultCategory: '电网调度外部联锁',
    createTime: '2026-08-15 09:18',
    solutionTime: '2026-08-15 13:48',
    closeTime: '2026-08-15 13:48',
    assignee: '张维保',
    description: '接区域调度中心 008 号调令，全站 1# 子阵执行受控停运待机，工单时长反算 270 分钟。',
    solutionSummary: '调度解除后即刻恢复满功率并网运行。',
    source: 'PCARE_IMPORT',
    isEcoExempt: true,
    ecoExemptMins: 270,
    ecoExemptCategory: '电网调度限电/调峰',
    ecoExemptReason: '调度中心下发 008 号调令强制下压负荷解列待机，工单起止反算 270 min',
    ecoExemptOperator: '张维保',
    ecoExemptDocNo: 'CSG-DISP-2026-008',
    ecoApprovalStatus: 'APPROVED'
  },
  {
    id: `wo-eco-fallback-2-${site.id}`,
    orderNo: 'WO-20260811-1904',
    title: '台风强暴雨致 35kV 并网点周波跌落防孤岛保护动作',
    siteId: site.id,
    siteName: site.siteName,
    customer: site.customer,
    contractNo: site.contractNo,
    status: 'CLOSED',
    priority: 'URGENT',
    faultCategory: '外部电网周波异常',
    createTime: '2026-08-11 14:10',
    solutionTime: '2026-08-11 17:30',
    closeTime: '2026-08-11 17:30',
    assignee: '李工',
    description: '极端天气导致上游 110kV 变电站周波跌落触发防孤岛停机，工单系统记录闭环时长 200 分钟。',
    solutionSummary: '上游电网恢复稳定后复归合闸并网。',
    source: 'PCARE_IMPORT',
    isEcoExempt: true,
    ecoExemptMins: 200,
    ecoExemptCategory: '不可抗力极端天气',
    ecoExemptReason: '台风橙色预警期间公用电网周波跌落触发保护，工单闭环反算 200 min',
    ecoExemptOperator: '李工',
    ecoExemptDocNo: 'WX-TYPHOON-2026-0811',
    ecoApprovalStatus: 'APPROVED'
  },
  {
    id: `wo-eco-fallback-3-${site.id}`,
    orderNo: 'WO-20260720-3108',
    title: '上游 110kV 变电站计划性预防定检配合失电停运',
    siteId: site.id,
    siteName: site.siteName,
    customer: site.customer,
    contractNo: site.contractNo,
    status: 'CLOSED',
    priority: 'MEDIUM',
    faultCategory: '计划停电配合',
    createTime: '2026-07-20 09:00',
    solutionTime: '2026-07-20 16:00',
    closeTime: '2026-07-20 16:00',
    assignee: '赵工',
    description: '供电局上游变电站计划定检，站内全部 ESS 单元配合断电并同步完成巡检，工单反算 420 分钟。',
    solutionSummary: '上游恢复送电后全站正常并网投运。',
    source: 'PCARE_IMPORT',
    isEcoExempt: true,
    ecoExemptMins: 420,
    ecoExemptCategory: '电网计划停电检修',
    ecoExemptReason: '上游变电站计划检修全站配合停电，工单时段反算 420 min',
    ecoExemptOperator: '赵工',
    ecoExemptDocNo: 'GRID-MAINT-2026-0720',
    ecoApprovalStatus: 'APPROVED'
  }
];

const buildInitialCustomerFeedback = (site: Site, initialWoList: WorkOrder[]): CustomerFeedbackEcoItem[] => {
  const firstWo = initialWoList[0];
  const secondWo = initialWoList[1];

  const items: CustomerFeedbackEcoItem[] = [];

  if (firstWo) {
    items.push({
      id: 'cust-eco-001',
      feedbackNo: 'CF-ECO-2026-001',
      title: firstWo.title,
      submitter: `${site.customer}·运检部王主任`,
      submitChannel: '调度通知单',
      submitTime: '2026-08-16 10:20',
      affectedScope: '1# 子阵 (ESS-01 ~ ESS-04)',
      ecoStartTime: firstWo.createTime,
      ecoEndTime: firstWo.closeTime || firstWo.solutionTime || firstWo.createTime,
      reportedMinutes: firstWo.ecoExemptMins || 270,
      category: firstWo.ecoExemptCategory || '电网调度限电/调峰',
      docNo: firstWo.ecoExemptDocNo || 'CSG-DISP-2026-008',
      reason: `客户发函确认本次调度受控停运核免时长为 ${firstWo.ecoExemptMins || 270} 分钟，附调度令回执扫描件。`,
      linkedWorkOrderNo: firstWo.orderNo
    });
  }

  if (secondWo) {
    // Intentionally introduce a 15-minute discrepancy vs work-order back-calculation to demonstrate side-by-side reconciliation
    const woMins = secondWo.ecoExemptMins || 200;
    const customerMins = woMins + 15;
    items.push({
      id: 'cust-eco-002',
      feedbackNo: 'CF-ECO-2026-002',
      title: secondWo.title,
      submitter: `${site.customer}·站长陈工`,
      submitChannel: '邮件函件',
      submitTime: '2026-08-12 09:45',
      affectedScope: '全站 35kV 并网母线',
      ecoStartTime: secondWo.createTime,
      ecoEndTime: secondWo.closeTime || secondWo.solutionTime || secondWo.createTime,
      reportedMinutes: customerMins,
      category: secondWo.ecoExemptCategory || '不可抗力极端天气',
      docNo: secondWo.ecoExemptDocNo || 'WX-TYPHOON-2026-0811',
      reason: `客户按现场合闸复电签字单申报核免 ${customerMins} 分钟（含并网前15分钟电网侧核相等待时长）。`,
      linkedWorkOrderNo: secondWo.orderNo
    });
  }

  items.push(
    {
      id: 'cust-eco-003',
      feedbackNo: 'CF-ECO-2026-003',
      title: '业主厂区配电室年度高压预防性试验停机配合',
      submitter: `${site.customer}·能源管理专员刘工`,
      submitChannel: '客户门户',
      submitTime: '2026-06-19 16:30',
      affectedScope: '2# 子阵 (ESS-05 ~ ESS-08)',
      ecoStartTime: '2026-06-18 08:30',
      ecoEndTime: '2026-06-18 11:30',
      reportedMinutes: 180,
      category: '业主客户侧停产检修',
      docNo: 'CUST-SHUTDOWN-2026-0618',
      reason: '业主自有配电室开展年度高压耐压试验，事前发函要求储能 2# 子阵停机隔离 3 小时（无故障工单触发）。'
    },
    {
      id: 'cust-eco-004',
      feedbackNo: 'CF-ECO-2026-004',
      title: '区域新能源大发午间调峰限电待机（月度例会补录）',
      submitter: `${site.customer}·调度联络员周工`,
      submitChannel: '月度例会纪要',
      submitTime: '2026-07-03 15:00',
      affectedScope: '全站 PCS 单元',
      ecoStartTime: '2026-06-27 11:30',
      ecoEndTime: '2026-06-27 14:00',
      reportedMinutes: 150,
      category: '电网调度限电/调峰',
      docNo: 'MEET-MIN-2026-06-Q2',
      reason: '月度运维考核例会双方确认午间光伏大发期间 AGC 限功率待机免责 150 分钟。'
    }
  );

  return items;
};

export const SiteContractEcoManagementTab: React.FC<SiteContractEcoManagementTabProps> = ({
  site,
  contractStart,
  contractEnd,
  workOrders,
  onNavigateTab
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'reconcile' | 'customer' | 'workOrders' | 'monthly'>('reconcile');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [reconcileStatusFilter, setReconcileStatusFilter] = useState<'ALL' | ConfirmStatus>('ALL');
  const [reconcileMatchFilter, setReconcileMatchFilter] = useState<'ALL' | MatchType>('ALL');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Work-Order Back-Calculated ECO List
  const [woEcoList, setWoEcoList] = useState<WorkOrder[]>(() => {
    const fromProps = (workOrders || []).filter(w => w.isEcoExempt);
    return fromProps.length > 0 ? fromProps : buildFallbackWorkOrders(site);
  });

  // Customer Feedback ECO List (replaces old Alarm ECO List)
  const [customerEcoList, setCustomerEcoList] = useState<CustomerFeedbackEcoItem[]>(() =>
    buildInitialCustomerFeedback(
      site,
      (workOrders || []).filter(w => w.isEcoExempt).length > 0
        ? (workOrders || []).filter(w => w.isEcoExempt)
        : buildFallbackWorkOrders(site)
    )
  );

  // Manual Reconciliation & Confirmation Decisions keyed by stable rowKey
  const [overridesMap, setOverridesMap] = useState<Record<string, ReconciliationOverride>>(() => {
    const initialWo =
      (workOrders || []).filter(w => w.isEcoExempt).length > 0
        ? (workOrders || []).filter(w => w.isEcoExempt)
        : buildFallbackWorkOrders(site);
    const firstKey = initialWo[0] ? `MATCH::cust-eco-001::${initialWo[0].orderNo}` : 'CUST::cust-eco-001';
    return {
      [firstKey]: {
        adoptedSource: 'CUSTOMER',
        confirmStatus: 'CONFIRMED',
        confirmedBy: '陈审核 (SLA管理员)',
        confirmedAt: '2026-08-17 11:05',
        auditRemark: '客户调度回执与工单反算时长完全一致，已人工核准纳入最终清单。'
      }
    };
  });

  // Modals State
  const [showReportModal, setShowReportModal] = useState(false);
  const [editingCustomerEco, setEditingCustomerEco] = useState<CustomerFeedbackEcoItem | null>(null);
  const [isCreatingCustomerEco, setIsCreatingCustomerEco] = useState(false);
  const [editingWoEco, setEditingWoEco] = useState<WorkOrder | null>(null);
  const [adjustingRow, setAdjustingRow] = useState<{
    rowKey: string;
    title: string;
    customerMins?: number;
    woMins?: number;
    finalStartTime: string;
    finalEndTime: string;
    finalMinutes: number;
    finalCategory: string;
    finalReason: string;
    finalDocNo: string;
    auditRemark: string;
  } | null>(null);

  // Build unified reconciliation rows combining Customer Feedback ECO and Work-Order Back-Calculated ECO
  const reconciliationRows: ReconciliationRow[] = useMemo(() => {
    const rows: ReconciliationRow[] = [];
    const matchedWoOrderNos = new Set<string>();

    customerEcoList.forEach(cItem => {
      const matchedWo = cItem.linkedWorkOrderNo
        ? woEcoList.find(w => w.orderNo === cItem.linkedWorkOrderNo)
        : undefined;

      if (matchedWo) {
        matchedWoOrderNos.add(matchedWo.orderNo);
        const rowKey = `MATCH::${cItem.id}::${matchedWo.orderNo}`;
        const ov = overridesMap[rowKey] || {};
        const woMins = matchedWo.ecoExemptMins || 0;
        const deltaMinutes = cItem.reportedMinutes - woMins;
        const adoptedSource: AdoptedSource = ov.adoptedSource || (deltaMinutes === 0 ? 'CUSTOMER' : 'WORKORDER');

        let finalStartTime = cItem.ecoStartTime;
        let finalEndTime = cItem.ecoEndTime;
        let finalMinutes = cItem.reportedMinutes;
        let finalCategory = cItem.category;
        let finalReason = cItem.reason;
        let finalDocNo = cItem.docNo || matchedWo.ecoExemptDocNo || '-';

        if (adoptedSource === 'WORKORDER') {
          finalStartTime = matchedWo.createTime;
          finalEndTime = matchedWo.closeTime || matchedWo.solutionTime || matchedWo.createTime;
          finalMinutes = woMins;
          finalCategory = matchedWo.ecoExemptCategory || cItem.category;
          finalReason = matchedWo.ecoExemptReason || cItem.reason;
          finalDocNo = matchedWo.ecoExemptDocNo || cItem.docNo || '-';
        } else if (adoptedSource === 'CUSTOM') {
          finalStartTime = ov.customStartTime ?? cItem.ecoStartTime;
          finalEndTime = ov.customEndTime ?? cItem.ecoEndTime;
          finalMinutes = ov.customMinutes ?? cItem.reportedMinutes;
          finalCategory = ov.customCategory ?? cItem.category;
          finalReason = ov.customReason ?? cItem.reason;
          finalDocNo = ov.customDocNo ?? cItem.docNo;
        }

        rows.push({
          rowKey,
          matchType: 'MATCHED',
          customerItem: cItem,
          woItem: matchedWo,
          title: cItem.title,
          affectedScope: cItem.affectedScope,
          deltaMinutes,
          adoptedSource,
          finalStartTime,
          finalEndTime,
          finalMinutes,
          finalCategory,
          finalReason,
          finalDocNo,
          confirmStatus: ov.confirmStatus || 'PENDING',
          confirmedBy: ov.confirmedBy,
          confirmedAt: ov.confirmedAt,
          auditRemark: ov.auditRemark
        });
      } else {
        const rowKey = `CUST::${cItem.id}`;
        const ov = overridesMap[rowKey] || {};
        const adoptedSource: AdoptedSource = ov.adoptedSource === 'CUSTOM' ? 'CUSTOM' : 'CUSTOMER';

        rows.push({
          rowKey,
          matchType: 'CUSTOMER_ONLY',
          customerItem: cItem,
          title: cItem.title,
          affectedScope: cItem.affectedScope,
          deltaMinutes: null,
          adoptedSource,
          finalStartTime: adoptedSource === 'CUSTOM' ? (ov.customStartTime ?? cItem.ecoStartTime) : cItem.ecoStartTime,
          finalEndTime: adoptedSource === 'CUSTOM' ? (ov.customEndTime ?? cItem.ecoEndTime) : cItem.ecoEndTime,
          finalMinutes: adoptedSource === 'CUSTOM' ? (ov.customMinutes ?? cItem.reportedMinutes) : cItem.reportedMinutes,
          finalCategory: adoptedSource === 'CUSTOM' ? (ov.customCategory ?? cItem.category) : cItem.category,
          finalReason: adoptedSource === 'CUSTOM' ? (ov.customReason ?? cItem.reason) : cItem.reason,
          finalDocNo: adoptedSource === 'CUSTOM' ? (ov.customDocNo ?? cItem.docNo) : cItem.docNo,
          confirmStatus: ov.confirmStatus || 'PENDING',
          confirmedBy: ov.confirmedBy,
          confirmedAt: ov.confirmedAt,
          auditRemark: ov.auditRemark
        });
      }
    });

    // Add unmatched Work-Order Back-Calculated ECO records
    woEcoList.forEach(wo => {
      if (matchedWoOrderNos.has(wo.orderNo)) return;
      const rowKey = `WO::${wo.orderNo}`;
      const ov = overridesMap[rowKey] || {};
      const adoptedSource: AdoptedSource = ov.adoptedSource === 'CUSTOM' ? 'CUSTOM' : 'WORKORDER';
      const woStart = wo.createTime;
      const woEnd = wo.closeTime || wo.solutionTime || wo.createTime;
      const woMins = wo.ecoExemptMins || 0;

      rows.push({
        rowKey,
        matchType: 'WORKORDER_ONLY',
        woItem: wo,
        title: wo.title,
        affectedScope: wo.faultCategory || '站内关联设备',
        deltaMinutes: null,
        adoptedSource,
        finalStartTime: adoptedSource === 'CUSTOM' ? (ov.customStartTime ?? woStart) : woStart,
        finalEndTime: adoptedSource === 'CUSTOM' ? (ov.customEndTime ?? woEnd) : woEnd,
        finalMinutes: adoptedSource === 'CUSTOM' ? (ov.customMinutes ?? woMins) : woMins,
        finalCategory: adoptedSource === 'CUSTOM' ? (ov.customCategory ?? (wo.ecoExemptCategory || '电网外因免责')) : (wo.ecoExemptCategory || '电网外因免责'),
        finalReason: adoptedSource === 'CUSTOM' ? (ov.customReason ?? (wo.ecoExemptReason || '')) : (wo.ecoExemptReason || ''),
        finalDocNo: adoptedSource === 'CUSTOM' ? (ov.customDocNo ?? (wo.ecoExemptDocNo || '-')) : (wo.ecoExemptDocNo || '-'),
        confirmStatus: ov.confirmStatus || 'PENDING',
        confirmedBy: ov.confirmedBy,
        confirmedAt: ov.confirmedAt,
        auditRemark: ov.auditRemark
      });
    });

    return rows;
  }, [customerEcoList, woEcoList, overridesMap]);

  // Final Confirmed ECO List
  const confirmedEcoRows = useMemo(
    () => reconciliationRows.filter(r => r.confirmStatus === 'CONFIRMED'),
    [reconciliationRows]
  );

  const pendingCount = useMemo(
    () => reconciliationRows.filter(r => r.confirmStatus === 'PENDING').length,
    [reconciliationRows]
  );

  const rejectedCount = useMemo(
    () => reconciliationRows.filter(r => r.confirmStatus === 'REJECTED').length,
    [reconciliationRows]
  );

  // Summary metrics
  const totalCustomerEcoMinutes = useMemo(
    () => customerEcoList.reduce((acc, item) => acc + (item.reportedMinutes || 0), 0),
    [customerEcoList]
  );

  const totalWoEcoMinutes = useMemo(
    () => woEcoList.reduce((acc, w) => acc + (w.ecoExemptMins || 0), 0),
    [woEcoList]
  );

  const confirmedTotalMinutes = useMemo(
    () => confirmedEcoRows.reduce((acc, r) => acc + (r.finalMinutes || 0), 0),
    [confirmedEcoRows]
  );

  const confirmedTotalHours = (confirmedTotalMinutes / 60).toFixed(1);

  const recoveredAvailability = useMemo(
    () => Number(((confirmedTotalMinutes / 525600) * 100).toFixed(2)),
    [confirmedTotalMinutes]
  );

  const auditedAvailability = Number(Math.min(100, site.currentAvailability + recoveredAvailability).toFixed(2));

  // Filtered lists
  const filteredCustomerEco = useMemo(() => {
    return customerEcoList.filter(item => {
      if (!categoryMatchesFilter(item.category, categoryFilter)) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        return (
          item.feedbackNo.toLowerCase().includes(term) ||
          item.title.toLowerCase().includes(term) ||
          item.submitter.toLowerCase().includes(term) ||
          item.affectedScope.toLowerCase().includes(term) ||
          item.docNo.toLowerCase().includes(term) ||
          item.reason.toLowerCase().includes(term) ||
          (item.linkedWorkOrderNo && item.linkedWorkOrderNo.toLowerCase().includes(term))
        );
      }
      return true;
    });
  }, [customerEcoList, categoryFilter, searchTerm]);

  const filteredWorkOrders = useMemo(() => {
    return woEcoList.filter(w => {
      if (!categoryMatchesFilter(w.ecoExemptCategory || '', categoryFilter)) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        return (
          w.orderNo.toLowerCase().includes(term) ||
          w.title.toLowerCase().includes(term) ||
          (w.ecoExemptReason && w.ecoExemptReason.toLowerCase().includes(term)) ||
          (w.ecoExemptDocNo && w.ecoExemptDocNo.toLowerCase().includes(term)) ||
          w.assignee.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [woEcoList, categoryFilter, searchTerm]);

  const filteredReconciliationRows = useMemo(() => {
    return reconciliationRows.filter(row => {
      if (reconcileStatusFilter !== 'ALL' && row.confirmStatus !== reconcileStatusFilter) return false;
      if (reconcileMatchFilter !== 'ALL' && row.matchType !== reconcileMatchFilter) return false;
      if (!categoryMatchesFilter(row.finalCategory, categoryFilter)) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        return (
          row.title.toLowerCase().includes(term) ||
          row.affectedScope.toLowerCase().includes(term) ||
          row.finalDocNo.toLowerCase().includes(term) ||
          row.finalReason.toLowerCase().includes(term) ||
          (row.customerItem && row.customerItem.feedbackNo.toLowerCase().includes(term)) ||
          (row.woItem && row.woItem.orderNo.toLowerCase().includes(term))
        );
      }
      return true;
    });
  }, [reconciliationRows, reconcileStatusFilter, reconcileMatchFilter, categoryFilter, searchTerm]);

  // Helper: map status for Customer / WO tabs
  const getRowByCustomerId = (id: string) => reconciliationRows.find(r => r.customerItem?.id === id);
  const getRowByWoOrderNo = (orderNo: string) => reconciliationRows.find(r => r.woItem?.orderNo === orderNo);

  // Reconciliation Actions
  const handleSelectBasis = (rowKey: string, source: AdoptedSource) => {
    setOverridesMap(prev => ({
      ...prev,
      [rowKey]: {
        ...prev[rowKey],
        adoptedSource: source
      }
    }));
  };

  const handleSetConfirmStatus = (row: ReconciliationRow, status: ConfirmStatus) => {
    const nowStr = getNowFormatted();
    setOverridesMap(prev => ({
      ...prev,
      [row.rowKey]: {
        ...prev[row.rowKey],
        adoptedSource: prev[row.rowKey]?.adoptedSource || row.adoptedSource,
        confirmStatus: status,
        confirmedBy: status === 'PENDING' ? undefined : '陈审核 (SLA管理员)',
        confirmedAt: status === 'PENDING' ? undefined : nowStr
      }
    }));

    if (status === 'CONFIRMED') {
      triggerToast(`已人工确认纳入最终 ECO 清单：${row.title} (${row.finalMinutes} min)`);
    } else if (status === 'REJECTED') {
      triggerToast(`已将「${row.title}」剔除出最终 ECO 清单`);
    } else {
      triggerToast(`已撤回至待人工确认状态`);
    }
  };

  const handleBatchConfirmAllPending = () => {
    const pendingRows = reconciliationRows.filter(r => r.confirmStatus === 'PENDING');
    if (pendingRows.length === 0) {
      triggerToast('当前没有待人工确认的 ECO 对账项');
      return;
    }
    const nowStr = getNowFormatted();
    setOverridesMap(prev => {
      const next = { ...prev };
      pendingRows.forEach(row => {
        next[row.rowKey] = {
          ...next[row.rowKey],
          adoptedSource: next[row.rowKey]?.adoptedSource || row.adoptedSource,
          confirmStatus: 'CONFIRMED',
          confirmedBy: '陈审核 (SLA管理员)',
          confirmedAt: nowStr,
          auditRemark: next[row.rowKey]?.auditRemark || '批量复核确认纳入最终 ECO 清单'
        };
      });
      return next;
    });
    triggerToast(`已完成批量人工确认，共 ${pendingRows.length} 项纳入最终 ECO 清单`);
  };

  const openAdjustModal = (row: ReconciliationRow) => {
    setAdjustingRow({
      rowKey: row.rowKey,
      title: row.title,
      customerMins: row.customerItem?.reportedMinutes,
      woMins: row.woItem?.ecoExemptMins,
      finalStartTime: row.finalStartTime,
      finalEndTime: row.finalEndTime,
      finalMinutes: row.finalMinutes,
      finalCategory: row.finalCategory,
      finalReason: row.finalReason,
      finalDocNo: row.finalDocNo,
      auditRemark: row.auditRemark || ''
    });
  };

  const handleSaveAdjustment = (confirmImmediately: boolean) => {
    if (!adjustingRow) return;
    const nowStr = getNowFormatted();
    setOverridesMap(prev => ({
      ...prev,
      [adjustingRow.rowKey]: {
        ...prev[adjustingRow.rowKey],
        adoptedSource: 'CUSTOM',
        customStartTime: adjustingRow.finalStartTime,
        customEndTime: adjustingRow.finalEndTime,
        customMinutes: Math.max(0, Number(adjustingRow.finalMinutes) || 0),
        customCategory: adjustingRow.finalCategory,
        customReason: adjustingRow.finalReason,
        customDocNo: adjustingRow.finalDocNo,
        auditRemark: adjustingRow.auditRemark,
        confirmStatus: confirmImmediately ? 'CONFIRMED' : (prev[adjustingRow.rowKey]?.confirmStatus || 'PENDING'),
        confirmedBy: confirmImmediately ? '陈审核 (SLA管理员)' : prev[adjustingRow.rowKey]?.confirmedBy,
        confirmedAt: confirmImmediately ? nowStr : prev[adjustingRow.rowKey]?.confirmedAt
      }
    }));
    setAdjustingRow(null);
    triggerToast(
      confirmImmediately
        ? '已保存人工裁定结果并确认纳入最终 ECO 清单'
        : '已保存人工裁定数值，请核对后点击确认纳入'
    );
  };

  // Customer Feedback ECO CRUD
  const handleOpenAddCustomerEco = () => {
    setIsCreatingCustomerEco(true);
    setEditingCustomerEco({
      id: `cust-eco-${Date.now()}`,
      feedbackNo: `CF-ECO-2026-${String(customerEcoList.length + 1).padStart(3, '0')}`,
      title: '',
      submitter: `${site.customer}·运检专员`,
      submitChannel: '邮件函件',
      submitTime: getNowFormatted(),
      affectedScope: '全站储能系统',
      ecoStartTime: '2026-08-20 09:00',
      ecoEndTime: '2026-08-20 11:00',
      reportedMinutes: 120,
      category: '电网调度限电/调峰',
      docNo: '',
      reason: '',
      linkedWorkOrderNo: ''
    });
  };

  const handleSaveCustomerEco = () => {
    if (!editingCustomerEco) return;
    if (!editingCustomerEco.title.trim()) {
      triggerToast('请填写客户反馈 ECO 事件标题');
      return;
    }
    const normalized: CustomerFeedbackEcoItem = {
      ...editingCustomerEco,
      reportedMinutes: Math.max(0, Number(editingCustomerEco.reportedMinutes) || 0),
      linkedWorkOrderNo: editingCustomerEco.linkedWorkOrderNo?.trim() || undefined
    };

    if (isCreatingCustomerEco) {
      setCustomerEcoList(prev => [normalized, ...prev]);
      triggerToast(`已新增客户反馈 ECO 记录「${normalized.feedbackNo}」，可在合并对账页进行确认`);
    } else {
      setCustomerEcoList(prev => prev.map(item => (item.id === normalized.id ? normalized : item)));
      triggerToast(`已更新客户反馈 ECO 记录「${normalized.feedbackNo}」`);
    }
    setEditingCustomerEco(null);
    setIsCreatingCustomerEco(false);
  };

  const handleDeleteCustomerEco = (id: string, feedbackNo: string) => {
    setCustomerEcoList(prev => prev.filter(item => item.id !== id));
    triggerToast(`已移除客户反馈 ECO 记录：${feedbackNo}`);
  };

  // Work-Order Back-Calculated ECO revoke
  const handleRemoveWoEco = (orderNo: string) => {
    setWoEcoList(prev => prev.filter(w => w.orderNo !== orderNo));
    triggerToast(`已撤销工单 ${orderNo} 的工单反算 ECO 配置`);
  };

  // Export Final Confirmed ECO List CSV (UTF-8 BOM)
  const handleExportFinalCsv = () => {
    if (confirmedEcoRows.length === 0) {
      triggerToast('当前最终 ECO 清单为空，请先在「ECO 合并对账与最终清单」中人工确认至少一条记录');
      setActiveSubTab('reconcile');
      return;
    }

    const escapeCsv = (val: string | number | undefined) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const basisLabelMap: Record<AdoptedSource, string> = {
      CUSTOMER: '采纳客户反馈',
      WORKORDER: '采纳工单反算',
      CUSTOM: '人工调整裁定'
    };

    const matchLabelMap: Record<MatchType, string> = {
      MATCHED: '双源匹配',
      CUSTOMER_ONLY: '仅客户反馈',
      WORKORDER_ONLY: '仅工单反算'
    };

    const headers = [
      '最终序号',
      '对账类型',
      '采纳裁定依据',
      '事件标题',
      '影响范围/设备',
      '客户反馈编号',
      '客户申报时长(min)',
      '关联工单编号',
      '工单反算时长(min)',
      '双源时长差异(min)',
      '最终确认ECO开始时间',
      '最终确认ECO结束时间',
      '最终确认核免时长(min)',
      '外因免责类别',
      '佐证函件编号',
      '核免原因及裁定说明',
      '人工确认人',
      '人工确认时间'
    ];

    const summaryLines = [
      ['站点合同期最终人工确认 ECO 免责清单'],
      ['站点名称', site.siteName, '合同编号', site.contractNo, '合同考核期', `${contractStart} 至 ${contractEnd}`],
      [
        '最终确认项数',
        `${confirmedEcoRows.length} 项`,
        '最终确认核免总时长',
        `${confirmedTotalMinutes} min (${confirmedTotalHours} h)`,
        '原始可用度 / ECO修正后可用度',
        `${site.currentAvailability}% -> ${auditedAvailability}% (+${recoveredAvailability}%)`
      ],
      []
    ];

    const dataRows = confirmedEcoRows.map((row, idx) => [
      `ECO-FINAL-${String(idx + 1).padStart(2, '0')}`,
      matchLabelMap[row.matchType],
      basisLabelMap[row.adoptedSource],
      row.title,
      row.affectedScope,
      row.customerItem?.feedbackNo || '-',
      row.customerItem ? row.customerItem.reportedMinutes : '-',
      row.woItem?.orderNo || '-',
      row.woItem ? (row.woItem.ecoExemptMins || 0) : '-',
      row.deltaMinutes === null ? '单源项' : row.deltaMinutes,
      row.finalStartTime,
      row.finalEndTime,
      row.finalMinutes,
      row.finalCategory,
      row.finalDocNo,
      row.auditRemark ? `${row.finalReason}（审核备注：${row.auditRemark}）` : row.finalReason,
      row.confirmedBy || '陈审核 (SLA管理员)',
      row.confirmedAt || getNowFormatted()
    ]);

    const csvContent =
      '\uFEFF' +
      [...summaryLines, headers, ...dataRows]
        .map(line => line.map(escapeCsv).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${site.siteName}_最终确认ECO免责清单_${contractStart}_${contractEnd}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    triggerToast(`已成功导出最终确认 ECO 清单（共 ${confirmedEcoRows.length} 条，合计 ${confirmedTotalMinutes} min）`);
  };

  // Monthly breakdown reflecting confirmed ECO minutes
  const monthlyData = useMemo(() => {
    const confirmedByMonth: Record<string, number> = {};
    confirmedEcoRows.forEach(row => {
      const m = (row.finalStartTime || '').slice(0, 7);
      if (m) {
        confirmedByMonth[m] = (confirmedByMonth[m] || 0) + row.finalMinutes;
      }
    });

    const baseMonths = [
      { month: '2026-01', calMins: 44640, rawMins: 120 },
      { month: '2026-02', calMins: 40320, rawMins: 85 },
      { month: '2026-03', calMins: 44640, rawMins: 140 },
      { month: '2026-04', calMins: 43200, rawMins: 95 },
      { month: '2026-05', calMins: 44640, rawMins: 180 },
      { month: '2026-06', calMins: 43200, rawMins: 410 },
      { month: '2026-07', calMins: 44640, rawMins: 520 },
      { month: '2026-08', calMins: 44640, rawMins: 620 }
    ];

    return baseMonths.map(b => {
      const ecoMins = confirmedByMonth[b.month] || 0;
      const effectiveRawMins = Math.max(b.rawMins, ecoMins + 40);
      const netMins = Math.max(0, effectiveRawMins - ecoMins);
      const rawAvail = Number((((b.calMins - effectiveRawMins) / b.calMins) * 100).toFixed(2));
      const auditAvail = Number((((b.calMins - netMins) / b.calMins) * 100).toFixed(2));
      return {
        month: b.month,
        calMins: b.calMins,
        rawMins: effectiveRawMins,
        ecoMins,
        rawAvail,
        auditAvail
      };
    });
  }, [confirmedEcoRows]);

  const getMatchBadge = (matchType: MatchType, deltaMinutes: number | null) => {
    if (matchType === 'MATCHED') {
      if (deltaMinutes === 0) {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ArrowRightLeft className="w-3 h-3" />
            双源一致
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
          <AlertCircle className="w-3 h-3" />
          双源存在差异
        </span>
      );
    }
    if (matchType === 'CUSTOMER_ONLY') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
          <MessageSquareText className="w-3 h-3" />
          仅客户反馈
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
        <Wrench className="w-3 h-3" />
        仅工单反算
      </span>
    );
  };

  const getConfirmBadge = (status: ConfirmStatus) => {
    if (status === 'CONFIRMED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          已确认纳入最终清单
        </span>
      );
    }
    if (status === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3 h-3 text-rose-500" />
          已剔除
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
        <Clock className="w-3 h-3 text-amber-600" />
        待人工确认
      </span>
    );
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl border border-slate-700 flex items-center gap-2 text-xs font-semibold animate-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 rounded-xl p-5 text-white shadow-sm border border-slate-700/80 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-72 bg-gradient-to-l from-cyan-500/15 to-transparent pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-cyan-300" />
              </div>
              <h2 className="text-lg font-bold tracking-tight text-white">
                合同期 ECO 免责对账确认与最终清单报告
              </h2>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 font-semibold">
                {contractStart} ~ {contractEnd}
              </span>
            </div>
            <p className="text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <Building className="w-3.5 h-3.5 text-slate-400" />
                站点: <strong className="text-white">{site.siteName}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                合同编号: <strong className="font-mono text-cyan-200">{site.contractNo}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                客户: <strong className="text-white">{site.customer}</strong>
              </span>
              <span>
                汇集「客户反馈 ECO」与「工单反算 ECO」双源对账，人工裁定确认后生成最终免责清单
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold transition-all"
            >
              <Printer className="w-3.5 h-3.5 text-cyan-300" />
              <span>预览/打印正式免责报告</span>
            </button>
            <button
              onClick={handleExportFinalCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold shadow-sm transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>导出最终 ECO 清单 (CSV)</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950/15 font-mono text-[10px]">
                {confirmedEcoRows.length}条
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Final Confirmed ECO */}
        <div
          onClick={() => setActiveSubTab('reconcile')}
          className="bg-white rounded-xl p-4 border border-emerald-200 shadow-2xs hover:shadow-sm transition-all cursor-pointer relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">最终确认 ECO 核免时长</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCheck className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-emerald-700">{confirmedTotalHours}</span>
            <span className="text-xs font-semibold text-emerald-600">小时</span>
            <span className="text-xs font-mono text-slate-400">({confirmedTotalMinutes} min)</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-emerald-700 font-semibold">
              已确认纳入: {confirmedEcoRows.length} 项
            </span>
            {pendingCount > 0 ? (
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                待确认 {pendingCount} 项
              </span>
            ) : (
              <span className="text-slate-400">全部对账完成</span>
            )}
          </div>
        </div>

        {/* Card 2: SLA Availability Recovery */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">SLA 可用度挽回修正幅度</span>
            <div className="w-7 h-7 rounded-lg bg-cyan-50 border border-cyan-200 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-cyan-600" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-cyan-700">+{recoveredAvailability}%</span>
            <span className="text-[11px] font-mono text-slate-500">
              ({site.currentAvailability}% → <strong className="text-emerald-700">{auditedAvailability}%</strong>)
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>合同考核门槛: {site.slaThreshold}%</span>
            <span className={`font-semibold ${auditedAvailability >= site.slaThreshold ? 'text-emerald-600' : 'text-rose-600'}`}>
              {auditedAvailability >= site.slaThreshold ? '修正后履约达标' : '仍低于考核线'}
            </span>
          </div>
        </div>

        {/* Card 3: Customer Feedback ECO */}
        <div
          onClick={() => setActiveSubTab('customer')}
          className="bg-white rounded-xl p-4 border border-sky-200 shadow-2xs hover:shadow-sm transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">客户反馈 ECO 详情</span>
            <div className="w-7 h-7 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center">
              <MessageSquareText className="w-4 h-4 text-sky-600" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-sky-700">{customerEcoList.length}</span>
            <span className="text-xs font-semibold text-slate-600">条反馈</span>
            <span className="text-xs font-mono text-slate-400">合计 {totalCustomerEcoMinutes} min</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>来源：邮件 / 门户 / 调度回执 / 例会</span>
            <span className="text-sky-600 font-semibold">查看详情 →</span>
          </div>
        </div>

        {/* Card 4: Work-Order Back-Calculated ECO */}
        <div
          onClick={() => setActiveSubTab('workOrders')}
          className="bg-white rounded-xl p-4 border border-purple-200 shadow-2xs hover:shadow-sm transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">工单反算 ECO 详情</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center">
              <Wrench className="w-4 h-4 text-purple-600" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-purple-700">{woEcoList.length}</span>
            <span className="text-xs font-semibold text-slate-600">条工单</span>
            <span className="text-xs font-mono text-slate-400">反算 {totalWoEcoMinutes} min</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>由停运消缺工单起止闭环反算</span>
            <span className="text-purple-600 font-semibold">查看详情 →</span>
          </div>
        </div>
      </div>

      {/* Main Tab Container */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Sub-Tabs Navigation Bar */}
        <div className="border-b border-slate-200 bg-slate-50/80 px-4 pt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              onClick={() => setActiveSubTab('reconcile')}
              className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeSubTab === 'reconcile'
                  ? 'border-cyan-600 text-cyan-800 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-t-lg'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              <span>ECO 合并对账与最终清单</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-amber-100 text-amber-800 border border-amber-300">
                  {pendingCount} 待确认
                </span>
              )}
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-emerald-100 text-emerald-800">
                最终 {confirmedEcoRows.length}
              </span>
            </button>

            <button
              onClick={() => setActiveSubTab('customer')}
              className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeSubTab === 'customer'
                  ? 'border-sky-600 text-sky-800 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-t-lg'
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span>客户反馈 ECO 详情</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-sky-100 text-sky-700">
                {customerEcoList.length}
              </span>
            </button>

            <button
              onClick={() => setActiveSubTab('workOrders')}
              className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeSubTab === 'workOrders'
                  ? 'border-purple-600 text-purple-800 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-t-lg'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>工单反算 ECO 详情</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-purple-100 text-purple-700">
                {woEcoList.length}
              </span>
            </button>

            <button
              onClick={() => setActiveSubTab('monthly')}
              className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeSubTab === 'monthly'
                  ? 'border-slate-800 text-slate-900 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-t-lg'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>合同期月度 ECO 考核对比</span>
            </button>
          </div>

          {/* Global Search & Category Filter (for data tabs) */}
          {activeSubTab !== 'monthly' && (
            <div className="flex items-center gap-2 pb-2.5 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="搜索编号 / 事件 / 函件 / 工单..."
                  className="pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 w-56 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div className="relative flex items-center">
                <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <select
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value)}
                  className="pl-7 pr-6 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-cyan-500"
                >
                  {ECO_CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="p-5">
          {/* ===================================================================== */}
          {/* TAB 1: ECO 合并对账与最终确认清单                                      */}
          {/* ===================================================================== */}
          {activeSubTab === 'reconcile' && (
            <div className="space-y-6">
              {/* Reconciliation Filter & Batch Action Bar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 mr-1">确认状态筛选:</span>
                  {(
                    [
                      { key: 'ALL', label: `全部对账项 (${reconciliationRows.length})` },
                      { key: 'PENDING', label: `待人工确认 (${pendingCount})` },
                      { key: 'CONFIRMED', label: `已确认·最终清单 (${confirmedEcoRows.length})` },
                      { key: 'REJECTED', label: `已剔除 (${rejectedCount})` }
                    ] as const
                  ).map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setReconcileStatusFilter(tab.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                        reconcileStatusFilter === tab.key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}

                  <span className="h-4 w-px bg-slate-300 mx-1 hidden sm:inline-block" />

                  <select
                    value={reconcileMatchFilter}
                    onChange={e => setReconcileMatchFilter(e.target.value as 'ALL' | MatchType)}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="ALL">全部来源匹配类型</option>
                    <option value="MATCHED">双源匹配 (客户+工单)</option>
                    <option value="CUSTOMER_ONLY">仅客户反馈</option>
                    <option value="WORKORDER_ONLY">仅工单反算</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleOpenAddCustomerEco}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-sky-300 text-xs font-semibold transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>补录客户反馈 ECO</span>
                  </button>
                  <button
                    onClick={handleBatchConfirmAllPending}
                    disabled={pendingCount === 0}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      pendingCount > 0
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>一键确认全部待审 ({pendingCount})</span>
                  </button>
                </div>
              </div>

              {/* Unified Side-by-Side Reconciliation Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-bold">
                    <GitCompareArrows className="w-4 h-4 text-cyan-400" />
                    <span>双源 ECO 合并对账工作台（客户反馈 ECO vs 工单反算 ECO）</span>
                  </div>
                  <span className="text-[11px] text-slate-300">
                    逐行比对双源时段与时长差异，选择采纳依据或人工调整后点击「确认纳入」进入最终清单
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                      <tr>
                        <th className="py-3 px-3 min-w-[210px]">事件与来源匹配</th>
                        <th className="py-3 px-3 min-w-[200px] bg-sky-50/60 border-l border-slate-200 text-sky-900">
                          客户反馈 ECO（客户申报）
                        </th>
                        <th className="py-3 px-3 min-w-[200px] bg-purple-50/60 border-l border-slate-200 text-purple-900">
                          工单反算 ECO（系统反算）
                        </th>
                        <th className="py-3 px-3 text-center min-w-[95px] border-l border-slate-200">
                          双源差异 Δ
                        </th>
                        <th className="py-3 px-3 min-w-[215px] bg-emerald-50/50 border-l border-slate-200 text-emerald-900">
                          人工裁定依据与最终值
                        </th>
                        <th className="py-3 px-3 min-w-[140px] border-l border-slate-200">
                          人工确认状态
                        </th>
                        <th className="py-3 px-3 text-center min-w-[145px]">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredReconciliationRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            当前筛选条件下暂无 ECO 对账记录
                          </td>
                        </tr>
                      ) : (
                        filteredReconciliationRows.map(row => (
                          <tr
                            key={row.rowKey}
                            className={`transition-colors ${
                              row.confirmStatus === 'CONFIRMED'
                                ? 'bg-emerald-50/25 hover:bg-emerald-50/45'
                                : row.confirmStatus === 'REJECTED'
                                ? 'bg-slate-50/70 opacity-70 hover:opacity-100'
                                : 'hover:bg-slate-50/80'
                            }`}
                          >
                            {/* Col 1: Event & Match */}
                            <td className="py-3 px-3 align-top">
                              <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                {getMatchBadge(row.matchType, row.deltaMinutes)}
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                  {row.finalCategory}
                                </span>
                              </div>
                              <div className="font-bold text-slate-800 leading-snug">{row.title}</div>
                              <div className="text-[11px] text-slate-500 mt-1">
                                范围: {row.affectedScope}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                函件/依据号: {row.finalDocNo}
                              </div>
                            </td>

                            {/* Col 2: Customer Feedback ECO */}
                            <td className="py-3 px-3 align-top bg-sky-50/20 border-l border-slate-100">
                              {row.customerItem ? (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-mono font-bold text-sky-800 text-[11px]">
                                      {row.customerItem.feedbackNo}
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 font-mono font-bold text-[11px]">
                                      {row.customerItem.reportedMinutes} min
                                    </span>
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-600">
                                    {row.customerItem.ecoStartTime} ~ {row.customerItem.ecoEndTime}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    渠道: {row.customerItem.submitChannel} · {row.customerItem.submitter}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-400 italic py-2">
                                  — 客户暂未申报反馈 —
                                </div>
                              )}
                            </td>

                            {/* Col 3: Work Order Back-Calculated ECO */}
                            <td className="py-3 px-3 align-top bg-purple-50/20 border-l border-slate-100">
                              {row.woItem ? (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-mono font-bold text-purple-800 text-[11px]">
                                      {row.woItem.orderNo}
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 font-mono font-bold text-[11px]">
                                      {row.woItem.ecoExemptMins || 0} min
                                    </span>
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-600">
                                    {row.woItem.createTime} ~ {row.woItem.closeTime || row.woItem.solutionTime || '闭环'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    消缺人: {row.woItem.assignee} · {row.woItem.faultCategory}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-400 italic py-2">
                                  — 无关联停运消缺工单 —
                                </div>
                              )}
                            </td>

                            {/* Col 4: Delta */}
                            <td className="py-3 px-3 align-top text-center border-l border-slate-100">
                              {row.deltaMinutes === null ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px] font-medium">
                                  单源项
                                </span>
                              ) : row.deltaMinutes === 0 ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[11px]">
                                  0 min
                                </span>
                              ) : (
                                <div className="space-y-0.5">
                                  <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-mono font-bold text-[11px]">
                                    {row.deltaMinutes > 0 ? `+${row.deltaMinutes}` : row.deltaMinutes} min
                                  </span>
                                  <div className="text-[10px] text-amber-700">
                                    {row.deltaMinutes > 0 ? '客户高于工单' : '工单高于客户'}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* Col 5: Adopted Basis & Final Confirmed Value */}
                            <td className="py-3 px-3 align-top bg-emerald-50/15 border-l border-slate-100">
                              <div className="flex items-center gap-1 flex-wrap mb-1.5">
                                {row.customerItem && (
                                  <button
                                    onClick={() => handleSelectBasis(row.rowKey, 'CUSTOMER')}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-all ${
                                      row.adoptedSource === 'CUSTOMER'
                                        ? 'bg-sky-600 text-white border-sky-600'
                                        : 'bg-white text-slate-600 border-slate-300 hover:border-sky-400'
                                    }`}
                                  >
                                    采纳客户
                                  </button>
                                )}
                                {row.woItem && (
                                  <button
                                    onClick={() => handleSelectBasis(row.rowKey, 'WORKORDER')}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-all ${
                                      row.adoptedSource === 'WORKORDER'
                                        ? 'bg-purple-600 text-white border-purple-600'
                                        : 'bg-white text-slate-600 border-slate-300 hover:border-purple-400'
                                    }`}
                                  >
                                    采纳工单
                                  </button>
                                )}
                                <button
                                  onClick={() => openAdjustModal(row)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-all inline-flex items-center gap-0.5 ${
                                    row.adoptedSource === 'CUSTOM'
                                      ? 'bg-cyan-600 text-white border-cyan-600'
                                      : 'bg-white text-slate-600 border-slate-300 hover:border-cyan-400'
                                  }`}
                                >
                                  <SlidersHorizontal className="w-2.5 h-2.5" />
                                  人工调整
                                </button>
                              </div>

                              <div className="flex items-baseline gap-1.5">
                                <span className="text-sm font-bold font-mono text-emerald-700">
                                  {row.finalMinutes} min
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  ({(row.finalMinutes / 60).toFixed(2)} h)
                                </span>
                              </div>
                              <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                                {row.finalStartTime} ~ {row.finalEndTime}
                              </div>
                              {row.auditRemark && (
                                <div className="text-[10px] text-cyan-800 bg-cyan-50 border border-cyan-200 rounded px-1.5 py-0.5 mt-1 line-clamp-1">
                                  备注: {row.auditRemark}
                                </div>
                              )}
                            </td>

                            {/* Col 6: Manual Confirmation Status */}
                            <td className="py-3 px-3 align-top border-l border-slate-100">
                              <div className="space-y-1">
                                {getConfirmBadge(row.confirmStatus)}
                                {row.confirmedBy && (
                                  <div className="text-[10px] text-slate-500">
                                    确认人: {row.confirmedBy}
                                  </div>
                                )}
                                {row.confirmedAt && (
                                  <div className="text-[10px] font-mono text-slate-400">
                                    {row.confirmedAt}
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Col 7: Actions */}
                            <td className="py-3 px-3 align-top text-center">
                              <div className="flex flex-col items-center gap-1.5">
                                {row.confirmStatus === 'PENDING' && (
                                  <>
                                    <button
                                      onClick={() => handleSetConfirmStatus(row, 'CONFIRMED')}
                                      className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition-colors"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>确认纳入</span>
                                    </button>
                                    <div className="flex items-center gap-1 w-full">
                                      <button
                                        onClick={() => openAdjustModal(row)}
                                        className="flex-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[10px] font-semibold"
                                      >
                                        调整
                                      </button>
                                      <button
                                        onClick={() => handleSetConfirmStatus(row, 'REJECTED')}
                                        className="flex-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-semibold"
                                      >
                                        剔除
                                      </button>
                                    </div>
                                  </>
                                )}

                                {row.confirmStatus === 'CONFIRMED' && (
                                  <div className="flex items-center gap-1 w-full">
                                    <button
                                      onClick={() => openAdjustModal(row)}
                                      className="flex-1 px-2 py-1 rounded border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 text-[10px] font-semibold"
                                    >
                                      修改裁定
                                    </button>
                                    <button
                                      onClick={() => handleSetConfirmStatus(row, 'PENDING')}
                                      className="flex-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 text-[10px] font-semibold"
                                    >
                                      撤回
                                    </button>
                                  </div>
                                )}

                                {row.confirmStatus === 'REJECTED' && (
                                  <button
                                    onClick={() => handleSetConfirmStatus(row, 'PENDING')}
                                    className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>恢复待审</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Final Confirmed ECO List Summary Panel */}
              <div className="border-2 border-emerald-200 rounded-xl overflow-hidden bg-emerald-50/20">
                <div className="px-4 py-3 bg-emerald-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    <h3 className="text-xs font-bold tracking-wide">
                      最终人工确认 ECO 免责清单（用于合同 SLA 结算与归档导出）
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 font-mono text-[11px] font-bold text-emerald-100">
                      共 {confirmedEcoRows.length} 项 · 合计 {confirmedTotalMinutes} min ({confirmedTotalHours} h)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowReportModal(true)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold border border-white/20"
                    >
                      <Printer className="w-3 h-3" />
                      <span>打印报告</span>
                    </button>
                    <button
                      onClick={handleExportFinalCsv}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-emerald-950 text-[11px] font-bold shadow-2xs"
                    >
                      <Download className="w-3 h-3" />
                      <span>导出最终清单 (CSV)</span>
                    </button>
                  </div>
                </div>

                {confirmedEcoRows.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    尚未有人工确认纳入的 ECO 条目，请在上方对账工作台核对并点击「确认纳入」或「一键确认全部待审」。
                  </div>
                ) : (
                  <div className="overflow-x-auto bg-white">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-emerald-50/70 border-b border-emerald-200 font-semibold text-emerald-900">
                        <tr>
                          <th className="py-2.5 px-3">最终编号</th>
                          <th className="py-2.5 px-3">采纳依据</th>
                          <th className="py-2.5 px-3">事件标题与影响范围</th>
                          <th className="py-2.5 px-3">最终核免时段</th>
                          <th className="py-2.5 px-3 text-right">最终核免时长</th>
                          <th className="py-2.5 px-3">外因类别 & 佐证函件</th>
                          <th className="py-2.5 px-3">人工确认信息</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {confirmedEcoRows.map((row, idx) => (
                          <tr key={row.rowKey} className="hover:bg-emerald-50/30">
                            <td className="py-2.5 px-3 font-mono font-bold text-emerald-800">
                              ECO-FINAL-{String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  row.adoptedSource === 'CUSTOMER'
                                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                                    : row.adoptedSource === 'WORKORDER'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : 'bg-cyan-50 text-cyan-800 border-cyan-200'
                                }`}
                              >
                                {row.adoptedSource === 'CUSTOMER'
                                  ? '采纳客户反馈'
                                  : row.adoptedSource === 'WORKORDER'
                                  ? '采纳工单反算'
                                  : '人工调整裁定'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-800">{row.title}</div>
                              <div className="text-[11px] text-slate-500">{row.affectedScope}</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                              {row.finalStartTime} ~ {row.finalEndTime}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                              {row.finalMinutes} min
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="text-[11px] font-semibold text-slate-700">{row.finalCategory}</div>
                              <div className="text-[10px] font-mono text-slate-400">{row.finalDocNo}</div>
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-slate-600">
                              <div>{row.confirmedBy || '陈审核 (SLA管理员)'}</div>
                              <div className="text-[10px] font-mono text-slate-400">{row.confirmedAt}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 2: 客户反馈 ECO 详情（替代原告警 ECO 配置详情列表）                   */}
          {/* ===================================================================== */}
          {activeSubTab === 'customer' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-slate-600 flex items-center gap-2">
                  <span>
                    客户通过邮件函件、客户门户、调度通知单或月度例会提交的合同期 ECO 免责申报明细列表
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleOpenAddCustomerEco}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-2xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>新增客户反馈 ECO</span>
                  </button>
                  <button
                    onClick={() => setActiveSubTab('reconcile')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-300 text-xs font-semibold transition-colors"
                  >
                    <GitCompareArrows className="w-3.5 h-3.5" />
                    <span>前往合并对账确认</span>
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                      <tr>
                        <th className="py-3 px-3">反馈编号与事件摘要</th>
                        <th className="py-3 px-3">反馈渠道与提交人</th>
                        <th className="py-3 px-3">影响范围 / 关联工单</th>
                        <th className="py-3 px-3">客户申报 ECO 时段</th>
                        <th className="py-3 px-3 text-right">客户申报时长</th>
                        <th className="py-3 px-3">外因类别与佐证函件</th>
                        <th className="py-3 px-3">对账确认状态</th>
                        <th className="py-3 px-3 text-center">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredCustomerEco.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-400">
                            暂无匹配的客户反馈 ECO 详情记录
                          </td>
                        </tr>
                      ) : (
                        filteredCustomerEco.map(item => {
                          const linkedRow = getRowByCustomerId(item.id);
                          return (
                            <tr key={item.id} className="hover:bg-sky-50/30 transition-colors">
                              <td className="py-3 px-3 max-w-[260px]">
                                <div className="font-mono font-bold text-sky-700 text-[11px]">
                                  {item.feedbackNo}
                                </div>
                                <div className="font-bold text-slate-800 mt-0.5 leading-snug">
                                  {item.title}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                                  {item.reason}
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                                  {item.submitChannel}
                                </span>
                                <div className="text-[11px] text-slate-700 mt-1 font-medium">
                                  {item.submitter}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400">
                                  {item.submitTime}
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <div className="text-slate-700 font-medium">{item.affectedScope}</div>
                                {item.linkedWorkOrderNo ? (
                                  <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 font-mono text-[10px] font-semibold">
                                    <Wrench className="w-2.5 h-2.5" />
                                    {item.linkedWorkOrderNo}
                                  </div>
                                ) : (
                                  <div className="mt-1 text-[10px] text-slate-400">未关联消缺工单</div>
                                )}
                              </td>

                              <td className="py-3 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                <div>{item.ecoStartTime}</div>
                                <div className="text-slate-400">至 {item.ecoEndTime}</div>
                              </td>

                              <td className="py-3 px-3 text-right font-mono font-bold text-sky-800 whitespace-nowrap">
                                {item.reportedMinutes} min
                              </td>

                              <td className="py-3 px-3">
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
                                  {item.category}
                                </span>
                                <div className="font-mono text-[11px] text-slate-600 mt-1">
                                  {item.docNo || '-'}
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                {linkedRow ? (
                                  <div className="space-y-1">
                                    {getConfirmBadge(linkedRow.confirmStatus)}
                                    <div className="text-[10px] text-slate-500">
                                      {linkedRow.matchType === 'MATCHED' ? '已匹配工单反算' : '单源客户反馈'}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">待对账</span>
                                )}
                              </td>

                              <td className="py-3 px-3 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => {
                                      setIsCreatingCustomerEco(false);
                                      setEditingCustomerEco(item);
                                    }}
                                    className="p-1.5 rounded text-sky-700 hover:bg-sky-100 transition-colors"
                                    title="编辑客户反馈 ECO"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteCustomerEco(item.id, item.feedbackNo)}
                                    className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                    title="删除客户反馈 ECO"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 3: 工单反算 ECO 详情                                               */}
          {/* ===================================================================== */}
          {activeSubTab === 'workOrders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  依据停运/消缺工单起止闭环时间自动反算生成的合同期 ECO 免责明细，可与客户反馈 ECO 合并对账
                </span>
                <button
                  onClick={() => setActiveSubTab('reconcile')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-300 text-xs font-semibold transition-colors w-fit"
                >
                  <GitCompareArrows className="w-3.5 h-3.5" />
                  <span>前往合并对账确认</span>
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                      <tr>
                        <th className="py-3 px-3">工单编号与消缺主题</th>
                        <th className="py-3 px-3">工单反算起止时段</th>
                        <th className="py-3 px-3 text-right">工单反算时长</th>
                        <th className="py-3 px-3">外因类别与反算说明</th>
                        <th className="py-3 px-3">证明函件编号</th>
                        <th className="py-3 px-3">对账确认状态</th>
                        <th className="py-3 px-3">消缺/核准人</th>
                        <th className="py-3 px-3 text-center">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredWorkOrders.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-400">
                            暂无匹配的工单反算 ECO 记录
                          </td>
                        </tr>
                      ) : (
                        filteredWorkOrders.map(wo => {
                          const linkedRow = getRowByWoOrderNo(wo.orderNo);
                          return (
                            <tr key={wo.id} className="hover:bg-purple-50/30 transition-colors">
                              <td className="py-3 px-3 max-w-[260px]">
                                <div className="font-mono font-bold text-purple-700 text-[11px]">
                                  {wo.orderNo}
                                </div>
                                <div className="font-bold text-slate-800 mt-0.5 leading-snug">
                                  {wo.title}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  故障类别: {wo.faultCategory}
                                </div>
                              </td>

                              <td className="py-3 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                <div>{wo.createTime}</div>
                                <div className="text-slate-400">
                                  至 {wo.closeTime || wo.solutionTime || '已闭环'}
                                </div>
                              </td>

                              <td className="py-3 px-3 text-right font-mono font-bold text-purple-800 whitespace-nowrap">
                                {wo.ecoExemptMins || 0} min
                              </td>

                              <td className="py-3 px-3 max-w-[240px]">
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
                                  {wo.ecoExemptCategory || '电网外因免责'}
                                </span>
                                <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                                  {wo.ecoExemptReason}
                                </p>
                              </td>

                              <td className="py-3 px-3 font-mono text-[11px] text-slate-700">
                                {wo.ecoExemptDocNo || 'CSG-GRID-2026-DISP'}
                              </td>

                              <td className="py-3 px-3">
                                {linkedRow ? (
                                  <div className="space-y-1">
                                    {getConfirmBadge(linkedRow.confirmStatus)}
                                    <div className="text-[10px] text-slate-500">
                                      {linkedRow.matchType === 'MATCHED'
                                        ? `已匹配 ${linkedRow.customerItem?.feedbackNo}`
                                        : '单源工单反算'}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">待对账</span>
                                )}
                              </td>

                              <td className="py-3 px-3 text-[11px] text-slate-600">
                                {wo.ecoExemptOperator || wo.assignee}
                              </td>

                              <td className="py-3 px-3 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => setEditingWoEco(wo)}
                                    className="p-1.5 rounded text-purple-700 hover:bg-purple-100 transition-colors"
                                    title="编辑工单反算 ECO 工时与函件编号"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => onNavigateTab(2)}
                                    className="p-1.5 rounded text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                                    title="前往工单中心查看详细消缺记录"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleRemoveWoEco(wo.orderNo)}
                                    className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                    title="撤销工单反算 ECO"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 4: 合同期月度 ECO 考核对比                                         */}
          {/* ===================================================================== */}
          {activeSubTab === 'monthly' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>当年合同期逐月最终确认 ECO 核减对比与可用度修正履约表</span>
                <span className="font-mono text-slate-500">
                  考核门槛: <strong className="text-amber-600">{site.slaThreshold}%</strong>
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                      <tr>
                        <th className="py-3 px-3">合同月份</th>
                        <th className="py-3 px-3 text-right">日历运行总分钟</th>
                        <th className="py-3 px-3 text-right">原始停机扣减 (min)</th>
                        <th className="py-3 px-3 text-right font-bold text-cyan-800">最终确认 ECO 核减 (min)</th>
                        <th className="py-3 px-3 text-right">净扣减时长 (min)</th>
                        <th className="py-3 px-3 text-right font-mono">原始可用度</th>
                        <th className="py-3 px-3 text-right font-mono font-bold text-emerald-600">ECO修正审计可用度</th>
                        <th className="py-3 px-3 text-center">SLA考核结论</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                      {monthlyData.map(m => {
                        const netMins = Math.max(0, m.rawMins - m.ecoMins);
                        const isGain = m.auditAvail > m.rawAvail;
                        const isFulfilled = m.auditAvail >= site.slaThreshold;
                        return (
                          <tr key={m.month} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-3 font-bold text-slate-800">{m.month}</td>
                            <td className="py-3 px-3 text-right text-slate-600">{m.calMins.toLocaleString()}</td>
                            <td className="py-3 px-3 text-right text-rose-600">{m.rawMins}</td>
                            <td className="py-3 px-3 text-right font-bold text-cyan-700">
                              {m.ecoMins > 0 ? `-${m.ecoMins}` : '0'}
                            </td>
                            <td className="py-3 px-3 text-right text-slate-800">{netMins}</td>
                            <td className="py-3 px-3 text-right text-slate-700">{m.rawAvail}%</td>
                            <td className="py-3 px-3 text-right font-bold text-emerald-600">
                              <span>{m.auditAvail}%</span>
                              {isGain && (
                                <span className="text-[10px] text-cyan-600 font-normal ml-1">
                                  (+{(m.auditAvail - m.rawAvail).toFixed(2)}%)
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-sans font-bold border ${
                                  isFulfilled
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                    : 'bg-rose-100 text-rose-800 border-rose-200'
                                }`}
                              >
                                {isFulfilled ? '履约达标' : '未达标'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODAL 1: Add / Edit Customer Feedback ECO                              */}
      {/* ===================================================================== */}
      {editingCustomerEco && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquareText className="w-4 h-4 text-sky-400" />
                <h3 className="font-bold text-sm">
                  {isCreatingCustomerEco ? '新增客户反馈 ECO 申报记录' : '编辑客户反馈 ECO 详情'}
                </h3>
              </div>
              <button
                onClick={() => {
                  setEditingCustomerEco(null);
                  setIsCreatingCustomerEco(false);
                }}
                className="p-1 rounded text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">客户反馈编号</label>
                  <input
                    type="text"
                    value={editingCustomerEco.feedbackNo}
                    onChange={e => setEditingCustomerEco({ ...editingCustomerEco, feedbackNo: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">反馈来源渠道</label>
                  <select
                    value={editingCustomerEco.submitChannel}
                    onChange={e =>
                      setEditingCustomerEco({
                        ...editingCustomerEco,
                        submitChannel: e.target.value as FeedbackChannel
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-800"
                  >
                    <option value="邮件函件">邮件函件</option>
                    <option value="客户门户">客户门户</option>
                    <option value="调度通知单">调度通知单</option>
                    <option value="月度例会纪要">月度例会纪要</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">客户反馈事件标题 *</label>
                <input
                  type="text"
                  value={editingCustomerEco.title}
                  onChange={e => setEditingCustomerEco({ ...editingCustomerEco, title: e.target.value })}
                  placeholder="例如：电网调度迎峰度夏受控下压停运"
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">提交人</label>
                  <input
                    type="text"
                    value={editingCustomerEco.submitter}
                    onChange={e => setEditingCustomerEco({ ...editingCustomerEco, submitter: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">影响范围 / 设备</label>
                  <input
                    type="text"
                    value={editingCustomerEco.affectedScope}
                    onChange={e => setEditingCustomerEco({ ...editingCustomerEco, affectedScope: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">申报开始时间</label>
                  <input
                    type="text"
                    value={editingCustomerEco.ecoStartTime}
                    onChange={e => setEditingCustomerEco({ ...editingCustomerEco, ecoStartTime: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">申报结束时间</label>
                  <input
                    type="text"
                    value={editingCustomerEco.ecoEndTime}
                    onChange={e => setEditingCustomerEco({ ...editingCustomerEco, ecoEndTime: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">申报核免时长 (min)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingCustomerEco.reportedMinutes}
                    onChange={e =>
                      setEditingCustomerEco({ ...editingCustomerEco, reportedMinutes: Number(e.target.value) })
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-sky-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">外因免责类别</label>
                  <select
                    value={editingCustomerEco.category}
                    onChange={e => setEditingCustomerEco({ ...editingCustomerEco, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-800"
                  >
                    {ECO_CATEGORIES.filter(c => c.id !== 'ALL').map(c => (
                      <option key={c.id} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">关联消缺工单编号 (可选，用于自动对账)</label>
                  <select
                    value={editingCustomerEco.linkedWorkOrderNo || ''}
                    onChange={e =>
                      setEditingCustomerEco({ ...editingCustomerEco, linkedWorkOrderNo: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                  >
                    <option value="">不关联工单（作为仅客户反馈项）</option>
                    {woEcoList.map(wo => (
                      <option key={wo.orderNo} value={wo.orderNo}>
                        {wo.orderNo} ({wo.ecoExemptMins || 0} min) - {wo.title.slice(0, 18)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">佐证函件 / 调令编号</label>
                <input
                  type="text"
                  value={editingCustomerEco.docNo}
                  onChange={e => setEditingCustomerEco({ ...editingCustomerEco, docNo: e.target.value })}
                  placeholder="例如：CSG-DISP-2026-019"
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">客户反馈原因与免责说明</label>
                <textarea
                  rows={3}
                  value={editingCustomerEco.reason}
                  onChange={e => setEditingCustomerEco({ ...editingCustomerEco, reason: e.target.value })}
                  placeholder="填写客户函件原由、免责条款依据等"
                  className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-slate-800"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => {
                  setEditingCustomerEco(null);
                  setIsCreatingCustomerEco(false);
                }}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                onClick={handleSaveCustomerEco}
                className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-2xs"
              >
                {isCreatingCustomerEco ? '新增并同步至对账台' : '保存变更'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: Edit Work-Order Back-Calculated ECO                           */}
      {/* ===================================================================== */}
      {editingWoEco && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-purple-400" />
                <h3 className="font-bold text-sm">编辑工单反算 ECO 明细</h3>
              </div>
              <button
                onClick={() => setEditingWoEco(null)}
                className="p-1 rounded text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <div className="font-bold text-slate-800">
                  {editingWoEco.orderNo} - {editingWoEco.title}
                </div>
                <div className="text-slate-500 font-mono">消缺类别: {editingWoEco.faultCategory}</div>
                <div className="text-slate-500 font-mono">
                  时段: {editingWoEco.createTime} 至 {editingWoEco.closeTime || editingWoEco.solutionTime}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">工单反算 ECO 工时 (分钟)</label>
                <input
                  type="number"
                  min={0}
                  value={editingWoEco.ecoExemptMins || 0}
                  onChange={e => setEditingWoEco({ ...editingWoEco, ecoExemptMins: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-purple-800"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">证明函件编号</label>
                <input
                  type="text"
                  value={editingWoEco.ecoExemptDocNo || ''}
                  onChange={e => setEditingWoEco({ ...editingWoEco, ecoExemptDocNo: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">反算依据与说明</label>
                <textarea
                  rows={3}
                  value={editingWoEco.ecoExemptReason || ''}
                  onChange={e => setEditingWoEco({ ...editingWoEco, ecoExemptReason: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-slate-800"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setEditingWoEco(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                onClick={() => {
                  setWoEcoList(prev => prev.map(w => (w.id === editingWoEco.id ? editingWoEco : w)));
                  setEditingWoEco(null);
                  triggerToast('已更新工单反算 ECO 参数并同步对账视图');
                }}
                className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-2xs"
              >
                保存变更
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: Manual Adjustment (人工调整裁定)                               */}
      {/* ===================================================================== */}
      {adjustingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm">人工调整裁定最终 ECO 参数</h3>
              </div>
              <button
                onClick={() => setAdjustingRow(null)}
                className="p-1 rounded text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-800">{adjustingRow.title}</div>
                <div className="flex flex-wrap gap-3 text-[11px] font-mono">
                  <span className="text-sky-700">
                    客户申报: {adjustingRow.customerMins !== undefined ? `${adjustingRow.customerMins} min` : '无'}
                  </span>
                  <span className="text-purple-700">
                    工单反算: {adjustingRow.woMins !== undefined ? `${adjustingRow.woMins} min` : '无'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">最终核免开始时间</label>
                  <input
                    type="text"
                    value={adjustingRow.finalStartTime}
                    onChange={e => setAdjustingRow({ ...adjustingRow, finalStartTime: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">最终核免结束时间</label>
                  <input
                    type="text"
                    value={adjustingRow.finalEndTime}
                    onChange={e => setAdjustingRow({ ...adjustingRow, finalEndTime: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">最终裁定核免时长 (min)</label>
                  <input
                    type="number"
                    min={0}
                    value={adjustingRow.finalMinutes}
                    onChange={e => setAdjustingRow({ ...adjustingRow, finalMinutes: Number(e.target.value) })}
                    className="w-full bg-emerald-50 border border-emerald-300 rounded px-2.5 py-1.5 font-mono font-bold text-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">最终外因类别</label>
                  <select
                    value={adjustingRow.finalCategory}
                    onChange={e => setAdjustingRow({ ...adjustingRow, finalCategory: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-slate-800"
                  >
                    {ECO_CATEGORIES.filter(c => c.id !== 'ALL').map(c => (
                      <option key={c.id} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">佐证函件编号</label>
                <input
                  type="text"
                  value={adjustingRow.finalDocNo}
                  onChange={e => setAdjustingRow({ ...adjustingRow, finalDocNo: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-800"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">人工裁定审核备注</label>
                <textarea
                  rows={3}
                  value={adjustingRow.auditRemark}
                  onChange={e => setAdjustingRow({ ...adjustingRow, auditRemark: e.target.value })}
                  placeholder="说明双方协商裁定依据（例如：核减并网前等待时长，双方确认按 205 分钟结算）"
                  className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-slate-800"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setAdjustingRow(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                onClick={() => handleSaveAdjustment(false)}
                className="px-3.5 py-1.5 rounded-lg border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 text-xs font-semibold"
              >
                仅保存裁定值
              </button>
              <button
                onClick={() => handleSaveAdjustment(true)}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs"
              >
                保存并确认纳入最终清单
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: Formal Audit Report Preview Modal                             */}
      {/* ===================================================================== */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm">合同期最终确认 ECO 免责审计报告预览</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportFinalCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>导出最终清单 CSV</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>打印 / 另存 PDF</span>
                </button>
                <button
                  onClick={() => setShowReportModal(false)}
                  className="p-1 rounded text-slate-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 overflow-y-auto space-y-6 text-slate-800 bg-white">
              {/* Report Title */}
              <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    {site.siteName} · 合同期 ECO 最终核免审计确认报告
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    合同编号：{site.contractNo} ｜ 客户：{site.customer} ｜ 考核期：{contractStart} 至 {contractEnd}
                  </p>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-500">
                  <div>生成时间：{getNowFormatted()}</div>
                  <div>最终确认项数：{confirmedEcoRows.length} 项</div>
                </div>
              </div>

              {/* Executive Summary */}
              <div className="grid grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">客户反馈申报汇总</div>
                  <div className="text-base font-bold font-mono text-sky-700 mt-1">
                    {customerEcoList.length} 项 / {totalCustomerEcoMinutes} min
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">工单反算汇总</div>
                  <div className="text-base font-bold font-mono text-purple-700 mt-1">
                    {woEcoList.length} 项 / {totalWoEcoMinutes} min
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <div className="text-emerald-700 font-semibold">最终人工确认核免总时长</div>
                  <div className="text-base font-bold font-mono text-emerald-800 mt-1">
                    {confirmedTotalMinutes} min ({confirmedTotalHours} h)
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-cyan-50 border border-cyan-200">
                  <div className="text-cyan-800 font-semibold">可用度修正结论</div>
                  <div className="text-base font-bold font-mono text-cyan-900 mt-1">
                    {site.currentAvailability}% → {auditedAvailability}%
                  </div>
                </div>
              </div>

              {/* Final Confirmed ECO Table */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-emerald-600" />
                  <span>一、最终人工确认 ECO 免责清单（共 {confirmedEcoRows.length} 项）</span>
                </h4>
                <table className="w-full text-left text-[11px] border border-slate-300">
                  <thead className="bg-slate-100 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-2.5 border-b border-slate-300">序号</th>
                      <th className="py-2 px-2.5 border-b border-slate-300">事件名称</th>
                      <th className="py-2 px-2.5 border-b border-slate-300">客户申报 / 工单反算</th>
                      <th className="py-2 px-2.5 border-b border-slate-300">裁定依据</th>
                      <th className="py-2 px-2.5 border-b border-slate-300">最终核免时段</th>
                      <th className="py-2 px-2.5 border-b border-slate-300 text-right">最终时长</th>
                      <th className="py-2 px-2.5 border-b border-slate-300">佐证函件号</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {confirmedEcoRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-400">
                          暂无已人工确认的 ECO 记录
                        </td>
                      </tr>
                    ) : (
                      confirmedEcoRows.map((row, idx) => (
                        <tr key={row.rowKey}>
                          <td className="py-2 px-2.5 font-mono font-bold">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="py-2 px-2.5">
                            <div className="font-semibold text-slate-800">{row.title}</div>
                            <div className="text-[10px] text-slate-500">{row.finalCategory}</div>
                          </td>
                          <td className="py-2 px-2.5 font-mono text-[10px] text-slate-600">
                            <div>客户: {row.customerItem ? `${row.customerItem.reportedMinutes} min` : '-'}</div>
                            <div>工单: {row.woItem ? `${row.woItem.ecoExemptMins || 0} min` : '-'}</div>
                          </td>
                          <td className="py-2 px-2.5">
                            {row.adoptedSource === 'CUSTOMER'
                              ? '采纳客户反馈'
                              : row.adoptedSource === 'WORKORDER'
                              ? '采纳工单反算'
                              : '人工调整裁定'}
                          </td>
                          <td className="py-2 px-2.5 font-mono text-[10px]">
                            {row.finalStartTime} ~ {row.finalEndTime}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-emerald-700">
                            {row.finalMinutes} min
                          </td>
                          <td className="py-2 px-2.5 font-mono text-[10px]">{row.finalDocNo}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Signature Block */}
              <div className="grid grid-cols-2 gap-6 pt-6 border-t border-slate-200 text-xs">
                <div className="space-y-4">
                  <div className="font-bold text-slate-800">运维服务方签章确认：</div>
                  <div className="text-slate-500">核准人：____________________</div>
                  <div className="text-slate-500">日期：______ 年 ____ 月 ____ 日</div>
                </div>
                <div className="space-y-4">
                  <div className="font-bold text-slate-800">业主客户方签章确认（{site.customer}）：</div>
                  <div className="text-slate-500">授权代表：__________________</div>
                  <div className="text-slate-500">日期：______ 年 ____ 月 ____ 日</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
