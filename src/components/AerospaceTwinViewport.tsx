import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  buildEhaActuator,
  buildTacticalDrone,
  buildTurbofanEngine,
  type BuiltTwinModel,
  type TwinModelId,
} from '../three/aerospaceModels';
import { createAerospaceMaterials } from '../three/proceduralMaterials';

export type TwinAlertState = 'nominal' | 'itar_blocked' | 'critical_alert';

interface AerospaceTwinViewportProps {
  activeModel: TwinModelId;
  onSelectModel: (model: TwinModelId) => void;
  alertState: TwinAlertState;
  statusHeadline: string;
}

const MODEL_META: Record<
  TwinModelId,
  { label: string; shortLabel: string; specTag: string; subtitle: string }
> = {
  actuator: {
    label: 'EHA-780 Actuator',
    shortLabel: 'EHA-780',
    specTag: 'ACT-780-SPEC §2.4 · 12.00 ± 0.02 mm',
    subtitle: 'Primary Flight Control Electro-Hydrostatic Actuator · Dual-Channel BLDC & Hard-Chrome Shaft',
  },
  engine: {
    label: 'Thrust-Vectoring Engine',
    shortLabel: 'Turbofan',
    specTag: 'ITAR-ACT-902 §2.3 · Phase Lag ≤ 45° @ 25 Hz',
    subtitle: 'Military Servo-Valve Turbofan & Articulated Thrust-Vectoring Nozzle Assembly',
  },
  drone: {
    label: 'Tactical UAV Drone',
    shortLabel: 'UAV Drone',
    specTag: 'DO178C-VER-12 §5.1 · DAL-A Flight Control',
    subtitle: 'Autonomous Quad-Tiltrotor Carbon Airframe · EO/IR Gimbal & Redundant Actuation Loops',
  },
};

// Scratch vector allocated once outside the animation loop (zero per-frame GC)
const _scratchTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function AerospaceTwinViewport({
  activeModel,
  onSelectModel,
  alertState,
  statusHeadline,
}: AerospaceTwinViewportProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [explodeTarget, setExplodeTarget] = useState(0);
  const [autoSpin, setAutoSpin] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Refs synced to the long-lived Three.js render loop without remounting WebGL
  const activeModelRef = useRef<TwinModelId>(activeModel);
  const explodeTargetRef = useRef<number>(explodeTarget);
  const autoSpinRef = useRef<boolean>(autoSpin);
  const alertStateRef = useRef<TwinAlertState>(alertState);
  const resetCameraFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    activeModelRef.current = activeModel;
  }, [activeModel]);

  useEffect(() => {
    explodeTargetRef.current = explodeTarget;
  }, [explodeTarget]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    alertStateRef.current = alertState;
  }, [alertState]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container || collapsed) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initWidth = Math.max(container.clientWidth, 320);
    const initHeight = Math.max(container.clientHeight, 260);
    renderer.setSize(initWidth, initHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0c);
    scene.fog = new THREE.FogExp2(0x090a0c, 0.055);

    const camera = new THREE.PerspectiveCamera(38, initWidth / initHeight, 0.1, 80);
    const defaultCamPos = new THREE.Vector3(4.3, 2.55, 5.25);
    const defaultTarget = new THREE.Vector3(0, 1.38, 0);
    camera.position.copy(defaultCamPos);

    // Mandatory procedural studio environment map for crisp titanium/chrome reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Shield AI architectural studio hangar 3-point lighting (neutral steel + subtle tactical vermilion rim)
    const hemiLight = new THREE.HemisphereLight(0xdce2ec, 0x0d0e11, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6eb, 2.5);
    keyLight.position.set(5.5, 7.5, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe4e4e7, 1.55);
    rimLight.position.set(-5.5, 3.4, -4.5);
    scene.add(rimLight);

    const fillPoint = new THREE.PointLight(0xe85d3b, 1.25, 16);
    fillPoint.position.set(-3.4, 1.9, 3.4);
    scene.add(fillPoint);

    // Matte obsidian hangar deck + neutral steel coordinate grid + soft radial contact shadow
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e1014,
      metalness: 0.28,
      roughness: 0.78,
    });
    const floorGeo = new THREE.CircleGeometry(14, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const grid = new THREE.GridHelper(16, 28, 0x2b2f38, 0x17191f);
    grid.position.y = 0.02;
    const gridMat = grid.material as THREE.Material;
    gridMat.polygonOffset = true;
    gridMat.polygonOffsetFactor = -1;
    gridMat.polygonOffsetUnits = -1;
    scene.add(grid);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createAerospaceMaterials(isSoftwareGl, maxAniso);

    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: mats.contactShadowTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    const shadowPlaneGeo = new THREE.CircleGeometry(2.35, 32);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = 0.035;
    scene.add(shadowPlane);

    // Precision tactical deck calibration ring
    const deckRingGeo = new THREE.RingGeometry(2.15, 2.2, 64);
    deckRingGeo.rotateX(-Math.PI / 2);
    const deckRingMat = new THREE.MeshBasicMaterial({
      color: 0xe85d3b,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const deckRing = new THREE.Mesh(deckRingGeo, deckRingMat);
    deckRing.position.y = 0.045;
    scene.add(deckRing);

    // Build all 3 composite procedural aerospace models
    const stagePivot = new THREE.Group();
    scene.add(stagePivot);

    const models: Record<TwinModelId, BuiltTwinModel> = {
      actuator: buildEhaActuator(mats),
      engine: buildTurbofanEngine(mats),
      drone: buildTacticalDrone(mats),
    };

    (Object.values(models) as BuiltTwinModel[]).forEach((m) => {
      m.root.visible = m.id === activeModelRef.current;
      stagePivot.add(m.root);
    });

    // OrbitControls for full 360° interactive inspection
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.update();

    resetCameraFnRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      stagePivot.rotation.y = 0;
      controls.update();
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 240);
      const aspect = w / h;
      camera.fov = aspect < 1.35 ? 46 : 36;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    // Animation loop with software-WebGL afterDraw pacing (performance.now avoids THREE.Clock deprecation)
    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;
    let currentExplode = explodeTargetRef.current;
    let disposed = false;
    let frameId = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const delta = Math.min((nowMs - lastTimeMs) / 1000, 0.08);
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;

      // Sync visible model
      const activeId = activeModelRef.current;
      for (const m of Object.values(models)) {
        m.root.visible = m.id === activeId;
      }

      // Sync alert emissive accents (nominal tactical vermilion/emerald vs ITAR/critical crimson)
      const alertMode = alertStateRef.current;
      if (alertMode === 'itar_blocked' || alertMode === 'critical_alert') {
        mats.statusEmissive.color.setHex(0xef4444);
        mats.statusEmissive.emissive.setHex(0xef4444);
        deckRingMat.color.setHex(0xef4444);
        deckRingMat.opacity = 0.72;
      } else {
        mats.statusEmissive.color.setHex(0x34d399);
        mats.statusEmissive.emissive.setHex(0x34d399);
        deckRingMat.color.setHex(0xa1a1aa);
        deckRingMat.opacity = 0.34;
      }

      // Smooth exponential damping for exploded-view assembly separation
      currentExplode = THREE.MathUtils.damp(
        currentExplode,
        explodeTargetRef.current,
        5.5,
        delta
      );

      const activeBuilt = models[activeId];
      for (const part of activeBuilt.explodables) {
        _scratchTarget
          .copy(part.basePos)
          .addScaledVector(part.explodeOffset, currentExplode);
        part.object.position.copy(_scratchTarget);
      }
      activeBuilt.update(elapsed, delta, currentExplode);

      if (autoSpinRef.current) {
        stagePivot.rotation.y += delta * 0.24;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      Object.values(models).forEach((m) => m.dispose());
      floorGeo.dispose();
      floorMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      deckRingGeo.dispose();
      deckRingMat.dispose();
      envTarget.dispose();
      mats.dispose();
      renderer.dispose();
    };
  }, [collapsed]);

  const meta = MODEL_META[activeModel];

  return (
    <section
      aria-label="Interactive 3D Aerospace Digital Twin Viewport"
      className="relative rounded-[2px] overflow-hidden border border-white/12 bg-[#090A0C] shadow-[0_18px_48px_rgba(0,0,0,0.68)]"
    >
      {/* Collapsed Compact Bar */}
      {collapsed ? (
        <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#0E1014]">
          <div className="flex items-center gap-3 min-w-0">
            <Cpu className="w-4 h-4 text-[#E85D3B] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-medium text-[#F4F4F5] tracking-tight">
                3D Aerospace Digital Twin — {meta.label}
              </span>
              <span className="hidden md:inline text-[11px] font-mono text-zinc-400 ml-3">
                [{meta.specTag}]
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-[#F4F4F5] hover:bg-white text-xs font-semibold text-[#09090B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Expand 3D Twin</span>
          </button>
        </div>
      ) : (
        <div className="relative w-full h-[350px] sm:h-[370px] lg:h-[400px] bg-[#090A0C]">
          {/* Dedicated Isolated WebGL Canvas Container */}
          <div
            ref={canvasMountRef}
            data-testid="aerospace-3d-canvas"
            className="absolute inset-0 w-full h-full"
          />

          {webglUnavailable && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#090A0C]">
              <Cpu className="w-8 h-8 text-[#E85D3B] mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#F4F4F5]">{meta.label}</p>
              <p className="text-xs text-zinc-400 mt-1 max-w-md">{meta.subtitle}</p>
            </div>
          )}

          {/* Top-Left Tactical Spec HUD (Solid/rgba dark fill — zero backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex items-start justify-between gap-3 z-10">
            <div className="pointer-events-auto max-w-[78%] rounded-[2px] bg-[#0A0B0E]/88 border border-white/12 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs sm:text-sm font-semibold tracking-tight text-[#F4F4F5]">
                  {meta.label}
                </span>
                <span className="font-mono text-[11px] text-[#E85D3B] hidden sm:inline tracking-wide">
                  [{meta.specTag}]
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">
                {statusHeadline || meta.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse 3D Digital Twin viewport"
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#0A0B0E]/88 hover:bg-[#17191F] border border-white/12 text-xs font-mono tracking-wider uppercase text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Hide 3D</span>
            </button>
          </div>

          {/* Unified Compact Bottom Control Dock (Zero Center Occlusion, No backdrop-blur over WebGL) */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(860px,95%)] rounded-[2px] bg-[#0A0B0E]/92 border border-white/14 px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
            {/* 3D Assembly Switcher */}
            <div
              role="group"
              aria-label="Select 3D Aerospace Assembly"
              className="flex items-center gap-1"
            >
              {(['actuator', 'engine', 'drone'] as TwinModelId[]).map((modelId) => {
                const isSelected = activeModel === modelId;
                return (
                  <button
                    key={modelId}
                    type="button"
                    onClick={() => onSelectModel(modelId)}
                    aria-pressed={isSelected}
                    className={`px-2.5 py-1.5 rounded-[2px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#F4F4F5] text-[#09090B] font-semibold'
                        : 'text-zinc-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span className="hidden sm:inline">{MODEL_META[modelId].label}</span>
                    <span className="sm:hidden">{MODEL_META[modelId].shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Exploded View Slider + Spin / Reset Controls */}
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-2 text-xs text-zinc-300 whitespace-nowrap">
                <Layers className="w-3.5 h-3.5 text-[#E85D3B] shrink-0" aria-hidden="true" />
                <span className="hidden md:inline font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Exploded
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={explodeTarget}
                  aria-label="3D Exploded View Separation"
                  onChange={(e) => setExplodeTarget(Number(e.target.value))}
                  className="w-20 sm:w-24 accent-[#E85D3B] cursor-pointer"
                />
                <span className="font-mono text-[11px] text-[#E85D3B] tabular-nums w-8 text-right">
                  {Math.round(explodeTarget * 100)}%
                </span>
              </label>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  aria-label={autoSpin ? 'Pause 3D rotation' : 'Resume 3D rotation'}
                  title={autoSpin ? 'Pause rotation' : 'Resume rotation'}
                  className="p-1.5 rounded-[2px] bg-white/5 hover:bg-white/15 border border-white/12 text-zinc-200 transition-colors cursor-pointer"
                >
                  {autoSpin ? (
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExplodeTarget(0);
                    resetCameraFnRef.current?.();
                  }}
                  aria-label="Reset 3D camera view"
                  title="Reset view"
                  className="p-1.5 rounded-[2px] bg-white/5 hover:bg-white/15 border border-white/12 text-zinc-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
