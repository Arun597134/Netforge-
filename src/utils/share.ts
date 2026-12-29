import type { SimEdge, SimNode } from '../sim/types';

export interface SharePayload {
  scenarioId: string;
  nodes: SimNode[];
  edges: SimEdge[];
}

export function encodeTopologyToHash(payload: SharePayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#nf=${b64}`;
}

export function decodeTopologyFromHash(): SharePayload | null {
  try {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith('#nf=')) return null;
    const b64 = hash.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as SharePayload;
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) return null;
    return parsed;
  } catch {
    return null;
  }
}
