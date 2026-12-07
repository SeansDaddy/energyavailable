import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StatusLampBadge } from '../common/StatusBadge';
import { RedundancyLevel } from '../../types';
import { EditSiteModal } from './EditSiteModal';
import {
  ArrowLeft,
  Activity,
  Shield,
  FileText,
  UploadCloud,
  Cpu,
  Sparkles,
  Database,
  HeartPulse,
  Zap,
  Radio,
  Info,
  ArrowUpRight,
  Edit3,
  ShieldCheck
} from 'lucide-react';

import { SitePanoramaTab } from './SitePanoramaTab';
import { CoreDevicesTab } from './CoreDevicesTab';
import { ContractFulfillmentTab } from './ContractFulfillmentTab';
import { LogBatchesTab } from './LogBatchesTab';
import { SiteScopedReportCenter } from '../reports/SiteScopedReportCenter';
import { FolderKanban } from 'lucide-react';

export const SiteDetailView: React.FC = () => {
  const {
    selectedSiteId,
    setSelectedSiteId,
    sites,
    siteDetailTab,
    setSiteDetailTab,
    setActiveTab,
    updateSite,
    updateSiteRedundancy,
    navigateToAvailabilityDrilldown,
    navigateToPerformanceDetail,
    navigateToFlexibleWarranty,
    batches,
    workOrders,
    contracts,
    reportCenterItems,
    openAiDrawer
  } = useApp();

  const [showEditModal, setShowEditModal] = useState(false);
  const [editModalInitialTab, setEditModalInitialTab] = useState<'basic' | 'sla' | 'grid'>('basic');
  const [openLogPickerTrigger, setOpenLogPickerTrigger] = useState(0);

  const site = sites.find(s => s.id === selectedSiteId) || sites[0];

  // Associated counts
  const siteBatches = batches.filter(
    b => b.siteId === site.id || b.siteName === site.siteName || b.siteCode === site.siteCode
  );
  const siteOrders = workOrders.filter(
    w =>
      (w.siteId && site.id && w.siteId === site.id) ||
      (w.siteName && site.siteName && w.siteName === site.siteName) ||
      (w.contractNo && site.contractNo && w.contractNo === site.contractNo) ||
      (Boolean(site?.siteName && w?.siteName && site.siteName.length >= 2 && w.siteName.includes(site.siteName.slice(0, 4))))
  );

  const siteLedgerReportsCount = reportCenterItems.filter(
    r => r.siteId === site.id && (r.category === 'SITE_LEDGER' || !r.category)
  ).length;

  const isBreached = site.currentAvailability < site.slaThreshold;
  const gap = Number((site.currentAvailability - site.slaThreshold).toFixed(2));

  // Site Ledger tabs: Site Panorama, Core Devices, Contract & SLA Fulfillment, Offline Log Batches, Site Ledger Reports
  const tabs = [
    { id: 0, label: '1. 站点全景态势', icon: Activity },
    { id: 1, label: '2. 核心设备拓扑 (R2)', icon: Cpu, count: site.coreDevices?.length || 0 },
    { id: 2, label: '3. 合同与 SLA 履约 (R10)', icon: FileText },
    { id: 3, label: '4. 离线日志批次查看与导入 (R3)', icon: Database, count: siteBatches.length },
    { id: 4, label: '5. 站点台账与设备档案报告', icon: FolderKanban, count: siteLedgerReportsCount }
  ];

  const handleSiteSwitch = (newSiteId: string) => {
    setSelectedSiteId(newSiteId);
  };

  return (
    <div className="p-6 space-y-5 max-w-[1700px] mx-auto animate-in fade-in duration-200">
      {/* Site-Centric Master Header & Breadcrumb */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
        {/* Layer Breadcrumb & Quick Site Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
            <button
              onClick={() => setActiveTab('sites')}
              className="font-medium hover:text-blue-600 flex items-center gap-1 text-slate-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>全网站点台账大盘</span>
            </button>
            <span>/</span>
            <span className="text-slate-600">{site.region}</span>
            <span>/</span>
            <span className="text-slate-600">{site.representativeOffice}</span>
            <span>/</span>
            <span className="text-slate-600">{site.customer}</span>
            <span>/</span>
            <span className="font-bold text-slate-900 font-mono">{site.siteCode}</span>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
              站点台账档案
            </span>
          </div>

          {/* Quick Site Switcher Dropdown */}
          <div className="flex items-center gap-2 self-start lg:self-auto">
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
              切换站点:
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
            <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 mt-0.5 shrink-0">
              <Radio className="w-6 h-6" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  {site.siteName}
                </h1>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                  {site.siteCode}
                </span>
                <StatusLampBadge status={site.statusLamp} size="md" />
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
                <span>
                  装机规模: <strong className="text-slate-800 font-medium">{site.capacityMw} MW</strong>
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
                  关联合同: <strong className="text-blue-600 font-mono font-medium">{site.contractNo}</strong>
                </span>
                <span>
                  核心设备数: <strong className="text-slate-800 font-mono font-medium">{site.coreDevices.length} 台</strong>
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
              </div>
            </div>
          </div>

          {/* Quick Dual Metric Pills & Quick Actions */}
          <div className="flex items-center gap-3 flex-wrap self-start lg:self-auto">
            {/* Availability Pill */}
            <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-right">
              <div className="text-[10px] text-slate-500 font-medium">当期合同可用度 (R1)</div>
              <div
                className={`text-lg font-black font-mono leading-tight ${
                  isBreached ? 'text-red-600' : 'text-emerald-600'
                }`}
              >
                {site.currentAvailability}%{' '}
                <span className="text-[10px] font-normal text-slate-500">
                  (SLA {site.slaThreshold}%)
                </span>
              </div>
            </div>

            {/* Reliability Score Pill */}
            <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-right">
              <div className="text-[10px] text-slate-500 font-medium">可靠性综合评分 (R1)</div>
              <div className="text-lg font-black font-mono text-indigo-600 leading-tight">
                {site.reliabilityScore.totalScore}{' '}
                <span className="text-[10px] font-normal text-slate-400">/ 100</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => {
                  setEditModalInitialTab('basic');
                  setShowEditModal(true);
                }}
                className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg text-xs font-bold border border-amber-300 shadow-2xs transition-colors flex items-center gap-1.5"
                title="编辑该站点台账档案：修改所属客户、运维负责人、装机容量、PCS功率配比、SLA及工程参数"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-600" />
                <span>编辑台账信息</span>
              </button>

              <button
                onClick={() => navigateToAvailabilityDrilldown(site.id, 0)}
                className="px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all flex items-center gap-1.5"
                title="前往可用度监控下钻详情：查看 5分钟打点、中断告警与工单详情"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>可用度监控下钻</span>
                <ArrowUpRight className="w-3 h-3 text-blue-100" />
              </button>

              <button
                onClick={() => {
                  setSiteDetailTab(3);
                  setOpenLogPickerTrigger(n => n + 1);
                }}
                className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-300 shadow-sm transition-colors flex items-center gap-1.5"
              >
                <UploadCloud className="w-3.5 h-3.5 text-blue-600" />
                <span>导入日志</span>
              </button>
              <button
                onClick={() => navigateToPerformanceDetail(site.id)}
                className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold border border-indigo-200 transition-colors flex items-center gap-1.5 shadow-xs"
                title="查看该站点的性能工况体检详情"
              >
                <HeartPulse className="w-3.5 h-3.5 text-indigo-600" />
                <span>性能工况</span>
              </button>

              <button
                onClick={() => navigateToFlexibleWarranty(site.id)}
                className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold border border-emerald-200 transition-colors flex items-center gap-1.5 shadow-xs"
                title="查看该站点的灵活性能保证工况与SOH双衰减详情"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>灵活性能保证</span>
              </button>
              <button
                onClick={() =>
                  openAiDrawer(
                    `针对站点【${site.siteName} (${site.siteCode})】进行深度可用度因果归因与告警诊断`
                  )
                }
                className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold border border-blue-200 transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>AI 诊断</span>
              </button>
            </div>
          </div>
        </div>

        {/* Feature Split Notification Banner */}
        <div className="bg-blue-50/60 border border-blue-200 rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>页面模块拆分提示：</strong>
              本站点台账保留<strong>【站点全景态势】</strong>、<strong>【核心设备拓扑】</strong>、<strong>【合同与SLA履约】</strong>及<strong>【离线日志批次查看与导入】</strong>。可用度详情（5分钟/日/周/月周期监控）、中断告警（故障归并与告警清册）、工单详情已归类至【可用度监控】的下钻详情中。
            </span>
          </div>
          <button
            onClick={() => navigateToAvailabilityDrilldown(site.id, 0)}
            className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-300 rounded font-semibold text-xs whitespace-nowrap flex items-center gap-1 shadow-xs transition-colors shrink-0"
          >
            <span>进入可用度下钻详情</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        {/* 4-Layer Site Ledger Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-3 mt-2">
          {tabs.map(t => {
            const Icon = t.icon;
            const isActive = siteDetailTab === t.id;
            return (
              <button
                key={t.id}
                id={`tab-site-detail-${t.id}`}
                onClick={() => setSiteDetailTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      isActive ? 'bg-blue-700 text-white' : 'bg-slate-200 text-slate-600'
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

      {/* Layer 0: Site Panorama & Dual Indicator Overview */}
      {siteDetailTab === 0 && (
        <SitePanoramaTab
          site={site}
          workOrders={siteOrders.length > 0 ? siteOrders : workOrders}
          onNavigateTab={idx => {
            if (idx === 1 || idx === 3) {
              setSiteDetailTab(1); // 核心设备拓扑
            } else if (idx === 5) {
              setSiteDetailTab(2); // 合同与SLA履约
            } else if (idx === 6) {
              setSiteDetailTab(3); // 离线日志批次
            } else {
              setSiteDetailTab(idx);
            }
          }}
          onSelectDay={date => {
            navigateToAvailabilityDrilldown(site.id, 0, date);
          }}
        />
      )}

      {/* Layer 1: Core Devices & Topology Visualizer (Rule R2) */}
      {siteDetailTab === 1 && (
        <CoreDevicesTab
          site={site}
          onUpdateRedundancy={updateSiteRedundancy}
          onNavigateTab={idx => setSiteDetailTab(idx)}
        />
      )}

      {/* Layer 2: Contract & SLA Fulfillment Risk (Rule R9 & R10) */}
      {siteDetailTab === 2 && (
        <ContractFulfillmentTab
          site={site}
          contracts={contracts}
          allSites={sites}
          onSelectSite={handleSiteSwitch}
        />
      )}

      {/* Layer 3: Offline Log Batches & Latest-Wins Overlap (Rule R3) */}
      {siteDetailTab === 3 && (
        <LogBatchesTab
          site={site}
          batches={batches}
          onNavigateTab={idx => setSiteDetailTab(idx)}
          openLogPickerTrigger={openLogPickerTrigger}
        />
      )}

      {/* Layer 4: 站点资产台账与设备档案专属报告中心 */}
      {siteDetailTab === 4 && (
        <SiteScopedReportCenter
          moduleScope="SITE_LEDGER"
          initialSiteId={site.id}
          lockSite={true}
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
    </div>
  );
};
