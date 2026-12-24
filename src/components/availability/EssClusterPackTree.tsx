import React, { useMemo, useState } from 'react';
import { Site } from '../../types';
import {
  buildEssHierarchy,
  EssPackItem,
  PeriodDeviceStatus
} from '../../utils/equipmentAndAlarmsGenerator';
import {
  AlertTriangle,
  BatteryCharging,
  ChevronDown,
  ChevronRight,
  Layers,
  Thermometer,
  Zap,
  ZapOff
} from 'lucide-react';

interface EssClusterPackTreeProps {
  site: Site;
  devices: PeriodDeviceStatus[];
  onSelectCluster?: (deviceCode: string) => void;
  onDrilldownAlarms?: (deviceCode: string) => void;
}

const PACK_STATUS_STYLE: Record<
  EssPackItem['status'],
  { card: string; text: string; bar: string }
> = {
  FAULT: {
    card: 'bg-red-50/70 border-red-300 text-red-900',
    text: 'text-red-700',
    bar: 'bg-red-500'
  },
  WARNING: {
    card: 'bg-amber-50/70 border-amber-300 text-amber-900',
    text: 'text-amber-700',
    bar: 'bg-amber-500'
  },
  ECO_STANDBY: {
    card: 'bg-cyan-50/60 border-cyan-300 text-cyan-900',
    text: 'text-cyan-700',
    bar: 'bg-cyan-500'
  },
  MAINTENANCE: {
    card: 'bg-blue-50/60 border-blue-300 text-blue-900',
    text: 'text-blue-700',
    bar: 'bg-blue-500'
  },
  NORMAL: {
    card: 'bg-white border-slate-200 hover:border-emerald-300 text-slate-800',
    text: 'text-emerald-700',
    bar: 'bg-emerald-500'
  }
};

export const EssPackGrid: React.FC<{
  packs: EssPackItem[];
  compact?: boolean;
  selectedPackCode?: string | null;
  onSelectPackCode?: (packCode: string | null) => void;
}> = ({ packs, compact = false, selectedPackCode, onSelectPackCode }) => {
  const [internalSelectedCode, setInternalSelectedCode] = useState<string | null>(() => {
    const abnormal = packs.find(p => p.status === 'FAULT' || p.status === 'WARNING');
    return abnormal ? abnormal.packCode : null;
  });

  const isControlled = selectedPackCode !== undefined;
  const activePackCode = isControlled ? selectedPackCode : internalSelectedCode;

  const handleTogglePack = (packCode: string) => {
    const next = activePackCode === packCode ? null : packCode;
    if (!isControlled) {
      setInternalSelectedCode(next);
    }
    onSelectPackCode?.(next);
  };

  const selectedPack = useMemo(
    () => (activePackCode ? packs.find(p => p.packCode === activePackCode) || null : null),
    [packs, activePackCode]
  );

  return (
    <div className="space-y-2.5">
      <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 md:grid-cols-4'}`}>
        {packs.map(pack => {
          const st = PACK_STATUS_STYLE[pack.status] || PACK_STATUS_STYLE.NORMAL;
          const isSelected = activePackCode === pack.packCode;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => handleTogglePack(pack.packCode)}
              className={`text-left rounded-lg border p-2.5 transition-all cursor-pointer ${st.card} ${
                isSelected ? 'ring-2 ring-blue-500/50 border-blue-500' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-bold truncate">{pack.packCode}</span>
                <span className={`text-[10px] font-semibold shrink-0 ${st.text}`}>
                  {pack.statusLabel}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-mono tabular-nums text-slate-600">
                <span>{pack.voltageV}V</span>
                <span className="text-right">{pack.maxTempC}°C</span>
                <span>SOC {pack.socPct}%</span>
                <span className="text-right">Δ{pack.deltaMv}mV</span>
              </div>

              <div className="mt-2 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${st.bar}`}
                  style={{ width: `${Math.min(100, Math.max(0, pack.socPct))}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {selectedPack && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-bold text-slate-900">{selectedPack.packCode}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-700 font-medium">{selectedPack.packName}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono text-[11px] text-slate-500">{selectedPack.cellSpec}</span>
              <span className="text-slate-500">·</span>
              <span className={`font-semibold ${PACK_STATUS_STYLE[selectedPack.status].text}`}>
                {selectedPack.statusLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-600">{selectedPack.note}</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-600 shrink-0">
            <span>SOH {selectedPack.sohPct}%</span>
            <span>温差 {(selectedPack.maxTempC - selectedPack.minTempC).toFixed(1)}°C</span>
            {selectedPack.interruptionMinutes > 0 && (
              <span className="text-red-600 font-bold">
                停运 {selectedPack.interruptionMinutes}分
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const EssClusterPackTree: React.FC<EssClusterPackTreeProps> = ({
  site,
  devices,
  onSelectCluster,
  onDrilldownAlarms
}) => {
  const ess = useMemo(() => buildEssHierarchy(site, devices), [site, devices]);

  // Expand fault/warning clusters automatically, otherwise expand the first cluster
  const [expandedCodes, setExpandedCodes] = useState<string[]>(() => {
    const abnormal = ess.clusters
      .filter(c => c.periodStatus === 'FAULT' || c.periodStatus === 'WARNING')
      .map(c => c.deviceCode);
    if (abnormal.length > 0) return abnormal;
    return ess.clusters[0] ? [ess.clusters[0].deviceCode] : [];
  });

  const toggleCluster = (code: string) => {
    setExpandedCodes(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const expandAll = () => {
    if (expandedCodes.length === ess.clusters.length) {
      setExpandedCodes([]);
    } else {
      setExpandedCodes(ess.clusters.map(c => c.deviceCode));
    }
  };

  const essStatusColor =
    ess.status === 'FAULT'
      ? 'text-red-700'
      : ess.status === 'WARNING'
      ? 'text-amber-700'
      : ess.status === 'ECO_STANDBY'
      ? 'text-cyan-700'
      : ess.status === 'MAINTENANCE'
      ? 'text-blue-700'
      : 'text-emerald-700';

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* Level 1: ESS 储能箱主节点 */}
      <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-teal-800">{ess.essCode}</span>
              <h4 className="text-sm font-bold text-slate-900">{ess.essName}</h4>
              <span className={`text-xs font-semibold ${essStatusColor}`}>· {ess.statusLabel}</span>
            </div>
            <div className="mt-1 flex items-center gap-2.5 flex-wrap text-[11px] text-slate-500 font-mono tabular-nums">
              <span>层级结构: 1 储能箱 ESS → {ess.clusterCount} 电池簇 → {ess.totalPackCount} 个 PACK</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700">正常 PACK {ess.normalPackCount}</span>
              {ess.warningPackCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-semibold">预警 PACK {ess.warningPackCount}</span>
                </>
              )}
              {ess.faultPackCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-700 font-semibold">故障 PACK {ess.faultPackCount}</span>
                </>
              )}
              {ess.totalInterruptionMinutes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-600 font-semibold">
                    累计考核停机 {ess.totalInterruptionMinutes} 分钟
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={expandAll}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap self-start md:self-auto cursor-pointer transition-colors"
        >
          {expandedCodes.length === ess.clusters.length ? '全部收起簇' : '全部展开簇'}
        </button>
      </div>

      {/* Level 2: 电池簇 (Clusters) */}
      <div className="divide-y divide-slate-100">
        {ess.clusters.map(cluster => {
          const isOpen = expandedCodes.includes(cluster.deviceCode);
          const packs = cluster.packs || [];
          const faultPacks = packs.filter(p => p.status === 'FAULT').length;
          const warnPacks = packs.filter(p => p.status === 'WARNING').length;
          const isFault = cluster.periodStatus === 'FAULT';
          const isWarn = cluster.periodStatus === 'WARNING';
          const isEco = cluster.periodStatus === 'ECO_STANDBY' || cluster.ecoOutageMinutesInPeriod > 0;

          return (
            <div key={cluster.deviceCode} className={isFault ? 'bg-red-50/20' : isWarn ? 'bg-amber-50/15' : ''}>
              <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleCluster(cluster.deviceCode)}
                    className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
                    title={isOpen ? '收起 PACK 明细' : '展开 PACK 明细'}
                  >
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>

                  <BatteryCharging
                    className={`w-4 h-4 shrink-0 ${
                      isFault
                        ? 'text-red-600'
                        : isWarn
                        ? 'text-amber-600'
                        : isEco
                        ? 'text-cyan-600'
                        : 'text-teal-600'
                    }`}
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {cluster.deviceCode}
                      </span>
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {cluster.deviceName}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isFault
                            ? 'text-red-600'
                            : isWarn
                            ? 'text-amber-600'
                            : isEco
                            ? 'text-cyan-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        · {cluster.periodStatusLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>{packs.length} 个 PACK</span>
                      <span>·</span>
                      <span>型号 {cluster.model}</span>
                      <span>·</span>
                      <span>可用贡献 {cluster.availabilityContribution}%</span>
                      {faultPacks > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-red-600 font-semibold">{faultPacks} PACK 故障</span>
                        </>
                      )}
                      {warnPacks > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-amber-600 font-semibold">{warnPacks} PACK 预警</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: mini PACK health strip + actions */}
                <div className="flex items-center gap-3 pl-9 lg:pl-0 shrink-0">
                  <div className="hidden sm:flex items-center gap-1" title="簇内 8 个 PACK 状态概览">
                    {packs.map(p => (
                      <span
                        key={p.id}
                        className={`w-2.5 h-4 rounded-xs ${PACK_STATUS_STYLE[p.status].bar}`}
                        title={`${p.packCode} · ${p.statusLabel} · ${p.maxTempC}°C · SOC ${p.socPct}%`}
                      />
                    ))}
                  </div>

                  {cluster.totalInterruptionMinutesInPeriod > 0 && (
                    <span className="text-[11px] font-mono tabular-nums font-semibold text-red-600 whitespace-nowrap">
                      停 {cluster.totalInterruptionMinutesInPeriod}分
                    </span>
                  )}
                  {isEco && cluster.ecoOutageMinutesInPeriod > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-700 whitespace-nowrap">
                      <ZapOff className="w-3 h-3" />
                      <span>ECO {cluster.ecoOutageMinutesInPeriod}分</span>
                    </span>
                  )}

                  {cluster.alarmCountInPeriod > 0 && onDrilldownAlarms && (
                    <button
                      type="button"
                      onClick={() => onDrilldownAlarms(cluster.deviceCode)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{cluster.alarmCountInPeriod} 条告警</span>
                    </button>
                  )}

                  {onSelectCluster && (
                    <button
                      type="button"
                      onClick={() => onSelectCluster(cluster.deviceCode)}
                      className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-[11px] font-medium text-blue-700 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      定位拓扑
                    </button>
                  )}
                </div>
              </div>

              {/* Level 3: PACK Grid inside expanded Cluster */}
              {isOpen && (
                <div className="px-4 pb-4 pl-10 bg-slate-50/50 border-t border-slate-100 pt-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <Zap className="w-3.5 h-3.5 text-teal-600" />
                      <span>{cluster.deviceCode} 簇内 PACK 模组明细（点击任意 PACK 查看单组工况）</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Thermometer className="w-3 h-3" />
                      <span>1P52S · 280Ah LFP</span>
                    </span>
                  </div>
                  <EssPackGrid packs={packs} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
