// How monsters are lit: skin with scales or fur, horn and tooth, hair, wing skin, eyes.
// One set of shared dials per monster (hit flash, charge glow, freeze, poison, fade) drives all of them.
import * as THREE from 'three';
import { skinTexture } from './textures.js';
import { PALETTES, SKINS } from './palettes.js';

const col = (h) => new THREE.Color(h);

export function makeDials() {
  return {
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uFlashCol: { value: col('#ffeccb') },
    uCharge: { value: 0 },
    uPower: { value: col('#8dff2e') },
    uIce: { value: 0 },
    uSick: { value: 0 },
    uBurn: { value: 0 },
    uGone: { value: 0 },
    uRage: { value: 0 },
    uSway: { value: new THREE.Vector3() },
    uHit: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
    uHitT: { value: new THREE.Vector3(9, 9, 9) },
    uRimDir: { value: new THREE.Vector3(-0.4, 0.45, -0.8) },
    uRim: { value: col('#ffb27a') },
    uBlink: { value: 0 },
    uAngry: { value: 0.8 },
    uLid: { value: col('#444444') },
    uEye: { value: col('#ffd23a') },
    uEyeGlow: { value: 0.35 },
  };
}

const VERT_HEAD = `
attribute vec4 aInfo; varying vec4 vInfo; uniform float uTime; uniform vec3 uSway; uniform vec4 uHit[3]; uniform vec3 uHitT;
`;
const VERT_BODY = `
#include <skinning_vertex>
vInfo = aInfo;
{
  float sw = SWAY; float ph = aInfo.w * 40.0 + position.x * 3.0;
  transformed += (uSway * 1.6 + vec3(sin(uTime * 1.7 + ph), sin(uTime * 2.3 + ph * 1.3) * 0.5, cos(uTime * 1.9 + ph)) * 0.12) * sw;
  vec3 nn = normalize(objectNormal); // a blow sends a wave through the flesh
  for (int i = 0; i < 3; i++) { float d = distance(transformed, uHit[i].xyz); float t = uHitT[i]; transformed += nn * uHit[i].w * FLESH * sin(d * 15.0 - t * 34.0) * exp(-d * 3.2 - t * 6.5) * smoothstep(0.0, 0.05, t); }
}`;
const FRAG_DIALS = `
uniform float uTime, uFlash, uCharge, uIce, uSick, uBurn, uGone, uRage; uniform vec3 uFlashCol, uPower, uRim, uRimDir; varying vec4 vInfo;
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
// The last step every monster surface shares: edge light, status tints, hit flash, fading out.
const FRAG_END = `
{
  vec3 V = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 3.0); vec3 rd = normalize((viewMatrix * vec4(uRimDir, 0.0)).xyz);
  float rl = clamp(dot(normal, rd) * 0.6 + 0.4, 0.0, 1.0); outgoingLight += uRim * fr * rl * RIM;
  outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.35, 0.75, 0.25) + vec3(0.02, 0.10, 0.0), uSick * 0.7);
  outgoingLight = mix(outgoingLight, vec3(0.42, 0.72, 0.95) * (0.35 + dot(outgoingLight, vec3(0.5))) + fr * vec3(0.6, 0.9, 1.0), uIce);
  outgoingLight = mix(outgoingLight, outgoingLight * 0.25, uBurn * 0.8); outgoingLight += vec3(1.0, 0.12, 0.03) * uRage * (fr * 1.6 + 0.05) * (0.75 + 0.25 * sin(uTime * 9.0));
  outgoingLight = mix(outgoingLight, uFlashCol, uFlash);
  if (uGone > 0.001 && hash12(gl_FragCoord.xy) < uGone) discard;
}
#include <opaque_fragment>`;

function patch(mat, dials, own, o) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, dials, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_HEAD + (o.vertHead ?? ''))
      .replace(
        '#include <skinning_vertex>',
        VERT_BODY.replace('SWAY', o.sway ?? '0.0').replaceAll('FLESH', o.flesh ?? '1.0') + (o.vert ?? '')
      );
    let f = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_DIALS + (o.fragHead ?? ''))
      .replace('#include <opaque_fragment>', FRAG_END.replace('RIM', o.rim ?? '1.0'));
    for (const [k, v] of Object.entries(o.frag ?? {})) f = f.replace(`#include <${k}>`, v);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}

export function skinMaterial(dials, own) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
  return patch(m, dials, own, {
    key: 'skin',
    sway: 'aInfo.w',
    flesh: '1.0',
    rim: '((0.34 + 0.6 * uSheen) * smoothstep(0.35, 0.95, vInfo.y))',
    vertHead: `attribute vec4 aMask; varying vec4 vMask; varying vec3 vRest, vRestN, vSx, vSy, vBlot;
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`,
    vert: `
      vMask = aMask; vRest = position; vRestN = normal; vBlot = vec3(n3(position * 1.9 + 20.0), n3(position * 4.6 + 31.0), n3(position * 8.0 + 43.0));
      #ifdef USE_SKINNING
        vSx = normalMatrix * mat3(skinMatrix) * vec3(1.0, 0.0, 0.0); vSy = normalMatrix * mat3(skinMatrix) * vec3(0.0, 1.0, 0.0);
      #else
        vSx = normalMatrix * vec3(1.0, 0.0, 0.0); vSy = normalMatrix * vec3(0.0, 1.0, 0.0);
      #endif`,
    fragHead: `
      varying vec4 vMask; varying vec3 vRest, vRestN, vSx, vSy, vBlot; uniform sampler2D uSkin; uniform vec4 uSurf; uniform vec4 uSurf2; uniform vec3 cBack, cSide, cBelly, cAccent, cMark; uniform vec2 uPattern; uniform float uSheen, uLava, uJelly, uHalf;
      vec4 gTex; float gPlate; float gH; float gHot, gSeam;
      vec3 triW() { vec3 w = pow(abs(normalize(vRestN)), vec3(5.0)); return w / (w.x + w.y + w.z); }
      vec4 tri(float s) { vec3 w = triW(); return texture2D(uSkin, vRest.yx * s) * w.z + texture2D(uSkin, vRest.zx * s) * w.y + texture2D(uSkin, vRest.zy * s) * w.x; }`,
    frag: {
      color_fragment: `
        gTex = tri(uSurf.x); float blot = vBlot.x * 0.6 + vBlot.y * 0.4; vec3 rn = normalize(vRestN); float along = vInfo.x, core = vInfo.z;
        float up = clamp(rn.y * 0.5 + 0.5 + (blot - 0.5) * 0.75, 0.0, 1.0);
        // half earth, half lava: a jagged, slanting split, so both halves show from either side
        gHot = 1.0; gSeam = 0.0; vec3 kBack = cBack, kSide = cSide, kBelly = cBelly;
        if (uHalf > 0.5) { float d = vRest.z * 0.6 + 1.24 - vRest.y + (vBlot.y - 0.5) * 0.55 + (vBlot.z - 0.5) * 0.3 + (gTex.z - 0.5) * 0.12; gHot = smoothstep(-0.015, 0.015, d); gSeam = 1.0 - smoothstep(0.0, 0.05, abs(d));
          kBack = mix(cBack, vec3(0.0103, 0.0056, 0.0052), gHot); kSide = mix(cSide, vec3(0.0252, 0.0123, 0.0091), gHot); kBelly = mix(cBelly, vec3(0.0685, 0.0252, 0.0130), gHot); }
        vec3 c = mix(kSide, kBack, smoothstep(0.40, 0.86, up)); c *= 0.82 + 0.36 * vBlot.y;
        // stripes run round the body, spots scatter; both fade toward the belly
        float w = vRest.x * 1.1 + along * 1.2 * core + vRest.y * 0.25 + (vBlot.x - 0.5) * 1.1 + (vBlot.y - 0.5) * 0.35; float stripe = smoothstep(0.30, 0.52, sin(w * 8.5) * 0.5 + 0.5 - 0.42 * (1.0 - up)); float spot = smoothstep(0.60, 0.68, vBlot.z * 0.75 + vBlot.y * 0.25);
        c = mix(c, cMark, clamp(stripe * uPattern.x + spot * uPattern.y, 0.0, 1.0) * smoothstep(0.22, 0.55, up) * (1.0 - vMask.x) * (1.0 - clamp(vMask.y, 0.0, 1.0)));
        float belly = clamp(vMask.x, 0.0, 1.0); c = mix(c, kBelly * (0.86 + 0.24 * blot), belly * 0.94);
        // belly plates: broad bands that overlap toward the tail
        float band = fract(along * uSurf2.x); gPlate = belly * uSurf2.y * core; float lip = smoothstep(0.0, 0.10, band) * (1.0 - smoothstep(0.90, 1.0, band) * 0.6); c *= mix(1.0, 0.52 + 0.48 * lip, gPlate);
        c = mix(c, cAccent, clamp(vMask.y, 0.0, 1.0) * 0.88); c *= 1.0 - clamp(vMask.z, 0.0, 1.6) * 0.58;
        gH = mix(gTex.z, 0.85, gPlate * 0.75); c *= 1.0 + (gTex.w - 0.5) * uSurf.w * (1.0 - gPlate * 0.6); c *= mix(1.0, 0.42 + 0.72 * gH, uSurf.z);
        c = mix(c, vec3(0.30, 0.035, 0.045) * (0.7 + 0.5 * gTex.z), clamp(vMask.w, 0.0, 1.0)); c = mix(c, c * c * 0.6, uJelly * 0.35);
        float ao = clamp(vInfo.y, 0.0, 1.0); c *= mix(0.42, 1.0, ao * ao * (3.0 - 2.0 * ao)); diffuseColor.rgb = c;`,
      roughnessmap_fragment: `float roughnessFactor = clamp(uSurf2.z * mix(1.15, 0.82, gH) - gPlate * 0.12 - vMask.w * 0.45, 0.06, 1.0);`,
      normal_fragment_maps: `
        { vec3 w3 = triW(); float s = uSurf.x; vec2 a = texture2D(uSkin, vRest.yx * s).xy * 2.0 - 1.0, b = texture2D(uSkin, vRest.zx * s).xy * 2.0 - 1.0, d = texture2D(uSkin, vRest.zy * s).xy * 2.0 - 1.0; float k = uSurf.y * (1.0 - gPlate * 0.7) * (1.0 - clamp(vMask.w, 0.0, 1.0) * 0.6);
          vec3 r = normalize(vRestN); vec3 t = vec3(a.y, a.x, 0.0) * w3.z + vec3(b.y, 0.0, b.x) * w3.y + vec3(0.0, d.y, d.x) * w3.x; t -= r * dot(t, r); r = normalize(r + t * k);
          float bd = fract(vInfo.x * uSurf2.x); float e = (smoothstep(0.0, 0.12, bd) - 1.0) + smoothstep(0.80, 1.0, bd); r = normalize(r + vec3(0.0, -e * 0.55, 0.0) * gPlate);
          vec3 X = normalize(vSx), Y = normalize(vSy - X * dot(vSy, X)); vec3 nn = normalize(mat3(X, Y, cross(X, Y)) * r); normal = gl_FrontFacing ? nn : -nn; }`,
      aomap_fragment: `{ float ao = clamp(vInfo.y, 0.0, 1.0); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directSpecular *= smoothstep(0.1, 0.6, ao); }`,
      emissivemap_fragment: `
        { float crack = 1.0 - smoothstep(0.10, 0.42, gTex.z); float halo = 1.0 - smoothstep(0.10, 0.80, gTex.z); totalEmissiveRadiance += uLava * gHot * (vec3(1.0, 0.30, 0.03) * crack * 1.25 + vec3(0.75, 0.05, 0.0) * halo * halo * 0.55) * (1.0 + 0.45 * sin(uTime * 2.0 + vRest.x * 4.0)) * (0.35 + 0.65 * vInfo.y); totalEmissiveRadiance += vec3(1.0, 0.22, 0.01) * gSeam * gSeam * 1.0;
          // the throat and chest light up as a power builds
          float th = smoothstep(2.6, 0.2, vInfo.x) * vInfo.z; float wave = 0.65 + 0.35 * sin(vInfo.x * 9.0 + uTime * 16.0); totalEmissiveRadiance += uPower * uCharge * th * (0.25 + 1.3 * vMask.x) * wave * (0.5 + 0.8 * (1.0 - gTex.z)); totalEmissiveRadiance += uPower * uCharge * vMask.w * 1.4; }`,
    },
  });
}

// Horn, claw, tooth, beak, metal, tongue, crystal: told apart by vKind.w.
export function hardMaterial(dials, own) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0 });
  return patch(m, dials, own, {
    key: 'hard',
    flesh: '0.0',
    rim: '0.75',
    vertHead: 'attribute vec4 aCol; varying vec4 vKind; varying vec3 vRest;',
    vert: 'vKind = aCol; vRest = position;',
    fragHead:
      'varying vec4 vKind; varying vec3 vRest; uniform vec3 cHorn0, cHorn1, cAccent, cBack, cSide; float gRough; float gMetal; vec3 gGlow;',
    frag: {
      color_fragment: `
        float k = vKind.w, u = vKind.x; vec3 c; gRough = 0.42; gMetal = 0.0; gGlow = vec3(0.0); float grain = 0.5 + 0.5 * sin(vRest.x * 90.0 + vRest.y * 140.0 + sin(vRest.z * 60.0) * 2.0);
        if (k < 0.5) { c = mix(cHorn0, cHorn1, smoothstep(0.05, 0.95, u)); c = mix(c, cAccent, vKind.y * 0.75); c *= 0.86 + 0.16 * grain; c *= 0.45 + 0.55 * smoothstep(0.0, 0.18, u); gGlow = uPower * (uCharge * 0.55 * u + vKind.z * 0.35); }
        else if (k < 1.5) { c = mix(vec3(0.62, 0.47, 0.28), vec3(0.93, 0.89, 0.76), smoothstep(0.0, 0.45, u)); gRough = 0.24; }
        else if (k < 2.5) { c = mix(vec3(0.95, 0.62, 0.10), vec3(0.16, 0.12, 0.10), smoothstep(0.42, 0.95, u)); c *= 0.9 + 0.1 * grain; gRough = 0.3; }
        else if (k < 3.5) { c = vec3(1.0, 0.74, 0.28); gRough = 0.22; gMetal = 1.0; }
        else if (k < 4.5) { c = mix(vec3(0.62, 0.16, 0.20), vec3(0.86, 0.42, 0.46), vKind.y + 0.2 * u); gRough = 0.24; }
        else if (k > 8.5) { float ring = 0.5 + 0.5 * sin(vKind.z * 95.0); vec3 hi = mix(cSide, cAccent, 0.22 + 0.22 * vKind.y); hi = mix(hi, cHorn1, 0.35 * smoothstep(0.16, 0.0, vKind.z)); c = mix(cBack * 0.30, hi * (0.80 + 0.20 * ring), smoothstep(0.05, 0.75, u)); c *= 0.9 + 0.1 * grain; gRough = 0.36; gGlow = uPower * uCharge * smoothstep(0.35, 0.0, u) * 1.2; }
        else { c = mix(cAccent * 0.35, cAccent, u); gRough = 0.08; gGlow = cAccent * (0.25 + 0.7 * (1.0 - u) + uCharge) * 0.9; }
        diffuseColor.rgb = c;`,
      roughnessmap_fragment: 'float roughnessFactor = gRough;',
      metalnessmap_fragment: 'float metalnessFactor = gMetal;',
      emissivemap_fragment: 'totalEmissiveRadiance += gGlow;',
    },
  });
}

// Mane, ruff and feathers.
export function softMaterial(dials, own) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
  return patch(m, dials, own, {
    key: 'soft',
    sway: 'aInfo.x',
    flesh: '0.4',
    rim: '1.3',
    vertHead: 'attribute vec4 aCol; varying vec4 vKind;',
    vert: 'vKind = aCol;',
    fragHead: 'varying vec4 vKind; uniform vec3 cFur0, cFur1; uniform float uFeather;',
    frag: {
      color_fragment: `
      float u = vKind.x, t = vKind.y; vec3 c = mix(cFur0, cFur1, clamp(t, 0.0, 1.0)); float strand = 0.5 + 0.5 * sin(vInfo.z * 44.0 + vInfo.w * 30.0 + u * 5.0); c *= 0.80 + 0.26 * strand * (1.0 - uFeather * 0.6); c *= mix(0.30, 1.18, smoothstep(0.0, 0.62, u)); c *= 0.86 + 0.28 * vInfo.w;
      c = mix(c, c * 0.45, uFeather * smoothstep(0.86, 0.98, u)); float q = abs(fract(vInfo.z * 2.0 + 0.25) - 0.5); c = mix(c, c * 1.35 + 0.02, uFeather * smoothstep(0.10, 0.0, q) * 0.5); diffuseColor.rgb = c;`,
    },
  });
}

// Wing skin lets the light behind it through.
export function webMaterial(dials, own) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide });
  return patch(m, dials, own, {
    key: 'web',
    sway: 'aInfo.x',
    flesh: '0.6',
    rim: '0.6',
    vertHead: 'attribute vec4 aCol; varying vec4 vKind; varying vec3 vRest;',
    vert: 'vKind = aCol; vRest = position;',
    fragHead: 'varying vec4 vKind; varying vec3 vRest; uniform vec3 cWeb, cBack; uniform sampler2D uSkin;',
    frag: {
      color_fragment: `
      float g = vInfo.z, h = vInfo.y; vec4 q = texture2D(uSkin, vec2(g * 1.3 + vInfo.w, h * 2.2)); float vein = smoothstep(0.10, 0.0, abs(sin(g * 9.42 + sin(h * 7.0) * 0.35)) * 0.6 + q.z * 0.12); vec3 c = mix(cWeb, cBack, 0.55 * (1.0 - h) + 0.25 * vein); c *= 0.72 + 0.5 * q.w; diffuseColor.rgb = c;`,
      emissivemap_fragment: `{ vec3 L = normalize((viewMatrix * vec4(uRimDir, 0.0)).xyz); float back = clamp(-dot(normal, L) * (gl_FrontFacing ? 1.0 : 1.0), 0.0, 1.0) + 0.25; totalEmissiveRadiance += cWeb * uRim * back * 0.34 * (0.6 + 0.4 * vInfo.y); }`,
    },
  });
}

// Wet eyes with a real iris, a slit or round pupil, and lids that blink and scowl.
export function eyeMaterial(dials, own) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0 });
  return patch(m, dials, own, {
    key: 'eye',
    flesh: '0.0',
    rim: '0.0',
    vertHead: 'attribute vec4 aCol; varying vec4 vKind;',
    vert: 'vKind = aCol;',
    fragHead: 'varying vec4 vKind; uniform vec3 uEye, uLid; uniform float uBlink, uAngry, uEyeGlow; vec3 gE; float gR;',
    frag: {
      color_fragment: `
        vec3 d = normalize(vKind.xyz); float k = vKind.w; float a = acos(clamp(d.x, -1.0, 1.0)); vec2 e = d.zy; float side = vInfo.x; gE = vec3(0.0); gR = 0.05; vec3 c;
        float ir = 0.92; float pu = k < 0.5 ? length(e) / 0.36 : k < 1.5 ? length(e * vec2(3.6, 0.92)) / 0.62 : k < 2.5 ? length(e * vec2(0.85, 3.0)) / 0.58 : 9.0; float an = atan(e.y, e.x); float streak = 0.75 + 0.25 * sin(an * 23.0 + sin(an * 7.0) * 2.0);
        vec3 iris = mix(uEye * 1.05, uEye * 0.32, smoothstep(0.35, ir, a)) * streak; iris = mix(iris, uEye * 1.5, smoothstep(0.55, 0.25, a) * 0.5); c = mix(iris, vec3(0.90, 0.86, 0.76), smoothstep(ir - 0.03, ir + 0.06, a)); c *= 1.0 - smoothstep(ir - 0.14, ir, a) * (1.0 - smoothstep(ir, ir + 0.10, a)) * 0.75; c = mix(vec3(0.004), c, smoothstep(0.86, 1.06, pu)); gE = iris * uEyeGlow * smoothstep(0.9, 1.1, pu) * (1.0 - smoothstep(ir - 0.1, ir, a));
        if (k > 2.5) { c = vec3(0.006); gE = vec3(0.0); }
        // lids: the upper one slants down toward the snout when angry
        float inner = d.z * side; float upper = 0.66 - uAngry * (0.48 + 0.85 * inner) - uBlink * 1.7; float lower = -0.72 + uBlink * 0.35 + uAngry * 0.10; float lid = max(smoothstep(upper - 0.02, upper + 0.03, d.y), smoothstep(lower + 0.02, lower - 0.03, d.y)); if (k > 2.5) lid *= step(0.5, uBlink);
        float edge = smoothstep(upper - 0.16, upper - 0.02, d.y); c *= 1.0 - edge * 0.55; c = mix(c, uLid * (0.7 + 0.3 * smoothstep(upper, upper + 0.3, d.y)), lid); gE *= 1.0 - lid; gR = mix(0.05, 0.6, lid); diffuseColor.rgb = c;`,
      roughnessmap_fragment: 'float roughnessFactor = gR;',
      emissivemap_fragment: 'totalEmissiveRadiance += gE;',
    },
  });
}

// Colour and surface dials for a recipe; call again to repaint without rebuilding.
export function paint(own, dials, recipe) {
  const P = PALETTES[recipe.color] ?? PALETTES.venom,
    S = SKINS[recipe.skin] ?? SKINS.scales;
  const set = (k, v) => {
    (own[k] ??= { value: null }).value = v;
  };
  set('uSkin', skinTexture(S.tex));
  set('uSurf', new THREE.Vector4(S.size, S.bump, S.crease, S.vary));
  const plates =
    recipe.skin === 'scales' || recipe.skin === 'stone' || recipe.skin === 'lava' || S.half
      ? 0.95
      : recipe.skin === 'slime'
        ? 0.35
        : 0;
  set('uSurf2', new THREE.Vector4(8.2, plates, S.rough, 0));
  for (const [k, v] of [
    ['cBack', P.back],
    ['cSide', P.side],
    ['cBelly', P.belly],
    ['cAccent', P.accent],
    ['cMark', P.mark],
    ['cHorn0', P.horn[0]],
    ['cHorn1', P.horn[1]],
    ['cFur0', P.fur[0]],
    ['cFur1', P.fur[1]],
    ['cWeb', P.web],
  ])
    set(k, col(v));
  if (recipe.skin === 'lava') {
    set('cBack', col('#1a1210'));
    set('cSide', col('#2c1d18'));
    set('cBelly', col('#4a2c1e'));
  }
  if (S.half) {
    set('cBack', col('#5c8f2e')); // grass on top, soil below
    set('cSide', col('#8a5a30'));
    set('cBelly', col('#b98f5c'));
  }
  set('uPattern', S.half ? new THREE.Vector2(0, 0) : new THREE.Vector2(P.pattern[0], P.pattern[1]));
  set('uHalf', S.half ?? 0);
  set('uSheen', S.sheen ?? 0);
  set('uLava', S.glow ?? 0);
  set('uJelly', S.jelly ?? 0);
  set('uFeather', recipe.head === 'eagle' || recipe.back === 'featherwings' ? 1 : 0);
  dials.uEye.value.set(P.eye);
  dials.uLid.value.copy(col(P.back)).lerp(col(P.side), 0.35);
  return own;
}
