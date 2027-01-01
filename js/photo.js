'use strict';
/* L'appareil photo : l'image 3D est d'abord dessinée hors de l'écran avec sa profondeur, puis « développée » — ombres de contact entre les objets et le sol,
   mise au point sur la voiture, flou de vitesse, halo des hautes lumières, courbe de couleurs d'une photo, coins assombris et grain fin.
   PHOTO.q : 2 = tout, 1 = sans ombres de contact ni flou de profondeur, 0 = dessin direct à l'écran (téléphones qui peinent). */
const PHOTO = { q: 2, rt: null, ao: null, half: null, blur: null, glow: null, glow2: null, W: 0, H: 0, M: null, cam: null, scene: null, quad: null, frame: 0, ok: true };
const PH_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/* Profondeur d'un point de l'image. Le sol immense n'écrit pas la sienne : elle se calcule avec le rayon du regard. uL = 1 / focales puis distances mini et maxi ; uV = part verticale des axes de la caméra et sa hauteur ; uO = décentrement de l'objectif. */
const PH_EYE = `
uniform highp sampler2D tD; uniform vec4 uL, uV, uRect; uniform vec2 uO; varying vec2 vUv;
vec2 inView(vec2 uv) { return clamp(uv, uRect.xy + uPx, uRect.xy + uRect.zw - uPx); }
vec2 ndc(vec2 uv) { return (uv - uRect.xy) / uRect.zw * 2.0 - 1.0; }
float eye(vec2 uv) {
  float z = texture2D(tD, uv).x; if (z < 0.999999) return uL.z * uL.w / (uL.w - z * (uL.w - uL.z));
  float y = dot(vec3((ndc(uv) + uO) * uL.xy, -1.0), uV.xyz); return y < -0.0002 ? min(uV.w / -y, uL.w) : uL.w;
}
vec3 spot(vec2 uv) { float d = eye(uv); return vec3((ndc(uv) + uO) * uL.xy * d, -d); }`;
function photoMat(uniforms, fs, o) { return new THREE.ShaderMaterial(Object.assign({ uniforms, vertexShader: PH_VS, fragmentShader: fs, depthTest: false, depthWrite: false, extensions: { derivatives: true } }, o)); }
function photoInit() {
  const S = PHOTO, v4 = () => ({ value: new THREE.Vector4() }), v2 = () => ({ value: new THREE.Vector2() }), t = () => ({ value: null }), f = v => ({ value: v });
  S.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); S.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); S.quad = new THREE.Mesh(g); S.quad.frustumCulled = false; S.scene.add(S.quad);
  const U = S.U = { tD: t(), uL: v4(), uV: v4(), uRect: v4(), uO: v2() }, eye = () => ({ tD: U.tD, uL: U.uL, uV: U.uV, uRect: U.uRect, uO: U.uO });
  S.M = {
    // ombres de contact (canal rouge) et netteté (canal vert : 0,5 = net, moins = trop près, plus = trop loin)
    ao: photoMat(Object.assign(eye(), { uPx: v2(), uD: v2(), uF: v4(), uT: f(0) }), 'uniform vec2 uPx, uD; uniform vec4 uF; uniform float uT;' + PH_EYE + `
void main() {
  // cette passe est deux fois plus petite que l'image : sans ce recalage sur le milieu d'un point, la profondeur saute d'une ligne à l'autre et raye le sol
  vec2 at = (floor(vUv / uD + 0.25) + 0.5) * uD; vec3 p = spot(at); float d = -p.z, a = 0.0; vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  // seize orientations rangées par carrés de 4 × 4 points : le tirage final fait la moyenne d'un carré entier, il ne reste aucun grain sur la neige
  float turn = 6.2832 * fract((mod(floor(gl_FragCoord.x), 4.0) + 4.0 * mod(floor(gl_FragCoord.y), 4.0)) * 0.4375), R = 44.0, r = min(R / (d * uL.y), 0.16);
  if (d < 4200.0) for (int i = 0; i < 10; i++) {
    float k = (float(i) + 0.5) / 10.0, w = turn + float(i) * 2.4; vec2 q = inView(vUv + vec2(cos(w) * uL.y / uL.x, sin(w)) * r * k * uRect.zw * 0.5); vec3 v = spot((floor(q / uD + 0.25) + 0.5) * uD) - p; float vv = dot(v, v);
    a += max(0.0, dot(v, n) - 0.9 - 0.004 * d) * pow(max(0.0, 1.0 - vv / (R * R)), 2.0) / (vv + 90.0) * R;
  }
  a = clamp(a * 0.2, 0.0, 0.85) * (1.0 - smoothstep(2200.0, 4200.0, d));
  float c = d > uF.y ? (1.0 - uF.y / d) * uF.z : -clamp((uF.x - d) / uF.x, 0.0, 1.0) * uF.w;
  gl_FragColor = vec4(1.0 - a, 0.5 + 0.5 * clamp(c, -1.0, 1.0), 0.0, 1.0);
}`),
    // image réduite de moitié ; sa netteté voyage dans la transparence
    half: photoMat({ tC: t(), tA: t() }, 'uniform sampler2D tC, tA; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tC, vUv).rgb, texture2D(tA, vUv).g); }'),
    // flou d'objectif : disque de points en spirale ; un point net ne bave pas sur ses voisins flous
    blur: photoMat({ tC: t(), uPx: v2(), uRect: U.uRect, uMax: f(6) }, `uniform sampler2D tC; uniform vec2 uPx; uniform vec4 uRect; uniform float uMax; varying vec2 vUv;
void main() {
  vec4 c0 = texture2D(tC, vUv); float a0 = abs(c0.a * 2.0 - 1.0), turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.25; vec3 s = c0.rgb; float n = 1.0, near = 0.0; vec2 lo = uRect.xy + uPx, hi = uRect.xy + uRect.zw - uPx;
  for (int i = 0; i < 22; i++) {
    float r = sqrt((float(i) + 0.5) / 22.0), w = float(i) * 2.399963 + turn; vec4 q = texture2D(tC, clamp(vUv + vec2(cos(w), sin(w)) * r * uMax * uPx, lo, hi)); float c = q.a * 2.0 - 1.0, reach = c < 0.0 ? -c : min(c, max(a0, 0.0) + 0.02);
    float k = smoothstep(r - 0.22, r + 0.04, reach) * (1.0 + 3.0 * pow(max(max(q.r, q.g), q.b), 8.0)); s += q.rgb * k; n += k; if (c < 0.0) near += smoothstep(r - 0.3, r, -c);
  }
  gl_FragColor = vec4(s / n, clamp(max(smoothstep(0.03, 0.3, a0), near / 7.0), 0.0, 1.0));
}`),
    // hautes lumières, puis étalement en deux passes
    pick: photoMat({ tC: t() }, 'uniform sampler2D tC; varying vec2 vUv; void main() { vec3 c = texture2D(tC, vUv).rgb; float l = max(max(c.r, c.g), c.b); gl_FragColor = vec4(c * c * smoothstep(0.72, 1.0, l), 1.0); }'),
    soft: photoMat({ tC: t(), uD: v2() }, 'uniform sampler2D tC; uniform vec2 uD; varying vec2 vUv; void main() { vec3 s = texture2D(tC, vUv).rgb * 0.227; for (int i = 1; i < 5; i++) { float k = float(i), w = i == 1 ? 0.1946 : i == 2 ? 0.1216 : i == 3 ? 0.054 : 0.0162; s += (texture2D(tC, vUv + uD * k * 1.4).rgb + texture2D(tC, vUv - uD * k * 1.4).rgb) * w; } gl_FragColor = vec4(s, 1.0); }'),
    // tirage final
    print: photoMat(Object.assign(eye(), { uPx: v2(), tC: t(), tA: t(), tB: t(), tG: t(), tH: t(), uPrev: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uMove: f(0), uQ: f(1), uSeed: f(0), uWet: v2(), uTone: v4(), uTint: { value: new THREE.Vector3(1, 1, 1) } }), 'uniform sampler2D tC, tA, tB, tG, tH; uniform vec2 uPx; uniform mat4 uPrev, uInv; uniform float uMove, uQ, uSeed; uniform vec2 uWet; uniform vec4 uTone; uniform vec3 uTint;' + PH_EYE + `
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
` + LENS_FS + `
void main() {
  vec2 U = vUv; vec4 W = vec4(0.0); if (uWet.x > 0.004) { float asp = uL.x / uL.y; W = lensDrops((vUv - uRect.xy) / uRect.zw * vec2(asp, 1.0), uWet.x, uWet.y); U = inView(vUv + W.xy / vec2(asp, 1.0) * uRect.zw); }
  vec4 c0 = texture2D(tC, U); vec3 c = c0.rgb; vec2 e = ndc(vUv); float edge = dot(e, e) * 0.5;
  if (uQ > 1.5) {
    vec2 h = uPx * 2.0, g = floor(U / h + 0.5) * h; float a = 0.25 * (texture2D(tA, g + h).r + texture2D(tA, g + vec2(-h.x, h.y)).r + texture2D(tA, g + vec2(h.x, -h.y)).r + texture2D(tA, g - h).r);
    vec4 b = texture2D(tB, U); c = mix(c, b.rgb, b.a); c *= mix(vec3(0.16, 0.15, 0.17), vec3(1.0), a);
  }
  if (uMove > 0.0) {
    // où ce point du décor se trouvait-il à l'image d'avant ? Les voitures (transparence nulle) suivent la caméra et restent nettes
    vec3 p = spot(U); vec4 w = uInv * vec4(p, 1.0), o = uPrev * w; vec2 v = (ndc(U) - o.xy / max(o.w, 1.0)) * 0.5 * uRect.zw * uMove; float l = length(v / uRect.zw); v *= min(1.0, 0.045 / max(l, 1e-5)); l = min(l, 0.045);
    float m = smoothstep(0.0015, 0.006, l) * smoothstep(0.5, 0.95, c0.a);
    if (m > 0.0) { float j = rnd(gl_FragCoord.xy + uSeed) - 0.5; vec3 s = vec3(0.0); float n = 0.0; for (int i = 0; i < 6; i++) { vec2 q = inView(U + v * ((float(i) + 0.5 + j) / 6.0 - 0.5)); float k = 0.04 + smoothstep(0.4, 0.9, texture2D(tC, q).a); s += texture2D(tH, q).rgb * k; n += k; } c = mix(c, s / n, m); }
  }
  c += texture2D(tG, U).rgb * 0.34;
  if (uWet.x > 0.004) c = c * (1.0 - 0.5 * W.z) + vec3(0.5) * W.w * (0.25 + dot(c, vec3(0.33)));
  // développement : contraste doux en S, couleurs retenues dans les vives, ombres un peu froides, lumières un peu chaudes
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), hi = max(max(c.r, c.g), c.b), sat = (hi - min(min(c.r, c.g), c.b)) / max(hi, 1e-3);
  c = mix(vec3(l), c, uTone.y * (1.0 - uTone.z * smoothstep(0.35, 0.95, sat))); c = max(c, vec3(0.0)); c = mix(c, c * c * (3.0 - 2.0 * min(c, vec3(1.0))), uTone.x);
  c *= mix(vec3(0.97, 1.0, 1.045), vec3(1.025, 1.0, 0.965), smoothstep(0.1, 0.75, l)) * uTint; c = c * 0.986 + 0.007;
  c *= 1.0 - uTone.w * smoothstep(0.25, 1.15, edge);
  c += (rnd(gl_FragCoord.xy + uSeed * 1.7) - 0.5) * 0.034 * (1.0 - 0.6 * l);
  gl_FragColor = vec4(c, 1.0);
}`)
  };
}
/* Les images de travail suivent la taille de l'écran. */
function photoSize() {
  const S = PHOTO, W = renderer.domElement.width, H = renderer.domElement.height; if (S.rt && S.W === W && S.H === H) return; for (const k of ['rt', 'ao', 'half', 'blur', 'glow', 'glow2']) if (S[k]) { if (S[k].depthTexture) S[k].depthTexture.dispose(); S[k].dispose(); } S.W = W; S.H = H;
  const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }, mk = d => new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(W / d)), Math.max(1, Math.ceil(H / d)), o);
  S.rt = new THREE.WebGLMultisampleRenderTarget(W, H, Object.assign({}, o, { depthBuffer: true })); S.rt.samples = 4; S.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); S.rt.scissorTest = true;
  S.ao = mk(2); S.half = mk(2); S.blur = mk(2); S.glow = mk(8); S.glow2 = mk(8); S.U.tD.value = S.rt.depthTexture;
}
const _pv = new THREE.Matrix4(), worldScene = () => scene;
function photoPass(mat, to) { PHOTO.quad.material = mat; renderer.setRenderTarget(to || null); renderer.render(PHOTO.scene, PHOTO.cam); }
/* Dessine une vue. V : la vue ; R : son rectangle à l'écran (unités de l'interface, origine en bas). */
function photoView(V, X, Y, W, H) {
  const S = PHOTO, r = renderer.getPixelRatio(), cam = V.cam, scene = V.scene || worldScene(); if (!S.q || !S.ok || !renderer.capabilities.isWebGL2) { renderer.render(scene, cam); return; }
  try { if (!S.M) photoInit(); photoSize(); } catch (e) { S.ok = false; renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
  const w = Math.round(W * r), h = Math.round(H * r), x = Math.round(X * r), y = Math.round(Y * r), M = S.M, U = S.U, th = V.photo || track.def.theme.photo || {}, full = S.q > 1;
  S.rt.viewport.set(x, y, w, h); S.rt.scissor.set(x, y, w, h); renderer.setRenderTarget(S.rt); renderer.render(scene, cam); const e = cam.matrixWorld.elements, P = cam.projectionMatrix.elements;
  // les vues sont calculées sur toute l'image : chacune n'occupe que son rectangle
  U.uRect.value.set(x / S.W, y / S.H, w / S.W, h / S.H); U.uL.value.set(1 / P[0], 1 / P[5], cam.near, cam.far); U.uO.value.set(P[8], P[9]); U.uV.value.set(e[1], e[5], e[9], Math.max(e[13], 1)); const rect = (t, d) => { t.viewport.set(x / d, y / d, w / d, h / d); t.scissor.set(x / d, y / d, w / d, h / d); t.scissorTest = true; };
  // le triangle plein écran doit tomber sur ce rectangle de l'image de travail
  const uv = S.quad.geometry.attributes.uv, a = U.uRect.value; uv.setXY(0, a.x, a.y); uv.setXY(1, a.x + 2 * a.z, a.y); uv.setXY(2, a.x, a.y + 2 * a.w); uv.needsUpdate = true;
  if (full) { const f = V.focus || [150, 900, 1, 1]; rect(S.ao, 2); M.ao.uniforms.uPx.value.set(2 / S.W, 2 / S.H); M.ao.uniforms.uD.value.set(1 / S.W, 1 / S.H); M.ao.uniforms.uF.value.set(f[0], f[1], f[2], f[3]); photoPass(M.ao, S.ao); }
  const vp = _pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), gap = (simTime - (V.pvT || 0)) / (SPD || 1), move = V.pvp && !V.cut && gap > 1e-4 && gap < .12 ? (V.blur || 0) * Math.min(1, 1 / 60 / gap) : 0; V.pvT = simTime;      // même temps de pose quelle que soit la fluidité
  if (full || move > 0) { rect(S.half, 2); M.half.uniforms.tC.value = S.rt.texture; M.half.uniforms.tA.value = S.ao.texture; photoPass(M.half, S.half); }
  if (full) { rect(S.blur, 2); M.blur.uniforms.tC.value = S.half.texture; M.blur.uniforms.uPx.value.set(2 / S.W, 2 / S.H); M.blur.uniforms.uMax.value = h / 2 * .0125 * (V.lens || 1); photoPass(M.blur, S.blur); }
  rect(S.glow, 8); rect(S.glow2, 8); M.pick.uniforms.tC.value = S.rt.texture; photoPass(M.pick, S.glow); M.soft.uniforms.tC.value = S.glow.texture; M.soft.uniforms.uD.value.set(8 / S.W, 0); photoPass(M.soft, S.glow2); M.soft.uniforms.tC.value = S.glow2.texture; M.soft.uniforms.uD.value.set(0, 8 / S.H); photoPass(M.soft, S.glow);
  const u = M.print.uniforms; u.uPx.value.set(1 / S.W, 1 / S.H); u.tC.value = S.rt.texture; u.tA.value = S.ao.texture; u.tB.value = S.blur.texture; u.tG.value = S.glow.texture; u.tH.value = S.half.texture; u.uInv.value.copy(cam.matrixWorld); if (V.pvp) u.uPrev.value.copy(V.pvp); u.uMove.value = move; u.uQ.value = S.q; u.uSeed.value = S.frame++ % 61; u.uWet.value.set(V.p === undefined || V.scene ? 0 : lensWet(V), simTime % 600); const t = th.tone || [.24, 1, .2, .24]; u.uTone.value.set(t[0], t[1], t[2], t[3]); if (th.tint) u.uTint.value.set(th.tint[0], th.tint[1], th.tint[2]); else u.uTint.value.set(1, 1, 1);
  photoPass(M.print, null); (V.pvp || (V.pvp = new THREE.Matrix4())).copy(vp); V.cut = false;
}
