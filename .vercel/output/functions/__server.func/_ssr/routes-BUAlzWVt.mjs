import { i as __toESM } from "../_runtime.mjs";
import { a as BufferGeometry, c as Quaternion, d as SRGBColorSpace, f as ShaderMaterial, g as Vector3, h as Vector2, i as BufferAttribute, l as Ray, m as TextureLoader, n as useFrame, o as MathUtils, p as Sphere, r as useThree, s as Matrix4, t as Canvas, u as Raycaster, v as require_jsx_runtime, y as require_react } from "../_libs/@react-three/fiber+[...].mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-BUAlzWVt.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var DEG = Math.PI / 180;
var VFOV = 40 * DEG;
var _north = new Vector3(0, 1, 0);
var _p = new Vector3();
var _northTan = new Vector3();
var _east = new Vector3();
var _up = new Vector3(0, 1, 0);
var _upTan = new Vector3();
var _right = new Vector3();
var _mLocal = new Matrix4();
var _mWorld = new Matrix4();
var _cam = new Vector3();
var _offset = new Vector3();
function latLngToVector(lat, lng, radius, target = new Vector3()) {
	const polar = (90 - lat) * DEG;
	const phi = (lng + 180) * DEG;
	const sinP = Math.sin(polar);
	return target.set(-radius * sinP * Math.cos(phi), radius * Math.cos(polar), radius * sinP * Math.sin(phi));
}
/** Fit the globe in the free area beside the list (or above the mobile sheet). */
function computeLayout(width, height, focused, frontTarget) {
	const safeW = Math.max(width, 1);
	const aspect = safeW / Math.max(height, 1);
	const compact = safeW < 860;
	const hFov = 2 * Math.atan(Math.tan(VFOV / 2) * aspect);
	let distance;
	let offsetX = 0;
	let offsetY = 0;
	if (compact) {
		const halfW = Math.tan(hFov / 2);
		distance = (focused ? .62 : 1.02) / halfW;
		const visibleH = 2 * distance * Math.tan(VFOV / 2);
		offsetY = (focused ? .2 : .2) * visibleH;
	} else {
		distance = (focused ? .78 : 1.16) / Math.tan(Math.min(VFOV, hFov) / 2);
		const visibleW = 2 * distance * Math.tan(hFov / 2);
		offsetX = Math.min(400, safeW * .42) / safeW * visibleW / 2;
	}
	const camY = distance * .04;
	_cam.set(0, camY, distance);
	_offset.set(offsetX, offsetY, 0);
	frontTarget.copy(_cam).sub(_offset).normalize();
	return {
		distance,
		camY,
		offsetX,
		offsetY
	};
}
/**
* Rotation that brings a lat/lng to the point on the globe closest to the camera,
* keeping local north as upright as possible.
*/
function quaternionFacing(lat, lng, front, target) {
	const p = latLngToVector(lat, lng, 1, _p).normalize();
	_northTan.copy(_north).addScaledVector(p, -_north.dot(p));
	if (_northTan.lengthSq() < 1e-8) _northTan.set(-Math.sin(lng * DEG), 0, Math.cos(lng * DEG));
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
var LANDING_POINT_GEO_URL = "/data/landing-point-geo.json";
function slugifyId(raw) {
	return raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function splitPlaceName(rawName, country) {
	const parts = rawName.split(",").map((part) => part.trim()).filter(Boolean);
	return {
		name: parts[0] || rawName.trim(),
		region: parts.slice(1).join(" · ") || country?.trim() || "海缆登陆站"
	};
}
function normalizeLandingPoints(collection) {
	const nextPlaces = [];
	const seenIds = /* @__PURE__ */ new Set();
	for (const feature of collection.features ?? []) {
		if (!feature || feature.geometry?.type !== "Point") continue;
		const coords = feature.geometry.coordinates;
		if (!Array.isArray(coords) || coords.length < 2) continue;
		const lng = Number(coords[0]);
		const lat = Number(coords[1]);
		if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
		if (lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;
		const props = feature.properties ?? {};
		const rawName = String(props.name ?? "").trim();
		if (!rawName) continue;
		const baseId = String(props.id ?? "").trim() || slugifyId(rawName) || `lp-${nextPlaces.length + 1}`;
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
			blurb: `${region}海底光缆登陆站（${rawName}）。`
		});
	}
	nextPlaces.sort((a, b) => a.name.localeCompare(b.name, "en"));
	return nextPlaces;
}
async function loadLandingPointCollection(signal) {
	const response = await fetch(LANDING_POINT_GEO_URL, { signal });
	if (!response.ok) throw new Error(`landing point geo ${response.status}`);
	return await response.json();
}
async function loadPlaces(signal) {
	return normalizeLandingPoints(await loadLandingPointCollection(signal));
}
function indexPlaces(places) {
	return new Map(places.map((place) => [place.id, place]));
}
function formatCoord(lat, lng) {
	const ns = lat >= 0 ? "N" : "S";
	const ew = lng >= 0 ? "E" : "W";
	return `${Math.abs(lat).toFixed(2)}° ${ns}   ${Math.abs(lng).toFixed(2)}° ${ew}`;
}
var ROW_HEIGHT = 48;
var OVERSCAN = 6;
var PlaceRow = (0, import_react.memo)(function PlaceRow({ place, active, hot, onSelect, onHover }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
		className: "place-item",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			id: `place-${place.id}`,
			className: `place${active ? " is-active" : ""}${hot ? " is-hot" : ""}`,
			"aria-current": active ? "true" : void 0,
			onClick: () => onSelect(place.id),
			onMouseEnter: () => onHover(place.id),
			onMouseLeave: () => onHover(null),
			onFocus: () => onHover(place.id),
			onBlur: () => onHover(null),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "place-name",
				children: place.name
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "place-region",
				children: place.region
			})]
		})
	});
});
function Observatory({ places, placeById, placesLoading, placesError, selectedId, hoveredId, autoRotate, spinning, showBackbone, reducedMotion, onSelect, onClear, onHover, onToggleAuto, onToggleBackbone }) {
	const [query, setQuery] = (0, import_react.useState)("");
	const normalizedQuery = (0, import_react.useDeferredValue)(query).trim().toLowerCase();
	const listRef = (0, import_react.useRef)(null);
	const [scrollTop, setScrollTop] = (0, import_react.useState)(0);
	const [viewportHeight, setViewportHeight] = (0, import_react.useState)(384);
	const filteredPlaces = (0, import_react.useMemo)(() => {
		if (!normalizedQuery) return places;
		return places.filter((place) => place.name.toLowerCase().includes(normalizedQuery) || place.region.toLowerCase().includes(normalizedQuery));
	}, [places, normalizedQuery]);
	(0, import_react.useEffect)(() => {
		const el = listRef.current;
		if (!el) return;
		const updateHeight = () => setViewportHeight(el.clientHeight || 384);
		updateHeight();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(updateHeight);
		observer.observe(el);
		return () => observer.disconnect();
	}, [
		placesLoading,
		placesError,
		filteredPlaces.length
	]);
	(0, import_react.useEffect)(() => {
		if (listRef.current) listRef.current.scrollTop = 0;
		setScrollTop(0);
	}, [normalizedQuery]);
	(0, import_react.useEffect)(() => {
		if (!selectedId || !listRef.current) return;
		const idx = filteredPlaces.findIndex((place) => place.id === selectedId);
		if (idx < 0) return;
		const el = listRef.current;
		const top = idx * ROW_HEIGHT;
		const bottom = top + ROW_HEIGHT;
		if (top < el.scrollTop || bottom > el.scrollTop + el.clientHeight) el.scrollTo({
			top: Math.max(0, top - el.clientHeight / 2 + ROW_HEIGHT / 2),
			behavior: reducedMotion ? "auto" : "smooth"
		});
	}, [
		selectedId,
		filteredPlaces,
		reducedMotion
	]);
	const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
	const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + 12;
	const endIdx = Math.min(filteredPlaces.length, startIdx + visibleCount);
	const topPad = startIdx * ROW_HEIGHT;
	const bottomPad = Math.max(0, (filteredPlaces.length - endIdx) * ROW_HEIGHT);
	const visiblePlaces = filteredPlaces.slice(startIdx, endIdx);
	const selected = selectedId ? placeById.get(selectedId) : void 0;
	const status = !autoRotate ? "自转已关闭" : spinning ? "正在自转" : "自转已暂停";
	const countText = placesLoading ? "加载中…" : placesError ? "加载失败" : normalizedQuery ? `${filteredPlaces.length} / ${places.length}` : `${places.length}`;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
		className: "panel",
		"aria-label": "骨干网端点",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "panel-head",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "eyebrow",
						children: "夜色地球仪"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", { children: "观象" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "lede",
						children: "拖动旋转。点选端点，镜头会缓缓靠近。"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "status-row",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "status",
							"aria-live": "polite",
							children: status
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "btn btn-quiet",
							"aria-pressed": autoRotate,
							onClick: onToggleAuto,
							children: autoRotate ? "暂停自转" : "继续自转"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "layer-row",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "list-label",
								id: "layer-label",
								children: "图层"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: `layer-toggle${showBackbone ? " is-on" : ""}`,
								"aria-pressed": showBackbone,
								"aria-describedby": "layer-note",
								onClick: onToggleBackbone,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "layer-swatch",
									"aria-hidden": "true"
								}), "海底光缆"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "layer-note",
								id: "layer-note",
								children: "TeleGeography Submarine Cable Map 公开路线，沿球面插值。"
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: `detail${selected ? " is-open" : ""}`,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "detail-clip",
					children: selected ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "detail-card",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { children: selected.name }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "region",
								children: selected.region
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "blurb",
								children: selected.blurb
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "coords",
								children: formatCoord(selected.lat, selected.lng)
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "btn btn-solid",
								onClick: onClear,
								children: "回到全貌"
							})
						]
					}) : null
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "list-head",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "list-label",
					id: "place-list-label",
					children: "海缆登陆站"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "list-count",
					"aria-live": "polite",
					children: countText
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "search-row",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					type: "search",
					className: "search-input",
					value: query,
					onChange: (event) => setQuery(event.target.value),
					placeholder: "搜索登陆站或国家/地区…",
					"aria-label": "搜索海缆登陆站"
				})
			}),
			placesError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "list-empty",
				role: "status",
				children: [
					"无法加载登陆站数据（",
					placesError,
					"）"
				]
			}) : placesLoading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "list-empty",
				role: "status",
				children: "正在载入全球登陆站…"
			}) : filteredPlaces.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "list-empty",
				role: "status",
				children: "未找到匹配的登陆站"
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				ref: listRef,
				className: "place-list",
				onScroll: (event) => setScrollTop(event.currentTarget.scrollTop),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "place-list-inner",
					"aria-labelledby": "place-list-label",
					style: {
						paddingTop: `${topPad}px`,
						paddingBottom: `${bottomPad}px`
					},
					children: visiblePlaces.map((place) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlaceRow, {
						place,
						active: place.id === selectedId,
						hot: place.id === hoveredId,
						onSelect,
						onHover
					}, place.id))
				})
			})
		]
	});
}
var CABLE_GEO_URL = "/data/cable-geo.json";
var RADIUS = 1.006;
var HALF_WIDTH = .00255;
var STEP = 4.2 * (Math.PI / 180);
function asLineStrings(feature) {
	const geom = feature.geometry;
	if (geom.type === "LineString") return [geom.coordinates];
	return geom.coordinates;
}
function densifyLine(lngLat) {
	const pts = [];
	const cursor = new Vector3();
	const next = new Vector3();
	for (let i = 0; i < lngLat.length - 1; i += 1) {
		const a = lngLat[i];
		const b = lngLat[i + 1];
		if (!a || !b || a.length < 2 || b.length < 2) continue;
		latLngToVector(a[1], a[0], RADIUS, cursor);
		latLngToVector(b[1], b[0], RADIUS, next);
		const angle = cursor.angleTo(next);
		if (!Number.isFinite(angle) || angle < 1e-6) continue;
		const steps = Math.max(1, Math.ceil(angle / STEP));
		const start = i === 0 ? 0 : 1;
		for (let step = start; step <= steps; step += 1) {
			const t = step / steps;
			pts.push(new Vector3().copy(cursor).lerp(next, t).normalize().multiplyScalar(RADIUS));
		}
	}
	return pts;
}
function buildBackboneGeometry(collection) {
	const centers = [];
	for (const feature of collection.features) for (const line of asLineStrings(feature)) {
		if (!line || line.length < 2) continue;
		const pts = densifyLine(line);
		if (pts.length >= 2) centers.push(pts);
	}
	let samples = 0;
	for (const pts of centers) samples += pts.length;
	const positions = new Float32Array(samples * 2 * 3);
	const sides = new Float32Array(samples * 2);
	const along = new Float32Array(samples * 2);
	const phase = new Float32Array(samples * 2);
	const indices = [];
	const prev = new Vector3();
	const ahead = new Vector3();
	const tangent = new Vector3();
	const side = new Vector3();
	const radial = new Vector3();
	let vertex = 0;
	centers.forEach((pts, cableIndex) => {
		const ph = cableIndex * .173 % 1;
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
			indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
		}
	});
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(positions, 3));
	geometry.setAttribute("aSide", new BufferAttribute(sides, 1));
	geometry.setAttribute("aAlong", new BufferAttribute(along, 1));
	geometry.setAttribute("aPhase", new BufferAttribute(phase, 1));
	geometry.setIndex(indices);
	geometry.computeBoundingSphere();
	return geometry;
}
async function loadCableCollection(signal) {
	const response = await fetch(CABLE_GEO_URL, { signal });
	if (!response.ok) throw new Error(`cable geo ${response.status}`);
	return await response.json();
}
var earthVertex = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
var earthFragment = `
uniform sampler2D dayMap;
uniform sampler2D nightMap;
uniform sampler2D specMap;
uniform vec3 sunDirection;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(vNormal);
  vec3 light = normalize(sunDirection);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float ndl = dot(n, light);
  float shade = smoothstep(-0.2, 0.5, ndl);

  vec3 dayCol = texture2D(dayMap, vUv).rgb;
  float luma = dot(dayCol, vec3(0.2126, 0.7152, 0.0722));
  dayCol = mix(vec3(luma), dayCol, 0.9);
  dayCol *= vec3(0.95, 0.97, 1.02);

  vec3 nightCol = texture2D(nightMap, vUv).rgb;
  vec3 color = dayCol * (0.14 + 0.86 * shade);
  color += nightCol * (1.0 - shade) * 1.25;

  vec3 halfDir = normalize(light + viewDir);
  float water = texture2D(specMap, vUv).r;
  float spec = pow(max(dot(n, halfDir), 0.0), 46.0) * water * shade;
  color += spec * vec3(0.78, 0.86, 0.95) * 0.7;

  float limb = pow(1.0 - max(dot(n, viewDir), 0.0), 3.4);
  color += vec3(0.28, 0.48, 0.66) * limb * 0.42;
  color *= mix(0.78, 1.0, pow(max(dot(n, viewDir), 0.0), 0.45));

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
var cloudVertex = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
var cloudFragment = `
uniform sampler2D cloudMap;
uniform vec3 sunDirection;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(vNormal);
  float ndl = dot(n, normalize(sunDirection));
  float lit = 0.28 + 0.72 * smoothstep(-0.15, 0.45, ndl);
  float mask = texture2D(cloudMap, vUv).r;
  float alpha = smoothstep(0.08, 0.55, mask) * 0.55 * lit;
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float limb = pow(1.0 - max(dot(n, viewDir), 0.0), 2.2);
  alpha *= mix(1.0, 0.35, limb);
  gl_FragColor = vec4(vec3(0.9, 0.93, 0.96), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
var atmosphereVertex = `
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
var atmosphereFragment = `
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float ndv = max(dot(normalize(vNormal), viewDir), 0.0);
  float rim = pow(1.0 - ndv, 3.1);
  gl_FragColor = vec4(vec3(0.45, 0.66, 0.82) * rim * 0.95, rim * 0.55);
  #include <colorspace_fragment>
}
`;
var starVertex = `
attribute float aSize;
attribute vec3 aColor;
varying vec3 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * (220.0 / max(1.0, -mv.z));
}
`;
var starFragment = `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  if (d > 0.5) discard;
  float alpha = smoothstep(0.5, 0.12, d);
  gl_FragColor = vec4(vColor, alpha * 0.85);
  #include <colorspace_fragment>
}
`;
var backboneVertex = `
attribute float aSide;
attribute float aAlong;
attribute float aPhase;
varying float vSide;
varying float vAlong;
varying float vPhase;
varying float vFacing;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 normal = normalize(mat3(modelMatrix) * position);
  vec3 viewDir = normalize(cameraPosition - world.xyz);
  vFacing = dot(normal, viewDir);
  vSide = aSide;
  vAlong = aAlong;
  vPhase = aPhase;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
var backboneFragment = `
uniform float uTime;
varying float vSide;
varying float vAlong;
varying float vPhase;
varying float vFacing;
void main() {
  if (vFacing < -0.05) discard;
  float edge = smoothstep(1.0, 0.2, abs(vSide));
  float core = exp(-pow(abs(vSide) * 1.85, 2.0));
  float travel = fract(vAlong * 1.6 - uTime * 0.04 + vPhase);
  float packet = smoothstep(0.0, 0.025, travel) * smoothstep(0.18, 0.045, travel);
  float horizon = smoothstep(-0.05, 0.16, vFacing);
  float alpha = (0.72 + packet * 0.28) * edge * horizon;
  if (alpha < 0.01) discard;
  vec3 glow = vec3(0.15, 0.62, 0.78);
  vec3 hot = vec3(0.82, 0.96, 1.0);
  vec3 color = mix(glow, hot, core * 0.72 + packet * 0.85);
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`;
var landingVertex = `
uniform float uScale;
varying float vFacing;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 normal = normalize(mat3(modelMatrix) * position);
  vec3 viewDir = normalize(cameraPosition - world.xyz);
  vFacing = dot(normal, viewDir);
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vFacing < -0.04 ? 0.0 : clamp(uScale / max(1.0, -mv.z), 4.0, 22.0);
}
`;
var landingFragment = `
varying float vFacing;
void main() {
  if (vFacing < -0.04) discard;
  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
  if (d > 1.0) discard;
  float horizon = smoothstep(-0.04, 0.16, vFacing);
  float coreAlpha = 1.0 - smoothstep(0.32, 0.5, d);
  float ringAlpha = smoothstep(0.54, 0.7, d) * (1.0 - smoothstep(0.82, 0.98, d)) * 0.48;
  float alpha = max(coreAlpha * 0.92, ringAlpha) * horizon;
  if (alpha < 0.01) discard;
  vec3 pin = vec3(0.957, 0.945, 0.918);
  vec3 halo = vec3(0.788, 0.839, 0.875);
  vec3 color = mix(halo, pin, clamp(coreAlpha / max(alpha / horizon, 0.001), 0.0, 1.0));
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`;
var SUN = new Vector3(.62, .32, .72).normalize();
var AXIS_X = new Vector3(1, 0, 0);
var AXIS_Y = new Vector3(0, 1, 0);
var PIN = "#f4f1ea";
var HALO = "#c9d6df";
var handlers = {
	hover: (_id) => {},
	select: (_id) => {},
	moved: 0
};
var noRaycast = () => {};
function useEarthMaps() {
	const [maps, setMaps] = (0, import_react.useState)(null);
	const gl = useThree((state) => state.gl);
	(0, import_react.useEffect)(() => {
		let cancelled = false;
		const loader = new TextureLoader();
		Promise.all([
			"/textures/earth-day.jpg",
			"/textures/earth-night.jpg",
			"/textures/earth-water.png",
			"/textures/earth-clouds.jpg"
		].map((url) => loader.loadAsync(url))).then((textures) => {
			if (cancelled) {
				textures.forEach((tex) => tex.dispose());
				return;
			}
			const [day, night, water, clouds] = textures;
			day.colorSpace = SRGBColorSpace;
			night.colorSpace = SRGBColorSpace;
			water.colorSpace = "";
			clouds.colorSpace = "";
			const maxAniso = gl.capabilities.getMaxAnisotropy();
			for (const tex of textures) tex.anisotropy = maxAniso;
			setMaps({
				day,
				night,
				water,
				clouds
			});
		});
		return () => {
			cancelled = true;
		};
	}, [gl]);
	return maps;
}
function Stars() {
	const geometry = (0, import_react.useMemo)(() => {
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
			const cool = .8 + Math.random() * .2;
			colors[i * 3] = cool;
			colors[i * 3 + 1] = cool;
			colors[i * 3 + 2] = Math.min(1, cool + .05);
			sizes[i] = .65 + Math.random() * 1.45;
		}
		const geo = new BufferGeometry();
		geo.setAttribute("position", new BufferAttribute(positions, 3));
		geo.setAttribute("aColor", new BufferAttribute(colors, 3));
		geo.setAttribute("aSize", new BufferAttribute(sizes, 1));
		return geo;
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("points", {
		geometry,
		raycast: noRaycast,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("shaderMaterial", {
			vertexShader: starVertex,
			fragmentShader: starFragment,
			transparent: true,
			depthWrite: false,
			toneMapped: false
		})
	});
}
function Earth({ maps }) {
	const uniforms = (0, import_react.useMemo)(() => ({
		dayMap: { value: maps?.day ?? null },
		nightMap: { value: maps?.night ?? null },
		specMap: { value: maps?.water ?? null },
		sunDirection: { value: SUN }
	}), [maps]);
	if (maps) {
		uniforms.dayMap.value = maps.day;
		uniforms.nightMap.value = maps.night;
		uniforms.specMap.value = maps.water;
	}
	if (!maps) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mesh", {
		raycast: noRaycast,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("sphereGeometry", { args: [
			1,
			48,
			36
		] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("meshBasicMaterial", { color: "#16344c" })]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mesh", {
		raycast: noRaycast,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("sphereGeometry", { args: [
			1,
			48,
			36
		] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("shaderMaterial", {
			uniforms,
			vertexShader: earthVertex,
			fragmentShader: earthFragment
		})]
	});
}
function Clouds({ map }) {
	const ref = (0, import_react.useRef)(null);
	const uniforms = (0, import_react.useMemo)(() => ({
		cloudMap: { value: map },
		sunDirection: { value: SUN }
	}), [map]);
	useFrame((_, delta) => {
		if (ref.current) ref.current.rotation.y += Math.min(delta, .05) * .012;
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mesh", {
		ref,
		scale: 1.012,
		raycast: noRaycast,
		renderOrder: 2,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("sphereGeometry", { args: [
			1,
			48,
			36
		] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("shaderMaterial", {
			uniforms,
			vertexShader: cloudVertex,
			fragmentShader: cloudFragment,
			transparent: true,
			depthWrite: false
		})]
	});
}
function BackboneLayer({ reduced }) {
	const [geometry, setGeometry] = (0, import_react.useState)(null);
	const material = (0, import_react.useMemo)(() => new ShaderMaterial({
		uniforms: { uTime: { value: 0 } },
		vertexShader: backboneVertex,
		fragmentShader: backboneFragment,
		transparent: true,
		depthWrite: false,
		toneMapped: false,
		polygonOffset: true,
		polygonOffsetFactor: -4,
		polygonOffsetUnits: -4
	}), []);
	(0, import_react.useEffect)(() => {
		const abort = new AbortController();
		loadCableCollection(abort.signal).then((collection) => {
			const next = buildBackboneGeometry(collection);
			if (abort.signal.aborted) {
				next.dispose();
				return;
			}
			setGeometry(next);
		}).catch(() => {});
		return () => {
			abort.abort();
		};
	}, []);
	(0, import_react.useEffect)(() => () => {
		material.dispose();
	}, [material]);
	(0, import_react.useEffect)(() => () => {
		geometry?.dispose();
	}, [geometry]);
	useFrame(({ clock }) => {
		material.uniforms.uTime.value = reduced ? 0 : clock.elapsedTime;
	});
	if (!geometry) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("mesh", {
		geometry,
		material,
		raycast: noRaycast,
		renderOrder: 2,
		frustumCulled: false
	});
}
function Atmosphere() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mesh", {
		scale: 1.08,
		raycast: noRaycast,
		renderOrder: 1,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("sphereGeometry", { args: [
			1,
			36,
			24
		] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("shaderMaterial", {
			vertexShader: atmosphereVertex,
			fragmentShader: atmosphereFragment,
			transparent: true,
			depthWrite: false,
			toneMapped: false,
			blending: 2
		})]
	});
}
function LandingPointCloud({ places }) {
	const { gl, size } = useThree();
	const geometry = (0, import_react.useMemo)(() => {
		const positions = new Float32Array(places.length * 3);
		const pos = new Vector3();
		for (let i = 0; i < places.length; i += 1) {
			const place = places[i];
			latLngToVector(place.lat, place.lng, 1.009, pos);
			positions[i * 3] = pos.x;
			positions[i * 3 + 1] = pos.y;
			positions[i * 3 + 2] = pos.z;
		}
		const geo = new BufferGeometry();
		geo.setAttribute("position", new BufferAttribute(positions, 3));
		geo.computeBoundingSphere();
		return geo;
	}, [places]);
	const material = (0, import_react.useMemo)(() => new ShaderMaterial({
		uniforms: { uScale: { value: 20 } },
		vertexShader: landingVertex,
		fragmentShader: landingFragment,
		transparent: true,
		depthWrite: false,
		toneMapped: false
	}), []);
	(0, import_react.useEffect)(() => {
		material.uniforms.uScale.value = Math.max(size.height, 1) * gl.getPixelRatio() * .025;
	}, [
		gl,
		material,
		size.height
	]);
	(0, import_react.useEffect)(() => () => {
		geometry.dispose();
	}, [geometry]);
	(0, import_react.useEffect)(() => () => {
		material.dispose();
	}, [material]);
	if (places.length === 0) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("points", {
		geometry,
		material,
		raycast: noRaycast,
		renderOrder: 3
	});
}
function ActiveMarker({ place, selected, hovered }) {
	const group = (0, import_react.useRef)(null);
	const halo = (0, import_react.useRef)(null);
	const position = (0, import_react.useMemo)(() => latLngToVector(place.lat, place.lng, 1.011), [place.lat, place.lng]);
	const orient = (0, import_react.useMemo)(() => {
		const q = new Quaternion();
		q.setFromUnitVectors(new Vector3(0, 0, 1), position.clone().normalize());
		return q;
	}, [position]);
	const world = (0, import_react.useMemo)(() => new Vector3(), []);
	useFrame(({ camera, clock }) => {
		if (!group.current) return;
		group.current.getWorldPosition(world);
		const dist = camera.position.distanceTo(world);
		const fit = MathUtils.clamp(dist / 2.6, .75, 1.55);
		group.current.scale.setScalar(fit);
		if (!halo.current) return;
		const pulse = 1 + Math.sin(clock.elapsedTime * 1.7) * .08;
		const emphasis = selected ? 1.45 : hovered ? 1.18 : 1;
		halo.current.scale.setScalar(pulse * emphasis);
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("group", {
		ref: group,
		position,
		quaternion: orient,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mesh", {
				raycast: noRaycast,
				position: [
					0,
					0,
					.001
				],
				renderOrder: 4,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ringGeometry", { args: [
					.009,
					.014,
					32
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("meshBasicMaterial", {
					color: selected ? PIN : HALO,
					transparent: true,
					opacity: selected ? .95 : .78,
					depthWrite: false,
					side: 2,
					toneMapped: false
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mesh", {
				ref: halo,
				raycast: noRaycast,
				renderOrder: 4,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("sphereGeometry", { args: [
					.022,
					16,
					16
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("meshBasicMaterial", {
					color: HALO,
					transparent: true,
					opacity: selected ? .5 : .36,
					depthWrite: false,
					blending: 2,
					toneMapped: false
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mesh", {
				raycast: noRaycast,
				position: [
					0,
					0,
					.003
				],
				renderOrder: 5,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("sphereGeometry", { args: [
					.006,
					14,
					14
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("meshBasicMaterial", {
					color: PIN,
					toneMapped: false
				})]
			})
		]
	});
}
function LabelBridge({ spinRef, offsetRef, labelEl, activeIdRef, placeByIdRef }) {
	const local = (0, import_react.useMemo)(() => new Vector3(), []);
	const world = (0, import_react.useMemo)(() => new Vector3(), []);
	const center = (0, import_react.useMemo)(() => new Vector3(), []);
	const normal = (0, import_react.useMemo)(() => new Vector3(), []);
	const view = (0, import_react.useMemo)(() => new Vector3(), []);
	const projected = (0, import_react.useMemo)(() => new Vector3(), []);
	const lastOpacity = (0, import_react.useRef)("");
	const lastTransform = (0, import_react.useRef)("");
	useFrame(({ camera, size }) => {
		const el = labelEl.current;
		const spin = spinRef.current;
		if (!el || !spin) return;
		const activeId = activeIdRef.current;
		const place = activeId ? placeByIdRef.current.get(activeId) : void 0;
		if (!place) {
			if (lastOpacity.current !== "0") {
				lastOpacity.current = "0";
				el.style.opacity = "0";
			}
			return;
		}
		latLngToVector(place.lat, place.lng, 1.06, local);
		world.copy(local);
		spin.localToWorld(world);
		if (offsetRef.current) offsetRef.current.getWorldPosition(center);
		else center.set(0, 0, 0);
		normal.copy(world).sub(center).normalize();
		view.copy(camera.position).sub(world).normalize();
		const facing = normal.dot(view) > .16;
		projected.copy(world).project(camera);
		const nextOpacity = facing && projected.z < 1 ? "1" : "0";
		if (nextOpacity === "1") {
			const nextTransform = `translate3d(${Math.round((projected.x * .5 + .5) * size.width * 2) / 2}px, ${Math.round((-projected.y * .5 + .5) * size.height * 2) / 2}px, 0) translate(-50%, calc(-100% - 10px))`;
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
function applySpin(quaternion, yaw, pitch, target) {
	target.setFromAxisAngle(AXIS_Y, yaw);
	const pitchQ = _pitchQ.setFromAxisAngle(AXIS_X, pitch);
	target.premultiply(pitchQ);
	quaternion.premultiply(target);
}
var _pitchQ = new Quaternion();
var _ndc = new Vector2();
var _raycaster = new Raycaster();
var _invSpin = new Matrix4();
var _localRay = new Ray();
var _pickSphere = new Sphere(new Vector3(0, 0, 0), 1.009);
var _hitPoint = new Vector3();
function Scene(props) {
	const maps = useEarthMaps();
	const { camera, gl, size } = useThree();
	const offsetRef = (0, import_react.useRef)(null);
	const spinRef = (0, import_react.useRef)(null);
	const dragging = (0, import_react.useRef)(false);
	const pointerId = (0, import_react.useRef)(-1);
	const last = (0, import_react.useRef)({
		x: 0,
		y: 0,
		t: 0
	});
	const velocity = (0, import_react.useRef)({
		yaw: 0,
		pitch: 0
	});
	const idleUntil = (0, import_react.useRef)(0);
	const booted = (0, import_react.useRef)(false);
	const seenNonce = (0, import_react.useRef)(0);
	const focus = (0, import_react.useRef)({
		active: false,
		start: 0,
		duration: 1500
	});
	const focusFrom = (0, import_react.useRef)(new Quaternion());
	const focusTo = (0, import_react.useRef)(new Quaternion());
	const front = (0, import_react.useRef)(new Vector3());
	const scratchQ = (0, import_react.useRef)(new Quaternion());
	const spinning = (0, import_react.useRef)(false);
	const prevHover = (0, import_react.useRef)(null);
	const lastSentHover = (0, import_react.useRef)(null);
	const unitNormals = (0, import_react.useMemo)(() => {
		const out = new Float32Array(props.places.length * 3);
		const v = new Vector3();
		for (let i = 0; i < props.places.length; i += 1) {
			const p = props.places[i];
			latLngToVector(p.lat, p.lng, 1, v);
			out[i * 3] = v.x;
			out[i * 3 + 1] = v.y;
			out[i * 3 + 2] = v.z;
		}
		return out;
	}, [props.places]);
	const placesRef = (0, import_react.useRef)(props.places);
	const unitNormalsRef = (0, import_react.useRef)(unitNormals);
	const selectedRef = (0, import_react.useRef)(props.selectedId);
	const hoverRef = (0, import_react.useRef)(props.hoveredId);
	const autoRef = (0, import_react.useRef)(props.autoRotate);
	const reducedRef = (0, import_react.useRef)(props.reducedMotion);
	const nonceRef = (0, import_react.useRef)(props.focusNonce);
	const placeByIdRef = (0, import_react.useRef)(props.placeById);
	const activeLabel = (0, import_react.useRef)(props.hoveredId ?? props.selectedId);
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
	const onSpinRef = (0, import_react.useRef)(props.onSpinningChange);
	const onReadyRef = (0, import_react.useRef)(props.onReady);
	onSpinRef.current = props.onSpinningChange;
	onReadyRef.current = props.onReady;
	(0, import_react.useEffect)(() => {
		onReadyRef.current();
	}, []);
	(0, import_react.useEffect)(() => {
		const el = gl.domElement;
		el.style.cursor = "grab";
		const pickPlaceAt = (clientX, clientY) => {
			const spin = spinRef.current;
			const places = placesRef.current;
			const normals = unitNormalsRef.current;
			if (!spin || places.length === 0) return null;
			const rect = el.getBoundingClientRect();
			if (rect.width <= 0 || rect.height <= 0) return null;
			_ndc.set((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
			_raycaster.setFromCamera(_ndc, camera);
			_invSpin.copy(spin.matrixWorld).invert();
			_localRay.copy(_raycaster.ray).applyMatrix4(_invSpin);
			if (!_localRay.intersectSphere(_pickSphere, _hitPoint)) return null;
			_hitPoint.normalize();
			const dist = camera.position.length();
			const maxAngle = Math.min(.06, .02 * (dist / 3));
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
		const setHovered = (nextId) => {
			if (lastSentHover.current !== nextId) {
				lastSentHover.current = nextId;
				handlers.hover(nextId);
			}
		};
		const down = (event) => {
			if (dragging.current) return;
			dragging.current = true;
			handlers.moved = 0;
			pointerId.current = event.pointerId;
			last.current = {
				x: event.clientX,
				y: event.clientY,
				t: performance.now()
			};
			velocity.current.yaw = 0;
			velocity.current.pitch = 0;
			focus.current.active = false;
			idleUntil.current = Number.POSITIVE_INFINITY;
			setHovered(null);
			el.style.cursor = "grabbing";
			try {
				el.setPointerCapture(event.pointerId);
			} catch {}
		};
		const move = (event) => {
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
			const dt = Math.max(8, now - last.current.t) / 1e3;
			last.current = {
				x: event.clientX,
				y: event.clientY,
				t: now
			};
			handlers.moved += Math.abs(dx) + Math.abs(dy);
			const height = Math.max(el.clientHeight, 1);
			const yaw = dx / height * Math.PI * .9;
			const pitch = dy / height * Math.PI * .7;
			velocity.current.yaw = MathUtils.clamp(yaw / dt, -1.6, 1.6);
			velocity.current.pitch = MathUtils.clamp(pitch / dt, -1.6, 1.6);
			applySpin(spin.quaternion, yaw, pitch, scratchQ.current);
		};
		const up = (event) => {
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
		const dt = Math.min(delta, .05);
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
			const place = selId ? placeByIdRef.current.get(selId) : void 0;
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
		if (!dragging.current && !focus.current.active && speed > .012) {
			applySpin(spin.quaternion, velocity.current.yaw * dt, velocity.current.pitch * dt, scratchQ.current);
			const decay = Math.exp(-2.8 * dt);
			velocity.current.yaw *= decay;
			velocity.current.pitch *= decay;
		}
		if (hoverRef.current) idleUntil.current = Number.POSITIVE_INFINITY;
		else if (prevHover.current && !dragging.current && !focus.current.active) idleUntil.current = performance.now() + 2600;
		prevHover.current = hoverRef.current;
		const coasting = Math.hypot(velocity.current.yaw, velocity.current.pitch) > .02;
		const nowSpin = autoRef.current && !reducedRef.current && !dragging.current && !focus.current.active && !hoverRef.current && !coasting && performance.now() >= idleUntil.current;
		if (nowSpin) applySpin(spin.quaternion, .05 * dt, 0, scratchQ.current);
		if (nowSpin !== spinning.current) {
			spinning.current = nowSpin;
			onSpinRef.current(nowSpin);
		}
		const lambda = reducedRef.current ? 18 : 2.35;
		camera.position.z = MathUtils.damp(camera.position.z, dest.distance, lambda, dt);
		camera.position.y = MathUtils.damp(camera.position.y, dest.camY, lambda, dt);
		camera.position.x = MathUtils.damp(camera.position.x, 0, lambda, dt);
		camera.lookAt(0, 0, 0);
		offset.position.x = MathUtils.damp(offset.position.x, dest.offsetX, lambda, dt);
		offset.position.y = MathUtils.damp(offset.position.y, dest.offsetY, lambda, dt);
	});
	const selectedPlace = props.selectedId ? props.placeById.get(props.selectedId) : void 0;
	const hoveredPlace = props.hoveredId && props.hoveredId !== props.selectedId ? props.placeById.get(props.hoveredId) : void 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("color", {
			attach: "background",
			args: ["#07080a"]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stars, {}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("group", {
			ref: offsetRef,
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Atmosphere, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("group", {
				ref: spinRef,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Earth, { maps }),
					maps ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clouds, { map: maps.clouds }) : null,
					props.showBackbone ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BackboneLayer, { reduced: props.reducedMotion }) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LandingPointCloud, { places: props.places }),
					selectedPlace ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ActiveMarker, {
						place: selectedPlace,
						selected: true,
						hovered: props.hoveredId === selectedPlace.id
					}) : null,
					hoveredPlace ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ActiveMarker, {
						place: hoveredPlace,
						selected: false,
						hovered: true
					}) : null
				]
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LabelBridge, {
			spinRef,
			offsetRef,
			labelEl: props.labelEl,
			activeIdRef: activeLabel,
			placeByIdRef
		})
	] });
}
function GlobeCanvas(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Canvas, {
		camera: {
			fov: 40,
			near: .08,
			far: 140,
			position: [
				0,
				.2,
				4.2
			]
		},
		dpr: [1, 1.25],
		gl: {
			antialias: true,
			alpha: false,
			powerPreference: "high-performance"
		},
		style: {
			width: "100%",
			height: "100%",
			touchAction: "none"
		},
		onCreated: ({ gl }) => {
			gl.toneMapping = 4;
			gl.toneMappingExposure = 1.05;
			gl.outputColorSpace = SRGBColorSpace;
			gl.domElement.setAttribute("aria-label", "可拖动的地球仪");
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scene, { ...props })
	});
}
function Home() {
	const [mounted, setMounted] = (0, import_react.useState)(false);
	const [places, setPlaces] = (0, import_react.useState)([]);
	const [placesLoading, setPlacesLoading] = (0, import_react.useState)(true);
	const [placesError, setPlacesError] = (0, import_react.useState)(null);
	const [selectedId, setSelectedId] = (0, import_react.useState)(null);
	const [hoveredId, setHoveredId] = (0, import_react.useState)(null);
	const [focusNonce, setFocusNonce] = (0, import_react.useState)(0);
	const [autoRotate, setAutoRotate] = (0, import_react.useState)(true);
	const [showBackbone, setShowBackbone] = (0, import_react.useState)(true);
	const [spinning, setSpinning] = (0, import_react.useState)(true);
	const [ready, setReady] = (0, import_react.useState)(false);
	const [reducedMotion, setReducedMotion] = (0, import_react.useState)(false);
	const labelRef = (0, import_react.useRef)(null);
	const placeById = (0, import_react.useMemo)(() => indexPlaces(places), [places]);
	const labelPlace = (0, import_react.useMemo)(() => hoveredId ? placeById.get(hoveredId) : selectedId ? placeById.get(selectedId) : void 0, [
		placeById,
		hoveredId,
		selectedId
	]);
	(0, import_react.useEffect)(() => {
		setMounted(true);
	}, []);
	(0, import_react.useEffect)(() => {
		const abort = new AbortController();
		setPlacesLoading(true);
		setPlacesError(null);
		loadPlaces(abort.signal).then((loaded) => {
			if (abort.signal.aborted) return;
			setPlaces(loaded);
			setPlacesLoading(false);
		}).catch((err) => {
			if (abort.signal.aborted) return;
			setPlacesError(err instanceof Error ? err.message : "登陆站数据加载失败");
			setPlacesLoading(false);
		});
		return () => {
			abort.abort();
		};
	}, []);
	(0, import_react.useEffect)(() => {
		const media = window.matchMedia("(prefers-reduced-motion: reduce)");
		const apply = () => {
			setReducedMotion(media.matches);
			if (media.matches) setAutoRotate(false);
		};
		apply();
		media.addEventListener("change", apply);
		return () => media.removeEventListener("change", apply);
	}, []);
	const select = (0, import_react.useCallback)((id) => {
		setSelectedId(id);
		setFocusNonce((value) => value + 1);
	}, []);
	const clear = (0, import_react.useCallback)(() => {
		setSelectedId(null);
	}, []);
	const handleCanvasSelect = (0, import_react.useCallback)((id) => {
		if (id) select(id);
		else setSelectedId(null);
	}, [select]);
	const handleReady = (0, import_react.useCallback)(() => setReady(true), []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "stage",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "viewport",
			children: [
				mounted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GlobeCanvas, {
					places,
					placeById,
					selectedId,
					focusNonce,
					hoveredId,
					autoRotate,
					reducedMotion,
					showBackbone,
					labelEl: labelRef,
					onSelect: handleCanvasSelect,
					onHover: setHoveredId,
					onSpinningChange: setSpinning,
					onReady: handleReady
				}) : null,
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: `loader${ready ? " is-done" : ""}`,
					"aria-hidden": ready,
					children: "地表展开中"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vignette" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "pin-label",
					ref: labelRef,
					children: labelPlace ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "pin-name",
						children: labelPlace.name
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "pin-region",
						children: labelPlace.region
					})] }) : null
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Observatory, {
			places,
			placeById,
			placesLoading,
			placesError,
			selectedId,
			hoveredId,
			autoRotate,
			spinning,
			showBackbone,
			reducedMotion,
			onSelect: select,
			onClear: clear,
			onHover: setHoveredId,
			onToggleAuto: () => setAutoRotate((value) => !value),
			onToggleBackbone: () => setShowBackbone((value) => !value)
		})]
	});
}
//#endregion
export { Home as component };
