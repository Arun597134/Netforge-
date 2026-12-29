import * as THREE from 'three';
import { NODE_CATALOG } from '../sim/catalog';
import type { InfraNodeKind, NodeMetrics, SimNode } from '../sim/types';

export interface NodeRig {
  id: string;
  kind: InfraNodeKind;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  labelAnchorY: number;
  update: (
    dt: number,
    timeSec: number,
    metric: NodeMetrics | undefined,
    killed: boolean,
    selected: boolean,
    hovered: boolean,
    isLinkSource: boolean
  ) => void;
  dispose: () => void;
}

// Template D — Warm Editorial Matte Architectural Palette (ZERO neon glow!)
const C_SAGE = new THREE.Color('#6BA38A');
const C_SAND = new THREE.Color('#C9B896');
const C_AMBER = new THREE.Color('#C98C47');
const C_TERRA = new THREE.Color('#DF643F');
const C_DEAD = new THREE.Color('#9E3B2B');
const C_OFF = new THREE.Color('#1D1B1A');
const C_WHITE = new THREE.Color('#ECEAE4');

function matteMat(
  color: string,
  metalness = 0.14,
  roughness = 0.72,
  emissive?: string,
  emissiveIntensity = 0
) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive: emissive ? new THREE.Color(emissive) : new THREE.Color('#000000'),
    emissiveIntensity,
  });
}

function stateAccent(metric: NodeMetrics | undefined, killed: boolean): THREE.Color {
  if (killed) return C_DEAD;
  if (!metric) return C_SAGE;
  if (metric.status === 'dead' || metric.status === 'critical') return C_TERRA;
  if (metric.status === 'elevated') return C_AMBER;
  return C_SAGE;
}

export function buildNodeRig(node: SimNode): NodeRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // Subtle selection / hover champagne frame on the stone plinth floor
  const selGeo = new THREE.RingGeometry(1.06, 1.13, 4);
  const selMat = new THREE.MeshBasicMaterial({
    color: C_SAND,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const selRing = new THREE.Mesh(selGeo, selMat);
  selRing.rotation.x = -Math.PI / 2;
  selRing.rotation.z = Math.PI / 4;
  selRing.position.y = 0.025;
  group.add(selRing);

  // Generous invisible click/drag cylinder
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 2.5, 16),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.y = 1.15;
  hitMesh.userData = { nodeId: node.id };
  group.add(hitMesh);

  let labelAnchorY = 2.4;

  let customUpdate: (
    dt: number,
    t: number,
    m: NodeMetrics | undefined,
    killed: boolean,
    stCol: THREE.Color
  ) => void = () => {};

  switch (node.kind) {
    case 'traffic': {
      // Sleek 3D Desktop Computer Monitor & Stand — requests flow BEHIND the screen!
      const metalMat = matteMat('#2A2926', 0.65, 0.38);
      const bezelMat = matteMat('#1B1B19', 0.35, 0.55);

      // Stand base + neck
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.54), metalMat);
      foot.position.y = 0.03;
      foot.castShadow = true;
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.12), metalMat);
      neck.position.set(0, 0.3, -0.08);
      neck.castShadow = true;
      body.add(foot, neck);

      // Wide curved/angled monitor frame facing slightly toward viewer (+Z, -X)
      const monitorGroup = new THREE.Group();
      monitorGroup.position.set(0, 0.86, 0.02);
      monitorGroup.rotation.y = 0.36;
      body.add(monitorGroup);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.94, 0.08), bezelMat);
      frame.castShadow = true;
      monitorGroup.add(frame);

      // Glowing warm architectural UI screen face
      const screenMat = new THREE.MeshBasicMaterial({ color: '#272623' });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.82), screenMat);
      screen.position.z = 0.042;
      monitorGroup.add(screen);

      // Minimal UI bars on screen (header + CTA button pulsing on click!)
      const uiHeader = new THREE.Mesh(
        new THREE.PlaneGeometry(1.24, 0.12),
        new THREE.MeshBasicMaterial({ color: '#3B3934' })
      );
      uiHeader.position.set(0, 0.27, 0.044);
      const uiCard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.84, 0.34),
        new THREE.MeshBasicMaterial({ color: '#312F2B' })
      );
      uiCard.position.set(-0.18, -0.03, 0.044);
      const ctaMat = new THREE.MeshBasicMaterial({ color: C_SAGE });
      const uiBtn = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.14), ctaMat);
      uiBtn.position.set(0.42, -0.24, 0.045);
      monitorGroup.add(uiHeader, uiCard, uiBtn);

      // Rear signal emitter port on the BACK of the monitor shooting traffic to backend!
      const portMat = new THREE.MeshBasicMaterial({ color: C_SAGE });
      const rearPort = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), portMat);
      rearPort.rotation.z = Math.PI / 2;
      rearPort.position.set(0.14, 0.82, -0.06);
      body.add(rearPort);

      labelAnchorY = 1.9;
      customUpdate = (_dt, t, m, killed, stCol) => {
        const pulse = killed ? 0 : 0.75 + Math.sin(t * 4) * 0.25;
        ctaMat.color.copy(killed ? C_DEAD : stCol);
        portMat.color.copy(killed ? C_DEAD : stCol);
        uiBtn.scale.setScalar(killed ? 0.9 : 0.96 + pulse * 0.06);
      };
      break;
    }

    case 'cdn': {
      // Brushed champagne-metal tiered disc sculpture (matches Template D Edge CDN!)
      const brassMat = matteMat('#B8A887', 0.85, 0.28);
      const darkMat = matteMat('#232220', 0.55, 0.42);
      const d1 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.22, 48), brassMat);
      d1.position.y = 0.14;
      d1.castShadow = true;
      const d2 = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.14, 48), darkMat);
      d2.position.y = 0.34;
      const d3 = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.22, 48), brassMat);
      d3.position.y = 0.54;
      d3.castShadow = true;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.18, 48), brassMat);
      crown.position.y = 0.76;
      crown.castShadow = true;
      body.add(d1, d2, d3, crown);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.84, 0.018, 10, 64),
        new THREE.MeshBasicMaterial({ color: C_SAND, transparent: true, opacity: 0.6 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.62;
      body.add(ring);

      labelAnchorY = 1.85;
      customUpdate = (dt, t, m, killed, stCol) => {
        if (!killed) {
          crown.rotation.y += dt * (0.4 + (m?.utilization ?? 0.2) * 0.7);
          ring.position.y = 0.55 + Math.sin(t * 2) * 0.14;
        }
        (ring.material as THREE.MeshBasicMaterial).color.copy(killed ? C_DEAD : stCol);
      };
      break;
    }

    case 'rateLimiter': {
      // Smoked-stone gate block with terracotta limiter slats
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.15, 0.56), matteMat('#2A2926', 0.35, 0.62));
      frame.position.y = 0.58;
      frame.castShadow = true;
      body.add(frame);

      const slatMat = matteMat('#DF643F', 0.18, 0.52);
      const slats: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.62), slatMat);
        s.position.set(-0.3 + i * 0.2, 0.58, 0);
        body.add(s);
        slats.push(s);
      }

      labelAnchorY = 2.0;
      customUpdate = (_dt, t, m, killed, stCol) => {
        const shedding = (m?.rateLimitedRps ?? 0) > 100;
        slatMat.color.copy(killed ? C_OFF : shedding ? C_TERRA : stCol);
        slats.forEach((sl, i) => {
          sl.scale.y = killed ? 0.18 : shedding ? 0.92 + Math.sin(t * 10 + i) * 0.08 : 0.7;
        });
      };
      break;
    }

    case 'loadBalancer': {
      // Tall smoked-glass monolith column framed by terracotta corner ribs!
      const monolithMat = new THREE.MeshStandardMaterial({
        color: '#22211F',
        metalness: 0.55,
        roughness: 0.28,
      });
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.56, 0.76), monolithMat);
      monolith.position.y = 0.78;
      monolith.castShadow = true;
      body.add(monolith);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), matteMat('#46433D', 0.45, 0.5));
      cap.position.y = 1.62;
      body.add(cap);

      const ribMat = matteMat('#C95C3B', 0.2, 0.55);
      for (const sx of [-0.39, 0.39]) {
        for (const sz of [-0.39, 0.39]) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.56, 0.06), ribMat);
          rib.position.set(sx, 0.78, sz);
          body.add(rib);
        }
      }

      labelAnchorY = 2.35;
      customUpdate = (_dt, t, m, killed, stCol) => {
        ribMat.color.copy(killed ? C_OFF : m?.status === 'critical' ? C_TERRA : C_TERRA);
        ribMat.emissive.copy(killed ? C_OFF : m?.status === 'critical' ? C_TERRA : stCol);
        ribMat.emissiveIntensity = killed ? 0 : m?.status === 'critical' ? 0.4 + Math.abs(Math.sin(t * 7)) * 0.4 : 0.08;
      };
      break;
    }

    case 'circuitBreaker': {
      // Minimal matte charcoal relay block with brushed champagne physical switch lever
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.12, 0.62), matteMat('#2A2926', 0.32, 0.68));
      housing.position.y = 0.56;
      housing.castShadow = true;
      body.add(housing);

      const pivot = new THREE.Group();
      pivot.position.set(0, 0.86, 0.31);
      body.add(pivot);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.12), matteMat('#C9B896', 0.85, 0.26));
      arm.position.y = 0.32;
      pivot.add(arm);

      const handleMat = matteMat('#6BA38A', 0.2, 0.45);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 16), handleMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.y = 0.68;
      pivot.add(handle);

      labelAnchorY = 2.25;
      customUpdate = (dt, _t, m, killed) => {
        const isOpen = m?.circuitState === 'OPEN' || killed;
        const isHalf = m?.circuitState === 'HALF_OPEN';
        const target = isOpen ? 0.95 : isHalf ? 0.42 : -0.22;
        pivot.rotation.x += (target - pivot.rotation.x) * Math.min(1, dt * 8);
        handleMat.color.copy(isOpen ? C_TERRA : isHalf ? C_AMBER : C_SAGE);
      };
      break;
    }

    case 'appServer': {
      // Iconic travertine-limestone architectural server tower with vertical terracotta fins!
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 2.02, 1.04),
        matteMat('#C9C3B6', 0.08, 0.82)
      );
      tower.position.y = 1.01;
      tower.castShadow = true;
      tower.receiveShadow = true;
      body.add(tower);

      // Recessed dark architectural cap & floor collar
      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.88), matteMat('#2A2926', 0.4, 0.6));
      topPlate.position.y = 2.05;
      body.add(topPlate);

      const finMat = matteMat('#CC5A38', 0.14, 0.55);
      const fins: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const fx = -0.4 + i * 0.16;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.56, 1.12), finMat);
        fin.position.set(fx, 1.02, 0);
        body.add(fin);
        fins.push(fin);
      }

      labelAnchorY = 2.7;
      customUpdate = (_dt, t, m, killed) => {
        const activeCount = killed ? 0 : m?.activeInstances ?? node.config.instances;
        const hot = m?.status === 'critical';
        finMat.color.copy(killed ? C_OFF : hot ? C_TERRA : new THREE.Color('#B55237'));
        finMat.emissive.copy(killed ? C_OFF : hot ? C_TERRA : C_AMBER);
        finMat.emissiveIntensity = killed ? 0 : hot ? 0.35 + Math.abs(Math.sin(t * 7)) * 0.35 : 0.04;
        fins.forEach((f, idx) => {
          f.visible = idx < Math.max(2, activeCount);
        });
      };
      break;
    }

    case 'queue': {
      // Modular segmented rust-terracotta architectural block train on champagne rod!
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 12), matteMat('#B8A887', 0.85, 0.25));
      rod.rotation.z = Math.PI / 2;
      rod.position.y = 0.42;
      body.add(rod);

      const segMat = matteMat('#6D352B', 0.16, 0.72);
      const segs: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.74), segMat);
        seg.position.set(-0.56 + i * 0.38, 0.42, 0);
        seg.castShadow = true;
        body.add(seg);
        segs.push(seg);
      }

      labelAnchorY = 1.85;
      customUpdate = (_dt, t, m, killed) => {
        const ratio = killed ? 0 : m?.queueRatio ?? 0.25;
        const activeSegs = Math.max(killed ? 0 : 1, Math.ceil(ratio * 4));
        segs.forEach((seg, idx) => {
          const filled = idx < activeSegs;
          seg.scale.y = filled ? 1 + (ratio > 0.78 ? Math.sin(t * 6 + idx) * 0.06 : 0) : 0.55;
        });
        segMat.color.copy(killed ? C_OFF : ratio > 0.8 ? C_TERRA : new THREE.Color('#7C3F32'));
        segMat.emissive.copy(ratio > 0.8 ? C_TERRA : C_OFF);
        segMat.emissiveIntensity = ratio > 0.8 ? 0.28 : 0;
      };
      break;
    }

    case 'cache': {
      // Flat obsidian stone slab studded with 9 matte terracotta ceramic tiles (exact Template D!)
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 1.42), matteMat('#232220', 0.42, 0.6));
      slab.position.y = 0.21;
      slab.castShadow = true;
      slab.receiveShadow = true;
      body.add(slab);

      const tileMat = matteMat('#DF643F', 0.12, 0.55);
      const tiles: THREE.Mesh[] = [];
      for (let rx = -1; rx <= 1; rx++) {
        for (let rz = -1; rz <= 1; rz++) {
          const tile = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), tileMat);
          tile.position.set(rx * 0.38, 0.46, rz * 0.38);
          tile.castShadow = true;
          body.add(tile);
          tiles.push(tile);
        }
      }

      labelAnchorY = 1.65;
      customUpdate = (_dt, t, m, killed) => {
        const flushed = (m?.effectiveHitRate ?? node.config.hitRate) < 0.25 && !killed;
        tileMat.color.copy(killed ? C_OFF : flushed ? C_AMBER : C_TERRA);
        tiles.forEach((tile, i) => {
          tile.position.y = flushed || killed ? 0.43 : 0.46 + Math.sin(t * 2.5 + i * 0.7) * 0.025;
        });
      };
      break;
    }

    case 'database': {
      // Museum-grade dark marble cylinder banded by wide brushed champagne-metal rings!
      const marbleMat = matteMat('#232321', 0.35, 0.38);
      const ringMat = matteMat('#BFA97E', 0.88, 0.25);

      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 1.56, 48), marbleMat);
      drum.position.y = 0.78;
      drum.castShadow = true;
      drum.receiveShadow = true;
      body.add(drum);

      const bandHeights = [0.22, 0.78, 1.38];
      for (const bh of bandHeights) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.14, 48), ringMat);
        band.position.y = bh;
        body.add(band);
      }

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.08, 48), matteMat('#353430', 0.4, 0.48));
      cap.position.y = 1.6;
      body.add(cap);

      labelAnchorY = 2.38;
      customUpdate = (_dt, t, m, killed) => {
        const hot = m?.status === 'critical' && !killed;
        ringMat.color.copy(killed ? C_DEAD : hot ? C_TERRA : C_SAND);
        ringMat.emissive.copy(killed ? C_DEAD : hot ? C_TERRA : C_OFF);
        ringMat.emissiveIntensity = killed ? 0.25 + Math.abs(Math.sin(t * 7)) * 0.3 : hot ? 0.28 : 0;
        body.rotation.z = killed ? 0.14 : 0;
        body.position.y = killed ? -0.04 : 0;
      };
      break;
    }

    case 'replica': {
      // Compact dark stone cylinder with brushed sage-champagne collar ring
      const marbleMat = matteMat('#252725', 0.32, 0.44);
      const collarMat = matteMat('#6BA38A', 0.55, 0.36);

      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.7, 1.02, 44), marbleMat);
      drum.position.y = 0.51;
      drum.castShadow = true;
      drum.receiveShadow = true;
      body.add(drum);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 44), collarMat);
      collar.position.y = 0.82;
      body.add(collar);

      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.73, 0.09, 44), matteMat('#BFA97E', 0.82, 0.28));
      baseRing.position.y = 0.08;
      body.add(baseRing);

      labelAnchorY = 1.9;
      customUpdate = (_dt, _t, m, killed) => {
        collarMat.color.copy(killed ? C_DEAD : m?.status === 'critical' ? C_TERRA : C_SAGE);
      };
      break;
    }

    case 'dns': {
      // Matte stone compass sphere framed by brushed champagne meridian ring
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.44, 24, 24),
        matteMat('#2A2926', 0.4, 0.52)
      );
      core.position.y = 0.72;
      core.castShadow = true;
      body.add(core);

      const meridianMat = matteMat('#C9B896', 0.85, 0.25);
      const meridian = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.036, 10, 48), meridianMat);
      meridian.position.y = 0.72;
      body.add(meridian);

      const needle = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.52, 8),
        matteMat('#DF643F', 0.2, 0.5)
      );
      needle.position.y = 1.38;
      body.add(needle);

      labelAnchorY = 2.05;
      customUpdate = (dt, _t, m, killed, stCol) => {
        if (!killed) {
          meridian.rotation.y += dt * (0.65 + (m?.utilization ?? 0.2) * 1.2);
          needle.rotation.y -= dt * 0.8;
        }
        meridianMat.color.copy(killed ? C_DEAD : stCol);
      };
      break;
    }

    case 'apiGateway': {
      // Twin dark stone portal pillars with brushed champagne lintel arch
      const pillarMat = matteMat('#282724', 0.35, 0.62);
      const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 0.58), pillarMat);
      leftP.position.set(-0.42, 0.68, 0);
      leftP.castShadow = true;
      const rightP = leftP.clone();
      rightP.position.x = 0.42;

      const lintelMat = matteMat('#BFA97E', 0.85, 0.28);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.2, 0.66), lintelMat);
      lintel.position.y = 1.44;
      lintel.castShadow = true;
      body.add(leftP, rightP, lintel);

      labelAnchorY = 2.1;
      customUpdate = (_dt, _t, m, killed, stCol) => {
        lintelMat.color.copy(killed ? C_DEAD : m?.status === 'critical' ? C_TERRA : stCol);
      };
      break;
    }

    case 'worker': {
      // Interlocking matte travertine & terracotta compute blocks (Worker Pool!)
      const wMat = matteMat('#C5BFB2', 0.12, 0.78);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), wMat);
      b1.position.set(-0.3, 0.42, 0.16);
      b1.castShadow = true;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), wMat);
      b2.position.set(0.3, 0.42, -0.16);
      b2.castShadow = true;
      const b3Mat = matteMat('#DF643F', 0.18, 0.55);
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), b3Mat);
      b3.position.set(0, 0.94, 0);
      b3.castShadow = true;
      body.add(b1, b2, b3);

      labelAnchorY = 1.95;
      customUpdate = (dt, _t, m, killed) => {
        if (!killed) {
          const spd = 0.5 + (m?.utilization ?? 0.2) * 1.4;
          b3.rotation.y += dt * spd;
        }
        b3Mat.color.copy(killed ? C_OFF : m?.status === 'critical' ? C_TERRA : C_AMBER);
      };
      break;
    }

    case 'objectStorage': {
      // Stacked matte limestone & obsidian archive vault blocks (S3)
      const vaultMat = matteMat('#232220', 0.32, 0.58);
      const trimMat = matteMat('#C9B896', 0.82, 0.28);
      for (let i = 0; i < 3; i++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.18 - i * 0.08, 0.4, 1.18 - i * 0.08), vaultMat);
        box.position.y = 0.24 + i * 0.48;
        box.castShadow = true;
        body.add(box);

        const seam = new THREE.Mesh(new THREE.BoxGeometry(1.22 - i * 0.08, 0.05, 1.22 - i * 0.08), trimMat);
        seam.position.y = 0.45 + i * 0.48;
        body.add(seam);
      }

      labelAnchorY = 2.15;
      customUpdate = (_dt, _t, m, killed) => {
        trimMat.color.copy(killed ? C_DEAD : m?.status === 'critical' ? C_TERRA : C_SAND);
      };
      break;
    }

    case 'waf': {
      // Matte dark shielded security monolith wall with terracotta inspection slit
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.38, 0.36), matteMat('#232220', 0.38, 0.56));
      wall.position.y = 0.69;
      wall.castShadow = true;
      body.add(wall);

      const slitMat = matteMat('#DF643F', 0.2, 0.48);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.42), slitMat);
      slit.position.y = 0.86;
      body.add(slit);

      labelAnchorY = 2.1;
      customUpdate = (_dt, t, m, killed, stCol) => {
        slitMat.color.copy(killed ? C_OFF : m?.status === 'critical' ? C_TERRA : C_TERRA);
        slit.scale.x = killed ? 0.2 : 0.92 + Math.sin(t * 5) * 0.06;
        void stCol;
      };
      break;
    }

    case 'pubsub': {
      // Central champagne broadcast prism radiating to 3 receiver nodes
      const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), matteMat('#C9B896', 0.82, 0.28));
      hub.position.y = 0.86;
      hub.castShadow = true;
      body.add(hub);

      const subMat = matteMat('#35332E', 0.25, 0.65);
      const subs: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const ang = (Math.PI * 2 * i) / 3;
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), subMat);
        s.position.set(Math.cos(ang) * 0.72, 0.36, Math.sin(ang) * 0.72);
        s.castShadow = true;
        body.add(s);
        subs.push(s);
      }

      labelAnchorY = 1.95;
      customUpdate = (dt, t, m, killed) => {
        if (!killed) {
          hub.rotation.y += dt * (0.6 + (m?.utilization ?? 0.2) * 1.1);
          subs.forEach((s, i) => {
            s.position.y = 0.36 + Math.sin(t * 3 + i * 1.5) * 0.05;
          });
        }
      };
      break;
    }

    case 'search': {
      // Dark stone index bars topped by a rotating champagne search lens ring
      const barMat = matteMat('#2C2B28', 0.3, 0.68);
      for (let i = 0; i < 3; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.24), barMat);
        bar.position.set(0, 0.22 + i * 0.24, 0);
        bar.castShadow = true;
        body.add(bar);
      }

      const lensMat = matteMat('#C9B896', 0.88, 0.22);
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 12, 40), lensMat);
      lens.position.y = 1.18;
      body.add(lens);

      labelAnchorY = 2.15;
      customUpdate = (dt, _t, m, killed, stCol) => {
        if (!killed) lens.rotation.y += dt * (0.7 + (m?.utilization ?? 0.2) * 1.2);
        lensMat.color.copy(killed ? C_DEAD : stCol);
      };
      break;
    }

    case 'shard': {
      // Split 3-pillar segmented database cluster showing horizontal partitioning
      const pillarMat = matteMat('#242321', 0.36, 0.44);
      const bandMat = matteMat('#DF643F', 0.25, 0.5);
      const offsets = [
        [-0.48, 0.32],
        [0.48, 0.32],
        [0, -0.45],
      ];
      offsets.forEach(([ox, oz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 1.18, 28), pillarMat);
        p.position.set(ox, 0.59, oz);
        p.castShadow = true;
        body.add(p);

        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 28), bandMat);
        b.position.set(ox, 0.88, oz);
        body.add(b);
      });

      labelAnchorY = 2.05;
      customUpdate = (_dt, _t, m, killed) => {
        bandMat.color.copy(killed ? C_DEAD : m?.status === 'critical' ? C_TERRA : C_SAND);
      };
      break;
    }
  }

  return {
    id: node.id,
    kind: node.kind,
    group,
    hitMesh,
    labelAnchorY,
    update(dt, timeSec, metric, killed, selected, hovered, isLinkSource) {
      const stCol = stateAccent(metric, killed);

      if (isLinkSource) {
        selMat.color.copy(C_TERRA);
        selMat.opacity = 0.85;
      } else if (selected) {
        selMat.color.copy(C_WHITE);
        selMat.opacity = 0.75;
      } else if (hovered) {
        selMat.color.copy(C_SAND);
        selMat.opacity = 0.48;
      } else {
        selMat.opacity = 0;
      }

      const isCrit = metric?.status === 'critical' && !killed;
      if (isCrit) {
        body.position.x = Math.sin(timeSec * 36) * 0.02;
        body.position.z = Math.cos(timeSec * 32) * 0.016;
      } else {
        body.position.x *= 0.85;
        body.position.z *= 0.85;
      }

      customUpdate(dt, timeSec, metric, killed, stCol);
    },
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
