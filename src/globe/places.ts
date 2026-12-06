import * as THREE from "three";
import { latLngToVector } from "@/globe/layout";

export const LANDING_POINT_GEO_URL = "/data/landing-point-geo.json";

export type LandingPointProperties = {
  id?: string;
  name?: string;
  country?: string;
  is_tbd?: string;
};

export type LandingPointFeature = {
  type: "Feature";
  properties: LandingPointProperties;
  geometry: {
    type: "Point";
    coordinates: number[];
  };
};

export type LandingPointCollection = {
  type: "FeatureCollection";
  features: LandingPointFeature[];
};

export type Place = {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  blurb: string;
};

function slugifyId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function splitPlaceName(rawName: string, country?: string): { name: string; region: string } {
  const parts = rawName
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const name = parts[0] || rawName.trim();
  const rest = parts.slice(1).join(" · ");
  const region = rest || country?.trim() || "海缆登陆站";
  return { name, region };
}

export function normalizeLandingPoints(collection: LandingPointCollection): Place[] {
  const nextPlaces: Place[] = [];
  const seenIds = new Set<string>();

  for (const feature of collection.features ?? []) {
    if (!feature || feature.geometry?.type !== "Point") continue;
    const coords = feature.geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;

    // GeoJSON 标准顺序为 [longitude, latitude]
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;

    const props = feature.properties ?? {};
    const rawName = String(props.name ?? "").trim();
    if (!rawName) continue;

    const baseId =
      String(props.id ?? "").trim() || slugifyId(rawName) || `lp-${nextPlaces.length + 1}`;
    let id = baseId;
    let suffix = 2;
    while (seenIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    seenIds.add(id);

    const { name, region } = splitPlaceName(rawName, props.country);
    nextPlaces.push({
      id,
      name,
      region,
      lat,
      lng,
      blurb: `${region}海底光缆登陆站（${rawName}）。`,
    });
  }

  nextPlaces.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return nextPlaces;
}

export async function loadLandingPointCollection(
  signal?: AbortSignal,
): Promise<LandingPointCollection> {
  const response = await fetch(LANDING_POINT_GEO_URL, { signal });
  if (!response.ok) {
    throw new Error(`landing point geo ${response.status}`);
  }
  return (await response.json()) as LandingPointCollection;
}

export async function loadPlaces(signal?: AbortSignal): Promise<Place[]> {
  const collection = await loadLandingPointCollection(signal);
  return normalizeLandingPoints(collection);
}

export function indexPlaces(places: readonly Place[]): Map<string, Place> {
  return new Map(places.map((place) => [place.id, place]));
}

export function placeToVector(
  place: Pick<Place, "lat" | "lng">,
  radius = 1.02,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  return latLngToVector(place.lat, place.lng, radius, target);
}

export function findPlace(
  places: readonly Place[],
  id: string | null,
): Place | undefined {
  if (!id) return undefined;
  return places.find((place) => place.id === id);
}

export function formatCoord(lat: number, lng: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${ns}   ${Math.abs(lng).toFixed(2)}° ${ew}`;
}