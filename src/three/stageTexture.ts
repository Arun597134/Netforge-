import * as THREE from 'three';

export interface StageZoneSpec {
  id: string;
  index: string;
  label: string;
  xNorm: number;
}

export const STAGE_ZONES: StageZoneSpec[] = [
  { id: 'ingress', index: '01', label: 'YOUR COMPUTER', xNorm: 0.1 },
  { id: 'edge', index: '02', label: 'EDGE NETWORK', xNorm: 0.23 },
  { id: 'routing', index: '03', label: 'TRAFFIC ROUTING', xNorm: 0.365 },
  { id: 'compute', index: '04', label: 'BACKEND SERVICES', xNorm: 0.5 },
  { id: 'cache', index: '05', label: 'MEMORY & WORKERS', xNorm: 0.635 },
  { id: 'storage', index: '06', label: 'DATABASE', xNorm: 0.77 },
  { id: 'standby', index: '07', label: 'REPLICA & S3', xNorm: 0.9 },
];

export const STAGE_W = 24.0;
export const STAGE_D = 10.6;

// Subtle borderless architectural floor datum (NO rectangular board!)
export function createStageTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 920;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Matches infinite #131312 studio floor seamlessly so there is NO visible board slab!
  ctx.fillStyle = '#131312';
  ctx.fillRect(0, 0, w, h);

  // Ultra-soft radial studio floor spotlight
  const spot = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.52);
  spot.addColorStop(0, 'rgba(201, 184, 150, 0.045)');
  spot.addColorStop(1, 'rgba(19, 19, 18, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal flow spine behind the computer screen
  ctx.strokeStyle = 'rgba(201, 184, 150, 0.07)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, h * 0.5);
  ctx.lineTo(w * 0.92, h * 0.5);
  ctx.stroke();

  // Minimal zone labels directly on the open studio floor
  STAGE_ZONES.forEach((zone, idx) => {
    const cx = zone.xNorm * w;

    if (idx === 1) {
      // Subtle vertical divider separating "Your Screen" from "Behind The Computer"
      const divX = (STAGE_ZONES[0].xNorm + STAGE_ZONES[1].xNorm) * 0.5 * w;
      ctx.save();
      ctx.strokeStyle = 'rgba(223, 100, 63, 0.22)';
      ctx.setLineDash([8, 10]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(divX, 72);
      ctx.lineTo(divX, h - 72);
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(223, 100, 63, 0.52)';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText('BEHIND THE COMPUTER  →', divX + 16, 74);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(138, 135, 127, 0.45)';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(`${zone.index}  ${zone.label}`, cx, h - 54);

    // Delicate floor crosshair anchor markers
    for (const rowOff of [-175, 0, 175]) {
      const py = h * 0.5 + rowOff;
      ctx.strokeStyle = 'rgba(201, 184, 150, 0.11)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, py);
      ctx.lineTo(cx + 8, py);
      ctx.moveTo(cx, py - 8);
      ctx.lineTo(cx, py + 8);
      ctx.stroke();
    }
  });

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 256;
  rCanvas.height = 128;
  const rctx = rCanvas.getContext('2d')!;
  rctx.fillStyle = '#D8D8D8';
  rctx.fillRect(0, 0, 256, 128);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}
