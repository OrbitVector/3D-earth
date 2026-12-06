import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { computeLayout, latLngToVector, quaternionFacing } from "@/globe/layout";
import { BACKBONE_RADIUS, buildBackboneGeometry, loadCableCollection } from "@/globe/backbone";
import type { Place } from "@/globe/places";
import {
  atmosphereFragment,
  atmosphereVertex,
  backboneFragment,
  backboneVertex,
  cloudFragment,
  cloudVertex,
  earthFragment,
  earthVertex,
  landingFragment,
  landingVertex,
  starFragment,
  starVertex,
} from "@/globe/shaders";

export type GlobeCanvasProps = {
  places: readonly Place[];
  placeById: ReadonlyMap<string, Place>;
  selectedId: string | null;
  focusNonce: number;
  hoveredId: string | null;
  autoRotate: boolean;
  reducedMotion: boolean;
  showBackbone: boolean;
  labelEl: RefObject<HTMLDivElement | null>;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onSpinningChange: (spinning: boolean) => void;
  onReady: () => void;
};

const SUN = new THREE.Vector3(0.62, 0.32, 0.72).normalize();
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const PIN = "#f4f1ea";
const HALO = "#c9d6df";

const handlers = {
  hover: (_id: string | null) => {},
  select: (_id: string | null) => {},
  moved: 0,
};

const noRaycast = () => {
  /* stars, clouds, and halos are not click targets */
};

type EarthMaps = {
  day: THREE.Texture;
  night: THREE.Texture;
  water: THREE.Texture;
  clouds: THREE.Texture;
};

function useEarthMaps() {
  const [maps, setMaps] = useState<EarthMaps | null>(null);
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const urls = [
      "/textures/earth-day.jpg",
      "/textures/earth-night.jpg",
      "/textures/earth-water.png",
      "/textures/earth-clouds.jpg",
    ];
    void Promise.all(urls.map((url) => loader.loadAsync(url))).then((textures) => {
      if (cancelled) {
        textures.forEach((tex) => tex.dispose());
        return;
      }
      const [day, night, water, clouds] = textures;
      day.colorSpace = THREE.SRGBColorSpace;
      night.colorSpace = THREE.SRGBColorSpace;
      water.colorSpace = THREE.NoColorSpace;
      clouds.colorSpace = THREE.NoColorSpace;
      const maxAniso = gl.capabilities.getMaxAnisotropy();
      for (const tex of textures) tex.anisotropy = maxAniso;
      setMaps({ day, night, water, clouds });
    });
    return () => {
      cancelled = true;
    };
  }, [gl]);
  return maps;
}

function Stars() {
  const geometry = useMemo(() => {
    const count = 680;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const radius = 18 + Math.random() * 28;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      const cool = 0.8 + Math.random() * 0.2;
      colors[i * 3] = cool;
      colors[i * 3 + 1] = cool;
      colors[i * 3 + 2] = Math.min(1, cool + 0.05);
      sizes[i] = 0.65 + Math.random() * 1.45;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    return geo;
  }, []);

  return (
    <points geometry={geometry} raycast={noRaycast}>
      <shaderMaterial
        vertexShader={starVertex}
        fragmentShader={starFragment}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}

function Earth({ maps }: { maps: EarthMaps | null }) {
  const uniforms = useMemo(
    () => ({
      dayMap: { value: maps?.day ?? null },
      nightMap: { value: maps?.night ?? null },
      specMap: { value: maps?.water ?? null },
      sunDirection: { value: SUN },
    }),
    [maps],
  );
  if (maps) {
    uniforms.dayMap.value = maps.day;
    uniforms.nightMap.value = maps.night;
    uniforms.specMap.value = maps.water;
  }

  if (!maps) {
    return (
      <mesh raycast={noRaycast}>
        <sphereGeometry args={[1, 48, 36]} />
        <meshBasicMaterial color="#16344c" />
      </mesh>
    );
  }

  return (
    <mesh raycast={noRaycast}>
      <sphereGeometry args={[1, 48, 36]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={earthVertex}
        fragmentShader={earthFragment}
      />
    </mesh>
  );
}

function Clouds({ map }: { map: THREE.Texture }) {
  const ref = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(
    () => ({
      cloudMap: { value: map },
      sunDirection: { value: SUN },
    }),
    [map],
  );
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += Math.min(delta, 0.05) * 0.012;
  });
  return (
    <mesh ref={ref} scale={1.012} raycast={noRaycast} renderOrder={2}>
      <sphereGeometry args={[1, 48, 36]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={cloudVertex}
        fragmentShader={cloudFragment}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

function BackboneLayer({ reduced }: { reduced: boolean }) {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: backboneVertex,
        fragmentShader: backboneFragment,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    [],
  );

  useEffect(() => {
    const abort = new AbortController();
    void loadCableCollection(abort.signal)
      .then((collection) => {
        const next = buildBackboneGeometry(collection);
        if (abort.signal.aborted) {
          next.dispose();
          return;
        }
        setGeometry(next);
      })
      .catch(() => {
        /* layer stays hidden if the public geo file is missing */
      });
    return () => {
      abort.abort();
    };
  }, []);

  useEffect(
    () => () => {
      material.dispose();
    },
    [material],
  );

  useEffect(
    () => () => {
      geometry?.dispose();
    },
    [geometry],
  );

  useFrame(({ clock }) => {
    material.uniforms.uTime.value = reduced ? 0 : clock.elapsedTime;
  });

  if (!geometry) return null;

  return (
    <mesh
      geometry={geometry}
      material={material}
      raycast={noRaycast}
      renderOrder={2}
      frustumCulled={false}
    />
  );
}

function Atmosphere() {
  return (
    <mesh scale={1.08} raycast={noRaycast} renderOrder={1}>
      <sphereGeometry args={[1, 36, 24]} />
      <shaderMaterial
        vertexShader={atmosphereVertex}
        fragmentShader={atmosphereFragment}
        transparent
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

function LandingPointCloud({ places }: { places: readonly Place[] }) {
  const { gl, size } = useThree();
  const geometry = useMemo(() => {
    const positions = new Float32Array(places.length * 3);
    const pos = new THREE.Vector3();
    for (let i = 0; i < places.length; i += 1) {
      const place = places[i];
      latLngToVector(place.lat, place.lng, BACKBONE_RADIUS, pos);
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.computeBoundingSphere();
    return geo;
  }, [places]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 20 } },
        vertexShader: landingVertex,
        fragmentShader: landingFragment,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    [],
  );

  useEffect(() => {
    material.uniforms.uScale.value = Math.max(size.height, 1) * gl.getPixelRatio() * 0.025;
  }, [gl, material, size.height]);

  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );

  useEffect(
    () => () => {
      material.dispose();
    },
    [material],
  );

  if (places.length === 0) return null;

  return <points geometry={geometry} material={material} raycast={noRaycast} renderOrder={2} />;
}

function ActiveMarker({
  place,
  selected,
  hovered,
}: {
  place: Place;
  selected: boolean;
  hovered: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const position = useMemo(
    () => latLngToVector(place.lat, place.lng, BACKBONE_RADIUS),
    [place.lat, place.lng],
  );
  const orient = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), position.clone().normalize());
    return q;
  }, [position]);
  const world = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, clock }) => {
    if (!group.current) return;
    group.current.getWorldPosition(world);
    const dist = camera.position.distanceTo(world);
    const fit = THREE.MathUtils.clamp(dist / 2.6, 0.75, 1.55);
    group.current.scale.setScalar(fit);
    if (!halo.current) return;
    const pulse = 1 + Math.sin(clock.elapsedTime * 1.7) * 0.08;
    const emphasis = selected ? 1.45 : hovered ? 1.18 : 1;
    halo.current.scale.setScalar(pulse * emphasis);
  });

  return (
    <group ref={group} position={position} quaternion={orient}>
      <mesh raycast={noRaycast} renderOrder={2}>
        <ringGeometry args={[0.009, 0.014, 32]} />
        <meshBasicMaterial
          color={selected ? PIN : HALO}
          transparent
          opacity={selected ? 0.95 : 0.78}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>
      <mesh ref={halo} raycast={noRaycast} renderOrder={2}>
        <sphereGeometry args={[0.022, 16, 16]} />
        <meshBasicMaterial
          color={HALO}
          transparent
          opacity={selected ? 0.5 : 0.36}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <mesh raycast={noRaycast} renderOrder={2}>
        <sphereGeometry args={[0.006, 14, 14]} />
        <meshBasicMaterial
          color={PIN}
          toneMapped={false}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>
    </group>
  );
}

function LabelBridge({
  spinRef,
  offsetRef,
  labelEl,
  activeIdRef,
  placeByIdRef,
}: {
  spinRef: RefObject<THREE.Group | null>;
  offsetRef: RefObject<THREE.Group | null>;
  labelEl: RefObject<HTMLDivElement | null>;
  activeIdRef: RefObject<string | null>;
  placeByIdRef: RefObject<ReadonlyMap<string, Place>>;
}) {
  const local = useMemo(() => new THREE.Vector3(), []);
  const world = useMemo(() => new THREE.Vector3(), []);
  const center = useMemo(() => new THREE.Vector3(), []);
  const normal = useMemo(() => new THREE.Vector3(), []);
  const view = useMemo(() => new THREE.Vector3(), []);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const lastOpacity = useRef("");
  const lastTransform = useRef("");

  useFrame(({ camera, size }) => {
    const el = labelEl.current;
    const spin = spinRef.current;
    if (!el || !spin) return;
    const activeId = activeIdRef.current;
    const place = activeId ? placeByIdRef.current.get(activeId) : undefined;
    if (!place) {
      if (lastOpacity.current !== "0") {
        lastOpacity.current = "0";
        el.style.opacity = "0";
      }
      return;
    }
    latLngToVector(place.lat, place.lng, BACKBONE_RADIUS + 0.012, local);
    world.copy(local);
    spin.localToWorld(world);
    if (offsetRef.current) offsetRef.current.getWorldPosition(center);
    else center.set(0, 0, 0);
    normal.copy(world).sub(center).normalize();
    view.copy(camera.position).sub(world).normalize();
    const facing = normal.dot(view) > 0.16;
    projected.copy(world).project(camera);
    const nextOpacity = facing && projected.z < 1 ? "1" : "0";
    if (nextOpacity === "1") {
      const x = Math.round((projected.x * 0.5 + 0.5) * size.width * 2) / 2;
      const y = Math.round((-projected.y * 0.5 + 0.5) * size.height * 2) / 2;
      const nextTransform = `translate3d(${x}px, ${y}px, 0) translate(-50%, calc(-100% - 10px))`;
      if (lastTransform.current !== nextTransform) {
        lastTransform.current = nextTransform;
        el.style.transform = nextTransform;
      }
    }
    if (lastOpacity.current !== nextOpacity) {
      lastOpacity.current = nextOpacity;
      el.style.opacity = nextOpacity;
    }
  });
  return null;
}

function applySpin(quaternion: THREE.Quaternion, yaw: number, pitch: number, target: THREE.Quaternion) {
  target.setFromAxisAngle(AXIS_Y, yaw);
  const pitchQ = _pitchQ.setFromAxisAngle(AXIS_X, pitch);
  target.premultiply(pitchQ);
  quaternion.premultiply(target);
}

const _pitchQ = new THREE.Quaternion();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _invSpin = new THREE.Matrix4();
const _localRay = new THREE.Ray();
const _pickSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), BACKBONE_RADIUS);
const _hitPoint = new THREE.Vector3();

function Scene(props: GlobeCanvasProps) {
  const maps = useEarthMaps();
  const { camera, gl, size } = useThree();
  const offsetRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Group>(null);
  const dragging = useRef(false);
  const pointerId = useRef(-1);
  const last = useRef({ x: 0, y: 0, t: 0 });
  const velocity = useRef({ yaw: 0, pitch: 0 });
  const idleUntil = useRef(0);
  const booted = useRef(false);
  const seenNonce = useRef(0);
  const focus = useRef({ active: false, start: 0, duration: 1500 });
  const focusFrom = useRef(new THREE.Quaternion());
  const focusTo = useRef(new THREE.Quaternion());
  const front = useRef(new THREE.Vector3());
  const scratchQ = useRef(new THREE.Quaternion());
  const spinning = useRef(false);
  const prevHover = useRef<string | null>(null);
  const lastSentHover = useRef<string | null>(null);

  const unitNormals = useMemo(() => {
    const out = new Float32Array(props.places.length * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < props.places.length; i += 1) {
      const p = props.places[i];
      latLngToVector(p.lat, p.lng, 1, v);
      out[i * 3] = v.x;
      out[i * 3 + 1] = v.y;
      out[i * 3 + 2] = v.z;
    }
    return out;
  }, [props.places]);

  const placesRef = useRef(props.places);
  const unitNormalsRef = useRef(unitNormals);
  const selectedRef = useRef(props.selectedId);
  const hoverRef = useRef(props.hoveredId);
  const autoRef = useRef(props.autoRotate);
  const reducedRef = useRef(props.reducedMotion);
  const nonceRef = useRef(props.focusNonce);
  const placeByIdRef = useRef(props.placeById);
  const activeLabel = useRef<string | null>(props.hoveredId ?? props.selectedId);
  placesRef.current = props.places;
  unitNormalsRef.current = unitNormals;
  selectedRef.current = props.selectedId;
  hoverRef.current = props.hoveredId;
  autoRef.current = props.autoRotate;
  reducedRef.current = props.reducedMotion;
  nonceRef.current = props.focusNonce;
  placeByIdRef.current = props.placeById;
  activeLabel.current = props.hoveredId ?? props.selectedId;
  handlers.hover = props.onHover;
  handlers.select = props.onSelect;

  const onSpinRef = useRef(props.onSpinningChange);
  const onReadyRef = useRef(props.onReady);
  onSpinRef.current = props.onSpinningChange;
  onReadyRef.current = props.onReady;

  useEffect(() => {
    onReadyRef.current();
  }, []);

  useEffect(() => {
    const el = gl.domElement;
    el.style.cursor = "grab";

    const pickPlaceAt = (clientX: number, clientY: number): Place | null => {
      const spin = spinRef.current;
      const places = placesRef.current;
      const normals = unitNormalsRef.current;
      if (!spin || places.length === 0) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      _ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      _raycaster.setFromCamera(_ndc, camera);
      _invSpin.copy(spin.matrixWorld).invert();
      _localRay.copy(_raycaster.ray).applyMatrix4(_invSpin);
      if (!_localRay.intersectSphere(_pickSphere, _hitPoint)) return null;

      _hitPoint.normalize();
      const dist = camera.position.length();
      const maxAngle = Math.min(0.06, 0.02 * (dist / 3));
      const minCos = Math.cos(maxAngle);
      const hx = _hitPoint.x;
      const hy = _hitPoint.y;
      const hz = _hitPoint.z;

      let bestIdx = -1;
      let bestDot = minCos;
      for (let i = 0; i < places.length; i += 1) {
        const o = i * 3;
        const dot = normals[o] * hx + normals[o + 1] * hy + normals[o + 2] * hz;
        if (dot > bestDot) {
          bestDot = dot;
          bestIdx = i;
        }
      }
      return bestIdx >= 0 ? places[bestIdx] : null;
    };

    const setHovered = (nextId: string | null) => {
      if (lastSentHover.current !== nextId) {
        lastSentHover.current = nextId;
        handlers.hover(nextId);
      }
    };

    const down = (event: PointerEvent) => {
      if (dragging.current) return;
      dragging.current = true;
      handlers.moved = 0;
      pointerId.current = event.pointerId;
      last.current = { x: event.clientX, y: event.clientY, t: performance.now() };
      velocity.current.yaw = 0;
      velocity.current.pitch = 0;
      focus.current.active = false;
      idleUntil.current = Number.POSITIVE_INFINITY;
      setHovered(null);
      el.style.cursor = "grabbing";
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        /* pointer already released */
      }
    };

    const move = (event: PointerEvent) => {
      const spin = spinRef.current;
      if (!spin) return;
      if (!dragging.current) {
        if (event.pointerType === "touch") return;
        const hit = pickPlaceAt(event.clientX, event.clientY);
        const nextId = hit ? hit.id : null;
        el.style.cursor = nextId ? "pointer" : "grab";
        setHovered(nextId);
        return;
      }
      if (event.pointerId !== pointerId.current) return;
      const dx = event.clientX - last.current.x;
      const dy = event.clientY - last.current.y;
      const now = performance.now();
      const dt = Math.max(8, now - last.current.t) / 1000;
      last.current = { x: event.clientX, y: event.clientY, t: now };
      handlers.moved += Math.abs(dx) + Math.abs(dy);
      const height = Math.max(el.clientHeight, 1);
      const yaw = (dx / height) * Math.PI * 0.9;
      const pitch = (dy / height) * Math.PI * 0.7;
      velocity.current.yaw = THREE.MathUtils.clamp(yaw / dt, -1.6, 1.6);
      velocity.current.pitch = THREE.MathUtils.clamp(pitch / dt, -1.6, 1.6);
      applySpin(spin.quaternion, yaw, pitch, scratchQ.current);
    };

    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointerId.current) return;
      dragging.current = false;
      pointerId.current = -1;
      idleUntil.current = performance.now() + 3200;
      el.style.cursor = "grab";
      if (handlers.moved <= 14) {
        velocity.current.yaw = 0;
        velocity.current.pitch = 0;
        if (event.type === "pointerup" && (event.pointerType !== "mouse" || event.button === 0)) {
          const hit = pickPlaceAt(event.clientX, event.clientY);
          handlers.select(hit ? hit.id : null);
        }
      }
    };

    const leave = () => {
      if (dragging.current) return;
      el.style.cursor = "grab";
      setHovered(null);
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
    };
  }, [camera, gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = spinRef.current;
    const offset = offsetRef.current;
    if (!spin || !offset || size.width < 2) return;

    const focused = Boolean(selectedRef.current);
    const dest = computeLayout(size.width, size.height, focused, front.current);

    if (!booted.current) {
      booted.current = true;
      camera.position.set(0, dest.camY, dest.distance);
      offset.position.set(dest.offsetX, dest.offsetY, 0);
      quaternionFacing(20, 95, front.current, spin.quaternion);
      camera.lookAt(0, 0, 0);
    }

    if (focused && nonceRef.current !== seenNonce.current) {
      seenNonce.current = nonceRef.current;
      const selId = selectedRef.current;
      const place = selId ? placeByIdRef.current.get(selId) : undefined;
      if (place) {
        computeLayout(size.width, size.height, true, front.current);
        focusFrom.current.copy(spin.quaternion);
        quaternionFacing(place.lat, place.lng, front.current, focusTo.current);
        focus.current.active = true;
        focus.current.start = performance.now();
        focus.current.duration = reducedRef.current ? 0 : 1500;
        idleUntil.current = Number.POSITIVE_INFINITY;
        velocity.current.yaw = 0;
        velocity.current.pitch = 0;
      }
    }
    if (!focused) focus.current.active = false;

    if (focus.current.active) {
      const span = focus.current.duration;
      const t = span <= 0 ? 1 : Math.min(1, (performance.now() - focus.current.start) / span);
      const eased = 1 - (1 - t) ** 3;
      spin.quaternion.slerpQuaternions(focusFrom.current, focusTo.current, eased);
      if (t >= 1) {
        focus.current.active = false;
        idleUntil.current = performance.now() + 3400;
      }
    }

    const speed = Math.hypot(velocity.current.yaw, velocity.current.pitch);
    if (!dragging.current && !focus.current.active && speed > 0.012) {
      applySpin(spin.quaternion, velocity.current.yaw * dt, velocity.current.pitch * dt, scratchQ.current);
      const decay = Math.exp(-2.8 * dt);
      velocity.current.yaw *= decay;
      velocity.current.pitch *= decay;
    }

    if (hoverRef.current) idleUntil.current = Number.POSITIVE_INFINITY;
    else if (prevHover.current && !dragging.current && !focus.current.active) {
      idleUntil.current = performance.now() + 2600;
    }
    prevHover.current = hoverRef.current;

    const coasting = Math.hypot(velocity.current.yaw, velocity.current.pitch) > 0.02;
    const nowSpin =
      autoRef.current &&
      !reducedRef.current &&
      !dragging.current &&
      !focus.current.active &&
      !hoverRef.current &&
      !coasting &&
      performance.now() >= idleUntil.current;

    if (nowSpin) applySpin(spin.quaternion, 0.05 * dt, 0, scratchQ.current);

    if (nowSpin !== spinning.current) {
      spinning.current = nowSpin;
      onSpinRef.current(nowSpin);
    }

    const lambda = reducedRef.current ? 18 : 2.35;
    camera.position.z = THREE.MathUtils.damp(camera.position.z, dest.distance, lambda, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, dest.camY, lambda, dt);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, 0, lambda, dt);
    camera.lookAt(0, 0, 0);
    offset.position.x = THREE.MathUtils.damp(offset.position.x, dest.offsetX, lambda, dt);
    offset.position.y = THREE.MathUtils.damp(offset.position.y, dest.offsetY, lambda, dt);
  });

  const selectedPlace = props.selectedId ? props.placeById.get(props.selectedId) : undefined;
  const hoveredPlace =
    props.hoveredId && props.hoveredId !== props.selectedId
      ? props.placeById.get(props.hoveredId)
      : undefined;

  return (
    <>
      <color attach="background" args={["#07080a"]} />
      <Stars />
      <group ref={offsetRef}>
        <Atmosphere />
        <group ref={spinRef}>
          <Earth maps={maps} />
          {maps ? <Clouds map={maps.clouds} /> : null}
          {props.showBackbone ? <BackboneLayer reduced={props.reducedMotion} /> : null}
          <LandingPointCloud places={props.places} />
          {selectedPlace ? (
            <ActiveMarker place={selectedPlace} selected hovered={props.hoveredId === selectedPlace.id} />
          ) : null}
          {hoveredPlace ? <ActiveMarker place={hoveredPlace} selected={false} hovered /> : null}
        </group>
      </group>
      <LabelBridge
        spinRef={spinRef}
        offsetRef={offsetRef}
        labelEl={props.labelEl}
        activeIdRef={activeLabel}
        placeByIdRef={placeByIdRef}
      />
    </>
  );
}

export function GlobeCanvas(props: GlobeCanvasProps) {
  return (
    <Canvas
      camera={{ fov: 40, near: 0.08, far: 140, position: [0, 0.2, 4.2] }}
      dpr={[1, 1.25]}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      }}
      style={{ width: "100%", height: "100%", touchAction: "none" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.domElement.setAttribute("aria-label", "可拖动的地球仪");
      }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
