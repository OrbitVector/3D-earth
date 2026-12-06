export const earthVertex = /* glsl */ `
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

export const earthFragment = /* glsl */ `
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

export const cloudVertex = /* glsl */ `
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

export const cloudFragment = /* glsl */ `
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

export const atmosphereVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const atmosphereFragment = /* glsl */ `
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

export const starVertex = /* glsl */ `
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

export const starFragment = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  if (d > 0.5) discard;
  float alpha = smoothstep(0.5, 0.12, d);
  gl_FragColor = vec4(vColor, alpha * 0.85);
  #include <colorspace_fragment>
}
`;

export const backboneVertex = /* glsl */ `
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

export const backboneFragment = /* glsl */ `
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

export const landingVertex = /* glsl */ `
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

export const landingFragment = /* glsl */ `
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
