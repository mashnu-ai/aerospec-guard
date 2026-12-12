import * as THREE from 'three';

export interface AerospaceMaterialSet {
  brushedTitanium: THREE.MeshPhysicalMaterial;
  hardChrome: THREE.MeshPhysicalMaterial;
  anodizedCobalt: THREE.MeshStandardMaterial;
  darkCarbon: THREE.MeshStandardMaterial;
  matteGraphite: THREE.MeshStandardMaterial;
  brassFitting: THREE.MeshStandardMaterial;
  smokedGlass: THREE.MeshPhysicalMaterial;
  cyanEmissive: THREE.MeshStandardMaterial;
  statusEmissive: THREE.MeshStandardMaterial;
  amberCore: THREE.MeshStandardMaterial;
  sealRing: THREE.MeshStandardMaterial;
  contactShadowTex: THREE.CanvasTexture;
  brushedBumpTex: THREE.CanvasTexture;
  carbonTex: THREE.CanvasTexture;
  dispose: () => void;
}

function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 108 + ((y * 37) % 42);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 320; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      const w = 18 + (i % 48);
      const v = 90 + (i % 75);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(x, y, w, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCarbonWeaveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181a1e';
    ctx.fillRect(0, 0, 128, 128);
    const cell = 16;
    for (let y = 0; y < 128; y += cell) {
      for (let x = 0; x < 128; x += cell) {
        const even = ((x + y) / cell) % 2 === 0;
        ctx.fillStyle = even ? '#24272d' : '#121417';
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        ctx.fillStyle = even ? '#30343d' : '#1b1e23';
        ctx.fillRect(x + 2, y + 2, cell - 4, 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAerospaceMaterials(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): AerospaceMaterialSet {
  const brushedBumpTex = createBrushedMetalTexture(maxAnisotropy);
  const carbonTex = createCarbonWeaveTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();

  const brushedTitanium = new THREE.MeshPhysicalMaterial({
    color: 0xa2a7b0,
    metalness: 0.88,
    roughness: 0.28,
    bumpMap: brushedBumpTex,
    bumpScale: 0.015,
    anisotropy: 0.65,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
  });

  const hardChrome = new THREE.MeshPhysicalMaterial({
    color: 0xe6e8ec,
    metalness: 0.98,
    roughness: 0.09,
    clearcoat: 0.8,
    clearcoatRoughness: 0.08,
  });

  // Stealth machined gunmetal housing with subtle Shield tactical dark-slate sheen
  const anodizedCobalt = new THREE.MeshStandardMaterial({
    color: 0x2c3038,
    metalness: 0.72,
    roughness: 0.38,
    bumpMap: brushedBumpTex,
    bumpScale: 0.01,
  });

  const darkCarbon = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: carbonTex,
    metalness: 0.24,
    roughness: 0.62,
  });

  const matteGraphite = new THREE.MeshStandardMaterial({
    color: 0x1b1d22,
    metalness: 0.38,
    roughness: 0.72,
  });

  const brassFitting = new THREE.MeshStandardMaterial({
    color: 0xc99c4e,
    metalness: 0.9,
    roughness: 0.26,
  });

  const smokedGlass = new THREE.MeshPhysicalMaterial({
    color: 0x111317,
    metalness: 0.1,
    roughness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.62 : 0.92,
    ior: 1.52,
    thickness: 0.6,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    depthWrite: false,
  });

  // Signature Shield AI Tactical Vermilion emissive telemetry highlights
  const cyanEmissive = new THREE.MeshStandardMaterial({
    color: 0xe85d3b,
    emissive: 0xe85d3b,
    emissiveIntensity: 1.45,
    metalness: 0.2,
    roughness: 0.25,
  });

  const statusEmissive = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x34d399,
    emissiveIntensity: 1.35,
    metalness: 0.2,
    roughness: 0.25,
  });

  const amberCore = new THREE.MeshStandardMaterial({
    color: 0xe85d3b,
    emissive: 0xf97316,
    emissiveIntensity: 1.7,
    metalness: 0.25,
    roughness: 0.3,
  });

  const sealRing = new THREE.MeshStandardMaterial({
    color: 0xc84b2f,
    metalness: 0.45,
    roughness: 0.42,
  });

  const allMaterials: THREE.Material[] = [
    brushedTitanium,
    hardChrome,
    anodizedCobalt,
    darkCarbon,
    matteGraphite,
    brassFitting,
    smokedGlass,
    cyanEmissive,
    statusEmissive,
    amberCore,
    sealRing,
  ];

  return {
    brushedTitanium,
    hardChrome,
    anodizedCobalt,
    darkCarbon,
    matteGraphite,
    brassFitting,
    smokedGlass,
    cyanEmissive,
    statusEmissive,
    amberCore,
    sealRing,
    contactShadowTex,
    brushedBumpTex,
    carbonTex,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      contactShadowTex.dispose();
      brushedBumpTex.dispose();
      carbonTex.dispose();
    },
  };
}
