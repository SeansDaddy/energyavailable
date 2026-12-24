import React, { useEffect, useMemo, useState } from 'react';
import { Site } from '../../types';
import {
  EssPackItem,
  generatePacksForCluster,
  PeriodDeviceStatus
} from '../../utils/equipmentAndAlarmsGenerator';
import {
  BatteryCharging,
  Building2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Layers,
  Search,
  Server,
  Wind,
  X,
  Zap
} from 'lucide-react';

interface EquipmentMonitorTreeProps {
  site: Site;
  transformer: PeriodDeviceStatus;
  ems: PeriodDeviceStatus;
  pcsList: PeriodDeviceStatus[];
  bmsRacks: PeriodDeviceStatus[];
  hvac: PeriodDeviceStatus;
  selectedScope: 'site' | 'device';
  selectedDeviceCode: string | null;
  selectedPackCode: string | null;
  onSelectSite: () => void;
  onSelectDevice: (deviceCode: string) => void;
  onSelectPack: (clusterCode: string, packCode: string) => void;
  wholeSiteAvailability: number;
  slaThreshold: number;
}

const STATUS_DOT: Record<PeriodDeviceStatus['periodStatus'], string> = {
  FAULT: 'bg-red-500',
  WARNING: 'bg-amber-500',
  ECO_STANDBY: 'bg-cyan-600',
  MAINTENANCE: 'bg-blue-500',
  NORMAL: 'bg-emerald-500'
};

const STATUS_TEXT: Record<PeriodDeviceStatus['periodStatus'], string> = {
  FAULT: 'text-red-600',
  WARNING: 'text-amber-700',
  ECO_STANDBY: 'text-cyan-700',
  MAINTENANCE: 'text-blue-700',
  NORMAL: 'text-emerald-700'
};

export const EquipmentMonitorTree: React.FC<EquipmentMonitorTreeProps> = ({
  site,
  transformer,
  ems,
  pcsList,
  bmsRacks,
  hvac,
  selectedScope,
  selectedDeviceCode,
  selectedPackCode,
  onSelectSite,
  onSelectDevice,
  onSelectPack,
  wholeSiteAvailability,
  slaThreshold
}) => {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {
      __site__: true,
      __pcs__: true,
      __ess__: true
    };
    bmsRacks.forEach(r => {
      if (r.periodStatus === 'FAULT' || r.periodStatus === 'WARNING') {
        initial[r.deviceCode] = true;
      }
    });
    return initial;
  });

  // Auto-expand matching parent branch when user clicks a 3D device or 3D PACK drawer
  useEffect(() => {
    if (!selectedDeviceCode) return;
    setExpanded(prev => {
      const next = { ...prev, __site__: true };
      if (pcsList.some(p => p.deviceCode === selectedDeviceCode)) {
        next.__pcs__ = true;
      }
      if (bmsRacks.some(r => r.deviceCode === selectedDeviceCode)) {
        next.__ess__ = true;
        if (selectedPackCode) {
          next[selectedDeviceCode] = true;
        }
      }
      return next;
    });
  }, [selectedDeviceCode, selectedPackCode, pcsList, bmsRacks]);

  const toggleKey = (key: string) => {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const kw = search.trim().toLowerCase();
  const matchesDevice = (dev: PeriodDeviceStatus) => {
    if (!kw) return true;
    return (
      dev.deviceCode.toLowerCase().includes(kw) ||
      dev.deviceName.toLowerCase().includes(kw) ||
      dev.model.toLowerCase().includes(kw)
    );
  };

  const matchesPack = (pack: EssPackItem) => {
    if (!kw) return true;
    return (
      pack.packCode.toLowerCase().includes(kw) ||
      pack.packName.toLowerCase().includes(kw)
    );
  };

  const essSummary = useMemo(() => {
    let totalPacks = 0;
    let faultCount = 0;
    let warnCount = 0;
    let worst: PeriodDeviceStatus['periodStatus'] = 'NORMAL';
    const rank: Record<PeriodDeviceStatus['periodStatus'], number> = {
      NORMAL: 0,
      MAINTENANCE: 1,
      ECO_STANDBY: 2,
      WARNING: 3,
      FAULT: 4
    };
    bmsRacks.forEach(r => {
      if (rank[r.periodStatus] > rank[worst]) worst = r.periodStatus;
      const packs = r.packs || [];
      totalPacks += packs.length || 8;
      packs.forEach(p => {
        if (p.status === 'FAULT') faultCount++;
        else if (p.status === 'WARNING') warnCount++;
      });
    });
    return { totalPacks, faultCount, warnCount, worst };
  }, [bmsRacks]);

  const filteredPcs = pcsList.filter(matchesDevice);
  const filteredBms = bmsRacks.filter(r => {
    if (!kw) return true;
    if (matchesDevice(r)) return true;
    const packs = r.packs || generatePacksForCluster(r, r.essCode || 'ESS-BOX-01');
    return packs.some(matchesPack);
  });

  const renderDeviceRow = (
    dev: PeriodDeviceStatus,
    Icon: React.ComponentType<{ className?: string }>,
    indentClass = 'pl-5'
  ) => {
    const isSel = selectedScope === 'device' && selectedDeviceCode === dev.deviceCode && !selectedPackCode;
    return (
      <button
        key={dev.deviceCode}
        type="button"
        onClick={() => onSelectDevice(dev.deviceCode)}
        className={`w-full flex items-center justify-between gap-2 pr-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${indentClass} ${
          isSel
            ? 'bg-blue-600 text-white font-semibold'
            : dev.periodStatus === 'FAULT'
            ? 'bg-red-50/70 text-slate-900 hover:bg-red-100/70'
            : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isSel ? 'bg-white' : STATUS_DOT[dev.periodStatus]
            }`}
          />
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${
              isSel
                ? 'text-blue-100'
                : dev.periodStatus === 'FAULT'
                ? 'text-red-600'
                : 'text-slate-400'
            }`}
          />
          <div className="min-w-0">
            <div className={`font-mono text-xs font-bold truncate ${isSel ? 'text-white' : 'text-slate-900'}`}>
              {dev.deviceCode}
            </div>
            <div className={`text-[10px] truncate ${isSel ? 'text-blue-100' : 'text-slate-500'}`}>
              {dev.deviceName}
            </div>
          </div>
        </div>

        <span
          className={`text-[11px] font-mono tabular-nums font-bold shrink-0 ${
            isSel
              ? 'text-white'
              : dev.availabilityContribution < 99.5
              ? 'text-red-600'
              : STATUS_TEXT[dev.periodStatus]
          }`}
        >
          {dev.availabilityContribution}%
        </span>
      </button>
    );
  };

  return (
    <aside className="w-full lg:w-72 xl:w-80 shrink-0 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden lg:sticky lg:top-4 flex flex-col">
      {/* Tree Header & Search */}
      <div className="p-3 border-b border-slate-200 bg-slate-50/80 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>设备资产目录树</span>
          </span>
          <span className="text-[10px] font-mono text-slate-500">
            与 3D 孪生联动
          </span>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索设备 / 簇 / PACK 编码..."
            className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              title="清空搜索"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Tree Nodes */}
      <div className="p-2 space-y-0.5 text-xs max-h-[680px] overflow-y-auto">
        {/* Level 0: Whole Site Root Node */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => toggleKey('__site__')}
            className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
            aria-label="展开或收起整站"
          >
            {expanded.__site__ ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onSelectSite}
            className={`flex-1 flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
              selectedScope === 'site'
                ? 'bg-blue-600 text-white font-semibold'
                : 'text-slate-900 hover:bg-slate-100 font-semibold'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className={`w-4 h-4 shrink-0 ${selectedScope === 'site' ? 'text-white' : 'text-blue-600'}`} />
              <div className="min-w-0">
                <div className="text-xs truncate">整站可用度</div>
                <div className={`text-[10px] font-mono truncate ${selectedScope === 'site' ? 'text-blue-100' : 'text-slate-500'}`}>
                  {site.siteCode}
                </div>
              </div>
            </div>
            <span
              className={`text-xs font-mono tabular-nums font-black shrink-0 ${
                selectedScope === 'site'
                  ? 'text-white'
                  : wholeSiteAvailability < slaThreshold
                  ? 'text-red-600'
                  : 'text-emerald-700'
              }`}
            >
              {wholeSiteAvailability}%
            </span>
          </button>
        </div>

        {expanded.__site__ && (
          <div className="space-y-0.5 pt-0.5">
            {/* Transformer */}
            {matchesDevice(transformer) && renderDeviceRow(transformer, Zap, 'pl-6')}

            {/* EMS Host */}
            {matchesDevice(ems) && renderDeviceRow(ems, Server, 'pl-6')}

            {/* PCS Group */}
            {filteredPcs.length > 0 && (
              <div className="space-y-0.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => toggleKey('__pcs__')}
                  className="w-full flex items-center justify-between gap-1.5 pl-4 pr-2.5 py-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                    {expanded.__pcs__ || kw ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                    <span>变流系统 (PCS)</span>
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{filteredPcs.length}</span>
                </button>
                {(expanded.__pcs__ || Boolean(kw)) && (
                  <div className="space-y-0.5">
                    {filteredPcs.map(pcs => renderDeviceRow(pcs, Zap, 'pl-9'))}
                  </div>
                )}
              </div>
            )}

            {/* ESS-BOX-01 Container -> BMS Clusters -> 8 PACK Modules */}
            {filteredBms.length > 0 && (
              <div className="space-y-0.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => toggleKey('__ess__')}
                  className="w-full flex items-center justify-between gap-1.5 pl-4 pr-2.5 py-1.5 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-semibold text-[11px] min-w-0">
                    {expanded.__ess__ || kw ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[essSummary.worst]}`} />
                    <span className="font-mono text-teal-800 truncate">ESS-BOX-01</span>
                    <span className="text-[10px] text-slate-500 font-normal truncate">
                      {bmsRacks.length}簇/{essSummary.totalPacks}P
                    </span>
                  </span>
                  {essSummary.faultCount > 0 ? (
                    <span className="text-[10px] font-mono font-bold text-red-600 shrink-0">
                      {essSummary.faultCount}故障
                    </span>
                  ) : essSummary.warnCount > 0 ? (
                    <span className="text-[10px] font-mono font-bold text-amber-600 shrink-0">
                      {essSummary.warnCount}预警
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">正常</span>
                  )}
                </button>

                {(expanded.__ess__ || Boolean(kw)) && (
                  <div className="space-y-0.5">
                    {filteredBms.map(rack => {
                      const packs =
                        rack.packs && rack.packs.length > 0
                          ? rack.packs
                          : generatePacksForCluster(rack, rack.essCode || 'ESS-BOX-01');
                      const isClusterOpen = Boolean(expanded[rack.deviceCode] || kw);
                      const isClusterSelected =
                        selectedScope === 'device' &&
                        selectedDeviceCode === rack.deviceCode &&
                        !selectedPackCode;
                      const visiblePacks = kw && !matchesDevice(rack) ? packs.filter(matchesPack) : packs;
                      const faultPackCount = packs.filter(p => p.status === 'FAULT').length;

                      return (
                        <div key={rack.deviceCode} className="space-y-0.5">
                          <div className="flex items-center gap-0.5 pl-6">
                            <button
                              type="button"
                              onClick={() => toggleKey(rack.deviceCode)}
                              className="p-1 rounded hover:bg-slate-100 text-slate-400 cursor-pointer shrink-0"
                              aria-label="展开或收起簇内 PACK"
                            >
                              {isClusterOpen ? (
                                <ChevronDown className="w-3 h-3" />
                              ) : (
                                <ChevronRight className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectDevice(rack.deviceCode)}
                              className={`flex-1 flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer min-w-0 ${
                                isClusterSelected
                                  ? 'bg-blue-600 text-white font-semibold'
                                  : rack.periodStatus === 'FAULT'
                                  ? 'bg-red-50/70 text-slate-900 hover:bg-red-100/70'
                                  : 'text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    isClusterSelected ? 'bg-white' : STATUS_DOT[rack.periodStatus]
                                  }`}
                                />
                                <BatteryCharging
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isClusterSelected ? 'text-blue-100' : 'text-teal-600'
                                  }`}
                                />
                                <div className="min-w-0">
                                  <div className={`font-mono text-[11px] font-bold truncate ${isClusterSelected ? 'text-white' : 'text-slate-900'}`}>
                                    {rack.deviceCode}
                                  </div>
                                  <div className={`text-[10px] truncate ${isClusterSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                                    {packs.length} PACK
                                    {faultPackCount > 0 ? ` · ${faultPackCount}故障` : ''}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`text-[11px] font-mono tabular-nums font-bold shrink-0 ${
                                  isClusterSelected
                                    ? 'text-white'
                                    : rack.availabilityContribution < 99.5
                                    ? 'text-red-600'
                                    : STATUS_TEXT[rack.periodStatus]
                                }`}
                              >
                                {rack.availabilityContribution}%
                              </span>
                            </button>
                          </div>

                          {/* Level 3: 8 PACK Leaf Nodes */}
                          {isClusterOpen && (
                            <div className="pl-12 pr-1 space-y-0.5">
                              {visiblePacks.map(pack => {
                                const shortCode = pack.packCode.split('-').pop() || pack.packCode;
                                const isPackSel =
                                  selectedScope === 'device' &&
                                  selectedPackCode === pack.packCode;
                                return (
                                  <button
                                    key={pack.id}
                                    type="button"
                                    onClick={() => onSelectPack(rack.deviceCode, pack.packCode)}
                                    className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-left transition-colors cursor-pointer ${
                                      isPackSel
                                        ? 'bg-blue-600 text-white font-semibold'
                                        : pack.status === 'FAULT'
                                        ? 'bg-red-50/80 text-red-900 hover:bg-red-100'
                                        : pack.status === 'WARNING'
                                        ? 'bg-amber-50/70 text-amber-900 hover:bg-amber-100'
                                        : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                                    title={`${pack.packCode} · ${pack.statusLabel} · ${pack.voltageV}V · ${pack.maxTempC}°C`}
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0">
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                          isPackSel ? 'bg-white' : STATUS_DOT[pack.status]
                                        }`}
                                      />
                                      <span className="font-mono text-[11px] font-semibold">
                                        {shortCode}
                                      </span>
                                      <span className={`text-[10px] truncate ${isPackSel ? 'text-blue-100' : 'text-slate-400'}`}>
                                        {pack.statusLabel}
                                      </span>
                                    </span>
                                    <span className={`text-[10px] font-mono tabular-nums shrink-0 ${isPackSel ? 'text-blue-100' : 'text-slate-500'}`}>
                                      {pack.maxTempC}°C
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* HVAC Cooling Unit */}
            {matchesDevice(hvac) && renderDeviceRow(hvac, Wind, 'pl-6')}
          </div>
        )}
      </div>
    </aside>
  );
};
