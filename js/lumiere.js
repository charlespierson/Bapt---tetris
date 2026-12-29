'use strict';
/* Lumière du jeu : les couleurs et les images sont remises à l'échelle réelle avant le calcul de l'éclairage, puis l'image finale est développée comme une photo
   (hautes lumières douces, ombres teintées par le ciel). Ce fichier adapte les matières de Three.js ; il est chargé avant tout le reste. */
(() => {
  const view = `
vec3 mbView(vec3 c) {
  c = max(c, vec3(0.0)); c *= 1.0 + 0.35 * exp(-c / 0.18);                            // les ombres gardent du détail, comme sur une pellicule
  c = min(c, vec3(0.55)) + 0.45 * (1.0 - exp(-max(c - 0.55, vec3(0.0)) / 0.55));      // les blancs s'arrondissent au lieu de s'écraser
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
