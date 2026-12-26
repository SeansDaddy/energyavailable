import React, { useEffect, useMemo, useState } from 'react';
import { Site } from '../../types';
import {
  EssPackItem,
  generatePacksForCluster,
  PeriodDeviceStatus
} from '../../utils/equipmentAndAlarmsGenerator';
import {
  BatteryCharging,
  Box,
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
  selectedScope: 'site' | 'subarray' | 'ess' | 'device';
  selectedSubArrayCode?: string | null;
  selectedEssCode?: string | null;
  selectedDeviceCode: string | null;
  selectedPackCode: string | null;
  onSelectSite: () => void;
  onSelectSubArray?: (subArrayCode: string) => void;
  onSelectEss?: (essCode: string) => void;
  onSelectDevice: (deviceCode: string) => void;
  onSelectPack: (clusterCode: string, packCode: string) => void;
  onFocusEss?: (essCode: string) => void;
  onFocusSubArray?: (subArrayCode: string) => void;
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

const STATUS_RANK: Record<PeriodDeviceStatus['periodStatus'], number> = {
  NORMAL: 0,
  MAINTENANCE: 1,
  ECO_STANDBY: 2,
  WARNING: 3,
  FAULT: 4
};

export const EquipmentMonitorTree: React.FC<EquipmentMonitorTreeProps> = ({
  site,
  transformer,
  ems,
  pcsList,
  bmsRacks,
  hvac,
  selectedScope,
  selectedSubArrayCode,
  selectedEssCode,
  selectedDeviceCode,
  selectedPackCode,
  onSelectSite,
  onSelectSubArray,
  onSelectEss,
  onSelectDevice,
  onSelectPack,
  onFocusEss,
  onFocusSubArray,
  wholeSiteAvailability,
  slaThreshold
}) => {
  const [search, setSearch] = useState('');

  // Separate station-level (legacy unassigned) PCS from Sub-array owned PCS
  const stationCommonPcs = useMemo(
    () => pcsList.filter(p => !p.subArrayCode),
    [pcsList]
  );

  // Group bmsRacks & PCS (2:1) into Sub-arrays → ESS containers → BMS clusters → 8 PACKs
  const subArrayTree = useMemo(() => {
    const arrMap = new Map<
      string,
      {
        subArrayCode: string;
        subArrayName: string;
        worstStatus: PeriodDeviceStatus['periodStatus'];
        totalClusters: number;
        totalPacks: number;
        faultPacks: number;
        warnPacks: number;
        pcsList: PeriodDeviceStatus[];
        pcsFaultCount: number;
        pcsWarnCount: number;
        essMap: Map<
          string,
          {
            essCode: string;
            essName: string;
            worstStatus: PeriodDeviceStatus['periodStatus'];
            totalPacks: number;
            faultPacks: number;
            warnPacks: number;
            pcsCount: number;
            clusters: PeriodDeviceStatus[];
          }
        >;
      }
    >();

    bmsRacks.forEach(rack => {
      const arrCode = rack.subArrayCode || 'ARR-01';
      const arrName = rack.subArrayName || '1# 子阵';
      const essCode = rack.essCode || 'ESS-01-01';
      const essName = rack.essName || '1#-1# 储能舱';
      const packs =
        rack.packs && rack.packs.length > 0
          ? rack.packs
          : generatePacksForCluster(rack, essCode);

      if (!arrMap.has(arrCode)) {
        arrMap.set(arrCode, {
          subArrayCode: arrCode,
          subArrayName: arrName,
          worstStatus: 'NORMAL',
          totalClusters: 0,
          totalPacks: 0,
          faultPacks: 0,
          warnPacks: 0,
          pcsList: [],
          pcsFaultCount: 0,
          pcsWarnCount: 0,
          essMap: new Map()
        });
      }
      const arr = arrMap.get(arrCode)!;

      if (!arr.essMap.has(essCode)) {
        arr.essMap.set(essCode, {
          essCode,
          essName,
          worstStatus: 'NORMAL',
          totalPacks: 0,
          faultPacks: 0,
          warnPacks: 0,
          pcsCount: 0,
          clusters: []
        });
      }
      const ess = arr.essMap.get(essCode)!;

      ess.clusters.push(rack);
      arr.totalClusters += 1;

      if (STATUS_RANK[rack.periodStatus] > STATUS_RANK[ess.worstStatus]) {
        ess.worstStatus = rack.periodStatus;
      }
      if (STATUS_RANK[rack.periodStatus] > STATUS_RANK[arr.worstStatus]) {
        arr.worstStatus = rack.periodStatus;
      }

      const fCount = packs.filter(p => p.status === 'FAULT').length;
      const wCount = packs.filter(p => p.status === 'WARNING').length;
      ess.totalPacks += packs.length;
      ess.faultPacks += fCount;
      ess.warnPacks += wCount;
      arr.totalPacks += packs.length;
      arr.faultPacks += fCount;
      arr.warnPacks += wCount;
    });

    // Attach PCS inverters (2:1 ratio) to their owning Sub-array & ESS
    pcsList.forEach(pcs => {
      if (!pcs.subArrayCode) return;
      const arr = arrMap.get(pcs.subArrayCode);
      if (!arr) return;
      arr.pcsList.push(pcs);
      if (pcs.periodStatus === 'FAULT') arr.pcsFaultCount += 1;
      if (pcs.periodStatus === 'WARNING') arr.pcsWarnCount += 1;
      if (STATUS_RANK[pcs.periodStatus] > STATUS_RANK[arr.worstStatus]) {
        arr.worstStatus = pcs.periodStatus;
      }
      if (pcs.essCode) {
        const ess = arr.essMap.get(pcs.essCode);
        if (ess) {
          ess.pcsCount += 1;
          if (STATUS_RANK[pcs.periodStatus] > STATUS_RANK[ess.worstStatus]) {
            ess.worstStatus = pcs.periodStatus;
          }
        }
      }
    });

    return Array.from(arrMap.values()).map(arr => ({
      ...arr,
      essList: Array.from(arr.essMap.values())
    }));
  }, [bmsRacks, pcsList]);

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {
      __site__: true,
      __common__: true,
      __pcs__: false,
      'ARR-01': true,
      'ARR-02': true
    };
    bmsRacks.forEach(r => {
      if (r.periodStatus === 'FAULT' || r.periodStatus === 'WARNING') {
        if (r.subArrayCode) initial[r.subArrayCode] = true;
        if (r.essCode) initial[r.essCode] = true;
        initial[r.deviceCode] = true;
      }
    });
    return initial;
  });

  // Auto-expand Sub-array → ESS → Cluster branch when clicking a 3D device or 3D PACK drawer
  useEffect(() => {
    if (!selectedDeviceCode) return;
    setExpanded(prev => {
      const next = { ...prev, __site__: true };
      const matchedPcs = pcsList.find(p => p.deviceCode === selectedDeviceCode);
      if (matchedPcs) {
        if (matchedPcs.subArrayCode) {
          next[matchedPcs.subArrayCode] = true;
          next[`__pcs__${matchedPcs.subArrayCode}`] = true;
        } else {
          next.__common__ = true;
          next.__pcs__ = true;
        }
      }
      if (
        selectedDeviceCode === transformer.deviceCode ||
        selectedDeviceCode === ems.deviceCode ||
        selectedDeviceCode === hvac.deviceCode
      ) {
        next.__common__ = true;
      }
      const rack = bmsRacks.find(r => r.deviceCode === selectedDeviceCode);
      if (rack) {
        if (rack.subArrayCode) next[rack.subArrayCode] = true;
        if (rack.essCode) next[rack.essCode] = true;
        if (selectedPackCode) next[rack.deviceCode] = true;
      }
      return next;
    });
  }, [selectedDeviceCode, selectedPackCode, pcsList, bmsRacks, transformer, ems, hvac]);

  // Auto-expand when a Sub-array or ESS node is explicitly selected
  useEffect(() => {
    if (selectedScope === 'subarray' && selectedSubArrayCode) {
      setExpanded(prev => ({ ...prev, __site__: true, [selectedSubArrayCode]: true }));
    } else if (selectedScope === 'ess' && selectedEssCode) {
      const owner = bmsRacks.find(r => r.essCode === selectedEssCode);
      setExpanded(prev => ({
        ...prev,
        __site__: true,
        ...(owner?.subArrayCode ? { [owner.subArrayCode]: true } : {}),
        [selectedEssCode]: true
      }));
    }
  }, [selectedScope, selectedSubArrayCode, selectedEssCode, bmsRacks]);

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

  const renderDeviceRow = (
    dev: PeriodDeviceStatus,
    Icon: React.ComponentType<{ className?: string }>,
    indentClass = 'pl-6'
  ) => {
    const isSel =
      selectedScope === 'device' &&
      selectedDeviceCode === dev.deviceCode &&
      !selectedPackCode;
    return (
      <button
        key={dev.deviceCode}
        type="button"
        onClick={() => onSelectDevice(dev.deviceCode)}
        className={`w-full flex items-center justify-between gap-2 pr-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${indentClass} ${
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
            <div
              className={`font-mono text-[11px] font-bold truncate ${
                isSel ? 'text-white' : 'text-slate-900'
              }`}
            >
              {dev.deviceCode}
            </div>
            <div
              className={`text-[10px] truncate ${
                isSel ? 'text-blue-100' : 'text-slate-500'
              }`}
            >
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

  const filteredCommonPcs = stationCommonPcs.filter(matchesDevice);
  const showCommonGroup =
    !kw ||
    matchesDevice(transformer) ||
    matchesDevice(ems) ||
    matchesDevice(hvac) ||
    filteredCommonPcs.length > 0;

  return (
    <aside className="w-full lg:w-76 xl:w-84 shrink-0 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden lg:sticky lg:top-4 flex flex-col">
      {/* Tree Header & Search */}
      <div className="p-3 border-b border-slate-200 bg-slate-50/80 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>设备资产目录树</span>
          </span>
          <span className="text-[10px] font-mono text-slate-500">
            {subArrayTree.length}子阵 · {subArrayTree.reduce((a, b) => a + b.essList.length, 0)}ESS
          </span>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索子阵 / ESS / 簇 / PACK..."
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

      {/* Scrollable 5-Level Asset Tree */}
      <div className="p-2 space-y-0.5 text-xs max-h-[700px] overflow-y-auto">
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
              <Building2
                className={`w-4 h-4 shrink-0 ${
                  selectedScope === 'site' ? 'text-white' : 'text-blue-600'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs truncate">整站可用度</div>
                <div
                  className={`text-[10px] font-mono truncate ${
                    selectedScope === 'site' ? 'text-blue-100' : 'text-slate-500'
                  }`}
                >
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

        {(expanded.__site__ || Boolean(kw)) && (
          <div className="space-y-1 pt-0.5">
            {/* Level 1A: Station-level Common Equipment */}
            {showCommonGroup && (
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleKey('__common__')}
                  className="w-full flex items-center justify-between gap-1.5 pl-4 pr-2.5 py-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                    {expanded.__common__ || kw ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <Server className="w-3.5 h-3.5 text-indigo-500" />
                    <span>站级公共设备</span>
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {3 + stationCommonPcs.length}
                  </span>
                </button>
                {(expanded.__common__ || Boolean(kw)) && (
                  <div className="space-y-0.5">
                    {matchesDevice(transformer) && renderDeviceRow(transformer, Zap, 'pl-8')}
                    {matchesDevice(ems) && renderDeviceRow(ems, Server, 'pl-8')}
                    {filteredCommonPcs.length > 0 && (
                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => toggleKey('__pcs__')}
                          className="w-full flex items-center justify-between gap-1.5 pl-7 pr-2.5 py-1 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                            {expanded.__pcs__ || kw ? (
                              <ChevronDown className="w-3 h-3 text-slate-400" />
                            ) : (
                              <ChevronRight className="w-3 h-3 text-slate-400" />
                            )}
                            <Cpu className="w-3 h-3 text-blue-500" />
                            <span>变流系统 (PCS)</span>
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {filteredCommonPcs.length}
                          </span>
                        </button>
                        {(expanded.__pcs__ || Boolean(kw)) && (
                          <div className="space-y-0.5">
                            {filteredCommonPcs.map(pcs => renderDeviceRow(pcs, Zap, 'pl-11'))}
                          </div>
                        )}
                      </div>
                    )}
                    {matchesDevice(hvac) && renderDeviceRow(hvac, Wind, 'pl-8')}
                  </div>
                )}
              </div>
            )}

            {/* Level 1B: 2 Sub-arrays → 4 ESS Containers each → BMS Clusters → 8 PACKs */}
            {subArrayTree.map(arr => {
              const arrMatchesKw =
                !kw ||
                arr.subArrayCode.toLowerCase().includes(kw) ||
                arr.subArrayName.toLowerCase().includes(kw);

              const filteredEssList = arr.essList.filter(ess => {
                if (arrMatchesKw) return true;
                if (
                  ess.essCode.toLowerCase().includes(kw) ||
                  ess.essName.toLowerCase().includes(kw)
                ) {
                  return true;
                }
                return ess.clusters.some(c => {
                  if (matchesDevice(c)) return true;
                  const packs = c.packs || generatePacksForCluster(c, ess.essCode);
                  return packs.some(matchesPack);
                });
              });

              const filteredArrPcs = arr.pcsList.filter(p =>
                arrMatchesKw
                  ? true
                  : matchesDevice(p) ||
                    (p.pairedClusterCode ? p.pairedClusterCode.toLowerCase().includes(kw) : false)
              );

              if (filteredEssList.length === 0 && filteredArrPcs.length === 0) return null;
              const isArrOpen = Boolean(expanded[arr.subArrayCode] || kw);
              const isArrPcsOpen = Boolean(expanded[`__pcs__${arr.subArrayCode}`] || kw);
              const isArrSelected =
                selectedScope === 'subarray' && selectedSubArrayCode === arr.subArrayCode;

              return (
                <div key={arr.subArrayCode} className="space-y-0.5 pt-0.5">
                  {/* Sub-array Row (ARR-01 / ARR-02) */}
                  <div className="flex items-center gap-0.5 pl-2">
                    <button
                      type="button"
                      onClick={() => toggleKey(arr.subArrayCode)}
                      className="p-1 rounded hover:bg-slate-100 text-slate-400 cursor-pointer shrink-0"
                      aria-label={`展开或收起 ${arr.subArrayName}`}
                    >
                      {isArrOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExpanded(prev => ({ ...prev, [arr.subArrayCode]: true }));
                        onSelectSubArray?.(arr.subArrayCode);
                        onFocusSubArray?.(arr.subArrayCode);
                      }}
                      className={`flex-1 flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors min-w-0 ${
                        isArrSelected
                          ? 'bg-blue-600 text-white font-bold'
                          : arr.worstStatus === 'FAULT'
                          ? 'bg-red-50/70 text-red-900 hover:bg-red-100/70'
                          : 'text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 font-bold text-[11px] min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isArrSelected ? 'bg-white' : STATUS_DOT[arr.worstStatus]
                          }`}
                        />
                        <span
                          className={`font-mono shrink-0 ${
                            isArrSelected ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {arr.subArrayCode}
                        </span>
                        <span className="truncate">{arr.subArrayName}</span>
                      </span>
                      <span className="text-[10px] font-mono shrink-0 flex items-center gap-1">
                        <span className={isArrSelected ? 'text-blue-100' : 'text-slate-400'}>
                          {arr.essList.length}ESS·{arr.pcsList.length}P
                        </span>
                        {arr.faultPacks + arr.pcsFaultCount > 0 ? (
                          <span
                            className={`font-bold ${
                              isArrSelected ? 'text-white' : 'text-red-600'
                            }`}
                          >
                            {arr.faultPacks + arr.pcsFaultCount}故障
                          </span>
                        ) : arr.warnPacks + arr.pcsWarnCount > 0 ? (
                          <span
                            className={`font-bold ${
                              isArrSelected ? 'text-white' : 'text-amber-600'
                            }`}
                          >
                            {arr.warnPacks + arr.pcsWarnCount}预警
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </div>

                  {/* Sub-array Children: PCS Inverters (2:1) + 4 ESS Containers */}
                  {isArrOpen && (
                    <div className="space-y-0.5 pl-3">
                      {filteredArrPcs.length > 0 && (
                        <div className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => toggleKey(`__pcs__${arr.subArrayCode}`)}
                            className="w-full flex items-center justify-between gap-1.5 pl-3 pr-2.5 py-1.5 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 font-semibold text-[11px] min-w-0">
                              {isArrPcsOpen ? (
                                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                              )}
                              <Cpu className="w-3 h-3 text-blue-600 shrink-0" />
                              <span className="truncate">变流系统 (PCS · 2:1)</span>
                            </span>
                            <span className="font-mono text-[10px] shrink-0 flex items-center gap-1">
                              {arr.pcsFaultCount > 0 && (
                                <span className="text-red-600 font-bold">
                                  {arr.pcsFaultCount}故障
                                </span>
                              )}
                              <span className="text-slate-400">{filteredArrPcs.length}台</span>
                            </span>
                          </button>
                          {isArrPcsOpen && (
                            <div className="space-y-0.5 pl-2">
                              {filteredArrPcs.map(pcs => renderDeviceRow(pcs, Zap, 'pl-6'))}
                            </div>
                          )}
                        </div>
                      )}
                      {filteredEssList.map(ess => {
                        const essMatchesKw =
                          arrMatchesKw ||
                          ess.essCode.toLowerCase().includes(kw) ||
                          ess.essName.toLowerCase().includes(kw);

                        const visibleClusters = essMatchesKw
                          ? ess.clusters
                          : ess.clusters.filter(c => {
                              if (matchesDevice(c)) return true;
                              const packs = c.packs || generatePacksForCluster(c, ess.essCode);
                              return packs.some(matchesPack);
                            });

                        const isEssOpen = Boolean(expanded[ess.essCode] || kw);
                        const isEssSelected =
                          selectedScope === 'ess' && selectedEssCode === ess.essCode;

                        return (
                          <div key={ess.essCode} className="space-y-0.5">
                            <div className="flex items-center gap-0.5 pl-2">
                              <button
                                type="button"
                                onClick={() => toggleKey(ess.essCode)}
                                className="p-1 rounded hover:bg-slate-100 text-slate-400 cursor-pointer shrink-0"
                                aria-label={`展开或收起 ${ess.essCode}`}
                              >
                                {isEssOpen ? (
                                  <ChevronDown className="w-3 h-3" />
                                ) : (
                                  <ChevronRight className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExpanded(prev => ({ ...prev, [ess.essCode]: true }));
                                  onSelectEss?.(ess.essCode);
                                  onFocusEss?.(ess.essCode);
                                }}
                                className={`flex-1 flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md cursor-pointer transition-colors min-w-0 ${
                                  isEssSelected
                                    ? 'bg-blue-600 text-white font-semibold'
                                    : ess.worstStatus === 'FAULT'
                                    ? 'bg-red-50/50 text-red-900 hover:bg-red-100/60'
                                    : 'text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 font-semibold text-[11px] min-w-0">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                      isEssSelected ? 'bg-white' : STATUS_DOT[ess.worstStatus]
                                    }`}
                                  />
                                  <Box
                                    className={`w-3 h-3 shrink-0 ${
                                      isEssSelected ? 'text-blue-100' : 'text-teal-600'
                                    }`}
                                  />
                                  <span
                                    className={`font-mono truncate ${
                                      isEssSelected ? 'text-white' : 'text-teal-900'
                                    }`}
                                  >
                                    {ess.essCode}
                                  </span>
                                </span>
                                <span
                                  className={`text-[10px] font-mono shrink-0 ${
                                    isEssSelected ? 'text-blue-100' : 'text-slate-400'
                                  }`}
                                >
                                  {ess.faultPacks > 0 ? (
                                    <span
                                      className={`font-bold ${
                                        isEssSelected ? 'text-white' : 'text-red-600'
                                      }`}
                                    >
                                      {ess.faultPacks}故障
                                    </span>
                                  ) : ess.warnPacks > 0 ? (
                                    <span
                                      className={`font-bold ${
                                        isEssSelected ? 'text-white' : 'text-amber-600'
                                      }`}
                                    >
                                      {ess.warnPacks}预警
                                    </span>
                                  ) : (
                                    `${ess.pcsCount}PCS·${ess.clusters.length}簇`
                                  )}
                                </span>
                              </button>
                            </div>

                            {/* BMS Clusters inside this ESS */}
                            {isEssOpen && (
                              <div className="space-y-0.5 pl-3">
                                {visibleClusters.map(rack => {
                                  const packs =
                                    rack.packs && rack.packs.length > 0
                                      ? rack.packs
                                      : generatePacksForCluster(rack, ess.essCode);
                                  const isClusterOpen = Boolean(expanded[rack.deviceCode] || kw);
                                  const isClusterSelected =
                                    selectedScope === 'device' &&
                                    selectedDeviceCode === rack.deviceCode &&
                                    !selectedPackCode;
                                  const visiblePacks =
                                    kw && !matchesDevice(rack) && !essMatchesKw
                                      ? packs.filter(matchesPack)
                                      : packs;
                                  const faultPackCount = packs.filter(
                                    p => p.status === 'FAULT'
                                  ).length;

                                  return (
                                    <div key={rack.deviceCode} className="space-y-0.5">
                                      <div className="flex items-center gap-0.5 pl-3">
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
                                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                                isClusterSelected
                                                  ? 'bg-white'
                                                  : STATUS_DOT[rack.periodStatus]
                                              }`}
                                            />
                                            <BatteryCharging
                                              className={`w-3.5 h-3.5 shrink-0 ${
                                                isClusterSelected
                                                  ? 'text-blue-100'
                                                  : 'text-teal-600'
                                              }`}
                                            />
                                            <div className="min-w-0">
                                              <div
                                                className={`font-mono text-[11px] font-bold truncate ${
                                                  isClusterSelected ? 'text-white' : 'text-slate-900'
                                                }`}
                                              >
                                                {rack.deviceCode}
                                              </div>
                                              <div
                                                className={`text-[10px] truncate ${
                                                  isClusterSelected
                                                    ? 'text-blue-100'
                                                    : 'text-slate-500'
                                                }`}
                                              >
                                                {packs.length} PACK
                                                {faultPackCount > 0 ? ` · ${faultPackCount}故障` : ''}
                                              </div>
                                            </div>
                                          </div>
                                          <span
                                            className={`text-[10px] font-mono tabular-nums font-bold shrink-0 ${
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

                                      {/* 8 PACK Leaf Nodes */}
                                      {isClusterOpen && (
                                        <div className="pl-10 pr-1 space-y-0.5">
                                          {visiblePacks.map(pack => {
                                            const shortCode =
                                              pack.packCode.split('-').pop() || pack.packCode;
                                            const isPackSel =
                                              selectedScope === 'device' &&
                                              selectedPackCode === pack.packCode;
                                            return (
                                              <button
                                                key={pack.id}
                                                type="button"
                                                onClick={() =>
                                                  onSelectPack(rack.deviceCode, pack.packCode)
                                                }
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
                                                      isPackSel
                                                        ? 'bg-white'
                                                        : STATUS_DOT[pack.status]
                                                    }`}
                                                  />
                                                  <span className="font-mono text-[11px] font-semibold">
                                                    {shortCode}
                                                  </span>
                                                  <span
                                                    className={`text-[10px] truncate ${
                                                      isPackSel
                                                        ? 'text-blue-100'
                                                        : 'text-slate-400'
                                                    }`}
                                                  >
                                                    {pack.statusLabel}
                                                  </span>
                                                </span>
                                                <span
                                                  className={`text-[10px] font-mono tabular-nums shrink-0 ${
                                                    isPackSel
                                                      ? 'text-blue-100'
                                                      : 'text-slate-500'
                                                  }`}
                                                >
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
    </aside>
  );
};
