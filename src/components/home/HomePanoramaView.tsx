import React, { useMemo, useState } from 'react';
import { useApp, PlatformDomain, NavigationTab } from '../../context/AppContext';
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  FileCheck2,
  FileText,
  FolderKanban,
  HeartPulse,
  Radio,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  SunMedium,
  Target,
  Wrench,
  Zap
} from 'lucide-react';
import stationBanner from '../../assets/images/domain_station_panorama_1797993673665.jpg';
import dataCenterBanner from '../../assets/images/domain_datacenter_panorama_1797993674387.jpg';
import pvStorageBanner from '../../assets/images/domain_pv_storage_panorama_1797993674682.jpg';

interface ServiceItem {
  id: string;
  label: string;
  description: string;
  targetTab: NavigationTab;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
  metricKey?: 'sites' | 'alerts' | 'contracts' | 'workOrders';
}

interface ServiceGroup {
  id: string;
  title: string;
  services: ServiceItem[];
}

interface DomainCatalogItem {
  id: PlatformDomain;
  index: string;
  name: string;
  subtitle: string;
  description: string;
  banner: string;
  icon: React.ComponentType<{ className?: string }>;
  fallbackGradient: string;
  groups: ServiceGroup[];
}

const DOMAIN_CATALOG: DomainCatalogItem[] = [
  {
    id: 'station',
    index: '01',
    name: '电站',
    subtitle: '储能与能源站点全生命周期专业服务',
    description: '覆盖售前签约评估、在运可用度 SLA 监控、性能工况体检、灵活性能保证算法及资产运维闭环。',
    banner: stationBanner,
    icon: Zap,
    fallbackGradient: 'from-slate-900 via-blue-950 to-slate-800',
    groups: [
      {
        id: 'station-availability',
        title: '可用度管理',
        services: [
          {
            id: 'st-presales',
            label: '售前可用度评估',
            description: '面向拟建与续签项目开展签约前可用度基线与风险测算',
            targetTab: 'pre_sales_eval',
            icon: FileCheck2,
            keywords: '售前 评估 SLA 签约'
          },
          {
            id: 'st-avail-monitor',
            label: '可用度监控',
            description: '跟踪在运站点 SLA 达成状态，支持下钻 5 分钟打点与中断明细',
            targetTab: 'availability_monitor',
            icon: Activity,
            keywords: '可用度 监控 SLA 达标 5分钟 跌破',
            metricKey: 'sites'
          },
          {
            id: 'st-avail-stats',
            label: '全网可用度统计',
            description: '按区域、代表处与客户维度的可用度分布与历史对比分析',
            targetTab: 'analytics',
            icon: BarChart3,
            keywords: '可用度 统计 大区 代表处 多维分析'
          }
        ]
      },
      {
        id: 'station-performance',
        title: '性能工况管理',
        services: [
          {
            id: 'st-perf-eval',
            label: '性能工况',
            description: '单站充放电效率 RTE、容量发挥率与运行工况健康度评估',
            targetTab: 'performance_evaluation',
            icon: HeartPulse,
            keywords: '性能 工况 RTE AUC 体检'
          },
          {
            id: 'st-perf-stats',
            label: '全网性能工况统计',
            description: '跨站点性能工况基准对标与异常衰减态势汇总',
            targetTab: 'performance_stats',
            icon: BarChart3,
            keywords: '性能 统计 对标 全网'
          }
        ]
      },
      {
        id: 'station-warranty',
        title: '灵活性能保证管理',
        services: [
          {
            id: 'st-baseline',
            label: '基准工况评估',
            description: '制定灵活质保协议对应的年循环限额、温控与 DOD 基准边界',
            targetTab: 'baseline_condition_eval',
            icon: FileCheck2,
            keywords: '基准 工况 质保 SOH 评估'
          },
          {
            id: 'st-flex-warranty',
            label: '灵活性能保证',
            description: 'SOH 双衰减趋势追踪、超限工况折算与质保履约监测',
            targetTab: 'flexible_warranty',
            icon: ShieldCheck,
            keywords: '灵活性能 保证 SOH 衰减 质保'
          },
          {
            id: 'st-flex-stats',
            label: '全网灵活性能保证统计',
            description: '汇总全网灵活性能保证合同执行与容量保障风险分布',
            targetTab: 'flexible_warranty_stats',
            icon: BarChart3,
            keywords: '灵活性能 统计 全网 质保'
          }
        ]
      },
      {
        id: 'station-commercial',
        title: '商业化运营',
        services: [
          {
            id: 'st-opportunity',
            label: '机会点挖掘',
            description: '结合运行诊断、招投标政策与客户行为识别增容及延保商机',
            targetTab: 'opportunity_mining',
            icon: Target,
            keywords: '机会点 商机 增容 延保 商业化'
          }
        ]
      },
      {
        id: 'station-data',
        title: '数据与资产管理',
        services: [
          {
            id: 'st-sites',
            label: '站点台账',
            description: '维护站点基础档案、PCS 功率配比、核心设备拓扑与离线日志批次',
            targetTab: 'sites',
            icon: Radio,
            keywords: '台账 站点 拓扑 PCS 配比 离线日志',
            metricKey: 'sites'
          },
          {
            id: 'st-workorders',
            label: 'PCare 工单管理',
            description: '导入与跟踪消缺工单全流程、闭环时长与 ECO 外因免责核定',
            targetTab: 'work_orders',
            icon: Wrench,
            keywords: '工单 PCare 闭环 消缺 ECO 免责',
            metricKey: 'workOrders'
          },
          {
            id: 'st-contracts',
            label: '合同与履约视图',
            description: '统一管理可用度 SLA、灵活性能保障及灵活工况多类型合同',
            targetTab: 'contracts',
            icon: FileText,
            keywords: '合同 履约 SLA 灵活工况 灵活性能',
            metricKey: 'contracts'
          },
          {
            id: 'st-reports',
            label: '报告中心',
            description: '集中归档与导出单站履约报告、全网月报及评估归档文档',
            targetTab: 'reports',
            icon: FolderKanban,
            keywords: '报告 导出 PDF Excel 归档'
          }
        ]
      },
      {
        id: 'station-ops',
        title: '运维与智能诊断',
        services: [
          {
            id: 'st-alerts',
            label: '预警中心',
            description: '集中处理 SLA 跌破、预测跌破与离线数据断供预警事件',
            targetTab: 'alerts',
            icon: AlertOctagon,
            keywords: '预警 告警 断供 跌破 处置',
            metricKey: 'alerts'
          },
          {
            id: 'st-diagnosis',
            label: 'AI 故障诊断',
            description: '智能根因归因、历史相似案例检索与标准化处置 SOP 推荐',
            targetTab: 'fault_diagnosis',
            icon: Sparkles,
            keywords: 'AI 故障 诊断 根因 SOP 案例'
          }
        ]
      }
    ]
  },
  {
    id: 'data_center',
    index: '02',
    name: '数据中心',
    subtitle: '绿色算力能效治理与客户价值服务',
    description: '围绕数据中心 PUE 优化、液冷改造与运维提效，提供商机挖掘与专业服务期刊交付。',
    banner: dataCenterBanner,
    icon: Server,
    fallbackGradient: 'from-slate-900 via-slate-800 to-teal-950',
    groups: [
      {
        id: 'dc-commercial',
        title: '商业化运营',
        services: [
          {
            id: 'dc-opportunity',
            label: '机会点挖掘',
            description: '识别数据中心能效双控达标、老旧备电升级与智冷改造机会点',
            targetTab: 'opportunity_mining',
            icon: Target,
            keywords: '数据中心 机会点 商机 能效 PUE 智冷'
          }
        ]
      },
      {
        id: 'dc-knowledge',
        title: '知识与服务',
        services: [
          {
            id: 'dc-journal',
            label: '服务期刊',
            description: '面向客户与一线团队发布 PUE 对标案例、液冷实践与政策合规专刊',
            targetTab: 'service_journal',
            icon: BookOpen,
            keywords: '服务期刊 期刊 PUE 案例 液冷 知识'
          }
        ]
      }
    ]
  },
  {
    id: 'distributed_pv_storage',
    index: '03',
    name: '分布式光储充',
    subtitle: '工商业光储充协同运营与收益分析',
    description: '面向工商业园区与充电场站，打通商机挖掘、建站入网诊断与分时电价智慧运营闭环。',
    banner: pvStorageBanner,
    icon: SunMedium,
    fallbackGradient: 'from-slate-900 via-sky-950 to-slate-800',
    groups: [
      {
        id: 'pv-commercial',
        title: '商业化运营',
        services: [
          {
            id: 'pv-opportunity',
            label: '机会点挖掘',
            description: '基于场站负荷与峰谷价差，挖掘工商业分布式光储充拓容商机',
            targetTab: 'opportunity_mining',
            icon: Target,
            keywords: '分布式 光储充 机会点 商机 峰谷 负荷'
          }
        ]
      },
      {
        id: 'pv-smart-ops',
        title: '智慧运营',
        services: [
          {
            id: 'pv-ai-analysis',
            label: 'AI 光储运营分析',
            description: '覆盖入网流转看板、分时电价调度、收益拆解、异常诊断与策略评价',
            targetTab: 'ai_pv_storage_analysis',
            icon: SunMedium,
            keywords: '光储 AI 运营分析 电价 调度 收益 异常'
          }
        ]
      }
    ]
  }
];

export const HomePanoramaView: React.FC = () => {
  const {
    currentUser,
    navigateToService,
    sites,
    alerts,
    contracts,
    workOrders
  } = useApp();

  const [domainFilter, setDomainFilter] = useState<'all' | PlatformDomain>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeAlertsCount = alerts.filter(a => a.status === 'active').length;

  const metricLabelMap: Record<NonNullable<ServiceItem['metricKey']>, string> = {
    sites: `${sites.length} 站`,
    alerts: `${activeAlertsCount} 待处理`,
    contracts: `${contracts.length} 份合同`,
    workOrders: `${workOrders.length} 张工单`
  };

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DOMAIN_CATALOG.filter(d => domainFilter === 'all' || d.id === domainFilter)
      .map(domain => {
        const groups = domain.groups
          .map(group => {
            const services = group.services.filter(service => {
              if (!q) return true;
              const hay = `${domain.name} ${group.title} ${service.label} ${service.description} ${service.keywords}`.toLowerCase();
              return hay.includes(q);
            });
            return { ...group, services };
          })
          .filter(g => g.services.length > 0);
        return { ...domain, groups };
      })
      .filter(d => d.groups.length > 0);
  }, [domainFilter, searchQuery]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDomainJump = (domainId: PlatformDomain) => {
    setDomainFilter('all');
    window.setTimeout(() => scrollToSection(`domain-section-${domainId}`), 20);
  };

  const handleResetFilters = () => {
    setDomainFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen w-full bg-[#f4f6f9] text-slate-900 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-6 lg:px-10 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded"
        >
          专业服务运营平台
        </button>

        <nav
          aria-label="全景导航"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={handleResetFilters}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            服务全景
          </button>
          <button
            type="button"
            onClick={() => handleDomainJump('station')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            电站
          </button>
          <button
            type="button"
            onClick={() => handleDomainJump('data_center')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            数据中心
          </button>
          <button
            type="button"
            onClick={() => handleDomainJump('distributed_pv_storage')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            分布式光储充
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-full object-cover bg-slate-200"
          />
          <span className="hidden sm:inline text-xs font-medium text-slate-700 max-w-[120px] truncate">
            {currentUser.name.split(' ')[0]}
          </span>
        </div>
      </header>

      {/* Hero Panoramic Band */}
      <section className="bg-[#0a192f] text-white border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 lg:py-12">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-medium text-blue-300 tracking-wide">
              电站 · 数据中心 · 分布式光储充
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-white [text-wrap:balance]">
              全领域专业服务运营全景
            </h1>
          </div>
        </div>
      </section>

      {/* Main Panoramic Directory */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-10 py-8 space-y-10">
        {/* Filter & Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            {(
              [
                { id: 'all', label: '全部领域' },
                { id: 'station', label: '电站' },
                { id: 'data_center', label: '数据中心' },
                { id: 'distributed_pv_storage', label: '分布式光储充' }
              ] as const
            ).map(opt => {
              const active = domainFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  id={`btn-home-domain-filter-${opt.id}`}
                  onClick={() => setDomainFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                id="input-home-service-search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="检索专业服务（如 SOH、SLA、机会点、期刊）"
                className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
            </div>

            {(domainFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置</span>
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {filteredCatalog.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl py-16 px-6 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-900">
              未找到匹配的专业服务
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              当前关键词或筛选条件没有对应的专业服务模块，您可以清空筛选恢复三大领域的全景视图。
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              恢复全景视图
            </button>
          </div>
        ) : (
          <div className="space-y-12">
            {filteredCatalog.map(domain => {
              const DomainIcon = domain.icon;
              const domainServiceCount = domain.groups.reduce(
                (sum, g) => sum + g.services.length,
                0
              );
              const imgFailed = Boolean(failedImages[domain.id]);

              return (
                <section
                  key={domain.id}
                  id={`domain-section-${domain.id}`}
                  className="scroll-mt-24 space-y-6"
                >
                  {/* Domain Visual Banner Header */}
                  <div className="relative h-36 sm:h-40 rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                    {!imgFailed ? (
                      <img
                        src={domain.banner}
                        alt={`${domain.name}专业服务`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages(prev => ({ ...prev, [domain.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-r ${domain.fallbackGradient} flex items-center justify-end pr-12`}
                      >
                        <DomainIcon className="w-24 h-24 text-white/10" />
                      </div>
                    )}
                    <div
                      className="absolute inset-0 bg-gradient-to-r from-[#0a192f]/92 via-[#0a192f]/68 to-[#0a192f]/25"
                      aria-hidden="true"
                    />
                    <div className="relative z-10 h-full px-6 sm:px-8 flex flex-col justify-center max-w-3xl">
                      <div className="flex items-center gap-2 text-xs text-blue-200 font-medium">
                        <span className="font-mono tabular-nums">{domain.index}.</span>
                        <span>{domain.subtitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {domain.groups.length} 组 / {domainServiceCount} 项服务
                        </span>
                      </div>
                      <h2 className="text-2xl font-bold text-white tracking-tight mt-1.5 flex items-center gap-2.5">
                        <DomainIcon className="w-5 h-5 text-blue-300 shrink-0" />
                        <span>{domain.name}</span>
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-200/90 mt-1.5 leading-relaxed line-clamp-2">
                        {domain.description}
                      </p>
                    </div>
                  </div>

                  {/* Service Groups inside Domain */}
                  <div className="space-y-6">
                    {domain.groups.map((group, groupIdx) => (
                      <div
                        key={group.id}
                        className={
                          groupIdx > 0 ? 'pt-6 border-t border-slate-200/80' : ''
                        }
                      >
                        <div className="flex items-baseline justify-between mb-3.5">
                          <h3 className="text-sm font-semibold text-slate-900">
                            {group.title}
                          </h3>
                          <span className="text-xs text-slate-500 font-mono tabular-nums">
                            {group.services.length} 项
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                          {group.services.map(service => {
                            const ServiceIcon = service.icon;
                            return (
                              <button
                                key={service.id}
                                type="button"
                                id={`home-service-card-${service.id}`}
                                onClick={() =>
                                  navigateToService(domain.id, service.targetTab)
                                }
                                className="group text-left bg-white rounded-xl p-4 border border-slate-200 hover:border-blue-500 hover:shadow-sm transition-all duration-150 flex flex-col justify-between min-h-[120px] cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                              >
                                <div>
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <ServiceIcon className="w-4 h-4 shrink-0 text-slate-500 group-hover:text-blue-700 transition-colors" />
                                      <span className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                                        {service.label}
                                      </span>
                                    </div>
                                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                  </div>
                                  <p className="text-xs text-slate-600 leading-relaxed mt-2 line-clamp-2">
                                    {service.description}
                                  </p>
                                </div>

                                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                  {service.metricKey ? (
                                    <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap shrink-0">
                                      {metricLabelMap[service.metricKey]}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">{group.title}</span>
                                  )}
                                  <span className="text-slate-500 group-hover:text-blue-700 font-medium whitespace-nowrap shrink-0">
                                    进入
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>专业服务运营平台 · 全领域统一入口</span>
          <span>点击任一专业服务模块进入对应领域工作台</span>
        </div>
      </footer>
    </div>
  );
};
