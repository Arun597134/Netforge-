import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Crosshair,
  Film,
  LayoutGrid,
  Link2,
  Route,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import { NODE_CATALOG } from '../sim/catalog';
import { nodeToWorld, snapWorldToStage, worldToNode } from '../sim/layout';
import type { InfraNodeKind } from '../sim/types';
import { useNetForgeStore, type CameraPreset } from '../store/useNetForgeStore';
import { buildNodeRig, type NodeRig } from '../three/buildNodeMesh';
import { createStageTextures, STAGE_D, STAGE_W } from '../three/stageTexture';

interface Pulse3D {
  edgeId: string;
  mesh: THREE.Mesh;
  t: number;
  speed: number;
  willDrop: boolean;
}

interface Spark3D {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface Wave3D {
  mesh: THREE.Mesh;
  life: number;
  maxRadius: number;
}

interface TraceVisual {
  id: string;
  source: string;
  target: string;
  curve: THREE.CatmullRomCurve3;
  tube: THREE.Mesh;
  tubeMat: THREE.MeshBasicMaterial;
  hitTube: THREE.Mesh;
  midpoint: THREE.Vector3;
  severed: boolean;
}

const C_OK = new THREE.Color('#6BA38A');
const C_CACHE = new THREE.Color('#C9B896');
const C_HOT = new THREE.Color('#C98C47');
const C_CRIT = new THREE.Color('#DF643F');
const C_ASYNC = new THREE.Color('#9E5B45');
const C_IDLE = new THREE.Color('#6E695E');
const C_WHITE = new THREE.Color('#ECEAE4');

function fmtRps(v: number): string {
  if (v >= 1000) return `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k`;
  return `${Math.round(v)}`;
}

// Sleek elevated 3D optical data-stream arc flowing smoothly between software services
function buildStreamArc(p0: THREE.Vector3, p3: THREE.Vector3): {
  curve: THREE.CatmullRomCurve3;
  midpoint: THREE.Vector3;
} {
  const dist = p0.distanceTo(p3);
  const arch = Math.min(1.65, Math.max(0.38, dist * 0.13));
  const p1 = p0.clone().lerp(p3, 0.32);
  p1.y = 0.52 + arch * 0.65;
  const p2 = p0.clone().lerp(p3, 0.68);
  p2.y = 0.52 + arch * 0.65;
  const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
  const midpoint = curve.getPoint(0.5);
  return { curve, midpoint };
}

export const NetForgeWorkbench: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const edgeLabelRef = useRef<HTMLDivElement | null>(null);

  const edges = useNetForgeStore((s) => s.edges);
  const selectedEdgeId = useNetForgeStore((s) => s.selectedEdgeId);
  const linkMode = useNetForgeStore((s) => s.linkMode);
  const cameraPreset = useNetForgeStore((s) => s.cameraPreset);
  const showIntro = useNetForgeStore((s) => s.showIntro);
  const rightOpen = useNetForgeStore((s) => s.rightOpen);
  const fitCounter = useNetForgeStore((s) => s.fitCounter);
  const traceActive = useNetForgeStore((s) => s.traceActive);
  const tracePath = useNetForgeStore((s) => s.tracePath);
  const traceStepIdx = useNetForgeStore((s) => s.traceStepIdx);
  const demoRunning = useNetForgeStore((s) => s.demoRunning);

  const setLinkMode = useNetForgeStore((s) => s.setLinkMode);
  const setCameraPreset = useNetForgeStore((s) => s.setCameraPreset);
  const requestFit = useNetForgeStore((s) => s.requestFit);
  const arrangeTopology = useNetForgeStore((s) => s.arrangeTopology);
  const startTrace = useNetForgeStore((s) => s.startTrace);
  const stopTrace = useNetForgeStore((s) => s.stopTrace);
  const startAutoDemo = useNetForgeStore((s) => s.startAutoDemo);
  const stopAutoDemo = useNetForgeStore((s) => s.stopAutoDemo);
  const toggleSeverEdge = useNetForgeStore((s) => s.toggleSeverEdge);
  const deleteEdge = useNetForgeStore((s) => s.deleteEdge);
  const selectEdge = useNetForgeStore((s) => s.selectEdge);
  const addNode = useNetForgeStore((s) => s.addNode);

  const sceneRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    rigs: Map<string, NodeRig>;
    traces: Map<string, TraceVisual>;
    raycaster: THREE.Raycaster;
    boardPlane: THREE.Plane;
    ghostGroup: THREE.Group;
    fitGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null;
  } | null>(null);

  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) ?? null;

  useEffect(() => {
    const container = containerRef.current;
    const labelLayer = labelLayerRef.current;
    if (!container || !labelLayer) return;

    const isMobileViewport = window.innerWidth < 768;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobileViewport,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(isMobileViewport ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isMobileViewport;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    // Warm Editorial Gallery Studio lighting (ZERO neon cyan/emerald!)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#131312');
    scene.fog = new THREE.FogExp2('#131312', 0.0115);

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      180
    );
    camera.position.set(-14, 7.5, 16);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minDistance = 5.5;
    controls.maxDistance = 48;
    controls.target.set(0, 0.5, 0);

    const hemi = new THREE.HemisphereLight('#F2E9D8', '#1A1917', 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF5E6', 2.1);
    keyLight.position.set(12, 24, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    const sd = 20;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#D9CFBF', 0.85);
    fillLight.position.set(-14, 10, 14);
    scene.add(fillLight);

    const rimWarm = new THREE.PointLight('#E6D5B8', 12, 38, 1.3);
    rimWarm.position.set(12, 7, -10);
    scene.add(rimWarm);

    const rimTerra = new THREE.PointLight('#DF643F', 6, 28, 1.5);
    rimTerra.position.set(-11, 5, -9);
    scene.add(rimTerra);

    // Borderless matte warm charcoal gallery floor — everything floats cleanly BEHIND the computer!
    const { map: stageMap, roughnessMap: stageRough } = createStageTextures();
    const studioFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({
        color: '#131312',
        metalness: 0.04,
        roughness: 0.94,
      })
    );
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = -0.01;
    studioFloor.receiveShadow = true;
    scene.add(studioFloor);

    // Subtle flush floor architectural zone labels (NO raised board slab!)
    const floorMarkings = new THREE.Mesh(
      new THREE.PlaneGeometry(STAGE_W, STAGE_D),
      new THREE.MeshStandardMaterial({
        map: stageMap,
        roughnessMap: stageRough,
        metalness: 0.04,
        roughness: 0.94,
      })
    );
    floorMarkings.rotation.x = -Math.PI / 2;
    floorMarkings.position.y = 0.002;
    floorMarkings.receiveShadow = true;
    scene.add(floorMarkings);

    // Real-time 3D Ghost Drop Preview (champagne matte marker)
    const ghostGroup = new THREE.Group();
    ghostGroup.visible = false;
    const ghostPad = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.96, 48),
      new THREE.MeshBasicMaterial({
        color: '#C9B896',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    ghostPad.rotation.x = -Math.PI / 2;
    ghostPad.position.y = 0.05;
    const ghostCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.9, 1.35, 32, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#C9B896',
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ghostCol.position.y = 0.7;
    ghostGroup.add(ghostPad, ghostCol);
    scene.add(ghostGroup);

    interface LabelCache {
      el: HTMLDivElement;
      card: HTMLElement | null;
      dot: HTMLElement | null;
      nameEl: HTMLElement | null;
      loadEl: HTMLElement | null;
      lastName: string;
      lastLoad: string;
      lastBorder: string;
      lastDot: string;
      lastLoadColor: string;
    }

    const rigs = new Map<string, NodeRig>();
    const traces = new Map<string, TraceVisual>();
    const labelEls = new Map<string, LabelCache>();
    const nodeDropAnim = new Map<string, { y: number; vy: number }>();

    const pulses: Pulse3D[] = [];
    const sparks: Spark3D[] = [];
    const waves: Wave3D[] = [];
    const spawnAccum = new Map<string, number>();

    const pulseGeo = new THREE.SphereGeometry(0.115, 8, 8);
    const PULSE_MAT_OK = new THREE.MeshBasicMaterial({ color: '#6BA38A' });
    const PULSE_MAT_CRIT = new THREE.MeshBasicMaterial({ color: '#DF643F' });
    const PULSE_MAT_CACHE = new THREE.MeshBasicMaterial({ color: '#C9B896' });
    const PULSE_MAT_ASYNC = new THREE.MeshBasicMaterial({ color: '#C98C47' });
    const sparkGeo = new THREE.BoxGeometry(0.095, 0.095, 0.095);
    const waveGeo = new THREE.RingGeometry(0.88, 1.0, 36);

    const traceGroup = new THREE.Group();
    scene.add(traceGroup);
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const dragOffset = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    const tmpCamPos = new THREE.Vector3();
    const tmpCamTarget = new THREE.Vector3();

    let hoveredNodeId: string | null = null;
    let draggingNodeId: string | null = null;
    let pointerDownPos = { x: 0, y: 0 };
    let movedDuringDrag = false;

    const stateObj = {
      camera,
      controls,
      rigs,
      traces,
      raycaster,
      boardPlane,
      ghostGroup,
      fitGoal: null as { pos: THREE.Vector3; target: THREE.Vector3 } | null,
    };
    sceneRef.current = stateObj;

    const spawnWave = (wx: number, wz: number, colorHex: string, maxRadius = 3.4) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(waveGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(wx, 0.07, wz);
      fxGroup.add(mesh);
      waves.push({ mesh, life: 1, maxRadius });
    };

    const spawnShatter = (pos: THREE.Vector3, colorHex: string, count = 12) => {
      for (let i = 0; i < count && sparks.length < 180; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex),
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(sparkGeo, mat);
        mesh.position.copy(pos);
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 3.0;
        const vel = new THREE.Vector3(Math.cos(ang) * spd, 1.8 + Math.random() * 2.6, Math.sin(ang) * spd);
        fxGroup.add(mesh);
        sparks.push({ mesh, vel, life: 0.5 + Math.random() * 0.35, maxLife: 0.85 });
      }
    };

    // Editorial pin-drop architectural callout tag (matches Template D!)
    const ensureLabelEl = (id: string): LabelCache => {
      let cached = labelEls.get(id);
      if (!cached) {
        const el = document.createElement('div');
        el.className = 'pointer-events-auto absolute left-0 top-0 flex cursor-pointer select-none flex-col items-center';
        el.style.willChange = 'transform';
        el.innerHTML = `
          <div data-card class="rounded-[4px] border border-[#34332F] bg-[#1A1A18]/95 px-2.5 py-1 shadow-[0_8px_20px_rgba(0,0,0,0.45)] transition-colors hover:border-[#C9B896]">
            <div class="flex items-center gap-1.5 whitespace-nowrap">
              <span data-dot class="h-1.5 w-1.5 rounded-full"></span>
              <span data-name class="text-[10.5px] font-medium tracking-[-0.01em] text-[#ECEAE4]"></span>
            </div>
            <div data-load class="font-mono-num text-[9px] text-[#8A877F]"></div>
          </div>
          <div class="h-3.5 w-[1px] bg-[#6E6B62]/65"></div>
          <div class="h-1 w-1 rounded-full bg-[#C9B896]"></div>
        `;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const st = useNetForgeStore.getState();
          if (st.linkMode) st.handleLinkNodeClick(id);
          else st.selectNode(id);
        });
        labelLayer.appendChild(el);
        cached = {
          el,
          card: el.querySelector('[data-card]'),
          dot: el.querySelector('[data-dot]'),
          nameEl: el.querySelector('[data-name]'),
          loadEl: el.querySelector('[data-load]'),
          lastName: '',
          lastLoad: '',
          lastBorder: '',
          lastDot: '',
          lastLoadColor: '',
        };
        labelEls.set(id, cached);
      }
      return cached;
    };

    // Build / update raised Manhattan PCB copper traces between sockets
    let lastTraceSig = '';
    const rebuildTraces = (simEdges: ReturnType<typeof useNetForgeStore.getState>['edges']) => {
      const alive = new Set(simEdges.map((e) => e.id));
      for (const [id, tr] of Array.from(traces.entries())) {
        if (!alive.has(id)) {
          traceGroup.remove(tr.tube);
          traceGroup.remove(tr.hitTube);
          tr.tube.geometry.dispose();
          tr.hitTube.geometry.dispose();
          tr.tubeMat.dispose();
          traces.delete(id);
        }
      }

      simEdges.forEach((e, idx) => {
        const srcRig = rigs.get(e.source);
        const tgtRig = rigs.get(e.target);
        if (!srcRig || !tgtRig) return;

        const p0 = new THREE.Vector3(srcRig.group.position.x, 0.52, srcRig.group.position.z);
        const p3 = new THREE.Vector3(tgtRig.group.position.x, 0.52, tgtRig.group.position.z);
        const { curve, midpoint } = buildStreamArc(p0, p3);

        const existing = traces.get(e.id);
        if (existing) {
          existing.tube.geometry.dispose();
          existing.hitTube.geometry.dispose();
          existing.tube.geometry = new THREE.TubeGeometry(curve, 28, 0.042, 8, false);
          existing.hitTube.geometry = new THREE.TubeGeometry(curve, 16, 0.25, 6, false);
          existing.curve = curve;
          existing.midpoint = midpoint;
          existing.severed = e.severed;
        } else {
          const tubeMat = new THREE.MeshBasicMaterial({
            color: C_IDLE,
            transparent: true,
            opacity: 0.62,
          });
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.042, 8, false), tubeMat);
          const hitTube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 16, 0.25, 6, false),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
          );
          hitTube.userData = { edgeId: e.id };
          traceGroup.add(tube);
          traceGroup.add(hitTube);
          traces.set(e.id, {
            id: e.id,
            source: e.source,
            target: e.target,
            curve,
            tube,
            tubeMat,
            hitTube,
            midpoint,
            severed: e.severed,
          });
        }
      });
    };

    const setPointerFromEvent = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 || useNetForgeStore.getState().showIntro) return;
      stateObj.fitGoal = null;
      setPointerFromEvent(ev);
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
      movedDuringDrag = false;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        Array.from(rigs.values()).map((r) => r.hitMesh),
        false
      );
      if (hits.length > 0) {
        const nodeId = hits[0].object.userData.nodeId as string;
        if (useNetForgeStore.getState().linkMode) return;
        draggingNodeId = nodeId;
        controls.enabled = false;
        const rig = rigs.get(nodeId);
        if (rig && raycaster.ray.intersectPlane(boardPlane, tmpVec)) {
          dragOffset.copy(rig.group.position).sub(tmpVec);
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (useNetForgeStore.getState().showIntro) return;
      setPointerFromEvent(ev);
      raycaster.setFromCamera(pointer, camera);

      if (draggingNodeId) {
        if (Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y) > 4) {
          movedDuringDrag = true;
        }
        const rig = rigs.get(draggingNodeId);
        if (rig && raycaster.ray.intersectPlane(boardPlane, tmpVec)) {
          const snapped = snapWorldToStage(tmpVec.x + dragOffset.x, tmpVec.z + dragOffset.z);
          rig.group.position.set(snapped.x, 0.25, snapped.z); // lifted slightly off board while sliding!
          ghostGroup.position.set(snapped.x, 0, snapped.z);
          ghostGroup.visible = true;
          const pos2d = worldToNode(snapped.x, snapped.z);
          useNetForgeStore.getState().updateNodePosition(draggingNodeId, pos2d.x, pos2d.y);
          lastTraceSig = '';
        }
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }

      ghostGroup.visible = false;
      const hits = raycaster.intersectObjects(
        Array.from(rigs.values()).map((r) => r.hitMesh),
        false
      );
      if (hits.length > 0) {
        hoveredNodeId = hits[0].object.userData.nodeId as string;
        renderer.domElement.style.cursor = useNetForgeStore.getState().linkMode
          ? 'crosshair'
          : 'pointer';
      } else {
        hoveredNodeId = null;
        const tHits = raycaster.intersectObjects(
          Array.from(traces.values()).map((t) => t.hitTube),
          false
        );
        renderer.domElement.style.cursor = tHits.length > 0 ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const wasDragging = draggingNodeId !== null;
      const draggedId = draggingNodeId;
      draggingNodeId = null;
      controls.enabled = true;
      ghostGroup.visible = false;

      if (wasDragging && movedDuringDrag && draggedId) {
        const rig = rigs.get(draggedId);
        if (rig) {
          const snapped = snapWorldToStage(rig.group.position.x, rig.group.position.z);
          rig.group.position.set(snapped.x, 0, snapped.z);
          spawnWave(snapped.x, snapped.z, '#38BDF8', 2.4);
          const pos2d = worldToNode(snapped.x, snapped.z);
          useNetForgeStore.getState().updateNodePosition(draggedId, pos2d.x, pos2d.y);
          lastTraceSig = '';
        }
        return;
      }

      if (useNetForgeStore.getState().showIntro) return;
      if (Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y) <= 6) {
        setPointerFromEvent(ev);
        raycaster.setFromCamera(pointer, camera);

        const nodeHits = raycaster.intersectObjects(
          Array.from(rigs.values()).map((r) => r.hitMesh),
          false
        );
        const st = useNetForgeStore.getState();
        if (nodeHits.length > 0) {
          const nodeId = nodeHits[0].object.userData.nodeId as string;
          if (st.linkMode) st.handleLinkNodeClick(nodeId);
          else st.selectNode(nodeId);
          return;
        }

        const edgeHits = raycaster.intersectObjects(
          Array.from(traces.values()).map((t) => t.hitTube),
          false
        );
        if (edgeHits.length > 0) {
          st.selectEdge(edgeHits[0].object.userData.edgeId as string);
          return;
        }

        if (st.linkMode) st.setLinkMode(false);
        st.selectNode(null);
        st.selectEdge(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // 60 FPS Render Loop
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      elapsed += dt;

      const st = useNetForgeStore.getState();
      const frame = st.replayIndex !== null ? st.history[st.replayIndex]?.frame : st.frame;
      const isPaused = !st.running && st.replayIndex === null;

      // Sync 3D modules onto PCB sockets (with physical drop-in bounce!)
      const aliveIds = new Set(st.nodes.map((n) => n.id));
      for (const [id, rig] of Array.from(rigs.entries())) {
        if (!aliveIds.has(id)) {
          scene.remove(rig.group);
          rig.dispose();
          rigs.delete(id);
          const lbl = labelEls.get(id);
          if (lbl) {
            lbl.el.remove();
            labelEls.delete(id);
          }
        }
      }

      for (const n of st.nodes) {
        let rig = rigs.get(n.id);
        if (!rig || rig.kind !== n.kind) {
          if (rig) {
            scene.remove(rig.group);
            rig.dispose();
          }
          rig = buildNodeRig(n);
          const wPos = nodeToWorld(n);
          rig.group.position.set(wPos.x, 3.2, wPos.z);
          scene.add(rig.group);
          rigs.set(n.id, rig);
          nodeDropAnim.set(n.id, { y: 3.2, vy: 0 });
          lastTraceSig = '';
        } else if (draggingNodeId !== n.id) {
          const wPos = nodeToWorld(n);
          rig.group.position.x += (wPos.x - rig.group.position.x) * Math.min(1, dt * 10);
          rig.group.position.z += (wPos.z - rig.group.position.z) * Math.min(1, dt * 10);
        }

        // Physical spring drop-and-seat animation into PCB socket!
        const drop = nodeDropAnim.get(n.id);
        if (drop && draggingNodeId !== n.id) {
          drop.vy -= 28 * dt;
          drop.y += drop.vy * dt;
          if (drop.y <= 0) {
            drop.y = 0;
            if (Math.abs(drop.vy) > 1.8) {
              drop.vy = -drop.vy * 0.28;
            } else {
              nodeDropAnim.delete(n.id);
              spawnWave(rig.group.position.x, rig.group.position.z, '#38BDF8', 2.2);
            }
          }
          rig.group.position.y = drop.y;
        }

        rig.update(
          isPaused ? 0 : dt,
          elapsed,
          frame?.nodes[n.id],
          n.config.killed,
          st.selectedNodeId === n.id,
          hoveredNodeId === n.id,
          st.linkSourceId === n.id
        );
      }

      // Rebuild Manhattan PCB copper traces when topology moves
      const sig =
        st.edges.map((e) => `${e.id}:${e.source}:${e.target}:${e.severed ? 1 : 0}`).join('|') +
        '#' +
        st.nodes.map((n) => `${n.id}:${Math.round(n.x / 4)},${Math.round(n.y / 4)}`).join('|');
      if (sig !== lastTraceSig) {
        lastTraceSig = sig;
        rebuildTraces(st.edges);
      }

      // Dynamic copper trace lighting
      for (const e of st.edges) {
        const tr = traces.get(e.id);
        if (!tr) continue;
        const em = frame?.edges[e.id];
        if (st.selectedEdgeId === e.id) {
          tr.tubeMat.color.copy(C_WHITE);
          tr.tubeMat.opacity = 1;
        } else if (e.severed) {
          tr.tubeMat.color.copy(C_CRIT);
          tr.tubeMat.opacity = 0.25 + Math.abs(Math.sin(elapsed * 5)) * 0.22;
        } else if (!em || em.rps < 20) {
          tr.tubeMat.color.copy(C_IDLE);
          tr.tubeMat.opacity = 0.52;
        } else if (em.errorRps / Math.max(1, em.rps) > 0.12) {
          tr.tubeMat.color.copy(C_CRIT);
          tr.tubeMat.opacity = 0.9;
        } else if (em.utilization > 0.92) {
          tr.tubeMat.color.copy(C_HOT);
          tr.tubeMat.opacity = 0.85;
        } else if (em.asyncRps / Math.max(1, em.rps) > 0.45) {
          tr.tubeMat.color.copy(C_ASYNC);
          tr.tubeMat.opacity = 0.82;
        } else if (em.cacheHitRps / Math.max(1, em.rps) > 0.3) {
          tr.tubeMat.color.copy(C_CACHE);
          tr.tubeMat.opacity = 0.82;
        } else {
          tr.tubeMat.color.copy(C_OK);
          tr.tubeMat.opacity = 0.72;
        }
      }

      // Consume chaos shockwaves & shatters
      const bursts = st.consumeBursts();
      for (const b of bursts) {
        const w = nodeToWorld({ x: b.x, y: b.y });
        if (b.kind === 'shockwave') spawnWave(w.x, w.z, b.color, 3.8);
        else spawnShatter(new THREE.Vector3(w.x, 1.0, w.z), b.color, 18);
      }

      // Spawn glowing signal pulses racing down PCB copper traces!
      if (frame && !isPaused) {
        for (const e of st.edges) {
          if (e.severed) continue;
          const tr = traces.get(e.id);
          const em = frame.edges[e.id];
          if (!tr || !em || em.rps < 15) continue;

          const rate = Math.min(18, Math.max(1.2, Math.pow(em.rps / 350, 0.72)));
          const acc = (spawnAccum.get(e.id) ?? 0) + rate * dt * st.speed;
          const count = Math.floor(acc);
          spawnAccum.set(e.id, acc - count);

          const errProb = em.errorRps / Math.max(1, em.rps);
          const asyncProb = em.asyncRps / Math.max(1, em.rps);
          const cacheProb = em.cacheHitRps / Math.max(1, em.rps);

          const maxPulses = isMobileViewport ? 65 : 160;
          for (let i = 0; i < count && pulses.length < maxPulses; i++) {
            const roll = Math.random();
            let pulseMat = PULSE_MAT_OK;
            let willDrop = false;
            if (roll < errProb) {
              pulseMat = PULSE_MAT_CRIT;
              willDrop = true;
            } else if (roll < errProb + asyncProb) {
              pulseMat = PULSE_MAT_ASYNC;
            } else if (roll < errProb + asyncProb + cacheProb * 0.85) {
              pulseMat = PULSE_MAT_CACHE;
            } else if (em.utilization > 0.86) {
              pulseMat = PULSE_MAT_CRIT;
            }
            const pMesh = new THREE.Mesh(pulseGeo, pulseMat);
            fxGroup.add(pMesh);
            pulses.push({
              edgeId: e.id,
              mesh: pMesh,
              t: 0,
              speed: Math.max(0.28, Math.min(1.45, 1.05 / (1 + em.latencyMs / 240))) * (0.85 + Math.random() * 0.3),
              willDrop,
            });
          }
        }
      }

      // Advance pulses along PCB tracks
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        const tr = traces.get(p.edgeId);
        if (!tr || tr.severed) {
          fxGroup.remove(p.mesh);
          pulses.splice(i, 1);
          continue;
        }
        if (!isPaused) p.t += p.speed * dt;
        if (p.t >= 1) {
          if (p.willDrop) {
            const endPt = tr.curve.getPoint(0.98, tmpVec);
            spawnShatter(new THREE.Vector3(endPt.x, 0.55, endPt.z), '#FF3B4E', 6);
          }
          fxGroup.remove(p.mesh);
          pulses.splice(i, 1);
          continue;
        }
        tr.curve.getPoint(p.t, tmpVec);
        p.mesh.position.copy(tmpVec);
        p.mesh.scale.setScalar(p.willDrop ? 1.25 : 0.94);
      }

      // Advance shockwaves
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        w.life -= dt * 1.18;
        if (w.life <= 0) {
          fxGroup.remove(w.mesh);
          (w.mesh.material as THREE.Material).dispose();
          waves.splice(i, 1);
          continue;
        }
        const rad = 0.8 + (1 - w.life) * w.maxRadius;
        w.mesh.scale.set(rad, rad, 1);
        (w.mesh.material as THREE.MeshBasicMaterial).opacity = w.life * 0.72;
      }

      // Advance sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          fxGroup.remove(sp.mesh);
          (sp.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
          continue;
        }
        sp.vel.y -= 9.5 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.x += dt * 8;
        sp.mesh.rotation.y += dt * 6;
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, sp.life / sp.maxLife);
      }

      // === MASSIVE CINEMATIC 3D INTRO DOLLY ORBIT ===
      if (st.showIntro) {
        const sweep = elapsed * 0.22;
        const cx = Math.sin(sweep) * 16.5;
        const cz = Math.cos(sweep) * 11.5 + 4.2;
        const cy = 5.4 + Math.sin(sweep * 0.7) * 1.4;
        tmpCamPos.set(cx, cy, cz);
        tmpCamTarget.set(Math.sin(sweep * 0.5) * 2.5, 0.75, 0);
        camera.position.lerp(tmpCamPos, Math.min(1, dt * 3));
        controls.target.lerp(tmpCamTarget, Math.min(1, dt * 3));
      } else if (stateObj.fitGoal) {
        const a = Math.min(1, dt * 5.8);
        camera.position.lerp(stateObj.fitGoal.pos, a);
        controls.target.lerp(stateObj.fitGoal.target, a);
        if (
          camera.position.distanceTo(stateObj.fitGoal.pos) < 0.06 &&
          controls.target.distanceTo(stateObj.fitGoal.target) < 0.05
        ) {
          stateObj.fitGoal = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Projected compact silkscreen badges (hidden during cinematic intro for maximum 3D impact!)
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      for (const n of st.nodes) {
        const rig = rigs.get(n.id);
        if (!rig) continue;
        const lc = ensureLabelEl(n.id);
        if (st.showIntro) {
          if (lc.el.style.opacity !== '0') {
            lc.el.style.opacity = '0';
            lc.el.style.pointerEvents = 'none';
          }
          continue;
        }
        tmpVec.set(rig.group.position.x, rig.labelAnchorY + rig.group.position.y, rig.group.position.z);
        tmpVec.project(camera);
        if (tmpVec.z > 1) {
          lc.el.style.opacity = '0';
          continue;
        }
        const sx = (tmpVec.x * 0.5 + 0.5) * cw;
        const sy = (-tmpVec.y * 0.5 + 0.5) * ch;
        lc.el.style.opacity = '1';
        lc.el.style.pointerEvents = 'auto';
        lc.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;

        const m = frame?.nodes[n.id];
        const status = m?.status ?? (n.config.killed ? 'dead' : 'nominal');
        const col =
          status === 'dead' || status === 'critical'
            ? '#DF643F'
            : status === 'elevated'
              ? '#C98C47'
              : '#6BA38A';
        if (lc.dot && lc.lastDot !== col) {
          lc.dot.style.backgroundColor = col;
          lc.lastDot = col;
        }
        const regTag =
          n.config.region === 'india-south'
            ? ' · IN'
            : n.config.region === 'eu-west'
              ? ' · EU'
              : '';
        const nextName = `${n.config.label}${regTag}`;
        if (lc.nameEl && lc.lastName !== nextName) {
          lc.nameEl.textContent = nextName;
          lc.lastName = nextName;
        }
        const nextLoad = n.config.killed
          ? 'Offline'
          : `${fmtRps(m?.incomingRps ?? 0)} rps · ${Math.round(m?.latencyMs ?? n.config.baseLatencyMs)}ms`;
        const nextLoadCol = status === 'critical' || status === 'dead' ? '#DF643F' : '#8A877F';
        if (lc.loadEl) {
          if (lc.lastLoad !== nextLoad) {
            lc.loadEl.textContent = nextLoad;
            lc.lastLoad = nextLoad;
          }
          if (lc.lastLoadColor !== nextLoadCol) {
            lc.loadEl.style.color = nextLoadCol;
            lc.lastLoadColor = nextLoadCol;
          }
        }
        const nextBorder =
          st.selectedNodeId === n.id
            ? '#C9B896'
            : status === 'critical' || status === 'dead'
              ? '#DF643F'
              : '#34332F';
        if (lc.card && lc.lastBorder !== nextBorder) {
          lc.card.style.borderColor = nextBorder;
          lc.lastBorder = nextBorder;
        }
      }

      // Edge inline pill
      const edgePill = edgeLabelRef.current;
      if (edgePill) {
        if (st.selectedEdgeId && !st.showIntro) {
          const tr = traces.get(st.selectedEdgeId);
          if (tr) {
            tmpVec.set(tr.midpoint.x, 0.45, tr.midpoint.z);
            tmpVec.project(camera);
            if (tmpVec.z <= 1) {
              const sx = (tmpVec.x * 0.5 + 0.5) * cw;
              const sy = (-tmpVec.y * 0.5 + 0.5) * ch;
              edgePill.style.opacity = '1';
              edgePill.style.pointerEvents = 'auto';
              edgePill.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -120%)`;
            }
          }
        } else {
          edgePill.style.opacity = '0';
          edgePill.style.pointerEvents = 'none';
        }
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      stageMap.dispose();
      stageRough.dispose();
      for (const rig of rigs.values()) rig.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      labelLayer.innerHTML = '';
      sceneRef.current = null;
    };
  }, []);

  // Swoop smoothly into ergonomic full-board Workbench view when leaving Intro or fitting camera!
  useEffect(() => {
    const s = sceneRef.current;
    const el = containerRef.current;
    if (!s || !el || showIntro) return;

    const st = useNetForgeStore.getState();
    const cw = Math.max(600, el.clientWidth);
    const rightInset = st.rightOpen ? 318 : 0;
    const offsetFrac = (rightInset * 0.5) / cw;

    const dist = st.rightOpen ? 30.2 : 23.6;
    const horizontalWorldSpan = dist * 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.aspect;
    const target = new THREE.Vector3(offsetFrac * horizontalWorldSpan, 0.3, 0.65);

    let pos: THREE.Vector3;
    if (st.cameraPreset === 'top') {
      pos = new THREE.Vector3(target.x, dist * 1.15, target.z + 1.4);
    } else if (st.cameraPreset === 'side') {
      pos = new THREE.Vector3(target.x, dist * 0.28, target.z + dist * 0.96);
    } else {
      // Hero 3/4 ECE Workbench Angle showcasing full PCB board, pins & components!
      pos = new THREE.Vector3(target.x, dist * 0.56, target.z + dist * 0.8);
    }

    s.fitGoal = { pos, target };
  }, [showIntro, fitCounter, cameraPreset, rightOpen]);

  // Smooth 3D camera ride-along during "Trace 1 Request"
  useEffect(() => {
    const s = sceneRef.current;
    if (!s || !traceActive || tracePath.length === 0) return;
    const step = tracePath[traceStepIdx];
    const node = useNetForgeStore.getState().nodes.find((n) => n.id === step?.nodeId);
    if (!node) return;
    const w = nodeToWorld(node);
    const target = new THREE.Vector3(w.x, 0.75, w.z);
    const pos = new THREE.Vector3(w.x - 1.2, 4.4, w.z + 6.8);
    s.fitGoal = { pos, target };
  }, [traceActive, traceStepIdx, tracePath]);

  // Tactile Drag-Over Ghost Socket Preview straight from the Bottom Component Tray!
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const s = sceneRef.current;
    const el = containerRef.current;
    if (!s || !el) return;
    const rect = el.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    s.raycaster.setFromCamera(ndc, s.camera);
    const hit = new THREE.Vector3();
    if (s.raycaster.ray.intersectPlane(s.boardPlane, hit)) {
      const snapped = snapWorldToStage(hit.x, hit.z);
      s.ghostGroup.position.set(snapped.x, 0, snapped.z);
      s.ghostGroup.visible = true;
    }
  };

  const handleDragLeave = () => {
    if (sceneRef.current) sceneRef.current.ghostGroup.visible = false;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const s = sceneRef.current;
    const el = containerRef.current;
    if (s) s.ghostGroup.visible = false;
    const kind = e.dataTransfer.getData('application/netforge-kind') as InfraNodeKind;
    if (!kind || !s || !el) return;

    const rect = el.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    s.raycaster.setFromCamera(ndc, s.camera);
    const hit = new THREE.Vector3();
    if (s.raycaster.ray.intersectPlane(s.boardPlane, hit)) {
      const snapped = snapWorldToStage(hit.x, hit.z);
      const p2d = worldToNode(snapped.x, snapped.z);
      addNode(kind, p2d.x, p2d.y);
    } else {
      addNode(kind);
    }
  };

  return (
    <div
      className="relative h-full w-full flex-1 overflow-hidden bg-[#131312]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      <div ref={labelLayerRef} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />

      {/* Selected PCB Copper Trace Pill */}
      <div
        ref={edgeLabelRef}
        className="glass-panel absolute left-0 top-0 z-20 flex items-center gap-1 rounded-[7px] px-1.5 py-1 opacity-0 transition-opacity"
        style={{ pointerEvents: 'none' }}
      >
        {selectedEdge && (
          <>
            <button
              type="button"
              onClick={() => toggleSeverEdge(selectedEdge.id)}
              className={`flex items-center gap-1 rounded-[4px] px-2 py-1 font-mono-num text-[9.5px] font-medium ${
                selectedEdge.severed
                  ? 'bg-[#6BA38A]/18 text-[#6BA38A]'
                  : 'bg-[#DF643F]/18 text-[#DF643F]'
              }`}
            >
              {selectedEdge.severed ? <Link2 className="h-3 w-3" /> : <Scissors className="h-3 w-3" />}
              {selectedEdge.severed ? 'RECONNECT' : 'CUT LINK'}
            </button>
            <button
              type="button"
              onClick={() => deleteEdge(selectedEdge.id)}
              className="flex h-6 w-6 items-center justify-center rounded bg-white/[0.06] text-[#9BA3B5] hover:text-[#FF3B4E]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => selectEdge(null)}
              className="flex h-6 w-6 items-center justify-center rounded text-[#7D8596] hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </>
        )}
      </div>

      {/* Minimal Top-Left Tools */}
      {!showIntro && (
        <div data-tour="canvas-controls" className="absolute left-2 right-2 top-2.5 z-20 flex flex-wrap items-center gap-1 sm:left-4 sm:right-auto sm:top-4 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setLinkMode(!linkMode)}
            className={`glass-panel flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 font-mono-num text-[10px] font-medium uppercase tracking-[0.06em] transition-all ${
              linkMode
                ? 'border-[#C9B896] bg-[#C9B896]/15 text-[#ECEAE4]'
                : 'text-[#A8A49B] hover:border-[#4A4842] hover:text-[#ECEAE4]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{linkMode ? 'Linking…' : 'Link'}</span>
          </button>

          <button
            type="button"
            onClick={arrangeTopology}
            title="Auto-arrange services across architecture tiers"
            className="glass-panel flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 font-mono-num text-[10px] font-medium uppercase tracking-[0.06em] text-[#A8A49B] transition-all hover:border-[#4A4842] hover:text-[#ECEAE4]"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Arrange</span>
          </button>

          <div className="glass-panel flex h-8 items-center rounded-[5px] p-0.5 font-mono-num text-[9.5px] font-medium">
            {(['iso', 'top', 'side'] as CameraPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCameraPreset(p)}
                className={`h-7 rounded-[3px] px-2 uppercase transition-colors ${
                  cameraPreset === p
                    ? 'bg-[#2C2B27] text-[#ECEAE4]'
                    : 'text-[#7A7770] hover:text-[#ECEAE4]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => (traceActive ? stopTrace() : startTrace())}
            title="Follow a single user request hop-by-hop in 3D"
            className={`glass-panel flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 font-mono-num text-[10px] font-medium uppercase tracking-[0.06em] transition-all ${
              traceActive
                ? 'border-[#DF643F] bg-[#DF643F]/20 text-[#ECEAE4]'
                : 'text-[#C9B896] hover:border-[#C9B896]/60 hover:text-[#ECEAE4]'
            }`}
          >
            <Route className="h-3.5 w-3.5" />
            <span>{traceActive ? 'Stop Trace' : 'Trace 1 Req'}</span>
          </button>

          <button
            type="button"
            onClick={() => (demoRunning ? stopAutoDemo() : startAutoDemo())}
            title="Play 15-second scripted chaos & recovery showcase"
            className={`glass-panel flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 font-mono-num text-[10px] font-medium uppercase tracking-[0.06em] transition-all ${
              demoRunning
                ? 'border-[#DF643F] bg-[#DF643F]/20 text-[#ECEAE4]'
                : 'text-[#6BA38A] hover:border-[#6BA38A]/60 hover:text-[#ECEAE4]'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span>{demoRunning ? 'Stop Demo' : 'Auto-Demo'}</span>
          </button>

          <button
            type="button"
            onClick={requestFit}
            title="Frame full 3D architecture"
            className="glass-panel flex h-8 items-center justify-center rounded-[5px] px-2 text-[#A8A49B] transition-all hover:border-[#4A4842] hover:text-[#ECEAE4]"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Subtle warm gallery vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 60%, rgba(12,12,11,0.52) 100%)',
        }}
      />
    </div>
  );
};
