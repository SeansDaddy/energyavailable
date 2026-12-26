import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Site } from '../../types';
import { PeriodDeviceStatus } from '../../utils/equipmentAndAlarmsGenerator';
import { createProceduralTextures } from './topology3dTextures';
import {
  EquipmentRig,
  EnergyPulse,
  BusConduit,
  STATUS_PALETTE,
  applyRigStatus,
  buildPccGantry,
  buildTransformerRig,
  buildEmsRig,
  buildPcsRig,
  buildBmsRackRig,
  buildHvacRig,
  buildEssContainerShell,
  buildConduit
} from './topology3dModels';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  Maximize2,
  Moon,
  RotateCcw,
  Sun,
  Tag,
  Zap
} from 'lucide-react';

export interface TwinFocusRequest {
  type: 'subarray' | 'ess';
  code: string;
  ts: number;
}

interface EquipmentTopology3DProps {
  site: Site;
  transformer: PeriodDeviceStatus;
  ems: PeriodDeviceStatus;
  hvac: PeriodDeviceStatus;
  pcsList: PeriodDeviceStatus[];
  bmsRacks: PeriodDeviceStatus[];
  statusFilter: string;
  inspectedCode: string | null;
  onSelectDevice: (code: string) => void;
  selectedPackCode?: string | null;
  onSelectPack?: (clusterCode: string, packCode: string) => void;
  focusRequest?: TwinFocusRequest | null;
}

type CameraPreset = 'overview' | 'top' | 'arr1' | 'arr2' | 'fault';
type SceneTheme = 'light' | 'dark';

interface LabelEntry {
  deviceCode: string;
  deviceName: string;
  deviceType: PeriodDeviceStatus['deviceType'];
  status: PeriodDeviceStatus['periodStatus'];
  statusLabel: string;
  alarmCount: number;
  interruptionMins: number;
  ecoMins: number;
  packCount?: number;
  faultPackSuffix?: string;
  anchor: THREE.Vector3;
}

interface EssLabelEntry {
  essCode: string;
  essName: string;
  subArrayCode: string;
  clusterCount: number;
  pcsCount: number;
  totalPacks: number;
  faultPacks: number;
  warnPacks: number;
  worstStatus: PeriodDeviceStatus['periodStatus'];
  anchor: THREE.Vector3;
}

interface SubArrayLabelEntry {
  subArrayCode: string;
  subArrayName: string;
  essCount: number;
  clusterCount: number;
  pcsCount: number;
  totalPacks: number;
  faultPacks: number;
  warnPacks: number;
  worstStatus: PeriodDeviceStatus['periodStatus'];
  anchor: THREE.Vector3;
}

interface EssSceneGroup {
  essCode: string;
  essName: string;
  subArrayCode: string;
  subArrayName: string;
  clusters: PeriodDeviceStatus[];
  pcsUnits: PeriodDeviceStatus[];
  crownMat: THREE.MeshStandardMaterial;
  focusTarget: THREE.Vector3;
  focusOffset: THREE.Vector3;
  labelAnchor: THREE.Vector3;
}

interface SubArraySceneGroup {
  subArrayCode: string;
  subArrayName: string;
  essCodes: string[];
  focusTarget: THREE.Vector3;
  focusOffset: THREE.Vector3;
  labelAnchor: THREE.Vector3;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

const STATUS_RANK: Record<PeriodDeviceStatus['periodStatus'], number> = {
  NORMAL: 0,
  MAINTENANCE: 1,
  ECO_STANDBY: 2,
  WARNING: 3,
  FAULT: 4
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const EquipmentTopology3D: React.FC<EquipmentTopology3DProps> = ({
  site,
  transformer,
  ems,
  hvac,
  pcsList,
  bmsRacks,
  statusFilter,
  inspectedCode,
  onSelectDevice,
  selectedPackCode = null,
  onSelectPack,
  focusRequest = null
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const essLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const arrLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [webglError, setWebglError] = useState<string | null>(null);
  const [theme, setTheme] = useState<SceneTheme>('light');
  const [showLabels, setShowLabels] = useState(true);
  const [showEnergyFlow, setShowEnergyFlow] = useState(true);
  const [explodePacks, setExplodePacks] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [hoveredPackCode, setHoveredPackCode] = useState<string | null>(null);

  const allDevices = useMemo(
    () => [transformer, ems, ...pcsList, hvac, ...bmsRacks],
    [transformer, ems, pcsList, hvac, bmsRacks]
  );

  const faultDevices = useMemo(
    () => allDevices.filter(d => d.periodStatus === 'FAULT'),
    [allDevices]
  );

  const warningDevices = useMemo(
    () => allDevices.filter(d => d.periodStatus === 'WARNING'),
    [allDevices]
  );

  // Detect whether we have the full 2 Sub-arrays × 4 ESS hierarchy
  const subArrayGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        subArrayCode: string;
        subArrayName: string;
        essMap: Map<string, { essCode: string; essName: string; clusters: PeriodDeviceStatus[] }>;
      }
    >();

    bmsRacks.forEach(rack => {
      const arrCode = rack.subArrayCode || 'ARR-01';
      const arrName = rack.subArrayName || '1# 子阵';
      const essCode = rack.essCode || 'ESS-BOX-01';
      const essName = rack.essName || '1# 储能预制舱';

      if (!map.has(arrCode)) {
        map.set(arrCode, {
          subArrayCode: arrCode,
          subArrayName: arrName,
          essMap: new Map()
        });
      }
      const arr = map.get(arrCode)!;
      if (!arr.essMap.has(essCode)) {
        arr.essMap.set(essCode, {
          essCode,
          essName,
          clusters: []
        });
      }
      arr.essMap.get(essCode)!.clusters.push(rack);
    });

    return Array.from(map.values()).map(arr => ({
      subArrayCode: arr.subArrayCode,
      subArrayName: arr.subArrayName,
      essList: Array.from(arr.essMap.values())
    }));
  }, [bmsRacks]);

  const hasMultiSubArrays = subArrayGroups.length >= 2;
  const totalEssCount = useMemo(
    () => subArrayGroups.reduce((acc, arr) => acc + arr.essList.length, 0),
    [subArrayGroups]
  );

  const sceneKey = useMemo(
    () =>
      [
        site.id,
        transformer.deviceCode,
        ems.deviceCode,
        hvac.deviceCode,
        pcsList.map(p => p.deviceCode).join(','),
        bmsRacks.map(b => `${b.subArrayCode || ''}:${b.essCode || ''}:${b.deviceCode}`).join(',')
      ].join('|'),
    [site.id, transformer.deviceCode, ems.deviceCode, hvac.deviceCode, pcsList, bmsRacks]
  );

  // Refs to keep latest reactive state inside WebGL effect without tearing down the canvas
  const onSelectRef = useRef(onSelectDevice);
  onSelectRef.current = onSelectDevice;

  const onSelectPackRef = useRef(onSelectPack);
  onSelectPackRef.current = onSelectPack;

  const selectedPackCodeRef = useRef(selectedPackCode);
  selectedPackCodeRef.current = selectedPackCode;

  const explodePacksRef = useRef(explodePacks);
  explodePacksRef.current = explodePacks;

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  const showEnergyFlowRef = useRef(showEnergyFlow);
  showEnergyFlowRef.current = showEnergyFlow;

  const themeRef = useRef(theme);
  themeRef.current = theme;

  const statusFilterRef = useRef(statusFilter);
  statusFilterRef.current = statusFilter;

  const inspectedCodeRef = useRef(inspectedCode);
  inspectedCodeRef.current = inspectedCode;

  const allDevicesRef = useRef(allDevices);
  allDevicesRef.current = allDevices;

  const apiRef = useRef<{
    applyStatusAndTheme: () => void;
    flyToPreset: (preset: CameraPreset) => void;
    flyToDevice: (code: string) => void;
    flyToEss: (essCode: string) => void;
    flyToSubArray: (subArrayCode: string) => void;
    setFlowVisible: (visible: boolean) => void;
    updateLabelsVisibility: () => void;
  } | null>(null);

  const [labelEntries, setLabelEntries] = useState<LabelEntry[]>([]);
  const [essLabelEntries, setEssLabelEntries] = useState<EssLabelEntry[]>([]);
  const [subArrayLabelEntries, setSubArrayLabelEntries] = useState<SubArrayLabelEntry[]>([]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglError('当前浏览器环境暂不支持 WebGL 3D 渲染，请切换至 2D 电气拓扑图查看。');
      return;
    }

    setWebglError(null);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 420);
    renderer.setSize(width, height);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D 渲染上下文已中断，正在等待恢复或请切换至 2D 视图。');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Scene & Studio Environment
    const scene = new THREE.Scene();
    const initialBg = themeRef.current === 'dark' ? 0x0f172a : 0xeef2f7;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, hasMultiSubArrays ? 48 : 38, hasMultiSubArrays ? 128 : 94);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 220);
    if (hasMultiSubArrays) {
      camera.position.set(20, 19.5, 29.5);
    } else {
      camera.position.set(17, 15.5, 22);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.0, hasMultiSubArrays ? 1.8 : 1.2);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.2;
    controls.maxDistance = hasMultiSubArrays ? 78 : 56;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.update();

    let transitionActive = false;
    const cancelTransition = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    // Studio 3-Point Lighting Rig (1 shadow caster)
    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x94a3b8, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.65);
    keyLight.position.set(18, 28, 18);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 85;
    const d = hasMultiSubArrays ? 26 : 18;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.72);
    rimLight.position.set(-20, 14, -20);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);

    // Extended horizon ground plane
    const groundMat = new THREE.MeshStandardMaterial({
      color: themeRef.current === 'dark' ? 0x162032 : 0xe4eaf2,
      roughness: 0.94,
      metalness: 0.04
    });
    const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = -0.08;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    const gridHelper = new THREE.GridHelper(
      hasMultiSubArrays ? 110 : 76,
      hasMultiSubArrays ? 55 : 38,
      themeRef.current === 'dark' ? 0x334155 : 0xb8c5d6,
      themeRef.current === 'dark' ? 0x1e293b : 0xcfd9e5
    );
    gridHelper.position.y = -0.05;
    scene.add(gridHelper);

    // Main Concrete Station Apron Pad
    const padW = hasMultiSubArrays ? 40.5 : 27.5;
    const padD = hasMultiSubArrays ? 27.5 : 20.5;
    const padCenterZ = hasMultiSubArrays ? 0.6 : 1.0;

    const stationPadMat = new THREE.MeshStandardMaterial({
      map: textures.concreteAlbedo,
      roughnessMap: textures.concreteRoughness,
      color: themeRef.current === 'dark' ? 0x334155 : 0xffffff,
      roughness: 0.88,
      metalness: 0.06
    });
    const stationPad = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.16, padD), stationPadMat);
    stationPad.position.set(0, -0.08, padCenterZ);
    stationPad.receiveShadow = true;
    scene.add(stationPad);

    const apronBorder = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(padW + 0.04, 0.18, padD + 0.04)),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 })
    );
    apronBorder.position.set(0, -0.07, padCenterZ);
    scene.add(apronBorder);

    const addZoneOutline = (x: number, z: number, w: number, depth: number, color: number, opacity = 0.08) => {
      const geo = new THREE.PlaneGeometry(w, depth);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const zone = new THREE.Mesh(geo, mat);
      zone.position.set(x, 0.012, z);
      scene.add(zone);

      // Subtle dashed/solid perimeter border for sub-array clarity
      const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.02, depth));
      const border = new THREE.LineSegments(
        borderGeo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.48 })
      );
      border.position.set(x, 0.02, z);
      scene.add(border);
    };

    // -----------------------------------------------------------------------
    // Build Equipment Rigs
    // -----------------------------------------------------------------------
    const rigs: EquipmentRig[] = [];
    const rigMap = new Map<string, EquipmentRig>();
    const essSceneGroups: EssSceneGroup[] = [];
    const essMap = new Map<string, EssSceneGroup>();
    const subArraySceneGroups: SubArraySceneGroup[] = [];
    const subArrayMap = new Map<string, SubArraySceneGroup>();
    const clickableBoxes: THREE.Mesh[] = [];
    const conduits: BusConduit[] = [];
    const pulses: EnergyPulse[] = [];

    const registerConduit = (
      pts: THREE.Vector3[],
      radius: number,
      color: number,
      linked: string[],
      addPulse = true,
      speed = 0.24
    ) => {
      const built = buildConduit(pts, radius, color, linked, addPulse, speed);
      conduits.push(built.conduit);
      scene.add(built.conduit.mesh);
      built.pulses.forEach(p => {
        pulses.push(p);
        scene.add(p.mesh);
      });
    };

    if (hasMultiSubArrays) {
      // =====================================================================
      // 2 SUB-ARRAYS × 4 ESS CONTAINERS UTILITY-SCALE BESS SITE LAYOUT
      // =====================================================================
      addZoneOutline(0, -8.8, 34.0, 5.2, 0x6366f1, 0.07); // HV & EMS Utility Zone

      const pccPos = new THREE.Vector3(-12.6, 0, -8.8);
      const pccGantry = buildPccGantry(textures);
      pccGantry.position.copy(pccPos);
      scene.add(pccGantry);

      const trPos = new THREE.Vector3(0, 0, -8.8);
      const trRig = buildTransformerRig(transformer, textures, trPos);
      rigs.push(trRig);
      rigMap.set(trRig.deviceCode, trRig);
      scene.add(trRig.group);

      const emsPos = new THREE.Vector3(12.6, 0, -8.8);
      const emsRig = buildEmsRig(ems, textures, emsPos);
      rigs.push(emsRig);
      rigMap.set(emsRig.deviceCode, emsRig);
      scene.add(emsRig.group);

      // Build a lookup of PCS units grouped by ESS (2:1 PCS-to-Cluster ratio → 4 PCS per ESS / 16 per Sub-array)
      const pcsByEss = new Map<string, PeriodDeviceStatus[]>();
      pcsList.forEach(p => {
        const key = p.essCode || '__unassigned__';
        if (!pcsByEss.has(key)) pcsByEss.set(key, []);
        pcsByEss.get(key)!.push(p);
      });

      // Central Liquid-Cooling HVAC Chiller serving both sub-arrays
      const hvacPos = new THREE.Vector3(0, 0, 5.2);
      const hvacRig = buildHvacRig(hvac, textures, hvacPos);
      rigs.push(hvacRig);
      rigMap.set(hvacRig.deviceCode, hvacRig);
      scene.add(hvacRig.group);

      // AC Collector Spine connecting Transformer → left & right Sub-array PCS wings
      const acBusZ = -4.2;
      registerConduit(
        [new THREE.Vector3(-14.2, 0.35, acBusZ), new THREE.Vector3(14.2, 0.35, acBusZ)],
        0.14,
        0x4f46e5,
        [transformer.deviceCode],
        false
      );
      registerConduit(
        [new THREE.Vector3(trPos.x, 0.9, trPos.z + 1.15), new THREE.Vector3(trPos.x, 0.35, acBusZ + 0.08)],
        0.11,
        0x4f46e5,
        [transformer.deviceCode],
        true,
        0.3
      );

      // 35kV Overhead feeders PCC → Transformer
      [-0.72, 0, 0.72].forEach(offset => {
        registerConduit(
          [
            new THREE.Vector3(pccPos.x + 0.4, 3.65, pccPos.z + offset * 0.8),
            new THREE.Vector3((pccPos.x + trPos.x) / 2, 3.1, pccPos.z + offset * 0.5),
            new THREE.Vector3(trPos.x + offset, 3.42, trPos.z + 0.25)
          ],
          0.048,
          0x7c3aed,
          [transformer.deviceCode],
          offset === 0,
          0.28
        );
      });

      // EMS Fiber Optic Control Trench
      registerConduit(
        [
          new THREE.Vector3(emsPos.x, 0.14, emsPos.z + 0.85),
          new THREE.Vector3(emsPos.x, 0.14, acBusZ - 0.75),
          new THREE.Vector3(trPos.x + 1.5, 0.14, acBusZ - 0.75),
          new THREE.Vector3(trPos.x + 1.1, 0.14, trPos.z + 1.1)
        ],
        0.042,
        0x06b6d4,
        [ems.deviceCode],
        true,
        0.34
      );

      // Build each Sub-array Wing (Left: ARR-01, Right: ARR-02) with 2×2 grid of 4 ESS Containers
      subArrayGroups.slice(0, 2).forEach((arr, arrIdx) => {
        const wingCenterX = arrIdx === 0 ? -10.2 : 10.2;
        const wingCenterZ = 5.4;
        const wingAccent = arrIdx === 0 ? 0x0d9488 : 0x2563eb;
        addZoneOutline(wingCenterX, wingCenterZ, 16.0, 14.0, wingAccent, 0.065);

        const essCodesInWing: string[] = [];
        const essW = 5.6;
        const essD = 3.4;
        const colOffsets = [-3.85, 3.85];
        const rowZs = [1.8, 8.8];

        // Sub-array main AC collector spine along the center aisle of the wing
        const acSpineX = wingCenterX;
        registerConduit(
          [
            new THREE.Vector3(acSpineX, 0.35, acBusZ),
            new THREE.Vector3(acSpineX, 0.35, rowZs[1] - essD / 2 - 1.15)
          ],
          0.115,
          0x4f46e5,
          [transformer.deviceCode, ...arr.essList.flatMap(e => (pcsByEss.get(e.essCode) || []).map(p => p.deviceCode))],
          true,
          0.25
        );

        // Coolant branch pipe from central HVAC to this sub-array wing
        const branchSideX = arrIdx === 0 ? wingCenterX + 7.2 : wingCenterX - 7.2;
        registerConduit(
          [
            new THREE.Vector3(hvacPos.x + (arrIdx === 0 ? -1.35 : 1.35), 0.72, hvacPos.z),
            new THREE.Vector3(branchSideX, 0.35, hvacPos.z),
            new THREE.Vector3(wingCenterX, 0.25, wingCenterZ)
          ],
          0.075,
          0x0284c7,
          [hvac.deviceCode],
          true,
          0.2
        );

        arr.essList.slice(0, 4).forEach((ess, essIdx) => {
          const col = essIdx % 2;
          const row = Math.floor(essIdx / 2);
          const ex = wingCenterX + colOffsets[col];
          const ez = rowZs[row];
          const essCenter = new THREE.Vector3(ex, 0, ez);

          const shell = buildEssContainerShell(essCenter, essW, essD, textures, ess.essCode);
          scene.add(shell.group);

          // Place 2:1 PCS Inverter Bank directly along the north/rear edge of this ESS (4 PCS per ESS)
          const essPcsUnits = pcsByEss.get(ess.essCode) || [];
          const pcsRowZ = ez - essD / 2 - 1.15;
          const pCount = essPcsUnits.length;
          if (pCount > 0) {
            const pSpan = essW - 1.45;
            const pSpacing = pCount > 1 ? pSpan / (pCount - 1) : 0;
            const pStartX = ex - ((pCount - 1) * pSpacing) / 2;

            // AC lateral branch connecting wing spine → this ESS's PCS bank
            registerConduit(
              [
                new THREE.Vector3(acSpineX, 0.35, pcsRowZ),
                new THREE.Vector3(ex, 0.35, pcsRowZ)
              ],
              0.072,
              0x4f46e5,
              essPcsUnits.map(p => p.deviceCode),
              false
            );

            essPcsUnits.forEach((pcs, pIdx) => {
              const px = pStartX + pIdx * pSpacing;
              const rig = buildPcsRig(pcs, textures, new THREE.Vector3(px, 0, pcsRowZ));
              rig.group.scale.set(0.42, 0.56, 0.44);
              rig.focusTarget.set(px, 0.9, pcsRowZ);
              rig.focusOffset.set(0.6, 2.2, 4.4);
              rig.labelAnchor.set(px, 2.15, pcsRowZ);
              rigs.push(rig);
              rigMap.set(rig.deviceCode, rig);
              scene.add(rig.group);

              // Short DC jumper from ESS rear wall → paired PCS cabinet
              registerConduit(
                [
                  new THREE.Vector3(px, 0.42, ez - essD / 2),
                  new THREE.Vector3(px, 0.42, pcsRowZ + 0.42)
                ],
                0.044,
                0x0d9488,
                [pcs.deviceCode, ...(pcs.pairedClusterCode ? [pcs.pairedClusterCode] : [])],
                false
              );
            });
          }

          // Place BMS cluster racks side-by-side inside this cutaway ESS container
          const cCount = ess.clusters.length;
          const cSpacing = cCount > 1 ? Math.min(2.46, (essW - 1.2) / (cCount - 1)) : 0;
          const cStartX = ex - ((cCount - 1) * cSpacing) / 2;

          ess.clusters.forEach((rack, cIdx) => {
            const pos = new THREE.Vector3(cStartX + cIdx * cSpacing, 0.16, ez - 0.12);
            const rig = buildBmsRackRig(rack, textures, pos);
            rigs.push(rig);
            rigMap.set(rig.deviceCode, rig);
            scene.add(rig.group);
          });

          const essGroupObj: EssSceneGroup = {
            essCode: ess.essCode,
            essName: ess.essName,
            subArrayCode: arr.subArrayCode,
            subArrayName: arr.subArrayName,
            clusters: ess.clusters,
            pcsUnits: essPcsUnits,
            crownMat: shell.crownMat,
            focusTarget: new THREE.Vector3(ex, 1.35, ez - 0.45),
            focusOffset: new THREE.Vector3(col === 0 ? -1.4 : 1.4, 4.0, 9.2),
            labelAnchor: shell.labelAnchor.clone()
          };
          essSceneGroups.push(essGroupObj);
          essMap.set(ess.essCode, essGroupObj);
          essCodesInWing.push(ess.essCode);
        });

        const arrGroupObj: SubArraySceneGroup = {
          subArrayCode: arr.subArrayCode,
          subArrayName: arr.subArrayName,
          essCodes: essCodesInWing,
          focusTarget: new THREE.Vector3(wingCenterX, 1.2, wingCenterZ),
          focusOffset: new THREE.Vector3(arrIdx === 0 ? -3.0 : 3.0, 11.5, 16.5),
          labelAnchor: new THREE.Vector3(wingCenterX, 5.2, -1.0)
        };
        subArraySceneGroups.push(arrGroupObj);
        subArrayMap.set(arr.subArrayCode, arrGroupObj);
      });
    } else {
      // Fallback single-ESS layout for legacy callers passing ungrouped clusters
      addZoneOutline(0, -5.6, 24.0, 5.4, 0x6366f1);
      addZoneOutline(0, 0.9, 17.5, 4.8, 0x3b82f6);
      addZoneOutline(0, 6.8, 21.0, 5.2, 0x0d9488);

      const pccGantry = buildPccGantry(textures);
      pccGantry.position.set(-8.2, 0, -5.6);
      scene.add(pccGantry);

      const trRig = buildTransformerRig(transformer, textures, new THREE.Vector3(-0.2, 0, -5.6));
      rigs.push(trRig);
      rigMap.set(trRig.deviceCode, trRig);
      scene.add(trRig.group);

      const emsRig = buildEmsRig(ems, textures, new THREE.Vector3(8.2, 0, -5.6));
      rigs.push(emsRig);
      rigMap.set(emsRig.deviceCode, emsRig);
      scene.add(emsRig.group);

      const pcsCount = pcsList.length;
      const pcsSpacing = pcsCount > 2 ? Math.min(5.2, 16 / pcsCount) : 6.4;
      const pcsStartX = -((pcsCount - 1) * pcsSpacing) / 2;
      pcsList.forEach((pcs, idx) => {
        const rig = buildPcsRig(pcs, textures, new THREE.Vector3(pcsStartX + idx * pcsSpacing, 0, 0.8));
        rigs.push(rig);
        rigMap.set(rig.deviceCode, rig);
        scene.add(rig.group);
      });

      const bmsCount = bmsRacks.length;
      const bmsSpacing = 2.75;
      const cabinWidth = Math.max(12.2, bmsCount * bmsSpacing + 1.6);
      const cabinCenterX = -2.2;
      const cabinCenterZ = 6.9;
      const shell = buildEssContainerShell(new THREE.Vector3(cabinCenterX, 0, cabinCenterZ), cabinWidth, 3.9, textures, 'ESS-BOX-01');
      scene.add(shell.group);

      const bmsStartX = cabinCenterX - ((bmsCount - 1) * bmsSpacing) / 2;
      bmsRacks.forEach((rack, idx) => {
        const rig = buildBmsRackRig(rack, textures, new THREE.Vector3(bmsStartX + idx * bmsSpacing, 0.16, cabinCenterZ - 0.15));
        rigs.push(rig);
        rigMap.set(rig.deviceCode, rig);
        scene.add(rig.group);
      });

      const hvacRig = buildHvacRig(hvac, textures, new THREE.Vector3(cabinCenterX + cabinWidth / 2 + 2.9, 0, cabinCenterZ));
      rigs.push(hvacRig);
      rigMap.set(hvacRig.deviceCode, hvacRig);
      scene.add(hvacRig.group);

      const essGroupObj: EssSceneGroup = {
        essCode: bmsRacks[0]?.essCode || 'ESS-BOX-01',
        essName: bmsRacks[0]?.essName || '1# 储能预制舱',
        subArrayCode: 'ARR-01',
        subArrayName: '1# 子阵',
        clusters: bmsRacks,
        pcsUnits: pcsList,
        crownMat: shell.crownMat,
        focusTarget: new THREE.Vector3(cabinCenterX, 1.4, cabinCenterZ),
        focusOffset: new THREE.Vector3(4.5, 6.2, 11.2),
        labelAnchor: shell.labelAnchor.clone()
      };
      essSceneGroups.push(essGroupObj);
      essMap.set(essGroupObj.essCode, essGroupObj);
    }

    // Register clickable hitboxes (equipment + individual 3D PACK drawers) & fault point lights
    rigs.forEach(rig => {
      clickableBoxes.push(rig.hitBox);
      if (rig.packRigs) {
        rig.packRigs.forEach(pr => clickableBoxes.push(pr.hitBox));
      }
      if (rig.device.periodStatus === 'FAULT') {
        const pt = new THREE.PointLight(0xef4444, 0, 11, 1.8);
        pt.position.set(0, 3.6, 0.6);
        rig.group.add(pt);
        rig.faultPointLight = pt;
      }
    });

    // Populate React projected label entries once per layout build
    setLabelEntries(
      rigs.map(rig => {
        const packs = rig.device.packs || [];
        const faultPack = packs.find(p => p.status === 'FAULT');
        const shortFaultCode = faultPack ? faultPack.packCode.split('-').pop() : undefined;
        return {
          deviceCode: rig.deviceCode,
          deviceName: rig.device.deviceName,
          deviceType: rig.device.deviceType,
          status: rig.device.periodStatus,
          statusLabel: rig.device.periodStatusLabel,
          alarmCount: rig.device.alarmCountInPeriod,
          interruptionMins: rig.device.totalInterruptionMinutesInPeriod,
          ecoMins: rig.device.ecoOutageMinutesInPeriod || 0,
          packCount: rig.device.deviceType === 'BMS_CLUSTER' ? packs.length || 8 : undefined,
          faultPackSuffix: shortFaultCode ? `${shortFaultCode}故障` : undefined,
          anchor: rig.labelAnchor.clone()
        };
      })
    );

    const buildEssLabelMeta = (devByCode?: Map<string, PeriodDeviceStatus>): EssLabelEntry[] =>
      essSceneGroups.map(eg => {
        let totalPacks = 0;
        let faultPacks = 0;
        let warnPacks = 0;
        let worstStatus: PeriodDeviceStatus['periodStatus'] = 'NORMAL';
        eg.clusters.forEach(c => {
          const latest = devByCode?.get(c.deviceCode) || c;
          if (STATUS_RANK[latest.periodStatus] > STATUS_RANK[worstStatus]) {
            worstStatus = latest.periodStatus;
          }
          const packs = latest.packs || [];
          totalPacks += packs.length || 8;
          packs.forEach(p => {
            if (p.status === 'FAULT') faultPacks++;
            else if (p.status === 'WARNING') warnPacks++;
          });
        });
        eg.pcsUnits.forEach(p => {
          const latest = devByCode?.get(p.deviceCode) || p;
          if (STATUS_RANK[latest.periodStatus] > STATUS_RANK[worstStatus]) {
            worstStatus = latest.periodStatus;
          }
        });
        return {
          essCode: eg.essCode,
          essName: eg.essName,
          subArrayCode: eg.subArrayCode,
          clusterCount: eg.clusters.length,
          pcsCount: eg.pcsUnits.length,
          totalPacks,
          faultPacks,
          warnPacks,
          worstStatus,
          anchor: eg.labelAnchor.clone()
        };
      });

    const buildSubArrayLabelMeta = (essMeta: EssLabelEntry[]): SubArrayLabelEntry[] =>
      subArraySceneGroups.map(sg => {
        const members = essMeta.filter(e => sg.essCodes.includes(e.essCode));
        let worstStatus: PeriodDeviceStatus['periodStatus'] = 'NORMAL';
        let clusterCount = 0;
        let pcsCount = 0;
        let totalPacks = 0;
        let faultPacks = 0;
        let warnPacks = 0;
        members.forEach(m => {
          if (STATUS_RANK[m.worstStatus] > STATUS_RANK[worstStatus]) {
            worstStatus = m.worstStatus;
          }
          clusterCount += m.clusterCount;
          pcsCount += m.pcsCount;
          totalPacks += m.totalPacks;
          faultPacks += m.faultPacks;
          warnPacks += m.warnPacks;
        });
        return {
          subArrayCode: sg.subArrayCode,
          subArrayName: sg.subArrayName,
          essCount: members.length,
          clusterCount,
          pcsCount,
          totalPacks,
          faultPacks,
          warnPacks,
          worstStatus,
          anchor: sg.labelAnchor.clone()
        };
      });

    const initialEssMeta = buildEssLabelMeta();
    setEssLabelEntries(initialEssMeta);
    setSubArrayLabelEntries(buildSubArrayLabelMeta(initialEssMeta));

    const getPresetCoords = (preset: CameraPreset): { pos: THREE.Vector3; look: THREE.Vector3 } => {
      if (preset === 'top') {
        return {
          pos: new THREE.Vector3(0, hasMultiSubArrays ? 43 : 31, hasMultiSubArrays ? 3.5 : 3.2),
          look: new THREE.Vector3(0, 0, hasMultiSubArrays ? 1.8 : 1.2)
        };
      }
      if (preset === 'arr1') {
        const sg = subArrayMap.get('ARR-01');
        if (sg) {
          return {
            pos: sg.focusTarget.clone().add(sg.focusOffset),
            look: sg.focusTarget.clone()
          };
        }
      }
      if (preset === 'arr2') {
        const sg = subArrayMap.get('ARR-02');
        if (sg) {
          return {
            pos: sg.focusTarget.clone().add(sg.focusOffset),
            look: sg.focusTarget.clone()
          };
        }
      }
      if (preset === 'fault') {
        const faultRig = rigs.find(r => r.device.periodStatus === 'FAULT');
        if (faultRig) {
          return {
            pos: faultRig.focusTarget.clone().add(faultRig.focusOffset),
            look: faultRig.focusTarget.clone()
          };
        }
        const warnRig = rigs.find(r => r.device.periodStatus === 'WARNING');
        if (warnRig) {
          return {
            pos: warnRig.focusTarget.clone().add(warnRig.focusOffset),
            look: warnRig.focusTarget.clone()
          };
        }
      }
      return {
        pos: new THREE.Vector3(hasMultiSubArrays ? 20 : 16.5, hasMultiSubArrays ? 19.5 : 15, hasMultiSubArrays ? 29.5 : 22),
        look: new THREE.Vector3(0, 1.0, hasMultiSubArrays ? 1.8 : 1.2)
      };
    };

    const startCameraTransition = (pos: THREE.Vector3, look: THREE.Vector3) => {
      _targetPos.copy(pos);
      _targetLook.copy(look);
      transitionActive = true;
    };

    const isDeviceDimmed = (dev: PeriodDeviceStatus) => {
      const f = statusFilterRef.current;
      if (f === 'ALL') return false;
      if (f === 'ECO_STANDBY') {
        return dev.periodStatus !== 'ECO_STANDBY' && (dev.ecoOutageMinutesInPeriod || 0) === 0;
      }
      return dev.periodStatus !== f;
    };

    const applyStatusAndTheme = () => {
      const isDark = themeRef.current === 'dark';
      const bgHex = isDark ? 0x0f172a : 0xeef2f7;
      (scene.background as THREE.Color).setHex(bgHex);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.setHex(bgHex);
      }
      groundMat.color.setHex(isDark ? 0x131d2f : 0xe4eaf2);
      stationPadMat.color.setHex(isDark ? 0x3b495e : 0xffffff);
      hemiLight.color.setHex(isDark ? 0x94a3b8 : 0xf1f5f9);
      hemiLight.groundColor.setHex(isDark ? 0x1e293b : 0x94a3b8);
      hemiLight.intensity = isDark ? 0.78 : 1.05;
      keyLight.intensity = isDark ? 1.28 : 1.65;
      rimLight.intensity = isDark ? 1.0 : 0.72;

      const devByCode = new Map<string, PeriodDeviceStatus>(
        allDevicesRef.current.map(d => [d.deviceCode, d])
      );
      const faultCodes = new Set<string>();
      const warnCodes = new Set<string>();

      for (const rig of rigs) {
        const latest = devByCode.get(rig.deviceCode) || rig.device;
        rig.device = latest;
        if (latest.periodStatus === 'FAULT') faultCodes.add(rig.deviceCode);
        if (latest.periodStatus === 'WARNING') warnCodes.add(rig.deviceCode);

        const isSel = inspectedCodeRef.current === rig.deviceCode;
        const dimmed = isDeviceDimmed(latest);
        applyRigStatus(
          rig,
          latest.periodStatus,
          isSel,
          dimmed,
          selectedPackCodeRef.current,
          explodePacksRef.current
        );
      }

      // Roll up worst status onto each ESS container crown bar
      essSceneGroups.forEach(eg => {
        let worst: PeriodDeviceStatus['periodStatus'] = 'NORMAL';
        for (const c of eg.clusters) {
          const latest = devByCode.get(c.deviceCode) || c;
          if (STATUS_RANK[latest.periodStatus] > STATUS_RANK[worst]) {
            worst = latest.periodStatus;
          }
        }
        const pal = STATUS_PALETTE[worst] || STATUS_PALETTE.NORMAL;
        eg.crownMat.color.setHex(pal.hex);
        eg.crownMat.emissive.setHex(pal.emissive);
        eg.crownMat.emissiveIntensity =
          worst === 'FAULT' ? 1.85 : worst === 'WARNING' ? 1.1 : 0.6;
      });

      const essMeta = buildEssLabelMeta(devByCode);
      setEssLabelEntries(essMeta);
      setSubArrayLabelEntries(buildSubArrayLabelMeta(essMeta));

      // Dye conduits linked to faulted or warning devices
      conduits.forEach(c => {
        const hasFault = c.linkedDeviceCodes.some(code => faultCodes.has(code));
        const hasWarn = c.linkedDeviceCodes.some(code => warnCodes.has(code));
        if (hasFault) {
          c.material.color.setHex(0xef4444);
          c.material.emissive.setHex(0xdc2626);
          c.material.emissiveIntensity = 0.72;
        } else if (hasWarn) {
          c.material.color.setHex(0xf59e0b);
          c.material.emissive.setHex(0xd97706);
          c.material.emissiveIntensity = 0.44;
        } else {
          c.material.color.setHex(c.baseColor);
          c.material.emissive.setHex(c.baseColor);
          c.material.emissiveIntensity = 0.22;
        }
      });

      pulses.forEach(p => {
        const hasFault = p.linkedDeviceCode ? faultCodes.has(p.linkedDeviceCode) : false;
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(
          hasFault ? 0xfecaca : 0xffffff
        );
      });
    };

    const updateProjectedLabels = () => {
      const visible = showLabelsRef.current;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const selCode = inspectedCodeRef.current;

      rigs.forEach(rig => {
        const el = labelRefs.current[rig.deviceCode];
        if (!el) return;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        // In 2-subarray mode, only reveal individual BMS cluster & PCS labels when zoomed in, selected, or fault/warning
        if (
          hasMultiSubArrays &&
          (rig.device.deviceType === 'BMS_CLUSTER' || rig.device.deviceType === 'PCS_INVERTER')
        ) {
          const distToCam = camera.position.distanceTo(rig.labelAnchor);
          const isImportant =
            selCode === rig.deviceCode ||
            rig.device.periodStatus === 'FAULT' ||
            rig.device.periodStatus === 'WARNING';
          const threshold = rig.device.deviceType === 'PCS_INVERTER' ? 16 : 19;
          if (!isImportant && distToCam > threshold) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }
        }

        _projVec.copy(rig.labelAnchor).project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const x = (_projVec.x * 0.5 + 0.5) * cw;
        const y = (-_projVec.y * 0.5 + 0.5) * ch;
        const inView = x >= 24 && x <= cw - 24 && y >= 24 && y <= ch - 24;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = inView ? (isDeviceDimmed(rig.device) ? '0.32' : '1') : '0';
        el.style.pointerEvents = inView ? 'auto' : 'none';
      });

      // Project ESS container labels
      essSceneGroups.forEach(eg => {
        const el = essLabelRefs.current[eg.essCode];
        if (!el) return;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        _projVec.copy(eg.labelAnchor).project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const ex = (_projVec.x * 0.5 + 0.5) * cw;
        const ey = (-_projVec.y * 0.5 + 0.5) * ch;
        const inView = ex >= 36 && ex <= cw - 36 && ey >= 24 && ey <= ch - 24;
        el.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = inView ? '1' : '0';
        el.style.pointerEvents = inView ? 'auto' : 'none';
      });

      // Project Sub-array header labels
      subArraySceneGroups.forEach(sg => {
        const el = arrLabelRefs.current[sg.subArrayCode];
        if (!el) return;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        _projVec.copy(sg.labelAnchor).project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const ax = (_projVec.x * 0.5 + 0.5) * cw;
        const ay = (-_projVec.y * 0.5 + 0.5) * ch;
        const inView = ax >= 48 && ax <= cw - 48 && ay >= 24 && ay <= ch - 24;
        el.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = inView ? '1' : '0';
        el.style.pointerEvents = inView ? 'auto' : 'none';
      });
    };

    applyStatusAndTheme();

    apiRef.current = {
      applyStatusAndTheme,
      flyToPreset: (preset: CameraPreset) => {
        const coords = getPresetCoords(preset);
        startCameraTransition(coords.pos, coords.look);
      },
      flyToDevice: (code: string) => {
        const rig = rigMap.get(code);
        if (rig) {
          startCameraTransition(
            rig.focusTarget.clone().add(rig.focusOffset),
            rig.focusTarget.clone()
          );
        }
      },
      flyToEss: (essCode: string) => {
        const eg = essMap.get(essCode);
        if (eg) {
          startCameraTransition(
            eg.focusTarget.clone().add(eg.focusOffset),
            eg.focusTarget.clone()
          );
        }
      },
      flyToSubArray: (subArrayCode: string) => {
        const sg = subArrayMap.get(subArrayCode);
        if (sg) {
          startCameraTransition(
            sg.focusTarget.clone().add(sg.focusOffset),
            sg.focusTarget.clone()
          );
        }
      },
      setFlowVisible: (visible: boolean) => {
        pulses.forEach(p => {
          p.mesh.visible = visible;
        });
      },
      updateLabelsVisibility: () => {
        updateProjectedLabels();
      }
    };

    // Raycasting on layer 1 hitboxes
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastMoveRaycast = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycast < 65) return;
      lastMoveRaycast = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableBoxes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        const code = ud.deviceCode as string;
        const packCode = (ud.packCode as string | undefined) || null;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredCode(prev => (prev === code ? prev : code));
        setHoveredPackCode(prev => (prev === packCode ? prev : packCode));
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredCode(prev => (prev === null ? prev : null));
        setHoveredPackCode(prev => (prev === null ? prev : null));
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableBoxes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        const code = ud.deviceCode as string;
        const packCode = ud.packCode as string | undefined;
        if (code && packCode && onSelectPackRef.current) {
          onSelectPackRef.current(code, packCode);
        } else if (code) {
          onSelectRef.current(code);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 280);
      const h = Math.max(Math.floor(entry.contentRect.height), 360);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (transitionActive) {
        const lambda = 6.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, lambda, dt);

        if (
          camera.position.distanceToSquared(_targetPos) < 0.01 &&
          controls.target.distanceToSquared(_targetLook) < 0.01
        ) {
          transitionActive = false;
        }
      }

      controls.update();

      rigs.forEach(rig => {
        const isFault = rig.device.periodStatus === 'FAULT';
        const isWarning = rig.device.periodStatus === 'WARNING';
        const dimmed = isDeviceDimmed(rig.device);

        const fanSpeed = isFault ? 0.35 : isWarning ? 2.4 : 4.2;
        rig.fanBlades.forEach(fan => {
          fan.rotation.y += dt * fanSpeed;
        });

        if (isFault && !dimmed) {
          const wave = (elapsed * 0.95) % 1;
          const scale = 0.85 + wave * 0.62;
          rig.faultHalo.scale.set(scale, scale, 1);
          rig.faultHaloMat.opacity = Math.max(0.12, (1 - wave) * 0.95);
          rig.faultBeamMat.opacity = 0.14 + Math.sin(elapsed * 4.2) * 0.07;
          rig.beaconMaterial.emissiveIntensity = 1.8 + Math.sin(elapsed * 5.2) * 0.9;
        } else if (isWarning && !dimmed) {
          rig.beaconMaterial.emissiveIntensity = 0.85 + Math.sin(elapsed * 2.8) * 0.35;
        }

        if (rig.packRigs && rig.packRigs.length > 0) {
          for (let i = 0; i < rig.packRigs.length; i++) {
            const pr = rig.packRigs[i];
            if (Math.abs(pr.group.position.z - pr.targetZ) > 0.002) {
              pr.group.position.z = THREE.MathUtils.damp(
                pr.group.position.z,
                pr.targetZ,
                8.5,
                dt
              );
            } else {
              pr.group.position.z = pr.targetZ;
            }
            if (pr.status === 'FAULT' && !dimmed) {
              pr.ledMat.emissiveIntensity = 1.9 + Math.sin(elapsed * 6.0 + pr.index) * 0.85;
            }
          }
        }
      });

      if (showEnergyFlowRef.current) {
        pulses.forEach(p => {
          p.mesh.visible = true;
          const t = (elapsed * p.speed + p.offset) % 1;
          p.curve.getPointAt(t, p.mesh.position);
        });
      }

      renderer.render(scene, camera);
      updateProjectedLabels();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse(obj => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach(mat => mat.dispose());
          } else if (m.material) {
            m.material.dispose();
          }
        }
      });

      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey]);

  useEffect(() => {
    apiRef.current?.applyStatusAndTheme();
    apiRef.current?.updateLabelsVisibility();
  }, [allDevices, statusFilter, inspectedCode, selectedPackCode, explodePacks, theme, showLabels]);

  useEffect(() => {
    apiRef.current?.setFlowVisible(showEnergyFlow);
  }, [showEnergyFlow]);

  useEffect(() => {
    if (inspectedCode) {
      apiRef.current?.flyToDevice(inspectedCode);
    }
  }, [inspectedCode]);

  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.type === 'ess') {
      apiRef.current?.flyToEss(focusRequest.code);
    } else if (focusRequest.type === 'subarray') {
      apiRef.current?.flyToSubArray(focusRequest.code);
    }
  }, [focusRequest]);

  const handlePreset = useCallback(
    (preset: CameraPreset) => {
      setActivePreset(preset);
      apiRef.current?.flyToPreset(preset);
      if (preset === 'fault' && faultDevices.length > 0) {
        onSelectRef.current(faultDevices[0].deviceCode);
      }
    },
    [faultDevices]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (webglError) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-8 text-center text-sm text-amber-900">
        <AlertTriangle className="w-8 h-8 mx-auto text-amber-600 mb-2" />
        <p className="font-bold">{webglError}</p>
      </div>
    );
  }

  const isDark = theme === 'dark';

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-[560px] rounded-xl border overflow-hidden select-none transition-colors ${
        isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-[#eef2f7]'
      }`}
    >
      {/* Dedicated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Semantic Projected 3D Labels Layer (Static Typography, No Pulsating Dots) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
        {/* Sub-array Zone Header Labels */}
        {subArrayLabelEntries.map(sa => (
          <button
            key={sa.subArrayCode}
            ref={el => {
              arrLabelRefs.current[sa.subArrayCode] = el;
            }}
            type="button"
            onClick={() => {
              setActivePreset(sa.subArrayCode === 'ARR-01' ? 'arr1' : 'arr2');
              apiRef.current?.flyToSubArray(sa.subArrayCode);
            }}
            className={`absolute top-0 left-0 px-3 py-1 rounded-md border text-[11px] leading-tight whitespace-nowrap transition-opacity shadow-sm cursor-pointer flex items-center gap-1.5 ${
              sa.worstStatus === 'FAULT'
                ? 'bg-red-700 text-white border-red-400 font-bold'
                : sa.worstStatus === 'WARNING'
                ? 'bg-amber-600 text-white border-amber-400 font-bold'
                : isDark
                ? 'bg-slate-800 text-teal-200 border-teal-500 font-bold'
                : 'bg-slate-900 text-white border-slate-700 font-bold'
            }`}
            style={{
              opacity: 0,
              transform: 'translate3d(-9999px,-9999px,0)'
            }}
            title={`点击聚焦至 ${sa.subArrayName} (${sa.essCount} 个 ESS)`}
          >
            <Layers className="w-3 h-3 shrink-0" />
            <span className="font-mono">{sa.subArrayCode}</span>
            <span>{sa.subArrayName}</span>
            <span className="text-[10px] opacity-85 font-normal">
              {sa.essCount}ESS · {sa.pcsCount}PCS / {sa.clusterCount}簇
            </span>
            {sa.faultPacks > 0 && (
              <span className="text-[10px] font-mono bg-white/20 px-1 rounded">
                {sa.faultPacks}故障
              </span>
            )}
          </button>
        ))}

        {/* Individual ESS Container Labels (8 ESS total across 2 Sub-arrays) */}
        {essLabelEntries.map(ess => (
          <button
            key={ess.essCode}
            ref={el => {
              essLabelRefs.current[ess.essCode] = el;
            }}
            type="button"
            onClick={() => apiRef.current?.flyToEss(ess.essCode)}
            className={`absolute top-0 left-0 px-2 py-0.5 rounded border text-[10px] leading-tight whitespace-nowrap transition-opacity shadow-xs cursor-pointer flex items-center gap-1 ${
              ess.worstStatus === 'FAULT'
                ? 'bg-red-600 text-white border-red-300 font-bold'
                : ess.worstStatus === 'WARNING'
                ? 'bg-amber-500 text-white border-amber-300 font-bold'
                : isDark
                ? 'bg-teal-950 text-teal-200 border-teal-600 hover:border-teal-400 font-semibold'
                : 'bg-teal-50 text-teal-900 border-teal-300 hover:border-teal-500 font-semibold'
            }`}
            style={{
              opacity: 0,
              transform: 'translate3d(-9999px,-9999px,0)'
            }}
            title={`点击拉近查看 ${ess.essCode} (${ess.essName}) 内部 ${ess.clusterCount} 簇 ${ess.totalPacks} 个 PACK`}
          >
            <span className="font-mono font-bold">{ess.essCode}</span>
            <span className="opacity-85">
              {ess.pcsCount > 0 ? `${ess.pcsCount}PCS · ` : ''}
              {ess.clusterCount}簇/{ess.totalPacks}P
            </span>
            {ess.faultPacks > 0 && (
              <span className="font-mono bg-white/20 px-1 rounded">{ess.faultPacks}故障</span>
            )}
          </button>
        ))}

        {/* Equipment & Zoom-Revealed Cluster Labels */}
        {labelEntries.map(entry => {
          const isFault = entry.status === 'FAULT';
          const isWarn = entry.status === 'WARNING';
          const isEco = entry.status === 'ECO_STANDBY' || entry.ecoMins > 0;
          const isMaint = entry.status === 'MAINTENANCE';
          const isSel = inspectedCode === entry.deviceCode;
          const isHov = hoveredCode === entry.deviceCode;
          const dotColor = STATUS_PALETTE[entry.status]?.css || '#10b981';

          return (
            <button
              key={entry.deviceCode}
              ref={el => {
                labelRefs.current[entry.deviceCode] = el;
              }}
              type="button"
              onClick={() => onSelectDevice(entry.deviceCode)}
              className={`absolute top-0 left-0 px-2 py-1 rounded-md border text-[11px] leading-tight whitespace-nowrap transition-opacity shadow-sm cursor-pointer ${
                isFault
                  ? 'bg-red-600 text-white border-red-400 font-bold'
                  : isSel
                  ? 'bg-blue-600 text-white border-blue-400 font-bold'
                  : isDark
                  ? 'bg-slate-800 text-slate-100 border-slate-600 hover:border-blue-400'
                  : 'bg-white text-slate-800 border-slate-300 hover:border-blue-500'
              } ${isHov ? 'ring-2 ring-blue-500/60' : ''}`}
              style={{
                opacity: 0,
                transform: 'translate3d(-9999px,-9999px,0)'
              }}
              title={`${entry.deviceName} · 点击查看可用度曲线与数据`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-block w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: isFault || isSel ? '#ffffff' : dotColor }}
                />
                <span className="font-mono font-bold">{entry.deviceCode}</span>
                <span
                  className={`text-[10px] ${
                    isFault || isSel
                      ? 'text-white/90'
                      : isWarn
                      ? 'text-amber-600 font-semibold'
                      : isEco
                      ? 'text-cyan-600 font-semibold'
                      : isMaint
                      ? 'text-blue-600 font-semibold'
                      : isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-700'
                  }`}
                >
                  {isFault
                    ? entry.faultPackSuffix
                      ? `${entry.packCount || 8}P · ${entry.faultPackSuffix}`
                      : entry.interruptionMins > 0
                      ? `故障 · 停${entry.interruptionMins}m`
                      : '故障停运'
                    : entry.deviceType === 'BMS_CLUSTER' && entry.packCount
                    ? `${entry.packCount} PACK · ${entry.statusLabel}`
                    : entry.statusLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Minimal Top-Left Station Badge (Solid surface, No backdrop-blur, No pulsating dots) */}
      <div
        className={`absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2.5 flex-wrap max-w-[calc(100%-24px)] ${
          isDark
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-800 shadow-xs'
        }`}
      >
        <span className="font-bold tracking-tight">
          {site.name} · {subArrayGroups.length}子阵 / {totalEssCount}ESS
        </span>
        <span className={isDark ? 'text-slate-600' : 'text-slate-300'} aria-hidden="true">
          |
        </span>
        {faultDevices.length > 0 ? (
          <button
            type="button"
            onClick={() => handlePreset('fault')}
            className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{faultDevices.length} 处故障高亮</span>
          </button>
        ) : warningDevices.length > 0 ? (
          <span className="text-amber-600 font-semibold">
            {warningDevices.length} 处设备预警
          </span>
        ) : (
          <span className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>
            全站核心设备正常
          </span>
        )}
        {hoveredPackCode && (
          <>
            <span className={isDark ? 'text-slate-600' : 'text-slate-300'} aria-hidden="true">
              |
            </span>
            <span className="font-mono font-semibold text-blue-600">
              {hoveredPackCode}
            </span>
          </>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96%]">
        <button
          type="button"
          onClick={() => setDockOpen(prev => !prev)}
          className={`px-2.5 py-0.5 rounded-t-md border border-b-0 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
            isDark
              ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
          }`}
          title="快捷键 H 展开或收起控制栏"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>收起控制</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>展开控制</span>
            </>
          )}
        </button>

        {dockOpen && (
          <div
            className={`px-2.5 py-2 rounded-xl border shadow-sm flex items-center gap-1.5 flex-wrap justify-center text-xs ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-200'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'overview', label: '全景视角' },
                  { id: 'top', label: '俯视平面' },
                  ...(hasMultiSubArrays
                    ? [
                        { id: 'arr1' as CameraPreset, label: '1# 子阵' },
                        { id: 'arr2' as CameraPreset, label: '2# 子阵' }
                      ]
                    : [])
                ] as { id: CameraPreset; label: string }[]
              ).map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePreset(p.id)}
                  className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    activePreset === p.id
                      ? 'bg-blue-600 text-white'
                      : isDark
                      ? 'hover:bg-slate-800 text-slate-300'
                      : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handlePreset('fault')}
                disabled={faultDevices.length === 0 && warningDevices.length === 0}
                className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap inline-flex items-center gap-1 transition-colors ${
                  faultDevices.length > 0
                    ? activePreset === 'fault'
                      ? 'bg-red-600 text-white cursor-pointer'
                      : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 cursor-pointer'
                    : warningDevices.length > 0
                    ? 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 cursor-pointer'
                    : isDark
                    ? 'text-slate-600 cursor-not-allowed'
                    : 'text-slate-400 cursor-not-allowed'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{faultDevices.length > 0 ? '定位故障' : '定位异常'}</span>
              </button>
            </div>

            <span className={`w-px h-4 mx-1 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

            <button
              type="button"
              onClick={() => setShowLabels(v => !v)}
              className={`px-2 py-1 rounded-md whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors ${
                showLabels
                  ? isDark
                    ? 'bg-slate-800 text-sky-400'
                    : 'bg-slate-100 text-slate-900 font-medium'
                  : isDark
                  ? 'text-slate-400 hover:bg-slate-800'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {showLabels ? <Tag className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>标签</span>
            </button>

            <button
              type="button"
              onClick={() => setExplodePacks(v => !v)}
              className={`px-2 py-1 rounded-md whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors ${
                explodePacks
                  ? 'bg-teal-600 text-white font-semibold'
                  : isDark
                  ? 'text-slate-300 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="交错抽出所有储能舱内的 3D PACK 模组抽屉便于点选"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{explodePacks ? '收起PACK' : '拆解PACK'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEnergyFlow(v => !v)}
              className={`px-2 py-1 rounded-md whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors ${
                showEnergyFlow
                  ? isDark
                    ? 'bg-slate-800 text-emerald-400'
                    : 'bg-slate-100 text-slate-900 font-medium'
                  : isDark
                  ? 'text-slate-400 hover:bg-slate-800'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>能流</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme(t => (t === 'light' ? 'dark' : 'light'))}
              className={`px-2 py-1 rounded-md whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors ${
                isDark
                  ? 'hover:bg-slate-800 text-amber-300'
                  : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? '浅色' : '深色'}</span>
            </button>

            <button
              type="button"
              onClick={() => handlePreset('overview')}
              className={`px-2 py-1 rounded-md whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors ${
                isDark
                  ? 'hover:bg-slate-800 text-slate-300'
                  : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置</span>
            </button>

            <span className={`hidden md:inline-flex items-center gap-1 text-[10px] pl-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              <Eye className="w-3 h-3" />
              <span>点击 ESS 拉近 · 点击抽屉看 PACK</span>
            </span>
          </div>
        )}
      </div>

      {!dockOpen && (
        <div
          className={`absolute bottom-3 right-3 z-20 px-2 py-1 rounded-md border text-[10px] inline-flex items-center gap-1 ${
            isDark
              ? 'bg-slate-900 border-slate-700 text-slate-400'
              : 'bg-white border-slate-200 text-slate-500'
          }`}
        >
          <Maximize2 className="w-3 h-3" />
          <span>按 H 展开控制</span>
        </div>
      )}
    </div>
  );
};
