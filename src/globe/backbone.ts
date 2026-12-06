import * as THREE from "three";
import { latLngToVector } from "@/globe/layout";

export const CABLE_GEO_URL = "/data/cable-geo.json";

export type CableProperties = {
  id: string;
  name: string;
  color?: string;
  feature_id?: string;
};

export type CableFeature = {
  type: "Feature";
  properties: CableProperties;
  geometry: {
    type: "MultiLineString" | "LineString";
    coordinates: number[][][] | number[][];
  };
};

export type CableCollection = {
  type: "FeatureCollection";
  features: CableFeature[];
};

export const BACKBONE_RADIUS = 1.003;
const HALF_WIDTH = 0.00255;
const STEP = 4.2 * (Math.PI / 180);

function asLineStrings(feature: CableFeature): number[][][] {
  const geom = feature.geometry;
  if (geom.type === "LineString") return [geom.coordinates as number[][]];
  return geom.coordinates as number[][][];
}

function densifyLine(lngLat: number[][]): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const cursor = new THREE.Vector3();
  const next = new THREE.Vector3();
  for (let i = 0; i < lngLat.length - 1; i += 1) {
    const a = lngLat[i];
    const b = lngLat[i + 1];
    if (!a || !b || a.length < 2 || b.length < 2) continue;
    latLngToVector(a[1], a[0], BACKBONE_RADIUS, cursor);
    latLngToVector(b[1], b[0], BACKBONE_RADIUS, next);
    const angle = cursor.angleTo(next);
    if (!Number.isFinite(angle) || angle < 1e-6) continue;
    const steps = Math.max(1, Math.ceil(angle / STEP));
    const start = i === 0 ? 0 : 1;
    for (let step = start; step <= steps; step += 1) {
      const t = step / steps;
      pts.push(
        new THREE.Vector3().copy(cursor).lerp(next, t).normalize().multiplyScalar(BACKBONE_RADIUS),
      );
    }
  }
  return pts;
}

export type BackboneBuffers = {
  positions: Float32Array;
  sides: Float32Array;
  along: Float32Array;
  phase: Float32Array;
  indices: Uint32Array;
};

export function buildBackboneBuffers(collection: CableCollection): BackboneBuffers {
  const centers: THREE.Vector3[][] = [];
  for (const feature of collection.features) {
    for (const line of asLineStrings(feature)) {
      if (!line || line.length < 2) continue;
      const pts = densifyLine(line);
      if (pts.length >= 2) centers.push(pts);
    }
  }

  let samples = 0;
  let indexCount = 0;
  for (const pts of centers) {
    samples += pts.length;
    indexCount += (pts.length - 1) * 6;
  }

  const positions = new Float32Array(samples * 2 * 3);
  const sides = new Float32Array(samples * 2);
  const along = new Float32Array(samples * 2);
  const phase = new Float32Array(samples * 2);
  const indices = new Uint32Array(indexCount);

  const prev = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const radial = new THREE.Vector3();
  let vertex = 0;
  let indexOffset = 0;

  centers.forEach((pts, cableIndex) => {
    const ph = (cableIndex * 0.173) % 1;
    const count = pts.length;
    const base = vertex;
    for (let i = 0; i < count; i += 1) {
      prev.copy(pts[Math.max(0, i - 1)]);
      ahead.copy(pts[Math.min(count - 1, i + 1)]);
      tangent.copy(ahead).sub(prev);
      radial.copy(pts[i]).normalize();
      side.crossVectors(radial, tangent);
      if (side.lengthSq() < 1e-8) side.set(0, 1, 0).cross(radial);
      side.normalize();

      const origin = pts[i];
      const t = i / (count - 1);
      for (const sign of [1, -1]) {
        const o = vertex * 3;
        positions[o] = origin.x + side.x * HALF_WIDTH * sign;
        positions[o + 1] = origin.y + side.y * HALF_WIDTH * sign;
        positions[o + 2] = origin.z + side.z * HALF_WIDTH * sign;
        sides[vertex] = sign;
        along[vertex] = t;
        phase[vertex] = ph;
        vertex += 1;
      }
    }
    for (let i = 0; i < count - 1; i += 1) {
      const a = base + i * 2;
      indices[indexOffset] = a;
      indices[indexOffset + 1] = a + 1;
      indices[indexOffset + 2] = a + 2;
      indices[indexOffset + 3] = a + 1;
      indices[indexOffset + 4] = a + 3;
      indices[indexOffset + 5] = a + 2;
      indexOffset += 6;
    }
  });

  return { positions, sides, along, phase, indices };
}

export function geometryFromBackboneBuffers(buffers: BackboneBuffers): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(buffers.positions, 3));
  geometry.setAttribute("aSide", new THREE.BufferAttribute(buffers.sides, 1));
  geometry.setAttribute("aAlong", new THREE.BufferAttribute(buffers.along, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(buffers.phase, 1));
  geometry.setIndex(new THREE.BufferAttribute(buffers.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildBackboneGeometry(collection: CableCollection): THREE.BufferGeometry {
  return geometryFromBackboneBuffers(buildBackboneBuffers(collection));
}

export async function loadCableCollection(signal?: AbortSignal): Promise<CableCollection> {
  const response = await fetch(CABLE_GEO_URL, { signal });
  if (!response.ok) {
    throw new Error(`cable geo ${response.status}`);
  }
  return (await response.json()) as CableCollection;
}
