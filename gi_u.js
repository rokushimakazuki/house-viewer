// 家の中の光（12/25）：窓から入った空の光・日差し・照明が、床や壁で跳ね返って広がる様子を、前もって計算しておいて使う。
// ・gi/*.bin … 12.5cm ごとの点の明るさと向き（sky＝空、sun0〜20＝日差し 3季節×7時刻、lamp0〜＝部屋ごとの照明）。作り方は gi/README.md
// ・点の値を3次元の画像にして、すべての素材の「間接の光」をこれに置き換える（ShaderChunk を書き換え）
// ・止まっているあいだは、少しずつずらした画を重ねて、影のふち・隅の陰り・線のなめらかさを仕上げる（still）
// ・床やカウンターの映り込みは、その場で周りを写した画像を使う（capture）
import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';

const VER = '20261227b';
export const NX = 86, NY = 56, NZ = 75, CS = 0.125, G0 = [-5.3125, 0.03, -4.6];
const NV = NX * NY * NZ;
const q = new URLSearchParams(location.search);
const U = {
  giOn: { value: 0 }, giC: { value: null }, giD: { value: null }, giInv: { value: new THREE.Matrix4() },
  giSkyC: { value: new THREE.Vector3() }, giSkyD: { value: new THREE.Vector3() },
  giExp: { value: 1 }, giWB: { value: new THREE.Vector3(1, 1, 1) }, giOut: { value: 1 }, giEnvK: { value: new THREE.Vector3(1, 1, 1) }, giEnvY: { value: 0.35 },
  giBox: { value: 0 }, giBoxA: { value: new THREE.Vector3() }, giBoxB: { value: new THREE.Vector3() }, giProbe: { value: new THREE.Vector3() },
};

// この端末で新しい光の計算が動かなかったことがあれば、次からは前の光で開く（下の onShaderError）
let BAD = false; try { BAD = localStorage.getItem('gi_bad') === VER && q.get('gi') !== '1'; } catch (e) { /* 読めなければ試す */ }
let LITE = false; try { LITE = localStorage.getItem('gi_lite') === VER; } catch (e) { /* 読めなければ試す */ }   // メモリ不足で止まったことがある端末では、止まったときの仕上げと映り込みを省く

// ---- 素材の計算の書き換え（素材が使われる前に、読み込みと同時に行う） ----
const C = BAD ? { ...THREE.ShaderChunk } : THREE.ShaderChunk;
C.envmap_physical_pars_fragment = /* glsl */`
uniform float giOn, giExp, giOut, giEnvY, giBox; uniform vec3 giWB, giEnvK;
uniform highp sampler3D giC; uniform highp sampler3D giD;
uniform mat4 giInv; uniform vec3 giSkyC, giSkyD, giBoxA, giBoxB, giProbe;
const vec3 GI_G0 = vec3(${G0.map((v) => v.toFixed(5)).join(',')}), GI_N = vec3(${NX}.0, ${NY}.0, ${NZ}.0);
vec3 giPos() { return (giInv * vec4(cameraPosition + inverseTransformDirection(-vViewPosition, viewMatrix) * length(vViewPosition), 1.0)).xyz; }
float giShape(vec3 d, vec3 n) { float r = min(length(d), 0.88); float h = r > 1e-5 ? 0.5 * (1.0 + dot(d, n) / r) : 0.5; float p = 1.0 + 2.0 * r, a = (1.0 - r) / (1.0 + r) * (1.0 + 1.6 * r * r); return a + (1.0 - a) * (p + 1.0) * pow(max(h, 0.0), p); }
// 家の外か（外へ出た所は 1）
float giOutside(vec3 p) { vec2 a = max(vec2(-4.86, -4.18) - p.xz, p.xz - vec2(4.86, 2.36)), b = max(vec2(-4.86, 2.0) - p.xz, p.xz - vec2(-2.0, 4.18)); return smoothstep(0.0, 0.12, min(max(a.x, a.y), max(b.x, b.y))); }
// n＝面の向き（形そのもの）、m＝凹凸を入れた向き。戻り値 rgb＝間接の光、a＝その場の明るさ
vec4 giLight(vec3 p, vec3 n, vec3 m) {
  vec3 g = (p + n * ${CS.toFixed(4)} - GI_G0) / ${CS.toFixed(4)}; vec3 e = min(g, GI_N - 1.0 - g); float w = clamp(min(e.x, min(e.y, e.z)) / 4.0, 0.0, 1.0);
  vec4 o = vec4(giSkyC * giShape(giSkyD, m), giEnvY);
  if (w > 0.0) { vec3 t = (g + 0.5) / GI_N; vec4 c = texture(giC, t); vec3 d = texture(giD, t).xyz * 2.0 - 1.0; float s = giShape(d, m); o = mix(o, vec4(mix(vec3(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722))), c.rgb, clamp(s * 1.2, 0.35, 1.0)) * s, c.a), w); }
  return o;
}
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			if (giOn > 0.5) return vec3(0.0);
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			float rough = roughness;
			#ifdef USE_ROUGHNESSMAP
				if (giOn > 0.5) rough = max(rough, 0.55);   // 木目の写真の溝が、鏡のように光らないように
			#endif
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			if (giOn > 0.5) {
				if (giBox > 0.5) {   // 部屋の大きさに合わせて、映り込む向きを直す
					vec3 p = giPos(); if (all(greaterThan(p, giBoxA - 0.05)) && all(lessThan(p, giBoxB + 0.05))) {
						vec3 r = reflectVec + 1e-5, t = max((giBoxB - p) / r, (giBoxA - p) / r); float k = max(min(t.x, min(t.y, t.z)), 0.0); reflectVec = normalize(mix(p + r * k - giProbe, reflectVec, rough * rough * 0.5)); } }
				return textureCubeUV( envMap, reflectVec, rough ).rgb * giEnvK;
			}
			vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) { return getIBLRadiance( viewDir, normal, roughness ); }
	#endif
#endif
`;
C.lights_fragment_maps += /* glsl */`
#if defined( STANDARD ) && defined( RE_IndirectDiffuse )
if (giOn > 0.5) {
	mat3 giR = mat3(giInv);
	vec3 gN = giR * inverseTransformDirection(nonPerturbedNormal, viewMatrix), gM = giR * inverseTransformDirection(geometryNormal, viewMatrix);
	if (dot(nonPerturbedNormal, vViewPosition) < 0.0) { gN = -gN; gM = -gM; }   // 裏向きに作られた面は、見ている側の光を使う
	vec4 gL = giLight(giPos(), gN, gM);
	irradiance = gL.rgb * PI;
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
		radiance *= clamp(gL.a / giEnvY, 0.0, 1.6);
	#endif
}
#endif
`;
C.opaque_fragment = C.opaque_fragment.replace('gl_FragColor', /* glsl */`
#ifdef STANDARD
if (giOn > 0.5) { float gO = giOut < 0.999 ? mix(1.0, giOut, giOutside(giPos())) : 1.0; outgoingLight = (outgoingLight - totalEmissiveRadiance) * giWB * (giExp * gO) + totalEmissiveRadiance * mix(1.0, gO, 0.5); }
#endif
gl_FragColor`);
// 色の仕上げ：素材の色をなるべくそのまま出し、まぶしい所だけなだらかに白へ（AgX の枠を借りる）
export const TONE = /* glsl */`
vec3 homeTone(vec3 c) {
  c = max(c, vec3(0.0)); float x = min(c.r, min(c.g, c.b)); c -= x < 0.03 ? x - 16.667 * x * x : 0.015;
  float p = max(c.r, max(c.g, c.b)); const float s = 0.58, d = 1.0 - s; if (p < s) return c;
  float n = 1.0 - d * d / (p + d - s); c *= n / p; return mix(c, vec3(n), 1.0 - 1.0 / (0.12 * (p - n) + 1.0));
}`;
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 AgXToneMapping( vec3 color ) {', TONE + '\nvec3 AgXToneMapping( vec3 color ) {\n  return homeTone(color * toneMappingExposure);');
THREE.MeshStandardMaterial.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, U); };

export function initGI(X) {   // X: { scene, rig, renderer, camera, sun, hemi, state, sunState, sunModelDir, seasonMD, sunAngles, inside, isNight, ... }
  const { scene, rig, renderer, camera, sun, hemi } = X;
  const gi = { on: q.get('gi') !== '0' && !BAD, ready: false, U, bad: BAD };
  renderer.debug.onShaderError = (gl, prog, vs0, fs0) => {
    const t = [gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs0), gl.getShaderInfoLog(fs0)].join('\n').slice(0, 600); console.error('shader', t);
    if (!BAD && !gl.isContextLost()) try { localStorage.setItem('gi_bad', VER); if (q.get('gi') !== '1') location.reload(); } catch (e) { /* 覚えられないときは読み直さない（くり返しを防ぐ） */ }
  };
  renderer.domElement.addEventListener('webglcontextlost', () => { try { if (gi.on) localStorage.setItem('gi_lite', VER); } catch (e) { /* なし */ } });
  try { if (q.get('gi') === null && localStorage.getItem('gi_off') === '1') gi.on = false; } catch (e) { /* 読めなければオン */ }

  // ---------------- 点の明るさを読む ----------------
  const LUT = new Float32Array(256); for (let i = 1; i < 256; i++) LUT[i] = 2 ** ((i - 1) / 16 - 13);
  const vols = new Map(); let meta = null, order = 0;
  const load = (n) => {
    if (!vols.has(n)) {
      const o = { p: null, v: null, t: 0 }; vols.set(n, o);
      o.p = fetch(`gi/${n}.bin?v=${VER}`).then((r) => { if (!r.ok) throw new Error('gi ' + n + ' ' + r.status); return r.arrayBuffer(); }).then((b) => {
        const a = unzlibSync(new Uint8Array(b)); let s = 0;   // 6枚（明るさ・色2・向き3）。隣との差で入っている
        for (let c = 0; c < 6; c++) { s = 0; for (let i = c * NV, e = i + NV; i < e; i++) { s = (s + a[i]) & 255; a[i] = s; } }
        o.v = a; dirty = true; wake();
      }).catch((e) => { console.warn(e); o.bad = true; });
    }
    const o = vols.get(n); o.t = ++order;
    // 使っていない日差しは捨てる（スマホのメモリ対策）
    if (vols.size > 34) { let old = null; for (const [k, w] of vols) if (k.startsWith('sun') && w.v && (!old || w.t < old[1].t)) old = [k, w]; if (old && old[0] !== n) vols.delete(old[0]); }
    return o;
  };
  const Y = new Float32Array(NV), R = new Float32Array(NV), B = new Float32Array(NV), DX = new Float32Array(NV), DY = new Float32Array(NV), DZ = new Float32Array(NV);
  const cd = new Uint16Array(NV * 4), dd = new Uint8Array(NV * 4), Yout = new Float32Array(NV);
  const mk = (data, type) => { const t = new THREE.Data3DTexture(data, NX, NY, NZ); t.format = THREE.RGBAFormat; t.type = type; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.generateMipmaps = false; return t; };
  U.giC.value = mk(cd, THREE.HalfFloatType); U.giD.value = mk(dd, THREE.UnsignedByteType);
  const half = THREE.DataUtils.toHalfFloat;

  // いまの空・日差し・照明の強さ
  const WARM = new THREE.Color(1, 0.62, 0.34), WHITE = new THREE.Color(1, 0.94, 0.86), sunE = new THREE.Color();
  const DECL = (m, d) => { const N = (Date.UTC(2027, m - 1, d) - Date.UTC(2027, 0, 1)) / 864e5; return -0.39795 * Math.cos(2 * Math.PI * (N + 10) / 365); };   // 赤緯の sin のおおよそ
  const span = {};
  function daySpan(m, d) { const k = m + '-' + d; if (!span[k]) { let a = null, z = null; for (let h = 3; h < 21; h += 1 / 60) if (Math.sin(X.sunAngles(m, d, h).alt) > 0.01) { if (a === null) a = h; z = h; } span[k] = [a, z]; } return span[k]; }
  const QS = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
  let skyK = 1;
  function terms() {   // [名前, 赤, 緑, 青]
    const out = [], night = X.isNight(), sy = X.sunModelDir.y;
    const k = Math.max(0, Math.min(1, sy / 0.42)); skyK = night ? 0.02 : sy > 0 ? 0.16 + 0.84 * k ** 0.7 : 0.05;
    out.push(night ? ['sky', skyK * 1.05, skyK * 0.95, skyK * 0.9] : ['sky', skyK * (1.12 + 0.25 * (1 - k)), skyK, skyK * (0.86 - 0.1 * (1 - k))]);   // 空の青みは少しおさえる（カメラの色合わせ）
    if (!night && sy > 0.01) {
      sunE.copy(WARM).lerp(WHITE, Math.min(1, sy / 0.35)).multiplyScalar(5.2 * Math.exp(-0.2 / Math.max(sy, 0.04)) / Math.exp(-0.2));
      const [m, d] = X.seasonMD(), [a, z] = daySpan(m, d), f = Math.min(0.95, Math.max(0.05, (X.sunState.hour - a) / (z - a)));
      let i = 0; while (i < 5 && f > QS[i + 1]) i++; const u = (f - QS[i]) / (QS[i + 1] - QS[i]);
      const s = Math.max(-1, Math.min(1, DECL(m, d) / 0.39795)), A = s < 0 ? 0 : 1, v = s < 0 ? s + 1 : s;   // 0＝冬至 1＝春分・秋分 2＝夏至
      for (const [sea, w1] of [[A, 1 - v], [A + 1, v]]) for (const [j, w2] of [[i, 1 - u], [i + 1, u]]) { const w = w1 * w2; if (w > 0.08) out.push(['sun' + (sea * 7 + j), sunE.r * w, sunE.g * w, sunE.b * w]); }
    } else sunE.setRGB(0, 0, 0);
    const L = window._light, S = L && L.state && L.state();
    if (S && S.on && S.rooms && meta && L.isRoomOn) { const c = L.color(), own = S.rooms.filter((R) => meta.rooms.includes(R.r.id) && meta.lm[meta.rooms.indexOf(R.r.id)]);
      if (own.every((R) => L.isRoomOn(R.r) && Math.abs(R.lm / meta.lm[meta.rooms.indexOf(R.r.id)] - 1) < 0.05)) out.push(['lampall', c.r * meta.K, c.g * meta.K, c.b * meta.K]);   // 全部点いているとき（合計を1つにしたもの）
      else for (const R of S.rooms) { const i = meta.rooms.indexOf(R.r.id); if (i < 0 || !meta.lm[i] || !L.isRoomOn(R.r)) continue; const g = meta.K * R.lm / meta.lm[i]; out.push(['lamp' + i, c.r * g, c.g * g, c.b * g]); } }
    // 窓のない部屋（トイレ・廊下など）は、昼でもその部屋の中にいるときは照明を点けて見せる（スイッチで選んでいるときは、その選び方のとおり）
    autoOn = null;
    if (!night && S && !S.on && S.rooms && meta && meta.dark) { const x = _c.x * 100 + 477.75, y = _c.z * 100 + 409.5, fl = _c.y > 3.7 ? 2 : 1; const R = camIn && S.rooms.find((R) => meta.dark.includes(R.r.id) && (R.r.fl || 1) === fl && R.r.r.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d));
      if (R) { autoOn = R; const i = meta.rooms.indexOf(R.r.id), c = L.color(), g = meta.K * R.lm / meta.lm[i]; out.push(['lamp' + i, c.r * g, c.g * g, c.b * g]); } }
    if (S && !S.on && S.rooms) for (const R of S.rooms) for (const f of R.fs) for (const m of f.meshes) { const w = R === autoOn ? S.matOn : S.matOff; if (m.material !== w) m.material = w; }
    return out;
  }
  let autoOn = null;
  let dirty = true, lastKey = '', lastT = 0;
  function compose() {
    const T = terms(), use = []; let wait = false;
    for (const t of T) { const o = load(t[0]); if (o.v) use.push([o.v, t]); else if (!o.bad) wait = true; }
    const key = T.map((t) => t[0] + ':' + t.slice(1).map((v) => v.toFixed(4)).join(',')).join('|');
    if (key === lastKey && !dirty) return;
    if (wait && gi.ready) return;             // 足りない光がそろうまで、前の光のまま
    if (wait || !use.length) return;
    dirty = false; lastKey = key; const c0 = performance.now();
    Y.fill(0); R.fill(0); B.fill(0); DX.fill(0); DY.fill(0); DZ.fill(0);
    for (const [a, t] of use) {
      const kr = t[1], kg = t[2], kb = t[3];
      for (let i = 0; i < NV; i++) {
        const l = a[i]; if (!l) continue;
        const y = LUT[l], r = a[NV + i] / 255 * y * kr, b = a[2 * NV + i] / 255 * y * kb, g = (255 - a[NV + i] - a[2 * NV + i]) / 255 * y * kg, w = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        Y[i] += g; R[i] += r; B[i] += b;
        DX[i] += (a[3 * NV + i] - 128) / 120 * w; DY[i] += (a[4 * NV + i] - 128) / 120 * w; DZ[i] += (a[5 * NV + i] - 128) / 120 * w;
      }
    }
    // 目が慣れるぶん：暗い所を少し持ち上げる（部屋の奥・窓のない廊下が真っ黒にならないように）
    const night = X.isNight(), REF = 0.3, GA = night ? 0.72 : 0.58, AMB = night ? 0.004 : 0.012;
    // 持ち上げる割合は、まわり約70cm の平均の明るさで決める（照明のすぐそばだけ暗くなる、といった不自然さを防ぐ）
    if (!MASK) { MASK = new Uint8Array(NV); for (let z = 0, i = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) { _p.set(G0[0] + x * CS, G0[1] + y * CS, G0[2] + z * CS); MASK[i] = inHouse(_p) ? 1 : 0; } }
    for (let i = 0; i < NV; i++) { const w = 0.2126 * R[i] + 0.7152 * Y[i] + 0.0722 * B[i], m = MASK[i] && w > 1e-7 ? 1 : 0; LG[i] = m ? Math.log(w) : 0; LW[i] = m; }
    blur(1, NX, 6); blur(NX, NY, 3); blur(NX * NY, NZ, 6);
    for (let i = 0; i < NV; i++) {
      const w = 0.2126 * R[i] + 0.7152 * Y[i] + 0.0722 * B[i], j = i * 4, inn = LW[i] > 0.02 && MASK[i]; let k = 1, o = w, am = 0;
      if (inn) { k = Math.min(60, Math.pow(Math.min(1, Math.exp(LG[i] / LW[i]) / REF), GA - 1)); am = AMB; o = w * k + am; }
      Yout[i] = o;
      cd[j] = half(R[i] * k + am); cd[j + 1] = half(Y[i] * k + am * 0.97); cd[j + 2] = half(B[i] * k + am * 0.92); cd[j + 3] = half(o);
      const iv = w > 1e-7 ? 127 * (o - am) / o / w : 0; dd[j] = 128 + DX[i] * iv; dd[j + 1] = 128 + DY[i] * iv; dd[j + 2] = 128 + DZ[i] * iv; dd[j + 3] = 255;
    }
    U.giC.value.needsUpdate = true; U.giD.value.needsUpdate = true;
    const s = T[0], M = meta.sky; U.giSkyC.value.set(M[0] * s[1], M[1] * s[2], M[2] * s[3]); U.giSkyD.value.set(M[3], M[4], M[5]);
    skyY = 0.2126 * U.giSkyC.value.x + 0.7152 * U.giSkyC.value.y + 0.0722 * U.giSkyC.value.z;
    if (!gi.ready) { gi.ready = true; if (gi.on) apply(true); }
    envGen++; wake(); gi.ms = performance.now() - c0;
  }
  let skyY = 0.35, MASK = null; const LG = new Float32Array(NV), LW = new Float32Array(NV), T1 = new Float32Array(128), T2 = new Float32Array(128);
  function blur(st, n, r) {   // 1方向の移動平均（重みつき）
    for (let o = 0; o < NV; o += st * n) for (let i0 = o; i0 < o + st; i0++) { let a = 0, b = 0; for (let k = 0; k < n; k++) { T1[k] = LG[i0 + k * st]; T2[k] = LW[i0 + k * st]; }
      for (let k = 0; k < Math.min(r, n); k++) { a += T1[k]; b += T2[k]; } for (let k = 0; k < n; k++) { if (k + r < n) { a += T1[k + r]; b += T2[k + r]; } if (k - r - 1 >= 0) { a -= T1[k - r - 1]; b -= T2[k - r - 1]; } LG[i0 + k * st] = a / (2 * r + 1); LW[i0 + k * st] = b / (2 * r + 1); } }
  }
  const at = (x, y, z) => Math.round((x - G0[0]) / CS) + NX * (Math.round((y - G0[1]) / CS) + NY * Math.round((z - G0[2]) / CS));
  const yAt = (x, y, z) => { const a = Math.round((x - G0[0]) / CS), b = Math.round((y - G0[1]) / CS), c = Math.round((z - G0[2]) / CS); return a < 0 || b < 0 || c < 0 || a >= NX || b >= NY || c >= NZ ? null : Yout[a + NX * (b + NY * c)]; };
  const inHouse = (p) => p.y > 0.5 && p.y < 6.3 && ((p.x > -4.8 && p.x < 4.8 && p.z > -4.1 && p.z < 2.3) || (p.x > -4.8 && p.x < -2.05 && p.z > 2 && p.z < 4.1));

  // ---------------- 明るさの自動調整（目やカメラと同じ） ----------------
  const _c = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(); let expT = 1, camIn = false; const wbT = new THREE.Vector3(1, 1, 1);
  function meter() {
    camera.getWorldPosition(_c); rig.worldToLocal(_c); camera.getWorldDirection(_d); camIn = inHouse(_c);
    let s = 0, w = 0, r = 0, g = 0, b = 0; const n = camIn ? 14 : 1, F0 = THREE.DataUtils.fromHalfFloat;
    // 暮らしの動きで、上から部屋の中を見ているとき：見ている所の部屋の明るさに合わせる
    const fo = !camIn && X.focus && X.focus();
    if (fo) { for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { _p.set(fo.x + i * 0.9, fo.y, fo.z + k * 0.9); const v = inHouse(_p) && yAt(_p.x, _p.y, _p.z); if (v) { s += Math.log(v); w++; const j = 4 * at(_p.x, _p.y, _p.z); r += F0(cd[j]) / v; g += F0(cd[j + 1]) / v; b += F0(cd[j + 2]) / v; } } camIn = w > 0; }
    if (!fo) for (let i = 0; i < n; i++) for (const a of [-0.45, 0, 0.45]) { const t = i * 0.35, x = _c.x + (_d.x * Math.cos(a) - _d.z * Math.sin(a)) * t, z = _c.z + (_d.x * Math.sin(a) + _d.z * Math.cos(a)) * t; _p.set(x, Math.min(_c.y + 0.4, Math.max(_c.y - 0.6, _c.y + _d.y * t)), z); if (camIn && !inHouse(_p)) break; const v = yAt(_p.x, _p.y, _p.z); if (v) { s += Math.log(v); w++; const j = 4 * at(_p.x, _p.y, _p.z), F = THREE.DataUtils.fromHalfFloat; r += F(cd[j]) / v; g += F(cd[j + 1]) / v; b += F(cd[j + 2]) / v; } }
    const L = camIn && w ? Math.exp(s / w) : null, night = X.isNight();
    // 色合わせ（カメラのホワイトバランス）：光の色かぶりを、昼は 7割・夜は 5割だけ戻す
    if (camIn && w) { const m = (r + g + b) / 3, e = night ? 0.5 : 0.72; wbT.set(Math.pow(m / r, e), Math.pow(m / g, e), Math.pow(m / b, e)); wbT.multiplyScalar(1 / (0.2126 * wbT.x + 0.7152 * wbT.y + 0.0722 * wbT.z)); } else wbT.set(1, 1, 1);
    if (camIn && L) expT = Math.min(night ? 46 : 16, 0.74 / L * Math.pow(L / 0.1, 0.12));
    else expT = night ? 5 : 1.12 * Math.pow(Math.max(0.12, skyK), -0.45);
    return expT;
  }
  function adapt(dt) {
    const e = meter(); let v = U.giExp.value; v = dt === null || Math.abs(Math.log(e / v)) < 0.004 ? e : v * Math.pow(e / v, Math.min(1, dt * 4));
    const wb = U.giWB.value, k = dt === null ? 1 : Math.min(1, dt * 4), far = wb.distanceTo(wbT); if (far > 0.004) wb.lerp(wbT, k); else wb.copy(wbT);
    const moved = Math.abs(v - U.giExp.value) > 1e-6 || far > 0.004; U.giExp.value = v;
    const base = X.isNight() ? 5 : 1.12; U.giOut.value = camIn && v > base ? Math.pow(base / v, 0.62) : 1;   // 窓の外が白く飛びすぎないように
    scene.backgroundIntensity = X.isNight() ? 1 : v * U.giOut.value * Math.min(1, skyK * 1.1);
    return moved;
  }

  // ---------------- 映り込み（その場で周りを写す） ----------------
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), cubeCam = new THREE.CubeCamera(0.05, 120, cubeRT);
  const pmrem = new THREE.PMREMGenerator(renderer); let probeRT = null, envGen = 0, capGen = -1, capAt = new THREE.Vector3(1e9, 0, 0), capY = 0.3;
  const SOLID = new Set(['wall', 'wallpart', 'accent', 'ceiling', 'floor', 'woodceil', 'tatami', 'tile', 'door', 'siding', 'oriage']);
  function capture() {
    if (LITE) return false;
    camera.getWorldPosition(_c); rig.worldToLocal(_c); if (!inHouse(_c)) return false;
    if (capGen === envGen && capAt.distanceTo(_c) < 0.9) return false;
    const list = []; rig.traverseVisible((o) => { if (o.isMesh && o.material && SOLID.has(o.material.name)) list.push(o); });
    const rc = new THREE.Raycaster(), ext = (dir) => { const a = []; for (const h of [-0.5, 0, 0.4]) for (const s of [-0.35, 0, 0.35]) { const o = dir.y ? _p.set(_c.x + h, _c.y, _c.z + s) : _p.set(_c.x + (dir.z ? s : 0), _c.y + h, _c.z + (dir.x ? s : 0)); rc.set(rig.localToWorld(o.clone()), dir); rc.far = 14; const r = rc.intersectObjects(list, false)[0]; a.push(r ? r.distance : 14); } a.sort((x, y) => x - y); return Math.min(9, a[5]); };
    U.giBoxA.value.set(_c.x - ext(new THREE.Vector3(-1, 0, 0)), _c.y - ext(new THREE.Vector3(0, -1, 0)), _c.z - ext(new THREE.Vector3(0, 0, -1)));
    U.giBoxB.value.set(_c.x + ext(new THREE.Vector3(1, 0, 0)), _c.y + ext(new THREE.Vector3(0, 1, 0)), _c.z + ext(new THREE.Vector3(0, 0, 1)));
    rig.localToWorld(cubeCam.position.copy(_c)); const au = renderer.shadowMap.autoUpdate; useSky(); U.giBox.value = 0;
    renderer.shadowMap.needsUpdate = true; renderer.shadowMap.autoUpdate = false; const go = U.giOut.value; cubeCam.update(renderer, scene); renderer.shadowMap.autoUpdate = au; U.giOut.value = go;
    probeRT = pmrem.fromCubemap(cubeRT.texture, probeRT);
    capGen = envGen; capAt.copy(_c); capY = Math.max(0.004, yAt(_c.x, _c.y, _c.z) || 0.05); capK.set(1, 1, 1).divide(U.giWB.value).divideScalar(U.giExp.value); return true;
  }
  const capK = new THREE.Vector3(1, 1, 1);
  function useSky() { const t = X.envTex(); if (scene.environment !== t) scene.environment = t; U.giBox.value = 0; U.giEnvK.value.setScalar(X.isNight() ? 0.02 : skyK); U.giEnvY.value = Math.max(0.004, skyY); }
  function useProbe() { scene.environment = probeRT.texture; U.giBox.value = 1; U.giEnvK.value.copy(capK); U.giEnvY.value = capY; U.giProbe.value.copy(capAt); }
  function pickEnv() {   // 写した所の近くにいれば、その映り込みを使う
    if (probeRT && camIn && capAt.distanceTo(_c) < 2.6 && Math.abs(capAt.y - _c.y) < 1.2) useProbe(); else useSky();
  }

  // ---------------- 止まっているときの仕上げ ----------------
  const N = +q.get('gin') || 64, SHOW = 8; let n = 0, idle = 0, lastTouch = 0, hashT = 0, hash = '', rtS = null, rtA = null, doneAt = 0;
  const lastCam = new THREE.Matrix4(), lastProj = new THREE.Matrix4();
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.BufferGeometry(); fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)); fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const accM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, toneMapped: false,
    uniforms: { c: { value: null }, z: { value: null }, pi: { value: new THREE.Matrix4() }, p: { value: new THREE.Matrix4() }, f: { value: 0 }, k: { value: 1 }, px: { value: new THREE.Vector2() } }, vertexShader: vs,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D c; uniform highp sampler2D z; uniform mat4 pi, p; uniform float f, k; uniform vec2 px;
      vec3 vp(vec2 u) { vec4 q = pi * vec4(vec3(u, texture2D(z, u).x) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
      float h(vec3 q) { q = fract(q * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 col = min(texture2D(c, vUv).rgb, vec3(24.0)); float d = texture2D(z, vUv).x, ao = 1.0;
        if (d < 0.9999) {
          vec3 o = vp(vUv), a = vp(vUv + vec2(px.x, 0.0)) - o, a2 = o - vp(vUv - vec2(px.x, 0.0)), b = vp(vUv + vec2(0.0, px.y)) - o, b2 = o - vp(vUv - vec2(0.0, px.y));
          vec3 nn = normalize(cross(abs(a.z) < abs(a2.z) ? a : a2, abs(b.z) < abs(b2.z) ? b : b2)); float s = 0.0;
          for (int i = 0; i < 5; i++) {
            float x1 = h(vec3(gl_FragCoord.xy, f * 5.0 + float(i))), x2 = h(vec3(gl_FragCoord.yx + 71.0, f * 5.0 + float(i) + 0.5)), x3 = h(vec3(gl_FragCoord.xy + 37.0, f * 5.0 + float(i) + 0.25));
            float t = 6.2831853 * x1, y = 2.0 * x2 - 1.0; vec3 dir = normalize(nn + vec3(sqrt(1.0 - y * y) * vec2(cos(t), sin(t)), y) * 0.999);
            float R = 0.22 * x3 + 0.006; vec3 e = o + nn * 0.004 - nn * o.z * 0.0012 + dir * R; vec4 q = p * vec4(e, 1.0); vec2 u = q.xy / q.w * 0.5 + 0.5;
            if (u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0) { float zz = vp(u).z, dz = zz - e.z; s += step(0.002, dz) * smoothstep(0.55, 0.12, dz); }
          }
          ao = 1.0 - 0.72 * s / 5.0; ao = mix(ao, 1.0, smoothstep(0.7, 1.6, max(col.r, max(col.g, col.b))) * 0.6);
        }
        gl_FragColor = vec4(col * ao, 1.0) * k;
      }` });
  const outM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: null }, k: { value: 1 }, px: { value: new THREE.Vector2() } }, vertexShader: vs,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D a; uniform float k; uniform vec2 px; ${TONE}
      vec3 g(vec2 u) { return max(texture2D(a, u).rgb * k - 1.1, vec3(0.0)); }
      void main() {
        vec3 c = texture2D(a, vUv).rgb * k, b = vec3(0.0); float w = 0.0;   // 窓や照明のまわりの、わずかなにじみ
        for (int i = 0; i < 20; i++) { float r = sqrt((float(i) + 0.5) / 20.0), t = float(i) * 2.39996; float q = exp(-2.5 * r * r); b += min(g(vUv + vec2(cos(t), sin(t)) * r * 14.0 * px), vec3(3.0)) * q; w += q; }
        c = homeTone(c + b / w * 0.07);
        c = mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
        c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0);
      }` });
  const fsS = new THREE.Scene(), fsMesh = new THREE.Mesh(fsGeo, accM); fsMesh.frustumCulled = false; fsS.add(fsMesh); fsS.matrixWorldAutoUpdate = false;
  function targets() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()), w = s.x, h = s.y;
    if (!rtS || rtS.width !== w || rtS.height !== h) {
      if (rtS) { rtS.depthTexture.dispose(); rtS.dispose(); rtA.dispose(); }
      const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
      rtS = new THREE.WebGLRenderTarget(w, h, o); rtS.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); rtA = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false });
    }
    accM.uniforms.px.value.set(1 / w, 1 / h); outM.uniforms.px.value.set(1 / w * w / 900, 1 / h * w / 900);
  }
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const _sp = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();
  function sample() {   // 1枚ぶん：画素の中でずらし、太陽も本物の大きさの中でずらす
    if (n === 0) { targets(); const c0 = renderer.getClearColor(new THREE.Color()).clone(), a0 = renderer.getClearAlpha(); renderer.setRenderTarget(rtA); renderer.setClearColor(0, 0); renderer.clear(); renderer.setRenderTarget(null); renderer.setClearColor(c0, a0); }
    const w = rtS.width, h = rtS.height, jx = hal(n + 1, 2) - 0.5, jy = hal(n + 1, 3) - 0.5;
    const vo = camera.view && camera.view.enabled ? { ...camera.view } : null; camera.setViewOffset(w, h, jx * 1.15, jy * 1.15, w, h);
    _sp.copy(sun.position); { const d = _t1.copy(sun.position).sub(sun.target.position), L = d.length(); d.normalize(); _t2.set(0, 1, 0).cross(d).normalize(); const e = d.clone().cross(_t2), r = Math.sqrt(hal(n + 1, 5)) * 0.0065 * L, t = hal(n + 1, 7) * 6.2832; sun.position.addScaledVector(_t2, Math.cos(t) * r).addScaledVector(e, Math.sin(t) * r); }
    renderer.setRenderTarget(rtS); renderer.render(scene, camera); sun.position.copy(_sp);
    accM.uniforms.c.value = rtS.texture; accM.uniforms.z.value = rtS.depthTexture; accM.uniforms.p.value.copy(camera.projectionMatrix); accM.uniforms.pi.value.copy(camera.projectionMatrixInverse); accM.uniforms.f.value = n;
    if (vo) { camera.view = vo; camera.updateProjectionMatrix(); } else camera.clearViewOffset();
    fsMesh.material = accM; const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rtA); renderer.render(fsS, fsCam); renderer.autoClear = ac; renderer.setRenderTarget(null); n++;
  }
  function show() { fsMesh.material = outM; outM.uniforms.a.value = rtA.texture; outM.uniforms.k.value = 1 / n; renderer.setRenderTarget(null); renderer.render(fsS, fsCam); }
  function wake() { if (gi.trace && n) gi.trace.push(new Error().stack.split('\n').slice(2, 4).join(' ').replace(/http\S*\//g, '')); n = 0; idle = 0; }
  gi.wake = wake;
  for (const ev of ['pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup', 'input', 'change', 'click', 'touchmove', 'resize']) addEventListener(ev, () => { lastTouch = performance.now(); wake(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', wake);
  const SHELL = new Set(['wall', 'wallpart', 'siding', 'roof', 'ceiling', 'soffit', 'floor', 'found', 'door', 'woodceil', 'accent', 'shelf', 'baseboard', 'tile']);
  function sceneHash() {   // 物が動いた・色が変わった・絵が読めた、を見つける
    let a = 0, b = 0; const f = (v) => { a = (a * 31 + v) | 0; b = (b ^ (v + (a << 6) + (a >>> 2))) | 0; };
    scene.traverseVisible((o) => {
      if (o === sun || o === sun.target || o === cubeCam || o.parent === cubeCam || o.isLight) return; const e = o.matrixWorld.elements; f(o.id); f((e[0] * 9973 + e[2] * 7919 + e[5] * 6007 + e[12] * 10007 + e[13] * 5003 + e[14] * 3001) * 100 | 0);
      const m = o.material; if (o.isMesh && !o.receiveShadow && m && m.isMeshStandardMaterial) o.receiveShadow = true;   // 影を受けない設定の物は、家の中でも日差しが当たって白く光ってしまう（引き出し・扉など）
      if (m && SHELL.has(m.name) && m.shadowSide !== THREE.DoubleSide) m.shadowSide = THREE.DoubleSide;   // 壁と棚の継ぎ目などから、日差しが細く漏れないように
      if (m && !Array.isArray(m)) { f(m.id); if (m.color) f(m.color.getHex()); if (m.map && !(o.parent && o.parent.name === 'tv')) f(m.map.version + m.map.id * 7); if (m.normalMap) f(m.normalMap.version); if (m.emissiveIntensity) f(m.emissiveIntensity * 100 | 0); f(m.opacity * 1000 | 0); if (o.geometry) f(o.geometry.id); }
    });
    return a + ',' + b;
  }

  // ---------------- 毎コマ ----------------
  function apply(on) {
    U.giOn.value = on && gi.ready ? 1 : 0; const live = !!U.giOn.value;
    renderer.toneMapping = live ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping; if (!live) { renderer.toneMappingExposure = X.isNight() ? 1 : 1.1; scene.backgroundIntensity = 1; }
    const S = window._light && window._light.state && window._light.state(); if (S) window._light.apply();
    if (live) adapt(null); else streetLight(true); X.refresh(); wake();
  }
  gi.set = (on) => { gi.on = on; try { localStorage.setItem('gi_off', on ? '0' : '1'); } catch (e) { /* 覚えられなくてもよい */ } apply(on); };
  gi.active = () => gi.on && gi.ready;
  let pt = 0;
  // 描く前に毎コマ呼ぶ。true を返したら、もう描き終わっている（または描き直す必要がない）
  gi.frame = (allowStill) => {
    const now = performance.now(), dt = Math.min(0.3, (now - pt) / 1000); pt = now;
    if (!gi.on || !meta) return false;
    if (now - lastT > Math.max(90, (gi.ms || 0) * 2.5)) { lastT = now; compose(); }
    if (!gi.active()) return false;
    U.giInv.value.copy(rig.matrixWorld).invert(); renderer.toneMappingExposure = 1; hemi.intensity = 0;
    if (sunE.r > 0) { const m = Math.max(sunE.r, sunE.g, sunE.b); sun.color.copy(sunE).multiplyScalar(1 / m); sun.intensity = m * (camIn ? 0.36 : 1); }
    const ph = window._light && window._light.state && window._light.state(); if (ph) ph.poolG.visible = false;
    streetLight(!camIn);
    if (!allowStill) { adapt(dt); useSky(); wake(); return false; }
    // 影の細かさ：中にいるときは家のまわりだけを写して細かく
    const sc = sun.shadow.camera, half = camIn ? 8.6 : 20; if (sc.right !== half) { sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.updateProjectionMatrix(); sun.shadow.normalBias = camIn ? 0.012 : 0.03; sun.shadow.bias = camIn ? -0.00018 : -0.0004; }
    camera.updateMatrixWorld();
    if (!lastCam.equals(camera.matrixWorld) || !lastProj.equals(camera.projectionMatrix)) { lastCam.copy(camera.matrixWorld); lastProj.copy(camera.projectionMatrix); wake(); }
    if (adapt(dt)) wake();
    if (now - hashT > 400) { hashT = now; const k = sceneHash(); gi.hms = performance.now() - now; if (k !== hash) { hash = k; gi.hn = (gi.hn || 0) + 1; if (!sampling) wake(); envGenSoon = true; } }
    if (LITE) { pickEnv(); return false; }
    if (n === 0) { pickEnv(); if (++idle < 14 || now - lastTouch < 250) return false; if (envGenSoon) { envGenSoon = false; envGen++; } if (capture()) { pickEnv(); } else pickEnv(); }
    if (n >= N) return true;                 // 仕上がった。描き直さない（電池の節約にもなる）
    sampling = true; sample(); sampling = false;
    if (n >= N || n % SHOW === 0) show();
    gi.n = n; return true;
  };
  let envGenSoon = false, sampling = false;
  let street = null; function streetLight(on) { street = street || scene.getObjectByName('street'); if (street) street.intensity = on ? 70 : 0; }   // 街灯は影を作らないので、家の中にいるときは消す（壁を突き抜けて、一部の壁だけ明るくなっていた）
  gi.yAt = yAt; gi.quality = () => n; gi.info = () => ({ n, exp: U.giExp.value, out: U.giOut.value, camIn, terms: terms().map((t) => t[0]), envY: U.giEnvY.value, box: [U.giBoxA.value.toArray(), U.giBoxB.value.toArray()] });
  fetch(`gi/meta.json?v=${VER}`).then((r) => r.json()).then((m) => { meta = m; if (gi.on) compose(); }).catch((e) => { console.warn('gi', e); gi.on = false; });
  return gi;
}
