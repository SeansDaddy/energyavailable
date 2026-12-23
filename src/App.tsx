import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { HomePanoramaView } from './components/home/HomePanoramaView';
import { WorkbenchView } from './components/workbench/WorkbenchView';
import { SitesView } from './components/sites/SitesView';
import { SiteDetailView } from './components/sites/SiteDetailView';
import { AvailabilityMonitorView } from './components/availability/AvailabilityMonitorView';
import { SiteAvailabilityDetailView } from './components/availability/SiteAvailabilityDetailView';
import { AlertsView } from './components/alerts/AlertsView';
import { MultiDimStatsView } from './components/stats/MultiDimStatsView';
import { PreContractEvaluationView } from './components/evaluation/PreContractEvaluationView';
import { ContractsView } from './components/contracts/ContractsView';
import { WorkOrdersView } from './components/workOrders/WorkOrdersView';
import { ReportsView } from './components/reports/ReportsView';
import { PerformanceEvaluationView } from './components/performance/PerformanceEvaluationView';
import { GlobalPerformanceStatsView } from './components/performance/GlobalPerformanceStatsView';
import { FlexibleWarrantyView } from './components/flexibleWarranty/FlexibleWarrantyView';
import { GlobalFlexibleWarrantyStatsView } from './components/flexibleWarranty/GlobalFlexibleWarrantyStatsView';
import { BaselineConditionEvaluationView } from './components/baselineCondition/BaselineConditionEvaluationView';
import { DiagnosisCenterView } from './components/diagnosis/DiagnosisCenterView';
import { OpportunityMiningView } from './components/opportunities/OpportunityMiningView';
import { ServiceJournalView } from './components/journal/ServiceJournalView';
import { AiPvStorageAnalysisView } from './components/pvStorage/AiPvStorageAnalysisView';
import { AiAssistantDrawer } from './components/ai/AiAssistantDrawer';

const MainLayout: React.FC = () => {
  const { activeTab } = useApp();

  if (activeTab === 'home') {
    return (
      <div className="min-h-screen w-full bg-[#f4f6f9] text-slate-800 font-sans relative">
        <HomePanoramaView />
        <AiAssistantDrawer />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#f0f2f5] text-slate-800 overflow-hidden font-sans select-none relative">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#f0f2f5]">
        <Header />

        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-[#f0f2f5] p-1">
          {activeTab === 'workbench' && <WorkbenchView />}
          {activeTab === 'pre_sales_eval' && <PreContractEvaluationView />}
          {activeTab === 'sites' && <SitesView />}
          {activeTab === 'site_detail' && <SiteDetailView />}
          {activeTab === 'availability_monitor' && <AvailabilityMonitorView />}
          {activeTab === 'availability_drilldown' && <SiteAvailabilityDetailView />}
          {activeTab === 'alerts' && <AlertsView />}
          {activeTab === 'analytics' && <MultiDimStatsView />}
          {activeTab === 'performance_evaluation' && <PerformanceEvaluationView />}
          {activeTab === 'performance_stats' && <GlobalPerformanceStatsView />}
          {activeTab === 'baseline_condition_eval' && <BaselineConditionEvaluationView />}
          {activeTab === 'flexible_warranty' && <FlexibleWarrantyView />}
          {activeTab === 'flexible_warranty_stats' && <GlobalFlexibleWarrantyStatsView />}
          {activeTab === 'fault_diagnosis' && <DiagnosisCenterView />}
          {activeTab === 'opportunity_mining' && <OpportunityMiningView />}
          {activeTab === 'service_journal' && <ServiceJournalView />}
          {activeTab === 'ai_pv_storage_analysis' && <AiPvStorageAnalysisView />}
          {activeTab === 'contracts' && <ContractsView />}
          {activeTab === 'work_orders' && <WorkOrdersView />}
          {activeTab === 'reports' && <ReportsView />}
        </main>
      </div>

      {/* Global Right-Side Sliding AI Drawer */}
      <AiAssistantDrawer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
