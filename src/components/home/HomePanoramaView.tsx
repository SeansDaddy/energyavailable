import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform
} from 'motion/react';
import { useApp, PlatformDomain, NavigationTab } from '../../context/AppContext';
import {
  Activity,
  AlertOctagon,
  ArrowDown,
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
import { CommandSearchModal, CommandServiceEntry } from './CommandSearchModal';
import { EditorialChapterHeader } from './EditorialChapterHeader';
import { HeroAuroraBackdrop } from './HeroAuroraBackdrop';
import { SpotlightServiceCard } from './SpotlightServiceCard';
import heroSwissArch from '../../assets/images/hero_swiss_energy_architecture_1798266381698.jpg';
import stationArchImg from '../../assets/images/chapter_station_architecture_1798266382459.jpg';
import dataCenterArchImg from '../../assets/images/chapter_datacenter_architecture_1798266382942.jpg';
import pvStorageArchImg from '../../assets/images/chapter_pv_storage_architecture_1798266383524.jpg';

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
  plateCaption: string;
  banner: string;
  icon: React.ComponentType<{ className?: string }>;
  primaryTargetTab: NavigationTab;
  primaryActionLabel: string;
  groups: ServiceGroup[];
}

const DOMAIN_CATALOG: DomainCatalogItem[] = [
  {
    id: 'station',
    index: '01',
    name: '电站',
    subtitle: '储能与能源站点全生命周期专业服务',
    description:
      '覆盖售前签约评估、在运可用度 SLA 监控、性能工况体检、灵活性能保证算法及资产运维闭环。',
    plateCaption: 'Plate 01 · 大型储能电站与并网设施',
    banner: stationArchImg,
    icon: Zap,
    primaryTargetTab: 'availability_monitor',
    primaryActionLabel: '进入可用度监控',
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
            keywords: '可用度 监控 SLA 达标 5分钟 跌破 ECO',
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
    description:
      '围绕数据中心 PUE 优化、液冷改造与运维提效，提供商机挖掘与专业服务期刊交付。',
    plateCaption: 'Plate 02 · 液冷算力中心与能效架构',
    banner: dataCenterArchImg,
    icon: Server,
    primaryTargetTab: 'service_journal',
    primaryActionLabel: '进入服务期刊',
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
    description:
      '面向工商业园区与充电场站，打通商机挖掘、建站入网诊断与分时电价智慧运营闭环。',
    plateCaption: 'Plate 03 · 工商业园区光储充一体化场站',
    banner: pvStorageArchImg,
    icon: SunMedium,
    primaryTargetTab: 'ai_pv_storage_analysis',
    primaryActionLabel: '进入光储运营分析',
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
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isScrolled, setIsScrolled] = useState(false);

  const heroFrameRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001
  });

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroFrameRef,
    offset: ['start start', 'end start']
  });
  const heroParallaxY = useTransform(
    heroScrollProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 26]
  );

  useMotionValueEvent(scrollY, 'change', latest => {
    const next = latest > 12;
    setIsScrolled(prev => (prev === next ? prev : next));
  });

  const handleKpiPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  // Global Cmd+K / Ctrl+K command launcher shortcut
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Live operational telemetry derived strictly from AppContext state
  const liveKpis = useMemo(() => {
    const totalSites = sites.length;
    const totalCapacityMw = sites.reduce((sum, s) => sum + (s.capacityMw || 0), 0);
    const compliantCount = sites.filter(
      s => s.currentAvailability >= s.slaThreshold
    ).length;
    const slaComplianceRate =
      totalSites > 0 ? (compliantCount / totalSites) * 100 : 100;
    const avgAvailability =
      totalSites > 0
        ? sites.reduce((sum, s) => sum + s.currentAvailability, 0) / totalSites
        : 0;
    const activeAlertsCount = alerts.filter(a => a.status === 'active').length;

    return {
      totalSites,
      totalCapacityMw,
      compliantCount,
      slaComplianceRate,
      avgAvailability,
      activeAlertsCount,
      contractsCount: contracts.length,
      workOrdersCount: workOrders.length
    };
  }, [sites, alerts, contracts, workOrders]);

  const metricLabelMap: Record<NonNullable<ServiceItem['metricKey']>, string> = useMemo(
    () => ({
      sites: `${liveKpis.totalSites} 站`,
      alerts: `${liveKpis.activeAlertsCount} 待处理`,
      contracts: `${liveKpis.contractsCount} 份合同`,
      workOrders: `${liveKpis.workOrdersCount} 张工单`
    }),
    [liveKpis]
  );

  const commandEntries: CommandServiceEntry[] = useMemo(() => {
    const list: CommandServiceEntry[] = [];
    for (const domain of DOMAIN_CATALOG) {
      for (const group of domain.groups) {
        for (const service of group.services) {
          list.push({
            id: service.id,
            domainId: domain.id,
            domainIndex: domain.index,
            domainName: domain.name,
            groupTitle: group.title,
            label: service.label,
            description: service.description,
            targetTab: service.targetTab,
            keywords: service.keywords,
            metricLabel: service.metricKey ? metricLabelMap[service.metricKey] : undefined,
            icon: service.icon
          });
        }
      }
    }
    return list;
  }, [metricLabelMap]);

  const totalServiceCount = commandEntries.length;
  const isFiltering = domainFilter !== 'all' || searchQuery.trim().length > 0;

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DOMAIN_CATALOG.filter(d => domainFilter === 'all' || d.id === domainFilter)
      .map(domain => {
        const groups = domain.groups
          .map(group => {
            const services = group.services.filter(service => {
              if (!q) return true;
              const hay =
                `${domain.index} ${domain.name} ${group.title} ${service.label} ${service.description} ${service.keywords}`.toLowerCase();
              return hay.includes(q);
            });
            return { ...group, services };
          })
          .filter(g => g.services.length > 0);
        return { ...domain, groups };
      })
      .filter(d => d.groups.length > 0);
  }, [domainFilter, searchQuery]);

  const matchedServiceCount = useMemo(
    () =>
      filteredCatalog.reduce(
        (sum, d) => sum + d.groups.reduce((gSum, g) => gSum + g.services.length, 0),
        0
      ),
    [filteredCatalog]
  );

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
    <div className="min-h-screen w-full bg-[#fafbfd] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Swiss Top Navigation Bar */}
      <header
        className={`sticky top-0 z-30 h-16 border-b px-6 lg:px-12 flex items-center justify-between gap-8 transition-all duration-200 ${
          isScrolled
            ? 'bg-white/88 backdrop-blur-md border-slate-200/90 shadow-[0_1px_14px_-6px_rgba(11,31,58,0.12)]'
            : 'bg-white/95 backdrop-blur-sm border-slate-200'
        }`}
      >
        {/* Zone 1: Single text element brand wordmark */}
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="text-base font-bold tracking-[-0.02em] text-[#0b1f3a] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1d4ed8] rounded"
        >
          专业服务运营平台
        </button>

        {/* Zone 2: 4 clean single-line editorial nav links */}
        <nav
          aria-label="全景导航"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => {
              handleResetFilters();
              scrollToSection('catalog-directory');
            }}
            className="hover:text-[#0b1f3a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            服务全景
          </button>
          <button
            type="button"
            onClick={() => handleDomainJump('station')}
            className="hover:text-[#0b1f3a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            电站
          </button>
          <button
            type="button"
            onClick={() => handleDomainJump('data_center')}
            className="hover:text-[#0b1f3a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            数据中心
          </button>
          <button
            type="button"
            onClick={() => handleDomainJump('distributed_pv_storage')}
            className="hover:text-[#0b1f3a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            分布式光储充
          </button>
        </nav>

        {/* Zone 3: Single primary action (Global Command Search) */}
        <button
          type="button"
          id="btn-header-global-search"
          onClick={() => setIsCommandOpen(true)}
          className="inline-flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#0b1f3a] bg-[#f4f6fa] hover:bg-[#e9eff8] border border-slate-200/90 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8]"
        >
          <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>全局检索</span>
          <span className="hidden sm:inline font-mono text-[11px] text-slate-400">⌘K</span>
        </button>

        {/* Flush scroll-linked luminous progress indicator */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: prefersReducedMotion ? scrollYProgress : smoothProgress }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] origin-left bg-gradient-to-r from-[#0b1f3a] via-[#2563eb] to-[#0ea5e9] shadow-[0_1px_8px_rgba(37,99,235,0.42)]"
        />
      </header>

      {/* Asymmetric Magazine Editorial Hero with Fluid Light Aurora, Grid & Particle Field */}
      <HeroAuroraBackdrop variant="light">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 pt-10 pb-10 lg:pt-14 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Editorial Column (5 cols) */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.44, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 flex flex-col justify-between gap-8"
            >
              <div className="space-y-5">
                <div className="text-xs font-medium text-slate-500 tracking-wide">
                  电站 · 数据中心 · 分布式光储充
                </div>

                <h1 className="text-[clamp(2.1rem,3.4vw,3.25rem)] font-bold tracking-[-0.03em] leading-[1.12] text-[#0b1f3a] [text-wrap:balance]">
                  全领域专业服务运营全景
                </h1>

                <p className="text-[15px] text-slate-600 leading-[1.68] max-w-md">
                  面向能源基础设施全生命周期，统一承载可用度 SLA 履约监测、性能工况诊断、灵活质保算法与跨领域商业化服务闭环。
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    id="btn-hero-primary-monitor"
                    onClick={() => navigateToService('station', 'availability_monitor')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0b1f3a] hover:bg-[#15345e] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8]"
                  >
                    <span>进入电站可用度监控</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('catalog-directory')}
                    className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-slate-600 hover:text-[#0b1f3a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>浏览三大领域目录</span>
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Hero Command Search Quick Entry */}
              <div className="pt-6 border-t border-slate-200/80 space-y-2.5">
                <button
                  type="button"
                  id="btn-hero-command-trigger"
                  onClick={() => setIsCommandOpen(true)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left bg-white/85 backdrop-blur-xs hover:bg-white border border-slate-200 hover:border-[#2563eb]/45 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8]"
                >
                  <span className="flex items-center gap-2.5 text-xs text-slate-500 truncate">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">
                      快速检索 {totalServiceCount} 项专业服务（如 SLA、SOH、ECO、PUE）
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                    ⌘K
                  </span>
                </button>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>覆盖 3 大业务领域 · 10 组核心能力</span>
                  <span className="font-mono tabular-nums">{totalServiceCount} 项服务在线就绪</span>
                </div>
              </div>
            </motion.div>

            {/* Right Architectural Photography Showcase (7 cols) with Scroll Parallax */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 flex flex-col"
            >
              <div
                ref={heroFrameRef}
                className="relative flex-1 aspect-[16/9] lg:aspect-auto lg:min-h-[380px] rounded-lg overflow-hidden border border-slate-200/90 bg-[#eef2f7] shadow-[0_18px_46px_-32px_rgba(11,31,58,0.28)]"
              >
                {!failedImages.hero ? (
                  <motion.div
                    style={{ y: heroParallaxY }}
                    className="absolute inset-0 -top-6 -bottom-6 will-change-transform"
                  >
                    <img
                      src={heroSwissArch}
                      alt="极简建筑风格的储能与清洁能源基础设施全景"
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages(prev => ({ ...prev, hero: true }))}
                      className="w-full h-full object-cover scale-[1.08]"
                    />
                  </motion.div>
                ) : (
                  <div className="w-full h-full swiss-hairline-grid bg-gradient-to-br from-slate-100 via-[#edf2fa] to-slate-200/70 flex flex-col items-center justify-center gap-2 text-slate-400">
                    <Zap className="w-10 h-10 text-[#0b1f3a]/25" />
                    <span className="text-xs font-mono">全领域能源基础设施全景</span>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </HeroAuroraBackdrop>

      {/* Full-Width Live Cross-Domain Operational KPI Strip */}
      <section
        aria-label="实时跨领域运营核心指标"
        className="bg-[#fafbfd] border-b border-slate-200"
      >
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-slate-200">
            {/* KPI 1: Managed Sites & Capacity */}
            <button
              type="button"
              id="kpi-home-sites"
              onPointerMove={handleKpiPointerMove}
              onClick={() => navigateToService('station', 'sites')}
              className="spotlight-card group text-left py-6 sm:pr-6 lg:px-6 lg:first:pl-0 hover:bg-white/90 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1d4ed8]"
            >
              <span className="spotlight-card-surface" aria-hidden="true" />
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>在运托管站点</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#1d4ed8] transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <div className="relative z-10 mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-[26px] font-semibold font-mono tabular-nums tracking-tight text-[#0b1f3a]">
                  {liveKpis.totalSites}
                </span>
                <span className="text-xs text-slate-500">座站点</span>
              </div>
              <div className="relative z-10 mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                总装机 {liveKpis.totalCapacityMw.toLocaleString()} MW · 站点台账
              </div>
            </button>

            {/* KPI 2: SLA Compliance & Average Availability */}
            <button
              type="button"
              id="kpi-home-sla"
              onPointerMove={handleKpiPointerMove}
              onClick={() => navigateToService('station', 'availability_monitor')}
              className="spotlight-card group text-left py-6 sm:pl-6 lg:px-6 hover:bg-white/90 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1d4ed8]"
            >
              <span className="spotlight-card-surface" aria-hidden="true" />
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>合同 SLA 达标率</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#1d4ed8] transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <div className="relative z-10 mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-[26px] font-semibold font-mono tabular-nums tracking-tight text-[#0b1f3a]">
                  {liveKpis.slaComplianceRate.toFixed(1)}%
                </span>
                <span className="text-xs font-medium text-[#0f766e]">
                  {liveKpis.compliantCount}/{liveKpis.totalSites} 达标
                </span>
              </div>
              <div className="relative z-10 mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                全网平均可用度 {liveKpis.avgAvailability.toFixed(2)}%
              </div>
            </button>

            {/* KPI 3: Active Contracts & Work Orders */}
            <button
              type="button"
              id="kpi-home-contracts"
              onPointerMove={handleKpiPointerMove}
              onClick={() => navigateToService('station', 'contracts')}
              className="spotlight-card group text-left py-6 sm:pr-6 lg:px-6 hover:bg-white/90 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1d4ed8]"
            >
              <span className="spotlight-card-surface" aria-hidden="true" />
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>生效履约合同</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#1d4ed8] transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <div className="relative z-10 mt-2 flex items-baseline gap-2">
                <span className="text-2xl sm:text-[26px] font-semibold font-mono tabular-nums tracking-tight text-[#0b1f3a]">
                  {liveKpis.contractsCount}
                </span>
                <span className="text-xs text-slate-500">份合同</span>
              </div>
              <div className="relative z-10 mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                联动消缺工单 {liveKpis.workOrdersCount} 张
              </div>
            </button>

            {/* KPI 4: Active Alerts */}
            <button
              type="button"
              id="kpi-home-alerts"
              onPointerMove={handleKpiPointerMove}
              onClick={() => navigateToService('station', 'alerts')}
              className="spotlight-card group text-left py-6 sm:pl-6 lg:pl-6 lg:pr-0 hover:bg-white/90 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1d4ed8]"
            >
              <span className="spotlight-card-surface" aria-hidden="true" />
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>待处置预警事件</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#1d4ed8] transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <div className="relative z-10 mt-2 flex items-baseline gap-2.5">
                <span
                  className={`text-2xl sm:text-[26px] font-semibold font-mono tabular-nums tracking-tight ${
                    liveKpis.activeAlertsCount > 0 ? 'text-[#be123c]' : 'text-[#0b1f3a]'
                  }`}
                >
                  {liveKpis.activeAlertsCount}
                </span>
                <span
                  className={`text-xs font-medium ${
                    liveKpis.activeAlertsCount > 0 ? 'text-[#be123c]' : 'text-[#0f766e]'
                  }`}
                >
                  {liveKpis.activeAlertsCount > 0 ? '需及时响应' : '全网运行平稳'}
                </span>
              </div>
              <div className="relative z-10 mt-1.5 text-xs text-slate-500">
                覆盖 SLA 跌破、预测预警与数据断供
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Main Editorial Chapter Directory */}
      <main
        id="catalog-directory"
        className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-12 py-12 lg:py-16 scroll-mt-16"
      >
        {/* Architectural Filter & Inline Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-8 border-b border-slate-200">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#eef2f7] rounded-lg self-start">
            {(
              [
                { id: 'all', label: '全部领域' },
                { id: 'station', label: '01 电站' },
                { id: 'data_center', label: '02 数据中心' },
                { id: 'distributed_pv_storage', label: '03 分布式光储充' }
              ] as const
            ).map(opt => {
              const active = domainFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  id={`btn-home-domain-filter-${opt.id}`}
                  onClick={() => setDomainFilter(opt.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0b1f3a] font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-[#0b1f3a]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                id="input-home-service-search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="页内筛选服务（如 SOH、SLA、机会点、期刊）"
                className="w-full bg-white border border-slate-200/95 rounded-lg pl-10 pr-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1d4ed8] focus:ring-1 focus:ring-[#1d4ed8]"
              />
            </div>

            <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
              {matchedServiceCount} / {totalServiceCount} 项
            </span>

            {isFiltering && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-[#0b1f3a] bg-white border border-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置</span>
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {filteredCatalog.length === 0 ? (
          <div className="mt-10 bg-white border border-slate-200 rounded-lg py-16 px-6 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-950">未找到匹配的专业服务</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              当前关键词或领域筛选条件没有对应的服务模块，您可以清空筛选恢复三大领域全景画册视图。
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-[#0b1f3a] hover:bg-[#15345e] rounded-lg transition-colors cursor-pointer"
            >
              恢复全景视图
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredCatalog.map((domain, domainIdx) => {
              const domainServiceCount = domain.groups.reduce(
                (sum, g) => sum + g.services.length,
                0
              );
              const imgFailed = Boolean(failedImages[domain.id]);

              return (
                <section
                  key={domain.id}
                  id={`domain-section-${domain.id}`}
                  className={`scroll-mt-24 space-y-10 ${
                    domainIdx === 0 ? 'pt-10 pb-14 lg:pt-12 lg:pb-16' : 'py-14 lg:py-16'
                  }`}
                >
                  {/* Swiss Magazine Editorial Chapter Spread */}
                  <EditorialChapterHeader
                    index={domain.index}
                    name={domain.name}
                    subtitle={domain.subtitle}
                    description={domain.description}
                    plateCaption={domain.plateCaption}
                    imageSrc={domain.banner}
                    icon={domain.icon}
                    groupCount={domain.groups.length}
                    serviceCount={domainServiceCount}
                    primaryActionLabel={domain.primaryActionLabel}
                    onPrimaryAction={() =>
                      navigateToService(domain.id, domain.primaryTargetTab)
                    }
                    imgFailed={imgFailed}
                    onImageError={() =>
                      setFailedImages(prev => ({ ...prev, [domain.id]: true }))
                    }
                  />

                  {/* Service Groups inside Domain Chapter */}
                  <div className="space-y-8 pt-2">
                    {domain.groups.map((group, groupIdx) => (
                      <div
                        key={group.id}
                        className={
                          groupIdx > 0 ? 'pt-7 border-t border-slate-200/75' : ''
                        }
                      >
                        <motion.div
                          initial={
                            prefersReducedMotion || isFiltering
                              ? false
                              : { opacity: 0, y: 8 }
                          }
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.4 }}
                          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                          className="flex items-baseline justify-between mb-4"
                        >
                          <h3 className="text-sm font-semibold tracking-[-0.01em] text-[#0b1f3a]">
                            {group.title}
                          </h3>
                          <span className="text-xs text-slate-500 font-mono tabular-nums">
                            {group.services.length} 项
                          </span>
                        </motion.div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                          {group.services.map((service, serviceIdx) => (
                            <SpotlightServiceCard
                              key={service.id}
                              id={service.id}
                              label={service.label}
                              description={service.description}
                              groupTitle={group.title}
                              metricLabel={
                                service.metricKey
                                  ? metricLabelMap[service.metricKey]
                                  : undefined
                              }
                              icon={service.icon}
                              onClick={() =>
                                navigateToService(domain.id, service.targetTab)
                              }
                              staggerIndex={serviceIdx}
                              skipRevealDelay={isFiltering}
                            />
                          ))}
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

      {/* Quiet Swiss Architectural Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#0b1f3a]">专业服务运营平台</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>能源基础设施全生命周期统一工作台</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => handleDomainJump('station')}
              className="hover:text-[#0b1f3a] transition-colors cursor-pointer"
            >
              01 电站
            </button>
            <button
              type="button"
              onClick={() => handleDomainJump('data_center')}
              className="hover:text-[#0b1f3a] transition-colors cursor-pointer"
            >
              02 数据中心
            </button>
            <button
              type="button"
              onClick={() => handleDomainJump('distributed_pv_storage')}
              className="hover:text-[#0b1f3a] transition-colors cursor-pointer"
            >
              03 分布式光储充
            </button>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-600">
              当前运维账号：{currentUser.name.split(' ')[0]}
            </span>
          </div>
        </div>
      </footer>

      {/* Global Cmd+K Command Search Palette */}
      <CommandSearchModal
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        entries={commandEntries}
        onSelect={navigateToService}
      />
    </div>
  );
};
