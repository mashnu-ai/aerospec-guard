import * as THREE from 'three';
import type { AerospaceMaterialSet } from './proceduralMaterials';

export type TwinModelId = 'actuator' | 'engine' | 'drone';

export interface ExplodablePart {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

export interface BuiltTwinModel {
  id: TwinModelId;
  root: THREE.Group;
  explodables: ExplodablePart[];
  update: (elapsed: number, delta: number, explodeValue: number) => void;
  dispose: () => void;
}

function trackExplodable(
  explodables: ExplodablePart[],
  object: THREE.Object3D,
  offsetX: number,
  offsetY: number,
  offsetZ: number
) {
  explodables.push({
    object,
    basePos: object.position.clone(),
    explodeOffset: new THREE.Vector3(offsetX, offsetY, offsetZ),
  });
}

function collectAndDisposeGeometries(root: THREE.Object3D) {
  const seen = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !seen.has(mesh.geometry)) {
      seen.add(mesh.geometry);
      mesh.geometry.dispose();
    }
  });
}

/**
 * 1. Primary Flight Control Electro-Hydrostatic Actuator (EHA-780)
 * Composite 12-part procedural PBR assembly with reciprocating chrome shaft (ACT-780-SHAFT),
 * dual brushless DC motor pods, anodized cobalt manifold, LVDT sensor housing, and bypass tubing.
 */
export function buildEhaActuator(mats: AerospaceMaterialSet): BuiltTwinModel {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];

  // Primary silhouette: Main hydraulic barrel cylinder
  const barrelGroup = new THREE.Group();
  const barrelGeo = new THREE.CylinderGeometry(0.46, 0.46, 2.75, 28);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, mats.brushedTitanium);
  barrelMesh.castShadow = true;
  barrelMesh.receiveShadow = true;
  barrelGroup.add(barrelMesh);

  // Machined stiffening ribs around main barrel
  const ribGeo = new THREE.TorusGeometry(0.49, 0.045, 12, 32);
  ribGeo.rotateY(Math.PI / 2);
  for (const xPos of [-0.95, -0.35, 0.35, 0.95]) {
    const rib = new THREE.Mesh(ribGeo, mats.matteGraphite);
    rib.position.x = xPos;
    barrelGroup.add(rib);
  }
  root.add(barrelGroup);

  // Rear structural mounting clevis (left end)
  const clevisGroup = new THREE.Group();
  clevisGroup.position.set(-1.62, 0, 0);
  const clevisBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 0.42, 24).rotateZ(Math.PI / 2),
    mats.anodizedCobalt
  );
  clevisGroup.add(clevisBase);
  const clevisLug = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.085, 12, 24),
    mats.brushedTitanium
  );
  clevisLug.position.x = -0.34;
  clevisGroup.add(clevisLug);
  root.add(clevisGroup);
  trackExplodable(explodables, clevisGroup, -0.75, 0, 0);

  // Front gland cap & PTFE dynamic rod seal land (§2.5)
  const glandGroup = new THREE.Group();
  glandGroup.position.set(1.48, 0, 0);
  const glandCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.51, 0.51, 0.28, 24).rotateZ(Math.PI / 2),
    mats.anodizedCobalt
  );
  glandGroup.add(glandCap);

  const ptfeSeal = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.04, 12, 28).rotateY(Math.PI / 2),
    mats.sealRing
  );
  ptfeSeal.position.x = 0.16;
  glandGroup.add(ptfeSeal);

  const statusRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.525, 0.022, 10, 32).rotateY(Math.PI / 2),
    mats.statusEmissive
  );
  glandGroup.add(statusRing);
  root.add(glandGroup);
  trackExplodable(explodables, glandGroup, 0.65, 0, 0);

  // Reciprocating Main Piston Shaft (ACT-780-SHAFT, 12.00 ± 0.02 mm hard-chrome)
  const pistonAssembly = new THREE.Group();
  pistonAssembly.position.set(1.8, 0, 0);
  const shaftMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 2.3, 28).rotateZ(Math.PI / 2),
    mats.hardChrome
  );
  shaftMesh.castShadow = true;
  pistonAssembly.add(shaftMesh);

  const rodEndEye = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.075, 12, 24),
    mats.brushedTitanium
  );
  rodEndEye.position.x = 1.24;
  pistonAssembly.add(rodEndEye);

  const rodCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 0.18, 20).rotateZ(Math.PI / 2),
    mats.brassFitting
  );
  rodCollar.position.x = 0.92;
  pistonAssembly.add(rodCollar);
  root.add(pistonAssembly);
  trackExplodable(explodables, pistonAssembly, 1.35, 0, 0);

  // Secondary read: Anodized cobalt hydraulic valve manifold block (top)
  const manifoldGroup = new THREE.Group();
  manifoldGroup.position.set(-0.15, 0.78, 0);
  const manifoldBlock = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.56, 0.84),
    mats.anodizedCobalt
  );
  manifoldBlock.castShadow = true;
  manifoldGroup.add(manifoldBlock);

  // Servo solenoid towers on manifold
  for (const xOff of [-0.38, 0.38]) {
    const solenoid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.17, 0.36, 18),
      mats.matteGraphite
    );
    solenoid.position.set(xOff, 0.42, 0);
    manifoldGroup.add(solenoid);

    const glowCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.05, 16),
      mats.cyanEmissive
    );
    glowCap.position.set(xOff, 0.61, 0);
    manifoldGroup.add(glowCap);
  }
  root.add(manifoldGroup);
  trackExplodable(explodables, manifoldGroup, 0, 0.95, 0);

  // Dual-Channel Active/Standby Brushless DC Motor Pods (§3.1)
  const motorPodA = new THREE.Group();
  motorPodA.position.set(-0.35, -0.15, 0.88);
  const motorBodyGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.28, 24).rotateZ(Math.PI / 2);
  motorPodA.add(new THREE.Mesh(motorBodyGeo, mats.darkCarbon));
  const finRingGeo = new THREE.TorusGeometry(0.335, 0.025, 10, 24).rotateY(Math.PI / 2);
  for (const fx of [-0.4, -0.15, 0.1, 0.35]) {
    const fin = new THREE.Mesh(finRingGeo, mats.brushedTitanium);
    fin.position.x = fx;
    motorPodA.add(fin);
  }
  const motorCapA = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, 0.18, 20).rotateZ(Math.PI / 2),
    mats.brassFitting
  );
  motorCapA.position.x = 0.7;
  motorPodA.add(motorCapA);
  root.add(motorPodA);
  trackExplodable(explodables, motorPodA, 0, -0.2, 0.85);

  const motorPodB = motorPodA.clone();
  motorPodB.position.set(-0.35, -0.15, -0.88);
  root.add(motorPodB);
  trackExplodable(explodables, motorPodB, 0, -0.2, -0.85);

  // Accent detail: Triple-redundant LVDT stroke feedback tube (§3.4) + hydraulic bypass TubeGeometry
  const lvdtGroup = new THREE.Group();
  lvdtGroup.position.set(0.2, -0.68, 0);
  const lvdtTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 2.05, 18).rotateZ(Math.PI / 2),
    mats.brushedTitanium
  );
  lvdtGroup.add(lvdtTube);
  const lvdtBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.25, 18).rotateZ(Math.PI / 2),
    mats.cyanEmissive
  );
  lvdtGroup.add(lvdtBand);
  root.add(lvdtGroup);
  trackExplodable(explodables, lvdtGroup, 0, -0.75, 0);

  // Curved hydraulic stainless bypass line
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.75, 0.72, 0.42),
    new THREE.Vector3(-0.98, 0.56, 0.72),
    new THREE.Vector3(-0.78, 0.12, 0.86),
    new THREE.Vector3(0.45, 0.25, 0.65),
    new THREE.Vector3(0.75, 0.65, 0.36),
  ]);
  const hydraulicLine = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.042, 10, false),
    mats.hardChrome
  );
  root.add(hydraulicLine);
  trackExplodable(explodables, hydraulicLine, 0, 0.35, 0.55);

  // Center actuator nicely above floor
  root.position.set(-0.25, 1.35, 0);

  return {
    id: 'actuator',
    root,
    explodables,
    update: (elapsed, _delta, explodeValue) => {
      // Smooth reciprocating ±45mm scaled piston stroke when not fully exploded
      const stroke = Math.sin(elapsed * 1.65) * 0.28 * (1 - explodeValue * 0.5);
      pistonAssembly.position.x = 1.8 + explodeValue * 1.35 + stroke;
    },
    dispose: () => collectAndDisposeGeometries(root),
  };
}

/**
 * 2. Military Thrust-Vectoring Turbofan Engine (ITAR-ACT-902)
 * Composite 12+ part procedural assembly with LatheGeometry intake cowl,
 * 18-blade InstancedMesh spinning compressor fan, bypass ducts, and articulated gimbal nozzle petals.
 */
export function buildTurbofanEngine(mats: AerospaceMaterialSet): BuiltTwinModel {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];

  // Primary silhouette: Contoured aerodynamic intake nacelle via LatheGeometry
  const cowlPoints = [
    new THREE.Vector2(1.02, -1.65),
    new THREE.Vector2(1.16, -1.25),
    new THREE.Vector2(1.22, -0.45),
    new THREE.Vector2(1.18, 0.45),
    new THREE.Vector2(1.06, 1.15),
    new THREE.Vector2(0.92, 1.55),
    new THREE.Vector2(0.84, 1.52),
    new THREE.Vector2(0.95, 0.7),
    new THREE.Vector2(1.02, -0.45),
    new THREE.Vector2(0.94, -1.55),
  ];
  const cowlGeo = new THREE.LatheGeometry(cowlPoints, 36);
  cowlGeo.rotateZ(-Math.PI / 2);
  const cowlMesh = new THREE.Mesh(cowlGeo, mats.brushedTitanium);
  cowlMesh.castShadow = true;
  cowlMesh.receiveShadow = true;
  root.add(cowlMesh);
  trackExplodable(explodables, cowlMesh, 0, 0.45, 0);

  // Polished titanium intake lip ring
  const intakeLip = new THREE.Mesh(
    new THREE.TorusGeometry(1.01, 0.065, 14, 36).rotateY(Math.PI / 2),
    mats.hardChrome
  );
  intakeLip.position.x = -1.62;
  root.add(intakeLip);
  trackExplodable(explodables, intakeLip, -0.85, 0, 0);

  // Spinning Fan Rotor Hub + 18 InstancedMesh Titanium Fan Blades
  const fanGroup = new THREE.Group();
  fanGroup.position.x = -1.22;

  const spinner = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.78, 24).rotateZ(Math.PI / 2),
    mats.darkCarbon
  );
  spinner.position.x = -0.35;
  fanGroup.add(spinner);

  const hubCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.42, 24).rotateZ(Math.PI / 2),
    mats.anodizedCobalt
  );
  fanGroup.add(hubCyl);

  const bladeCount = 18;
  const bladeGeo = new THREE.BoxGeometry(0.06, 0.66, 0.19);
  const bladesInstanced = new THREE.InstancedMesh(bladeGeo, mats.hardChrome, bladeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    dummy.position.set(0, Math.cos(angle) * 0.62, Math.sin(angle) * 0.62);
    dummy.rotation.set(angle, 0.38, 0);
    dummy.updateMatrix();
    bladesInstanced.setMatrixAt(i, dummy.matrix);
  }
  bladesInstanced.instanceMatrix.needsUpdate = true;
  bladesInstanced.computeBoundingSphere();
  fanGroup.add(bladesInstanced);
  root.add(fanGroup);
  trackExplodable(explodables, fanGroup, -1.2, 0, 0);

  // High-Pressure Compressor Core + Thermal Glow Chamber
  const coreGroup = new THREE.Group();
  const coreBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 2.35, 28).rotateZ(Math.PI / 2),
    mats.matteGraphite
  );
  coreGroup.add(coreBarrel);

  // External fuel/hydraulic manifold rings around core
  for (const xPos of [-0.55, 0.1, 0.75]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.032, 10, 28).rotateY(Math.PI / 2),
      mats.brassFitting
    );
    ring.position.x = xPos;
    coreGroup.add(ring);
  }

  // glowing thermal core ring visible from exhaust
  const corePlasma = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.52, 0.9, 24).rotateZ(Math.PI / 2),
    mats.amberCore
  );
  corePlasma.position.x = 1.25;
  coreGroup.add(corePlasma);
  root.add(coreGroup);

  // Secondary read: Dorsal FADEC / Servo-Valve Avionics Pod
  const fadecPod = new THREE.Group();
  fadecPod.position.set(-0.15, 1.32, 0);
  fadecPod.add(new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.28, 0.56), mats.anodizedCobalt));
  const fadecStrip = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.6), mats.statusEmissive);
  fadecPod.add(fadecStrip);
  root.add(fadecPod);
  trackExplodable(explodables, fadecPod, 0, 0.9, 0);

  // Articulated Thrust-Vectoring Exhaust Nozzle Assembly (10 vectoring petals + gimbal ring)
  const nozzleGroup = new THREE.Group();
  nozzleGroup.position.set(1.68, 0, 0);

  const vectorCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.075, 12, 30).rotateY(Math.PI / 2),
    mats.anodizedCobalt
  );
  nozzleGroup.add(vectorCollar);

  const petalCount = 10;
  const petalGeo = new THREE.BoxGeometry(0.82, 0.08, 0.36);
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, mats.darkCarbon);
    petal.position.set(0.42, Math.cos(angle) * 0.72, Math.sin(angle) * 0.72);
    petal.rotation.set(angle, 0, -0.18);
    nozzleGroup.add(petal);
  }

  const afterburnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.032, 10, 28).rotateY(Math.PI / 2),
    mats.cyanEmissive
  );
  afterburnerRing.position.x = 0.72;
  nozzleGroup.add(afterburnerRing);

  root.add(nozzleGroup);
  trackExplodable(explodables, nozzleGroup, 1.15, 0, 0);

  root.position.set(0, 1.48, 0);

  return {
    id: 'engine',
    root,
    explodables,
    update: (elapsed, delta) => {
      // Spin 18-blade compressor fan + subtle thrust-vectoring nozzle gimbal sweep
      fanGroup.rotation.x += delta * 6.5;
      nozzleGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.14;
      nozzleGroup.rotation.y = Math.cos(elapsed * 1.1) * 0.11;
    },
    dispose: () => collectAndDisposeGeometries(root),
  };
}

/**
 * 3. Autonomous Tactical Quad-Tiltrotor UAV Drone
 * Composite 12+ part stealth carbon-fiber airframe with beveled ExtrudeGeometry hull,
 * smoked-glass EO/IR optical gimbal turret, 4 tiltrotor pods, and 4 counter-rotating composite rotors.
 */
export function buildTacticalDrone(mats: AerospaceMaterialSet): BuiltTwinModel {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];

  // Primary silhouette: Sleek beveled stealth fuselage via ExtrudeGeometry
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 1.25);
  hullShape.lineTo(0.58, 0.45);
  hullShape.lineTo(0.46, -0.95);
  hullShape.lineTo(0, -1.25);
  hullShape.lineTo(-0.46, -0.95);
  hullShape.lineTo(-0.58, 0.45);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.12, 0);

  const hullMesh = new THREE.Mesh(hullGeo, mats.darkCarbon);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Dorsal SATCOM avionics canopy dome
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 0.22, -0.05);
  const canopyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    mats.brushedTitanium
  );
  canopyMesh.scale.set(0.95, 0.65, 1.45);
  canopyGroup.add(canopyMesh);

  const dorsalStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.04, 1.05),
    mats.statusEmissive
  );
  dorsalStrip.position.set(0, 0.25, 0);
  canopyGroup.add(dorsalStrip);
  root.add(canopyGroup);
  trackExplodable(explodables, canopyGroup, 0, 0.78, 0);

  // Under-nose smoked-glass EO/IR Optical Sensor Gimbal Turret
  const gimbalGroup = new THREE.Group();
  gimbalGroup.position.set(0, -0.24, 0.72);
  const gimbalHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.16, 20),
    mats.anodizedCobalt
  );
  gimbalGroup.add(gimbalHousing);

  const opticalBall = new THREE.Mesh(new THREE.SphereGeometry(0.21, 22, 18), mats.smokedGlass);
  opticalBall.position.y = -0.14;
  opticalBall.renderOrder = 3;
  gimbalGroup.add(opticalBall);

  const lensRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.02, 10, 20),
    mats.cyanEmissive
  );
  lensRing.position.set(0, -0.14, 0.18);
  gimbalGroup.add(lensRing);
  root.add(gimbalGroup);
  trackExplodable(explodables, gimbalGroup, 0, -0.68, 0.45);

  // 4 Swept Carbon Rotor Arms + Tiltrotor Nacelles + Spinning Dual-Blade Rotors
  const armSpecs = [
    { x: 1.38, z: 1.02, dir: 1 },
    { x: -1.38, z: 1.02, dir: -1 },
    { x: 1.38, z: -1.02, dir: -1 },
    { x: -1.38, z: -1.02, dir: 1 },
  ];

  const rotors: Array<{ mesh: THREE.Object3D; dir: number }> = [];
  const nacelles: THREE.Object3D[] = [];

  for (const spec of armSpecs) {
    const armGroup = new THREE.Group();

    // Boom strut from fuselage to rotor pod
    const start = new THREE.Vector3(Math.sign(spec.x) * 0.35, 0, Math.sign(spec.z) * 0.35);
    const end = new THREE.Vector3(spec.x, 0.08, spec.z);
    const armCurve = new THREE.LineCurve3(start, end);
    const armTube = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, 4, 0.075, 10, false),
      mats.brushedTitanium
    );
    armGroup.add(armTube);

    // Tiltrotor motor nacelle
    const nacelle = new THREE.Group();
    nacelle.position.set(spec.x, 0.12, spec.z);

    const motorBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.19, 0.28, 20),
      mats.anodizedCobalt
    );
    nacelle.add(motorBell);

    const shroud = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.036, 10, 32).rotateX(Math.PI / 2),
      mats.matteGraphite
    );
    shroud.position.y = 0.12;
    nacelle.add(shroud);

    const navLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.045, 0.06),
      spec.z > 0 ? mats.cyanEmissive : mats.amberCore
    );
    navLight.position.set(Math.sign(spec.x) * 0.22, 0, 0);
    nacelle.add(navLight);

    // Spinning dual-blade composite rotor
    const rotorHub = new THREE.Group();
    rotorHub.position.y = 0.2;
    rotorHub.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.09, 14), mats.hardChrome));

    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.018, 0.12), mats.hardChrome);
    rotorHub.add(blade);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 1.36), mats.darkCarbon);
    rotorHub.add(blade2);

    nacelle.add(rotorHub);
    armGroup.add(nacelle);
    root.add(armGroup);

    rotors.push({ mesh: rotorHub, dir: spec.dir });
    nacelles.push(nacelle);
    trackExplodable(
      explodables,
      armGroup,
      Math.sign(spec.x) * 0.55,
      0.22,
      Math.sign(spec.z) * 0.45
    );
  }

  // Twin carbon landing skids underneath fuselage
  const skidsGroup = new THREE.Group();
  for (const sx of [-0.46, 0.46]) {
    const skid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.6, 12).rotateX(Math.PI / 2),
      mats.matteGraphite
    );
    skid.position.set(sx, -0.52, 0);
    skidsGroup.add(skid);

    for (const sz of [-0.45, 0.45]) {
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.45, 10),
        mats.brushedTitanium
      );
      strut.position.set(sx, -0.3, sz);
      strut.rotation.z = sx > 0 ? 0.25 : -0.25;
      skidsGroup.add(strut);
    }
  }
  root.add(skidsGroup);
  trackExplodable(explodables, skidsGroup, 0, -0.55, 0);

  root.position.set(0, 1.48, 0);

  return {
    id: 'drone',
    root,
    explodables,
    update: (elapsed, delta, explodeValue) => {
      for (const r of rotors) {
        r.mesh.rotation.y += delta * 18 * r.dir;
      }
      // Subtle hover bob + gentle tiltrotor stabilization
      root.position.y = 1.48 + Math.sin(elapsed * 2.1) * 0.08 * (1 - explodeValue * 0.6);
      const tilt = Math.sin(elapsed * 0.9) * 0.12;
      nacelles[0].rotation.x = tilt;
      nacelles[1].rotation.x = tilt;
    },
    dispose: () => collectAndDisposeGeometries(root),
  };
}
