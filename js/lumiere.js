'use strict';
/* Lumière du jeu : les couleurs et les images sont remises à l'échelle réelle avant le calcul de l'éclairage, puis l'image finale est développée comme une photo
   (hautes lumières douces, ombres teintées par le ciel). Ce fichier adapte les matières de Three.js ; il est chargé avant tout le reste. */
const MBVIEW = `
vec3 mbView(vec3 c) {
  c = max(c, vec3(0.0)); c *= 1.0 + 0.35 * exp(-c / 0.18);                            // les ombres gardent du détail, comme sur une pellicule
  c = min(c, vec3(0.55)) + 0.45 * (1.0 - exp(-max(c - 0.55, vec3(0.0)) / 0.55));      // les blancs s'arrondissent au lieu de s'écraser
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, 1.04), vec3(0.0));
  return pow(c, vec3(0.4545));
}
`;
const MBNOISE = `
float mbRnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float mbNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mbRnd(i), mbRnd(i + vec2(1.0, 0.0)), f.x), mix(mbRnd(i + vec2(0.0, 1.0)), mbRnd(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
/* Le temps qu'il fait, posé sur chaque chose : w.x neige, w.y eau, w.z givre (positif) ou automne (négatif). Ces trois nombres voyagent dans la couleur d'une lampe d'ambiance qui n'éclaire rien (voir meteo.js).
   n, v : direction de la surface et du regard, vues de la caméra. k.x : part couverte de neige, k.y : part mouillée. mbBare : là où les roues ont dégagé le sol. */
const MBWX = MBNOISE + `
float mbBare = 0.0, mbRel = 1.0, mbPool = 0.0;      // mbRel : ombre des sillons sur la neige ; mbPool : eau qui dort dans les ornières
void mbWx(vec3 w, vec3 n, vec3 v, inout vec3 c, inout vec3 glow, out vec3 k) {
  vec3 up = viewMatrix[1].xyz, p = cameraPosition - v * mat3(viewMatrix); float u = dot(n, up), d = length(v), a = mbNoise(p.xz * 0.021), b = d < 1800.0 ? mbNoise(p.xz * 0.17) : 0.5, l = dot(c, vec3(0.3, 0.6, 0.1)); k = vec3(0.0);
  if (w.z < 0.0) { float g = smoothstep(-0.1, 0.16, (c.g - max(c.r, c.b)) / max(c.g, 1e-3)); c = mix(c, mix(vec3(1.75, 1.0, 0.2), vec3(1.8, 0.62, 0.14), smoothstep(0.35, 0.75, a)) * l, -0.55 * w.z * g); }
  if (w.y > 0.0) {
    float fl = smoothstep(0.55, 0.95, u), far = smoothstep(500.0, 1700.0, d), film = fl * mix(smoothstep(0.44, 0.7, mbNoise(mat2(0.8, 0.6, -0.6, 0.8) * p.xz * 0.013 + 7.0) * 0.6 + a * 0.28 + b * 0.12 + 0.1 * (w.y - 0.7)), 0.42, far); c *= 1.0 - w.y * (0.16 + 0.2 * fl + 0.1 * film);
    vec3 e = normalize(v); float f = pow(1.0 - clamp(dot(e, normalize(mix(n, up, 0.8 * film))), 0.0, 1.0), 3.6);
#ifdef USE_FOG
    glow += pow(fogColor, vec3(2.2)) * w.y * f * (0.1 * fl + 0.6 * film);
#endif
    k.y = w.y * max(0.6 * fl, film);
    if (mbPool > 0.0) { float g = pow(1.0 - clamp(dot(e, up), 0.0, 1.0), 2.3); c = mix(c, c * 0.34 + vec3(0.02, 0.013, 0.007), 0.85 * mbPool); k.y = max(k.y, mbPool);
#ifdef USE_FOG
      glow += pow(fogColor, vec3(2.2)) * mbPool * (0.05 + 0.66 * g);
#endif
    }
  }
  if (w.z > 0.0) {
    float s = w.z * smoothstep(-0.25, 0.9, u + (b - 0.5) * 0.9) * (0.1 + 0.42 * smoothstep(0.25, 0.8, a * 0.6 + b * 0.4)) * (1.0 - 0.8 * mbBare); c = mix(c, vec3(0.5, 0.58, 0.68), s);
    if (d < 800.0) { vec2 q = floor(p.xz * 0.5); float r = mbRnd(q); glow += vec3(0.9, 0.96, 1.0) * step(0.975, r) * s * pow(abs(sin(r * 900.0 + dot(normalize(v), vec3(41.0, 23.0, 0.0)))), 9.0) * (1.0 - d / 800.0); }
  }
  if (w.x > 0.0) {
    float s = w.x * smoothstep(0.14, 0.48, u + (a - 0.5) * 0.45 + (b - 0.5) * 0.4) * (1.0 - 0.84 * mbBare); vec3 sn = mix(vec3(0.66, 0.72, 0.82), vec3(0.3, 0.35, 0.43), smoothstep(0.03, 0.5, mbBare)) * (0.84 + 0.16 * b); c = mix(c * (1.0 - 0.3 * w.x * mbBare), sn * mix(vec3(0.5, 0.6, 0.78) * mbRel, vec3(mbRel), clamp(mbRel, 0.0, 1.0)), s); k.x = s;      // neige tassée plus sombre, creux bleutés
  }
}
`;
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('vec3 irradiance = ambientLightColor;', 'vec3 irradiance = vec3(0.0);');
(() => {
  const view = MBVIEW + MBWX + 'void main() {';
  const wx = { lambert: ['vWxN', 'vWxV', ''], phong: ['normal', 'vViewPosition', ' specularStrength *= (1.0 - mbK.x) * (1.0 + mbK.y);'], standard: ['normal', 'vViewPosition', ' roughnessFactor = mix(mix(roughnessFactor, 0.2, 0.75 * mbK.y), 0.92, mbK.x); metalnessFactor *= 1.0 - mbK.x;'] }; wx.physical = wx.standard;
  for (const k of ['lambert', 'phong', 'standard', 'physical']) {
    const s = THREE.ShaderLib[k]; s.fragmentShader = s.fragmentShader.replace('void main() {', view)
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = pow(max(totalEmissiveRadiance, vec3(0.0)), vec3(2.2));\n#ifndef MB_DRY\n if (dot(abs(ambientLightColor), vec3(1.0)) > 0.001) { vec3 mbK; mbWx(ambientLightColor, ' + wx[k][0] + ', ' + wx[k][1] + ', diffuseColor.rgb, totalEmissiveRadiance, mbK);' + wx[k][2] + ' }\n#endif')
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mbView(gl_FragColor.rgb);').replace('#include <encodings_fragment>', '');
    if (k === 'lambert') { s.fragmentShader = 'varying vec3 vWxN, vWxV;\n' + s.fragmentShader; s.vertexShader = 'varying vec3 vWxN, vWxV;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vWxN = normalize(transformedNormal); vWxV = -mvPosition.xyz;'); }
  }
  // la lumière diffuse du ciel vient déjà de la lampe d'ambiance : le ciel ne sert plus qu'aux reflets
  THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getLightProbeIndirectIrradiance( geometry, maxMipLevel );', '');
})();
/* Relief fin calculé à partir d'une photo : les creux sombres et les bosses claires deviennent une carte d'inclinaisons. */
const NMAP = {};
function normalOf(key, im, n, force, wrap) {
  if (NMAP[key]) return NMAP[key]; const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(im, 0, 0, n, n); const I = x.getImageData(0, 0, n, n), d = I.data, h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) h[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; const q = n - 1;
  for (let y = 0; y < n; y++) {
    const R = y * n, U = (y ? y - 1 : q) * n, B = (y < q ? y + 1 : 0) * n;
    for (let k = 0; k < n; k++) { const dx = (h[R + (k ? k - 1 : q)] - h[R + (k < q ? k + 1 : 0)]) * force, dy = (h[B + k] - h[U + k]) * force, m = 127 / Math.sqrt(dx * dx + dy * dy + 1), o = (R + k) * 4; d[o] = 128 + dx * m; d[o + 1] = 128 + dy * m; d[o + 2] = 128 + m; d[o + 3] = 255; }
  }
  x.putImageData(I, 0, 0); const t = NMAP[key] = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = wrap || THREE.RepeatWrapping; t.anisotropy = maxAniso; return t;
}
/* Matière qui réagit à la lumière et reflète le ciel (rough : 0 = miroir, 1 = mat ; metal : 1 = métal). */
function pbr(hex, rough, metal, o) { const k = 'p' + hex + '_' + rough + '_' + (metal || 0); if (!o && matCache[k]) return matCache[k]; const m = new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: rough, metalness: metal || 0 }, o)); if (!o) matCache[k] = m; return m; }
/* Neige, givre et eau ne se déposent ni sur les pilotes ni sur les lettres : o = une matière, ou un objet et tout ce qu'il contient. */
function dryMat(o) { const f = m => { if (m && !(m.defines && 'MB_DRY' in m.defines)) { m.defines = Object.assign({}, m.defines, { MB_DRY: '' }); m.needsUpdate = true; } }; if (o.isMaterial) f(o); else o.traverse(q => { if (q.material) (Array.isArray(q.material) ? q.material : [q.material]).forEach(f); }); return o; }
