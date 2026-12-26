import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StatusLampBadge } from '../common/StatusBadge';
import {
  ArrowLeft,
  Clock,
  Wrench,
  Sparkles,
  Zap,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  Cpu,
  Archive,
  Edit3,
  FolderKanban,
  ShieldCheck,
  Calculator,
  UploadCloud,
  Layers,
  MoreHorizontal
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
import { SiteDeviceStatusDetailsTab } from './SiteDeviceStatusDetailsTab';
import { SiteStatusSelect } from './SiteStatusSelect';

const formatMinutes = (mins: number): string => {
  const rounded = Math.round(mins * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
};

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
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showMoreMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [showMoreMenu]);

  const site = sites.find(s => s.id === selectedSiteId) || sites[0];
  const latestSiteRecalc = availabilityRecalcHistory.find(r => r.siteId === site.id) || null;

  // Resolve current availability contract cleanly across id, contractNo, and associatedSites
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
    siteContractsMatched.find(
      c => isAvailContract(c) && (c.id === site.contractId || c.contractNo === site.contractNo)
    ) ||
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
      Boolean(
        site?.siteName &&
          w?.siteName &&
          site.siteName.length >= 2 &&
          w.siteName.includes(site.siteName.slice(0, 4))
      )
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

  const siteReportsCount = reportCenterItems.filter(
    r => r.siteId === site.id && (r.category === 'AVAILABILITY_SLA' || !r.category)
  ).length;

  const tabs = [
    { id: 0, label: '可用度概览', icon: Zap },
    { id: 5, label: '可用度详情', icon: Layers },
    { id: 1, label: '中断告警', icon: Clock, count: site.mergedFaults?.length || 0 },
    { id: 2, label: '工单详情', icon: Wrench, count: siteOrders.length },
    {
      id: 6,
      label: '站点设备状态详情',
      icon: Cpu,
      count: site.coreDeviceCount || site.coreDevices?.length || 51
    },
    { id: 3, label: '站点报告中心', icon: FolderKanban, count: siteReportsCount },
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
    setFaultCausalChainTarget(extra || null);
    if ([0, 1, 2, 3, 4, 5, 6].includes(targetIdx)) {
      setAvailabilityDrilldownTab(targetIdx);
    } else {
      setAvailabilityDrilldownTab(0);
    }
  };

  // Properly rounded interruption sum (fixes IEEE 754 drift like 356.04999999999995)
  const totalInterruptionMinutes = Number(
    (site.mergedFaults || [])
      .reduce((acc, f) => acc + f.equivalentInterruptionMinutes, 0)
      .toFixed(1)
  );

  const hasCommissioningDate = Boolean(
    site.commissioningDate && site.commissioningDate.trim().length > 0
  );

  return (
    <div className="px-6 py-4 space-y-4 max-w-[1680px] mx-auto animate-in fade-in duration-150">
      {/* Streamlined Single-Site Master Header */}
      <div className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 space-y-3">
        {/* Row 1: Compact Breadcrumb & Status-Dot Site Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('availability_monitor')}
              className="font-medium text-slate-700 hover:text-blue-600 inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>可用度监控大盘</span>
            </button>
            <span className="text-slate-300">/</span>
            <span>{site.region}</span>
            <span className="text-slate-300">/</span>
            <span>{site.representativeOffice}</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700 font-medium">{site.customer}</span>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <span className="text-xs text-slate-500 whitespace-nowrap">切换站点</span>
            <SiteStatusSelect
              sites={sites}
              selectedSiteId={site.id}
              onSelect={setSelectedSiteId}
            />
          </div>
        </div>

        {/* Row 2: Single-Row Site Identity (Name + Status + Contract Period) & Consolidated Actions */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                {site.siteName}
              </h1>
              <StatusLampBadge status={site.statusLamp} />
              <span className="font-mono tabular-nums text-xs text-slate-500">
                {site.siteCode}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-500">
                合同期{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {currentContractStart} ~ {currentContractEnd}
                </span>
              </span>
            </div>

            {/* Quiet single-line unboxed engineering metadata (hides empty commissioningDate) */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>
                装机{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {site.capacityMw} MW
                </span>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                PCS配比{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {site.pcsPowerRatio || '1:1'}
                </span>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                负责人{' '}
                <span className="font-medium text-slate-700">{site.owner}</span>
                {site.contactPhone && (
                  <span className="font-mono tabular-nums text-slate-400 ml-1">
                    {site.contactPhone}
                  </span>
                )}
              </span>
              {effectiveContractNo && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigateToContractDetail(siteContract?.id || effectiveContractNo, site.id)
                    }
                    className="inline-flex items-center gap-0.5 text-blue-600 hover:underline font-mono tabular-nums font-medium cursor-pointer"
                    title={siteContract ? `查看合同：${siteContract.title}` : '前往合同台账'}
                  >
                    <span>合同 {effectiveContractNo}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </>
              )}
              {hasCommissioningDate && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    投运时间{' '}
                    <span className="font-mono tabular-nums text-slate-700">
                      {site.commissioningDate}
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Consolidated Action Bar: 1 Secondary Neutral + More Dropdown + 1 Unique Primary CTA */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              id="btn-recalculate-availability"
              onClick={() => setShowRecalcModal(true)}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded-lg text-xs font-medium border border-slate-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="对指定时段重新统计并校准单站可用度指标与逐日明细"
            >
              <Calculator className="w-3.5 h-3.5 text-slate-500" />
              <span>重新统计可用度</span>
            </button>

            {/* More Actions Dropdown */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                id="btn-site-more-actions"
                onClick={() => setShowMoreMenu(prev => !prev)}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded-lg text-xs font-medium border border-slate-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <MoreHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span>更多操作</span>
              </button>

              {showMoreMenu && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-40 text-xs">
                  <button
                    type="button"
                    id="btn-query-historical-archive"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowArchiveModal(true);
                    }}
                    className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Archive className="w-3.5 h-3.5 text-slate-400" />
                      <span>历年合同归档</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">4年</span>
                  </button>

                  <button
                    type="button"
                    id="btn-go-log-import"
                    onClick={() => {
                      setShowMoreMenu(false);
                      navigateToLogImport(site.id, 'availability_drilldown');
                    }}
                    className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <UploadCloud className="w-3.5 h-3.5 text-slate-400" />
                      <span>离线日志上传</span>
                    </span>
                    <ArrowUpRight className="w-3 h-3 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setEditModalInitialTab('basic');
                      setShowEditModal(true);
                    }}
                    className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                    <span>编辑台账与工程参数</span>
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    id="btn-view-site-contract"
                    onClick={() => {
                      setShowMoreMenu(false);
                      navigateToContractDetail(siteContract?.id || effectiveContractNo, site.id);
                    }}
                    className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span>{siteContract ? '查看关联合同' : '录入关联合同'}</span>
                    </span>
                    <ArrowUpRight className="w-3 h-3 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    id="btn-view-site-ledger"
                    onClick={() => {
                      setShowMoreMenu(false);
                      navigateToSiteDetail(site.id, 0);
                    }}
                    className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span>查看站点全景台账</span>
                    </span>
                    <ArrowUpRight className="w-3 h-3 text-slate-400" />
                  </button>
                </div>
              )}
            </div>

            {/* Unique Primary Action Button */}
            <button
              type="button"
              onClick={() =>
                openAiDrawer(
                  `请针对站点【${site.siteName} (${site.siteCode})】展开深度可用度诊断。当前可用度为 ${site.currentAvailability.toFixed(2)}% (SLA门槛 ${site.slaThreshold.toFixed(2)}%)，累计等效 PCS 停机扣减 ${formatMinutes(totalInterruptionMinutes)} 分钟，当前有 ${site.mergedFaults.length} 场归并停机故障，请分析主要根因及改善建议。`
                )
              }
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI 可用度诊断</span>
            </button>
          </div>
        </div>

        {/* Compact Inline Notices (Only rendered when active) */}
        {(site.statusLamp === 'grey' || site.dataStarvedDays > 0 || site.dataCoverage < 100) && (
          <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <div className="flex items-center gap-2 flex-wrap">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                数据完整率{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {site.dataCoverage}%
                </span>
                {site.dataStarvedDays > 0 && (
                  <>
                    {' '}· 连续未同步{' '}
                    <span className="font-mono tabular-nums font-semibold text-red-600">
                      {site.dataStarvedDays}
                    </span>{' '}
                    天
                  </>
                )}
                <span className="text-slate-500">
                  （最近导入 <span className="font-mono tabular-nums">{site.lastImportTime}</span>）
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigateToLogImport(site.id, 'availability_drilldown')}
              className="text-blue-600 hover:underline font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>补采离线日志</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        )}

        {latestSiteRecalc && (
          <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <div className="flex items-center gap-2 flex-wrap">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                最近重算生效：
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {latestSiteRecalc.startDate} ~ {latestSiteRecalc.endDate}
                </span>
                （{latestSiteRecalc.affectedDaysCount}天），时段均值{' '}
                <span className="font-mono tabular-nums">
                  {latestSiteRecalc.beforePeriodAvgAvail}% →{' '}
                  <strong className="text-slate-900">{latestSiteRecalc.afterPeriodAvgAvail}%</strong>
                </span>{' '}
                <span className="font-mono tabular-nums text-emerald-600">
                  ({latestSiteRecalc.deltaAvail >= 0 ? `+${latestSiteRecalc.deltaAvail}` : latestSiteRecalc.deltaAvail}% · 挽回 {formatMinutes(latestSiteRecalc.recoveredMins)} min)
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRecalcModal(true)}
              className="text-blue-600 hover:underline font-medium whitespace-nowrap cursor-pointer"
            >
              查看明细
            </button>
          </div>
        )}

        {/* Clean Underline Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-2.5 -mb-1">
          {tabs.map(t => {
            const Icon = t.icon;
            const isActive = availabilityDrilldownTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                id={`tab-avail-drilldown-${t.id}`}
                onClick={() => setAvailabilityDrilldownTab(t.id)}
                className={`relative flex items-center gap-1.5 px-3 py-2 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isActive ? 'text-slate-300' : 'text-slate-400'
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

      {/* Tab 0: 可用度概览 */}
      {availabilityDrilldownTab === 0 && (
        <AvailabilityDetailsTab
          site={site}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          selectedDate={availabilityDrilldownDate}
          onSelectDate={date => setAvailabilityDrilldownDate(date)}
          onNavigateTab={handleDrilldownNavigate}
          onOpenArchiveModal={() => setShowArchiveModal(true)}
          onOpenRecalculateModal={() => setShowRecalcModal(true)}
          onViewContract={() =>
            navigateToContractDetail(siteContract?.id || effectiveContractNo, site.id)
          }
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

      {/* Tab 5: 可用度详情 */}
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

      {/* Tab 1: 中断告警 */}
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

      {/* Tab 2: 工单详情 */}
      {availabilityDrilldownTab === 2 && (
        <WorkOrdersTab site={site} workOrders={workOrders} />
      )}

      {/* Tab 6: 站点设备状态详情 */}
      {availabilityDrilldownTab === 6 && (
        <SiteDeviceStatusDetailsTab
          site={site}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          selectedDate={availabilityDrilldownDate}
          onSelectDate={date => setAvailabilityDrilldownDate(date)}
        />
      )}

      {/* Tab 3: 站点报告中心 */}
      {availabilityDrilldownTab === 3 && (
        <SiteScopedReportCenter
          moduleScope="AVAILABILITY"
          initialSiteId={site.id}
          lockSite={true}
        />
      )}

      {/* Tab 4: 合同期ECO配置与报告 */}
      {availabilityDrilldownTab === 4 && (
        <SiteContractEcoManagementTab
          site={site}
          contractStart={currentContractStart}
          contractEnd={currentContractEnd}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          onNavigateTab={handleDrilldownNavigate}
        />
      )}

      {/* Modals */}
      <EditSiteModal
        site={site}
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSave={updateSite}
        initialTab={editModalInitialTab}
      />

      <HistoricalContractArchiveModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        site={site}
      />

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
