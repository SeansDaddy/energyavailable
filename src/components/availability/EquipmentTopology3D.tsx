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
}

type CameraPreset = 'overview' | 'top' | 'fault' | 'pcs' | 'battery';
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

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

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
  onSelectPack
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const essLabelRef = useRef<HTMLButtonElement | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [theme, setTheme] = useState<SceneTheme>('light');
  const [showLabels, setShowLabels] = useState(true);
  const [showEnergyFlow, setShowEnergyFlow] = useState(true);
  const [explodePacks, setExplodePacks] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [hoveredPackCode, setHoveredPackCode] = useState<string | null>(null);

  // Build stable list of all rendered devices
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

  const sceneKey = useMemo(
    () =>
      [
        site.id,
        transformer.deviceCode,
        ems.deviceCode,
        hvac.deviceCode,
        pcsList.map(p => p.deviceCode).join(','),
        bmsRacks.map(b => b.deviceCode).join(',')
      ].join('|'),
    [site.id, transformer.deviceCode, ems.deviceCode, hvac.deviceCode, pcsList, bmsRacks]
  );

  // Roll up ESS-BOX-01 container summary from BMS cluster racks & PACKs
  const essSummary = useMemo(() => {
    const essCode = bmsRacks[0]?.essCode || 'ESS-BOX-01';
    let totalPacks = 0;
    let faultPacks = 0;
    let warnPacks = 0;
    let worstStatus: PeriodDeviceStatus['periodStatus'] = 'NORMAL';
    const rank: Record<PeriodDeviceStatus['periodStatus'], number> = {
      NORMAL: 0,
      MAINTENANCE: 1,
      ECO_STANDBY: 2,
      WARNING: 3,
      FAULT: 4
    };
    bmsRacks.forEach(rack => {
      if (rank[rack.periodStatus] > rank[worstStatus]) {
        worstStatus = rack.periodStatus;
      }
      const packs = rack.packs || [];
      totalPacks += packs.length || 8;
      packs.forEach(p => {
        if (p.status === 'FAULT') faultPacks++;
        else if (p.status === 'WARNING') warnPacks++;
      });
    });
    return {
      essCode,
      clusterCount: bmsRacks.length,
      totalPacks,
      faultPacks,
      warnPacks,
      worstStatus
    };
  }, [bmsRacks]);

  // Keep latest callbacks & reactive states in refs so WebGL mount never resets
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

  // Imperative handles exposed from Three.js effect to React handlers
  const apiRef = useRef<{
    applyStatusAndTheme: () => void;
    flyToPreset: (preset: CameraPreset) => void;
    flyToDevice: (code: string) => void;
    setFlowVisible: (visible: boolean) => void;
    updateLabelsVisibility: (visible: boolean) => void;
  } | null>(null);

  // Labels metadata synced from scene layout
  const [labelEntries, setLabelEntries] = useState<LabelEntry[]>([]);

  // Initialize Three.js Digital Twin scene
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

    // Scene & Environment
    const scene = new THREE.Scene();
    const initialBg = themeRef.current === 'dark' ? 0x0f172a : 0xeef2f7;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, 38, 92);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Camera & Controls
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 160);
    camera.position.set(17, 15.5, 22);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.2, 1.2);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.5;
    controls.maxDistance = 56;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.update();

    // Smooth camera transition state
    let transitionActive = false;
    const cancelTransition = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    // Studio 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x94a3b8, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.65);
    keyLight.position.set(14, 24, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 65;
    const d = 18;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.75);
    rimLight.position.set(-16, 12, -16);
    scene.add(rimLight);

    // Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);

    // Extended Horizon Floor Plane (no floating indoor box void)
    const groundMat = new THREE.MeshStandardMaterial({
      color: themeRef.current === 'dark' ? 0x162032 : 0xe4eaf2,
      roughness: 0.94,
      metalness: 0.04
    });
    const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = -0.08;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    // Technical Reference Grid
    const gridHelper = new THREE.GridHelper(
      76,
      38,
      themeRef.current === 'dark' ? 0x334155 : 0xb8c5d6,
      themeRef.current === 'dark' ? 0x1e293b : 0xcfd9e5
    );
    gridHelper.position.y = -0.05;
    scene.add(gridHelper);

    // Station Main Concrete Apron Pad
    const stationPadMat = new THREE.MeshStandardMaterial({
      map: textures.concreteAlbedo,
      roughnessMap: textures.concreteRoughness,
      color: themeRef.current === 'dark' ? 0x334155 : 0xffffff,
      roughness: 0.88,
      metalness: 0.06
    });
    const stationPad = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.16, 20.5), stationPadMat);
    stationPad.position.set(0, -0.08, 1.0);
    stationPad.receiveShadow = true;
    scene.add(stationPad);

    // Subtle perimeter safety curb around station pad
    const apronBorder = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(27.52, 0.18, 20.52)),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 })
    );
    apronBorder.position.set(0, -0.07, 1.0);
    scene.add(apronBorder);

    // Zone floor demarcation mats (clean industrial layout)
    const addZoneOutline = (x: number, z: number, w: number, depth: number, color: number) => {
      const geo = new THREE.PlaneGeometry(w, depth);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const zone = new THREE.Mesh(geo, mat);
      zone.position.set(x, 0.012, z);
      scene.add(zone);
    };
    addZoneOutline(0, -5.6, 24.0, 5.4, 0x6366f1); // HV & EMS Zone
    addZoneOutline(0, 0.9, 17.5, 4.8, 0x3b82f6); // PCS Zone
    addZoneOutline(0, 6.8, 21.0, 5.2, 0x0d9488); // BMS Container & HVAC Zone

    // -----------------------------------------------------------------------
    // Build Equipment Rigs (3-Zone Spatial Digital Twin Layout)
    // -----------------------------------------------------------------------
    const rigs: EquipmentRig[] = [];
    const rigMap = new Map<string, EquipmentRig>();
    const clickableBoxes: THREE.Mesh[] = [];
    const conduits: BusConduit[] = [];
    const pulses: EnergyPulse[] = [];

    // Back row (Z = -5.6): PCC Gantry (left), Main Transformer (center), EMS Cabin (right)
    const pccPos = new THREE.Vector3(-8.2, 0, -5.6);
    const pccGantry = buildPccGantry(textures);
    pccGantry.position.copy(pccPos);
    scene.add(pccGantry);

    const trPos = new THREE.Vector3(-0.2, 0, -5.6);
    const trRig = buildTransformerRig(transformer, textures, trPos);
    rigs.push(trRig);
    rigMap.set(trRig.deviceCode, trRig);
    scene.add(trRig.group);

    const emsPos = new THREE.Vector3(8.2, 0, -5.6);
    const emsRig = buildEmsRig(ems, textures, emsPos);
    rigs.push(emsRig);
    rigMap.set(emsRig.deviceCode, emsRig);
    scene.add(emsRig.group);

    // Middle row (Z = 0.8): Dynamic PCS Inverter Cabinets
    const pcsCount = pcsList.length;
    const pcsSpacing = pcsCount > 2 ? Math.min(5.2, 16 / pcsCount) : 6.4;
    const pcsStartX = -((pcsCount - 1) * pcsSpacing) / 2;
    const pcsRigs: EquipmentRig[] = [];

    pcsList.forEach((pcs, idx) => {
      const pos = new THREE.Vector3(pcsStartX + idx * pcsSpacing, 0, 0.8);
      const rig = buildPcsRig(pcs, textures, pos);
      rigs.push(rig);
      pcsRigs.push(rig);
      rigMap.set(rig.deviceCode, rig);
      scene.add(rig.group);
    });

    // Front row (Z = 6.9): Cutaway Prefabricated ESS-BOX-01 Container + BMS Racks (8 PACKs each) + HVAC Chiller
    const bmsCount = bmsRacks.length;
    const bmsSpacing = 2.75;
    const cabinWidth = Math.max(12.2, bmsCount * bmsSpacing + 1.6);
    const cabinCenterX = -2.2;
    const cabinCenterZ = 6.9;
    const essShell = buildEssContainerShell(
      new THREE.Vector3(cabinCenterX, 0, cabinCenterZ),
      cabinWidth,
      3.9,
      textures
    );
    scene.add(essShell.group);

    const bmsStartX = cabinCenterX - ((bmsCount - 1) * bmsSpacing) / 2;
    const bmsRigs: EquipmentRig[] = [];
    bmsRacks.forEach((rack, idx) => {
      const pos = new THREE.Vector3(bmsStartX + idx * bmsSpacing, 0.16, cabinCenterZ - 0.15);
      const rig = buildBmsRackRig(rack, textures, pos);
      rigs.push(rig);
      bmsRigs.push(rig);
      rigMap.set(rig.deviceCode, rig);
      scene.add(rig.group);
    });

    // HVAC Liquid-Cooling Chiller flanking the right side of ESS-BOX-01
    const hvacPos = new THREE.Vector3(cabinCenterX + cabinWidth / 2 + 2.9, 0, cabinCenterZ);
    const hvacRig = buildHvacRig(hvac, textures, hvacPos);
    rigs.push(hvacRig);
    rigMap.set(hvacRig.deviceCode, hvacRig);
    scene.add(hvacRig.group);

    // Register clickable hitboxes (equipment + individual 3D PACK drawers) & fault point lights
    rigs.forEach(rig => {
      clickableBoxes.push(rig.hitBox);
      if (rig.packRigs) {
        rig.packRigs.forEach(pr => clickableBoxes.push(pr.hitBox));
      }
      if (rig.device.periodStatus === 'FAULT') {
        const pt = new THREE.PointLight(0xef4444, 0, 10, 1.8);
        pt.position.set(0, 3.6, 0.6);
        rig.group.add(pt);
        rig.faultPointLight = pt;
      }
    });

    // -----------------------------------------------------------------------
    // 3D Electrical Busbars, Overhead Feeders, DC Raceways & Coolant Pipes
    // -----------------------------------------------------------------------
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

    // 35kV Overhead catenary feeder: PCC Gantry → Transformer HV bushings
    [-0.72, 0, 0.72].forEach(offset => {
      registerConduit(
        [
          new THREE.Vector3(pccPos.x + 0.4, 3.65, pccPos.z + offset * 0.8),
          new THREE.Vector3((pccPos.x + trPos.x) / 2, 3.1, pccPos.z + offset * 0.5),
          new THREE.Vector3(trPos.x + offset, 3.42, trPos.z + 0.25)
        ],
        0.045,
        0x7c3aed,
        [transformer.deviceCode],
        offset === 0,
        0.28
      );
    });

    // AC Busbar Spine (Indigo elevated bus duct)
    const acBusZ = -2.4;
    const acSpan = Math.max(8, pcsCount * pcsSpacing * 0.6);
    registerConduit(
      [
        new THREE.Vector3(-acSpan, 0.35, acBusZ),
        new THREE.Vector3(acSpan, 0.35, acBusZ)
      ],
      0.13,
      0x4f46e5,
      [transformer.deviceCode],
      false
    );
    // Transformer LV → AC Busbar
    registerConduit(
      [
        new THREE.Vector3(trPos.x, 0.9, trPos.z + 1.15),
        new THREE.Vector3(trPos.x, 0.35, acBusZ + 0.1)
      ],
      0.11,
      0x4f46e5,
      [transformer.deviceCode],
      true,
      0.32
    );
    // AC Busbar → Each PCS
    pcsRigs.forEach(pcsRig => {
      const px = pcsRig.group.position.x;
      registerConduit(
        [
          new THREE.Vector3(px, 0.35, acBusZ),
          new THREE.Vector3(px, 0.35, pcsRig.group.position.z - 0.85),
          new THREE.Vector3(px, 0.95, pcsRig.group.position.z - 0.8)
        ],
        0.095,
        0x4f46e5,
        [pcsRig.deviceCode],
        true,
        0.26
      );
    });

    // 1500V DC Busbar Spine (Teal armored raceway)
    const dcBusZ = 4.1;
    registerConduit(
      [
        new THREE.Vector3(bmsStartX - 1.2, 0.3, dcBusZ),
        new THREE.Vector3(Math.max(bmsStartX + bmsCount * bmsSpacing, pcsStartX + (pcsCount - 1) * pcsSpacing) + 0.6, 0.3, dcBusZ)
      ],
      0.12,
      0x0d9488,
      bmsRacks.map(b => b.deviceCode),
      false
    );
    // PCS → DC Busbar
    pcsRigs.forEach(pcsRig => {
      const px = pcsRig.group.position.x;
      registerConduit(
        [
          new THREE.Vector3(px, 0.95, pcsRig.group.position.z + 0.8),
          new THREE.Vector3(px, 0.3, pcsRig.group.position.z + 1.2),
          new THREE.Vector3(px, 0.3, dcBusZ)
        ],
        0.09,
        0x0d9488,
        [pcsRig.deviceCode],
        true,
        0.25
      );
    });
    // DC Busbar → BMS Racks
    bmsRigs.forEach(bmsRig => {
      const bx = bmsRig.group.position.x;
      registerConduit(
        [
          new THREE.Vector3(bx, 0.3, dcBusZ),
          new THREE.Vector3(bx, 0.3, bmsRig.group.position.z - 0.9),
          new THREE.Vector3(bx, 0.85, bmsRig.group.position.z - 0.65)
        ],
        0.075,
        0x0d9488,
        [bmsRig.deviceCode],
        true,
        0.22
      );
    });

    // Coolant Insulated Pipes: HVAC Chiller → Battery Cabin Deck
    [-0.25, 0.25].forEach(zOff => {
      registerConduit(
        [
          new THREE.Vector3(hvacPos.x - 1.4, 0.72, hvacPos.z + zOff),
          new THREE.Vector3(cabinCenterX + cabinWidth / 2 + 0.8, 0.45, hvacPos.z + zOff),
          new THREE.Vector3(cabinCenterX + cabinWidth / 2 - 0.2, 0.35, cabinCenterZ + zOff)
        ],
        0.07,
        0x0284c7,
        [hvac.deviceCode],
        true,
        0.2
      );
    });

    // EMS Fiber Optic Control Conduit (Subtle floor trench)
    registerConduit(
      [
        new THREE.Vector3(emsPos.x, 0.14, emsPos.z + 0.85),
        new THREE.Vector3(emsPos.x, 0.14, acBusZ - 0.8),
        new THREE.Vector3(trPos.x + 1.5, 0.14, acBusZ - 0.8),
        new THREE.Vector3(trPos.x + 1.1, 0.14, trPos.z + 1.1)
      ],
      0.04,
      0x06b6d4,
      [ems.deviceCode],
      true,
      0.34
    );

    // Populate React label anchor entries once per scene layout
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

    // Compute camera presets based on actual scene layout
    const getPresetCoords = (preset: CameraPreset): { pos: THREE.Vector3; look: THREE.Vector3 } => {
      if (preset === 'top') {
        return { pos: new THREE.Vector3(0, 31, 3.2), look: new THREE.Vector3(0, 0, 1.2) };
      }
      if (preset === 'pcs') {
        return { pos: new THREE.Vector3(0, 7.6, 12.2), look: new THREE.Vector3(0, 1.2, 0.8) };
      }
      if (preset === 'battery') {
        return {
          pos: new THREE.Vector3(cabinCenterX + 4.5, 7.8, cabinCenterZ + 11.2),
          look: new THREE.Vector3(cabinCenterX + 1.2, 1.2, cabinCenterZ)
        };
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
      return { pos: new THREE.Vector3(16.5, 15, 22), look: new THREE.Vector3(0, 1.0, 1.2) };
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
      rimLight.intensity = isDark ? 1.0 : 0.75;

      // Sync latest status on rigs
      const devByCode = new Map<string, PeriodDeviceStatus>(
        allDevicesRef.current.map(d => [d.deviceCode, d])
      );
      const faultCodes = new Set<string>();
      const warnCodes = new Set<string>();

      const bmsStatusRank: Record<PeriodDeviceStatus['periodStatus'], number> = {
        NORMAL: 0,
        MAINTENANCE: 1,
        ECO_STANDBY: 2,
        WARNING: 3,
        FAULT: 4
      };
      let essWorstStatus: PeriodDeviceStatus['periodStatus'] = 'NORMAL';

      for (const rig of rigs) {
        const latest = devByCode.get(rig.deviceCode) || rig.device;
        rig.device = latest;
        if (latest.periodStatus === 'FAULT') faultCodes.add(rig.deviceCode);
        if (latest.periodStatus === 'WARNING') warnCodes.add(rig.deviceCode);
        if (
          latest.deviceType === 'BMS_CLUSTER' &&
          bmsStatusRank[latest.periodStatus] > bmsStatusRank[essWorstStatus]
        ) {
          essWorstStatus = latest.periodStatus;
        }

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

      // Roll up worst battery cluster status onto ESS-BOX-01 container crown bar
      const essPalette = STATUS_PALETTE[essWorstStatus] || STATUS_PALETTE.NORMAL;
      essShell.crownMat.color.setHex(essPalette.hex);
      essShell.crownMat.emissive.setHex(essPalette.emissive);
      essShell.crownMat.emissiveIntensity =
        essWorstStatus === 'FAULT' ? 1.85 : essWorstStatus === 'WARNING' ? 1.1 : 0.6;

      // Dye conduits linked to faulted or warning devices so propagation reads immediately
      conduits.forEach(c => {
        const hasFault = c.linkedDeviceCodes.some(code => faultCodes.has(code));
        const hasWarn = c.linkedDeviceCodes.some(code => warnCodes.has(code));
        if (hasFault) {
          c.material.color.setHex(0xef4444);
          c.material.emissive.setHex(0xdc2626);
          c.material.emissiveIntensity = 0.75;
        } else if (hasWarn) {
          c.material.color.setHex(0xf59e0b);
          c.material.emissive.setHex(0xd97706);
          c.material.emissiveIntensity = 0.45;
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
      rigs.forEach(rig => {
        const el = labelRefs.current[rig.deviceCode];
        if (!el) return;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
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

      // Project ESS-BOX-01 parent container label
      const essEl = essLabelRef.current;
      if (essEl) {
        if (!visible) {
          essEl.style.opacity = '0';
          essEl.style.pointerEvents = 'none';
        } else {
          _projVec.copy(essShell.labelAnchor).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            essEl.style.opacity = '0';
            essEl.style.pointerEvents = 'none';
          } else {
            const ex = (_projVec.x * 0.5 + 0.5) * cw;
            const ey = (-_projVec.y * 0.5 + 0.5) * ch;
            const inView = ex >= 40 && ex <= cw - 40 && ey >= 24 && ey <= ch - 24;
            essEl.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0) translate(-50%, -100%)`;
            essEl.style.opacity = inView ? '1' : '0';
            essEl.style.pointerEvents = inView ? 'auto' : 'none';
          }
        }
      }
    };

    applyStatusAndTheme();

    // Expose imperative controls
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
      setFlowVisible: (visible: boolean) => {
        pulses.forEach(p => {
          p.mesh.visible = visible;
        });
      },
      updateLabelsVisibility: () => {
        updateProjectedLabels();
      }
    };

    // Raycasting (dedicated layer 1 proxy hitboxes)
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
      if (dist > 6) return; // Ignore drags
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

    // ResizeObserver for seamless layout resizing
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

    // Pre-warm shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation loop with software WebGL fence-sync pacing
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

      // Smooth damped camera transitions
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

      // Animate equipment fans, fault halos & beacon pulsing
      rigs.forEach(rig => {
        const isFault = rig.device.periodStatus === 'FAULT';
        const isWarning = rig.device.periodStatus === 'WARNING';
        const dimmed = isDeviceDimmed(rig.device);

        // Rotate cooling fans on healthy/warning units; slow/stop on fault
        const fanSpeed = isFault ? 0.35 : isWarning ? 2.4 : 4.2;
        rig.fanBlades.forEach(fan => {
          fan.rotation.y += dt * fanSpeed;
        });

        if (isFault && !dimmed) {
          const wave = (elapsed * 0.95) % 1;
          const scale = 0.85 + wave * 0.62;
          rig.faultHalo.scale.set(scale, scale, 1);
          rig.faultHaloMat.opacity = Math.max(0.12, (1 - wave) * 0.95);

          const beamPulse = 0.14 + Math.sin(elapsed * 4.2) * 0.07;
          rig.faultBeamMat.opacity = beamPulse;
          rig.beaconMaterial.emissiveIntensity = 1.8 + Math.sin(elapsed * 5.2) * 0.9;
        } else if (isWarning && !dimmed) {
          rig.beaconMaterial.emissiveIntensity = 0.85 + Math.sin(elapsed * 2.8) * 0.35;
        }

        // Smoothly slide 3D PACK drawers toward their target Z positions & pulse faulted PACK LEDs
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

      // Animate power flow beads along AC/DC/Coolant conduits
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
    // Rebuild 3D geometry only when station layout/device set changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey]);

  // Sync status dyeing, filter dimming, selection ring, PACK explode/selection & theme without tearing down canvas
  useEffect(() => {
    apiRef.current?.applyStatusAndTheme();
    apiRef.current?.updateLabelsVisibility(showLabels);
  }, [allDevices, statusFilter, inspectedCode, selectedPackCode, explodePacks, theme, showLabels]);

  useEffect(() => {
    apiRef.current?.setFlowVisible(showEnergyFlow);
  }, [showEnergyFlow]);

  // Fly camera when a device is selected externally or clicked
  useEffect(() => {
    if (inspectedCode) {
      apiRef.current?.flyToDevice(inspectedCode);
    }
  }, [inspectedCode]);

  const handlePreset = useCallback((preset: CameraPreset) => {
    setActivePreset(preset);
    apiRef.current?.flyToPreset(preset);
    if (preset === 'fault' && faultDevices.length > 0) {
      onSelectRef.current(faultDevices[0].deviceCode);
    }
  }, [faultDevices]);

  // Keyboard shortcut 'H' to toggle bottom control dock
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
      className={`relative w-full h-[540px] rounded-xl border overflow-hidden select-none transition-colors ${
        isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-[#eef2f7]'
      }`}
    >
      {/* Dedicated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Semantic Projected 3D Equipment Labels Layer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
        {/* Projected ESS-BOX-01 Container Header Label */}
        <button
          ref={essLabelRef}
          type="button"
          onClick={() => handlePreset('battery')}
          className={`absolute top-0 left-0 px-2.5 py-1 rounded-md border text-[11px] leading-tight whitespace-nowrap transition-opacity shadow-sm cursor-pointer flex items-center gap-1.5 ${
            essSummary.worstStatus === 'FAULT'
              ? 'bg-red-700 text-white border-red-400 font-bold'
              : isDark
              ? 'bg-teal-950/92 text-teal-100 border-teal-600 hover:border-teal-400 font-semibold'
              : 'bg-teal-50/96 text-teal-900 border-teal-300 hover:border-teal-500 font-semibold'
          }`}
          style={{
            opacity: 0,
            transform: 'translate3d(-9999px,-9999px,0)'
          }}
          title="点击拉近查看 ESS-BOX-01 储能舱内部电池簇与 PACK 模组"
        >
          <Layers className="w-3 h-3 shrink-0" />
          <span className="font-mono font-bold">{essSummary.essCode}</span>
          <span className="text-[10px] opacity-90">
            1# 储能预制舱 · {essSummary.clusterCount}簇 / {essSummary.totalPacks} PACK
          </span>
          {essSummary.faultPacks > 0 && (
            <span className="text-[10px] font-mono bg-white/20 px-1 rounded">
              {essSummary.faultPacks}故障
            </span>
          )}
          {essSummary.faultPacks === 0 && essSummary.warnPacks > 0 && (
            <span className="text-[10px] font-mono text-amber-700 bg-amber-100 px-1 rounded">
              {essSummary.warnPacks}预警
            </span>
          )}
        </button>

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
                  ? 'bg-slate-800/92 text-slate-100 border-slate-600 hover:border-blue-400'
                  : 'bg-white/94 text-slate-800 border-slate-300 hover:border-blue-500'
              } ${isHov ? 'ring-2 ring-blue-500/60' : ''}`}
              style={{
                opacity: 0,
                transform: 'translate3d(-9999px,-9999px,0)'
              }}
              title={`${entry.deviceName} · 点击下钻设备详情与告警`}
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

      {/* Minimal Top-Left Station Badge (Static Typography, No Pulsating Dots) */}
      <div
        className={`absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2.5 ${
          isDark
            ? 'bg-slate-900/88 border-slate-700 text-slate-100'
            : 'bg-white/92 border-slate-200 text-slate-800 shadow-xs'
        }`}
      >
        <span className="font-bold tracking-tight">{site.name} · 数字孪生拓扑</span>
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
            <span>{faultDevices.length} 台故障高亮</span>
          </button>
        ) : warningDevices.length > 0 ? (
          <span className="text-amber-600 font-semibold">
            {warningDevices.length} 台设备预警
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
              ? 'bg-slate-900/90 border-slate-700 text-slate-300 hover:text-white'
              : 'bg-white/92 border-slate-200 text-slate-600 hover:text-slate-900'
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
                ? 'bg-slate-900/92 border-slate-700 text-slate-200'
                : 'bg-white/94 border-slate-200 text-slate-700'
            }`}
          >
            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'overview', label: '全景视角' },
                  { id: 'top', label: '俯视平面' },
                  { id: 'pcs', label: '变流区' },
                  { id: 'battery', label: '电池舱' }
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
                title={
                  faultDevices.length > 0
                    ? '平滑聚焦至当前故障设备'
                    : warningDevices.length > 0
                    ? '聚焦至预警设备'
                    : '当前无故障或预警设备'
                }
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{faultDevices.length > 0 ? '定位故障' : '定位异常'}</span>
              </button>
            </div>

            <span className={`w-px h-4 mx-1 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

            {/* Toggles */}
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
              title="显示或隐藏设备 3D 锚点标签"
            >
              {showLabels ? <Tag className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>标签</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExplodePacks(v => {
                  const next = !v;
                  if (next) {
                    setActivePreset('battery');
                    apiRef.current?.flyToPreset('battery');
                  }
                  return next;
                });
              }}
              className={`px-2 py-1 rounded-md whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors ${
                explodePacks
                  ? 'bg-teal-600 text-white font-semibold'
                  : isDark
                  ? 'text-slate-300 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="交错抽出 ESS-BOX-01 内每簇 8 个 3D PACK 模组便于巡检与点选"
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
              title="显示或隐藏母线能流光束"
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
              title="切换日间浅色 / 监控深色环境"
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
              title="重置相机视角"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置</span>
            </button>

            <span className={`hidden md:inline-flex items-center gap-1 text-[10px] pl-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              <Eye className="w-3 h-3" />
              <span>拖拽旋转 · 滚轮缩放 · 点击设备</span>
            </span>
          </div>
        )}
      </div>

      {/* Discrete Bottom-Right Drag Hint Icon when dock collapsed */}
      {!dockOpen && (
        <div
          className={`absolute bottom-3 right-3 z-20 px-2 py-1 rounded-md border text-[10px] inline-flex items-center gap-1 ${
            isDark
              ? 'bg-slate-900/80 border-slate-700 text-slate-400'
              : 'bg-white/88 border-slate-200 text-slate-500'
          }`}
        >
          <Maximize2 className="w-3 h-3" />
          <span>按 H 展开控制</span>
        </div>
      )}
    </div>
  );
};
