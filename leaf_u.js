// 木の葉（12/25）：葉の束の絵を貼った小さな板をたくさん並べて、木・生け垣の葉に見せる
import * as THREE from 'three';
let tex = null, mat = null;
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function leafTex() {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(9);
  g.fillStyle = 'rgba(150,150,150,0.004)'; g.fillRect(0, 0, 256, 256);   // 透ける所のふちが黒くならないように
  for (let i = 0; i < 210; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 108, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 8 + r() * 8, w = l * (0.34 + r() * 0.16), v = 120 + (i / 210) * 105 + r() * 28;
    g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 1.9);
    g.fillStyle = `rgb(${v},${v},${v * 0.92})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 1.5, l, 0); g.quadraticCurveTo(0, w * 1.5, -l, 0); g.fill();
    g.strokeStyle = `rgba(255,255,240,.22)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l * 0.9, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore();
  }
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
export function leafMat() {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 });
  const C = THREE.ShaderChunk;
  mat.onBeforeCompile = function (s) {   // 板の裏表で明るさが変わらないように（葉のかたまり全体で陰影をつける）
    THREE.MeshStandardMaterial.prototype.onBeforeCompile.call(this, s);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', C.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  return mat;
}
// list：{ c:[x,y,z], r, sy, col } のかたまり。板をまとめて1つの形にする
export function leafMesh(list, seed = 5) {
  const P = [], N = [], T = [], K = [], I = [], r = rng(seed), col = new THREE.Color(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3();
  for (const b of list) {
    const cnt = Math.round(Math.min(230, Math.max(16, 120 * b.r * b.r * (0.5 + b.sy / 2)))), size = Math.min(0.5, 0.2 + b.r * 0.22);
    for (let i = 0; i < cnt; i++) {
      const y = 1 - 2 * (i + r()) / cnt, a = i * 2.39996 + r() * 0.8, s = Math.sqrt(Math.max(0, 1 - y * y)), k = 0.74 + r() * 0.34; n.set(Math.cos(a) * s, y, Math.sin(a) * s);
      const x0 = b.c[0] + n.x * b.r * k, y0 = b.c[1] + n.y * b.r * b.sy * k, z0 = b.c[2] + n.z * b.r * k;
      q.set(n.x + (r() - 0.5) * 1.5, n.y + (r() - 0.5) * 1.5, n.z + (r() - 0.5) * 1.5).normalize(); u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(q).normalize(); v.crossVectors(q, u);
      const h = size * (0.75 + r() * 0.5) * 0.72, base = P.length / 3; col.set(b.col).multiplyScalar(1.35 + r() * 0.9 + n.y * 0.35); { const l = (col.r + col.g + col.b) / 3; col.r += (l - col.r) * 0.18; col.g += (l - col.g) * 0.18; col.b += (l - col.b) * 0.18; } col.r *= 0.95 + r() * 0.25;
      for (const [sx, sy2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x0 + (u.x * sx + v.x * sy2) * h, y0 + (u.y * sx + v.y * sy2) * h, z0 + (u.z * sx + v.z * sy2) * h); N.push(n.x, n.y * 0.9 + 0.25, n.z); T.push((sx + 1) / 2, (sy2 + 1) / 2); K.push(col.r, col.g, col.b); }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, leafMat()); m.castShadow = m.receiveShadow = true; m.name = 'leaves'; m.userData.noOcc = true; return m;
}
