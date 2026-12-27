'use strict';
/* Lumière du jeu : les couleurs et les images sont remises à l'échelle réelle avant le calcul de l'éclairage, puis l'image finale est développée comme une photo
   (hautes lumières douces, ombres teintées par le ciel). Ce fichier adapte les matières de Three.js ; il est chargé avant tout le reste. */
(() => {
  const view = `
vec3 mbView(vec3 c) {
  c = min(c, vec3(0.7)) + 0.3 * (1.0 - exp(-max(c - 0.7, vec3(0.0)) / 0.3));          // les blancs s'arrondissent au lieu de s'écraser
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, 1.04), vec3(0.0));
  return pow(c, vec3(0.4545));
}
void main() {`;
  for (const k of ['lambert', 'phong', 'standard', 'physical']) {
    const s = THREE.ShaderLib[k]; s.fragmentShader = s.fragmentShader.replace('void main() {', view)
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = pow(max(totalEmissiveRadiance, vec3(0.0)), vec3(2.2));')
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mbView(gl_FragColor.rgb);').replace('#include <encodings_fragment>', '');
  }
  // la lumière diffuse du ciel vient déjà de la lampe d'ambiance : le ciel ne sert plus qu'aux reflets
  THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getLightProbeIndirectIrradiance( geometry, maxMipLevel );', '');
})();
/* Règle la lampe du soleil et celle du ciel selon le décor. */
function setSun(th) {
  hemiLight.color.set(th.hemi || 0xeef4ff).convertSRGBToLinear(); hemiLight.groundColor.set(th.hemiG || 0x9a917f).convertSRGBToLinear(); hemiLight.intensity = .68 * (th.hemiI || .8) / .8;
  sunLight.color.set(th.sun || 0xfff0d6).convertSRGBToLinear(); sunLight.intensity = 1.3 * (th.sunI || .62) / .62;
}
/* Relief fin calculé à partir d'une photo : les creux sombres et les bosses claires deviennent une carte d'inclinaisons. */
const NMAP = {};
function normalOf(key, im, n, force, wrap) {
  if (NMAP[key]) return NMAP[key]; const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(im, 0, 0, n, n); const I = x.getImageData(0, 0, n, n), d = I.data, h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) h[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; const q = n - 1;
  for (let y = 0; y < n; y++) for (let k = 0; k < n; k++) {
    const l = h[y * n + (k + q) % n], r = h[y * n + (k + 1) % n], u = h[(y + q) % n * n + k], b = h[(y + 1) % n * n + k], dx = (l - r) * force, dy = (b - u) * force, m = 127 / Math.hypot(dx, dy, 1), o = (y * n + k) * 4;
    d[o] = 128 + dx * m; d[o + 1] = 128 + dy * m; d[o + 2] = 128 + m; d[o + 3] = 255;
  }
  x.putImageData(I, 0, 0); const t = NMAP[key] = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = wrap || THREE.RepeatWrapping; t.anisotropy = maxAniso; return t;
}
/* Matière qui réagit à la lumière et reflète le ciel (rough : 0 = miroir, 1 = mat ; metal : 1 = métal). */
function pbr(hex, rough, metal, o) { const k = 'p' + hex + '_' + rough + '_' + (metal || 0); if (!o && matCache[k]) return matCache[k]; const m = new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: rough, metalness: metal || 0 }, o)); if (!o) matCache[k] = m; return m; }
