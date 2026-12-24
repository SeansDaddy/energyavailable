import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StatusLampBadge } from '../common/StatusBadge';
import {
  ArrowLeft,
  Activity,
  Clock,
  Wrench,
  Sparkles,
  Zap,
  Radio,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  TrendingDown,
  TrendingUp,
  Cpu,
  Calendar,
  Archive,
  Edit3,
  FolderKanban,
  ShieldCheck,
  Calculator,
  UploadCloud,
  Layers
} from 'lucide-react';
import { AvailabilityDetailsTab } from './AvailabilityDetailsTab';
import {
  SiteAvailabilityDetailsDeepTab,
  AvailabilityDetailTarget
} from './SiteAvailabilityDetailsDeepTab';
import { MergedFaultsTab } from '../sites/MergedFaultsTab';
import { WorkOrdersTab } from '../sites/WorkOrdersTab';
import { EditSiteModal } from '../sites/EditSiteModal';
import { SiteScopedReportCenter } from '../reports/SiteScopedReportCenter';
import { HistoricalContractArchiveModal } from './HistoricalContractArchiveModal';
import { SiteContractEcoManagementTab } from './SiteContractEcoManagementTab';
import { RecalculateAvailabilityModal } from './RecalculateAvailabilityModal';

export const SiteAvailabilityDetailView: React.FC = () => {
  const {
    selectedSiteId,
    setSelectedSiteId,
    sites,
    availabilityDrilldownTab,
    setAvailabilityDrilldownTab,
    availabilityDrilldownDate,
    setAvailabilityDrilldownDate,
    setActiveTab,
    navigateToSiteDetail,
    updateSite,
    workOrders,
    contracts,
    reportCenterItems,
    openAiDrawer,
    navigateToContractDetail,
    navigateToLogImport,
    availabilityRecalcHistory,
    recalculateSiteAvailability
  } = useApp();

  const [showEditModal, setShowEditModal] = useState(false);
  const [editModalInitialTab, setEditModalInitialTab] = useState<'basic' | 'sla' | 'grid'>('basic');
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showRecalcModal, setShowRecalcModal] = useState(false);

  const site = sites.find(s => s.id === selectedSiteId) || sites[0];
  const latestSiteRecalc = availabilityRecalcHistory.find(r => r.siteId === site.id) || null;

  // Resolve current availability contract cleanly across id, contractNo, and associatedSites
  // Prefer AVAILABILITY or FLEXIBLE_CONDITION contracts over SOH-only FLEXIBLE_WARRANTY contracts
  const isAvailContract = (c: { contractType?: string }) =>
    !c.contractType || c.contractType === 'AVAILABILITY' || c.contractType === 'FLEXIBLE_CONDITION';
  const siteContractsMatched =
    contracts?.filter(
      c =>
        (site.contractId && c.id === site.contractId) ||
        (site.contractNo && c.contractNo === site.contractNo) ||
        c.associatedSites?.some(a => a.siteId === site.id)
    ) || [];
  const siteContract =
    siteContractsMatched.find(c => isAvailContract(c) && (c.id === site.contractId || c.contractNo === site.contractNo)) ||
    siteContractsMatched.find(c => isAvailContract(c)) ||
    siteContractsMatched[0];
  const effectiveContractNo = siteContract?.contractNo || site.contractNo || '';
  const currentContractStart = siteContract?.validFrom || '2026-01-01';
  const currentContractEnd = siteContract?.validTo || '2026-12-31';

  // Associated work orders for this site
  const siteOrders = workOrders.filter(
    w =>
      (w.siteId && site.id && w.siteId === site.id) ||
      (w.siteName && site.siteName && w.siteName === site.siteName) ||
      (w.contractNo && site.contractNo && w.contractNo === site.contractNo) ||
      (Boolean(site?.siteName && w?.siteName && site.siteName.length >= 2 && w.siteName.includes(site.siteName.slice(0, 4))))
  );

  const [faultCausalChainTarget, setFaultCausalChainTarget] = useState<{
    deviceCode?: string;
    activeSubView?: 'merged' | 'alarms';
    alarmId?: string;
    startDate?: string;
    endDate?: string;
    timeRangeLabel?: string;
  } | null>(null);

  const [availabilityDetailTarget, setAvailabilityDetailTarget] =
    useState<AvailabilityDetailTarget | null>(null);

  const isBreached = site.currentAvailability < site.slaThreshold;
  const gap = Number((site.currentAvailability - site.slaThreshold).toFixed(2));

  const siteReportsCount = reportCenterItems.filter(
    r => r.siteId === site.id && (r.category === 'AVAILABILITY_SLA' || !r.category)
  ).length;

  // Split tabs: 可用度概览 (0) & 可用度详情 (5) + existing drilldown tabs (1..4)
  const tabs = [
    {
      id: 0,
      label: '可用度概览',
      icon: Zap
    },
    {
      id: 5,
      label: '可用度详情',
      icon: Layers
    },
    {
      id: 1,
      label: '中断告警',
      icon: Clock,
      count: site.mergedFaults?.length || 0
    },
    {
      id: 2,
      label: '工单详情',
      icon: Wrench,
      count: siteOrders.length
    },
    {
      id: 3,
      label: '站点报告中心',
      icon: FolderKanban,
      count: siteReportsCount
    },
    {
      id: 4,
      label: '合同期ECO配置与报告',
      icon: ShieldCheck,
      count: siteOrders.filter(w => w.isEcoExempt).length + 4
    }
  ];

  const handleDrilldownNavigate = (
    targetIdx: number,
    extra?: {
      deviceCode?: string;
      activeSubView?: 'merged' | 'alarms';
      alarmId?: string;
      startDate?: string;
      endDate?: string;
      timeRangeLabel?: string;
    }
  ) => {
    if (extra) {
      setFaultCausalChainTarget(extra);
    } else {
      setFaultCausalChainTarget(null);
    }
    if (targetIdx === 1) {
      setAvailabilityDrilldownTab(1); // 中断告警
    } else if (targetIdx === 2) {
      setAvailabilityDrilldownTab(2); // 工单详情
    } else if (targetIdx === 3) {
      setAvailabilityDrilldownTab(3); // 站点报告中心
    } else if (targetIdx === 4) {
      setAvailabilityDrilldownTab(4); // 合同期ECO配置与报告
    } else if (targetIdx === 5) {
      setAvailabilityDrilldownTab(5); // 可用度详情
    } else {
      setAvailabilityDrilldownTab(0); // 可用度概览
    }
  };

  const handleSiteSwitch = (newSiteId: string) => {
    setSelectedSiteId(newSiteId);
  };

  const totalInterruptionMinutes = (site.mergedFaults || []).reduce(
    (acc, f) => acc + f.equivalentInterruptionMinutes,
    0
  );

  return (
    <div className="p-6 space-y-5 max-w-[1700px] mx-auto animate-in fade-in duration-200">
      {/* Availability Monitor Drilldown Master Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
        {/* Layer Breadcrumb & Quick Site Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
            <button
              onClick={() => setActiveTab('availability_monitor')}
              className="font-medium hover:text-blue-600 flex items-center gap-1 text-slate-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回可用度监控大盘</span>
            </button>
            <span>/</span>
            <span className="text-slate-600">{site.region}</span>
            <span>/</span>
            <span className="text-slate-600">{site.representativeOffice}</span>
            <span>/</span>
            <span className="text-slate-600">{site.customer}</span>
            <span>/</span>
            <span className="font-bold text-slate-900 font-mono">{site.siteCode}</span>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
              可用度下钻分析
            </span>
          </div>

          {/* Quick Site Switcher Dropdown */}
          <div className="flex items-center gap-2 self-start lg:self-auto">
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
              切换下钻站点:
            </span>
            <select
              value={site.id}
              onChange={e => handleSiteSwitch(e.target.value)}
              className="bg-slate-50 border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:border-blue-500 shadow-sm max-w-[320px] truncate"
            >
              {sites.map(s => (
                <option key={s.id} value={s.id}>
                  [{(s.statusLamp || 'UNKNOWN').toUpperCase()}] {s.siteCode} - {s.siteName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Site Profile & Action Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200 mt-0.5 shrink-0">
              <Radio className="w-6 h-6" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusLampBadge status={site.statusLamp} />
                <h1 className="text-lg font-bold text-slate-900">{site.siteName}</h1>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                  {site.siteCode}
                </span>

                {/* Current Contract Year Period Display */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-medium">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="text-slate-600">当年合同周期:</span>
                  <span className="font-mono font-bold text-indigo-900">
                    {currentContractStart} 至 {currentContractEnd}
                  </span>
                </div>

                {/* Query Previous Years Contract Archive Button */}
                <button
                  id="btn-query-historical-archive"
                  onClick={() => setShowArchiveModal(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold border border-slate-300 hover:border-indigo-400 shadow-2xs transition-all"
                  title="查询该站点之前每年合同的可用度监控归档信息与审计报表"
                >
                  <Archive className="w-3.5 h-3.5 text-indigo-600" />
                  <span>查询历年合同可用度归档</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-indigo-100 text-indigo-700 font-bold">
                    4个归档年
                  </span>
                </button>

                {/* Contract Period ECO Management & Report Button */}
                <button
                  id="btn-open-eco-management"
                  onClick={() => setAvailabilityDrilldownTab(4)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border shadow-2xs transition-all ${
                    availabilityDrilldownTab === 4
                      ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                      : 'bg-white hover:bg-cyan-50 text-slate-700 hover:text-cyan-800 border-slate-300 hover:border-cyan-400'
                  }`}
                  title="进入合同期独立的 ECO 配置和报告导出页面，展示告警与工单免责明细"
                >
                  <ShieldCheck className={`w-3.5 h-3.5 ${availabilityDrilldownTab === 4 ? 'text-white' : 'text-cyan-600'}`} />
                  <span>合同期ECO配置与报告</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500 mt-2">
                <span className="inline-flex items-center gap-1 group/field">
                  所属客户: <strong className="text-slate-800 font-semibold">{site.customer}</strong>
                  <button
                    onClick={() => setShowEditModal(true)}
                    className="p-0.5 rounded text-amber-600 hover:text-amber-800 hover:bg-amber-100 transition-colors opacity-70 group-hover/field:opacity-100"
                    title="点击编辑所属客户"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                </span>
                <span className="inline-flex items-center gap-1 group/field">
                  运维负责人: <strong className="text-slate-800 font-semibold">{site.owner}</strong>
                  {site.contactPhone && (
                    <span className="text-slate-400 font-mono text-[11px]">({site.contactPhone})</span>
                  )}
                  <button
                    onClick={() => setShowEditModal(true)}
                    className="p-0.5 rounded text-amber-600 hover:text-amber-800 hover:bg-amber-100 transition-colors opacity-70 group-hover/field:opacity-100"
                    title="点击编辑运维负责人及电话"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  关联合同:{' '}
                  <button
                    type="button"
                    onClick={() => navigateToContractDetail(siteContract?.id || effectiveContractNo, site.id)}
                    className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:underline font-mono font-semibold cursor-pointer"
                    title={siteContract ? `点击前往合同与履约台账查看【${siteContract.title}】` : '暂未关联合同，点击前往录入'}
                  >
                    <span>{effectiveContractNo || '暂未关联合同 (点击录入)'}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                  {siteContract && (
                    <span className="text-slate-600 max-w-[240px] truncate" title={siteContract.title}>
                      · {siteContract.title}
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1">
                  当年合同起始时间:{' '}
                  <span className="font-mono text-slate-800 font-semibold">{currentContractStart}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  当年合同结束时间:{' '}
                  <span className="font-mono text-slate-800 font-semibold">{currentContractEnd}</span>
                </span>
                <span>
                  装机规模:{' '}
                  <strong className="text-slate-800 font-medium">{site.capacityMw} MW</strong>
                </span>
                <span className="inline-flex items-center gap-1 group/field">
                  PCS功率配比:{' '}
                  <strong className="text-indigo-700 font-mono font-semibold">
                    {site.pcsPowerRatio || '1:1'}
                  </strong>
                  <button
                    onClick={() => {
                      setEditModalInitialTab('grid');
                      setShowEditModal(true);
                    }}
                    className="p-0.5 rounded text-amber-600 hover:text-amber-800 hover:bg-amber-100 transition-colors opacity-70 group-hover/field:opacity-100"
                    title="点击编辑PCS功率配比"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                </span>
                <span>
                  投运时间: <span className="font-mono text-slate-700">{site.commissioningDate}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Quick Metrics & Cross-View Nav Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3 text-xs">
              <div>
                <div className="text-[10px] text-slate-400 font-medium">当前当期可用度 (R1)</div>
                <div
                  className={`text-base font-black font-mono mt-0.5 flex items-center gap-1 ${
                    isBreached ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  <span>{site.currentAvailability}%</span>
                  {isBreached ? (
                    <span className="text-[10px] text-red-500 font-normal">({gap}%)</span>
                  ) : (
                    <span className="text-[10px] text-emerald-600 font-normal">(+{gap}%)</span>
                  )}
                </div>
              </div>
              <div className="h-7 w-px bg-slate-200" />
              <div>
                <div className="text-[10px] text-slate-400 font-medium">SLA履约考核门槛</div>
                <div className="text-base font-black font-mono text-slate-800 mt-0.5">
                  {site.slaThreshold}%
                </div>
              </div>
              <div className="h-7 w-px bg-slate-200" />
              <div>
                <div className="text-[10px] text-slate-400 font-medium">累计停机中断</div>
                <div className="text-base font-black font-mono text-red-600 mt-0.5">
                  {totalInterruptionMinutes} <span className="text-[10px] text-slate-400 font-normal">min</span>
                </div>
              </div>
            </div>

            {/* Recalculate Availability Button */}
            <button
              id="btn-recalculate-availability"
              onClick={() => setShowRecalcModal(true)}
              className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-bold border border-emerald-300 shadow-2xs transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title="对指定时段重新统计并校准单站可用度指标与逐日明细"
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-600" />
              <span>重新统计可用度</span>
            </button>

            {/* Edit Site Ledger Button */}
            <button
              onClick={() => {
                setEditModalInitialTab('basic');
                setShowEditModal(true);
              }}
              className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg text-xs font-bold border border-amber-300 shadow-2xs transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title="编辑该站点台账档案：修改所属客户、运维负责人、装机容量、PCS功率配比、SLA及工程参数"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-600" />
              <span>编辑台账信息</span>
            </button>

            {/* Jump to Contract Hub */}
            <button
              id="btn-view-site-contract"
              onClick={() => navigateToContractDetail(siteContract?.id || effectiveContractNo, site.id)}
              className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 hover:border-indigo-300 rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all whitespace-nowrap"
              title={siteContract ? `前往合同与履约台账查看合同【${siteContract.contractNo}】` : '为当前站点录入并关联合同'}
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
              <span>{siteContract ? '查看关联合同' : '录入关联合同'}</span>
              <ArrowUpRight className="w-3 h-3 text-indigo-500" />
            </button>

            {/* Jump to Offline Log Import */}
            <button
              id="btn-go-log-import"
              onClick={() => navigateToLogImport(site.id, 'availability_drilldown')}
              className="px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-all whitespace-nowrap"
              title="前往离线日志上传页为当前站点补采/覆盖导入离线运行日志包"
            >
              <UploadCloud className="w-3.5 h-3.5 text-sky-600" />
              <span>离线日志上传</span>
              <ArrowUpRight className="w-3 h-3 text-sky-500" />
            </button>

            {/* Jump to Site Ledger */}
            <button
              id="btn-view-site-ledger"
              onClick={() => navigateToSiteDetail(site.id, 0)}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 hover:text-blue-700 border border-slate-300 hover:border-blue-400 rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all group whitespace-nowrap"
              title="查看该站点的全景态势、核心设备拓扑、合同与SLA履约及离线日志批次"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600 group-hover:scale-110 transition-transform" />
              <span>查看站点台账</span>
              <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-blue-600 transition-colors" />
            </button>

            {/* AI Diagnosis */}
            <button
              onClick={() =>
                openAiDrawer(
                  `请针对站点【${site.siteName} (${site.siteCode})】展开深度可用度诊断。当前可用度为 ${site.currentAvailability}% (SLA门槛 ${site.slaThreshold}%)，累计等效 PCS 停机扣减 ${totalInterruptionMinutes} 分钟，当前有 ${site.mergedFaults.length} 场归并停机故障，请分析主要根因及改善建议。`
                )
              }
              className="px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI 可用度深度归因诊断</span>
            </button>
          </div>
        </div>

        {/* Data Starvation / Coverage Gap Hint Banner */}
        {(site.statusLamp === 'grey' || site.dataStarvedDays > 0 || site.dataCoverage < 100) && (
          <div className="px-3.5 py-2 bg-amber-50/80 border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2 flex-wrap">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>离线数据补采提示：</strong>
                当前站点数据完整率 <span className="font-mono font-bold">{site.dataCoverage}%</span>
                {site.dataStarvedDays > 0 && (
                  <> · 已连续未同步 <span className="font-mono font-bold text-red-700">{site.dataStarvedDays}</span> 天</>
                )}
                （最近导入: <span className="font-mono">{site.lastImportTime}</span>），可通过离线运行日志上传快速补全并重算可用度。
              </span>
            </div>
            <button
              onClick={() => navigateToLogImport(site.id, 'availability_drilldown')}
              className="px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 rounded font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <UploadCloud className="w-3.5 h-3.5 text-amber-600" />
              <span>前往离线日志上传</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Latest Recalculation Status Strip */}
        {latestSiteRecalc && (
          <div className="px-3.5 py-2 bg-emerald-50/70 border border-emerald-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2 flex-wrap">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>最近重算生效：</strong>
                时段 <span className="font-mono font-semibold">{latestSiteRecalc.startDate} ~ {latestSiteRecalc.endDate}</span>（{latestSiteRecalc.affectedDaysCount}天），
                时段均值 <span className="font-mono">{latestSiteRecalc.beforePeriodAvgAvail}% → <strong>{latestSiteRecalc.afterPeriodAvgAvail}%</strong></span>
                {' '}({latestSiteRecalc.deltaAvail >= 0 ? `+${latestSiteRecalc.deltaAvail}` : latestSiteRecalc.deltaAvail}% · 挽回 {latestSiteRecalc.recoveredMins} min)
              </span>
            </div>
            <button
              onClick={() => setShowRecalcModal(true)}
              className="text-emerald-700 hover:text-emerald-900 font-semibold underline whitespace-nowrap"
            >
              查看重算明细 / 再次重算
            </button>
          </div>
        )}

        {/* Availability Drilldown Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-3 mt-2">
          {tabs.map(t => {
            const Icon = t.icon;
            const isActive = availabilityDrilldownTab === t.id;
            return (
              <button
                key={t.id}
                id={`tab-avail-drilldown-${t.id}`}
                onClick={() => setAvailabilityDrilldownTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap border cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      isActive ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 0: 可用度概览 (趋势图 + 简洁的「拓扑染色 / 设备状态列表」双切，不在当前页面下钻详情) */}
      {availabilityDrilldownTab === 0 && (
        <AvailabilityDetailsTab
          site={site}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          selectedDate={availabilityDrilldownDate}
          onSelectDate={date => setAvailabilityDrilldownDate(date)}
          onNavigateTab={handleDrilldownNavigate}
          onOpenArchiveModal={() => setShowArchiveModal(true)}
          onOpenRecalculateModal={() => setShowRecalcModal(true)}
          onViewContract={() => navigateToContractDetail(siteContract?.id || effectiveContractNo, site.id)}
          contractNo={effectiveContractNo}
          contractTitle={siteContract?.title}
          contractStartDate={currentContractStart}
          contractEndDate={currentContractEnd}
          overviewOnly
          onOpenDetailTab={target => {
            setAvailabilityDetailTarget({
              ...target,
              scope: 'site'
            });
            setAvailabilityDrilldownTab(5);
          }}
        />
      )}

      {/* Tab 5: 可用度详情 (整站可用度详情 + 单设备可用度监控 + 3D 数字孪生联动) */}
      {availabilityDrilldownTab === 5 && (
        <SiteAvailabilityDetailsDeepTab
          site={site}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          initialTarget={availabilityDetailTarget}
          onClearTarget={() => setAvailabilityDetailTarget(null)}
          onNavigateTab={handleDrilldownNavigate}
          selectedDate={availabilityDrilldownDate}
          onSelectDate={date => setAvailabilityDrilldownDate(date)}
        />
      )}

      {/* Tab 1: 中断告警 (故障归并与可用度告警合并 · Rule R11 & R2) */}
      {availabilityDrilldownTab === 1 && (
        <MergedFaultsTab
          site={site}
          onNavigateTab={handleDrilldownNavigate}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          currentDate={availabilityDrilldownDate}
          initialTarget={faultCausalChainTarget}
          onClearTarget={() => setFaultCausalChainTarget(null)}
        />
      )}

      {/* Tab 2: 工单详情 (Rule R4) */}
      {availabilityDrilldownTab === 2 && (
        <WorkOrdersTab
          site={site}
          workOrders={workOrders}
        />
      )}

      {/* Tab 3: 站点报告中心 (SLA可用度履约与运行考核报告) */}
      {availabilityDrilldownTab === 3 && (
        <SiteScopedReportCenter
          moduleScope="AVAILABILITY"
          initialSiteId={site.id}
          lockSite={true}
        />
      )}

      {/* Tab 4: 合同期独立的ECO配置和报告导出页面 */}
      {availabilityDrilldownTab === 4 && (
        <SiteContractEcoManagementTab
          site={site}
          contractStart={currentContractStart}
          contractEnd={currentContractEnd}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          onNavigateTab={handleDrilldownNavigate}
        />
      )}

      {/* Edit Site Ledger Modal */}
      <EditSiteModal
        site={site}
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSave={updateSite}
        initialTab={editModalInitialTab}
      />

      {/* Historical Contract Availability Monitoring Archive Modal */}
      <HistoricalContractArchiveModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        site={site}
      />

      {/* Recalculate Period Availability Modal */}
      <RecalculateAvailabilityModal
        isOpen={showRecalcModal}
        onClose={() => setShowRecalcModal(false)}
        site={site}
        workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
        history={availabilityRecalcHistory}
        onExecuteRecalc={recalculateSiteAvailability}
        onInspectDate5Min={date => {
          setAvailabilityDrilldownDate(date);
          setAvailabilityDrilldownTab(0);
        }}
      />
    </div>
  );
};
