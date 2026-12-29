import type { SimEdge, SimNode } from '../sim/types';

export interface SavedArchitecture {
  id: string;
  name: string;
  savedAt: string;
  nodes: SimNode[];
  edges: SimEdge[];
}

const STORAGE_KEY = 'netforge_saved_architectures_v1';

export function listSavedArchitectures(): SavedArchitecture[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedArchitecture[]) : [];
  } catch {
    return [];
  }
}

export function saveArchitectureToLibrary(
  name: string,
  nodes: SimNode[],
  edges: SimEdge[]
): SavedArchitecture[] {
  const cleanName = name.trim() || `Architecture ${new Date().toLocaleTimeString()}`;
  const entry: SavedArchitecture = {
    id: `saved-${Date.now()}`,
    name: cleanName,
    savedAt: new Date().toISOString(),
    nodes: nodes.map((n) => ({ ...n, config: { ...n.config } })),
    edges: edges.map((e) => ({ ...e })),
  };
  const next = [entry, ...listSavedArchitectures()].slice(0, 24);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function deleteSavedArchitecture(id: string): SavedArchitecture[] {
  const next = listSavedArchitectures().filter((a) => a.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
