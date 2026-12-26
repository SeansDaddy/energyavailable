import * as THREE from 'three';
import {
  EssPackItem,
  generatePacksForCluster,
  PeriodDeviceStatus
} from '../../utils/equipmentAndAlarmsGenerator';
import { ProceduralTextureSet } from './topology3dTextures';

export type EquipmentStatus = PeriodDeviceStatus['periodStatus'];

export interface StatusPalette {
  hex: number;
  css: string;
  bodyTint: number;
  emissive: number;
  emissiveIntensity: number;
  ringOpacity: number;
}

export const STATUS_PALETTE: Record<EquipmentStatus, StatusPalette> = {
  NORMAL: {
    hex: 0x10b981,
    css: '#10b981',
    bodyTint: 0xeaf0f6,
    emissive: 0x059669,
    emissiveIntensity: 0.45,
    ringOpacity: 0.42
  },
  WARNING: {
    hex: 0xf59e0b,
    css: '#f59e0b',
    bodyTint: 0xfde8c4,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    ringOpacity: 0.72
  },
  FAULT: {
    hex: 0xef4444,
    css: '#ef4444',
    bodyTint: 0xfccaca,
    emissive: 0xdc2626,
    emissiveIntensity: 1.9,
    ringOpacity: 0.95
  },
  ECO_STANDBY: {
    hex: 0x06b6d4,
    css: '#06b6d4',
    bodyTint: 0xd3f2f8,
    emissive: 0x0891b2,
    emissiveIntensity: 0.85,
    ringOpacity: 0.7
  },
  MAINTENANCE: {
    hex: 0x2563eb,
    css: '#2563eb',
    bodyTint: 0xdbeafe,
    emissive: 0x2563eb,
    emissiveIntensity: 0.85,
    ringOpacity: 0.72
  }
};

export interface PackRig {
  packCode: string;
  packName: string;
  clusterCode: string;
  status: EquipmentStatus;
  group: THREE.Group;
  chassisMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  hitBox: THREE.Mesh;
  baseZ: number;
  targetZ: number;
  index: number;
}

export interface EquipmentRig {
  deviceCode: string;
  device: PeriodDeviceStatus;
  group: THREE.Group;
  hitBox: THREE.Mesh;
  labelAnchor: THREE.Vector3;
  focusTarget: THREE.Vector3;
  focusOffset: THREE.Vector3;
  dyeMaterials: THREE.MeshStandardMaterial[];
  beaconMaterial: THREE.MeshStandardMaterial;
  trimMaterials: THREE.MeshStandardMaterial[];
  floorRing: THREE.Mesh;
  floorRingMat: THREE.MeshBasicMaterial;
  selectionRing: THREE.Mesh;
  selectionRingMat: THREE.MeshBasicMaterial;
  faultHalo: THREE.Mesh;
  faultHaloMat: THREE.MeshBasicMaterial;
  faultBeam: THREE.Mesh;
  faultBeamMat: THREE.MeshBasicMaterial;
  faultPointLight?: THREE.PointLight;
  fanBlades: THREE.Object3D[];
  packRigs?: PackRig[];
}

export interface EnergyPulse {
  curve: THREE.CatmullRomCurve3;
  mesh: THREE.Mesh;
  speed: number;
  offset: number;
  baseColor: number;
  linkedDeviceCode?: string;
}

export interface BusConduit {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  baseColor: number;
  linkedDeviceCodes: string[];
}

function addContactShadow(
  parent: THREE.Group,
  textures: ProceduralTextureSet,
  width: number,
  depth: number,
  y = 0.015
) {
  const geo = new THREE.PlaneGeometry(width * 1.4, depth * 1.4);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const shadow = new THREE.Mesh(geo, mat);
  shadow.position.y = y;
  shadow.renderOrder = 0;
  parent.add(shadow);
}

function addStatusFloorOverlays(
  group: THREE.Group,
  textures: ProceduralTextureSet,
  radius: number,
  beamHeight: number
) {
  // Base status ring
  const ringGeo = new THREE.RingGeometry(radius * 0.88, radius, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const floorRingMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const floorRing = new THREE.Mesh(ringGeo, floorRingMat);
  floorRing.position.y = 0.03;
  floorRing.renderOrder = 2;
  group.add(floorRing);

  // Selection ring (blue crisp outer ring)
  const selGeo = new THREE.RingGeometry(radius * 1.06, radius * 1.18, 48);
  selGeo.rotateX(-Math.PI / 2);
  const selectionRingMat = new THREE.MeshBasicMaterial({
    color: 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  const selectionRing = new THREE.Mesh(selGeo, selectionRingMat);
  selectionRing.position.y = 0.035;
  selectionRing.renderOrder = 3;
  group.add(selectionRing);

  // Expanding fault halo decal
  const haloGeo = new THREE.PlaneGeometry(radius * 3.1, radius * 3.1);
  haloGeo.rotateX(-Math.PI / 2);
  const faultHaloMat = new THREE.MeshBasicMaterial({
    map: textures.faultHalo,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
  const faultHalo = new THREE.Mesh(haloGeo, faultHaloMat);
  faultHalo.position.y = 0.04;
  faultHalo.renderOrder = 4;
  faultHalo.visible = false;
  group.add(faultHalo);

  // Vertical translucent fault spotlight cylinder
  const beamGeo = new THREE.CylinderGeometry(
    radius * 0.62,
    radius * 0.92,
    beamHeight,
    32,
    1,
    true
  );
  const faultBeamMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const faultBeam = new THREE.Mesh(beamGeo, faultBeamMat);
  faultBeam.position.y = beamHeight / 2;
  faultBeam.renderOrder = 5;
  faultBeam.visible = false;
  group.add(faultBeam);

  return {
    floorRing,
    floorRingMat,
    selectionRing,
    selectionRingMat,
    faultHalo,
    faultHaloMat,
    faultBeam,
    faultBeamMat
  };
}

function createRibbedInsulator(height = 1.05, radius = 0.14, color = 0x7c5848): THREE.Group {
  const ins = new THREE.Group();
  const points: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(radius * 0.72, 0),
    new THREE.Vector2(radius * 0.72, height * 0.12)
  ];
  const sheds = 5;
  for (let i = 0; i < sheds; i++) {
    const y0 = height * (0.14 + (i * 0.74) / sheds);
    const yMid = y0 + (height * 0.06) / sheds;
    const yTop = y0 + (height * 0.13) / sheds;
    points.push(new THREE.Vector2(radius * 0.56, y0));
    points.push(new THREE.Vector2(radius * 1.12, yMid));
    points.push(new THREE.Vector2(radius * 0.56, yTop));
  }
  points.push(new THREE.Vector2(radius * 0.5, height * 0.94));
  points.push(new THREE.Vector2(0.01, height));

  const geo = new THREE.LatheGeometry(points, 16);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.28,
    metalness: 0.15
  });
  const body = new THREE.Mesh(geo, mat);
  body.castShadow = true;
  ins.add(body);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb8964e, metalness: 0.88, roughness: 0.24 })
  );
  cap.position.y = height + 0.04;
  ins.add(cap);

  return ins;
}

function createBeaconMast(height: number): {
  mast: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const mast = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.75,
    roughness: 0.35
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, height, 10), poleMat);
  pole.position.y = height / 2;
  mast.add(pole);

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), poleMat);
  baseCollar.position.y = 0.04;
  mast.add(baseCollar);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.1
  });
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 16), beaconMat);
  dome.position.y = height + 0.12;
  mast.add(dome);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), beaconMat);
  cap.position.y = height + 0.24;
  mast.add(cap);

  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.035, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 })
  );
  hat.position.y = height;
  mast.add(hat);

  return { mast, beaconMat };
}

function createFanAssembly(radius: number): { group: THREE.Group; blades: THREE.Group } {
  const group = new THREE.Group();
  const shroudMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.65,
    roughness: 0.38
  });
  const shroud = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.14, 10, 24),
    shroudMat
  );
  shroud.rotation.x = Math.PI / 2;
  shroud.position.y = 0.04;
  group.add(shroud);

  const well = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.2 })
  );
  well.position.y = 0.01;
  group.add(well);

  const blades = new THREE.Group();
  blades.position.y = 0.05;
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.24, 0.06, 12), hubMat);
  blades.add(hub);

  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.36 });
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = angle;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.66, 0.02, radius * 0.24), bladeMat);
    blade.position.set(radius * 0.48, 0, 0);
    blade.rotation.x = 0.28;
    pivot.add(blade);
    blades.add(pivot);
  }
  group.add(blades);
  return { group, blades };
}

/**
 * 110kV / 35kV PCC Grid Portal Gantry (Virtual Reference Node)
 */
export function buildPccGantry(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, textures, 4.6, 2.2);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.78,
    roughness: 0.34
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.88,
    metalness: 0.04
  });

  // Two pedestals + tapered columns
  [-1.7, 1.7].forEach(x => {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.9), concreteMat);
    ped.position.set(x, 0.21, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    g.add(ped);

    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.28), steelMat);
    col.position.set(x, 2.6, 0);
    col.castShadow = true;
    g.add(col);

    // Cross brace detail
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), steelMat);
    flange.position.set(x, 0.46, 0);
    g.add(flange);
  });

  // Top cross-arm beam
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 0.32), steelMat);
  crossArm.position.set(0, 4.65, 0);
  crossArm.castShadow = true;
  g.add(crossArm);

  // Subtle purple PCC accent strip
  const pccAccent = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.09, 0.35),
    new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.65,
      roughness: 0.3
    })
  );
  pccAccent.position.set(0, 4.84, 0);
  g.add(pccAccent);

  // 3 hanging HV insulators
  [-1.1, 0, 1.1].forEach(x => {
    const ins = createRibbedInsulator(0.92, 0.13, 0x6b4e71);
    ins.rotation.x = Math.PI;
    ins.position.set(x, 4.5, 0);
    g.add(ins);
  });

  // Lightning arrestor spikes
  [-1.7, 1.7].forEach(x => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.9, 8), steelMat);
    spike.position.set(x, 5.25, 0);
    g.add(spike);
  });

  return g;
}

/**
 * 35kV Main Step-up Transformer (Composite 10+ parts)
 */
export function buildTransformerRig(
  device: PeriodDeviceStatus,
  textures: ProceduralTextureSet,
  position: THREE.Vector3
): EquipmentRig {
  const group = new THREE.Group();
  group.position.copy(position);
  addContactShadow(group, textures, 3.8, 3.0);

  const dyeMat = new THREE.MeshStandardMaterial({
    color: 0x8ea0b5,
    metalness: 0.58,
    roughness: 0.38
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.36
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xc5cedb,
    roughness: 0.88,
    metalness: 0.05
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.5,
    roughness: 0.25
  });

  // Containment oil pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.26, 2.7), concreteMat);
  pad.position.y = 0.13;
  pad.receiveShadow = true;
  pad.castShadow = true;
  group.add(pad);

  // Skid rails
  [-0.7, 0.7].forEach(z => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.18), darkMetal);
    rail.position.set(0, 0.33, z);
    group.add(rail);
  });

  // Main oil tank
  const tank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.85, 1.55), dyeMat);
  tank.position.set(0, 1.32, 0);
  tank.castShadow = true;
  tank.receiveShadow = true;
  group.add(tank);

  // Top bolted cover plate
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 1.72), darkMetal);
  lid.position.set(0, 2.3, 0);
  lid.castShadow = true;
  group.add(lid);

  // Cooling radiator fin banks on left & right sides
  [-1.24, 1.24].forEach(x => {
    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.36, 0.08), darkMetal);
      fin.position.set(x, 1.3, i * 0.26);
      fin.castShadow = true;
      group.add(fin);
    }
  });

  // Oil conservator cylinder drum above tank
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.65, 20), dyeMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(-0.2, 2.86, -0.45);
  drum.castShadow = true;
  group.add(drum);

  [-0.55, 0.15].forEach(x => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8), darkMetal);
    leg.position.set(x, 2.52, -0.45);
    group.add(leg);
  });

  // 3 HV porcelain bushings on top
  [-0.72, 0, 0.72].forEach(x => {
    const bush = createRibbedInsulator(1.05, 0.14, 0x8d5b4c);
    bush.position.set(x, 2.37, 0.25);
    group.add(bush);
  });

  // Front control marshaling cabinet
  const ctrlBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.1, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.2 })
  );
  ctrlBox.position.set(0.45, 1.1, 0.94);
  ctrlBox.castShadow = true;
  group.add(ctrlBox);

  // Status glowing trim bar around top lid
  const trimBar = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.09, 1.76), trimMat);
  trimBar.position.set(0, 2.41, 0);
  group.add(trimBar);

  // Beacon mast
  const { mast, beaconMat } = createBeaconMast(0.7);
  mast.position.set(0.95, 2.37, -0.6);
  group.add(mast);

  // Hit box for effortless raycasting
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 3.6, 2.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.8;
  hitBox.userData.deviceCode = device.deviceCode;
  hitBox.layers.set(1);
  group.add(hitBox);

  const overlays = addStatusFloorOverlays(group, textures, 2.45, 5.2);

  return {
    deviceCode: device.deviceCode,
    device,
    group,
    hitBox,
    labelAnchor: new THREE.Vector3(position.x, position.y + 4.1, position.z),
    focusTarget: new THREE.Vector3(position.x, 1.6, position.z),
    focusOffset: new THREE.Vector3(5.2, 4.4, 6.2),
    dyeMaterials: [dyeMat],
    beaconMaterial: beaconMat,
    trimMaterials: [trimMat],
    ...overlays,
    fanBlades: []
  };
}

/**
 * EMS Master Control Cabinet (Composite server rack + antennas)
 */
export function buildEmsRig(
  device: PeriodDeviceStatus,
  textures: ProceduralTextureSet,
  position: THREE.Vector3
): EquipmentRig {
  const group = new THREE.Group();
  group.position.copy(position);
  addContactShadow(group, textures, 2.8, 2.2);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    roughness: 0.42,
    metalness: 0.35
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.72
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    roughness: 0.25
  });

  // Base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 1.6), frameMat);
  base.position.y = 0.11;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Main server shelter body
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.2, 1.38), bodyMat);
  cabinet.position.y = 1.32;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Recessed dark rack interior face
  const rackFace = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.65, 0.08),
    new THREE.MeshStandardMaterial({ map: textures.hmiScreen, roughness: 0.25, metalness: 0.1 })
  );
  rackFace.position.set(0, 1.36, 0.67);
  group.add(rackFace);

  // Translucent glass door frame overlay
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.62, 1.75),
    new THREE.MeshPhysicalMaterial({
      color: 0xbfdbfe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false
    })
  );
  glass.position.set(0, 1.36, 0.72);
  glass.renderOrder = 2;
  group.add(glass);

  // Beveled roof overhang
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.14, 1.56), frameMat);
  roof.position.y = 2.49;
  roof.castShadow = true;
  group.add(roof);

  // Roof status light band
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.09, 1.6), trimMat);
  trim.position.y = 2.6;
  group.add(trim);

  // Dual telemetry antennas
  [-0.72, 0.72].forEach((x, idx) => {
    const antPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.95 + idx * 0.25, 10), frameMat);
    antPole.position.set(x, 3.05 + idx * 0.12, -0.35);
    group.add(antPole);
  });

  // Mini parabolic telemetry dish
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.25, side: THREE.DoubleSide })
  );
  dish.rotation.x = Math.PI * 0.68;
  dish.position.set(-0.2, 2.95, 0.22);
  group.add(dish);

  const { mast, beaconMat } = createBeaconMast(0.45);
  mast.position.set(0.35, 2.64, 0.4);
  group.add(mast);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 3.3, 1.9),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.65;
  hitBox.userData.deviceCode = device.deviceCode;
  hitBox.layers.set(1);
  group.add(hitBox);

  const overlays = addStatusFloorOverlays(group, textures, 1.85, 4.6);

  return {
    deviceCode: device.deviceCode,
    device,
    group,
    hitBox,
    labelAnchor: new THREE.Vector3(position.x, position.y + 3.65, position.z),
    focusTarget: new THREE.Vector3(position.x, 1.4, position.z),
    focusOffset: new THREE.Vector3(4.0, 3.4, 5.2),
    dyeMaterials: [bodyMat],
    beaconMaterial: beaconMat,
    trimMaterials: [trimMat],
    ...overlays,
    fanBlades: []
  };
}

/**
 * PCS Bidirectional Inverter Cabinet (Multi-bay industrial power converter)
 */
export function buildPcsRig(
  device: PeriodDeviceStatus,
  textures: ProceduralTextureSet,
  position: THREE.Vector3
): EquipmentRig {
  const group = new THREE.Group();
  group.position.copy(position);
  addContactShadow(group, textures, 4.4, 2.3);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf3,
    roughness: 0.42,
    metalness: 0.28
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.36,
    metalness: 0.72
  });
  const doorMat = new THREE.MeshStandardMaterial({
    map: textures.cabinetVents,
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.22
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.5,
    roughness: 0.25
  });

  // Steel base skid with hazard stripe front edge
  const skid = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 1.82), frameMat);
  skid.position.y = 0.13;
  skid.castShadow = true;
  skid.receiveShadow = true;
  group.add(skid);

  const stripe = new THREE.Mesh(
    new THREE.PlaneGeometry(3.76, 0.18),
    new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.6, metalness: 0.1 })
  );
  stripe.position.set(0, 0.13, 0.92);
  group.add(stripe);

  // Main inverter enclosure
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.55, 2.25, 1.56), bodyMat);
  hull.position.y = 1.38;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // 3 front louvered cabinet doors
  [-1.12, 0, 1.12].forEach((x, idx) => {
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.02), doorMat);
    door.position.set(x, 1.38, 0.79);
    group.add(door);

    if (idx === 1) {
      const hmi = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.42),
        new THREE.MeshStandardMaterial({ map: textures.hmiScreen, roughness: 0.2, metalness: 0.1 })
      );
      hmi.position.set(x, 1.52, 0.8);
      group.add(hmi);
    }
  });

  // Side cable busbar junction boxes
  [-1.92, 1.92].forEach(x => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.3, 0.95), frameMat);
    box.position.set(x, 1.15, 0);
    box.castShadow = true;
    group.add(box);
  });

  // Roof cap + glowing perimeter status strip
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.76, 0.16, 1.74), frameMat);
  roof.position.y = 2.58;
  roof.castShadow = true;
  group.add(roof);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 1.78), trimMat);
  trim.position.y = 2.69;
  group.add(trim);

  // Twin roof exhaust fans
  const fanBlades: THREE.Object3D[] = [];
  [-0.9, 0.9].forEach(x => {
    const fan = createFanAssembly(0.46);
    fan.group.position.set(x, 2.74, 0);
    group.add(fan.group);
    fanBlades.push(fan.blades);
  });

  // Status beacon mast
  const { mast, beaconMat } = createBeaconMast(0.55);
  mast.position.set(1.55, 2.72, -0.55);
  group.add(mast);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 3.5, 2.1),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.75;
  hitBox.userData.deviceCode = device.deviceCode;
  hitBox.layers.set(1);
  group.add(hitBox);

  const overlays = addStatusFloorOverlays(group, textures, 2.65, 5.2);

  return {
    deviceCode: device.deviceCode,
    device,
    group,
    hitBox,
    labelAnchor: new THREE.Vector3(position.x, position.y + 3.85, position.z),
    focusTarget: new THREE.Vector3(position.x, 1.45, position.z),
    focusOffset: new THREE.Vector3(4.6, 3.8, 6.2),
    dyeMaterials: [bodyMat, doorMat],
    beaconMaterial: beaconMat,
    trimMaterials: [trimMat],
    ...overlays,
    fanBlades
  };
}

/**
 * BMS Battery Rack Cluster inside ESS-BOX-01 containing 8 physical 3D PACK drawers
 */
export function buildBmsRackRig(
  device: PeriodDeviceStatus,
  textures: ProceduralTextureSet,
  position: THREE.Vector3
): EquipmentRig {
  const group = new THREE.Group();
  group.position.copy(position);
  addContactShadow(group, textures, 2.35, 1.95);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.36,
    metalness: 0.74
  });
  const sidePanelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.48,
    metalness: 0.25
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.85
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.55
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    roughness: 0.22
  });

  // Base skid
  const skid = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 1.48), frameMat);
  skid.position.y = 0.09;
  skid.castShadow = true;
  skid.receiveShadow = true;
  group.add(skid);

  // Open-front steel rack frame (back wall + 4 corner upright posts + roof plate)
  const rackH = 2.52;
  const rackW = 1.82;
  const rackD = 1.3;

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(rackW, rackH, 0.08), sidePanelMat);
  backWall.position.set(0, 0.18 + rackH / 2, -rackD / 2 + 0.04);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Subtle side rails & narrow back flanges so individual stacked PACKs show clearly from front & angled views
  [-rackW / 2 + 0.04, rackW / 2 - 0.04].forEach(x => {
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, rackH, 0.09), frameMat);
    frontPost.position.set(x, 0.18 + rackH / 2, rackD / 2 - 0.05);
    frontPost.castShadow = true;
    group.add(frontPost);

    const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, rackH, 0.09), frameMat);
    backPost.position.set(x, 0.18 + rackH / 2, -rackD / 2 + 0.05);
    backPost.castShadow = true;
    group.add(backPost);

    const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, rackH - 0.1, 0.55), sidePanelMat);
    sideStrip.position.set(x, 0.18 + rackH / 2, -0.25);
    group.add(sideStrip);
  });

  // Top roof & DC breaker junction box
  const roof = new THREE.Mesh(new THREE.BoxGeometry(rackW + 0.06, 0.12, rackD + 0.06), frameMat);
  roof.position.set(0, 0.18 + rackH + 0.06, 0);
  roof.castShadow = true;
  group.add(roof);

  const breaker = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.72), frameMat);
  breaker.position.set(0, 0.18 + rackH + 0.24, -0.1);
  breaker.castShadow = true;
  group.add(breaker);

  // Status crown bar across top front edge
  const trim = new THREE.Mesh(new THREE.BoxGeometry(rackW + 0.08, 0.1, 0.2), trimMat);
  trim.position.set(0, 0.18 + rackH + 0.16, rackD / 2 - 0.06);
  group.add(trim);

  const { mast, beaconMat } = createBeaconMast(0.4);
  mast.position.set(0.66, 0.18 + rackH + 0.12, -0.35);
  group.add(mast);

  // -------------------------------------------------------------------------
  // 8 Physical Vertically Stacked 3D PACK Drawer Modules (P01 top → P08 bottom)
  // -------------------------------------------------------------------------
  const packs: EssPackItem[] =
    device.packs && device.packs.length > 0
      ? device.packs.slice(0, 8)
      : generatePacksForCluster(device, device.essCode || 'ESS-BOX-01');

  const packCount = Math.max(1, packs.length);
  const slotPitch = (rackH - 0.18) / packCount;
  const packH = slotPitch * 0.78;
  const packW = rackW - 0.22;
  const packD = rackD - 0.18;
  const packRigs: PackRig[] = [];

  packs.forEach((pack, idx) => {
    const pGroup = new THREE.Group();
    // Put P01 near top so upper-middle faulted modules (e.g. P03) read cleanly from all angles
    const fromBottomIdx = packCount - 1 - idx;
    const centerY = 0.18 + 0.09 + fromBottomIdx * slotPitch + slotPitch / 2;
    const baseZ = 0.05;
    pGroup.position.set(0, centerY, baseZ);

    // Shelf divider rail
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(rackW - 0.14, 0.024, rackD - 0.12),
      frameMat
    );
    rail.position.set(0, centerY - slotPitch / 2 + 0.012, 0);
    group.add(rail);

    const pPalette = STATUS_PALETTE[pack.status] || STATUS_PALETTE.NORMAL;
    const chassisMat = new THREE.MeshStandardMaterial({
      color: pack.status === 'FAULT' ? 0xfca5a5 : pack.status === 'WARNING' ? 0xfde68a : 0xe8eff6,
      emissive: pack.status === 'FAULT' ? 0xdc2626 : pack.status === 'WARNING' ? 0xd97706 : 0x000000,
      emissiveIntensity: pack.status === 'FAULT' ? 0.65 : pack.status === 'WARNING' ? 0.22 : 0,
      roughness: 0.42,
      metalness: 0.28
    });

    // Main battery module brick
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(packW, packH, packD), chassisMat);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    pGroup.add(chassis);

    // Front recessed dark bezel plate
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(packW * 0.94, packH * 0.72, 0.04),
      bezelMat
    );
    bezel.position.set(0, 0, packD / 2 + 0.012);
    pGroup.add(bezel);

    // Glowing front status LED bar per PACK
    const ledMat = new THREE.MeshStandardMaterial({
      color: pPalette.hex,
      emissive: pPalette.emissive,
      emissiveIntensity: pack.status === 'FAULT' ? 2.4 : pack.status === 'WARNING' ? 1.2 : 0.75,
      roughness: 0.18
    });
    const ledBar = new THREE.Mesh(
      new THREE.BoxGeometry(packW * 0.56, Math.max(0.045, packH * 0.28), 0.03),
      ledMat
    );
    ledBar.position.set(-packW * 0.12, 0, packD / 2 + 0.034);
    pGroup.add(ledBar);

    // Dual chrome rack drawer pull-handles
    [-packW * 0.41, packW * 0.41].forEach(hx => {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, packH * 0.52, 0.055),
        handleMat
      );
      handle.position.set(hx, 0, packD / 2 + 0.038);
      pGroup.add(handle);
    });

    // Quick-disconnect orange/teal HV terminal studs on right face
    const plug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.045, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.3 })
    );
    plug.rotation.x = Math.PI / 2;
    plug.position.set(packW * 0.28, 0, packD / 2 + 0.034);
    pGroup.add(plug);

    // Individual raycasting hitbox for clicking this exact PACK
    const pHit = new THREE.Mesh(
      new THREE.BoxGeometry(packW + 0.08, slotPitch * 0.94, packD + 0.16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pHit.position.set(0, 0, 0.04);
    pHit.userData.deviceCode = device.deviceCode;
    pHit.userData.packCode = pack.packCode;
    pHit.userData.packIndex = idx;
    pHit.layers.set(1);
    pGroup.add(pHit);

    group.add(pGroup);
    packRigs.push({
      packCode: pack.packCode,
      packName: pack.packName,
      clusterCode: device.deviceCode,
      status: pack.status,
      group: pGroup,
      chassisMat,
      ledMat,
      hitBox: pHit,
      baseZ,
      targetZ: baseZ,
      index: idx
    });
  });

  // Fallback cluster hitbox covering top breaker/crown area
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(rackW + 0.2, 0.72, rackD + 0.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 0.18 + rackH + 0.2;
  hitBox.userData.deviceCode = device.deviceCode;
  hitBox.layers.set(1);
  group.add(hitBox);

  const overlays = addStatusFloorOverlays(group, textures, 1.56, 4.9);

  return {
    deviceCode: device.deviceCode,
    device,
    group,
    hitBox,
    labelAnchor: new THREE.Vector3(position.x, position.y + 3.55, position.z),
    focusTarget: new THREE.Vector3(position.x, 1.45, position.z + 0.2),
    focusOffset: new THREE.Vector3(2.8, 2.3, 4.4),
    dyeMaterials: [sidePanelMat],
    beaconMaterial: beaconMat,
    trimMaterials: [trimMat],
    ...overlays,
    fanBlades: [],
    packRigs
  };
}

/**
 * Industrial Liquid-Cooling HVAC Chiller Unit
 */
export function buildHvacRig(
  device: PeriodDeviceStatus,
  textures: ProceduralTextureSet,
  position: THREE.Vector3
): EquipmentRig {
  const group = new THREE.Group();
  group.position.copy(position);
  addContactShadow(group, textures, 3.2, 2.2);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe0eff7,
    roughness: 0.4,
    metalness: 0.3
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.72
  });
  const finMat = new THREE.MeshStandardMaterial({
    map: textures.hvacFins,
    roughness: 0.42,
    metalness: 0.62
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    roughness: 0.25
  });

  // Skid base
  const skid = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.24, 1.62), frameMat);
  skid.position.y = 0.12;
  skid.castShadow = true;
  skid.receiveShadow = true;
  group.add(skid);

  // Main compressor housing
  const baseBody = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.92, 1.42), bodyMat);
  baseBody.position.y = 0.7;
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  group.add(baseBody);

  // Upper condenser deck
  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.95, 1.48), bodyMat);
  upper.position.y = 1.62;
  upper.castShadow = true;
  group.add(upper);

  // Front & back finned heat-exchanger grilles
  [-0.75, 0.75].forEach(z => {
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.78), finMat);
    grille.position.set(0, 1.62, z);
    if (z < 0) grille.rotation.y = Math.PI;
    group.add(grille);
  });

  // Status crown band
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.52), trimMat);
  trim.position.y = 2.14;
  group.add(trim);

  // Twin top chiller fans
  const fanBlades: THREE.Object3D[] = [];
  [-0.65, 0.65].forEach(x => {
    const fan = createFanAssembly(0.42);
    fan.group.position.set(x, 2.18, 0);
    group.add(fan.group);
    fanBlades.push(fan.blades);
  });

  // Side coolant manifold pipes
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    metalness: 0.4,
    roughness: 0.35
  });
  [-0.25, 0.25].forEach(z => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 12), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-1.55, 0.75, z);
    group.add(pipe);
  });

  const { mast, beaconMat } = createBeaconMast(0.48);
  mast.position.set(1.05, 2.16, -0.5);
  group.add(mast);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 3.0, 1.9),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 1.5;
  hitBox.userData.deviceCode = device.deviceCode;
  hitBox.layers.set(1);
  group.add(hitBox);

  const overlays = addStatusFloorOverlays(group, textures, 2.05, 4.6);

  return {
    deviceCode: device.deviceCode,
    device,
    group,
    hitBox,
    labelAnchor: new THREE.Vector3(position.x, position.y + 3.25, position.z),
    focusTarget: new THREE.Vector3(position.x, 1.25, position.z),
    focusOffset: new THREE.Vector3(4.0, 3.4, 5.2),
    dyeMaterials: [bodyMat],
    beaconMaterial: beaconMat,
    trimMaterials: [trimMat],
    ...overlays,
    fanBlades
  };
}

/**
 * Cutaway Prefabricated ESS Container Shell (ESS-BOX-01) housing all BMS Clusters & PACKs
 */
export function buildEssContainerShell(
  center: THREE.Vector3,
  width: number,
  depth: number,
  textures: ProceduralTextureSet,
  essCode?: string
): {
  group: THREE.Group;
  crownMat: THREE.MeshStandardMaterial;
  labelAnchor: THREE.Vector3;
} {
  const g = new THREE.Group();
  g.position.copy(center);

  const height = 3.55;
  const hw = width / 2;
  const hd = depth / 2;

  // Heavy steel raised container floor deck
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.16, depth),
    new THREE.MeshStandardMaterial({
      color: 0xcbd7e6,
      roughness: 0.72,
      metalness: 0.28
    })
  );
  deck.position.y = 0.08;
  deck.receiveShadow = true;
  g.add(deck);

  // Structural teal curb rails along front & back
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.4,
    metalness: 0.35
  });
  [-hd, hd].forEach(z => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.13, 0.15), curbMat);
    curb.position.set(0, 0.12, z);
    g.add(curb);
  });

  // Corrugated industrial rear wall (low-glare backing so PACKs inside pop clearly)
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.56,
    metalness: 0.26,
    transparent: true,
    opacity: 0.88
  });
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, height - 0.22, 0.12), shellMat);
  rearWall.position.set(0, 0.16 + (height - 0.22) / 2, -hd + 0.08);
  rearWall.receiveShadow = true;
  rearWall.castShadow = true;
  g.add(rearWall);

  // Vertical corrugated stiffening ribs on rear wall
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.76,
    roughness: 0.34
  });
  const ribCount = Math.max(5, Math.floor(width / 1.25));
  for (let i = 1; i < ribCount; i++) {
    const x = -hw + (i * width) / ribCount;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.075, height - 0.28, 0.16), postMat);
    rib.position.set(x, 0.16 + (height - 0.28) / 2, -hd + 0.08);
    g.add(rib);
  }

  // Cutaway side glass panels (allows clear angled viewing into all cluster racks)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.14,
    roughness: 0.12,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  [-hw + 0.07, hw - 0.07].forEach(x => {
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(depth - 0.28, height - 0.4), glassMat);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.position.set(x, 0.16 + (height - 0.4) / 2, 0);
    sideGlass.renderOrder = 1;
    g.add(sideGlass);
  });

  // ISO container corner structural columns & corner castings
  [
    [-hw + 0.1, -hd + 0.1],
    [hw - 0.1, -hd + 0.1],
    [-hw + 0.1, hd - 0.1],
    [hw - 0.1, hd - 0.1]
  ].forEach(([x, z]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, height, 0.18), postMat);
    post.position.set(x, height / 2, z);
    post.castShadow = true;
    g.add(post);

    const casting = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), curbMat);
    casting.position.set(x, height - 0.05, z);
    g.add(casting);
  });

  // Upper perimeter container roof frame beams (open skylight roof for unobstructed inspection)
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.16, 0.18), postMat);
  frontHeader.position.set(0, height - 0.08, hd - 0.1);
  g.add(frontHeader);

  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.18, 0.18), postMat);
  rearHeader.position.set(0, height - 0.08, -hd + 0.1);
  g.add(rearHeader);

  [-hw + 0.1, hw - 0.1].forEach(x => {
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, depth), postMat);
    sideBeam.position.set(x, height - 0.08, 0);
    g.add(sideBeam);
  });

  // Subtle translucent skylight roof canopy panel
  const roofGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.36, depth - 0.36),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.08,
      roughness: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  roofGlass.rotation.x = Math.PI / 2;
  roofGlass.position.set(0, height - 0.04, 0);
  roofGlass.renderOrder = 1;
  g.add(roofGlass);

  // Full-width ESS rolled-up status light crown bar on top front beam
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.65,
    roughness: 0.22
  });
  const crownBar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.26, 0.09, 0.12), crownMat);
  crownBar.position.set(0, height + 0.04, hd - 0.04);
  if (essCode) {
    crownBar.userData.essCode = essCode;
    crownBar.layers.set(1);
  }
  g.add(crownBar);

  // Front safety hazard warning strip on deck edge
  const hazardMat = new THREE.MeshStandardMaterial({
    map: textures.hazardStripe,
    roughness: 0.65,
    metalness: 0.08
  });
  const hazardStrip = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.36, 0.15), hazardMat);
  hazardStrip.position.set(0, 0.11, hd + 0.082);
  g.add(hazardStrip);

  return {
    group: g,
    crownMat,
    labelAnchor: new THREE.Vector3(center.x, center.y + height + 0.6, center.z - hd + 0.25)
  };
}

/**
 * Create a smooth TubeGeometry bus conduit + animated energy pulse beads
 */
export function buildConduit(
  points: THREE.Vector3[],
  radius: number,
  color: number,
  linkedDeviceCodes: string[],
  addPulse = true,
  pulseSpeed = 0.25
): { conduit: BusConduit; pulses: EnergyPulse[] } {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.12);
  const geo = new THREE.TubeGeometry(curve, Math.max(20, points.length * 10), radius, 10, false);
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.22,
    metalness: 0.55,
    roughness: 0.35
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;

  const pulses: EnergyPulse[] = [];
  if (addPulse) {
    const count = Math.max(1, Math.min(3, Math.floor(curve.getLength() / 4.5) || 1));
    const pulseGeo = new THREE.SphereGeometry(radius * 1.9, 10, 10);
    for (let i = 0; i < count; i++) {
      const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const bead = new THREE.Mesh(pulseGeo, pMat);
      pulses.push({
        curve,
        mesh: bead,
        speed: pulseSpeed,
        offset: i / count,
        baseColor: color,
        linkedDeviceCode: linkedDeviceCodes[0]
      });
    }
  }

  return {
    conduit: { mesh, material: mat, baseColor: color, linkedDeviceCodes },
    pulses
  };
}

/**
 * Apply status dyeing, dimming, selection highlighting, and per-PACK slide-out targets to an equipment rig
 */
export function applyRigStatus(
  rig: EquipmentRig,
  status: EquipmentStatus,
  isSelected: boolean,
  isDimmed: boolean,
  selectedPackCode?: string | null,
  explodePacks = false
) {
  const palette = STATUS_PALETTE[status] || STATUS_PALETTE.NORMAL;
  const isFault = status === 'FAULT';
  const isWarning = status === 'WARNING';

  rig.dyeMaterials.forEach(mat => {
    if (isDimmed) {
      mat.color.setHex(0xcbd5e1);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
      mat.transparent = true;
      mat.opacity = 0.35;
    } else {
      mat.transparent = false;
      mat.opacity = 1;
      mat.color.setHex(isFault ? 0xfca5a5 : isWarning ? 0xfde68a : palette.bodyTint);
      mat.emissive.setHex(
        isFault
          ? 0xdc2626
          : isWarning
          ? 0xd97706
          : status === 'ECO_STANDBY'
          ? 0x0891b2
          : status === 'MAINTENANCE'
          ? 0x1d4ed8
          : 0x000000
      );
      mat.emissiveIntensity = isFault
        ? 0.38
        : isWarning
        ? 0.14
        : status === 'ECO_STANDBY' || status === 'MAINTENANCE'
        ? 0.12
        : 0;
    }
    mat.needsUpdate = true;
  });

  rig.trimMaterials.forEach(mat => {
    if (isDimmed) {
      mat.color.setHex(0x94a3b8);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    } else {
      mat.color.setHex(palette.hex);
      mat.emissive.setHex(palette.emissive);
      mat.emissiveIntensity = palette.emissiveIntensity;
    }
  });

  if (isDimmed) {
    rig.beaconMaterial.color.setHex(0x94a3b8);
    rig.beaconMaterial.emissive.setHex(0x000000);
    rig.beaconMaterial.emissiveIntensity = 0;
  } else {
    rig.beaconMaterial.color.setHex(palette.hex);
    rig.beaconMaterial.emissive.setHex(palette.emissive);
    rig.beaconMaterial.emissiveIntensity = isFault ? 2.4 : palette.emissiveIntensity * 1.1;
  }

  // Update individual physical 3D PACK drawers inside BMS clusters
  if (rig.packRigs && rig.packRigs.length > 0) {
    const latestPacksByCode = new Map<string, EssPackItem>(
      (rig.device.packs || []).map(p => [p.packCode, p])
    );

    rig.packRigs.forEach(pr => {
      const latest = latestPacksByCode.get(pr.packCode);
      const pStatus: EquipmentStatus = latest ? latest.status : pr.status;
      pr.status = pStatus;
      const pPal = STATUS_PALETTE[pStatus] || STATUS_PALETTE.NORMAL;
      const isPackSel = Boolean(selectedPackCode && selectedPackCode === pr.packCode);
      const isPackFault = pStatus === 'FAULT';
      const isPackWarn = pStatus === 'WARNING';

      if (isDimmed) {
        pr.chassisMat.color.setHex(0xcbd5e1);
        pr.chassisMat.emissive.setHex(0x000000);
        pr.chassisMat.emissiveIntensity = 0;
        pr.chassisMat.transparent = true;
        pr.chassisMat.opacity = 0.28;
        pr.ledMat.color.setHex(0x94a3b8);
        pr.ledMat.emissive.setHex(0x000000);
        pr.ledMat.emissiveIntensity = 0;
      } else {
        pr.chassisMat.transparent = false;
        pr.chassisMat.opacity = 1;
        if (isPackSel) {
          pr.chassisMat.color.setHex(0x93c5fd);
          pr.chassisMat.emissive.setHex(0x2563eb);
          pr.chassisMat.emissiveIntensity = 0.55;
        } else {
          pr.chassisMat.color.setHex(
            isPackFault ? 0xfca5a5 : isPackWarn ? 0xfde68a : pPal.bodyTint
          );
          pr.chassisMat.emissive.setHex(
            isPackFault ? 0xdc2626 : isPackWarn ? 0xd97706 : 0x000000
          );
          pr.chassisMat.emissiveIntensity = isPackFault ? 0.68 : isPackWarn ? 0.25 : 0;
        }
        pr.ledMat.color.setHex(isPackSel ? 0x3b82f6 : pPal.hex);
        pr.ledMat.emissive.setHex(isPackSel ? 0x2563eb : pPal.emissive);
        pr.ledMat.emissiveIntensity = isPackFault ? 2.6 : isPackSel ? 1.8 : isPackWarn ? 1.25 : 0.72;
      }

      // Slide drawers smoothly forward when exploded, selected, or faulted/warning
      let pullOut = 0;
      if (explodePacks) {
        pullOut = 0.36 + (pr.index % 2) * 0.28;
      }
      if (isPackFault && !isDimmed) {
        pullOut = Math.max(pullOut, 0.42);
      } else if (isPackWarn && !isDimmed) {
        pullOut = Math.max(pullOut, 0.2);
      }
      if (isPackSel) {
        pullOut = Math.max(pullOut, 0.58);
      }
      pr.targetZ = pr.baseZ + pullOut;
    });
  }

  rig.floorRingMat.color.setHex(isDimmed ? 0x94a3b8 : palette.hex);
  rig.floorRingMat.opacity = isDimmed ? 0.15 : palette.ringOpacity;

  rig.selectionRingMat.opacity = isSelected ? 0.92 : 0;

  const showFaultFx = isFault && !isDimmed;
  rig.faultHalo.visible = showFaultFx;
  rig.faultBeam.visible = showFaultFx;
  if (showFaultFx) {
    rig.faultHaloMat.opacity = 0.85;
    rig.faultBeamMat.opacity = 0.16;
  } else {
    rig.faultHaloMat.opacity = 0;
    rig.faultBeamMat.opacity = 0;
  }

  if (rig.faultPointLight) {
    rig.faultPointLight.intensity = showFaultFx ? 7.5 : 0;
  }
}
