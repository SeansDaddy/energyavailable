import React, { useMemo, useState } from 'react';
import { CoreDevice, Site, SitePowerTopology, TopologyNode } from '../../types';
import { PeriodDeviceStatus } from '../../utils/equipmentAndAlarmsGenerator';
import { EquipmentTopology3D } from '../availability/EquipmentTopology3D';
import { getNodeTelemetrySnapshot } from './powerTopologyHelper';
import {
  ArrowRight,
  Cpu,
  Info,
  ShieldCheck,
  Sliders,
  X
} from 'lucide-react';

interface SiteCoreTopology3DProps {
  site: Site;
  topology: SitePowerTopology;
  onSelectDevice: (device: CoreDevice) => void;
  onOpenEditor: () => void;
}

const STATUS_LABEL: Record<PeriodDeviceStatus['periodStatus'], string> = {
  NORMAL: '正常运行',
  WARNING: '告警预警',
  FAULT: '故障停运',
  MAINTENANCE: '计划检修',
  ECO_STANDBY: 'ECO待机'
};

function mapCoreDeviceToPeriodStatus(dev: CoreDevice): PeriodDeviceStatus {
  const status: PeriodDeviceStatus['periodStatus'] = dev.status || 'NORMAL';
  return {
    id: dev.id,
    deviceCode: dev.deviceCode,
    deviceName: dev.deviceName,
    deviceType: dev.deviceType,
    model: dev.model,
    isKeyDevice: dev.isKeyDevice,
    ratedPowerKw: dev.ratedPowerKw,
    periodStatus: status,
    periodStatusLabel: STATUS_LABEL[status] || '正常运行',
    faultCountInPeriod: status === 'FAULT' ? 1 : 0,
    alarmCountInPeriod: status === 'FAULT' ? 2 : status === 'WARNING' ? 1 : 0,
    totalInterruptionMinutesInPeriod: status === 'FAULT' ? 45 : 0,
    ecoOutageMinutesInPeriod: 0,
    availabilityContribution:
      status === 'FAULT' ? 96.88 : status === 'WARNING' ? 99.65 : status === 'MAINTENANCE' ? 99.2 : 100,
    latestConditionNotes:
      status === 'FAULT'
        ? '设备触发异常保护停运，已在 3D 数字孪生拓扑中红色高亮标识'
        : status === 'WARNING'
        ? '设备存在运行预警指标，建议下钻遥测工况排查'
        : status === 'MAINTENANCE'
        ? '计划停机检修维护中'
        : '设备在线稳定运行，电气参数处于额定范围',
    hasImpactedAvailability: status === 'FAULT'
  };
}

export const SiteCoreTopology3D: React.FC<SiteCoreTopology3DProps> = ({
  site,
  topology,
  onSelectDevice,
  onOpenEditor
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [inspectedCode, setInspectedCode] = useState<string | null>(null);

  // Merge coreDevices with topology node status overrides so 2D editor edits reflect in 3D
  const mergedDevices = useMemo<CoreDevice[]>(() => {
    const nodeByDeviceId = new Map<string, TopologyNode>(
      topology.nodes.filter(n => Boolean(n.deviceId)).map(n => [n.deviceId as string, n])
    );
    const nodeByCode = new Map<string, TopologyNode>(
      topology.nodes.map(n => [n.code, n])
    );

    return site.coreDevices.map(dev => {
      const node = nodeByDeviceId.get(dev.id) || nodeByCode.get(dev.deviceCode);
      if (!node) return dev;
      return {
        ...dev,
        status: node.status || dev.status,
        ratedPowerKw: node.ratedPowerKw ?? dev.ratedPowerKw,
        model: node.model || dev.model
      };
    });
  }, [site.coreDevices, topology.nodes]);

  const { transformer, ems, hvac, pcsList, bmsRacks, allPeriodDevices } = useMemo(() => {
    const mapped = mergedDevices.map(mapCoreDeviceToPeriodStatus);

    const trNode = topology.nodes.find(n => n.type === 'TRANSFORMER');
    const tr =
      mapped.find(d => d.deviceType === 'TRANSFORMER') ||
      ({
        id: trNode?.id || 'tr-default',
        deviceCode: trNode?.code || 'TR-MAIN-01',
        deviceName: trNode?.name || `${site.gridVoltageLevel || '35kV'} 主升压变压器`,
        deviceType: 'TRANSFORMER',
        model: trNode?.model || 'S11-2500/35',
        isKeyDevice: true,
        ratedPowerKw: trNode?.ratedPowerKw || Math.round(site.capacityMw * 1000),
        periodStatus: trNode?.status || 'NORMAL',
        periodStatusLabel: STATUS_LABEL[trNode?.status || 'NORMAL'],
        faultCountInPeriod: trNode?.status === 'FAULT' ? 1 : 0,
        alarmCountInPeriod: trNode?.status === 'WARNING' ? 1 : 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: '主升压变压器油温与绝缘监测正常',
        hasImpactedAvailability: false
      } as PeriodDeviceStatus);

    const emsNode = topology.nodes.find(n => n.type === 'EMS');
    const emsDev =
      mapped.find(d => d.deviceType === 'EMS_HOST') ||
      ({
        id: emsNode?.id || 'ems-default',
        deviceCode: emsNode?.code || 'EMS-CTRL-01',
        deviceName: emsNode?.name || 'EMS 能量管理主控',
        deviceType: 'EMS_HOST',
        model: emsNode?.model || 'EN-EMS-5000',
        isKeyDevice: true,
        periodStatus: emsNode?.status || 'NORMAL',
        periodStatusLabel: STATUS_LABEL[emsNode?.status || 'NORMAL'],
        faultCountInPeriod: emsNode?.status === 'FAULT' ? 1 : 0,
        alarmCountInPeriod: emsNode?.status === 'WARNING' ? 1 : 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: 'EMS 主备热备运行正常，IEC 61850 通信在线',
        hasImpactedAvailability: false
      } as PeriodDeviceStatus);

    const hvacDev =
      mapped.find(d => d.deviceType === 'HVAC_COOLING') ||
      ({
        id: 'hvac-default',
        deviceCode: 'HVAC-COOL-01',
        deviceName: '工业液冷温控机组',
        deviceType: 'HVAC_COOLING',
        model: 'EN-COLD-45KW',
        isKeyDevice: false,
        ratedPowerKw: 45,
        periodStatus: 'NORMAL',
        periodStatusLabel: '正常运行',
        faultCountInPeriod: 0,
        alarmCountInPeriod: 0,
        totalInterruptionMinutesInPeriod: 0,
        ecoOutageMinutesInPeriod: 0,
        availabilityContribution: 100,
        latestConditionNotes: '液冷供回水循环与温控参数正常',
        hasImpactedAvailability: false
      } as PeriodDeviceStatus);

    const pcsFound = mapped.filter(d => d.deviceType === 'PCS_INVERTER');
    const pcsFinal: PeriodDeviceStatus[] =
      pcsFound.length > 0
        ? pcsFound
        : [
            {
              id: 'pcs-default-1',
              deviceCode: 'PCS-INV-01A',
              deviceName: '储能变流器 A组',
              deviceType: 'PCS_INVERTER',
              model: 'EN-PCS-1250',
              isKeyDevice: true,
              ratedPowerKw: Math.round((site.capacityMw * 1000) / 2) || 1250,
              periodStatus: 'NORMAL',
              periodStatusLabel: '正常运行',
              faultCountInPeriod: 0,
              alarmCountInPeriod: 0,
              totalInterruptionMinutesInPeriod: 0,
              ecoOutageMinutesInPeriod: 0,
              availabilityContribution: 100,
              latestConditionNotes: '变流器并网运行正常',
              hasImpactedAvailability: false
            },
            {
              id: 'pcs-default-2',
              deviceCode: 'PCS-INV-01B',
              deviceName: '储能变流器 B组',
              deviceType: 'PCS_INVERTER',
              model: 'EN-PCS-1250',
              isKeyDevice: true,
              ratedPowerKw: Math.round((site.capacityMw * 1000) / 2) || 1250,
              periodStatus: 'NORMAL',
              periodStatusLabel: '正常运行',
              faultCountInPeriod: 0,
              alarmCountInPeriod: 0,
              totalInterruptionMinutesInPeriod: 0,
              ecoOutageMinutesInPeriod: 0,
              availabilityContribution: 100,
              latestConditionNotes: '变流器并网运行正常',
              hasImpactedAvailability: false
            }
          ];

    const bmsFound = mapped.filter(d => d.deviceType === 'BMS_CLUSTER');
    const bmsFinal: PeriodDeviceStatus[] = [...bmsFound].slice(0, 6);
    if (bmsFinal.length < 4) {
      for (let i = bmsFinal.length + 1; i <= 4; i++) {
        const pad = String(i).padStart(2, '0');
        bmsFinal.push({
          id: `bms-default-${pad}`,
          deviceCode: `BMS-RACK-${pad}`,
          deviceName: `${pad}# 电池簇`,
          deviceType: 'BMS_CLUSTER',
          model: '280Ah-LFP',
          isKeyDevice: true,
          periodStatus: 'NORMAL',
          periodStatusLabel: '正常运行',
          faultCountInPeriod: 0,
          alarmCountInPeriod: 0,
          totalInterruptionMinutesInPeriod: 0,
          ecoOutageMinutesInPeriod: 0,
          availabilityContribution: 100,
          latestConditionNotes: '电芯压差与簇温正常',
          hasImpactedAvailability: false
        });
      }
    }

    const combined = [tr, emsDev, ...pcsFinal, hvacDev, ...bmsFinal];
    return {
      transformer: tr,
      ems: emsDev,
      hvac: hvacDev,
      pcsList: pcsFinal,
      bmsRacks: bmsFinal,
      allPeriodDevices: combined
    };
  }, [mergedDevices, topology.nodes, site.capacityMw, site.gridVoltageLevel]);

  const counts = useMemo(() => {
    let normal = 0;
    let warning = 0;
    let fault = 0;
    let maint = 0;
    allPeriodDevices.forEach(d => {
      if (d.periodStatus === 'FAULT') fault++;
      else if (d.periodStatus === 'WARNING') warning++;
      else if (d.periodStatus === 'MAINTENANCE') maint++;
      else normal++;
    });
    return { total: allPeriodDevices.length, normal, warning, fault, maint };
  }, [allPeriodDevices]);

  const inspectedPeriodDev = useMemo(
    () => (inspectedCode ? allPeriodDevices.find(d => d.deviceCode === inspectedCode) || null : null),
    [allPeriodDevices, inspectedCode]
  );

  const inspectedCoreDev = useMemo(
    () => (inspectedCode ? mergedDevices.find(d => d.deviceCode === inspectedCode) || null : null),
    [mergedDevices, inspectedCode]
  );

  const inspectedTelemetry = useMemo(() => {
    if (!inspectedCode) return null;
    const node = topology.nodes.find(
      n => n.code === inspectedCode || (inspectedCoreDev && n.deviceId === inspectedCoreDev.id)
    );
    if (!node) return null;
    return getNodeTelemetrySnapshot(node, site);
  }, [inspectedCode, inspectedCoreDev, topology.nodes, site]);

  const handleSelect3DDevice = (code: string) => {
    setInspectedCode(prev => (prev === code ? null : code));
  };

  return (
    <div className="space-y-3">
      {/* Status Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-800 mr-1">数字孪生状态筛选:</span>

          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-slate-800 text-white font-semibold'
                : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            全部 ({counts.total})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'NORMAL' ? 'ALL' : 'NORMAL')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
              statusFilter === 'NORMAL'
                ? 'bg-emerald-600 text-white font-semibold'
                : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusFilter === 'NORMAL' ? 'bg-white' : 'bg-emerald-500'}`} />
            <span>正常 ({counts.normal})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'WARNING' ? 'ALL' : 'WARNING')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
              statusFilter === 'WARNING'
                ? 'bg-amber-600 text-white font-semibold'
                : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusFilter === 'WARNING' ? 'bg-white' : 'bg-amber-500'}`} />
            <span>预警 ({counts.warning})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'FAULT' ? 'ALL' : 'FAULT')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
              statusFilter === 'FAULT'
                ? 'bg-red-600 text-white font-semibold'
                : 'bg-white text-red-800 border border-red-200 hover:bg-red-50'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusFilter === 'FAULT' ? 'bg-white' : 'bg-red-500'}`} />
            <span>故障 ({counts.fault})</span>
          </button>

          {counts.maint > 0 && (
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'MAINTENANCE' ? 'ALL' : 'MAINTENANCE')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                statusFilter === 'MAINTENANCE'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-white text-blue-800 border border-blue-200 hover:bg-blue-50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusFilter === 'MAINTENANCE' ? 'bg-white' : 'bg-blue-500'}`} />
              <span>检修 ({counts.maint})</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-slate-400" />
            <span>点击 3D 设备查看铭牌与实时遥测</span>
          </span>
          <button
            type="button"
            onClick={onOpenEditor}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer transition-colors"
          >
            <Sliders className="w-3 h-3 text-blue-600" />
            <span>进入 2D 拓扑连线编辑</span>
          </button>
        </div>
      </div>

      {/* 3D Digital Twin Viewport */}
      <EquipmentTopology3D
        site={site}
        transformer={transformer}
        ems={ems}
        hvac={hvac}
        pcsList={pcsList}
        bmsRacks={bmsRacks}
        statusFilter={statusFilter}
        inspectedCode={inspectedCode}
        onSelectDevice={handleSelect3DDevice}
      />

      {/* Selected Equipment Detail Drawer */}
      {inspectedPeriodDev && (
        <div className="bg-white border border-blue-200 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-slate-900">
                    {inspectedPeriodDev.deviceName}
                  </h4>
                  <span className="font-mono text-xs text-blue-600 font-semibold">
                    {inspectedPeriodDev.deviceCode}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      inspectedPeriodDev.periodStatus === 'FAULT'
                        ? 'text-red-600'
                        : inspectedPeriodDev.periodStatus === 'WARNING'
                        ? 'text-amber-600'
                        : inspectedPeriodDev.periodStatus === 'MAINTENANCE'
                        ? 'text-blue-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    · {inspectedPeriodDev.periodStatusLabel}
                  </span>
                  {inspectedPeriodDev.isKeyDevice && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>核心计量设备 (Rule R2)</span>
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 font-mono mt-0.5">
                  型号: {inspectedPeriodDev.model} · 额定功率:{' '}
                  {inspectedPeriodDev.ratedPowerKw ? `${inspectedPeriodDev.ratedPowerKw} kW` : '系统主控'}
                  {inspectedCoreDev ? ` · 投运日期: ${inspectedCoreDev.installedDate}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {inspectedCoreDev && (
                <button
                  type="button"
                  onClick={() => onSelectDevice(inspectedCoreDev)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>遥测工况下钻</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectedCode(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="关闭详情面板"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] text-slate-500">当前工况说明</div>
              <p className="text-slate-700 mt-1 leading-relaxed">
                {inspectedPeriodDev.latestConditionNotes}
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] text-slate-500">实时遥测快照</div>
              {inspectedTelemetry ? (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1 font-mono text-slate-800 tabular-nums">
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-slate-500 font-sans">有功功率</span>
                    <span className="font-semibold whitespace-nowrap">{inspectedTelemetry.activePowerKw} kW</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-slate-500 font-sans">负载率</span>
                    <span className="font-semibold whitespace-nowrap">{inspectedTelemetry.loadRatePct}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-slate-500 font-sans">电压</span>
                    <span className="font-semibold whitespace-nowrap">{inspectedTelemetry.voltageV} V</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-slate-500 font-sans">
                      {inspectedTelemetry.socPct !== undefined ? 'SOC' : '运行温度'}
                    </span>
                    <span className="font-semibold whitespace-nowrap">
                      {inspectedTelemetry.socPct !== undefined
                        ? `${inspectedTelemetry.socPct}%`
                        : `${inspectedTelemetry.temperatureC} °C`}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-1 font-mono text-slate-600">
                  可用度贡献率 {inspectedPeriodDev.availabilityContribution}%
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] text-slate-500">归属拓扑节点</div>
              <div className="mt-1 text-slate-700">
                隶属站点 <strong className="text-slate-900">{site.name}</strong>
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-mono">
                PCS 配比 {site.pcsPowerRatio || '1:1'} · 并网等级 {site.gridVoltageLevel || '35kV AC'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
