import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteAlbedo: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  cabinetVents: THREE.CanvasTexture;
  batteryRackFront: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  hvacFins: THREE.CanvasTexture;
  hmiScreen: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  faultHalo: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createConcreteTextures(maxAnisotropy: number) {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  ctx.fillStyle = '#dde3ec';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural slab joints
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const pos = (i * size) / 4;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Fine mineral grain
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * 0.06;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? `rgba(255,255,255,${a})` : `rgba(71,85,105,${a})`;
    const r = rand() > 0.85 ? 2 : 1;
    ctx.fillRect(x, y, r, r);
  }

  // Roughness variation map (linear)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 185 + Math.floor(rand() * 55);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(x, y, 3, 3);
  }

  return {
    albedo: finalizeTexture(albedoCanvas, true, maxAnisotropy, 3, 2),
    roughness: finalizeTexture(roughCanvas, false, maxAnisotropy, 3, 2)
  };
}

function createCabinetVentsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(0, 0, w, h);

  // Outer door border seam
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Inner subtle recess
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Upper louver array
  for (let y = 46; y < 170; y += 14) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(36, y, w - 72, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(36, y + 6, w - 72, 2);
  }

  // Handle / lock plate
  ctx.fillStyle = '#475569';
  ctx.fillRect(w - 50, 232, 16, 46);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(w - 42, 246, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Warning triangle emblem
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(64, 218);
  ctx.lineTo(86, 256);
  ctx.lineTo(42, 256);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚡', 64, 250);

  // Lower intake louvers
  for (let y = 300; y < 462; y += 14) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(36, y, w - 72, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(36, y + 6, w - 72, 2);
  }

  return finalizeTexture(canvas, true, maxAnisotropy);
}

function createBatteryRackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e6edf4';
  ctx.fillRect(0, 0, w, h);

  // Outer frame
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // 8 horizontal LFP battery pack trays
  const packCount = 8;
  const topY = 38;
  const packH = 48;
  const gap = 8;

  for (let i = 0; i < packCount; i++) {
    const y = topY + i * (packH + gap);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(22, y, w - 44, packH);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, y, w - 44, packH);

    // Module handle bars
    ctx.fillStyle = '#475569';
    ctx.fillRect(34, y + 15, 10, 18);
    ctx.fillRect(w - 44, y + 15, 10, 18);

    // Ventilation slot
    ctx.fillStyle = '#334155';
    ctx.fillRect(60, y + 12, w - 140, 8);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(60, y + 26, 72, 6);

    // Green tiny pack indicator dot
    ctx.fillStyle = '#10b981';
    ctx.fillRect(w - 72, y + 25, 14, 7);
  }

  return finalizeTexture(canvas, true, maxAnisotropy);
}

function createHazardStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, size, 64);
  ctx.fillStyle = '#1e293b';
  for (let x = -64; x < size + 64; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x - 16, 64);
    ctx.lineTo(x - 40, 64);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(canvas, true, maxAnisotropy, 3, 1);
}

function createHvacFinsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, y, size, 3);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, y + 3, size, 2);
  }
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  for (let x = 64; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  return finalizeTexture(canvas, true, maxAnisotropy);
}

function createHmiScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 160);

  // Header strip
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(12, 10, 86, 8);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(216, 10, 28, 8);

  // Simulated waveform bars
  const bars = [44, 62, 56, 78, 70, 86, 82, 74, 88, 92, 85, 90];
  bars.forEach((val, idx) => {
    ctx.fillStyle = idx > 8 ? '#38bdf8' : '#10b981';
    const x = 16 + idx * 19;
    ctx.fillRect(x, 140 - val * 0.8, 12, val * 0.8);
  });

  // Subtle scan lines
  ctx.strokeStyle = 'rgba(148,163,184,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, 60);
  ctx.lineTo(244, 60);
  ctx.moveTo(12, 100);
  ctx.lineTo(244, 100);
  ctx.stroke();

  return finalizeTexture(canvas, true, maxAnisotropy);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.48)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFaultHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 0.5);
  grad.addColorStop(0, 'rgba(239, 68, 68, 0.08)');
  grad.addColorStop(0.65, 'rgba(239, 68, 68, 0.36)');
  grad.addColorStop(0.84, 'rgba(239, 68, 68, 0.82)');
  grad.addColorStop(0.92, 'rgba(239, 68, 68, 0.15)');
  grad.addColorStop(1, 'rgba(239, 68, 68, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const concrete = createConcreteTextures(maxAnisotropy);
  const cabinetVents = createCabinetVentsTexture(maxAnisotropy);
  const batteryRackFront = createBatteryRackTexture(maxAnisotropy);
  const hazardStripe = createHazardStripeTexture(maxAnisotropy);
  const hvacFins = createHvacFinsTexture(maxAnisotropy);
  const hmiScreen = createHmiScreenTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();
  const faultHalo = createFaultHaloTexture();

  return {
    concreteAlbedo: concrete.albedo,
    concreteRoughness: concrete.roughness,
    cabinetVents,
    batteryRackFront,
    hazardStripe,
    hvacFins,
    hmiScreen,
    contactShadow,
    faultHalo,
    dispose: () => {
      concrete.albedo.dispose();
      concrete.roughness.dispose();
      cabinetVents.dispose();
      batteryRackFront.dispose();
      hazardStripe.dispose();
      hvacFins.dispose();
      hmiScreen.dispose();
      contactShadow.dispose();
      faultHalo.dispose();
    }
  };
}
