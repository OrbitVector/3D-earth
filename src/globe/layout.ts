import * as THREE from "three";

const DEG = Math.PI / 180;
const VFOV = 40 * DEG;

const _north = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
const _northTan = new THREE.Vector3();
const _east = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _upTan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _mLocal = new THREE.Matrix4();
const _mWorld = new THREE.Matrix4();
const _cam = new THREE.Vector3();
const _offset = new THREE.Vector3();

export type FrameLayout = {
  distance: number;
  camY: number;
  offsetX: number;
  offsetY: number;
};

export function latLngToVector(
  lat: number,
  lng: number,
  radius: number,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  const polar = (90 - lat) * DEG;
  const phi = (lng + 180) * DEG;
  const sinP = Math.sin(polar);
  return target.set(
    -radius * sinP * Math.cos(phi),
    radius * Math.cos(polar),
    radius * sinP * Math.sin(phi),
  );
}

/** Fit the globe in the free area beside the list (or above the mobile sheet). */
export function computeLayout(
  width: number,
  height: number,
  focused: boolean,
  frontTarget: THREE.Vector3,
): FrameLayout {
  const safeW = Math.max(width, 1);
  const safeH = Math.max(height, 1);
  const aspect = safeW / safeH;
  const compact = safeW < 860;
  const hFov = 2 * Math.atan(Math.tan(VFOV / 2) * aspect);
  let distance: number;
  let offsetX = 0;
  let offsetY = 0;
  if (compact) {
    // Portrait: fill the width, and park the sphere in the band above the sheet.
    const halfW = Math.tan(hFov / 2);
    distance = (focused ? 0.62 : 1.02) / halfW;
    const visibleH = 2 * distance * Math.tan(VFOV / 2);
    offsetY = (focused ? 0.2 : 0.2) * visibleH;
  } else {
    const radiusPad = focused ? 0.78 : 1.16;
    const fov = Math.min(VFOV, hFov);
    distance = radiusPad / Math.tan(fov / 2);
    const visibleW = 2 * distance * Math.tan(hFov / 2);
    const panelPx = Math.min(400, safeW * 0.42);
    offsetX = ((panelPx / safeW) * visibleW) / 2;
  }
  const camY = distance * 0.04;
  _cam.set(0, camY, distance);
  _offset.set(offsetX, offsetY, 0);
  frontTarget.copy(_cam).sub(_offset).normalize();
  return { distance, camY, offsetX, offsetY };
}

/**
 * Rotation that brings a lat/lng to the point on the globe closest to the camera,
 * keeping local north as upright as possible.
 */
export function quaternionFacing(
  lat: number,
  lng: number,
  front: THREE.Vector3,
  target: THREE.Quaternion,
): THREE.Quaternion {
  const p = latLngToVector(lat, lng, 1, _p).normalize();
  _northTan.copy(_north).addScaledVector(p, -_north.dot(p));
  if (_northTan.lengthSq() < 1e-8) {
    _northTan.set(-Math.sin(lng * DEG), 0, Math.cos(lng * DEG));
  }
  _northTan.normalize();
  _east.crossVectors(_northTan, p).normalize();

  _upTan.copy(_up).addScaledVector(front, -_up.dot(front));
  if (_upTan.lengthSq() < 1e-8) _upTan.set(1, 0, 0);
  _upTan.normalize();
  _right.crossVectors(_upTan, front).normalize();
  _upTan.crossVectors(front, _right).normalize();

  _mLocal.makeBasis(_east, _northTan, p);
  _mWorld.makeBasis(_right, _upTan, front);
  _mLocal.invert();
  _mWorld.multiply(_mLocal);
  return target.setFromRotationMatrix(_mWorld);
}
